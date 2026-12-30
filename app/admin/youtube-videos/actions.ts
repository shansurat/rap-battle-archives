"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createDraftEmceeAction } from "@/app/admin/emcees/actions";
import { generateChaptersWithGemini, getChaptersFromYoutubeLink } from "@/lib/gemini";
import { autoChapterizeVideo } from "@/lib/admin/video-chapterizer";
import { startVideoTranscription } from "@/lib/admin/video-transcription";
import { getBaseUrl } from "@/lib/utils";
import { resolveEventOrganizers, formatOrganizersLabel } from "@/lib/utils/event-organizers";
import { splitBattleSides, battleSlugFromTitle, extractBattleTitleAndPart, cleanName } from "@/lib/utils/battle-slug";
import { normalizeStageName } from "@/lib/utils/stage-name";
import type { BattleFormInitialValues } from "@/types/admin/battle-form";
import { AssemblyAI } from "assemblyai";
import { redis, CACHE_KEYS } from "@/lib/redis";
import { getYoutubeAudioUrl } from "@/lib/rapidapi";
import { getYoutubeVideoDetails } from "@/lib/youtube";
import { YoutubeTranscript } from 'youtube-transcript';
import {
  ingestBattleForVideo,
  ingestBattlesForVideos,
  type AutoBattleStatus,
} from "@/lib/admin/video-battle-ingestor";
import { isValidBattleVideo } from "@/lib/video-validation";

async function ensureAdminSession(): Promise<
  { ok: true; userId: string } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { ok: false, error: "Unauthorized: admin session required." };
  }

  // Mirror your exact role check from app/admin/layout.tsx here (e.g. checking profiles.role)
  return { ok: true, userId: user.id };
}

export async function refreshYoutubeVideoDetailsAction(videoId: string, youtubeId: string): Promise<VideoActionResult> {
  const supabase = createAdminClient();

  try {
    const details = await getYoutubeVideoDetails(youtubeId);

    const payload = {
      youtube_title: details.title,
      youtube_description: details.description,
      view_count: details.viewCount,
      duration_seconds: details.durationSeconds,
      published_at: details.publishedAt,
    };

    const { data: updatedVideo, error } = await supabase
      .from("youtube_videos")
      .update(payload)
      .eq("id", videoId)
      .select("*, youtube_video_transcriptions(id)")
      .single();

    if (error) return { ok: false, error: error.message };
    return { ok: true, data: updatedVideo };

  } catch (err: any) {
    console.error("Refresh YouTube Details Error:", err);
    return { ok: false, error: err.message || "Failed to refresh YouTube details." };
  }
}


const WORD_BOOST = [
  "bars", "rebuttal", "scheme", "battle", "emcee", "rounds", "freestyle",
  "written", "acapella", "multis", "punchline", "wordplay", "delivery",
  "flow", "double time", "spit", "lyricism", "stanzas", "verses",
  "FlipTop", "Sunugan", "Bahay Katay", "Motus", "G-Spot", "Ahon",
  "Isabuhay", "Bwelta Balentong", "Unibersikulo", "Pakusganay", "Anygma",
  "lodi", "petmalu", "werpa", "resbak", "banat", "bara", "tugma", "lapat",
  "paspasan", "hataw", "malupit", "astig", "pamatay", "bitaw",
  "Loonie", "Abra", "Smugglaz", "Shehyee", "Tipsy D", "Sinio", "Batas",
  "M-Zhayt", "Sixth Threat", "Pistolero", "Luxuria", "Goriong Talas",
  "Invictus", "Lanzeta", "Zaito", "Bassilyo", "Crazy G", "Flict-G",
  "Dello", "Target", "J-Skeet", "BLKD", "Shernan", "Hazky", "Ozarugami", "Oxsmugg",
  "Langit Lupa", "Write Off Way", "Jabo", "Si7ick", "Diddle", "Baltz", "bisaya", "Kuwagaguhan",
  "Floodway", "Raplines", "Ivar", "Tagalog", "Sak Maestro", "Process of Illumination", "Oza", "POI", "Katana", "Saint Ice", "Plazma", "Sur Henyo", "Marshall Bonifacio"
];

// include nicknames of emcees, current battlers on the tournament, or event

const aai = new AssemblyAI({
  apiKey: process.env.ASSEMBLYAI_API_KEY || "",
});

async function generateSignedUrl(supabase: any, path: string) {
  const { data, error } = await supabase.storage
    .from('audio')
    .createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) {
    throw new Error(`Failed to generate signed URL: ${error?.message || "Unknown error"}`);
  }
  return data.signedUrl;
}

type VideoActionResult =
  | { ok: true; id?: string; source?: string; data?: any }
  | { ok: false; error: string };


export async function createYoutubeVideoAction(formData: FormData): Promise<VideoActionResult> {
  const supabase = createAdminClient();

  const youtube_id = String(formData.get("youtube_id") || "").trim();
  const youtube_title = String(formData.get("youtube_title") || "").trim();
  const youtube_description = String(formData.get("youtube_description") || "").trim() || null;
  const duration_seconds = Number(formData.get("duration_seconds")) || null;
  const view_count = Number(formData.get("view_count")) || 0;
  const published_at = String(formData.get("published_at") || "").trim() || null;

  if (!youtube_id) return { ok: false, error: "YouTube ID is required." };
  if (!youtube_title) return { ok: false, error: "Title is required." };

  const payload = {
    youtube_id,
    youtube_title,
    youtube_description,
    duration_seconds,
    view_count,
    published_at,
  };

  const { data, error } = await supabase
    .from("youtube_videos")
    .insert([payload])
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id };
}

export async function updateYoutubeVideoAction(formData: FormData): Promise<VideoActionResult> {
  const supabase = createAdminClient();

  const id = String(formData.get("id") || "").trim();
  const youtube_id = String(formData.get("youtube_id") || "").trim();
  const youtube_title = String(formData.get("youtube_title") || "").trim();
  const youtube_description = String(formData.get("youtube_description") || "").trim() || null;
  const duration_seconds = Number(formData.get("duration_seconds")) || null;
  const view_count = Number(formData.get("view_count")) || 0;
  const published_at = String(formData.get("published_at") || "").trim() || null;

  if (!id) return { ok: false, error: "ID is required." };
  if (!youtube_id) return { ok: false, error: "YouTube ID is required." };
  if (!youtube_title) return { ok: false, error: "Title is required." };

  const payload = {
    youtube_id,
    youtube_title,
    youtube_description,
    duration_seconds,
    view_count,
    published_at,
  };

  const { error } = await supabase
    .from("youtube_videos")
    .update(payload)
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  return { ok: true, id };
}

export async function deleteYoutubeVideoAction(id: string): Promise<VideoActionResult> {
  const supabase = createAdminClient();

  const { error } = await supabase
    .from("youtube_videos")
    .delete()
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function deleteTranscriptionAction(videoId: string): Promise<VideoActionResult> {
  const supabase = createAdminClient();

  console.log(`[Delete] Attempting to delete transcription for video_id: ${videoId}`);

  // 1. Delete from DB
  const { data, error } = await supabase
    .from("youtube_video_transcriptions")
    .delete()
    .eq("video_id", videoId)
    .select();

  if (error) {
    console.error(`[Delete] Error for ${videoId}:`, error.message);
    return { ok: false, error: error.message };
  }

  console.log(`[Delete] Successfully deleted ${data?.length || 0} rows for ${videoId}`);

  // 2. Invalidate cache
  try {
    const cacheKey = CACHE_KEYS.transcription(videoId);
    await redis.del(cacheKey);
    console.log(`[Delete] Cache invalidated: ${cacheKey}`);
  } catch (err) {
    console.warn("[Redis] Delete error:", err);
  }

  return { ok: true };
}

export async function getTranscriptionAction(videoId: string) {
  const cacheKey = CACHE_KEYS.transcription(videoId);

  try {
    // 1. Try Redis first
    const cached = await redis.get(cacheKey);
    if (cached) {
      console.log(`[Redis] Cache hit for ${videoId}`);
      return { ok: true, data: cached };
    }
  } catch (err) {
    console.warn("[Redis] Read error:", err);
  }

  // 2. Fallback to Supabase
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("youtube_video_transcriptions")
    .select("*")
    .eq("video_id", videoId)
    .maybeSingle();

  if (error) return { ok: false, error: error.message };

  if (data && data.full_text) {
    try {
      // 3. Populate Redis for next time
      await redis.set(cacheKey, data, { ex: 3600 * 24 }); // Cache for 24 hours
    } catch (err) {
      console.warn("[Redis] Write error:", err);
    }
  }

  return { ok: true, data };
}

export async function updateTranscriptionAction(videoId: string, payload: { full_text: string, utterances?: any[], words?: any[] }): Promise<VideoActionResult> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("youtube_video_transcriptions")
    .update(payload)
    .eq("video_id", videoId);

  if (error) return { ok: false, error: error.message };

  // Update Redis cache with the new data
  try {
    const { data: updated } = await supabase
      .from("youtube_video_transcriptions")
      .select("*")
      .eq("video_id", videoId)
      .single();

    if (updated) {
      await redis.set(CACHE_KEYS.transcription(videoId), updated, { ex: 3600 * 24 });
    }
  } catch (err) {
    await redis.del(CACHE_KEYS.transcription(videoId));
  }

  return { ok: true };
}

