import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getBatchYoutubeVideoDetails } from "@/lib/youtube";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // Increased timeout for background task (if supported by host)

export async function POST(request: Request) {
  try {
    // 1. Security Check
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const supabase = createAdminClient();
    
    // 2. Fetch all videos that need syncing
    const { data: videos, error: fetchError } = await supabase
      .from("youtube_videos")
      .select("id, youtube_id");

    if (fetchError) throw fetchError;
    if (!videos || videos.length === 0) {
      return NextResponse.json({ message: "No videos to sync" });
    }

    console.log(`Starting sync for ${videos.length} videos...`);

    const results = {
      total: videos.length,
      updated: 0,
      failed: 0,
      errors: [] as string[],
    };

    // 3. Process in batches of 50 (YouTube API limit)
    const BATCH_SIZE = 50;
    for (let i = 0; i < videos.length; i += BATCH_SIZE) {
      const batch = videos.slice(i, i + BATCH_SIZE);
      const batchYoutubeIds = batch.map(v => v.youtube_id);
      
      try {
        const youtubeData = await getBatchYoutubeVideoDetails(batchYoutubeIds);
        
        // Prepare bulk update
        const updates = youtubeData.map((yt: any) => {

          const originalVideo = batch.find(v => v.youtube_id === yt.youtubeId);
          return {
            id: originalVideo?.id,
            youtube_title: yt.title,
            youtube_description: yt.description,
            view_count: yt.viewCount,
            duration_seconds: yt.durationSeconds,
            published_at: yt.publishedAt,
            view_count_updated_at: new Date().toISOString(),
          };
        });

        // Perform upsert (using id as match)
        const { error: updateError } = await supabase
          .from("youtube_videos")
          .upsert(updates);

        if (updateError) throw updateError;
        
        results.updated += updates.length;
      } catch (err: any) {
        console.error(`Error processing batch ${i / BATCH_SIZE}:`, err);
        results.failed += batch.length;
        results.errors.push(err.message);
      }
    }

    return NextResponse.json({
      message: "Sync completed",
      results
    });

  } catch (error: any) {
    console.error("Cron Sync Error:", error);
    return new NextResponse(error.message, { status: 500 });
  }
}
