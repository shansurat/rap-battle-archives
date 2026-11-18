import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getNewChannelVideos, getBatchYoutubeVideoDetails } from "@/lib/youtube";
import { createClient } from "@/lib/supabase/server";
import { isChannelBattleTitle, isShortBattleClip } from "@/lib/video-validation";
import { ingestBattlesForVideos } from "@/lib/admin/video-battle-ingestor";

export const maxDuration = 300; // 5 mins max duration on Vercel Pro

const FALLBACK_FLIPTOP_CHANNEL_ID = "UCBdHwFIE4AJWSa3Wxdu7bAQ";

export async function POST(request: Request) {
  try {
    const supabaseServer = await createClient();
    const {
      data: { user },
    } = await supabaseServer.auth.getUser();

    if (!user) {
      const authHeader = request.headers.get("authorization");
      const cronSecret = process.env.CRON_SECRET;
      if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
        return new NextResponse("Unauthorized", { status: 401 });
      }
    }

    const supabase = createAdminClient();

    // Load all active channels with auto_discover = true
    const { data: configuredChannels, error: channelsErr } = await supabase
      .from("youtube_channels")
      .select("id, channel_id, channel_title, auto_create_battles")
      .eq("status", "active")
      .eq("auto_discover", true);

    if (channelsErr) {
      console.warn(
        "[Discovery] Could not query youtube_channels.auto_discover (falling back to FlipTop):",
        channelsErr.message
      );
    }

    let channelsToDiscover: Array<{
      id: string | null;
      channel_id: string;
      channel_title: string;
      auto_create_battles: boolean;
    }> = (configuredChannels || []).map((c: any) => ({
      id: c.id,
      channel_id: c.channel_id,
      channel_title: c.channel_title,
      auto_create_battles: Boolean(c.auto_create_battles),
    }));

    // Fallback to FlipTop if no channels are marked auto_discover yet
    if (channelsToDiscover.length === 0) {
      const { data: fliptop } = await supabase
        .from("youtube_channels")
        .select("id, channel_id, channel_title, auto_create_battles")
        .eq("channel_id", FALLBACK_FLIPTOP_CHANNEL_ID)
        .maybeSingle();

      channelsToDiscover = [
        {
          id: fliptop?.id || null,
          channel_id: FALLBACK_FLIPTOP_CHANNEL_ID,
          channel_title: fliptop?.channel_title || "FlipTop",
          auto_create_battles: Boolean(fliptop?.auto_create_battles),
        },
      ];
    }

    let totalInserted = 0;
    const videoIdsForAutoBattle: string[] = [];
    const errors: string[] = [];

    for (const channel of channelsToDiscover) {
      try {
        // Compute per-channel latest published_at (falls back to global or 30 days ago)
        let stopDateQuery = supabase
          .from("youtube_videos")
          .select("published_at")
          .order("published_at", { ascending: false })
          .limit(1);

        if (channel.id) {
          stopDateQuery = stopDateQuery.eq("youtube_channel_id", channel.id);
        }

        const { data: latestVideo, error: latestError } = await stopDateQuery.maybeSingle();
        if (latestError && latestError.code !== "PGRST116") {
          throw new Error(`Failed to fetch latest video: ${latestError.message}`);
        }

        const stopDateStr =
          latestVideo?.published_at ||
          new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

        console.log(
          `[Discovery] Fetching new videos from ${channel.channel_title} (${channel.channel_id}) until ${stopDateStr}`
        );

        const newVideosRaw = await getNewChannelVideos(channel.channel_id, stopDateStr);
        console.log(
          `[Discovery] ${channel.channel_title}: fetched ${newVideosRaw.length} raw videos`
        );

        const validVideos = newVideosRaw.filter((v: any) => isChannelBattleTitle(v.title));
        if (validVideos.length === 0) continue;

        // Check which ones already exist in youtube_videos
        const validVideoIds = validVideos.map((v) => v.youtubeId);
        const { data: existingVideos, error: existingError } = await supabase
          .from("youtube_videos")
          .select("youtube_id")
          .in("youtube_id", validVideoIds);

        if (existingError) throw existingError;

        const existingIds = new Set((existingVideos || []).map((v) => v.youtube_id));
        const missingVideos = validVideos.filter((v) => !existingIds.has(v.youtubeId));

        if (missingVideos.length === 0) continue;

        console.log(
          `[Discovery] ${channel.channel_title}: fetching details for ${missingVideos.length} missing videos...`
        );

        const missingIds = missingVideos.map((v) => v.youtubeId);
        const channelInsertedRows: Array<{ id: string; published_at: string | null }> = [];

        const BATCH_SIZE = 50;
        for (let i = 0; i < missingIds.length; i += BATCH_SIZE) {
          const batchIds = missingIds.slice(i, i + BATCH_SIZE);

          try {
            const fullDetails = await getBatchYoutubeVideoDetails(batchIds);

            // Filter out Shorts/Teasers (< 120s unless upcoming premiere)
            const filteredDetails = fullDetails.filter(
              (yt: any) =>
                isChannelBattleTitle(yt.title) &&
                !isShortBattleClip(yt.durationSeconds, yt.liveBroadcastContent)
            );

            if (filteredDetails.length === 0) continue;

            // Re-check just before insert in case WebSub or Admin Importer inserted concurrently
            const { data: existingBatch } = await supabase
              .from("youtube_videos")
              .select("youtube_id")
              .in(
                "youtube_id",
                filteredDetails.map((yt: any) => yt.youtubeId)
              );
            const alreadyInDb = new Set((existingBatch || []).map((r) => r.youtube_id));

            const inserts = filteredDetails
              .filter((yt: any) => !alreadyInDb.has(yt.youtubeId))
              .map((yt: any) => ({
                youtube_id: yt.youtubeId,
                youtube_title: yt.title,
                youtube_description: yt.description,
                view_count: yt.viewCount,
                duration_seconds: yt.durationSeconds,
                published_at: yt.publishedAt,
                youtube_channel_id: channel.id,
                status: "active",
              }));

            if (inserts.length === 0) continue;

            const { data: insertedRows, error: insertError } = await supabase
              .from("youtube_videos")
              .insert(inserts)
              .select("id, published_at");

            if (insertError) throw insertError;

            const rows = (insertedRows || []) as Array<{
              id: string;
              published_at: string | null;
            }>;
            totalInserted += rows.length;
            channelInsertedRows.push(...rows);
          } catch (err: any) {
            errors.push(`${channel.channel_title} batch ${i}-${i + BATCH_SIZE}: ${err.message}`);
          }
        }

        if (channel.auto_create_battles && channelInsertedRows.length > 0) {
          // Process oldest-first so Part 1 creates the battle before Part 2 links to it
          channelInsertedRows.sort((a, b) => {
            const ta = a.published_at ? new Date(a.published_at).getTime() : 0;
            const tb = b.published_at ? new Date(b.published_at).getTime() : 0;
            return ta - tb;
          });
          videoIdsForAutoBattle.push(...channelInsertedRows.map((r) => r.id));
        }
      } catch (channelErr: any) {
        errors.push(`Channel ${channel.channel_title}: ${channelErr.message}`);
      }
    }

    // Run auto-battle matching & draft creation for all newly discovered videos on enabled channels
    const battleSummary =
      videoIdsForAutoBattle.length > 0
        ? await ingestBattlesForVideos(videoIdsForAutoBattle)
        : { linked: 0, createdDraft: 0, needsReview: 0, skipped: 0, failed: 0, results: [] };

    return NextResponse.json({
      message: "Discovery completed",
      channelsProcessed: channelsToDiscover.length,
      inserted: totalInserted,
      battles: {
        linked: battleSummary.linked,
        createdDraft: battleSummary.createdDraft,
        needsReview: battleSummary.needsReview,
        skipped: battleSummary.skipped,
        failed: battleSummary.failed,
      },
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error: any) {
    console.error("Discovery API Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