export async function saveCompletedTranscriptionAndTriggerPipeline({
  assemblyId,
  videoId,
  transcript,
}: {
  assemblyId: string;
  videoId: string;
  transcript: any;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = createAdminClient();

  const utterances =
    transcript.utterances?.map((utt: any) => ({
      speaker: utt.speaker,
      text: utt.text,
      start: utt.start,
      end: utt.end,
      confidence: utt.confidence,
    })) || [];

  const words =
    transcript.words?.map((w: any) => ({
      text: w.text,
      start: w.start,
      end: w.end,
      confidence: w.confidence,
      speaker: w.speaker,
    })) || [];

  // 1. Save essential text first
  const primaryPayload = {
    full_text: transcript.text || "",
    confidence: transcript.confidence || null,
    language_code: transcript.language_code || "tl",
  };

  const { error: textError } = await supabase
    .from("youtube_video_transcriptions")
    .update(primaryPayload)
    .eq("assembly_id", assemblyId);

  if (textError) return { ok: false, error: `Text save failed: ${textError.message}` };

  // 2. Save heavy metadata separately
  const metaPayload = {
    utterances,
    words,
  };

  const { error: metaError } = await supabase
    .from("youtube_video_transcriptions")
    .update(metaPayload)
    .eq("assembly_id", assemblyId);

  if (metaError) {
    console.warn(`[Database] Metadata update timed out or failed for ${videoId}, but text was saved:`, metaError.message);
  }

  // Cache in Redis
  try {
    const { data: fullRecord } = await supabase
      .from("youtube_video_transcriptions")
      .select("*")
      .eq("assembly_id", assemblyId)
      .single();

    if (fullRecord) {
      await redis.set(CACHE_KEYS.transcription(videoId), fullRecord, { ex: 3600 * 24 });
    }
  } catch (err) {
    console.warn("[Redis] Post-completion cache error:", err);
  }

  // 3. Audio cleanup
  try {
    const { data: video } = await supabase
      .from("youtube_videos")
      .select("youtube_id, audio_storage_path")
      .eq("id", videoId)
      .single();

    if (video) {
      const storagePath = video.audio_storage_path || `youtube-audio/${video.youtube_id}.mp3`;
      console.log(`[Cleanup] Deleting audio from storage: ${storagePath}`);
      await supabase.storage.from("audio").remove([storagePath]);
      await supabase
        .from("youtube_videos")
        .update({ audio_storage_path: null })
        .eq("id", videoId);
    }
  } catch (cleanupErr) {
    console.error("[Cleanup] Failed during completion:", cleanupErr);
  }

  // 4. Auto-Chapterize if video is linked to a battle and doesn't already have chapters
  try {
    const { count: chapterCount } = await supabase
      .from("video_chapters")
      .select("id", { count: "exact", head: true })
      .eq("video_id", videoId);

    if (!chapterCount || chapterCount === 0) {
      // Check if linked to a battle
      const { count: partCount } = await supabase
        .from("battle_youtube_parts")
        .select("id", { count: "exact", head: true })
        .eq("youtube_video_id", videoId);

      if (typeof partCount === "number" && partCount > 0) {
        console.log(`[Pipeline] Auto-triggering chapterization for battle-linked video ${videoId}...`);
        try {
          after(async () => {
            await autoChapterizeVideo(videoId);
          });
        } catch {
          (async () => {
            await autoChapterizeVideo(videoId);
          })();
        }
      } else {
        console.log(`[Pipeline] Video ${videoId} is not linked to a battle yet. Skipping auto-chapterize.`);
      }
    }
  } catch (pipeErr) {
    console.error("[Pipeline] Error auto-triggering chapterization:", pipeErr);
  }

  return { ok: true };
}

export async function checkTranscriptionStatusAction(assemblyId: string, recordId: string): Promise<VideoActionResult & { status?: string }> {
  const supabase = createAdminClient();

  if (!process.env.ASSEMBLYAI_API_KEY) {
    return { ok: false, error: "AssemblyAI API Key not configured." };
  }

  try {
    const transcript = await aai.transcripts.get(assemblyId);

    if (transcript.status === "completed" || transcript.status === "error") {
      if (transcript.status === "completed") {
        const saveRes = await saveCompletedTranscriptionAndTriggerPipeline({
          assemblyId,
          videoId: recordId,
          transcript,
        });

        if (!saveRes.ok) {
          return { ok: false, error: saveRes.error || "Failed to save transcript results.", status: "error" };
        }

        return { ok: true, id: recordId, status: "completed" };
      } else {
        // Cleanup audio on error
        try {
          const { data: video } = await supabase
            .from("youtube_videos")
            .select("youtube_id, audio_storage_path")
            .eq("id", recordId)
            .single();

          if (video) {
            const storagePath = video.audio_storage_path || `youtube-audio/${video.youtube_id}.mp3`;
            await supabase.storage.from("audio").remove([storagePath]);
            await supabase
              .from("youtube_videos")
              .update({ audio_storage_path: null })
              .eq("id", recordId);
          }
        } catch (cleanupErr) {
          console.error("[Cleanup] Failed during error cleanup:", cleanupErr);
        }

        return { ok: false, error: transcript.error || "AssemblyAI transcription failed.", status: "error" };
      }
    }

    return { ok: true, id: recordId, status: transcript.status };
  } catch (err: any) {
    console.error("AssemblyAI Status Check Error:", err);
    return { ok: false, error: err.message || "Failed to check AssemblyAI status." };
  }
}


export async function startTranscriptionAction(videoId: string, youtubeId: string): Promise<VideoActionResult> {
  const res = await startVideoTranscription(videoId, youtubeId);
  if (!res.ok) {
    return { ok: false, error: res.error };
  }
  return { ok: true, id: res.id, source: res.source };
}

export async function transcribeWithYoutubeTranscriptAction(videoId: string, youtubeId: string): Promise<VideoActionResult> {
  const supabase = createAdminClient();

  try {
    console.log(`[YouTubeTranscript] Fetching for ${youtubeId}...`);
    const transcript = await YoutubeTranscript.fetchTranscript(youtubeId);

    if (!transcript || transcript.length === 0) {
      return { ok: false, error: "No transcript found on YouTube for this video." };
    }

    const fullText = transcript.map(t => t.text).join(" ");

    // Map to a format compatible with our 'words' or 'utterances' if needed
    // youtube-transcript returns { text, duration, offset } in milliseconds.
    // We split each segment's text into individual words and distribute their
    // start and end timestamps so it matches AssemblyAI's word-level format.
    const words: any[] = [];
    for (const t of transcript) {
      const segmentText = t.text || "";
      const segmentWords = segmentText.trim().split(/\s+/).filter(Boolean);
      if (segmentWords.length === 0) continue;

      const start = t.offset;
      const duration = t.duration;
      const totalChars = segmentWords.reduce((acc, w) => acc + w.length, 0);

      // Heuristic: Cap the effective duration for word timing to prevent 
      // slow-motion highlighting when YouTube captions linger on screen.
      // 75ms per character is roughly a moderate speaking rate.
      const maxSpeechDuration = totalChars * 75;
      const speechDuration = Math.min(duration, maxSpeechDuration);

      let currentOffset = start;

      for (let i = 0; i < segmentWords.length; i++) {
        const wordText = segmentWords[i];
        const wordDuration = (wordText.length / Math.max(1, totalChars)) * speechDuration;

        words.push({
          text: wordText,
          start: Math.floor(currentOffset),
          end: Math.floor(currentOffset + wordDuration),
          confidence: 1.0,
          speaker: "A",
          isLineBreak: i === segmentWords.length - 1
        });

        currentOffset += wordDuration;
      }
    }

    const payload = {
      video_id: videoId,
      full_text: fullText,
      words: words,
      language_code: "tl", // Default for the league, but youtube-transcript auto-detects
    };

    const { error: dbError } = await supabase
      .from("youtube_video_transcriptions")
      .upsert(payload, { onConflict: "video_id" });

    if (dbError) {
      console.error(`[Database] YouTube Transcript Upsert failed:`, dbError.message);
      return { ok: false, error: dbError.message };
    }

    // Invalidate cache
    await redis.del(CACHE_KEYS.transcription(videoId));

    return { ok: true, source: "youtube" };
  } catch (err: any) {
    console.error("YouTube Transcript Error:", err);
    const message = err.message || "";
    if (message.includes("Transcript is disabled")) {
      return { ok: false, error: "YouTube transcripts are disabled for this video. Please use the AI 'Analyze' button instead." };
    }
    return { ok: false, error: message || "Failed to fetch YouTube transcript." };
  }
}

export async function getAudioUrlAction(videoId: string): Promise<{ ok: true, url: string, source: string } | { ok: false, error: string }> {
  const supabase = createAdminClient();
  try {
    const { data: video, error: vError } = await supabase
      .from("youtube_videos")
      .select("youtube_id, audio_storage_path")
      .eq("id", videoId)
      .single();

    if (vError || !video?.youtube_id) {
      return { ok: false, error: "Video not found." };
    }

    const storagePath = video.audio_storage_path || `youtube-audio/${video.youtube_id}.mp3`;

    // 1. Check if it's already a full URL in the DB
    if (video.audio_storage_path && video.audio_storage_path.startsWith('http')) {
      return { ok: true, url: video.audio_storage_path, source: "database" };
    }

    // 2. Check if it exists in Supabase Storage (even if DB path is null)
    const pathParts = storagePath.split('/');
    const folder = pathParts.length > 1 ? pathParts.slice(0, -1).join('/') : '';
    const filename = pathParts[pathParts.length - 1];

    const { data: existingFile } = await supabase.storage
      .from('audio')
      .list(folder, { search: filename });

    if (existingFile && existingFile.length > 0 && existingFile.some(f => f.name === filename)) {
      const url = await generateSignedUrl(supabase, storagePath);
      return { ok: true, url, source: "supabase" };
    }

    // 3. Fallback to fresh RapidAPI
    const audioUrl = await getYoutubeAudioUrl(video.youtube_id);
    return { ok: true, url: audioUrl, source: "rapidapi" };
  } catch (err: any) {
    return { ok: false, error: err.message || "Failed to fetch audio URL." };
  }
}




export async function getTranscriptionsAction() {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("youtube_video_transcriptions")
    .select(`
      id,
      video_id,
      assembly_id,
      confidence,
      language_code,
      created_at,
      youtube_videos (
        title,
        youtube_id,
        thumbnail_url
      )
    `)
    .order("created_at", { ascending: false });

  if (error) return { ok: false, error: error.message };
  return { ok: true, data };
}

export interface MissingTranscriptionCandidate {
  id: string;
  youtube_id: string;
  youtube_title: string | null;
  title: string;
  battleId: string | null;
  battleName: string | null;
  published_at: string | null;
  view_count: number;
  duration_seconds: number | null;
  leagueId: string | null;
  leagueName: string | null;
  leagueIds: string[];
  leagueNames: string[];
  channelTitle: string | null;
}

export async function getMissingTranscriptionsAction(): Promise<
  { ok: true; data: MissingTranscriptionCandidate[] } | { ok: false; error: string }
> {
  const supabase = createAdminClient();
  const FETCH_CHUNK_SIZE = 1000;
  const allRows: any[] = [];
  const seenIds = new Set<string>();
  let from = 0;
  let hasMore = true;

  // Use a LEFT JOIN via !left to efficiently find videos without transcriptions across all backlog pages.
  // Enrich with linked battle, event multi-organizers, channel league, view count, date, and duration.
  while (hasMore) {
    const { data, error } = await supabase
      .from("youtube_videos")
      .select(`
        id,
        youtube_id,
        youtube_title,
        published_at,
        view_count,
        duration_seconds,
        created_at,
        youtube_channel:youtube_channel_id (
          id,
          channel_title,
          organization:organizations (
            id,
            name,
            slug
          )
        ),
        battle_youtube_parts (
          battle:battle_id (
            id,
            name,
            slug,
            event:event_id (
              id,
              event_name,
              organization:organization_id (
                id,
                name,
                slug
              ),
              event_organizations (
                organization_id,
                is_primary,
                sort_order,
                organization:organization_id (
                  id,
                  name,
                  slug
                )
              )
            )
          )
        ),
        youtube_video_transcriptions!left(id)
      `)
      .is("youtube_video_transcriptions", null)
      .order("view_count", { ascending: false, nullsFirst: false })
      .order("id", { ascending: true })
      .range(from, from + FETCH_CHUNK_SIZE - 1);

    if (error) {
      console.error("[Database] Error fetching missing transcriptions:", error.message);
      return { ok: false, error: error.message };
    }

    if (data && data.length > 0) {
      for (const row of data) {
        if (row?.id && !seenIds.has(row.id)) {
          seenIds.add(row.id);
          allRows.push(row);
        }
      }
      if (data.length < FETCH_CHUNK_SIZE) {
        hasMore = false;
      } else {
        from += FETCH_CHUNK_SIZE;
      }
    } else {
      hasMore = false;
    }
  }

  const normalized: MissingTranscriptionCandidate[] = allRows.map((row: any) => {
    const channel = Array.isArray(row.youtube_channel) ? row.youtube_channel[0] : row.youtube_channel;
    const channelOrg = channel?.organization
      ? Array.isArray(channel.organization)
        ? channel.organization[0]
        : channel.organization
      : null;

    const parts = Array.isArray(row.battle_youtube_parts) ? row.battle_youtube_parts : [];
    const firstPart = parts[0] || null;
    const battle = Array.isArray(firstPart?.battle) ? firstPart.battle[0] : firstPart?.battle;
    const event = Array.isArray(battle?.event) ? battle.event[0] : battle?.event;
    const eventOrganizers = resolveEventOrganizers(event);

    const leagueIds =
      eventOrganizers.length > 0
        ? eventOrganizers.map((o) => o.id)
        : channelOrg?.id
          ? [channelOrg.id]
          : [];
    const leagueNames =
      eventOrganizers.length > 0
        ? eventOrganizers.map((o) => o.name)
        : channelOrg?.name
          ? [channelOrg.name]
          : [];

    const youtubeTitle =
      typeof row.youtube_title === "string" && row.youtube_title.trim()
        ? row.youtube_title.trim()
        : null;
    const battleName =
      typeof battle?.name === "string" && battle.name.trim()
        ? battle.name.trim()
        : null;

    return {
      id: row.id,
      youtube_id: row.youtube_id,
      youtube_title: youtubeTitle,
      title: youtubeTitle || battleName || row.youtube_id,
      battleId: battle?.id || null,
      battleName,
      published_at: row.published_at || null,
      view_count: Number(row.view_count) || 0,
      duration_seconds: typeof row.duration_seconds === "number" ? row.duration_seconds : null,
      leagueId: leagueIds[0] || null,
      leagueName:
        eventOrganizers.length > 0
          ? formatOrganizersLabel(eventOrganizers)
          : channelOrg?.name || null,
      leagueIds,
      leagueNames,
      channelTitle: channel?.channel_title || null,
    };
  });

  return { ok: true, data: normalized };
}

/**
 * Gets an estimate of the total number of videos using pg_class.reltuples.
 * This is extremely fast and avoids COUNT(*) timeouts on large tables.
 */
export async function getYoutubeVideosCountEstimateAction(): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .rpc('get_table_count_estimate', { table_name: 'youtube_videos' });

  if (error) {
    // Fallback if RPC doesn't exist: query pg_class directly via select if possible, 
    // but better to just use a raw query if we have admin client.
    const { data: pgData, error: pgError } = await supabase
      .from('pg_class')
      .select('reltuples')
      .eq('relname', 'youtube_videos')
      .single();

    if (pgError) return { ok: false, error: pgError.message };
    return { ok: true, count: Math.max(0, Math.floor(Number((pgData as any).reltuples))) };
  }

  return { ok: true, count: data };
}

