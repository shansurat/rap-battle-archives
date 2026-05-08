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

type VideoActionResult =
  | { ok: true; id?: string }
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
      .select("youtube_id")
      .eq("id", videoId)
      .single();

    if (vError || !video) return { ok: false, error: "Video not found." };
    const targetYoutubeId = video.youtube_id || youtubeId;

    // 2. Handle audio logic: Check Supabase first, then RapidAPI -> Upload
    const storagePath = `${targetYoutubeId}.mp3`;
    let stableAudioUrl: string;

    try {
      console.log(`[Storage] Checking if ${storagePath} exists...`);
      const { data: existingFile } = await supabase.storage
        .from('audio')
        .list('', { search: storagePath });

      const fileExists = existingFile && existingFile.length > 0;

      if (!fileExists) {
        console.log(`[Storage] Fetching fresh audio URL from RapidAPI...`);
        const rapidAudioUrl = await getYoutubeAudioUrl(targetYoutubeId);
        
        console.log(`[Storage] Downloading from RapidAPI...`);
        const audioResponse = await fetch(rapidAudioUrl);
        if (!audioResponse.ok) throw new Error(`Failed to download audio: ${audioResponse.statusText}`);
        
        const arrayBuffer = await audioResponse.arrayBuffer();
        console.log(`[Storage] Uploading to Supabase: ${storagePath} (${arrayBuffer.byteLength} bytes)`);
        
        const { error: uploadError } = await supabase.storage
          .from('audio')
          .upload(storagePath, arrayBuffer, { 
            contentType: 'audio/mpeg',
            upsert: true 
          });

        if (uploadError) throw uploadError;

        // Update storage path in DB
        await supabase
          .from("youtube_videos")
          .update({ audio_storage_path: storagePath })
          .eq("id", videoId);
      } else {
        console.log(`[Storage] Audio already exists in Supabase. Using existing file.`);
      }

      // Generate a signed URL for AssemblyAI (valid for 1 hour)
      const { data: signedData, error: signedError } = await supabase.storage
        .from('audio')
        .createSignedUrl(storagePath, 3600);

      if (signedError || !signedData?.signedUrl) {
        throw new Error(`Failed to generate signed URL: ${signedError?.message}`);
      }

      stableAudioUrl = signedData.signedUrl;
      console.log(`[Storage] Signed URL generated for AssemblyAI`);

    } catch (err: any) {
      console.error("[Storage] Lifecycle Error:", err);
      // If we can't get a stable URL, we can't reliably transcribe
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

    return { ok: true, id: transcript.id };
  } catch (err: any) {
    console.error("AssemblyAI Trigger Error:", err);
    return { ok: false, error: err.message || "An unexpected error occurred." };
  }
}

export async function getAudioUrlAction(videoId: string): Promise<{ ok: true, url: string } | { ok: false, error: string }> {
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

    // 1. Check audio_storage_path
    if (video.audio_storage_path) {
      // If it's already a full URL (RapidAPI), return it
      if (video.audio_storage_path.startsWith('http')) {
        return { ok: true, url: video.audio_storage_path };
      }

      // Otherwise, assume it's a storage path and generate a signed URL
      const { data: signedData } = await supabase.storage
        .from('audio')
        .createSignedUrl(video.audio_storage_path, 3600);
      
      if (signedData?.signedUrl) {
        return { ok: true, url: signedData.signedUrl };
      }
    }

    // 2. Fallback to fresh RapidAPI
    const audioUrl = await getYoutubeAudioUrl(video.youtube_id);
    return { ok: true, url: audioUrl };
  } catch (err: any) {
    return { ok: false, error: err.message || "Failed to fetch audio URL." };
  }
}


