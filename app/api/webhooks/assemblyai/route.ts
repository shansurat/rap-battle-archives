import { NextRequest, NextResponse } from "next/server";
import { AssemblyAI } from "assemblyai";
import { createAdminClient } from "@/lib/supabase/admin";
import { saveCompletedTranscriptionAndTriggerPipeline } from "@/app/admin/youtube-videos/actions";

const aai = new AssemblyAI({
  apiKey: process.env.ASSEMBLYAI_API_KEY || "",
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const transcriptId = body?.transcript_id || body?.id;
    const status = body?.status;

    if (!transcriptId) {
      return NextResponse.json({ error: "Missing transcript_id" }, { status: 400 });
    }

    console.log(`[AssemblyAI Webhook] Received webhook for transcript ${transcriptId} with status "${status}"`);

    const supabase = createAdminClient();

    // Look up video_id corresponding to this assembly_id
    const { data: record, error: findErr } = await supabase
      .from("youtube_video_transcriptions")
      .select("video_id")
      .eq("assembly_id", transcriptId)
      .maybeSingle();

    if (findErr || !record?.video_id) {
      console.warn(`[AssemblyAI Webhook] No matching transcription record found for ${transcriptId}`);
      return NextResponse.json({ ok: true, message: "Record not found or already processed" });
    }

    const videoId = record.video_id;

    if (status === "completed") {
      const transcript = await aai.transcripts.get(transcriptId);
      const res = await saveCompletedTranscriptionAndTriggerPipeline({
        assemblyId: transcriptId,
        videoId,
        transcript,
      });

      if (!res.ok) {
        console.error(`[AssemblyAI Webhook] Failed saving transcript for ${videoId}:`, res.error);
        return NextResponse.json({ error: res.error }, { status: 500 });
      }

      console.log(`[AssemblyAI Webhook] Completed and triggered pipeline for video ${videoId}`);
      return NextResponse.json({ ok: true, status: "completed" });
    } else if (status === "error") {
      const errorMsg = body?.error || "AssemblyAI transcription failed";
      console.error(`[AssemblyAI Webhook] Transcription error for ${videoId}:`, errorMsg);

      // Cleanup audio storage on error
      try {
        const { data: video } = await supabase
          .from("youtube_videos")
          .select("youtube_id, audio_storage_path")
          .eq("id", videoId)
          .single();

        if (video) {
          const storagePath = video.audio_storage_path || `youtube-audio/${video.youtube_id}.mp3`;
          await supabase.storage.from("audio").remove([storagePath]);
          await supabase
            .from("youtube_videos")
            .update({ audio_storage_path: null })
            .eq("id", videoId);
        }
      } catch (cleanupErr) {
        console.error("[AssemblyAI Webhook] Cleanup error:", cleanupErr);
      }

      return NextResponse.json({ ok: true, status: "error" });
    }

    return NextResponse.json({ ok: true, status });
  } catch (err: any) {
    console.error("[AssemblyAI Webhook] Exception handling webhook:", err);
    return NextResponse.json({ error: err.message || "Internal error" }, { status: 500 });
  }
}
