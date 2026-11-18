import { NextResponse, after } from "next/server";
import xml2js from "xml2js";
import { createAdminClient } from "@/lib/supabase/admin";
import { isChannelBattleTitle, isShortBattleClip } from "@/lib/video-validation";
import { getYoutubeVideoDetails } from "@/lib/youtube";
import { ingestBattleForVideo } from "@/lib/admin/video-battle-ingestor";

export const maxDuration = 60;

// 1. Handle Google's Verification Challenge (GET)
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const challenge = searchParams.get("hub.challenge");

  if (challenge) {
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse("Missing challenge", { status: 400 });
}

// 2. Handle Incoming Video Uploads (POST)
export async function POST(request: Request) {
  try {
    const rawXml = await request.text();

    // Parse XML to JS Object
    const parser = new xml2js.Parser({ explicitArray: false });
    const result = await parser.parseStringPromise(rawXml);

    const entry = result?.feed?.entry;

    if (entry) {
      const videoId: string | undefined = entry["yt:videoId"];
      const xmlChannelId: string | undefined = entry["yt:channelId"];
      const xmlTitle: string | undefined = entry.title;
      const xmlPublishedAt: string | undefined = entry.published || entry.updated;

      console.log(`[WebSub] New Video Event: ${xmlTitle} (${videoId})`);

      if (videoId && xmlTitle && isChannelBattleTitle(xmlTitle)) {
        // Process enrichment, DB insert, and auto-battle ingestion asynchronously
        // so YouTube PubSubHubbub receives an immediate 204 acknowledgment.
        after(async () => {
          try {
            const supabase = createAdminClient();

            // Check if video already exists
            const { data: existing } = await supabase
              .from("youtube_videos")
              .select("id")
              .eq("youtube_id", videoId)
              .maybeSingle();

            if (existing) {
              console.log(`[WebSub] Video ${videoId} already exists in Supabase. Skipped.`);
              return;
            }

            // Enrich via YouTube Data API (full description, duration, channelId, broadcast status)
            let title = xmlTitle;
            let description: string | null = null;
            let durationSeconds: number | null = null;
            let viewCount = 0;
            let publishedAt = xmlPublishedAt || null;
            let ytChannelId = xmlChannelId || null;
            let liveBroadcastContent: "none" | "upcoming" | "live" = "none";

            try {
              const details = await getYoutubeVideoDetails(videoId);
              title = details.title || xmlTitle;
              description = details.description || null;
              durationSeconds = details.durationSeconds || null;
              viewCount = details.viewCount || 0;
              publishedAt = details.publishedAt || xmlPublishedAt || null;
              ytChannelId = details.channelId || xmlChannelId || null;
              liveBroadcastContent = details.liveBroadcastContent || "none";
            } catch (ytErr: any) {
              console.warn(
                `[WebSub] Failed to enrich ${videoId} from YouTube API (falling back to XML):`,
                ytErr?.message
              );
            }

            // Re-validate enriched title & reject Shorts/Teasers (< 120s)
            if (!isChannelBattleTitle(title)) {
              console.log(`[WebSub] Skipped ${videoId} after enrichment (excluded title)`);
              return;
            }
            if (isShortBattleClip(durationSeconds, liveBroadcastContent)) {
              console.log(
                `[WebSub] Skipped ${videoId} (${durationSeconds}s < 120s Short/Teaser)`
              );
              return;
            }

            // Look up channel record to verify auto_discover & check auto_create_battles toggle
            let dbChannelId: string | null = null;
            let shouldAutoCreateBattle = false;

            if (ytChannelId) {
              const { data: channelRow } = await supabase
                .from("youtube_channels")
                .select("id, status, auto_discover, auto_create_battles")
                .eq("channel_id", ytChannelId)
                .maybeSingle();

              if (channelRow) {
                if (channelRow.status !== "active" || !channelRow.auto_discover) {
                  console.log(
                    `[WebSub] Ignored ${videoId}: channel ${ytChannelId} is inactive or auto_discover is disabled.`
                  );
                  return;
                }
                dbChannelId = channelRow.id;
                shouldAutoCreateBattle = Boolean(channelRow.auto_create_battles);
              }
            }

            // Re-check just before insert in case Discovery or Admin Importer inserted concurrently
            const { data: concurrentCheck } = await supabase
              .from("youtube_videos")
              .select("id")
              .eq("youtube_id", videoId)
              .maybeSingle();

            if (concurrentCheck) {
              console.log(`[WebSub] Video ${videoId} was already inserted concurrently. Skipped.`);
              return;
            }

            const { data: inserted, error: insertError } = await supabase
              .from("youtube_videos")
              .insert([
                {
                  youtube_id: videoId,
                  youtube_title: title,
                  youtube_description: description,
                  duration_seconds: durationSeconds,
                  view_count: viewCount,
                  published_at: publishedAt,
                  youtube_channel_id: dbChannelId,
                  status: "active",
                },
              ])
              .select("id")
              .single();

            if (insertError) {
              if (insertError.code === "23505") {
                console.log(`[WebSub] Video ${videoId} hit unique conflict concurrently. Skipped.`);
                return;
              }
              console.error("[WebSub] Supabase Insert Error:", insertError.message);
              return;
            }
            if (!inserted) {
              return;
            }

            console.log(`[WebSub] Saved ${videoId} (${inserted.id}) to Supabase.`);

            if (shouldAutoCreateBattle) {
              const ingestRes = await ingestBattleForVideo(inserted.id);
              console.log(
                `[WebSub] Auto-battle result for ${videoId}: ${ingestRes.status} (battleId=${ingestRes.battleId ?? "none"})`
              );
            }
          } catch (bgErr: any) {
            console.error(`[WebSub] Background processing error for ${videoId}:`, bgErr);
          }
        });
      } else {
        console.log(`[WebSub] Skipped ${videoId} (Not a valid battle video)`);
      }
    }

    // Always acknowledge receipt promptly to PubSubHubbub
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Parsing error:", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