// Batch check multiple transcription statuses in a single server call.
// This avoids N separate round-trips for polling.
export async function batchCheckStatusesAction(
  items: { assemblyId: string; recordId: string }[]
): Promise<{ ok: true; results: Record<string, { status: string; error?: string }> } | { ok: false; error: string }> {
  if (!process.env.ASSEMBLYAI_API_KEY) {
    return { ok: false, error: "AssemblyAI API Key not configured." };
  }

  const supabase = createAdminClient();
  const results: Record<string, { status: string; error?: string }> = {};

  // Process all checks in parallel
  const checks = items.map(async ({ assemblyId, recordId }) => {
    try {
      const transcript = await aai.transcripts.get(assemblyId);

      if (transcript.status === "completed" || transcript.status === "error") {
        if (transcript.status === "completed") {
          await saveCompletedTranscriptionAndTriggerPipeline({
            assemblyId,
            videoId: recordId,
            transcript,
          });
        } else {
          // Cleanup audio
          try {
            const { data: video } = await supabase
              .from("youtube_videos")
              .select("youtube_id, audio_storage_path")
              .eq("id", recordId)
              .single();
            if (video) {
              const storagePath = video.audio_storage_path || `youtube-audio/${video.youtube_id}.mp3`;
              await supabase.storage.from("audio").remove([storagePath]);
              await supabase.from("youtube_videos").update({ audio_storage_path: null }).eq("id", recordId);
            }
          } catch { }
        }

        results[assemblyId] = {
          status: transcript.status,
          error: transcript.status === "error" ? (transcript.error || "AAI error") : undefined,
        };
      } else {
        results[assemblyId] = { status: transcript.status || "processing" };
      }
    } catch (err: any) {
      results[assemblyId] = { status: "error", error: err.message };
    }
  });

  await Promise.allSettled(checks);
  return { ok: true, results };
}

export async function getOrphanedAudioAction() {
  const supabase = createAdminClient();

  // Find videos that have an audio_storage_path AND already have a transcription (full_text not null)
  const { data, error } = await supabase
    .from("youtube_videos")
    .select(`
      id, 
      youtube_id, 
      youtube_title, 
      audio_storage_path, 
      youtube_video_transcriptions!inner(id, full_text)
    `)
    .not("audio_storage_path", "is", null)
    .not("youtube_video_transcriptions.full_text", "is", null)
    .limit(500);

  if (error) return { ok: false, error: error.message };
  return { ok: true, data };
}

export async function cleanupOrphanedAudioAction(videoIds: string[]) {
  const supabase = createAdminClient();
  const results = { success: 0, failed: 0, errors: [] as string[] };

  for (const id of videoIds) {
    try {
      const { data: video } = await supabase
        .from("youtube_videos")
        .select("youtube_id, audio_storage_path")
        .eq("id", id)
        .single();

      if (video && video.audio_storage_path) {
        // Delete from storage
        await supabase.storage.from('audio').remove([video.audio_storage_path]);

        // Clear DB path
        await supabase
          .from("youtube_videos")
          .update({ audio_storage_path: null })
          .eq("id", id);

        results.success++;
      }
    } catch (err: any) {
      results.failed++;
      results.errors.push(err.message);
    }
  }

  return { ok: true, ...results };
}

export async function getVideoChaptersAction(videoId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("video_chapters")
    .select("*")
    .eq("video_id", videoId)
    .order("timestamp_start", { ascending: true });

  if (error) return { ok: false, error: error.message };
  return { ok: true, data };
}

export async function createVideoChapterAction(formData: FormData): Promise<VideoActionResult> {
  const supabase = await createClient();

  const video_id = String(formData.get("video_id") || "").trim();
  const chapter_title = String(formData.get("chapter_title") || "").trim();
  const chapter_type = String(formData.get("chapter_type") || "").trim();
  const timestamp_start = String(formData.get("timestamp_start") || "").trim();
  const timestamp_end = String(formData.get("timestamp_end") || "").trim() || null;

  if (!video_id || !chapter_title || !timestamp_start) {
    return { ok: false, error: "Missing required fields." };
  }

  const { data, error } = await supabase
    .from("video_chapters")
    .insert([{
      video_id,
      chapter_title,
      chapter_type,
      timestamp_start,
      timestamp_end
    }])
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id };
}

