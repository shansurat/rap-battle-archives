"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AssemblyAI } from "assemblyai";
import { redis, CACHE_KEYS } from "@/lib/redis";
import { getYoutubeAudioUrl } from "@/lib/rapidapi";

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
  "Dello", "Target", "J-Skeet", "BLKD", "Shernan", "Hazky"
];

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
  | { ok: true; id?: string; source?: string }
  | { ok: false; error: string };

export async function createYoutubeVideoAction(formData: FormData): Promise<VideoActionResult> {
  const supabase = await createClient();

  const youtube_id = String(formData.get("youtube_id") || "").trim();
  const youtube_title = String(formData.get("youtube_title") || "").trim();
  const duration_seconds = Number(formData.get("duration_seconds")) || null;
  const view_count = Number(formData.get("view_count")) || 0;
  const published_at = String(formData.get("published_at") || "").trim() || null;

  if (!youtube_id) return { ok: false, error: "YouTube ID is required." };
  if (!youtube_title) return { ok: false, error: "Title is required." };

  const payload = {
    youtube_id,
    youtube_title,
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
  const supabase = await createClient();

  const id = String(formData.get("id") || "").trim();
  const youtube_id = String(formData.get("youtube_id") || "").trim();
  const youtube_title = String(formData.get("youtube_title") || "").trim();
  const duration_seconds = Number(formData.get("duration_seconds")) || null;
  const view_count = Number(formData.get("view_count")) || 0;
  const published_at = String(formData.get("published_at") || "").trim() || null;

  if (!id) return { ok: false, error: "ID is required." };
  if (!youtube_id) return { ok: false, error: "YouTube ID is required." };
  if (!youtube_title) return { ok: false, error: "Title is required." };

  const payload = {
    youtube_id,
    youtube_title,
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
  const supabase = await createClient();

  const { error } = await supabase
    .from("youtube_videos")
    .delete()
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function deleteTranscriptionAction(videoId: string): Promise<VideoActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("youtube_video_transcriptions")
    .delete()
    .eq("video_id", videoId);

  if (error) return { ok: false, error: error.message };
  
  // Invalidate cache
  await redis.del(CACHE_KEYS.transcription(videoId));
  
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
  const supabase = await createClient();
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
  const supabase = await createClient();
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

export async function checkTranscriptionStatusAction(assemblyId: string, recordId: string): Promise<VideoActionResult & { status?: string }> {
  const supabase = createAdminClient();
  
  if (!process.env.ASSEMBLYAI_API_KEY) {
    return { ok: false, error: "AssemblyAI API Key not configured." };
  }

  try {
    const transcript = await aai.transcripts.get(assemblyId);

    if (transcript.status === "completed" || transcript.status === "error") {
      // 1. If completed, save the results
      if (transcript.status === "completed") {
        const utterances = transcript.utterances?.map(utt => ({
          speaker: utt.speaker,
          text: utt.text,
          start: utt.start,
          end: utt.end,
          confidence: utt.confidence
        })) || [];

        const words = transcript.words?.map(w => ({
          text: w.text,
          start: w.start,
          end: w.end,
          confidence: w.confidence,
          speaker: w.speaker
        })) || [];

        const payload = {
          full_text: transcript.text || "",
          utterances: utterances,
          words: words,
          confidence: transcript.confidence || null,
          language_code: transcript.language_code || "tl",
        };

        const { error: dbError } = await supabase
          .from("youtube_video_transcriptions")
          .update(payload)
          .eq("assembly_id", assemblyId);

        if (dbError) return { ok: false, error: dbError.message };
        
        // Cache the completed transcript
        try {
          const { data: fullRecord } = await supabase
            .from("youtube_video_transcriptions")
            .select("*")
            .eq("assembly_id", assemblyId)
            .single();
          
          if (fullRecord) {
            await redis.set(CACHE_KEYS.transcription(recordId), fullRecord, { ex: 3600 * 24 });
          }
        } catch (err) {
          console.warn("[Redis] Post-completion cache error:", err);
        }
      }

      // 2. CLEANUP: Delete audio file and clear path as requested
      try {
        const { data: video } = await supabase
          .from("youtube_videos")
          .select("youtube_id, audio_storage_path")
          .eq("id", recordId)
          .single();

        if (video) {
          const storagePath = video.audio_storage_path || `${video.youtube_id}.mp3`;
          
          console.log(`[Cleanup] Deleting audio from storage: ${storagePath}`);
          await supabase.storage.from('audio').remove([storagePath]);
          
          console.log(`[Cleanup] Clearing audio_storage_path in DB`);
          await supabase
            .from("youtube_videos")
            .update({ audio_storage_path: null })
            .eq("id", recordId);
        }
      } catch (cleanupErr) {
        console.error("[Cleanup] Failed during completion:", cleanupErr);
      }

      if (transcript.status === "completed") {
        return { ok: true, id: recordId, status: "completed" };
      } else {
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
  const supabase = createAdminClient();

  if (!process.env.ASSEMBLYAI_API_KEY) {
    return { ok: false, error: "AssemblyAI API Key not configured." };
  }

  try {
    // 1. Fetch video details
    const { data: video, error: vError } = await supabase
      .from("youtube_videos")
      .select("youtube_id, audio_storage_path")
      .eq("id", videoId)
      .single();

    if (vError || !video) return { ok: false, error: "Video not found." };
    const targetYoutubeId = video.youtube_id || youtubeId;

    // 2. Handle audio logic: Check DB/Storage first, then RapidAPI
    const storagePath = video.audio_storage_path || `${targetYoutubeId}.mp3`;
    let stableAudioUrl: string;
    let source = "supabase";

    try {
      let fileExists = false;

      // Check if file exists in the audio bucket
      const { data: existingFiles } = await supabase.storage
        .from('audio')
        .list('', { search: storagePath });

      if (existingFiles && existingFiles.length > 0) {
        fileExists = true;
      }

      // If no file exists, fetch from RapidAPI and upload
      if (!fileExists) {
        console.log(`[Storage] Fetching fresh audio URL from RapidAPI...`);
        const rapidAudioUrl = await getYoutubeAudioUrl(targetYoutubeId);
        source = "rapidapi";
        
        console.log(`[Storage] Downloading from RapidAPI...`);
        const audioResponse = await fetch(rapidAudioUrl);
        if (!audioResponse.ok) throw new Error(`Failed to download audio: ${audioResponse.statusText}`);
        
        const arrayBuffer = await audioResponse.arrayBuffer();
        const finalPath = `${targetYoutubeId}.mp3`;
        
        console.log(`[Storage] Uploading to Supabase: ${finalPath}`);
        const { error: uploadError } = await supabase.storage
          .from('audio')
          .upload(finalPath, arrayBuffer, { 
            contentType: 'audio/mpeg',
            upsert: true 
          });

        if (uploadError) throw uploadError;

        // Update storage path in DB
        await supabase
          .from("youtube_videos")
          .update({ audio_storage_path: finalPath })
          .eq("id", videoId);
        
        // Refresh storagePath for the signed URL
        stableAudioUrl = await generateSignedUrl(supabase, finalPath);
      } else {
        console.log(`[Storage] Using existing audio file: ${storagePath}`);
        stableAudioUrl = await generateSignedUrl(supabase, storagePath);
      }

    } catch (err: any) {
      console.error("[Storage] Lifecycle Error:", err);
      return { ok: false, error: `Audio processing failed: ${err.message}` };
    }



    // 4. Submit to AssemblyAI
    const transcript = await aai.transcripts.submit({
      audio: stableAudioUrl,
      speaker_labels: true,
      language_code: "tl",
      word_boost: WORD_BOOST,
      boost_param: "high",
      speech_models: ["universal-2"],
      punctuate: true,
      format_text: true,
    });

    if (!transcript.id) {
      return { ok: false, error: "Failed to create AssemblyAI transcript job." };
    }

    // 5. Upsert transcription record
    const { error: dbError } = await supabase
      .from("youtube_video_transcriptions")
      .upsert({
        video_id: videoId,
        assembly_id: transcript.id,
        full_text: "",
      }, { onConflict: "video_id" });

    if (dbError) return { ok: false, error: dbError.message };

    return { ok: true, id: transcript.id, source };
  } catch (err: any) {
    console.error("AssemblyAI Trigger Error:", err);
    return { ok: false, error: err.message || "An unexpected error occurred." };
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

    const storagePath = `${video.youtube_id}.mp3`;

    // 1. Check if it's already a full URL in the DB
    if (video.audio_storage_path && video.audio_storage_path.startsWith('http')) {
      return { ok: true, url: video.audio_storage_path, source: "database" };
    }

    // 2. Check if it exists in Supabase Storage (even if DB path is null)
    const { data: existingFile } = await supabase.storage
      .from('audio')
      .list('', { search: storagePath });

    if (existingFile && existingFile.length > 0) {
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

export async function getMissingTranscriptionsAction() {
  const supabase = createAdminClient();
  
  // Use a Left Join + Filter to find videos that have NO transcription record at all.
  // This is highly efficient as the filtering happens on the database side.
  // Use a Left Join + Filter to find videos that have NO transcription record at all.
  // This is highly efficient as the filtering happens on the database side.
  const { data: noRecordData, error: noRecordError } = await supabase
    .from("youtube_videos")
    .select("id, youtube_id, youtube_title, created_at, youtube_video_transcriptions!left(id)")
    .is("youtube_video_transcriptions", null)
    .order("created_at", { ascending: false })
    .limit(1000);

  if (noRecordError) return { ok: false, error: noRecordError.message };

  // Also find videos that have a record but no full_text (failed or pending)
  const { data: emptyData, error: emptyError } = await supabase
    .from("youtube_videos")
    .select("id, youtube_id, youtube_title, created_at, youtube_video_transcriptions!inner(id, full_text)")
    .is("youtube_video_transcriptions.full_text", null)
    .order("created_at", { ascending: false })
    .limit(1000);

  if (emptyError && emptyError.code !== "PGRST116") { // Ignore if none found
    console.warn("Error fetching empty transcriptions:", emptyError);
  }

  // Combine and de-duplicate results
  const combined = [...(noRecordData || []), ...(emptyData || [])];
  const uniqueMap = new Map();
  combined.forEach(v => uniqueMap.set(v.id, v));
  
  const finalResults = Array.from(uniqueMap.values())
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  
  return { ok: true, data: finalResults };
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
        // Completed: save results + cleanup
        if (transcript.status === "completed") {
          const utterances = transcript.utterances?.map(utt => ({
            speaker: utt.speaker, text: utt.text,
            start: utt.start, end: utt.end, confidence: utt.confidence
          })) || [];
          const words = transcript.words?.map(w => ({
            text: w.text, start: w.start, end: w.end,
            confidence: w.confidence, speaker: w.speaker
          })) || [];

          await supabase
            .from("youtube_video_transcriptions")
            .update({
              full_text: transcript.text || "",
              utterances, words,
              confidence: transcript.confidence || null,
              language_code: transcript.language_code || "tl",
            })
            .eq("assembly_id", assemblyId);

          // Cache
          try {
            const { data: fullRecord } = await supabase
              .from("youtube_video_transcriptions")
              .select("*").eq("assembly_id", assemblyId).single();
            if (fullRecord) {
              await redis.set(CACHE_KEYS.transcription(recordId), fullRecord, { ex: 3600 * 24 });
            }
          } catch {}
        }

        // Cleanup audio
        try {
          const { data: video } = await supabase
            .from("youtube_videos")
            .select("youtube_id, audio_storage_path")
            .eq("id", recordId).single();
          if (video) {
            const storagePath = video.audio_storage_path || `${video.youtube_id}.mp3`;
            await supabase.storage.from('audio').remove([storagePath]);
            await supabase.from("youtube_videos").update({ audio_storage_path: null }).eq("id", recordId);
          }
        } catch {}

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
