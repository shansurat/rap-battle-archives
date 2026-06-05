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
  AudioLines,
  SquarePlay
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  startTranscriptionAction,
  checkTranscriptionStatusAction,
  deleteTranscriptionAction,
  updateTranscriptionAction,
  getAudioUrlAction,
  getTranscriptionAction,
  transcribeWithYoutubeTranscriptAction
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

const formatTranscriptionTime = (ms: number) => {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
};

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
        "group flex items-center gap-4 py-1.5 transition-all duration-150 px-6 cursor-pointer",
        isActive
          ? "opacity-100 bg-white/[0.06] border-l-2 border-l-purple-500"
          : "opacity-60 hover:opacity-100 hover:bg-white/[0.03] border-l-2 border-l-transparent"
      )}
    >
      <span className={cn(
        "text-[10px] font-mono tabular-nums w-10 shrink-0 transition-colors",
        isActive ? "text-neutral-300 font-bold" : "text-neutral-500"
      )}>
        {formatTranscriptionTime(line.start)}
      </span>
      <div className="flex-1 min-w-0">
        <div className={cn(
          "text-sm leading-relaxed flex flex-wrap gap-x-[0.3em] transition-colors duration-300",
          isActive ? "text-white" : "text-neutral-500"
        )}>
          {line.words && wordHighlighting ? (
            line.words.map((word: any, i: number) => {
              const isWordActive = isActive && ms >= word.start;
              return (
                <span
                  key={i}
                  className={cn(
                    isWordActive ? "text-neutral-300" : "text-inherit"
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
      {line.isFirstInUtterance && (
        <span className={cn(
          "text-[10px] font-black uppercase tracking-widest shrink-0 transition-colors",
          isActive
            ? (line.speaker === 'A' ? "text-neutral-400" : "text-blue-400")
            : (line.speaker === 'A' ? "text-neutral-300/40" : "text-blue-500/40")
        )}>
          {line.speaker}
        </span>
      )}
    </div>
  );
});

TranscriptionLine.displayName = "TranscriptionLine";

export default function YoutubeVideoTranscriptionTab({
  videoId,
  youtubeId,
  hasAudio = false,
  currentTime = 0,
  onSeek,
}: TranscriptionTabProps) {
  const [wordHighlighting, setWordHighlighting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedLines, setEditedLines] = useState<any[]>([]);
  const [expandedLines, setExpandedLines] = useState<Set<number>>(new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [hasCopied, setHasCopied] = useState(false);
  const [isTranscribingYT, setIsTranscribingYT] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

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

  const handleTranscribeYT = async () => {
    setIsTranscribingYT(true);
    try {
      const result = await transcribeWithYoutubeTranscriptAction(videoId, youtubeId);
      if (result.ok) {
        toast.success("YouTube Transcript imported successfully");
        mutate();
      } else {
        showErrorToast(result.error);
      }
    } catch (err) {
      showErrorToast("Failed to fetch YouTube transcript");
    } finally {
      setIsTranscribingYT(false);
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
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 3000);
      return;
    }
    
    setConfirmReset(false);
    setIsDeleting(true);
    
    toast.promise(
      (async () => {
        const result = await deleteTranscriptionAction(videoId);
        if (!result.ok) throw new Error(result.error);
        await mutate(undefined, { revalidate: true });
        return result;
      })(),
      {
        loading: "Deleting transcription...",
        success: "Transcription reset successful",
        error: (err) => err.message || "Failed to reset job",
        finally: () => setIsDeleting(false)
      }
    );
  };

  if (isLoading) {
    return (
      <div className="p-8 space-y-6">
        <Skeleton className="h-8 w-48 bg-neutral-900" />
        <Skeleton className="h-64 w-full bg-neutral-900 rounded-none" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-neutral-300 mb-4" />
        <p className="text-neutral-400">Error loading transcription data: {error.message}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-black">
      <div className="flex shrink-0 items-center justify-between border-b border-neutral-900 bg-black/90 px-6 py-3 backdrop-blur-md sticky top-0 z-50">
        <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-neutral-100">{processedLines.length} Lines</h3>

        <div className="flex items-center gap-3">
          {transcription && transcription.full_text && !isEditing && (
            <button
              onClick={() => setWordHighlighting(!wordHighlighting)}
              className={cn(
                "rounded-none h-8 w-8 flex items-center justify-center transition-all shrink-0",
                wordHighlighting
                  ? "opacity-100 bg-white text-black/15 text-neutral-300"
                  : "opacity-40 hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white"
              )}
              title={wordHighlighting ? "Word Sync: On" : "Word Sync: Off"}
            >
              <AudioLines size={14} />
            </button>
          )}

          <div className="h-4 w-[1px] bg-neutral-800/50 mx-1" />

          <div className="flex items-center gap-2">
            {!isEditing ? (
              <>
                <button
                  onClick={handleCheckStatus}
                  disabled={isChecking}
                  className="rounded-none h-8 w-8 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white shrink-0 disabled:opacity-20"
                  title="Refresh Status"
                >
                  <RefreshCw size={14} className={cn(isChecking && "animate-spin")} />
                </button>

                {!transcription && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleTranscribeYT}
                      disabled={isTranscribingYT}
                      className="flex items-center gap-2 px-4 py-2 rounded-none bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-[10px] font-black uppercase tracking-widest text-neutral-400 transition-all disabled:opacity-50"
                      title="Import from YouTube"
                    >
                      {isTranscribingYT ? <Loader2 size={14} className="animate-spin" /> : <SquarePlay size={14} className="text-neutral-300" />}
                      YouTube
                    </button>
                    <button
                      onClick={handleStartTranscription}
                      disabled={isStarting}
                      className="flex items-center gap-2 px-5 py-2 rounded-none bg-white text-black hover:bg-white text-[10px] font-black uppercase tracking-widest text-white transition-all -[0_0_20px_rgba(220,38,38,0.2)] disabled:opacity-50"
                    >
                      {isStarting ? <Loader2 size={14} className="animate-spin" /> : <BrainCircuit size={14} />}
                      Analyze
                    </button>
                  </div>
                )}

                {transcription && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={handleEdit}
                      className="rounded-none h-8 w-8 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white shrink-0"
                      title="Edit Transcription"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      onClick={handleReset}
                      disabled={isDeleting}
                      className={cn(
                        "flex items-center gap-1.5 rounded-none h-8 transition-all shrink-0 disabled:opacity-20",
                        confirmReset
                          ? "px-3 bg-white text-black text-white text-[9px] font-black uppercase tracking-widest"
                          : "w-8 justify-center opacity-40 hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-300"
                      )}
                      title={confirmReset ? "Click again to confirm" : "Reset Transcription"}
                    >
                      {isDeleting ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                      {confirmReset && !isDeleting && <span>Sure?</span>}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsEditing(false)}
                  className="flex items-center gap-2 px-4 py-2 rounded-none hover:bg-neutral-900 text-[10px] font-black uppercase tracking-widest text-neutral-500 transition-all"
                >
                  <X size={12} />
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex items-center gap-2 px-5 py-2 rounded-none bg-white text-black hover:bg-neutral-200 text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-50"
                >
                  {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  Save
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden bg-black/50">
        {!transcription ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-12">
            <div className="h-12 w-12 rounded-none bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-700 mb-4">
              <FileText size={24} />
            </div>
            <h4 className="text-sm font-bold text-neutral-400 mb-1">No Transcription</h4>
            <p className="text-xs text-neutral-600 max-w-[240px]">
              Ready to process. Click 'Start AI Transcription' to begin analysis via AssemblyAI.
            </p>
          </div>
        ) : !transcription.full_text ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-12">
            <div className="h-12 w-12 rounded-none bg-neutral-900 border border-neutral-800 flex items-center justify-center text-yellow-500/50 mb-4">
              <RefreshCw size={24} className="animate-spin" />
            </div>
            <h4 className="text-sm font-bold text-neutral-400 mb-1">Transcription in Progress</h4>
            <p className="text-xs text-neutral-600 max-w-[240px] mb-6">
              AssemblyAI is currently processing your audio. This usually takes 1-2 minutes.
            </p>
            <button
              onClick={handleReset}
              disabled={isDeleting}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-none transition-all   disabled:opacity-50",
                confirmReset
                  ? "bg-white text-black text-white"
                  : "bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-neutral-300/80"
              )}
            >
              {isDeleting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Trash2 size={14} />
              )}
              <span className="text-[10px] font-bold">
                {isDeleting ? "Resetting..." : confirmReset ? "Sure?" : "Reset Transcription Job"}
              </span>
            </button>
          </div>
        ) : (
          <div className="max-w-none py-6 pb-32">
            {!isEditing ? (
              <div>
                {processedLines.length > 0 ? (
                  processedLines.map((line, idx) => (
                    <TranscriptionLine
                      key={line.id}
                      line={line}
                      isActive={idx === activeLineIdx}
                      currentTime={idx === activeLineIdx ? currentTime : 0}
                      onSeek={onSeek}
                      innerRef={(el: HTMLDivElement | null) => { utteranceRefs.current[idx] = el; }}
                      wordHighlighting={wordHighlighting}
                    />
                  ))
                ) : (
                  <div className="prose prose-invert prose-sm max-w-none py-4">
                    <p className="whitespace-pre-wrap leading-relaxed text-neutral-400 text-sm">
                      {transcription.full_text}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 pt-4">
                <div className="bg-neutral-900/50 rounded-none p-4 mb-8 border border-neutral-800">
                  <h5 className="text-[10px] font-black uppercase tracking-[0.2em] text-neutral-300 mb-2">Granular Bar Editor</h5>
                  <p className="text-[10px] text-neutral-500 leading-relaxed">
                    You are editing the transcription line-by-line. Each line represents a rhythmic bar or phrase.
                    Changes to text and timestamps will be saved as new utterance blocks.
                  </p>
                </div>
                {editedLines.map((line: any, idx: number) => (
                  <div key={idx} className="group flex flex-col gap-3 p-4 rounded-none border border-neutral-900 bg-black hover:border-neutral-700 transition-all">
                    <div className="flex gap-4 items-center">
                      <div className="flex flex-col gap-2 w-20 shrink-0">
                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase text-neutral-600 tracking-widest px-1">Bar Start</label>
                          <input
                            type="number"
                            value={line.start}
                            onChange={(e) => handleLineChange(idx, 'start', parseInt(e.target.value))}
                            className="w-full bg-neutral-900 border border-neutral-800 rounded-none p-1.5 text-[10px] font-mono text-neutral-300 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex-1">
                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase text-neutral-600 tracking-widest px-1">Full Bar Content</label>
                          <textarea
                            value={line.text}
                            onChange={(e) => handleLineChange(idx, 'text', e.target.value)}
                            className="w-full bg-neutral-900 border border-neutral-800 focus:border-neutral-600 rounded-none p-2.5 text-sm text-white focus:outline-none resize-none leading-relaxed h-[42px]"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-4">
                        <button
                          onClick={() => onSeek?.(line.start / 1000)}
                          className="flex h-10 w-10 items-center justify-center rounded-none bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-neutral-400 hover:text-white transition-all"
                          title="Play this bar"
                        >
                          <Music size={14} />
                        </button>
                        <button
                          onClick={() => handleLineChange(idx, 'speaker', line.speaker === 'A' ? 'B' : 'A')}
                          className={cn(
                            "h-10 px-4 rounded-none text-[10px] font-black uppercase tracking-widest border transition-all  ",
                            line.speaker === 'A' ? "bg-white text-black border-purple-500 text-white" : "bg-blue-600 border-blue-500 text-white"
                          )}
                        >
                          SPKR {line.speaker}
                        </button>
                        <button
                          onClick={() => toggleLineExpand(idx)}
                          className={cn(
                            "flex items-center gap-2 h-10 px-4 rounded-none text-[10px] font-black uppercase tracking-widest border transition-all ",
                            expandedLines.has(idx) ? "bg-white text-black border-white" : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white"
                          )}
                        >
                          {expandedLines.has(idx) ? "Close Words" : "Word Details"}
                        </button>
                      </div>
                    </div>

                    {expandedLines.has(idx) && (
                      <div className="mt-4 p-4 rounded-none bg-neutral-900/50 border border-neutral-800/50 animate-in fade-in slide-in-from-top-2 duration-200">
                        <h6 className="text-[9px] font-black uppercase text-neutral-500 tracking-[0.2em] mb-4 border-b border-neutral-800 pb-2">Individual Word Data (AssemblyAI Granular)</h6>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                          {line.words.map((word: any, wIdx: number) => (
                            <div key={wIdx} className="bg-neutral-900 border border-neutral-800 rounded-none p-2 space-y-2 group/word hover:border-neutral-600 transition-colors">
                              <input
                                value={word.text}
                                onChange={(e) => handleWordChange(idx, wIdx, 'text', e.target.value)}
                                className="w-full bg-black/40 border border-neutral-800 rounded-none px-2 py-1 text-xs font-bold text-white focus:outline-none focus:border-purple-500 transition-colors"
                              />
                              <div className="grid grid-cols-2 gap-1.5">
                                <div className="space-y-0.5">
                                  <label className="text-[8px] font-black uppercase text-neutral-600">Start</label>
                                  <input
                                    type="number"
                                    value={word.start}
                                    onChange={(e) => handleWordChange(idx, wIdx, 'start', parseInt(e.target.value))}
                                    className="w-full bg-black/40 border border-neutral-800 rounded-none px-1.5 py-0.5 text-[9px] font-mono text-neutral-500 focus:outline-none"
                                  />
                                </div>
                                <div className="space-y-0.5">
                                  <label className="text-[8px] font-black uppercase text-neutral-600">End</label>
                                  <input
                                    type="number"
                                    value={word.end}
                                    onChange={(e) => handleWordChange(idx, wIdx, 'end', parseInt(e.target.value))}
                                    className="w-full bg-black/40 border border-neutral-800 rounded-none px-1.5 py-0.5 text-[9px] font-mono text-neutral-500 focus:outline-none"
                                  />
                                </div>
                              </div>
                              <div className="flex items-center justify-between pt-1 opacity-50">
                                <span className="text-[8px] font-mono text-neutral-600">Conf: {(word.confidence * 100).toFixed(0)}%</span>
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
                  className="w-full py-4 mt-8 rounded-none border-2 border-dashed border-neutral-800 hover:border-neutral-600 hover:bg-neutral-900/30 text-neutral-600 hover:text-neutral-400 transition-all text-xs font-bold uppercase tracking-[0.2em]"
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