export async function updateVideoChapterAction(formData: FormData): Promise<VideoActionResult> {
  const supabase = await createClient();

  const id = String(formData.get("id") || "").trim();
  const chapter_title = String(formData.get("chapter_title") || "").trim();
  const chapter_type = String(formData.get("chapter_type") || "").trim();
  const timestamp_start = String(formData.get("timestamp_start") || "").trim();
  const timestamp_end = String(formData.get("timestamp_end") || "").trim() || null;

  if (!id) return { ok: false, error: "ID is required." };

  const { error } = await supabase
    .from("video_chapters")
    .update({
      chapter_title,
      chapter_type,
      timestamp_start,
      timestamp_end
    })
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  return { ok: true, id };
}

export async function deleteVideoChapterAction(id: string): Promise<VideoActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("video_chapters")
    .delete()
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

async function doMagicLoadChapters(videoId: string, analysisData: any, emcees: string[], judges: string[], source: 'utterances' | 'youtube') {
  try {
    let generatedChapters;
    if (source === 'utterances') {
      generatedChapters = await generateChaptersWithGemini(analysisData, emcees, judges);
    } else {
      generatedChapters = await getChaptersFromYoutubeLink(analysisData);
    }

    if (!Array.isArray(generatedChapters)) {
      throw new Error("AI could not identify any chapters in the source text.");
    }

    const adminSupabase = await createAdminClient();

    // Delete all current chapters for this video
    await adminSupabase.from("video_chapters").delete().eq("video_id", videoId);

    // Insert new chapters
    const chaptersToInsert = generatedChapters.map((ch: any) => {
      let chapterType = String(ch.chapter_type || '').toLowerCase().trim();

      const typeMap: Record<string, string> = {
        'decision': 'judging',
        'verdict': 'judging',
        'intro': 'promo',
        'outro': 'promo',
        'pre-battle interview': 'interview',
        'post-battle interview': 'interview',
        'shoutout': 'promo',
        'shoutouts': 'promo',
      };

      if (typeMap[chapterType]) {
        chapterType = typeMap[chapterType];
      }

      const validTypes = ["coin_toss", "round", "judging", "interview", "promo"];
      if (!validTypes.includes(chapterType)) {
        chapterType = "promo"; // default fallback
      }

      return {
        video_id: videoId,
        chapter_title: ch.chapter_title,
        chapter_type: chapterType,
        timestamp_start: ch.timestamp_start,
        timestamp_end: ch.timestamp_end
      };
    });

    const { error: insertError } = await adminSupabase
      .from("video_chapters")
      .insert(chaptersToInsert);

    if (insertError) {
      console.error("Batch Insertion Error:", insertError);
      throw new Error("Failed to persist magic chapters to database.");
    }

    // Update status in Redis
    await redis.set(
      CACHE_KEYS.chapterStatus(videoId),
      { status: 'completed' },
      { ex: 3600 } // Keep for 1 hour
    );
  } catch (err: any) {
    console.error("Background Chapter Generation Error:", err);
    await redis.set(
      CACHE_KEYS.chapterStatus(videoId),
      { status: 'error', error: err.message || "An unexpected error occurred during AI analysis." },
      { ex: 3600 } // Keep for 1 hour
    );
  }
}

export async function getChapterGenerationStatusAction(
  videoId: string
): Promise<{ ok: boolean; status?: 'processing' | 'completed' | 'error'; error?: string }> {
  try {
    const statusData = await redis.get<{ status: 'processing' | 'completed' | 'error'; error?: string }>(
      CACHE_KEYS.chapterStatus(videoId)
    );

    if (statusData) {
      return { ok: true, status: statusData.status, error: statusData.error };
    }

    // Fallback: check if chapters exist in the database
    const supabase = await createClient();
    const { count, error } = await supabase
      .from("video_chapters")
      .select("id", { count: "exact", head: true })
      .eq("video_id", videoId);

    if (!error && count && count > 0) {
      return { ok: true, status: "completed" };
    }

    return { ok: true };
  } catch (err: any) {
    console.error("Error checking chapter generation status:", err);
    return { ok: false, error: err.message || "Failed to check chapter status." };
  }
}

export async function magicLoadChaptersAction(videoId: string, source: 'utterances' | 'youtube' = 'utterances'): Promise<VideoActionResult> {
  // If source is utterances, use the unified autoChapterizeVideo engine
  if (source === 'utterances') {
    try {
      after(async () => {
        await autoChapterizeVideo(videoId, { force: true });
      });
    } catch {
      (async () => {
        await autoChapterizeVideo(videoId, { force: true });
      })();
    }
    return { ok: true };
  }

  const supabase = await createClient();

  // 1. Check if already processing in Redis
  try {
    const statusData = await redis.get<{ status: string }>(CACHE_KEYS.chapterStatus(videoId));
    if (statusData?.status === 'processing') {
      return { ok: true }; // Already running
    }
  } catch (err) {
    console.warn("Redis check error:", err);
  }

  // 2. Get Required Data (YouTube link fallback mode)
  const { data: video, error: vError } = await supabase
    .from("youtube_videos")
    .select("youtube_id, youtube_description")
    .eq("id", videoId)
    .maybeSingle();

  if (vError || !video) return { ok: false, error: "Video not found." };

  const analysisData = `https://www.youtube.com/watch?v=${video.youtube_id}`;

  // Get referring battles and their participants to pass emcee names
  const { data: parts } = await supabase
    .from("battle_youtube_parts")
    .select(`
      battle:battles(
        battle_participants(
          billed_as,
          emcee:emcees(stage_name)
        ),
        battle_judgments(
          voted_for_team,
          judge:judges(
            guest_name,
            emcee:emcees(stage_name)
          )
        )
      )
    `)
    .eq("youtube_video_id", videoId);

  const emcees: string[] = [];
  if (parts) {
    for (const part of parts) {
      const battle = part.battle as any;
      if (battle?.battle_participants) {
        for (const p of battle.battle_participants) {
          const name = p.billed_as || p.emcee?.stage_name;
          if (name && !emcees.includes(name)) {
            emcees.push(name);
          }
        }
      }
    }
  }

  const judges: string[] = [];
  if (parts) {
    for (const part of parts) {
      const battle = part.battle as any;
      if (battle?.battle_judgments) {
        for (const p of battle.battle_judgments) {
          const name = p.judge?.guest_name || p.judge?.emcee?.stage_name;
          if (name && !judges.includes(name)) {
            judges.push(name);
          }
        }
      }
    }
  }

  console.log({ emcees, judges });

  // Set processing state in Redis
  try {
    await redis.set(
      CACHE_KEYS.chapterStatus(videoId),
      { status: 'processing' },
      { ex: 3600 }
    );
  } catch (err: any) {
    console.warn("Failed to set processing state in Redis:", err);
  }

  // 3. Trigger background execution using after()
  try {
    after(async () => {
      await doMagicLoadChapters(videoId, analysisData, emcees, judges, source);
    });
  } catch {
    (async () => {
      await doMagicLoadChapters(videoId, analysisData, emcees, judges, source);
    })();
  }

  return { ok: true };
}


