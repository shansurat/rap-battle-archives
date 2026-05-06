"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import useSWR from "swr";
import { 
  FileText, 
  RefreshCw, 
  Play, 
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  BrainCircuit,
  Edit2,
  Save,
  X,
  Copy,
  Trash2,
  Music,
  Mic2
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  startTranscriptionAction, 
  checkTranscriptionStatusAction,
  deleteTranscriptionAction,
  updateTranscriptionAction
} from "@/app/admin/youtube-videos/actions";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface TranscriptionTabProps {
  videoId: string;
  youtubeId: string;
  hasAudio?: boolean;
}

export default function YoutubeVideoTranscriptionTab({
  videoId,
  youtubeId,
  hasAudio = false,
}: TranscriptionTabProps) {
  const [isChecking, setIsChecking] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedText, setEditedText] = useState("");
  const [editedUtterances, setEditedUtterances] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  const fetchTranscription = async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("youtube_video_transcriptions")
      .select("*")
      .eq("video_id", videoId)
      .maybeSingle();

    if (error) throw error;
    return data;
  };

  const formatTranscriptionTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  const {
    data: transcription,
    error,
    isLoading,
    mutate,
  } = useSWR(
    videoId ? `transcription-${videoId}` : null, 
    fetchTranscription,
    {
      refreshInterval: (data) => (data && !data.full_text ? 10000 : 0),
    }
  );

  useEffect(() => {
    if (transcription && !transcription.full_text && transcription.assembly_id) {
      const checkStatus = async () => {
        try {
          const result = await checkTranscriptionStatusAction(transcription.assembly_id, transcription.video_id);
          if (result.ok && result.status === "completed") {
            mutate();
          }
        } catch (err) {
          console.error("Auto status check failed:", err);
        }
      };
      
      const interval = setInterval(checkStatus, 15000); // Check every 15s
      return () => clearInterval(interval);
    }
  }, [transcription?.full_text, transcription?.assembly_id, videoId, mutate]);

  const handleCheckStatus = async () => {
    setIsChecking(true);
    try {
      await mutate();
      toast.success("State refreshed");
    } catch (err) {
      toast.error("Failed to refresh state");
    } finally {
      setIsChecking(false);
    }
  };

  const handleEdit = () => {
    setEditedText(transcription?.full_text || "");
    setEditedUtterances(transcription?.utterances || []);
    setIsEditing(true);
  };

  const handleStartTranscription = async () => {
    setIsStarting(true);
    try {
      const result = await startTranscriptionAction(videoId, youtubeId);
      if (result.ok) {
        toast.success("Transcription started successfully");
        mutate();
      } else {
        toast.error(result.error);
      }
    } catch (err) {
      toast.error("Failed to start transcription");
    } finally {
      setIsStarting(false);
    }
  };

  const handleUtteranceChange = (index: number, field: string, value: any) => {
    const updated = [...editedUtterances];
    updated[index] = { ...updated[index], [field]: value };
    setEditedUtterances(updated);
  };

  const handleSave = async () => {
    setIsSaving(false);
    try {
      // Rebuild full_text from utterances
      const fullText = editedUtterances.map(u => u.text).join(" ");
      const result = await updateTranscriptionAction(videoId, { 
        full_text: fullText,
        utterances: editedUtterances 
      });
      
      if (result.ok) {
        toast.success("Transcription updated successfully");
        mutate();
        setIsEditing(false);
      } else {
        toast.error(result.error);
      }
    } catch (err) {
      toast.error("Failed to update transcription");
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    if (!confirm("Are you sure you want to delete this transcription? This cannot be undone.")) return;
    try {
      const result = await deleteTranscriptionAction(videoId);
      if (result.ok) {
        mutate();
        toast.success("Job reset successful");
      } else {
        toast.error(result.error);
      }
    } catch (err) {
      toast.error("Failed to reset job");
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 space-y-6">
        <Skeleton className="h-8 w-48 bg-zinc-900" />
        <Skeleton className="h-64 w-full bg-zinc-900 rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-red-500 mb-4" />
        <p className="text-zinc-400">Error loading transcription data: {error.message}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-zinc-950">
      <div className="flex shrink-0 items-center justify-between border-b border-zinc-900 bg-zinc-900/50 px-8 py-4">
        <div className="flex items-center gap-6">
          <div className="flex flex-wrap items-center gap-2">
            {transcription ? (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 shadow-sm">
                <div className={cn(
                  "h-2 w-2 rounded-full",
                  transcription.full_text ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]" : "bg-yellow-500 animate-pulse"
                )} />
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                  {transcription.full_text ? "Transcription Ready" : "Processing"}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 shadow-sm">
                <div className="h-2 w-2 rounded-full bg-zinc-700" />
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                  No Transcription
                </span>
              </div>
            )}

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 shadow-sm">
              <Music size={12} className={hasAudio ? "text-green-500" : "text-zinc-700"} />
              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                {hasAudio ? "Audio File Found" : "Audio File Missing"}
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {!isEditing ? (
              <>
                <button
                  onClick={handleCheckStatus}
                  disabled={isChecking}
                  className="p-2 rounded-md hover:bg-zinc-900 text-zinc-500 hover:text-zinc-200 transition-colors"
                  title="Refresh"
                >
                  <RefreshCw size={14} className={cn(isChecking && "animate-spin")} />
                </button>
                
                {!transcription && hasAudio && (
                  <button
                    onClick={handleStartTranscription}
                    disabled={isStarting}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-[10px] font-bold text-white transition-all shadow-lg active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {isStarting ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <BrainCircuit size={14} />
                    )}
                    Start AI Transcription
                  </button>
                )}
                
                {transcription && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleEdit}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-[10px] font-bold text-white transition-all shadow-lg active:scale-95"
                    >
                      <Edit2 size={14} />
                      Edit Transcript
                    </button>
                    <button
                      onClick={handleReset}
                      className="p-2 rounded-md hover:bg-zinc-900 text-zinc-600 hover:text-red-500 transition-colors"
                      title="Reset / Delete Transcription"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  onClick={() => setIsEditing(false)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-md hover:bg-zinc-900 text-[11px] font-bold text-zinc-500 transition-colors"
                >
                  <X size={12} />
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex items-center gap-2 px-4 py-1.5 rounded-md bg-white text-black hover:bg-zinc-200 text-[11px] font-bold transition-colors disabled:opacity-50"
                >
                  {isSaving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                  Save Changes
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-zinc-950/50">
        {!transcription ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-12">
            <div className="h-12 w-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-700 mb-4">
              <FileText size={24} />
            </div>
            <h4 className="text-sm font-bold text-zinc-400 mb-1">No Transcription</h4>
            <p className="text-xs text-zinc-600 max-w-[240px]">
              {hasAudio 
                ? "Audio is ready. Click 'Start AI Transcription' to begin processing."
                : "Awaiting audio extraction. Once the audio file is ready, you can start the transcription."}
            </p>
          </div>
        ) : !transcription.full_text ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-12">
            <div className="h-12 w-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-yellow-500/50 mb-4">
              <RefreshCw size={24} className="animate-spin" />
            </div>
            <h4 className="text-sm font-bold text-zinc-400 mb-1">Transcription in Progress</h4>
            <p className="text-xs text-zinc-600 max-w-[240px] mb-6">
              AssemblyAI is currently processing your audio. This usually takes 1-2 minutes.
            </p>
            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-[10px] font-bold text-red-500/80 transition-all shadow-lg active:scale-95"
            >
              <Trash2 size={14} />
              Reset Transcription Job
            </button>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto p-8 pb-32">
            {!isEditing ? (
              <div className="space-y-8">
                {transcription.utterances ? (
                  transcription.utterances.map((utt: any, idx: number) => (
                    <div key={idx} className="group relative flex gap-6">
                      <div className="flex flex-col items-center gap-2 pt-1">
                        <div className={cn(
                          "h-8 w-8 rounded-full flex items-center justify-center text-[10px] font-bold shadow-inner ring-1 ring-white/5",
                          utt.speaker === 'A' ? "bg-red-500/10 text-red-500" : "bg-blue-500/10 text-blue-500"
                        )}>
                          {utt.speaker}
                        </div>
                        <span className="text-[9px] font-mono text-zinc-600 tabular-nums">
                          {formatTranscriptionTime(utt.start)}
                        </span>
                      </div>
                      <div className="flex-1 space-y-1 py-1">
                        <p className="text-sm text-zinc-300 leading-relaxed tracking-tight">
                          {utt.text}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="prose prose-invert prose-sm max-w-none">
                    <p className="whitespace-pre-wrap leading-relaxed text-zinc-300">
                      {transcription.full_text}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-12">
                {editedUtterances.map((utt: any, idx: number) => (
                  <div key={idx} className="flex gap-6 items-start">
                    <div className="flex flex-col items-center gap-3 pt-1">
                      <button
                        onClick={() => handleUtteranceChange(idx, 'speaker', utt.speaker === 'A' ? 'B' : 'A')}
                        className={cn(
                          "h-8 w-8 rounded-full flex items-center justify-center text-[10px] font-bold transition-all active:scale-90 ring-1 ring-white/5 shadow-lg",
                          utt.speaker === 'A' 
                            ? "bg-red-500 text-white" 
                            : "bg-blue-500 text-white"
                        )}
                      >
                        {utt.speaker}
                      </button>
                      <span className="text-[9px] font-mono text-zinc-500">
                        {formatTranscriptionTime(utt.start)}
                      </span>
                    </div>
                    <div className="flex-1">
                      <textarea
                        value={utt.text}
                        onChange={(e) => handleUtteranceChange(idx, 'text', e.target.value)}
                        className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl p-4 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500/50 transition-all resize-none min-h-[80px]"
                        rows={Math.ceil(utt.text.length / 80)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
