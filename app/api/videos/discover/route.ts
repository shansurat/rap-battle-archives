import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getNewChannelVideos, getBatchYoutubeVideoDetails } from "@/lib/youtube";
import { createClient } from "@/lib/supabase/server";
import { isValidBattleVideo } from "@/lib/video-validation";

export const maxDuration = 300; // 5 mins max duration on Vercel Pro

export async function POST(request: Request) {
  try {
    const supabaseServer = await createClient();
    const { data: { session } } = await supabaseServer.auth.getSession();
    
    if (!session) {
      const authHeader = request.headers.get("authorization");
      const cronSecret = process.env.CRON_SECRET;
      if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
        return new NextResponse("Unauthorized", { status: 401 });
      }
    }

    const supabase = createAdminClient();
    
    // Get the most recent video's published_at from the database
    const { data: latestVideo, error: latestError } = await supabase
      .from("youtube_videos")
      .select("published_at")
      .order("published_at", { ascending: false })
      .limit(1)
      .single();

    if (latestError && latestError.code !== 'PGRST116') {
      throw new Error(`Failed to fetch latest video: ${latestError.message}`);
    }

    // Default to a month ago if db is completely empty
    const stopDateStr = latestVideo?.published_at || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    
    const FLIPTOP_CHANNEL_ID = "UCBdHwFIE4AJWSa3Wxdu7bAQ";
    console.log(`[Discovery] Fetching new videos from channel ${FLIPTOP_CHANNEL_ID} until ${stopDateStr}`);

    const newVideosRaw = await getNewChannelVideos(FLIPTOP_CHANNEL_ID, stopDateStr);
    console.log(`[Discovery] Fetched ${newVideosRaw.length} raw videos from YouTube`);

    // Filter using isValidBattleVideo
    const validVideos = newVideosRaw.filter((v: any) => isValidBattleVideo(v.title));
    console.log(`[Discovery] ${validVideos.length} videos passed validation`);

    if (validVideos.length === 0) {
      return NextResponse.json({ message: "No new valid battle videos found", inserted: 0 });
    }

    // Check which ones already exist in the db (just in case)
    const validVideoIds = validVideos.map(v => v.youtubeId);
    const { data: existingVideos, error: existingError } = await supabase
      .from("youtube_videos")
      .select("youtube_id")
      .in("youtube_id", validVideoIds);

    if (existingError) throw existingError;

    const existingIds = new Set((existingVideos || []).map(v => v.youtube_id));
    const missingVideos = validVideos.filter(v => !existingIds.has(v.youtubeId));

    if (missingVideos.length === 0) {
      return NextResponse.json({ message: "All valid videos already exist in the database", inserted: 0 });
    }

    console.log(`[Discovery] Fetching details for ${missingVideos.length} missing videos...`);
    
    // Fetch full metadata for missing videos (duration, viewCount, etc.)
    const missingIds = missingVideos.map(v => v.youtubeId);
    
    // Batch in 50s
    let totalInserted = 0;
    const errors: string[] = [];

    const BATCH_SIZE = 50;
    for (let i = 0; i < missingIds.length; i += BATCH_SIZE) {
      const batchIds = missingIds.slice(i, i + BATCH_SIZE);
      
      try {
        const fullDetails = await getBatchYoutubeVideoDetails(batchIds);
        
        const inserts = fullDetails.map((yt: any) => ({
          youtube_id: yt.youtubeId,
          youtube_title: yt.title,
          youtube_description: yt.description,
          view_count: yt.viewCount,
          duration_seconds: yt.durationSeconds,
          published_at: yt.publishedAt,
          status: 'active'
        }));

        const { error: insertError } = await supabase
          .from("youtube_videos")
          .insert(inserts);

        if (insertError) throw insertError;
        totalInserted += inserts.length;
      } catch (err: any) {
        errors.push(`Batch ${i}-${i+BATCH_SIZE} failed: ${err.message}`);
      }
    }

    return NextResponse.json({
      message: "Discovery completed",
      inserted: totalInserted,
      errors: errors.length > 0 ? errors : undefined
    });

  } catch (error: any) {
    console.error("Discovery API Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