function formatTimestamp(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export async function deleteAllVideoChaptersAction(videoId: string): Promise<VideoActionResult> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("video_chapters")
    .delete()
    .eq("video_id", videoId);

  if (error) {
    console.error("[deleteAllVideoChaptersAction] error:", error);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function getMissingChaptersAction(): Promise<{ ok: boolean, data?: any[], error?: string }> {
  const supabase = createAdminClient();
  const allData: any[] = [];
  const FETCH_CHUNK_SIZE = 1000;
  let from = 0;
  let to = FETCH_CHUNK_SIZE - 1;
  let hasMore = true;

  try {
    while (hasMore) {
      const { data: chunk, error } = await supabase
        .rpc('get_videos_missing_chapters')
        .range(from, to);

      if (error) throw error;

      if (chunk && chunk.length > 0) {
        allData.push(...chunk);
        if (chunk.length < FETCH_CHUNK_SIZE) {
          hasMore = false;
        } else {
          from += FETCH_CHUNK_SIZE;
          to += FETCH_CHUNK_SIZE;
        }
      } else {
        hasMore = false;
      }
    }
  } catch (rpcErr: any) {
    console.warn("[RPC Fallback] RPC failed or range failed, falling back to query:", rpcErr.message);

    // Fallback if RPC doesn't exist yet
    const fallbackData: any[] = [];
    let fFrom = 0;
    let fTo = FETCH_CHUNK_SIZE - 1;
    let fHasMore = true;

    try {
      while (fHasMore) {
        const { data: chunk, error: fallbackError } = await supabase
          .from('youtube_videos')
          .select(`
            id, 
            youtube_id, 
            youtube_title,
            published_at,
            view_count,
            youtube_video_transcriptions!inner(id),
            video_chapters!video_chapters_video_id_fkey(id)
          `)
          .range(fFrom, fTo);

        if (fallbackError) return { ok: false, error: fallbackError.message };

        if (chunk && chunk.length > 0) {
          fallbackData.push(...chunk);
          if (chunk.length < FETCH_CHUNK_SIZE) {
            fHasMore = false;
          } else {
            fFrom += fTo + 1;
            fTo += FETCH_CHUNK_SIZE;
          }
        } else {
          fHasMore = false;
        }
      }
      const filtered = fallbackData?.filter((v: any) => !v.video_chapters || v.video_chapters.length === 0) || [];
      allData.push(...filtered);
    } catch (fallbackErr: any) {
      return { ok: false, error: fallbackErr.message };
    }
  }

  let videos = allData;

  // Fetch active chapter generation statuses from Redis
  if (videos.length > 0) {
    try {
      const keys = videos.map((v: any) => CACHE_KEYS.chapterStatus(v.id));
      const CHUNK_SIZE = 500;
      const RedisStatuses: any[] = [];

      for (let i = 0; i < keys.length; i += CHUNK_SIZE) {
        const chunk = keys.slice(i, i + CHUNK_SIZE);
        const res = await redis.mget<any[]>(...chunk);
        RedisStatuses.push(...res);
      }

      videos = videos.map((v: any, index: number) => {
        const cached = RedisStatuses[index];
        return {
          ...v,
          chapter_status: cached ? cached.status : null,
          chapter_error: cached ? cached.error : null
        };
      });
    } catch (err) {
      console.warn("Failed to check chapter statuses from Redis:", err);
    }
  }

  return { ok: true, data: videos };
}

function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = trimmed.match(regExp);

  if (match && match[2].length === 11) {
    return match[2];
  }

  return null;
}

export async function fetchYoutubeVideoDetailsAction(
  youtubeIdOrUrl: string
): Promise<{ ok: true; data: { youtube_id: string; title: string; description: string; durationSeconds: number; viewCount: number; publishedAt: string; exists_in_db?: boolean; existing_id?: string } } | { ok: false; error: string }> {
  try {
    const youtubeId = extractYoutubeId(youtubeIdOrUrl);
    if (!youtubeId) {
      return { ok: false, error: "Invalid YouTube ID or URL format." };
    }

    const details = await getYoutubeVideoDetails(youtubeId);

    // Check if it already exists in our database
    const supabase = createAdminClient();
    const { data: existing } = await supabase
      .from("youtube_videos")
      .select("id")
      .eq("youtube_id", youtubeId)
      .maybeSingle();

    return {
      ok: true,
      data: {
        youtube_id: youtubeId,
        title: details.title,
        description: details.description || "",
        durationSeconds: details.durationSeconds || 0,
        viewCount: details.viewCount || 0,
        publishedAt: details.publishedAt ? details.publishedAt.split("T")[0] : "",
        exists_in_db: !!existing,
        existing_id: existing?.id,
      },
    };
  } catch (err: any) {
    console.error("fetchYoutubeVideoDetailsAction error:", err);
    return { ok: false, error: err.message || "Failed to fetch details from YouTube API." };
  }
}

export async function clearChapterStatusesAction(videoIds: string[]): Promise<VideoActionResult> {
  try {
    if (videoIds.length === 0) return { ok: true };
    const keys = videoIds.map(id => CACHE_KEYS.chapterStatus(id));
    const CHUNK_SIZE = 100;
    for (let i = 0; i < keys.length; i += CHUNK_SIZE) {
      const chunk = keys.slice(i, i + CHUNK_SIZE);
      await redis.del(...chunk);
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message || "Failed to clear statuses" };
  }
}

export async function getAllVideosAction(): Promise<{ ok: boolean, data?: any[], error?: string }> {
  const supabase = createAdminClient();
  const allData: any[] = [];
  const FETCH_CHUNK_SIZE = 1000;
  let from = 0;
  let to = FETCH_CHUNK_SIZE - 1;
  let hasMore = true;

  try {
    while (hasMore) {
      const { data: chunk, error } = await supabase
        .from("youtube_videos")
        .select("id, youtube_id, youtube_title")
        .order("published_at", { ascending: false })
        .range(from, to);

      if (error) throw error;

      if (chunk && chunk.length > 0) {
        allData.push(...chunk);
        if (chunk.length < FETCH_CHUNK_SIZE) {
          hasMore = false;
        } else {
          from += FETCH_CHUNK_SIZE;
          to += FETCH_CHUNK_SIZE;
        }
      } else {
        hasMore = false;
      }
    }
    return { ok: true, data: allData };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "An unexpected database error occurred.";
    console.error("[Database] Error fetching all videos:", message);
    return { ok: false, error: message };
  }
}

export async function generateBattleForVideoAction(
  videoId: string
): Promise<VideoActionResult & { battleId?: string; status?: string; reason?: string }> {

  const auth = await ensureAdminSession();
  if (!auth.ok) return { ok: false, error: auth.error };

  try {
    const res = await ingestBattleForVideo(videoId, { force: true });
    if (res.status === "failed" || res.status === "skipped") {
      return {
        ok: false,
        error: res.meta.reason || "Could not create or link a battle for this video.",
      };
    }

    return {
      ok: true,
      id: videoId,
      battleId: res.battleId || undefined,
      status: res.status,
      reason: res.meta.reason,
    };
  } catch (err: unknown) {
    console.error("Error generating battle for video:", err);
    const message = err instanceof Error ? err.message : "Failed to generate battle.";
    return { ok: false, error: message };
  }
}

export interface UnlinkedVideoCandidate {
  id: string;
  youtube_id: string;
  youtube_title: string;
  duration_seconds: number | null;
  published_at: string | null;
  view_count: number;
  isLikelyBattle: boolean;
  auto_battle_status: AutoBattleStatus | null;
  leagueId: string | null;
  leagueName: string | null;
  channelTitle: string | null;
}

export async function getUnlinkedVideosForBattlesAction(): Promise<{
  ok: boolean;
  data?: UnlinkedVideoCandidate[];
  error?: string;
}> {
  const auth = await ensureAdminSession();
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = createAdminClient();
  const unlinked: UnlinkedVideoCandidate[] = [];
  const seenIds = new Set<string>();
  const FETCH_CHUNK_SIZE = 1000;
  let from = 0;
  let hasMore = true;

  try {
    while (hasMore) {
      const { data: chunk, error } = await supabase
        .from("youtube_videos")
        .select(`
          id,
          youtube_id,
          youtube_title,
          duration_seconds,
          published_at,
          view_count,
          auto_battle_status,
          youtube_channel:youtube_channel_id (
            id,
            channel_title,
            organization:organizations (
              id,
              name,
              slug
            )
          ),
          battle_youtube_parts!left(id)
        `)
        .is("battle_youtube_parts", null)
        .order("published_at", { ascending: true, nullsFirst: false })
        .order("id", { ascending: true })
        .range(from, from + FETCH_CHUNK_SIZE - 1);

      if (error) throw error;

      if (chunk && chunk.length > 0) {
        for (const row of chunk as any[]) {
          if (!row?.id || seenIds.has(row.id)) continue;
          seenIds.add(row.id);

          const title = row.youtube_title || "";
          const duration = typeof row.duration_seconds === "number" ? row.duration_seconds : null;
          const isShort = duration !== null && duration > 0 && duration < 120;
          const isLikelyBattle = isValidBattleVideo(title) && !isShort;

          const channel = Array.isArray(row.youtube_channel)
            ? row.youtube_channel[0]
            : row.youtube_channel;
          const channelOrg = channel?.organization
            ? Array.isArray(channel.organization)
              ? channel.organization[0]
              : channel.organization
            : null;

          unlinked.push({
            id: row.id,
            youtube_id: row.youtube_id,
            youtube_title: title || row.youtube_id,
            duration_seconds: duration,
            published_at: row.published_at || null,
            view_count: Number(row.view_count) || 0,
            isLikelyBattle,
            auto_battle_status: (row.auto_battle_status as AutoBattleStatus) || null,
            leagueId: channelOrg?.id || channel?.id || null,
            leagueName: channelOrg?.name || channel?.channel_title || null,
            channelTitle: channel?.channel_title || null,
          });
        }

        if (chunk.length < FETCH_CHUNK_SIZE) {
          hasMore = false;
        } else {
          from += FETCH_CHUNK_SIZE;
        }
      } else {
        hasMore = false;
      }
    }

    return { ok: true, data: unlinked };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch unlinked videos.";
    console.error("[Database] Error fetching unlinked videos for battles:", message);
    return { ok: false, error: message };
  }
}

export interface BatchBattleChunkItemResult {
  videoId: string;
  status: AutoBattleStatus;
  battleId: string | null;
  reason?: string;
  unmatchedNames: string[];
}

export async function batchIngestBattlesChunkAction(
  videoIds: string[],
  options?: { force?: boolean }
): Promise<{
  ok: boolean;
  results?: BatchBattleChunkItemResult[];
  error?: string;
}> {
  const auth = await ensureAdminSession();
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!videoIds || videoIds.length === 0) {
    return { ok: true, results: [] };
  }

  try {
    const summary = await ingestBattlesForVideos(videoIds, { force: options?.force });
    const results: BatchBattleChunkItemResult[] = summary.results.map((r) => ({
      videoId: r.videoId,
      status: r.status,
      battleId: r.battleId,
      reason: r.meta.reason,
      unmatchedNames: (r.meta.unmatched_participants || []).map((u) => u.raw_name),
    }));
    return { ok: true, results };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Batch battle ingestion chunk failed.";
    console.error("[AutoBattle] Batch chunk error:", message);
    return { ok: false, error: message };
  }
}

export async function getBattleIngestStatusesAction(
  videoIds: string[]
): Promise<{
  ok: boolean;
  results?: BatchBattleChunkItemResult[];
  error?: string;
}> {
  const auth = await ensureAdminSession();
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!videoIds || videoIds.length === 0) {
    return { ok: true, results: [] };
  }

  const supabase = createAdminClient();
  try {
    const { data, error } = await supabase
      .from("youtube_videos")
      .select(
        "id, auto_battle_status, auto_battle_id, auto_battle_meta, battle_youtube_parts(battle_id)"
      )
      .in("id", videoIds);

    if (error) throw error;

    const results: BatchBattleChunkItemResult[] = (data || []).map((row: any) => {
      const linkedPartBattleId = Array.isArray(row.battle_youtube_parts)
        ? row.battle_youtube_parts[0]?.battle_id || null
        : null;
      const meta = row.auto_battle_meta || {};
      const status: AutoBattleStatus =
        row.auto_battle_status || (linkedPartBattleId ? "linked" : "failed");

      return {
        videoId: row.id,
        status,
        battleId: row.auto_battle_id || linkedPartBattleId || null,
        reason: typeof meta.reason === "string" ? meta.reason : undefined,
        unmatchedNames: Array.isArray(meta.unmatched_participants)
          ? meta.unmatched_participants.map((u: any) => String(u.raw_name || "")).filter(Boolean)
          : [],
      };
    });

    return { ok: true, results };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to reconcile battle ingest statuses.";
    return { ok: false, error: message };
  }
}

