"use client";

import { useState, useMemo, Fragment, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Play, Pause, RotateCcw, RotateCw, VolumeX, Volume2,
  Captions, AudioLines, Maximize, SquarePlay, List, Star
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PlayerState } from "./types";
import { formatTime } from "./utils";
import { NativeYoutubePlayer } from "@/components/global/native-youtube-player";

interface WatchTabProps {
  battle: any;
  activeVideo: any;
  videoParts: any[];
  activeVideoIndex: number;
  setActiveVideoIndex: (idx: number) => void;
  ytPlayerRef: any;
  playerState: PlayerState;
  handleTimeUpdate: (time: number) => void;
  showFeedback: 'play' | 'pause' | null;
  setShowFeedback: (val: 'play' | 'pause' | null) => void;
  isImmersionMode: boolean;
  setIsImmersionMode: (val: boolean) => void;
  isWordSyncEnabled: boolean;
  setIsWordSyncEnabled: (val: boolean) => void;
  currentProcessedLines: any[];
  activeLineIndex: number;
  feedRef: any;
  isSwitching?: boolean;
  setIsSwitching: (val: boolean) => void;
  pendingSeekSeconds?: number | null;
  onConsumedPendingSeek?: () => void;
}

export function WatchTab({
  battle,
  activeVideo,
  videoParts,
  activeVideoIndex,
  setActiveVideoIndex,
  ytPlayerRef,
  playerState,
  handleTimeUpdate,
  isImmersionMode,
  setIsImmersionMode,
  isWordSyncEnabled,
  setIsWordSyncEnabled,
  currentProcessedLines,
  activeLineIndex,
  feedRef,
  isSwitching = false,
  setIsSwitching,
  pendingSeekSeconds = null,
  onConsumedPendingSeek,
}: WatchTabProps) {
  const ms = playerState.currentTime * 1000;
  const [watchPanelTab, setWatchPanelTab] = useState<"transcript" | "chapters">("transcript");
  const [isSynced, setIsSynced] = useState(true);
  const isProgrammaticScrollRef = useRef(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Helper to parse "HH:MM:SS" or "MM:SS" time strings to seconds
  const parseTimeToSeconds = useCallback((timeStr: string | null | undefined): number => {
    if (!timeStr) return 0;
    const parts = timeStr.split(":").map(Number);
    if (parts.some(isNaN)) return 0;
    if (parts.length === 3) {
      return parts[0] * 3600 + parts[1] * 60 + parts[2];
    } else if (parts.length === 2) {
      return parts[0] * 60 + parts[1];
    }
    return parts[0] || 0;
  }, []);

  const scrollToActiveLine = useCallback((behavior: ScrollBehavior = 'smooth') => {
    if (!feedRef.current || activeLineIndex === -1) return;
    const activeEl = feedRef.current.querySelector(`[data-line-index="${activeLineIndex}"]`) as HTMLElement;
    if (activeEl) {
      isProgrammaticScrollRef.current = true;
      activeEl.scrollIntoView({ behavior, block: 'center' });

      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 800);
    }
  }, [activeLineIndex, feedRef]);

  // Scroll when active line changes if synced
  useEffect(() => {
    if (isSynced && activeLineIndex !== -1) {
      scrollToActiveLine('smooth');
    }
  }, [activeLineIndex, isSynced, scrollToActiveLine]);

  // Scroll on tab change to lyrics if synced
  useEffect(() => {
    if (watchPanelTab === "transcript" && isSynced) {
      const t = setTimeout(() => scrollToActiveLine('auto'), 100);
      return () => clearTimeout(t);
    }
  }, [watchPanelTab, isSynced, scrollToActiveLine]);

  const handleScroll = useCallback(() => {
    if (isProgrammaticScrollRef.current || activeLineIndex === -1) return;

    const container = feedRef.current;
    if (!container) return;
    const activeEl = container.querySelector(`[data-line-index="${activeLineIndex}"]`) as HTMLElement;
    if (!activeEl) return;

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();

    // Check if in view with a 20px tolerance
    const inView = (
      activeRect.top >= containerRect.top - 20 &&
      activeRect.bottom <= containerRect.bottom + 20
    );

    setIsSynced(inView);
  }, [activeLineIndex, feedRef]);

  // Memoize and sort chapters by start time
  const chapters = useMemo(() => {
    const rawChapters = activeVideo?.video_chapters || [];
    return [...rawChapters].sort((a: any, b: any) => {
      return parseTimeToSeconds(a.timestamp_start) - parseTimeToSeconds(b.timestamp_start);
    });
  }, [activeVideo?.video_chapters]);

  // Find active chapter based on the playhead time
  const activeChapterIndex = useMemo(() => {
    const time = playerState.currentTime;
    return chapters.findIndex((ch: any, idx: number) => {
      const start = parseTimeToSeconds(ch.timestamp_start);
      const nextCh = chapters[idx + 1];
      const end = nextCh ? parseTimeToSeconds(nextCh.timestamp_start) : Infinity;
      return time >= start && time < end;
    });
  }, [chapters, playerState.currentTime]);

  // Group lines into sections by chapter to allow native sticky scroll push-out animations (max 1 sticky header)
  const transcriptSections = useMemo(() => {
    if (chapters.length === 0) {
      return [{
        chapter: null,
        lines: currentProcessedLines.map((line, idx) => ({ ...line, originalIdx: idx }))
      }];
    }

    const sections: Array<{ chapter: any; lines: any[] }> = [];
    const firstChapterStartMs = parseTimeToSeconds(chapters[0].timestamp_start) * 1000;

    // Lines before the first chapter
    const preLines = currentProcessedLines
      .map((line, idx) => ({ ...line, originalIdx: idx }))
      .filter(line => line.start < firstChapterStartMs);

    if (preLines.length > 0) {
      sections.push({
        chapter: null,
        lines: preLines
      });
    }

    // Lines for each chapter
    chapters.forEach((chapter, index) => {
      const startMs = parseTimeToSeconds(chapter.timestamp_start) * 1000;
      const nextChapter = chapters[index + 1];
      const endMs = nextChapter ? parseTimeToSeconds(nextChapter.timestamp_start) * 1000 : Infinity;

      const chapterLines = currentProcessedLines
        .map((line, idx) => ({ ...line, originalIdx: idx }))
        .filter(line => line.start >= startMs && line.start < endMs);

      sections.push({
        chapter,
        lines: chapterLines
      });
    });

    return sections;
  }, [chapters, currentProcessedLines]);

  const activeChapterTitle = activeChapterIndex !== -1 && chapters[activeChapterIndex]
    ? chapters[activeChapterIndex].chapter_title
    : null;

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">

        {/* 1. Media Column (Video + Controls + Immersion Transcription) */}
        <div className={cn(
          "flex flex-col transition-all duration-300 ease-in-out relative",
          !isImmersionMode ? "lg:col-span-8 gap-4" : "lg:col-span-12 gap-0"
        )}>

          {/* Container: Video Panel */}
          <div className={cn(
            "relative bg-black rounded-none overflow-hidden transition-all duration-300 ease-in-out aspect-video",
            !isImmersionMode ? "w-full" : "lg:max-h-[calc(100vh-580px)] lg:min-h-[400px] lg:w-auto lg:mx-auto"
          )}>
            <div className="absolute -inset-1 bg-gradient-to-r from-purple-600 to-neutral-800 rounded-none blur opacity-10"></div>

            {/* Native Player Container */}
            <div className="absolute inset-0 w-full h-full [&>iframe]:w-full [&>iframe]:h-full [&>iframe]:absolute [&>iframe]:inset-0">
              {activeVideo?.youtube_id && (
                <NativeYoutubePlayer
                  ref={ytPlayerRef}
                  youtubeId={activeVideo.youtube_id}
                  className="w-full h-full"
                  onTimeUpdate={handleTimeUpdate}
                  onReady={() => {
                    setIsSwitching(false);
                    if (
                      typeof pendingSeekSeconds === "number" &&
                      ytPlayerRef.current
                    ) {
                      ytPlayerRef.current.currentTime = pendingSeekSeconds;
                      ytPlayerRef.current.play();
                      onConsumedPendingSeek?.();
                    }
                  }}
                />
              )}
            </div>
          </div>

          {/* Container: Immersion Transcription (Only in Immersion Mode) */}
          {isImmersionMode && (
            <div className="py-8 flex items-center justify-center w-full px-4 sm:px-8 md:px-0">
              {activeLineIndex !== -1 ? (
                <div
                  key={activeLineIndex}
                  className="text-xl md:text-2xl font-mono font-semibold tracking-tight text-center flex flex-wrap justify-center gap-x-[0.3em] gap-y-1"
                >
                  {currentProcessedLines[activeLineIndex].words.map((word: any, i: number) => {
                    const nextWordStart = currentProcessedLines[activeLineIndex].words[i + 1]?.start || currentProcessedLines[activeLineIndex].end || Infinity;
                    const isActive = isWordSyncEnabled && ms >= word.start && ms < nextWordStart;
                    const isPast = isWordSyncEnabled && ms >= word.start;

                    return (
                      <span
                        key={i}
                        className={cn(
                          "transition-all duration-150 ease-out inline-block animate-immersion-fade",
                          isActive
                            ? "text-foreground font-black drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]"
                            : isPast
                              ? "text-foreground"
                              : "text-muted-foreground/40"
                        )}
                        style={{ animationDelay: `${i * 30}ms` }}
                      >
                        {word.text}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <div className="flex gap-1 opacity-20">
                  <div className="w-1 h-1 rounded-full bg-neutral-500 animate-pulse" />
                  <div className="w-1 h-1 rounded-full bg-neutral-500 animate-pulse [animation-delay:0.2s]" />
                  <div className="w-1 h-1 rounded-full bg-neutral-500 animate-pulse [animation-delay:0.4s]" />
                </div>
              )}
            </div>
          )}

          {/* Metadata & Toggle Bar (Always Visible) */}
          <div className="flex items-center justify-between gap-4 px-4 sm:px-8 md:px-0">
            <div className="flex items-center gap-3 overflow-hidden">
              {videoParts.length > 1 && (
                <div className="flex items-center gap-2 shrink-0">
                  {videoParts.map((part: any, idx: number) => (
                    <button
                      key={idx}
                      onClick={() => setActiveVideoIndex(idx)}
                      aria-label={`Play Part ${part.part_index || idx + 1}`}
                      className={cn(
                        "flex items-center justify-center transition-colors p-1 text-xs font-bold",
                        activeVideoIndex === idx
                          ? "text-primary"
                          : "text-muted-foreground/50 hover:text-foreground"
                      )}
                    >
                      Pt. {part.part_index || idx + 1}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-3 overflow-hidden min-w-0">
                {activeChapterTitle && (
                  <span className="text-xs font-mono font-medium truncate transition-colors text-muted-foreground">
                    {activeChapterTitle}
                  </span>
                )}
              </div>
            </div>

            <div className="hidden lg:flex items-center gap-4 shrink-0">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsImmersionMode(!isImmersionMode)}
                  className={cn(
                    "text-[10px] font-bold uppercase tracking-wider transition-colors",
                    isImmersionMode ? "text-primary" : "text-muted-foreground/50 hover:text-foreground"
                  )}
                  title={isImmersionMode ? "Exit Immersion Mode" : "Enter Immersion Mode"}
                  aria-label={isImmersionMode ? "Exit Immersion Mode" : "Enter Immersion Mode"}
                >
                  Immersion
                </button>
                <button
                  onClick={() => setIsWordSyncEnabled(!isWordSyncEnabled)}
                  className={cn(
                    "text-[10px] font-bold uppercase tracking-wider transition-colors",
                    isWordSyncEnabled ? "text-primary" : "text-muted-foreground/50 hover:text-foreground"
                  )}
                  title={isWordSyncEnabled ? "Disable Word Sync" : "Enable Word Sync"}
                  aria-label={isWordSyncEnabled ? "Disable Word Sync" : "Enable Word Sync"}
                >
                  Auto-Sync
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Transcription Column (Borderless) */}
        {!isImmersionMode && (
          <div className="lg:col-span-4 relative min-h-[500px] lg:min-h-0 px-4 sm:px-8 md:px-0">
            <div className="lg:absolute lg:inset-0 flex flex-col overflow-hidden">
              {/* Tabs Header */}
              {chapters.length > 0 && (
                <div className="flex items-center justify-between pb-2 shrink-0">
                  <div className="flex gap-4">
                    <button
                      onClick={() => setWatchPanelTab("transcript")}
                      className={cn(
                        "flex items-center gap-1.5 text-sm font-medium transition-all",
                        watchPanelTab === "transcript"
                          ? "text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Lyrics
                    </button>
                    <button
                      onClick={() => setWatchPanelTab("chapters")}
                      className={cn(
                        "flex items-center gap-1.5 text-sm font-medium transition-all",
                        watchPanelTab === "chapters"
                          ? "text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Chapters
                      <span className="text-[10px] font-black bg-muted text-muted-foreground px-1.5 py-0.5 rounded-none leading-none">
                        {chapters.length}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {watchPanelTab === "transcript" ? (
                <div className="flex-1 relative flex flex-col min-h-0 overflow-hidden">
                  <div
                    className="flex-1 overflow-y-auto p-0 scrollbar-hide overflow-x-hidden mask-fade-edges"
                    ref={feedRef}
                    onScroll={handleScroll}
                  >
                    {currentProcessedLines.length > 0 && <div className="h-1/2 flex-shrink-0" />}
                    {currentProcessedLines.length > 0 ? (
                      transcriptSections.map((section: any, sectionIdx: number) => {
                        const isChActive = section.chapter && activeChapterIndex !== -1 && chapters[activeChapterIndex]?.id === section.chapter.id;

                        return (
                          <div key={section.chapter?.id || `section-${sectionIdx}`} className="relative">
                            {section.chapter && (
                              <div
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const startSec = parseTimeToSeconds(section.chapter.timestamp_start);
                                  if (ytPlayerRef.current) {
                                    ytPlayerRef.current.currentTime = startSec;
                                    ytPlayerRef.current.play();
                                  }
                                }}
                                className={cn(
                                  "flex items-center gap-3 py-4 cursor-pointer transition-all duration-300 shrink-0",
                                  isChActive
                                    ? "text-foreground opacity-100"
                                    : "text-muted-foreground opacity-50 hover:opacity-100"
                                )}
                              >
                                <List className={cn("w-3.5 h-3.5 shrink-0", isChActive ? "text-foreground" : "text-muted-foreground")} />
                                <div className="flex items-center justify-between flex-1 gap-4 min-w-0">
                                  <span className={cn(
                                    "text-xs font-medium truncate",
                                    isChActive ? "text-foreground" : "text-muted-foreground"
                                  )}>
                                    {section.chapter.chapter_title}
                                  </span>
                                </div>
                              </div>
                            )}

                            {section.lines.map((line: any) => {
                              const isActive = activeLineIndex === line.originalIdx;
                              return (
                                <div
                                  key={line.originalIdx}
                                  data-line-index={line.originalIdx}
                                  onClick={() => {
                                    const time = line.start / 1000;
                                    if (ytPlayerRef.current) {
                                      ytPlayerRef.current.currentTime = time;
                                      ytPlayerRef.current.play();
                                    }
                                  }}
                                  className={cn(
                                    "group cursor-pointer transition-all duration-200 ease-out py-3",
                                    isActive
                                      ? "opacity-100"
                                      : "opacity-40 hover:opacity-100"
                                  )}
                                >
                                  <div className={cn(
                                    "text-sm font-mono leading-relaxed transition-colors flex flex-wrap gap-x-[0.3em]",
                                    isActive ? (isWordSyncEnabled ? "text-muted-foreground" : "text-foreground") : "text-muted-foreground"
                                  )}>
                                    {line.words.map((word: any, i: number) => (
                                      <span
                                        key={i}
                                        className={cn(
                                          "transition-all duration-100 ease-out",
                                          isWordSyncEnabled
                                            ? (isActive && ms >= word.start ? "text-foreground" : "text-inherit")
                                            : "text-inherit"
                                        )}
                                      >
                                        {word.text}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center text-center p-12 opacity-20">
                        <Captions className="w-12 h-12 mb-4" />
                        <p className="text-[10px] font-black uppercase tracking-widest">Awaiting Transcription</p>
                      </div>
                    )}
                    {currentProcessedLines.length > 0 && <div className="h-1/2 flex-shrink-0" />}
                  </div>

                  {/* Floating Sync Button */}
                  {!isSynced && activeLineIndex !== -1 && (
                    <button
                      onClick={() => {
                        setIsSynced(true);
                        scrollToActiveLine('smooth');
                      }}
                      className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-none text-[10px] font-black uppercase tracking-[0.15em] border border-primary/30 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-300 z-30 transition-all"
                    >
                      <AudioLines className="w-3.5 h-3.5 animate-pulse" />
                      Sync with Video
                    </button>
                  )}
                </div>
              ) : watchPanelTab === "chapters" ? (
                <div className="flex-1 overflow-y-auto p-0 scrollbar-hide mask-fade-edges">
                  {chapters.length > 0 ? (
                    chapters.map((chapter: any, idx: number) => {
                      const isActive = activeChapterIndex === idx;
                      const startSec = parseTimeToSeconds(chapter.timestamp_start);

                      return (
                        <button
                          key={chapter.id || idx}
                          onClick={() => {
                            if (ytPlayerRef.current) {
                              ytPlayerRef.current.currentTime = startSec;
                              ytPlayerRef.current.play();
                            }
                          }}
                          className={cn(
                            "w-full text-left py-4 px-0 rounded-none border-b border-white/5 transition-all flex items-center justify-between gap-4 group/chapter",
                            isActive
                              ? "text-foreground opacity-100"
                              : "text-muted-foreground opacity-60 hover:opacity-100"
                          )}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className={cn(
                              "w-8 h-8 rounded-none border border-white/10 flex items-center justify-center shrink-0 text-[10px] font-mono font-medium uppercase transition-colors",
                              isActive
                                ? "text-foreground border-white/30 bg-white/5"
                                : "text-muted-foreground group-hover/chapter:border-white/20"
                            )}>
                              {chapter.chapter_type === "round" ? "RD" :
                                chapter.chapter_type === "coin_toss" ? "CT" :
                                  chapter.chapter_type === "judging" ? "JD" :
                                    chapter.chapter_type === "interview" ? "INT" : "PR"}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate leading-tight">
                                {chapter.chapter_title}
                              </p>
                              <p className="text-[10px] font-mono opacity-60 mt-1 capitalize">
                                {chapter.chapter_type?.replace(/_/g, " ")}
                              </p>
                            </div>
                          </div>

                        </button>
                      );
                    })
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center p-12 opacity-20 my-auto">
                      <List className="w-12 h-12 mb-4" />
                      <p className="text-[10px] font-black uppercase tracking-widest">No Chapters Identified</p>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

