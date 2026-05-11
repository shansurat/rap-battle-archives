"use client";

import { useState, useEffect, useRef, memo, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import useSWR from "swr";
import { 
  FileText, 
  RefreshCw, 
  AlertCircle, 
  Loader2,
  BrainCircuit,
  Edit2,
  Save,
  X,
  Trash2,
  Music,
  Copy,
  Check,
  Link as LinkIcon
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  startTranscriptionAction, 
  checkTranscriptionStatusAction,
  deleteTranscriptionAction,
  updateTranscriptionAction,
  getAudioUrlAction,
  getTranscriptionAction
} from "@/app/admin/youtube-videos/actions";
import { toast } from "sonner";
import { cn, showErrorToast } from "@/lib/utils";

interface TranscriptionTabProps {
  videoId: string;
  youtubeId: string;
  hasAudio?: boolean;
  currentTime?: number;
  onSeek?: (time: number) => void;
}

export default function YoutubeVideoTranscriptionTab({
  videoId,
  youtubeId,
  hasAudio = false,
  currentTime = 0,
  onSeek,
}: TranscriptionTabProps) {
  const [isChecking, setIsChecking] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedLines, setEditedLines] = useState<any[]>([]);
  const [expandedLines, setExpandedLines] = useState<Set<number>>(new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [hasCopied, setHasCopied] = useState(false);
  const [wordHighlighting, setWordHighlighting] = useState(true);
  
  const utteranceRefs = useRef<{ [key: number]: HTMLDivElement | null }>({});

  const fetchTranscription = async () => {
    const result = await getTranscriptionAction(videoId);
    if (!result.ok) throw new Error(result.error);
    return result.data;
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

  // Background polling for completion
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
      
      const interval = setInterval(checkStatus, 15000);
      return () => clearInterval(interval);
    }
  }, [transcription?.full_text, transcription?.assembly_id, videoId, mutate]);

  // Pre-process words into poetic, lyric-style lines (ignoring AI utterances)
  const processedLines = useMemo(() => {
    if (!transcription?.words) return [];
    
    const allLines: any[] = [];
    const words = transcription.words as any[];

    let currentLine: any[] = [];
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const nextWord = words[i + 1];
      currentLine.push(word);
      
      const linkers = [
        'ng', 'sa', 'ang', 'mga', 'ay', 'at', 'ng', 'sa', 'ni', 'kay', 
        'the', 'a', 'an', 'and', 'or', 'but', 'of', 'for', 'with', 'in', 'on', 'to'
      ];
      const wordText = word.text.trim().toLowerCase().replace(/[,.!?]$/, "");
      const isLinker = linkers.includes(wordText);
      
      const gap = nextWord ? (nextWord.start - word.end) : 0;
      const isTerminalPunctuation = /[.!?]$/.test(word.text.trim());
      const isCommaPause = /[,]$/.test(word.text.trim()) && gap > 150;
      const isBreathPause = gap > 350;
      const isTooLong = currentLine.length >= 10;
      const isWayTooLong = currentLine.length >= 14;
      const isShortLine = currentLine.length < 3;
      const isTinyGap = gap < 150;
      const isSpeakerChange = nextWord && nextWord.speaker !== word.speaker;

      // Look-ahead: If the next word has punctuation, try to include it in this line
      const nextHasPunctuation = nextWord && /[.!?]$/.test(nextWord.text.trim());
      const shouldIncludeNext = nextHasPunctuation && currentLine.length < 12;

      let shouldSplit = 
        isSpeakerChange ||
        (isTerminalPunctuation && !shouldIncludeNext) || 
        isCommaPause || 
        isBreathPause || 
        (isTooLong && !isLinker) || 
        isWayTooLong || 
        i === words.length - 1;

      // Don't split short lines if the next word starts almost immediately (unless speaker changes)
      if (isShortLine && isTinyGap && !isBreathPause && !isSpeakerChange && i !== words.length - 1) {
        shouldSplit = false;
      }

      if (shouldSplit) {
        // Capitalize first word of every poetic line
        const formattedWords = currentLine.map((w, idx) => {
          if (idx === 0) {
            return { ...w, text: w.text.charAt(0).toUpperCase() + w.text.slice(1) };
          }
          return w;
        });

        allLines.push({
          id: `line-${allLines.length}`,
          start: formattedWords[0].start,
          end: formattedWords[formattedWords.length - 1].end,
          text: formattedWords.map(w => w.text).join(" "),
          speaker: formattedWords[0].speaker,
          words: formattedWords,
          wordsCount: formattedWords.length,
          isFirstInUtterance: allLines.length === 0 || allLines[allLines.length - 1].speaker !== formattedWords[0].speaker
        });
        currentLine = [];
      }
    }

    // Pass 2: Contextual merging of contiguous short lines with almost no timestamp gap
    const mergedLines: any[] = [];
    for (let i = 0; i < allLines.length; i++) {
      const current = allLines[i];
      const next = allLines[i + 1];

      if (
        next && 
        current.speaker === next.speaker && 
        (current.wordsCount + next.wordsCount) <= 10 && 
        (next.start - current.end) < 250 // Merge if gap is almost non-existent
      ) {
        allLines[i + 1] = {
          ...next,
          start: current.start,
          text: current.text + (/[.!?]$/.test(current.text) ? " " : ", ") + next.text.charAt(0).toLowerCase() + next.text.slice(1),
          words: [...current.words, ...next.words],
          wordsCount: current.wordsCount + next.wordsCount,
          isFirstInUtterance: current.isFirstInUtterance
        };
      } else {
        mergedLines.push(current);
      }
    }

    return mergedLines;
  }, [transcription]);

  // Track active line index based on playback time
  const activeLineIdx = useMemo(() => {
    const ms = currentTime * 1000;
    return processedLines.findIndex(line => ms >= line.start && ms <= line.end);
  }, [currentTime, processedLines]);

  // Auto-scroll logic (throttled by index change)
  const prevActiveIdx = useRef(-1);
  useEffect(() => {
    if (activeLineIdx !== -1 && activeLineIdx !== prevActiveIdx.current && !isEditing) {
      utteranceRefs.current[activeLineIdx]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      prevActiveIdx.current = activeLineIdx;
    }
  }, [activeLineIdx, isEditing]);

  const handleCheckStatus = async () => {
    setIsChecking(true);
    try {
      await mutate();
      toast.success("State refreshed");
    } catch (err) {
      showErrorToast("Failed to refresh state");
    } finally {
      setIsChecking(false);
    }
  };

  const handleEdit = () => {
    setEditedLines([...processedLines]);
    setIsEditing(true);
  };

  const handleLineChange = (index: number, field: string, value: any) => {
    const updated = [...editedLines];
    const line = { ...updated[index] };
    
    // Update the field on the line
    line[field] = value;

    // Propagate changes to the words array for consistency
    if (line.words) {
      if (field === 'speaker') {
        line.words = line.words.map((w: any) => ({ ...w, speaker: value }));
      } else if (field === 'start') {
        // If the whole bar moves, adjust the first word and interpolate? 
        // For now, just ensure the first word matches the new bar start
        const offset = value - line.words[0].start;
        line.words = line.words.map((w: any) => ({ 
          ...w, 
          start: w.start + offset,
          end: w.end + offset
        }));
      } else if (field === 'text') {
        // Smart Sync: Re-tokenize the text into words while trying to keep timestamps
        const newWordsTexts = value.trim().split(/\s+/);
        const oldWords = [...line.words];
        
        line.words = newWordsTexts.map((text: string, i: number) => {
          // If we have an existing word at this index, keep its timing
          if (oldWords[i]) {
            return { ...oldWords[i], text };
          }
          // Otherwise, interpolate timing based on the bar's duration
          const duration = line.end - line.start;
          const wordDuration = duration / newWordsTexts.length;
          return {
            text,
            start: Math.floor(line.start + (i * wordDuration)),
            end: Math.floor(line.start + ((i + 1) * wordDuration)),
            speaker: line.speaker,
            confidence: 1.0
          };
        });
      }
    }

    updated[index] = line;
    setEditedLines(updated);
  };

  const handleWordChange = (lineIdx: number, wordIdx: number, field: string, value: any) => {
    const updatedLines = [...editedLines];
    const line = { ...updatedLines[lineIdx] };
    const words = [...line.words];
    words[wordIdx] = { ...words[wordIdx], [field]: value };
    
    line.words = words;
    // Update the line's overall start/end and full text if word changed
    line.start = words[0].start;
    line.end = words[words.length - 1].end;
    line.text = words.map(w => w.text).join(" ");
    
    updatedLines[lineIdx] = line;
    setEditedLines(updatedLines);
  };

  const toggleLineExpand = (idx: number) => {
    const next = new Set(expandedLines);
    if (next.has(idx)) next.delete(idx);
    else next.add(idx);
    setExpandedLines(next);
  };

  const handleStartTranscription = async () => {
    setIsStarting(true);
    try {
      const result = await startTranscriptionAction(videoId, youtubeId);
      if (result.ok) {
        toast.success("Transcription started successfully");
        mutate();
      } else {
        showErrorToast(result.error);
      }
    } catch (err) {
      showErrorToast("Failed to start transcription");
    } finally {
      setIsStarting(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const allWords: any[] = [];
      const utterances: any[] = [];

      editedLines.forEach(line => {
        // Flatten words
        allWords.push(...line.words);
        // Create matching utterance for each bar
        utterances.push({
          start: line.start,
          end: line.end,
          text: line.text,
          speaker: line.speaker
        });
      });

      const result = await updateTranscriptionAction(videoId, { 
        full_text: editedLines.map(l => l.text).join(" "),
        utterances,
        words: allWords
      });
      
      if (result.ok) {
        toast.success("Transcription updated successfully");
        mutate();
        setIsEditing(false);
      } else {
        showErrorToast(result.error);
      }
    } catch (err) {
      showErrorToast("Failed to update transcription");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyAudioUrl = async () => {
    if (!hasAudio) return;
    setIsCopying(true);
    try {
      const result = await getAudioUrlAction(videoId);
      if (result.ok) {
        await navigator.clipboard.writeText(result.url);
        setHasCopied(true);
        toast.success("Audio URL copied to clipboard");
        setTimeout(() => setHasCopied(false), 2000);
      } else {
        showErrorToast(result.error);
      }
    } catch (err) {
      showErrorToast("Failed to copy audio URL");
    } finally {
      setIsCopying(false);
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
        showErrorToast(result.error);
      }
    } catch (err) {
      showErrorToast("Failed to reset job");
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
      <div className="flex shrink-0 items-center justify-between border-b border-zinc-900 bg-zinc-900/40 px-8 py-4 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            {transcription ? (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900/50 border border-zinc-800 shadow-inner">
                <div className={cn(
                  "h-1.5 w-1.5 rounded-full shadow-[0_0_8px_rgba(0,0,0,0.5)]",
                  transcription.full_text ? "bg-green-500" : "bg-yellow-500 animate-pulse"
                )} />
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                  {transcription.full_text ? "Transcription Ready" : "Processing"}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900/50 border border-zinc-800">
                <div className="h-1.5 w-1.5 rounded-full bg-zinc-700" />
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
                  No Data
                </span>
              </div>
            )}
          </div>
          
          <div className="h-4 w-[1px] bg-zinc-800 mx-1" />

          <div className="flex items-center gap-3">
            {!isEditing ? (
              <>
                {transcription && transcription.full_text && (
                  <button
                    onClick={() => setWordHighlighting(!wordHighlighting)}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all active:scale-95",
                      wordHighlighting ? "bg-white text-black border-white shadow-[0_0_10px_rgba(255,255,255,0.3)]" : "bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300"
                    )}
                    title="Toggle Word-by-Word Highlighting"
                  >
                    Word Sync: {wordHighlighting ? "ON" : "OFF"}
                  </button>
                )}
                <button
                  onClick={handleCheckStatus}
                  disabled={isChecking}
                  className="p-2.5 rounded-full hover:bg-zinc-900 text-zinc-500 hover:text-zinc-200 transition-all active:scale-90 border border-transparent hover:border-zinc-800"
                  title="Refresh Status"
                >
                  <RefreshCw size={14} className={cn(isChecking && "animate-spin")} />
                </button>
                
                {!transcription && (
                  <button
                    onClick={handleStartTranscription}
                    disabled={isStarting}
                    className="flex items-center gap-2 px-6 py-2 rounded-full bg-red-600 hover:bg-red-500 text-[10px] font-black uppercase tracking-widest text-white transition-all shadow-[0_0_20px_rgba(220,38,38,0.2)] active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {isStarting ? <Loader2 size={14} className="animate-spin" /> : <BrainCircuit size={14} />}
                    Analyze Audio
                  </button>
                )}
                
                {transcription && (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleEdit}
                      className="flex items-center gap-2 px-5 py-2 rounded-full bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-[10px] font-black uppercase tracking-widest text-white transition-all shadow-sm active:scale-95 hover:border-zinc-700"
                    >
                      <Edit2 size={14} className="text-zinc-400" />
                      Edit
                    </button>
                    <button
                      onClick={handleReset}
                      className="p-2.5 rounded-full hover:bg-red-950/30 text-zinc-600 hover:text-red-500 transition-all border border-transparent hover:border-red-900/30 active:scale-90"
                      title="Reset Transcription"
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
                  className="flex items-center gap-2 px-4 py-2 rounded-full hover:bg-zinc-900 text-[10px] font-black uppercase tracking-widest text-zinc-500 transition-all active:scale-95"
                >
                  <X size={12} />
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex items-center gap-2 px-6 py-2 rounded-full bg-white text-black hover:bg-zinc-200 text-[10px] font-black uppercase tracking-widest transition-all shadow-lg active:scale-95 disabled:opacity-50"
                >
                  {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  Save Changes
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden bg-zinc-950/50">
        {!transcription ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-12">
            <div className="h-12 w-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-700 mb-4">
              <FileText size={24} />
            </div>
            <h4 className="text-sm font-bold text-zinc-400 mb-1">No Transcription</h4>
            <p className="text-xs text-zinc-600 max-w-[240px]">
              Ready to process. Click 'Start AI Transcription' to begin analysis via AssemblyAI.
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
                {processedLines.length > 0 ? (
                  processedLines.map((line, idx) => (
                    <TranscriptionLine 
                      key={line.id}
                      line={line}
                      isActive={idx === activeLineIdx}
                      currentTime={currentTime}
                      onSeek={onSeek}
                      innerRef={(el) => { utteranceRefs.current[idx] = el; }}
                      wordHighlighting={wordHighlighting}
                    />
                  ))
                ) : (
                  <div className="prose prose-invert prose-sm max-w-none py-4">
                    <p className="whitespace-pre-wrap leading-relaxed text-zinc-400 text-sm">
                      {transcription.full_text}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 pt-4">
                <div className="bg-zinc-900/50 rounded-lg p-4 mb-8 border border-zinc-800">
                  <h5 className="text-[10px] font-black uppercase tracking-[0.2em] text-red-500 mb-2">Granular Bar Editor</h5>
                  <p className="text-[10px] text-zinc-500 leading-relaxed">
                    You are editing the transcription line-by-line. Each line represents a rhythmic bar or phrase. 
                    Changes to text and timestamps will be saved as new utterance blocks.
                  </p>
                </div>
                {editedLines.map((line: any, idx: number) => (
                  <div key={idx} className="group flex flex-col gap-3 p-4 rounded-xl border border-zinc-900 bg-zinc-950 hover:border-zinc-700 transition-all">
                    <div className="flex gap-4 items-center">
                      <div className="flex flex-col gap-2 w-20 shrink-0">
                         <div className="flex flex-col gap-1">
                            <label className="text-[9px] font-black uppercase text-zinc-600 tracking-widest px-1">Bar Start</label>
                            <input
                              type="number"
                              value={line.start}
                              onChange={(e) => handleLineChange(idx, 'start', parseInt(e.target.value))}
                              className="w-full bg-zinc-900 border border-zinc-800 rounded-md p-1.5 text-[10px] font-mono text-red-500 focus:outline-none"
                            />
                         </div>
                      </div>

                      <div className="flex-1">
                         <div className="flex flex-col gap-1">
                            <label className="text-[9px] font-black uppercase text-zinc-600 tracking-widest px-1">Full Bar Content</label>
                            <textarea
                                value={line.text}
                                onChange={(e) => handleLineChange(idx, 'text', e.target.value)}
                                className="w-full bg-zinc-900 border border-zinc-800 focus:border-zinc-600 rounded-lg p-2.5 text-sm text-white focus:outline-none resize-none leading-relaxed h-[42px]"
                              />
                         </div>
                      </div>

                      <div className="flex items-center gap-2 pt-4">
                        <button
                           onClick={() => onSeek?.(line.start / 1000)}
                           className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all shadow-sm"
                           title="Play this bar"
                         >
                            <Music size={14} />
                         </button>
                        <button
                          onClick={() => handleLineChange(idx, 'speaker', line.speaker === 'A' ? 'B' : 'A')}
                          className={cn(
                            "h-10 px-4 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all active:scale-95 shadow-lg",
                            line.speaker === 'A' ? "bg-red-600 border-red-500 text-white" : "bg-blue-600 border-blue-500 text-white"
                          )}
                        >
                          SPKR {line.speaker}
                        </button>
                        <button
                          onClick={() => toggleLineExpand(idx)}
                          className={cn(
                            "flex items-center gap-2 h-10 px-4 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all shadow-lg",
                            expandedLines.has(idx) ? "bg-white text-black border-white" : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white"
                          )}
                        >
                          {expandedLines.has(idx) ? "Close Words" : "Word Details"}
                        </button>
                      </div>
                    </div>

                    {expandedLines.has(idx) && (
                      <div className="mt-4 p-4 rounded-lg bg-zinc-900/50 border border-zinc-800/50 animate-in fade-in slide-in-from-top-2 duration-200">
                        <h6 className="text-[9px] font-black uppercase text-zinc-500 tracking-[0.2em] mb-4 border-b border-zinc-800 pb-2">Individual Word Data (AssemblyAI Granular)</h6>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                          {line.words.map((word: any, wIdx: number) => (
                            <div key={wIdx} className="bg-zinc-900 border border-zinc-800 rounded-lg p-2 space-y-2 group/word hover:border-zinc-600 transition-colors">
                              <input 
                                value={word.text}
                                onChange={(e) => handleWordChange(idx, wIdx, 'text', e.target.value)}
                                className="w-full bg-black/40 border border-zinc-800 rounded px-2 py-1 text-xs font-bold text-white focus:outline-none focus:border-red-500 transition-colors"
                              />
                              <div className="grid grid-cols-2 gap-1.5">
                                <div className="space-y-0.5">
                                  <label className="text-[8px] font-black uppercase text-zinc-600">Start</label>
                                  <input 
                                    type="number"
                                    value={word.start}
                                    onChange={(e) => handleWordChange(idx, wIdx, 'start', parseInt(e.target.value))}
                                    className="w-full bg-black/40 border border-zinc-800 rounded px-1.5 py-0.5 text-[9px] font-mono text-zinc-500 focus:outline-none"
                                  />
                                </div>
                                <div className="space-y-0.5">
                                  <label className="text-[8px] font-black uppercase text-zinc-600">End</label>
                                  <input 
                                    type="number"
                                    value={word.end}
                                    onChange={(e) => handleWordChange(idx, wIdx, 'end', parseInt(e.target.value))}
                                    className="w-full bg-black/40 border border-zinc-800 rounded px-1.5 py-0.5 text-[9px] font-mono text-zinc-500 focus:outline-none"
                                  />
                                </div>
                              </div>
                              <div className="flex items-center justify-between pt-1 opacity-50">
                                <span className="text-[8px] font-mono text-zinc-600">Conf: {(word.confidence * 100).toFixed(0)}%</span>
                                <button 
                                  onClick={() => onSeek?.(word.start / 1000)}
                                  className="p-1 hover:text-white transition-colors"
                                  title="Listen to word"
                                >
                                  <Music size={10} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                
                <button
                  onClick={() => {
                    const lastLine = editedLines[editedLines.length - 1];
                    const start = lastLine ? lastLine.end + 100 : 0;
                    const end = lastLine ? lastLine.end + 1000 : 1000;
                    setEditedLines([...editedLines, {
                      id: `line-new-${Date.now()}`,
                      start,
                      end,
                      text: "New Bar...",
                      speaker: lastLine ? lastLine.speaker : "A",
                      wordsCount: 2,
                      words: [
                        { text: "New", start, end: start + 400, speaker: lastLine ? lastLine.speaker : "A", confidence: 1.0 },
                        { text: "Bar...", start: start + 500, end, speaker: lastLine ? lastLine.speaker : "A", confidence: 1.0 }
                      ]
                    }]);
                  }}
                  className="w-full py-4 mt-8 rounded-xl border-2 border-dashed border-zinc-800 hover:border-zinc-600 hover:bg-zinc-900/30 text-zinc-600 hover:text-zinc-400 transition-all text-xs font-bold uppercase tracking-[0.2em]"
                >
                  + Add New Bar
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const TranscriptionLine = memo(({ 
  line, 
  isActive, 
  currentTime,
  onSeek,
  innerRef,
  wordHighlighting
}: { 
  line: any, 
  isActive: boolean, 
  currentTime: number,
  onSeek?: (time: number) => void,
  innerRef: (el: HTMLDivElement | null) => void,
  wordHighlighting: boolean
}) => {
  const ms = currentTime * 1000;

  return (
    <div 
      ref={innerRef}
      onClick={() => onSeek?.(line.start / 1000)}
      className={cn(
        "group flex items-start gap-6 py-2 transition-all duration-300 px-6 -mx-6 cursor-pointer rounded-xl",
        isActive ? "opacity-100 bg-white/10 shadow-lg scale-[1.01] z-10" : "opacity-30 hover:opacity-100 hover:bg-white/[0.03]"
      )}
    >
      <div className="w-14 shrink-0 pt-1">
        <span className={cn(
          "text-[10px] font-mono tabular-nums transition-colors",
          isActive ? "text-red-500 font-bold" : "text-zinc-700"
        )}>
          {formatTranscriptionTime(line.start)}
        </span>
      </div>
      <div className="flex-1 min-w-0 pt-0.5">
        <div className={cn(
          "text-base leading-relaxed tracking-tight flex flex-wrap gap-x-[0.3em] transition-colors duration-300",
          isActive ? "text-white" : "text-zinc-500"
        )}>
          {line.words && wordHighlighting ? (
            line.words.map((word: any, i: number) => {
              const isWordActive = isActive && ms >= word.start;
              return (
                <span 
                  key={i}
                  className={cn(
                    "transition-all duration-300",
                    isWordActive ? "text-white font-bold scale-[1.05] drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]" : "text-inherit"
                  )}
                >
                  {word.text}
                </span>
              );
            })
          ) : (
            <span>{line.text}</span>
          )}
        </div>
      </div>
      <div className="w-20 shrink-0 flex justify-end pt-1">
        {line.isFirstInUtterance && (
          <div className={cn(
            "px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest border shadow-sm transition-all",
            isActive
              ? (line.speaker === 'A' ? "bg-red-500 border-red-400 text-white" : "bg-blue-500 border-blue-400 text-white")
              : (line.speaker === 'A' ? "bg-red-500/5 border-red-500/20 text-red-500/40" : "bg-blue-500/5 border-blue-500/20 text-blue-500/40")
          )}>
            SPKR {line.speaker}
          </div>
        )}
      </div>
    </div>
  );
});

TranscriptionLine.displayName = "TranscriptionLine";

function formatTranscriptionTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