export interface UnmatchedEmceeOccurrence {
  videoId: string;
  youtubeId: string;
  videoTitle: string;
  battleId: string;
  teamSide: string;
  rawName: string;
}

export interface UnmatchedEmceeGroup {
  key: string;
  displayName: string;
  rawNames: string[];
  suggestions: Array<{ id: string; stage_name: string; slug: string; score: number }>;
  occurrences: UnmatchedEmceeOccurrence[];
}

export interface OtherNeedsReviewVideo {
  videoId: string;
  youtubeId: string;
  videoTitle: string;
  battleId: string | null;
  reason: string;
}

export async function getNeedsReviewEmceeGroupsAction(): Promise<{
  ok: boolean;
  data?: UnmatchedEmceeGroup[];
  otherVideos?: OtherNeedsReviewVideo[];
  error?: string;
}> {
  const auth = await ensureAdminSession();
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = createAdminClient();

  try {
    const FETCH_CHUNK_SIZE = 1000;
    const rows: any[] = [];
    const seenIds = new Set<string>();
    let from = 0;
    let hasMore = true;

    while (hasMore) {
      const { data: chunk, error } = await supabase
        .from("youtube_videos")
        .select("id, youtube_id, youtube_title, auto_battle_id, auto_battle_meta")
        .eq("auto_battle_status", "needs_review")
        .order("published_at", { ascending: false, nullsFirst: false })
        .order("id", { ascending: true })
        .range(from, from + FETCH_CHUNK_SIZE - 1);

      if (error) throw error;

      if (chunk && chunk.length > 0) {
        for (const row of chunk) {
          if (row?.id && !seenIds.has(row.id)) {
            seenIds.add(row.id);
            rows.push(row);
          }
        }
        if (chunk.length < FETCH_CHUNK_SIZE) {
          hasMore = false;
        } else {
          from += FETCH_CHUNK_SIZE;
        }
      } else {
        hasMore = false;
      }
    }

    const groupMap = new Map<string, UnmatchedEmceeGroup>();
    const otherVideos: OtherNeedsReviewVideo[] = [];

    for (const row of rows) {
      const battleId: string | null = row.auto_battle_id || null;
      const rawUnmatched = Array.isArray(row.auto_battle_meta?.unmatched_participants)
        ? row.auto_battle_meta.unmatched_participants
        : [];

      const validUnmatched = rawUnmatched.filter(
        (u: any) => String(u?.raw_name || "").trim().length > 0
      );

      // Surface non-emcee needs_review items (or videos missing a linked battle) separately
      if (!battleId || validUnmatched.length === 0) {
        otherVideos.push({
          videoId: row.id,
          youtubeId: row.youtube_id,
          videoTitle: row.youtube_title || row.youtube_id,
          battleId,
          reason:
            typeof row.auto_battle_meta?.reason === "string" && row.auto_battle_meta.reason.trim()
              ? row.auto_battle_meta.reason.trim()
              : battleId
                ? "Flagged for manual review."
                : "No battle linked — inspect video manually.",
        });
        continue;
      }

      for (const u of validUnmatched) {
        const rawName = String(u.raw_name || "").trim();
        const normalized = normalizeStageName(rawName);
        const key = normalized.toLowerCase();

        let group = groupMap.get(key);
        if (!group) {
          group = {
            key,
            displayName: normalized,
            rawNames: [],
            suggestions: [],
            occurrences: [],
          };
          groupMap.set(key, group);
        }

        if (!group.rawNames.includes(rawName)) {
          group.rawNames.push(rawName);
        }

        if (Array.isArray(u.suggestions)) {
          for (const s of u.suggestions) {
            if (s?.id && !group.suggestions.some((ex) => ex.id === s.id)) {
              group.suggestions.push({
                id: s.id,
                stage_name: s.stage_name,
                slug: s.slug,
                score: typeof s.score === "number" ? s.score : 1,
              });
            }
          }
          group.suggestions.sort((a, b) => a.score - b.score);
          group.suggestions = group.suggestions.slice(0, 3);
        }

        group.occurrences.push({
          videoId: row.id,
          youtubeId: row.youtube_id,
          videoTitle: row.youtube_title || row.youtube_id,
          battleId,
          teamSide: u.team_side || "a",
          rawName,
        });
      }
    }

    const groups = Array.from(groupMap.values()).sort(
      (a, b) => b.occurrences.length - a.occurrences.length || a.displayName.localeCompare(b.displayName)
    );

    return { ok: true, data: groups, otherVideos };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to load unmatched emcees for review.";
    console.error("[AutoBattle] getNeedsReviewEmceeGroupsAction error:", message);
    return { ok: false, error: message };
  }
}

async function syncDraftBattleNameAndSlug(supabase: any, battleId: string) {
  const { data: battle } = await supabase
    .from("battles")
    .select("id, name, slug, status")
    .eq("id", battleId)
    .maybeSingle();

  if (!battle || battle.status !== "draft") return;

  const { data: parts } = await supabase
    .from("battle_participants")
    .select("team_side, billed_as, emcee:emcees(stage_name)")
    .eq("battle_id", battleId);

  if (!parts || parts.length === 0) return;

  const sidesMap = new Map<string, string[]>();
  for (const p of parts as any[]) {
    const side = String(p.team_side || "a").toLowerCase();
    const emceeObj = Array.isArray(p.emcee) ? p.emcee[0] : p.emcee;
    const name = String(emceeObj?.stage_name || p.billed_as || "").trim();
    if (!name) continue;
    const list = sidesMap.get(side) || [];
    if (!list.includes(name)) list.push(name);
    sidesMap.set(side, list);
  }

  const sortedSides = Array.from(sidesMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, names]) => names.join(" & "))
    .filter(Boolean);

  if (sortedSides.length < 2) return;

  const newName =
    sortedSides.length >= 4
      ? `Royal Rumble: ${sortedSides.join(" vs ")}`
      : sortedSides.join(" vs ");

  const newSlug = battleSlugFromTitle(newName);
  const updates: Record<string, string> = {};

  if (newName && newName !== battle.name) {
    updates.name = newName;
  }

  if (newSlug && newSlug !== battle.slug) {
    const { data: conflict } = await supabase
      .from("battles")
      .select("id")
      .eq("slug", newSlug)
      .neq("id", battleId)
      .maybeSingle();

    if (!conflict) {
      updates.slug = newSlug;
    }
  }

  if (Object.keys(updates).length > 0) {
    await supabase.from("battles").update(updates).eq("id", battleId);
  }
}

