"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getYoutubeChannelDetails, countChannelBattleVideos, getYoutubeVideoDetails, getBatchYoutubeVideoDetails } from "@/lib/youtube";
import { isChannelBattleTitle, isShortBattleClip } from "@/lib/video-validation";
import {
  ingestBattleForVideo,
  ingestBattlesForVideos,
} from "@/lib/admin/video-battle-ingestor";
import { syncChannelWebSubSubscription } from "@/lib/youtube-websub";

export interface ScannedMissingVideo {
  youtubeId: string;
  title: string;
  description: string | null;
  publishedAt: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  viewCount: number;
}

export interface ChannelChunkImportResult {
  youtubeId: string;
  videoId: string | null;
  alreadyExisted?: boolean;
  battleStatus?: "linked" | "created_draft" | "needs_review" | "skipped" | "failed";
  battleId?: string | null;
  reason?: string;
  unmatchedNames?: string[];
  error?: string;
}

export type ChannelActionResult =
  | { ok: true; id?: string; data?: any }
  | { ok: false; error: string };

export async function fetchYoutubeChannelDetailsAction(channelIdOrHandle: string): Promise<ChannelActionResult> {
  try {
    const details = await getYoutubeChannelDetails(channelIdOrHandle);
    return { ok: true, data: details };
  } catch (err: any) {
    console.error("Fetch YouTube Channel Details Error:", err);
    return { ok: false, error: err.message || "Failed to fetch YouTube channel details." };
  }
}

export async function createYoutubeChannelAction(formData: FormData): Promise<ChannelActionResult> {
  const supabase = createAdminClient();

  const channel_id = String(formData.get("channel_id") || "").trim();
  const channel_title = String(formData.get("channel_title") || "").trim();
  const channel_handle = String(formData.get("channel_handle") || "").trim() || null;
  const description = String(formData.get("description") || "").trim() || null;
  const thumbnail_url = String(formData.get("thumbnail_url") || "").trim() || null;
  const view_count = Number(formData.get("view_count")) || 0;
  const subscriber_count = Number(formData.get("subscriber_count")) || 0;
  const video_count = Number(formData.get("video_count")) || 0;
  const published_at = String(formData.get("published_at") || "").trim() || null;
  const organization_id = String(formData.get("organization_id") || "").trim() || null;
  const auto_discover = formData.get("auto_discover") === "true";
  const auto_create_battles = formData.get("auto_create_battles") === "true";
  const auto_transcribe_battles = formData.get("auto_transcribe_battles") === "true";

  if (!channel_id) return { ok: false, error: "Channel ID is required." };
  if (!channel_title) return { ok: false, error: "Channel Title is required." };

  let battle_video_count = 0;
  try {
    battle_video_count = await countChannelBattleVideos(channel_id);
  } catch (err) {
    console.error("Error counting battle videos on create:", err);
  }

  const payload = {
    channel_id,
    channel_title,
    channel_handle,
    description,
    thumbnail_url,
    view_count,
    subscriber_count,
    video_count,
    published_at,
    battle_video_count,
    organization_id,
    auto_discover,
    auto_create_battles,
    auto_transcribe_battles,
  };

  const { data, error } = await supabase
    .from("youtube_channels")
    .insert([payload])
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };

  if (auto_discover) {
    try {
      await syncChannelWebSubSubscription(channel_id, "subscribe", channel_title);
    } catch (err) {
      console.warn("[WebSub] Subscribe on create failed:", err);
    }
  }

  return { ok: true, id: data.id };
}

