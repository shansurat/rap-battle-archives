import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getBatchYoutubeVideoDetails, getYoutubeVideoDetails } from "@/lib/youtube";
import { createClient } from "@/lib/supabase/server";
import { revalidateTag } from "next/cache";

export const maxDuration = 300;

export async function POST(request: Request) {
  try {
    // 1. Auth Check (Optional but recommended for Admin endpoints)
    const supabaseServer = await createClient();
    const { data: { user } } = await supabaseServer.auth.getUser();
    
    // You might want to check for admin role here if you have one
    if (!user) {
      // Also allow cron secret if needed
      const authHeader = request.headers.get("authorization");
      const cronSecret = process.env.CRON_SECRET;
      if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
        return new NextResponse("Unauthorized", { status: 401 });
      }
    }

    const body = await request.json().catch(() => ({}));
    const { videoId, videoIds, all = false, age } = body;

    const supabase = createAdminClient();
    
    if (videoId) {
      // Sync specific video
      const { data: video, error: fetchError } = await supabase
        .from("youtube_videos")
        .select("id, youtube_id")
        .eq("id", videoId)
        .single();

      if (fetchError || !video) {
        return NextResponse.json({ error: "Video not found" }, { status: 404 });
      }

      const youtubeData = await getYoutubeVideoDetails(video.youtube_id);
      
      const payload = {
        youtube_title: youtubeData.title,
        youtube_description: youtubeData.description,
        view_count: youtubeData.viewCount,
        duration_seconds: youtubeData.durationSeconds,
        published_at: youtubeData.publishedAt,
      };

      const { data: updatedVideo, error: updateError } = await supabase
        .from("youtube_videos")
        .update(payload)
        .eq("id", videoId)
        .select()
        .single();

      if (updateError) throw updateError;

      revalidateTag("battles", {});
      revalidateTag("emcees", {});

      return NextResponse.json({
        message: "Video synced successfully",
        video: updatedVideo
      });
    } else if (all || age || (videoIds && Array.isArray(videoIds))) {
      let query = supabase.from("youtube_videos").select("id, youtube_id");
      
      if (videoIds) {
        if (videoIds.length === 0) {
          return NextResponse.json({ message: "No videoIds provided" });
        }
        query = query.in("id", videoIds);
      } else if (age) {
        // Handle age brackets
        // Using string interpolation for INTERVAL since Supabase JS doesn't support complex INTERVAL building natively
        // We fall back to created_at if published_at is null
        const dateColumn = "COALESCE(published_at, created_at)";
        
        switch (age) {
          case "1d":
            query = query.gte("published_at", new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString());
            break;
          case "3d":
            query = query.gte("published_at", new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString())
                         .lt("published_at", new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString());
            break;
          case "1w":
            query = query.gte("published_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
                         .lt("published_at", new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString());
            break;
          case "1m":
            query = query.gte("published_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
                         .lt("published_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());
            break;
          case "6m":
            query = query.gte("published_at", new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString())
                         .lt("published_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
            break;
          case "1y":
            query = query.gte("published_at", new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString())
                         .lt("published_at", new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString());
            break;
          case "3y":
            query = query.gte("published_at", new Date(Date.now() - 1095 * 24 * 60 * 60 * 1000).toISOString())
                         .lt("published_at", new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString());
            break;
          case "older":
            query = query.lt("published_at", new Date(Date.now() - 1095 * 24 * 60 * 60 * 1000).toISOString());
            break;
          default:
            break; // Just sync all if invalid age string is provided
        }
      }

      const { data: videos, error: fetchError } = await query;

      if (fetchError) throw fetchError;
      if (!videos || videos.length === 0) {
        return NextResponse.json({ message: "No videos to sync for this criteria" });
      }

      const results = {
        total: videos.length,
        updated: 0,
        failed: 0,
        errors: [] as string[],
      };

      const BATCH_SIZE = 50;
      for (let i = 0; i < videos.length; i += BATCH_SIZE) {
        const batch = videos.slice(i, i + BATCH_SIZE);
        const batchYoutubeIds = batch.map(v => v.youtube_id);
        
        try {
          const youtubeData = await getBatchYoutubeVideoDetails(batchYoutubeIds);
          
          const updates = youtubeData.map((yt: any) => {
            const originalVideo = batch.find(v => v.youtube_id === yt.youtubeId);
            return {
              id: originalVideo?.id,
              youtube_title: yt.title,
              youtube_description: yt.description,
              view_count: yt.viewCount,
              duration_seconds: yt.durationSeconds,
              published_at: yt.publishedAt,
            };
          });

          const { error: updateError } = await supabase
            .from("youtube_videos")
            .upsert(updates);

          if (updateError) throw updateError;
          
          results.updated += updates.length;
        } catch (err: any) {
          results.failed += batch.length;
          results.errors.push(err.message);
        }
      }

      revalidateTag("battles", {});
      revalidateTag("emcees", {});

      return NextResponse.json({
        message: "Bulk sync completed",
        results
      });
    } else {
      return NextResponse.json({ error: "Missing videoId or all flag" }, { status: 400 });
    }

  } catch (error: any) {
    console.error("Sync API Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