export async function resolveUnmatchedEmceeGroupAction(params: {
  mode: "create_draft" | "link_existing" | "dismiss";
  displayName: string;
  emceeId?: string;
  saveAlias?: boolean;
  occurrences: Array<{
    videoId: string;
    battleId: string;
    teamSide: string;
    rawName: string;
  }>;
}): Promise<{
  ok: boolean;
  emceeId?: string;
  emceeName?: string;
  resolvedBattles?: number;
  clearedVideos?: number;
  error?: string;
}> {
  const auth = await ensureAdminSession();
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = createAdminClient();

  try {
    const normalizedName = normalizeStageName(params.displayName);
    let targetEmceeId: string | undefined;
    let targetEmceeName = normalizedName;

    if (params.mode === "create_draft") {
      if (!normalizedName) return { ok: false, error: "Stage name is required." };
      const draftRes = await createDraftEmceeAction(normalizedName);
      if (!draftRes.ok) {
        return { ok: false, error: draftRes.error || "Failed to create draft emcee." };
      }
      targetEmceeId = draftRes.data.id;
      targetEmceeName = draftRes.data.stage_name;
    } else if (params.mode === "link_existing") {
      if (!params.emceeId) {
        return { ok: false, error: "Please select an existing emcee to link." };
      }
      const { data: emceeRow, error: emceeErr } = await supabase
        .from("emcees")
        .select("id, stage_name, aliases")
        .eq("id", params.emceeId)
        .single();

      if (emceeErr || !emceeRow) {
        return { ok: false, error: "Selected emcee could not be found." };
      }

      targetEmceeId = emceeRow.id;
      targetEmceeName = emceeRow.stage_name || normalizedName;

      // Save every raw spelling variant from the video titles so future scrapes auto-match
      if (params.saveAlias) {
        const existingAliases: string[] = Array.isArray(emceeRow.aliases) ? emceeRow.aliases : [];
        const lowerStage = (emceeRow.stage_name || "").toLowerCase().trim();
        const lowerAliasSet = new Set(existingAliases.map((a) => a.toLowerCase().trim()));
        const newAliases: string[] = [];

        const rawCandidates = params.occurrences
          .map((o) => normalizeStageName(o.rawName).trim())
          .filter(Boolean);

        for (const candidate of rawCandidates) {
          const lower = candidate.toLowerCase();
          if (lower !== lowerStage && !lowerAliasSet.has(lower)) {
            lowerAliasSet.add(lower);
            newAliases.push(candidate);
          }
        }

        if (newAliases.length > 0) {
          await supabase
            .from("emcees")
            .update({ aliases: [...existingAliases, ...newAliases] })
            .eq("id", emceeRow.id);
        }
      }
    }

    // 1. Insert battle_participants for every affected battle (idempotent)
    let resolvedBattles = 0;
    if (params.mode !== "dismiss" && targetEmceeId) {
      const uniqueBattleOccs = new Map<
        string,
        { battleId: string; teamSide: string; rawName: string }
      >();
      for (const occ of params.occurrences) {
        if (!uniqueBattleOccs.has(occ.battleId)) {
          uniqueBattleOccs.set(occ.battleId, {
            battleId: occ.battleId,
            teamSide: occ.teamSide || "a",
            rawName: occ.rawName,
          });
        }
      }

      const battleIds = Array.from(uniqueBattleOccs.keys());
      if (battleIds.length > 0) {
        const { data: existingParts } = await supabase
          .from("battle_participants")
          .select("battle_id, emcee_id")
          .in("battle_id", battleIds)
          .eq("emcee_id", targetEmceeId);

        const alreadyLinkedBattles = new Set(
          (existingParts || []).map((p: any) => p.battle_id)
        );

        const inserts = Array.from(uniqueBattleOccs.values())
          .filter((occ) => !alreadyLinkedBattles.has(occ.battleId))
          .map((occ) => ({
            battle_id: occ.battleId,
            emcee_id: targetEmceeId!,
            team_side: occ.teamSide,
            billed_as: targetEmceeName,
            is_unofficial: false,
          }));

        if (inserts.length > 0) {
          const { error: partErr } = await supabase
            .from("battle_participants")
            .insert(inserts);
          if (partErr) {
            return { ok: false, error: `Failed to link battle participants: ${partErr.message}` };
          }
          resolvedBattles = inserts.length;
        }
      }
    }

    // 2. Remove resolved name from youtube_videos.auto_battle_meta & update status safely
    const resolvedKeys = new Set<string>([
      normalizedName.toLowerCase(),
      ...params.occurrences.map((o) => o.rawName.toLowerCase().trim()),
      ...params.occurrences.map((o) => normalizeStageName(o.rawName).toLowerCase()),
    ]);

    const uniqueVideoIds = Array.from(new Set(params.occurrences.map((o) => o.videoId)));
    const battleIdsToSync = new Set<string>();
    let clearedVideos = 0;

    if (uniqueVideoIds.length > 0) {
      const { data: videoRows } = await supabase
        .from("youtube_videos")
        .select("id, auto_battle_id, auto_battle_meta, auto_battle_status")
        .in("id", uniqueVideoIds);

      // Count distinct populated team sides per battle so dismissing doesn't mark broken drafts as resolved
      const affectedBattleIds = Array.from(
        new Set((videoRows || []).map((vr: any) => vr.auto_battle_id).filter(Boolean))
      );
      const battleSidesCount = new Map<string, number>();

      if (affectedBattleIds.length > 0) {
        const { data: allParts } = await supabase
          .from("battle_participants")
          .select("battle_id, team_side")
          .in("battle_id", affectedBattleIds);

        const sideSets = new Map<string, Set<string>>();
        for (const p of (allParts || []) as any[]) {
          if (!p.battle_id) continue;
          const set = sideSets.get(p.battle_id) || new Set<string>();
          set.add(String(p.team_side || "a").toLowerCase());
          sideSets.set(p.battle_id, set);
        }
        for (const [bId, set] of sideSets.entries()) {
          battleSidesCount.set(bId, set.size);
        }
      }

      for (const vr of (videoRows || []) as any[]) {
        const meta = vr.auto_battle_meta || {};
        const prevUnmatched: any[] = Array.isArray(meta.unmatched_participants)
          ? meta.unmatched_participants
          : [];
        const nextUnmatched = prevUnmatched.filter((u: any) => {
          const rawLower = String(u.raw_name || "").toLowerCase().trim();
          const normLower = normalizeStageName(String(u.raw_name || "")).toLowerCase();
          return !resolvedKeys.has(rawLower) && !resolvedKeys.has(normLower);
        });

        const removedCount = prevUnmatched.length - nextUnmatched.length;
        const distinctSides = vr.auto_battle_id ? battleSidesCount.get(vr.auto_battle_id) || 0 : 0;
        const hasValidMatchup = distinctSides >= 2;

        let nextStatus = vr.auto_battle_status;
        let nextReason: string;

        if (nextUnmatched.length === 0) {
          if (hasValidMatchup) {
            nextStatus =
              vr.auto_battle_status === "needs_review" ? "created_draft" : vr.auto_battle_status;
            nextReason =
              params.mode === "dismiss"
                ? "Unmatched token(s) dismissed; all sides populated."
                : "All emcees resolved.";
            if (vr.auto_battle_id && params.mode !== "dismiss") {
              battleIdsToSync.add(vr.auto_battle_id);
            }
          } else {
            nextStatus = "needs_review";
            nextReason =
              "Battle still has fewer than 2 populated sides after dismissal — review battle manually.";
          }
        } else {
          nextReason = `${nextUnmatched.length} unmatched emcee(s) remaining.`;
        }

        if (nextStatus === "created_draft" && vr.auto_battle_status === "needs_review") {
          clearedVideos++;
        }

        const nextMeta = {
          ...meta,
          unmatched_participants: nextUnmatched,
          matched_emcee_count:
            params.mode === "dismiss"
              ? meta.matched_emcee_count
              : (Number(meta.matched_emcee_count) || 0) + Math.max(0, removedCount),
          reason: nextReason,
        };

        await supabase
          .from("youtube_videos")
          .update({
            auto_battle_status: nextStatus,
            auto_battle_meta: nextMeta,
          })
          .eq("id", vr.id);
      }
    }

    // 3. Sync draft battle name & slug now that all participants are resolved
    for (const bId of battleIdsToSync) {
      await syncDraftBattleNameAndSlug(supabase, bId);
    }

    revalidatePath("/admin/youtube-videos");
    revalidatePath("/admin/battles");
    revalidatePath("/admin/emcees");

    return {
      ok: true,
      emceeId: targetEmceeId,
      emceeName: targetEmceeName,
      resolvedBattles,
      clearedVideos,
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to resolve unmatched emcee.";
    console.error("[AutoBattle] resolveUnmatchedEmceeGroupAction error:", message);
    return { ok: false, error: message };
  }
}

export async function markReviewVideoResolvedAction(
  videoId: string
): Promise<{ ok: boolean; error?: string }> {
  const auth = await ensureAdminSession();
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = createAdminClient();
  try {
    const { data: row, error: fetchErr } = await supabase
      .from("youtube_videos")
      .select("id, auto_battle_id, auto_battle_meta")
      .eq("id", videoId)
      .single();

    if (fetchErr || !row) {
      return { ok: false, error: fetchErr?.message || "Video not found." };
    }

    const nextStatus: AutoBattleStatus = row.auto_battle_id ? "created_draft" : "skipped";
    const nextMeta = {
      ...(row.auto_battle_meta || {}),
      reason: "Marked resolved manually from review queue.",
    };

    const { error } = await supabase
      .from("youtube_videos")
      .update({
        auto_battle_status: nextStatus,
        auto_battle_meta: nextMeta,
      })
      .eq("id", videoId);

    if (error) return { ok: false, error: error.message };

    revalidatePath("/admin/youtube-videos");
    revalidatePath("/admin/battles");
    return { ok: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to mark review item resolved.";
    return { ok: false, error: message };
  }
}

export async function quickCreateAndLinkBattleUnmatchedAction(
  videoId: string,
  battleId: string
): Promise<{
  ok: boolean;
  createdNames?: string[];
  error?: string;
}> {
  const auth = await ensureAdminSession();
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = createAdminClient();

  try {
    const { data: video, error } = await supabase
      .from("youtube_videos")
      .select("id, auto_battle_meta")
      .eq("id", videoId)
      .single();

    if (error || !video) {
      return { ok: false, error: error?.message || "Video not found." };
    }

    const unmatched: Array<{ team_side?: string; raw_name?: string }> = Array.isArray(
      (video as any).auto_battle_meta?.unmatched_participants
    )
      ? (video as any).auto_battle_meta.unmatched_participants
      : [];

    if (unmatched.length === 0) {
      await supabase
        .from("youtube_videos")
        .update({ auto_battle_status: "created_draft" })
        .eq("id", videoId);
      return { ok: true, createdNames: [] };
    }

    const createdNames: string[] = [];

    for (const u of unmatched) {
      const rawName = String(u.raw_name || "").trim();
      if (!rawName) continue;
      const res = await resolveUnmatchedEmceeGroupAction({
        mode: "create_draft",
        displayName: rawName,
        occurrences: [
          {
            videoId,
            battleId,
            teamSide: u.team_side || "a",
            rawName,
          },
        ],
      });
      if (!res.ok) {
        return { ok: false, error: res.error || `Failed to create draft for "${rawName}"` };
      }
      if (res.emceeName) createdNames.push(res.emceeName);
    }

    return { ok: true, createdNames };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to create draft emcee(s).";
    return { ok: false, error: message };
  }
}

export type BattleFromVideoInitialData = {
  video: {
    id: string;
    youtube_id: string;
    youtube_title: string;
    duration_seconds: number | null;
  };
  initialValues: Partial<BattleFormInitialValues>;
  organizationLogoUrl?: string | null;
  organizationName?: string | null;
  matchedEmceeCount: number;
  totalParsedEmcees: number;
  candidateSlug: string;
  existingBattle?: {
    id: string;
    name: string | null;
    slug: string | null;
  } | null;
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function makeEmceeLookupKeys(name: string): string[] {
  const cleaned = normalizeStageName(name).toLowerCase().trim();
  if (!cleaned) return [];
  const keys = new Set<string>([cleaned]);
  const spaceCollapsed = cleaned.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  const hyphenated = spaceCollapsed.replace(/\s+/g, "-");
  const stripped = spaceCollapsed.replace(/[^a-z0-9]/g, "");
  if (spaceCollapsed) keys.add(spaceCollapsed);
  if (hyphenated) keys.add(hyphenated);
  if (stripped.length >= 2) keys.add(stripped);
  return Array.from(keys);
}

export async function getBattleInitialValuesFromVideoAction(
  videoId: string
): Promise<{ ok: true; data: BattleFromVideoInitialData } | { ok: false; error: string }> {
  const auth = await ensureAdminSession();
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = createAdminClient();

  try {
    const { data: video, error: videoError } = await supabase
      .from("youtube_videos")
      .select(
        "id, youtube_id, youtube_title, youtube_description, duration_seconds, published_at, youtube_channel_id"
      )
      .eq("id", videoId)
      .single();

    if (videoError || !video) {
      return { ok: false, error: videoError?.message || "Video not found in archive." };
    }

    const rawTitle = video.youtube_title || "";
    const rawDescription = video.youtube_description || "";
    const { battleTitle, partTitle, partIndex } = extractBattleTitleAndPart(rawTitle);
    const sides = splitBattleSides(battleTitle);

    let match_format = "1v1";
    let battleName = "";
    const battleSlug = battleSlugFromTitle(battleTitle);

    type ParsedEmcee = { name: string; side: string };
    const parsedEmcees: ParsedEmcee[] = [];

    if (sides.length >= 2) {
      const alphabet = "abcdefghijklmnopqrstuvwxyz";
      const parsedSides = sides.map((sideText) =>
        sideText
          // Split on &, /, +, or word-bounded "and" / "x" (with spaces so "X-ander" stays intact)
          .split(/(?:\s*(?:&|\/|\+)\s*|\s+(?:and|x)\s+)/i)
          .map((n) => normalizeStageName(cleanName(n)))
          .filter(Boolean)
      );

      if (parsedSides.length === 2) {
        const a = parsedSides[0].length;
        const b = parsedSides[1].length;
        if (a === 1 && b === 1) match_format = "1v1";
        else if (a === 2 && b === 2) match_format = "2v2";
        else if (a === 3 && b === 3) match_format = "3v3";
        else if (a === 5 && b === 5) match_format = "5v5";
        else if (a !== b) match_format = "handicap";
        else match_format = `${a}v${b}`;
      } else if (parsedSides.length === 3) {
        match_format = "3way";
      } else {
        match_format = "royal_rumble";
      }

      parsedSides.forEach((emceeNames, idx) => {
        const sideKey = alphabet[idx] || `s${idx}`;
        emceeNames.forEach((name) => parsedEmcees.push({ name, side: sideKey }));
      });

      const sideLabels = parsedSides.map((s) => s.join(" & ")).filter(Boolean);
      battleName =
        parsedSides.length >= 4
          ? `Royal Rumble: ${sideLabels.join(" vs ")}`
          : sideLabels.join(" vs ");
    } else {
      battleName = normalizeStageName(cleanName(battleTitle)) || rawTitle;
    }

    // Build stage_name + aliases lookup map in paginated chunks (avoids N+1 & supports aliases)
    type EmceeLookupRow = { id: string; stage_name: string; slug: string };
    const stageNameMap = new Map<string, EmceeLookupRow>();
    const aliasMap = new Map<string, EmceeLookupRow>();

    if (parsedEmcees.length > 0) {
      const FETCH_CHUNK = 1000;
      let from = 0;
      let hasMore = true;

      while (hasMore) {
        const { data: emceeChunk, error: emceeErr } = await supabase
          .from("emcees")
          .select("id, stage_name, slug, aliases")
          .order("id", { ascending: true })
          .range(from, from + FETCH_CHUNK - 1);

        if (emceeErr) throw emceeErr;

        if (emceeChunk && emceeChunk.length > 0) {
          for (const e of emceeChunk as any[]) {
            const entry: EmceeLookupRow = {
              id: e.id,
              stage_name: e.stage_name,
              slug: e.slug,
            };
            if (e.stage_name) {
              for (const k of makeEmceeLookupKeys(e.stage_name)) {
                if (!stageNameMap.has(k)) stageNameMap.set(k, entry);
              }
            }
            if (Array.isArray(e.aliases)) {
              for (const alias of e.aliases) {
                if (typeof alias !== "string") continue;
                for (const k of makeEmceeLookupKeys(alias)) {
                  if (!aliasMap.has(k)) aliasMap.set(k, entry);
                }
              }
            }
          }
          if (emceeChunk.length < FETCH_CHUNK) {
            hasMore = false;
          } else {
            from += FETCH_CHUNK;
          }
        } else {
          hasMore = false;
        }
      }
    }

    const participants: NonNullable<BattleFormInitialValues["participants"]> = [];
    let matchedEmceeCount = 0;

    for (const pe of parsedEmcees) {
      if (!pe.name) continue;
      const candidateKeys = makeEmceeLookupKeys(pe.name);
      let matched: EmceeLookupRow | undefined;

      for (const k of candidateKeys) {
        matched = stageNameMap.get(k);
        if (matched) break;
      }
      if (!matched) {
        for (const k of candidateKeys) {
          matched = aliasMap.get(k);
          if (matched) break;
        }
      }

      if (matched) {
        matchedEmceeCount++;
        participants.push({
          emcee_id: matched.id,
          emcee_name: matched.stage_name,
          emcee_slug: matched.slug,
          team_side: pe.side,
          billed_as: pe.name,
          representing_organization_id: null,
          is_unofficial: false,
        });
      } else {
        participants.push({
          emcee_id: "",
          team_side: pe.side,
          billed_as: pe.name,
          representing_organization_id: null,
          is_unofficial: false,
        });
      }
    }

    // Resolve organization and match against ALL org events (no 50-row cap)
    let orgLogoUrl: string | null = null;
    let orgName: string | null = null;
    let eventId: string | null = null;

    if (video.youtube_channel_id) {
      const { data: channel } = await supabase
        .from("youtube_channels")
        .select(`
          id,
          channel_title,
          organization_id,
          organization:organizations (
            id,
            name,
            slug,
            logo_image:logo_id (public_url)
          )
        `)
        .eq("id", video.youtube_channel_id)
        .maybeSingle();

      if (channel) {
        const org = Array.isArray(channel.organization)
          ? channel.organization[0]
          : channel.organization;
        if (org) {
          orgName = org.name;
          const logo = Array.isArray(org.logo_image) ? org.logo_image[0] : org.logo_image;
          orgLogoUrl = logo?.public_url || null;

          const mergedEventMap = new Map<
            string,
            { id: string; event_name: string; date: string | null }
          >();

          // Fetch all direct events for this org (paginated)
          const EVT_CHUNK = 1000;
          let evtFrom = 0;
          let evtHasMore = true;
          while (evtHasMore) {
            const { data: directChunk } = await supabase
              .from("events")
              .select("id, event_name, date")
              .eq("organization_id", org.id)
              .order("date", { ascending: false, nullsFirst: false })
              .order("id", { ascending: true })
              .range(evtFrom, evtFrom + EVT_CHUNK - 1);

            if (directChunk && directChunk.length > 0) {
              for (const evt of directChunk) {
                if (evt?.id && evt.event_name) mergedEventMap.set(evt.id, evt);
              }
              if (directChunk.length < EVT_CHUNK) evtHasMore = false;
              else evtFrom += EVT_CHUNK;
            } else {
              evtHasMore = false;
            }
          }

          // Fetch all co-organized events for this org
          let coFrom = 0;
          let coHasMore = true;
          while (coHasMore) {
            const { data: coChunk } = await supabase
              .from("event_organizations")
              .select("event:event_id(id, event_name, date)")
              .eq("organization_id", org.id)
              .range(coFrom, coFrom + EVT_CHUNK - 1);

            if (coChunk && coChunk.length > 0) {
              for (const row of coChunk) {
                const evt = Array.isArray((row as any).event)
                  ? (row as any).event[0]
                  : (row as any).event;
                if (evt?.id && evt.event_name && !mergedEventMap.has(evt.id)) {
                  mergedEventMap.set(evt.id, evt);
                }
              }
              if (coChunk.length < EVT_CHUNK) coHasMore = false;
              else coFrom += EVT_CHUNK;
            } else {
              coHasMore = false;
            }
          }

          const sortedEvents = Array.from(mergedEventMap.values()).sort(
            (a, b) => b.event_name.length - a.event_name.length
          );

          const matchesEventName = (haystack: string, eventName: string) => {
            const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(eventName.trim())}(?:$|[^a-z0-9])`, "i");
            return pattern.test(haystack);
          };

          // Prefer title match, fallback to description match
          for (const evt of sortedEvents) {
            if (matchesEventName(rawTitle, evt.event_name)) {
              eventId = evt.id;
              break;
            }
          }
          if (!eventId && rawDescription) {
            for (const evt of sortedEvents) {
              if (matchesEventName(rawDescription, evt.event_name)) {
                eventId = evt.id;
                break;
              }
            }
          }
        }
      }
    }

    const { data: existingBattle } = await supabase
      .from("battles")
      .select("id, name, slug")
      .eq("slug", battleSlug)
      .maybeSingle();

    const initialValues: Partial<BattleFormInitialValues> = {
      name: battleName,
      slug: battleSlug,
      event_id: eventId,
      match_format,
      vocal_format: "a_cappella",
      primary_language: "Tagalog",
      is_promo: /promo/i.test(rawTitle),
      is_tryout: /tryout/i.test(rawTitle),
      status: "draft",
      participants,
      youtube_parts: [
        {
          youtube_video_id: video.id,
          part_index: partIndex || 1,
          part_label: partTitle || (partIndex > 1 ? `Part ${partIndex}` : null),
          youtube_video: {
            id: video.id,
            youtube_id: video.youtube_id,
            youtube_title: video.youtube_title,
            duration_seconds: video.duration_seconds,
          },
        },
      ],
    };

    return {
      ok: true,
      data: {
        video: {
          id: video.id,
          youtube_id: video.youtube_id,
          youtube_title: video.youtube_title,
          duration_seconds: video.duration_seconds,
        },
        initialValues,
        organizationLogoUrl: orgLogoUrl,
        organizationName: orgName,
        matchedEmceeCount,
        totalParsedEmcees: parsedEmcees.length,
        candidateSlug: battleSlug,
        existingBattle: existingBattle || null,
      },
    };
  } catch (err: unknown) {
    console.error("Error preparing battle initial values from video:", err);
    const message = err instanceof Error ? err.message : "Failed to prepare battle details.";
    return { ok: false, error: message };
  }
}
