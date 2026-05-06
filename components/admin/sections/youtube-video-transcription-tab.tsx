"use client";

import { useState, useEffect, useRef } from "react";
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
  currentTime?: number;
}

export default function YoutubeVideoTranscriptionTab({
  videoId,
  youtubeId,
  hasAudio = false,
  currentTime = 0,
}: TranscriptionTabProps) {
  const [isChecking, setIsChecking] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedText, setEditedText] = useState("");
  const [editedUtterances, setEditedUtterances] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const utteranceRefs = useRef<{ [key: number]: HTMLDivElement | null }>({});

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

  // Handle Auto-scroll and Highlighting
  useEffect(() => {
    if (!isEditing && transcription?.utterances) {
      const ms = currentTime * 1000;
      const activeIdx = transcription.utterances.findIndex((utt: any) => ms >= utt.start && ms <= utt.end);
      
      if (activeIdx !== -1) {
        const activeElement = utteranceRefs.current[activeIdx];
        if (activeElement) {
          activeElement.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }
      }
    }
  }, [currentTime, transcription?.utterances, isEditing]);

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
          <div className="max-w-5xl mx-auto px-8 py-6 pb-32">
            {!isEditing ? (
              <div className="divide-y divide-zinc-900/50">
                {transcription.utterances ? (
                  transcription.utterances.map((utt: any, uIdx: number) => {
                    const words = (transcription.words as any[])?.filter(w => w.start >= utt.start && w.end <= utt.end) || [];
                    
                    // Smart Grouping based on pauses and punctuation
                    const lines = [];
                    let currentLine: any[] = [];
                    
                    for (let i = 0; i < words.length; i++) {
                      const word = words[i];
                      const nextWord = words[i + 1];
                      currentLine.push(word);
                      
                      const hasPunctuation = /[.!?]$/.test(word.text.trim());
                      const isPause = nextWord && (nextWord.start - word.end > 400);
                      const isTooLong = currentLine.length >= 12;

                      if (hasPunctuation || isPause || isTooLong || i === words.length - 1) {
                        lines.push([...currentLine]);
                        currentLine = [];
                      }
                    }

                    if (lines.length === 0) {
                      return (
                        <div key={uIdx} className="group flex items-start gap-6 py-2 hover:bg-zinc-900/30 transition-colors px-2 -mx-2 rounded-lg">
                          <div className="w-14 shrink-0 pt-1">
                            <span className="text-[10px] font-mono text-zinc-600 tabular-nums">
                              {formatTranscriptionTime(utt.start)}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0 pt-0.5">
                            <p className="text-sm text-zinc-400 leading-relaxed">{utt.text}</p>
                          </div>
                        </div>
                      );
                    }

                    return lines.map((lineWords, lIdx) => {
                      const lineStart = lineWords[0].start;
                      const lineEnd = lineWords[lineWords.length - 1].end;
                      const isActive = currentTime * 1000 >= lineStart && currentTime * 1000 <= lineEnd;
                      
                      return (
                        <div 
                          key={`${uIdx}-${lIdx}`} 
                          ref={(el) => { if (isActive) utteranceRefs.current[uIdx] = el; }} // Still use uIdx for scroll focus
                          className={cn(
                            "group flex items-start gap-6 py-1.5 transition-all duration-300 px-4 -mx-4 rounded-xl",
                            isActive 
                              ? "bg-zinc-900/80 border-zinc-800 shadow-lg scale-[1.01] z-10" 
                              : "hover:bg-zinc-900/20 opacity-50 hover:opacity-100"
                          )}
                        >
                          <div className="w-14 shrink-0 pt-1">
                            <span className={cn(
                              "text-[10px] font-mono tabular-nums transition-colors",
                              isActive ? "text-red-500 font-bold" : "text-zinc-600 group-hover:text-zinc-400"
                            )}>
                              {formatTranscriptionTime(lineStart)}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0 pt-0.5">
                            <div className={cn(
                              "text-sm leading-relaxed tracking-tight transition-all duration-300 flex flex-wrap gap-x-1.5 gap-y-1",
                              isActive ? "text-white font-medium" : "text-zinc-400"
                            )}>
                              {lineWords.map((word, wIdx) => {
                                const isWordActive = currentTime * 1000 >= word.start && currentTime * 1000 <= word.end;
                                return (
                                  <span 
                                    key={wIdx}
                                    className={cn(
                                      "transition-colors duration-150 rounded px-1",
                                      isWordActive ? "bg-white/20 text-white" : "text-inherit"
                                    )}
                                  >
                                    {word.text}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                          <div className="w-20 shrink-0 flex justify-end pt-1">
                            {lIdx === 0 && (
                              <div className={cn(
                                "px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest border shadow-sm transition-all",
                                isActive
                                  ? (utt.speaker === 'A' ? "bg-red-500 border-red-400 text-white" : "bg-blue-500 border-blue-400 text-white")
                                  : (utt.speaker === 'A' ? "bg-red-500/5 border-red-500/20 text-red-500/40" : "bg-blue-500/5 border-blue-500/20 text-blue-500/40")
                              )}>
                                SPKR {utt.speaker}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    });
                  })
                ) : (
                  <div className="prose prose-invert prose-sm max-w-none py-4">
                    <p className="whitespace-pre-wrap leading-relaxed text-zinc-400 text-sm">
                      {transcription.full_text}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-1 border-t border-zinc-900 pt-4">
                {editedUtterances.map((utt: any, idx: number) => (
                  <div key={idx} className="flex gap-4 items-start py-2 border-b border-zinc-900/30">
                    <div className="w-14 shrink-0 pt-3">
                      <span className="text-[10px] font-mono text-zinc-500 tabular-nums">
                        {formatTranscriptionTime(utt.start)}
                      </span>
                    </div>
                    <div className="flex-1">
                      <textarea
                        value={utt.text}
                        onChange={(e) => handleUtteranceChange(idx, 'text', e.target.value)}
                        className="w-full bg-zinc-900/30 border border-transparent hover:border-zinc-800 focus:bg-zinc-900 focus:border-zinc-700 rounded-md p-2 text-sm text-zinc-200 focus:outline-none transition-all resize-none min-h-[40px] leading-relaxed"
                        rows={1}
                        onInput={(e) => {
                          const target = e.target as HTMLTextAreaElement;
                          target.style.height = 'auto';
                          target.style.height = target.scrollHeight + 'px';
                        }}
                      />
                    </div>
                    <div className="w-20 shrink-0 flex justify-end pt-2">
                      <button
                        onClick={() => handleUtteranceChange(idx, 'speaker', utt.speaker === 'A' ? 'B' : 'A')}
                        className={cn(
                          "px-2 py-1 rounded text-[9px] font-black uppercase tracking-widest border transition-all active:scale-90 shadow-sm",
                          utt.speaker === 'A' 
                            ? "bg-red-600 border-red-500 text-white shadow-red-500/10" 
                            : "bg-blue-600 border-blue-500 text-white shadow-blue-500/10"
                        )}
                      >
                        SPKR {utt.speaker}
                      </button>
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
