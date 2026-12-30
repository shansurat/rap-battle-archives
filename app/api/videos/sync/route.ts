import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getBatchYoutubeVideoDetails, getYoutubeVideoDetails } from "@/lib/youtube";
import { isAuthorizedCronOrUser } from "@/lib/api/cron-auth";
import { revalidateTag } from "next/cache";

export const maxDuration = 300;

async function notifyPulsoViewRefresh(): Promise<void> {
  const pulsoUrl = (process.env.PULSO_URL || "").trim().replace(/\/$/, "");
  const secret = (
    process.env.PULSO_WEBHOOK_SECRET ||
    process.env.WEBHOOK_SECRET ||
    ""
  ).trim();

  if (!pulsoUrl || !secret) return;

  try {
    const res = await fetch(`${pulsoUrl}/api/sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ mode: "views" }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      console.warn(`[Pulso] Batched view refresh returned HTTP ${res.status}`);
    }
  } catch (err) {
    console.warn(
      "[Pulso] Batched view refresh failed:",
      err instanceof Error ? err.message : err
    );
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isAuthorizedCronOrUser(request))) {
      return new NextResponse("Unauthorized", { status: 401 });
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

      revalidateTag("battles", "max");
      revalidateTag("emcees", "max");
      await notifyPulsoViewRefresh();

      return NextResponse.json({
        message: "Video synced successfully",
        video: updatedVideo
      });
    } else if (all || age || (videoIds && Array.isArray(videoIds))) {

      // 1. Wrap your query builder in a function so we can generate fresh queries for each page
      const getFilteredQuery = () => {
        let q = supabase
          .from("youtube_videos")
          .select("id, youtube_id")
          .order("id", { ascending: true });

        if (videoIds) {
          q = q.in("id", videoIds);
        } else if (age) {
          switch (age) {
            case "1d":
              q = q.gte("published_at", new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString());
              break;
            case "3d":
              q = q.gte("published_at", new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString())
                .lt("published_at", new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString());
              break;
            case "1w":
              q = q.gte("published_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
                .lt("published_at", new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString());
              break;
            case "1m":
              q = q.gte("published_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
                .lt("published_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());
              break;
            case "6m":
              q = q.gte("published_at", new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString())
                .lt("published_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
              break;
            case "1y":
              q = q.gte("published_at", new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString())
                .lt("published_at", new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString());
              break;
            case "3y":
              q = q.gte("published_at", new Date(Date.now() - 1095 * 24 * 60 * 60 * 1000).toISOString())
                .lt("published_at", new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString());
              break;
            case "older":
              q = q.lt("published_at", new Date(Date.now() - 1095 * 24 * 60 * 60 * 1000).toISOString());
              break;
          }
        }
        return q;
      };

      // 2. Paginate through Supabase to get ALL rows
      const videos: any[] = [];
      let start = 0;
      const PAGE_SIZE = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data: pageData, error: fetchError } = await getFilteredQuery().range(start, start + PAGE_SIZE - 1);

        if (fetchError) throw fetchError;

        if (pageData && pageData.length > 0) {
          videos.push(...pageData);
          start += PAGE_SIZE;
          // If we got fewer rows than the max page size, we've hit the end
          if (pageData.length < PAGE_SIZE) {
            hasMore = false;
          }
        } else {
          hasMore = false;
        }
      }

      if (videos.length === 0) {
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
            .upsert(updates, { onConflict: "id" });

          if (updateError) throw updateError;

          results.updated += updates.length;
        } catch (err: any) {
          results.failed += batch.length;
          results.errors.push(err.message);
        }
      }

      revalidateTag("battles", "max");
      revalidateTag("emcees", "max");
      if (results.updated > 0) {
        await notifyPulsoViewRefresh();
      }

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