export async function updateYoutubeChannelAction(formData: FormData): Promise<ChannelActionResult> {
  const supabase = createAdminClient();

  const id = String(formData.get("id") || "").trim();
  const channel_id = String(formData.get("channel_id") || "").trim();
  const channel_title = String(formData.get("channel_title") || "").trim();
  const channel_handle = String(formData.get("channel_handle") || "").trim() || null;
  const description = String(formData.get("description") || "").trim() || null;
  const thumbnail_url = String(formData.get("thumbnail_url") || "").trim() || null;
  const view_count = Number(formData.get("view_count")) || 0;
  const subscriber_count = Number(formData.get("subscriber_count")) || 0;
  const video_count = Number(formData.get("video_count")) || 0;
  const published_at = String(formData.get("published_at") || "").trim() || null;
  const status = String(formData.get("status") || "active").trim();
  const organization_id = String(formData.get("organization_id") || "").trim() || null;
  const auto_discover = formData.get("auto_discover") === "true";
  const auto_create_battles = formData.get("auto_create_battles") === "true";
  const auto_transcribe_battles = formData.get("auto_transcribe_battles") === "true";

  if (!id) return { ok: false, error: "ID is required." };
  if (!channel_id) return { ok: false, error: "Channel ID is required." };
  if (!channel_title) return { ok: false, error: "Channel Title is required." };

  const battle_video_count = formData.get("battle_video_count") !== null ? Number(formData.get("battle_video_count")) : undefined;

  const payload: any = {
    channel_id,
    channel_title,
    channel_handle,
    description,
    thumbnail_url,
    view_count,
    subscriber_count,
    video_count,
    published_at,
    status,
    organization_id,
    auto_discover,
    auto_create_battles,
    auto_transcribe_battles,
  };

  if (battle_video_count !== undefined) {
    payload.battle_video_count = battle_video_count;
  }

  const { error } = await supabase
    .from("youtube_channels")
    .update(payload)
    .eq("id", id);

  if (error) return { ok: false, error: error.message };

  try {
    const mode = auto_discover && status === "active" ? "subscribe" : "unsubscribe";
    await syncChannelWebSubSubscription(channel_id, mode, channel_title);
  } catch (err) {
    console.warn("[WebSub] Sync on update failed:", err);
  }

  return { ok: true, id };
}

export async function toggleChannelAutomationAction(
  id: string,
  field: "auto_discover" | "auto_create_battles" | "auto_transcribe_battles",
  value: boolean
): Promise<ChannelActionResult> {
  const supabase = createAdminClient();
  const { data: updated, error } = await supabase
    .from("youtube_channels")
    .update({ [field]: value })
    .eq("id", id)
    .select("id, channel_id, channel_title, status")
    .single();

  if (error) return { ok: false, error: error.message };

  if (field === "auto_discover" && updated?.channel_id) {
    try {
      const mode = value && updated.status === "active" ? "subscribe" : "unsubscribe";
      await syncChannelWebSubSubscription(updated.channel_id, mode, updated.channel_title);
    } catch (err) {
      console.warn("[WebSub] Sync on toggle failed:", err);
    }
  }

  return { ok: true, id };
}

export async function deleteYoutubeChannelAction(id: string): Promise<ChannelActionResult> {
  const supabase = createAdminClient();

  const { data: existing } = await supabase
    .from("youtube_channels")
    .select("channel_id, channel_title, auto_discover")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabase
    .from("youtube_channels")
    .delete()
    .eq("id", id);

  if (error) return { ok: false, error: error.message };

  if (existing?.channel_id && existing.auto_discover) {
    try {
      await syncChannelWebSubSubscription(
        existing.channel_id,
        "unsubscribe",
        existing.channel_title
      );
    } catch (err) {
      console.warn("[WebSub] Unsubscribe on delete failed:", err);
    }
  }

  return { ok: true, id };
}

