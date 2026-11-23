import { createAdminClient } from "@/lib/supabase/admin";
import { AssemblyAI } from "assemblyai";
import { getYoutubeAudioUrl } from "@/lib/rapidapi";
import { getBaseUrl } from "@/lib/utils";

const aai = new AssemblyAI({
  apiKey: process.env.ASSEMBLYAI_API_KEY || "",
});

export const WORD_BOOST = [
  "FlipTop", "fliptop", "Sunugan", "sunugan", "Bahay Katay", "bahay katay",
  "Anygma", "Loonie", "Abra", "Dello", "Smugglaz", "BLKD", "Shehyee", "Sinio",
  "Tipsy D", "Batas", "M-Zhayt", "Pistolero", "Apekz", "Zaito", "Cripli", "Towpher",
  "Sur Henyo", "Asser", "Plazma", "Sayadd", "Goriong Talas", "Invictus", "Lanzeta",
  "Sak Maestro", "Mhot", "Sixth Threat", "J-Blaque", "Shernan", "Flict-G",
  "Poison 13", "Apoc", "Lil Sisa", "Hearty Tha Holiday", "Luxuria",
  "Isabuhay", "Dos Por Dos", "Ahon", "Bwelta Balentong", "Zoning",
  "Pakusganay", "Gubat", "Grain", "Mindfields", "Second Sight",
  "Round 1", "Round 2", "Round 3", "Time", "Time!", "Break", "Spit", "Rebuttal",
  "Bars", "Multi", "Wordplay", "Flow", "Delivery", "Scheme", "Choke", "Stumble",
  "Freestyle", "Written", "OT", "Overtime", "Judges", "Decision", "Crowd",
];

async function generateSignedUrl(supabase: any, path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from("audio")
    .createSignedUrl(path, 60 * 60 * 2); // 2 hours
  if (error) throw new Error(`Signed URL Error: ${error.message}`);
  return data.signedUrl;
}

export type VideoTranscriptionResult =
  | { ok: true; id: string; source: "supabase" | "rapidapi" }
  | { ok: false; error: string };

/**
 * Core transcription initiator:
 * 1. Checks storage cache or downloads audio via RapidAPI.
 * 2. Uploads audio to Supabase Storage (with fallback to direct AssemblyAI upload).
 * 3. Dispatches job to AssemblyAI with automatic webhook callback.
 * 4. Records pending state in youtube_video_transcriptions.
 */