export async function refreshYoutubeChannelDetailsAction(id: string, channelId: string): Promise<ChannelActionResult> {
  const supabase = createAdminClient();

  try {
    const details = await getYoutubeChannelDetails(channelId);

    let battleVideoCount = 0;
    try {
      battleVideoCount = await countChannelBattleVideos(channelId);
    } catch (err) {
      console.error("Error counting battle videos on refresh:", err);
    }

    const payload = {
      channel_title: details.title,
      channel_handle: details.handle,
      description: details.description,
      thumbnail_url: details.thumbnailUrl,
      view_count: details.viewCount,
      subscriber_count: details.subscriberCount,
      video_count: details.videoCount,
      published_at: details.publishedAt,
      battle_video_count: battleVideoCount,
    };

    const { data: updatedChannel, error } = await supabase
      .from("youtube_channels")
      .update(payload)
      .eq("id", id)
      .select()
      .single();

    if (error) return { ok: false, error: error.message };
    return { ok: true, data: updatedChannel };
  } catch (err: any) {
    console.error("Refresh YouTube Channel Details Error:", err);
    return { ok: false, error: err.message || "Failed to refresh YouTube channel details." };
  }
}

export async function getMissingChannelBattlesAction(
  channelId: string,
  pageToken?: string
): Promise<ChannelActionResult & { missingVideos?: any[]; nextPageToken?: string | null }> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "YOUTUBE_API_KEY is not configured." };
  }

  const supabase = createAdminClient();

  try {
    const uploadsPlaylistId = 'UU' + channelId.substring(2);
    const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${uploadsPlaylistId}&maxResults=50&key=${apiKey}${pageToken ? `&pageToken=${pageToken}` : ''}`;
    
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return { ok: false, error: `YouTube API request failed: ${errorData.error?.message || response.statusText}` };
    }

    const data = await response.json();
    const items = data.items || [];
    const nextPageToken = data.nextPageToken || null;

    if (items.length === 0) {
      return { ok: true, missingVideos: [], nextPageToken: null };
    }

    const battleItems = items.filter((item: any) => {
      const title = item.snippet?.title || "";
      return isChannelBattleTitle(title);
    });

    if (battleItems.length === 0) {
      return { ok: true, missingVideos: [], nextPageToken };
    }

    const youtubeIds = battleItems.map((item: any) => item.snippet?.resourceId?.videoId).filter(Boolean);

    if (youtubeIds.length === 0) {
      return { ok: true, missingVideos: [], nextPageToken };
    }

    const { data: existing, error: dbError } = await supabase
      .from("youtube_videos")
      .select("youtube_id")
      .in("youtube_id", youtubeIds);

    if (dbError) {
      return { ok: false, error: dbError.message };
    }

    const existingIds = new Set((existing || []).map((v) => v.youtube_id));

    const missingVideos = battleItems
      .filter((item: any) => {
        const videoId = item.snippet?.resourceId?.videoId;
        return videoId && !existingIds.has(videoId);
      })
      .map((item: any) => ({
        youtubeId: item.snippet.resourceId.videoId,
        title: item.snippet.title,
        description: item.snippet.description || null,
        publishedAt: item.snippet.publishedAt || null,
        thumbnailUrl: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url || null,
      }));

    return { ok: true, missingVideos, nextPageToken };
  } catch (err: any) {
    console.error("Error getting missing channel battles:", err);
    return { ok: false, error: err.message || "Failed to fetch missing channel battles." };
  }
}

export async function importMissingChannelVideoAction(
  dbChannelId: string,
  youtubeChannelId: string,
  youtubeId: string,
  options?: { autoCreateBattle?: boolean }
): Promise<ChannelActionResult & { videoId?: string; battleId?: string | null; battleStatus?: string }> {
  const supabase = createAdminClient();

  try {
    const details = await getYoutubeVideoDetails(youtubeId);

    const payload = {
      youtube_id: details.youtubeId,
      youtube_title: details.title,
      youtube_description: details.description || null,
      duration_seconds: details.durationSeconds || null,
      view_count: details.viewCount || 0,
      published_at: details.publishedAt || null,
      youtube_channel_id: dbChannelId,
    };

    const { data, error } = await supabase
      .from("youtube_videos")
      .insert([payload])
      .select("id")
      .single();

    if (error) {
      return { ok: false, error: error.message };
    }

    let shouldAutoCreate = options?.autoCreateBattle;
    if (shouldAutoCreate === undefined) {
      const { data: ch } = await supabase
        .from("youtube_channels")
        .select("auto_create_battles")
        .eq("id", dbChannelId)
        .maybeSingle();
      shouldAutoCreate = Boolean(ch?.auto_create_battles);
    }

    let battleId: string | null = null;
    let battleStatus: string | undefined;
    if (shouldAutoCreate) {
      const ingestRes = await ingestBattleForVideo(data.id);
      battleId = ingestRes.battleId;
      battleStatus = ingestRes.status;
    }

    return { ok: true, videoId: data.id, battleId, battleStatus };
  } catch (err: any) {
    console.error("Error importing missing video:", err);
    return { ok: false, error: err.message || "Failed to import video." };
  }
}

export async function importMultipleMissingChannelVideosAction(
  dbChannelId: string,
  youtubeIds: string[],
  options?: { autoCreateBattle?: boolean }
): Promise<
  ChannelActionResult & {
    importedIds?: string[];
    battleSummary?: {
      linked: number;
      createdDraft: number;
      needsReview: number;
      skipped: number;
      failed: number;
    };
  }
> {
  const supabase = createAdminClient();

  if (youtubeIds.length === 0) {
    return { ok: true, importedIds: [] };
  }

  try {
    // Split into chunks of 50 to respect YouTube API limits
    const chunks: string[][] = [];
    for (let i = 0; i < youtubeIds.length; i += 50) {
      chunks.push(youtubeIds.slice(i, i + 50));
    }

    const allVideoDetails = (
      await Promise.all(
        chunks.map((chunk) => getBatchYoutubeVideoDetails(chunk))
      )
    ).flat();

    const payloads = allVideoDetails.map((details) => ({
      youtube_id: details.youtubeId,
      youtube_title: details.title,
      youtube_description: details.description || null,
      duration_seconds: details.durationSeconds || null,
      view_count: details.viewCount || 0,
      published_at: details.publishedAt || null,
      youtube_channel_id: dbChannelId,
    }));

    // Batch insert into the database
    const { data, error } = await supabase
      .from("youtube_videos")
      .insert(payloads)
      .select("id, youtube_id, published_at");

    if (error) {
      return { ok: false, error: error.message };
    }

    const insertedRows = (data || []) as Array<{
      id: string;
      youtube_id: string;
      published_at: string | null;
    }>;
    const importedIds = insertedRows.map((v) => v.youtube_id);

    let shouldAutoCreate = options?.autoCreateBattle;
    if (shouldAutoCreate === undefined) {
      const { data: ch } = await supabase
        .from("youtube_channels")
        .select("auto_create_battles")
        .eq("id", dbChannelId)
        .maybeSingle();
      shouldAutoCreate = Boolean(ch?.auto_create_battles);
    }

    let battleSummary:
      | { linked: number; createdDraft: number; needsReview: number; skipped: number; failed: number }
      | undefined;

    if (shouldAutoCreate && insertedRows.length > 0) {
      // Process oldest-first so Part 1 creates the battle before Part 2 links
      const sortedIds = [...insertedRows]
        .sort((a, b) => {
          const ta = a.published_at ? new Date(a.published_at).getTime() : 0;
          const tb = b.published_at ? new Date(b.published_at).getTime() : 0;
          return ta - tb;
        })
        .map((r) => r.id);

      const res = await ingestBattlesForVideos(sortedIds);
      battleSummary = {
        linked: res.linked,
        createdDraft: res.createdDraft,
        needsReview: res.needsReview,
        skipped: res.skipped,
        failed: res.failed,
      };
    }

    return { ok: true, importedIds, battleSummary };
  } catch (err: unknown) {
    console.error("Error batch importing missing videos:", err);
    const message = err instanceof Error ? err.message : "Failed to batch import videos.";
    return { ok: false, error: message };
  }
}

/**
 * Phase 1 of Full-Channel Battle Importer:
 * Scans a single 50-video uploads playlist page, backfills NULL youtube_channel_id links
 * on already-imported rows, enriches missing IDs via getBatchYoutubeVideoDetails (1 quota unit),
 * and filters out Shorts/Teasers (< 120s).
 */
export async function scanChannelMissingBattlesPageAction(
  dbChannelId: string,
  youtubeChannelId: string,
  pageToken?: string
): Promise<
  | {
      ok: true;
      missingVideos: ScannedMissingVideo[];
      scannedOnPage: number;
      validBattlesOnPage: number;
      skippedShortsOnPage: number;
      backfilledLinksOnPage: number;
      nextPageToken: string | null;
    }
  | { ok: false; error: string }
> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "YOUTUBE_API_KEY is not configured." };
  }

  const supabase = createAdminClient();

  try {
    const uploadsPlaylistId = "UU" + youtubeChannelId.substring(2);
    const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${uploadsPlaylistId}&maxResults=50&key=${apiKey}${pageToken ? `&pageToken=${pageToken}` : ""}`;

    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        ok: false,
        error: `YouTube API request failed: ${errorData.error?.message || response.statusText}`,
      };
    }

    const data = await response.json();
    const items = data.items || [];
    const nextPageToken: string | null = data.nextPageToken || null;

    if (items.length === 0) {
      return {
        ok: true,
        missingVideos: [],
        scannedOnPage: 0,
        validBattlesOnPage: 0,
        skippedShortsOnPage: 0,
        backfilledLinksOnPage: 0,
        nextPageToken: null,
      };
    }

    const battleItems = items.filter((item: any) => {
      const title = item.snippet?.title || "";
      return isChannelBattleTitle(title);
    });

    if (battleItems.length === 0) {
      return {
        ok: true,
        missingVideos: [],
        scannedOnPage: items.length,
        validBattlesOnPage: 0,
        skippedShortsOnPage: 0,
        backfilledLinksOnPage: 0,
        nextPageToken,
      };
    }

    const youtubeIds: string[] = battleItems
      .map((item: any) => item.snippet?.resourceId?.videoId)
      .filter(Boolean);

    if (youtubeIds.length === 0) {
      return {
        ok: true,
        missingVideos: [],
        scannedOnPage: items.length,
        validBattlesOnPage: 0,
        skippedShortsOnPage: 0,
        backfilledLinksOnPage: 0,
        nextPageToken,
      };
    }

    // Check existing videos AND identify any legacy rows missing youtube_channel_id
    const { data: existingRows, error: dbError } = await supabase
      .from("youtube_videos")
      .select("id, youtube_id, youtube_channel_id")
      .in("youtube_id", youtubeIds);

    if (dbError) {
      return { ok: false, error: dbError.message };
    }

    const existingList = (existingRows || []) as Array<{
      id: string;
      youtube_id: string;
      youtube_channel_id: string | null;
    }>;
    const existingIds = new Set(existingList.map((v) => v.youtube_id));

    // Silently backfill legacy rows that exist in youtube_videos with NULL youtube_channel_id
    let backfilledLinksOnPage = 0;
    const unlinkedChannelRowIds = existingList
      .filter((v) => !v.youtube_channel_id)
      .map((v) => v.id);

    if (unlinkedChannelRowIds.length > 0 && dbChannelId) {
      const { error: backfillErr } = await supabase
        .from("youtube_videos")
        .update({ youtube_channel_id: dbChannelId })
        .in("id", unlinkedChannelRowIds);

      if (!backfillErr) {
        backfilledLinksOnPage = unlinkedChannelRowIds.length;
      }
    }

    const missingPlaylistItems = battleItems.filter((item: any) => {
      const videoId = item.snippet?.resourceId?.videoId;
      return videoId && !existingIds.has(videoId);
    });

    if (missingPlaylistItems.length === 0) {
      return {
        ok: true,
        missingVideos: [],
        scannedOnPage: items.length,
        validBattlesOnPage: battleItems.length,
        skippedShortsOnPage: 0,
        backfilledLinksOnPage,
        nextPageToken,
      };
    }

    // Enrich missing videos in a single 1-unit batch YouTube API call
    const missingIds: string[] = missingPlaylistItems
      .map((item: any) => item.snippet?.resourceId?.videoId)
      .filter(Boolean);

    const detailsList = await getBatchYoutubeVideoDetails(missingIds);
    const detailsMap = new Map<string, any>(detailsList.map((d: any) => [d.youtubeId, d]));

    let skippedShortsOnPage = 0;
    const missingVideos: ScannedMissingVideo[] = [];

    for (const item of missingPlaylistItems) {
      const videoId: string | undefined = item.snippet?.resourceId?.videoId;
      if (!videoId) continue;

      const detail = detailsMap.get(videoId);
      const title: string = detail?.title || item.snippet?.title || "";

      // Re-check enriched title & filter Shorts (< 120s)
      if (!isChannelBattleTitle(title)) continue;
      if (isShortBattleClip(detail?.durationSeconds, detail?.liveBroadcastContent)) {
        skippedShortsOnPage++;
        continue;
      }

      const thumbs = detail?.thumbnails || item.snippet?.thumbnails || {};
      const thumbnailUrl: string | null =
        thumbs?.high?.url || thumbs?.medium?.url || thumbs?.default?.url || null;

      missingVideos.push({
        youtubeId: videoId,
        title,
        description: detail?.description ?? item.snippet?.description ?? null,
        publishedAt: detail?.publishedAt ?? item.snippet?.publishedAt ?? null,
        thumbnailUrl,
        durationSeconds:
          typeof detail?.durationSeconds === "number" && detail.durationSeconds > 0
            ? detail.durationSeconds
            : null,
        viewCount: typeof detail?.viewCount === "number" ? detail.viewCount : 0,
      });
    }

    return {
      ok: true,
      missingVideos,
      scannedOnPage: items.length,
      validBattlesOnPage: battleItems.length - skippedShortsOnPage,
      skippedShortsOnPage,
      backfilledLinksOnPage,
      nextPageToken,
    };
  } catch (err: unknown) {
    console.error("Error scanning channel battles page:", err);
    const message = err instanceof Error ? err.message : "Failed to scan channel battles.";
    return { ok: false, error: message };
  }
}

/**
 * Phase 2 of Full-Channel Battle Importer:
 * Conflict-safely imports a chunk of already-enriched videos (up to 10 recommended,
 * sorted oldest-first by caller) into youtube_videos and optionally runs
 * ingestBattlesForVideos without redundant per-chunk revalidation.
 */
export async function importChannelVideosChunkAction(
  dbChannelId: string,
  videos: ScannedMissingVideo[],
  options: { autoCreateBattle: boolean }
): Promise<
  | { ok: true; results: ChannelChunkImportResult[] }
  | { ok: false; error: string }
> {
  if (!videos || videos.length === 0) {
    return { ok: true, results: [] };
  }

  const supabase = createAdminClient();

  try {
    // Ensure oldest-first ordering inside chunk so Part 1 creates before Part 2 links
    const orderedVideos = [...videos].sort((a, b) => {
      const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return ta - tb;
    });

    // Check which videos in this chunk already exist (safe whether or not youtube_id has a UNIQUE constraint)
    const chunkYtIds = orderedVideos.map((v) => v.youtubeId);
    const { data: preExistingRows, error: preCheckErr } = await supabase
      .from("youtube_videos")
      .select("id, youtube_id")
      .in("youtube_id", chunkYtIds);

    if (preCheckErr) {
      return { ok: false, error: preCheckErr.message };
    }

    const existingByYtId = new Map<string, string>();
    for (const row of (preExistingRows || []) as Array<{ id: string; youtube_id: string }>) {
      existingByYtId.set(row.youtube_id, row.id);
    }

    const newVideosToInsert = orderedVideos.filter((v) => !existingByYtId.has(v.youtubeId));
    const insertedByYtId = new Map<string, string>();

    if (newVideosToInsert.length > 0) {
      const payloads = newVideosToInsert.map((v) => ({
        youtube_id: v.youtubeId,
        youtube_title: v.title,
        youtube_description: v.description || null,
        duration_seconds: v.durationSeconds ?? null,
        view_count: v.viewCount || 0,
        published_at: v.publishedAt || null,
        youtube_channel_id: dbChannelId,
        status: "active",
      }));

      const { data: insertedRows, error: insertErr } = await supabase
        .from("youtube_videos")
        .insert(payloads)
        .select("id, youtube_id");

      if (insertErr) {
        return { ok: false, error: insertErr.message };
      }

      for (const row of (insertedRows || []) as Array<{ id: string; youtube_id: string }>) {
        insertedByYtId.set(row.youtube_id, row.id);
      }
    }

    // Run auto-battle ingestion oldest-first for all videos in this chunk (idempotent inside ingestor)
    const ingestByVideoId = new Map<
      string,
      {
        status: "linked" | "created_draft" | "needs_review" | "skipped" | "failed";
        battleId: string | null;
        reason?: string;
        unmatchedNames?: string[];
      }
    >();

    if (options.autoCreateBattle) {
      const orderedVideoDbIds = orderedVideos
        .map((v) => insertedByYtId.get(v.youtubeId) || existingByYtId.get(v.youtubeId))
        .filter((id): id is string => Boolean(id));

      if (orderedVideoDbIds.length > 0) {
        const ingestSummary = await ingestBattlesForVideos(orderedVideoDbIds, {
          revalidate: false,
        });
        for (const res of ingestSummary.results) {
          ingestByVideoId.set(res.videoId, {
            status: res.status === "pending" ? "skipped" : res.status,
            battleId: res.battleId,
            reason: res.meta?.reason,
            unmatchedNames: (res.meta?.unmatched_participants || []).map((u) => u.raw_name),
          });
        }
      }
    }

    const results: ChannelChunkImportResult[] = orderedVideos.map((v) => {
      const insertedId = insertedByYtId.get(v.youtubeId);
      const existingId = existingByYtId.get(v.youtubeId);
      const videoId = insertedId || existingId || null;
      const ingest = videoId ? ingestByVideoId.get(videoId) : undefined;

      return {
        youtubeId: v.youtubeId,
        videoId,
        alreadyExisted: !insertedId && Boolean(existingId),
        battleStatus: ingest?.status,
        battleId: ingest?.battleId ?? null,
        reason: ingest?.reason,
        unmatchedNames: ingest?.unmatchedNames,
      };
    });

    return { ok: true, results };
  } catch (err: unknown) {
    console.error("Error importing channel videos chunk:", err);
    const message = err instanceof Error ? err.message : "Failed to import video chunk.";
    return { ok: false, error: message };
  }
}

/**
 * Called once after a full scan or chunked import completes:
 * updates verified battle_video_count (if full scan finished) and revalidates caches once.
 */
export async function finalizeChannelImportAction(
  dbChannelId: string,
  options?: { battleVideoCount?: number; revalidate?: boolean }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = createAdminClient();

  try {
    if (typeof options?.battleVideoCount === "number" && options.battleVideoCount >= 0) {
      await supabase
        .from("youtube_channels")
        .update({ battle_video_count: options.battleVideoCount })
        .eq("id", dbChannelId);
    }

    if (options?.revalidate !== false) {
      try {
        revalidateTag("battles", "max");
        revalidatePath("/admin/battles");
        revalidatePath("/admin/youtube-videos");
        revalidatePath("/admin/youtube-channels");
      } catch {
        // Safe outside request context
      }
    }

    return { ok: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to finalize channel import.";
    return { ok: false, error: message };
  }
}