export async function startVideoTranscription(
  videoId: string,
  youtubeId: string
): Promise<VideoTranscriptionResult> {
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
    const storagePath = video.audio_storage_path || `youtube-audio/${targetYoutubeId}.mp3`;
    let stableAudioUrl: string = "";
    let source: "supabase" | "rapidapi" = "supabase";

    try {
      let fileExists = false;

      const pathParts = storagePath.split("/");
      const folder = pathParts.length > 1 ? pathParts.slice(0, -1).join("/") : "";
      const filename = pathParts[pathParts.length - 1];

      console.log(`[Storage] Checking for existing audio: ${storagePath}`);
      const { data: existingFiles } = await supabase.storage
        .from("audio")
        .list(folder, { search: filename });

      if (existingFiles && existingFiles.length > 0) {
        const match = existingFiles.find((f: any) => f.name === filename);
        if (match) fileExists = true;
      }

      // If no file exists, fetch from RapidAPI and upload
      if (!fileExists) {
        console.log(`[Storage] Fetching fresh audio URL from RapidAPI for ${targetYoutubeId}...`);
        const rapidAudioUrl = await getYoutubeAudioUrl(targetYoutubeId);

        if (!rapidAudioUrl) {
          throw new Error("RapidAPI failed to provide a valid audio URL.");
        }

        source = "rapidapi";
        console.log(`[Storage] Downloading audio from RapidAPI...`);

        const audioResponse = await fetch(rapidAudioUrl, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          },
        });

        if (!audioResponse.ok) {
          throw new Error(
            `Failed to download audio from RapidAPI: ${audioResponse.status} ${audioResponse.statusText}`
          );
        }

        const arrayBuffer = await audioResponse.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        const finalPath = storagePath.startsWith("youtube-audio/")
          ? storagePath
          : `youtube-audio/${targetYoutubeId}.mp3`;

        let uploadSucceeded = false;
        try {
          console.log(`[Storage] Uploading ${buffer.length} bytes to Supabase: ${finalPath}`);
          const { error: uploadError } = await supabase.storage
            .from("audio")
            .upload(finalPath, buffer, {
              contentType: "audio/mpeg",
              upsert: true,
            });

          if (!uploadError) {
            uploadSucceeded = true;
            const { error: updateError } = await supabase
              .from("youtube_videos")
              .update({ audio_storage_path: finalPath })
              .eq("id", videoId);

            if (updateError) console.warn("[Storage] Failed to update DB path, but file is uploaded.");

            stableAudioUrl = await generateSignedUrl(supabase, finalPath);
            console.log(`[Storage] Successfully prepared audio via RapidAPI + Supabase.`);
          } else {
            console.warn(
              `[Storage] Supabase upload failed (${uploadError.message}). Falling back to direct AssemblyAI upload.`
            );
          }
        } catch (supabaseErr: any) {
          console.warn(
            `[Storage] Supabase upload exception (${supabaseErr?.message}). Falling back to direct AssemblyAI upload.`
          );
        }

        // If Supabase upload failed, directly upload to AssemblyAI S3
        if (!uploadSucceeded || !stableAudioUrl) {
          console.log(`[AssemblyAI] Uploading audio directly to AssemblyAI for ${targetYoutubeId}...`);
          try {
            stableAudioUrl = await aai.files.upload(buffer);
            console.log(`[AssemblyAI] Uploaded audio directly to AssemblyAI: ${stableAudioUrl}`);
          } catch (aaiUploadErr: any) {
            console.warn(
              `[AssemblyAI] Direct upload failed (${aaiUploadErr?.message}), falling back to raw RapidAPI URL.`
            );
            stableAudioUrl = rapidAudioUrl;
          }
        }
      } else {
        console.log(`[Storage] Using existing audio file: ${storagePath}`);
        stableAudioUrl = await generateSignedUrl(supabase, storagePath);
      }

      if (!stableAudioUrl) throw new Error("Failed to generate a stable audio URL for transcription.");
    } catch (err: any) {
      console.error("[Storage] Lifecycle Error:", err);
      return { ok: false, error: `Audio processing failed: ${err.message}` };
    }

    // 3. Submit to AssemblyAI with Webhook Callback
    console.log(`[AssemblyAI] Submitting ${targetYoutubeId} for transcription...`);
    const baseUrl = getBaseUrl();
    const webhookUrl =
      baseUrl && !baseUrl.includes("localhost") ? `${baseUrl}/api/webhooks/assemblyai` : undefined;

    const transcript = await aai.transcripts.submit({
      audio: stableAudioUrl,
      speaker_labels: true,
      language_code: "tl",
      word_boost: WORD_BOOST,
      boost_param: "high",
      speech_models: ["universal-2"],
      punctuate: true,
      format_text: true,
      ...(webhookUrl ? { webhook_url: webhookUrl } : {}),
    });

    if (!transcript.id) {
      console.error(`[AssemblyAI] Failed to create job for ${targetYoutubeId}`);
      return { ok: false, error: "Failed to create AssemblyAI transcript job." };
    }

    console.log(`[AssemblyAI] Job created: ${transcript.id}`);

    // 4. Upsert transcription record
    console.log(`[Database] Upserting transcription record for ${targetYoutubeId}...`);
    const { error: dbError } = await supabase
      .from("youtube_video_transcriptions")
      .upsert(
        {
          video_id: videoId,
          assembly_id: transcript.id,
          full_text: "",
        },
        { onConflict: "video_id" }
      );

    if (dbError) {
      console.error("[Database] Error inserting transcription record:", dbError);
    }

    return { ok: true, id: transcript.id, source };
  } catch (err: any) {
    console.error("AssemblyAI Trigger Error:", err);
    return { ok: false, error: err.message || "Failed to trigger transcription." };
  }
}
