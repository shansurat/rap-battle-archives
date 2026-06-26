"use client";

import { useState, useMemo, Fragment, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Play, Pause, RotateCcw, RotateCw, VolumeX, Volume2,
  Captions, AudioLines, Maximize, SquarePlay, List
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { ArchivePlayer } from "@/components/global/archive-player";
import { PlayerState } from "./types";
import { formatTime } from "./utils";

interface WatchTabProps {
  battle: any;
  activeVideo: any;
  videoParts: any[];
  activeVideoIndex: number;
  setActiveVideoIndex: (idx: number) => void;
  useNativeEmbed: boolean;
  toggleNativeEmbed: (val: boolean) => void;
  playerRef: any;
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
  volumeSliderRef: any;
  progressSliderRef: any;
  isDraggingVolume: boolean;
  setIsDraggingVolume: (val: boolean) => void;
  isDraggingProgress: boolean;
  setIsDraggingProgress: (val: boolean) => void;
  handleVolumeChange: (e: React.MouseEvent | MouseEvent) => void;
  handleProgressChange: (e: React.MouseEvent | MouseEvent) => void;
  isSwitching?: boolean;
  setIsSwitching: (val: boolean) => void;
}

export function WatchTab({
  battle,
  activeVideo,
  videoParts,
  activeVideoIndex,
  setActiveVideoIndex,
  useNativeEmbed,
  toggleNativeEmbed,
  playerRef,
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
  volumeSliderRef,
  progressSliderRef,
  setIsDraggingVolume,
  setIsDraggingProgress,
  handleVolumeChange,
  handleProgressChange,
  isSwitching = false,
  setIsSwitching,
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

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">

        {/* 1. Media Column (Video + Controls + Immersion Transcription) */}
        <div className={cn(
          "flex flex-col gap-6 transition-all duration-300 ease-in-out",
          !isImmersionMode ? "lg:col-span-8" : "lg:col-span-12"
        )}>

          {/* Container: Video Panel */}
          <div className={cn(
            "relative bg-background rounded-none overflow-hidden border border-border  transition-all duration-300 ease-in-out aspect-video",
            !isImmersionMode ? "w-full" : "lg:max-h-[calc(100vh-580px)] lg:min-h-[400px] lg:w-auto lg:mx-auto"
          )}>
            <div className="absolute -inset-1 bg-gradient-to-r from-purple-600 to-neutral-800 rounded-none blur opacity-10"></div>
            <div className="relative w-full h-full">
              {/* Native Player Container */}
              <div className="w-full h-full z-50 relative">
                <div id="native-youtube-player" className="w-full h-full" />
              </div>

              {/* Archive Player Container */}
              <div
                className={cn(
                  "w-full h-full transition-all duration-300",
                  useNativeEmbed
                    ? "opacity-0 pointer-events-none absolute inset-0 z-0 invisible"
                    : "opacity-100 z-10 visible"
                )}
              >
                <ArchivePlayer
                  key={activeVideo?.youtube_id}
                  ref={playerRef}
                  youtubeId={activeVideo?.youtube_id}
                  title={battle.name}
                  className="w-full h-full"
                  showDefaultLayout={false}
                  autoplay={!useNativeEmbed}
                  onTimeUpdate={useNativeEmbed ? undefined : handleTimeUpdate}
                  initialTime={playerState.currentTime}
                  onReady={() => setIsSwitching(false)}
                />
              </div>
            </div>
          </div>

          {/* Container: Immersion Transcription Line (Only in Immersion Mode) */}
          {isImmersionMode && (
            <div className="bg-background/50 border border-border/50 rounded-none p-8 min-h-[140px] flex items-center justify-center transition-all duration-300 backdrop-blur-sm">
              {activeLineIndex !== -1 ? (
                <div className="text-2xl font-mono font-bold tracking-tight text-center flex flex-wrap justify-center gap-x-[0.3em] animate-in fade-in slide-in-from-bottom-2 duration-300">
                  {currentProcessedLines[activeLineIndex].words.map((word: any, i: number) => {
                    return (
                      <span
                        key={i}
                        className={cn(
                          "transition-all duration-150 ease-out",
                          isWordSyncEnabled
                            ? (ms >= word.start ? "text-foreground" : "text-muted-foreground")
                            : "text-inherit"
                        )}
                      >
                        {word.text}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4 opacity-20">
                  <div className="flex gap-1">
                    <div className="w-1 h-1 rounded-none bg-neutral-500 animate-pulse" />
                    <div className="w-1 h-1 rounded-none bg-neutral-500 animate-pulse [animation-delay:0.2s]" />
                    <div className="w-1 h-1 rounded-none bg-neutral-500 animate-pulse [animation-delay:0.4s]" />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Metadata & Toggle Bar (Always Visible) */}
          <div className="flex items-center justify-between gap-8 px-2">
            <div className="flex items-center gap-6 overflow-hidden">
              {videoParts.length > 1 && (
                <div className="flex items-center gap-2 shrink-0">
                  {videoParts.map((part: any, idx: number) => (
                    <button
                      key={idx}
                      onClick={() => setActiveVideoIndex(idx)}
                      aria-label={`Play Part ${part.part_index || idx + 1}`}
                      className={cn(
                        "w-8 h-8 rounded-none flex items-center justify-center text-[10px] font-black transition-all",
                        activeVideoIndex === idx
                          ? "bg-primary text-primary-foreground"
                          : "bg-card text-muted-foreground hover:text-foreground hover:bg-muted"
                      )}
                    >
                      {part.part_index || idx + 1}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-3 overflow-hidden min-w-0">
                {activeVideo?.youtube_title && (
                  <span className={cn(
                    "text-sm font-mono font-bold truncate transition-colors",
                    useNativeEmbed ? "text-muted-foreground" : "text-foreground"
                  )}>
                    {activeVideo.youtube_title}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="text-[9px] font-black uppercase tracking-[0.2em]">
                {isSwitching ? (
                  <span className="text-foreground animate-pulse">Switching...</span>
                ) : playerState.isBuffering ? (
                  <span className="text-muted-foreground animate-pulse">Buffering...</span>
                ) : playerState.paused ? (
                  <span className="text-muted-foreground">Paused</span>
                ) : null}
              </div>
              <div className="flex items-center gap-2 mr-2">
                <button
                  onClick={() => setIsImmersionMode(!isImmersionMode)}
                  className={cn(
                    "w-8 h-8 rounded-none flex items-center justify-center transition-all",
                    isImmersionMode ? "bg-primary text-primary-foreground" : "opacity-30 hover:opacity-100 hover:bg-muted text-muted-foreground hover:text-foreground"
                  )}
                  title={isImmersionMode ? "Exit Immersion Mode" : "Enter Immersion Mode"}
                  aria-label={isImmersionMode ? "Exit Immersion Mode" : "Enter Immersion Mode"}
                >
                  <Captions className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsWordSyncEnabled(!isWordSyncEnabled)}
                  className={cn(
                    "w-8 h-8 rounded-none flex items-center justify-center transition-all",
                    isWordSyncEnabled ? "bg-primary text-primary-foreground" : "opacity-30 hover:opacity-100 hover:bg-muted text-muted-foreground hover:text-foreground"
                  )}
                  title={isWordSyncEnabled ? "Disable Word Sync" : "Enable Word Sync"}
                  aria-label={isWordSyncEnabled ? "Disable Word Sync" : "Enable Word Sync"}
                >
                  <AudioLines className="w-4 h-4" />
                </button>
              </div>
              </div>
          </div>
        </div>

        {/* 2. Transcription Column (Bento Card) */}
        {!isImmersionMode && (
          <div className="lg:col-span-4 relative min-h-[500px] lg:min-h-0">
            <div className="lg:absolute lg:inset-0 bg-background rounded-none border border-border flex flex-col overflow-hidden">
              {/* Tabs Header */}
              <div className="flex items-center justify-between border-b border-border bg-background/80 backdrop-blur px-4 py-3 shrink-0">
                <div className="flex gap-2">
                  <button
                    onClick={() => setWatchPanelTab("transcript")}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-none text-xs font-bold transition-all",
                      watchPanelTab === "transcript"
                        ? "bg-card text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <AudioLines className="w-3.5 h-3.5" />
                    Lyrics
                  </button>
                  <button
                    onClick={() => setWatchPanelTab("chapters")}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-none text-xs font-bold transition-all",
                      watchPanelTab === "chapters"
                        ? "bg-card text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <List className="w-3.5 h-3.5" />
                    Chapters
                    {chapters.length > 0 && (
                      <span className="text-[10px] font-black bg-muted text-muted-foreground px-1.5 py-0.5 rounded-none leading-none">
                        {chapters.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>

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
                                  if (useNativeEmbed && ytPlayerRef.current?.seekTo) {
                                    ytPlayerRef.current.seekTo(startSec, true);
                                  } else if (playerRef.current) {
                                    playerRef.current.currentTime = startSec;
                                    playerRef.current.play();
                                  }
                                }}
                                className={cn(
                                  "sticky top-0 z-20 flex items-center gap-3 px-6 py-3 border-y cursor-pointer transition-all duration-300 shrink-0 backdrop-blur-md",
                                  isChActive
                                    ? "bg-background/90 border-border text-foreground hover:bg-card/90"
                                    : "bg-background/90 border-border/40 text-muted-foreground hover:bg-card/90 hover:text-muted-foreground"
                                )}
                              >
                                <List className={cn("w-3.5 h-3.5 shrink-0", isChActive ? "text-foreground" : "text-muted-foreground")} />
                                <div className="flex items-center justify-between flex-1 gap-4 min-w-0">
                                  <span className={cn(
                                    "text-[9px] font-black uppercase tracking-[0.2em] truncate",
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
                                    if (useNativeEmbed && ytPlayerRef.current?.seekTo) {
                                      ytPlayerRef.current.seekTo(time, true);
                                    } else if (playerRef.current) {
                                      playerRef.current.currentTime = time;
                                      playerRef.current.play();
                                    }
                                  }}
                                  className={cn(
                                    "group cursor-pointer transition-all duration-200 ease-out py-3 px-6",
                                    isActive
                                      ? "opacity-100"
                                      : "opacity-40 hover:opacity-100"
                                  )}
                                >
                                  <div className="flex items-center justify-between gap-4 mb-2">
                                    
                                    
                                  </div>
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
              ) : (
                <div className="flex-1 overflow-y-auto p-0 scrollbar-hide mask-fade-edges">
                  {chapters.length > 0 ? (
                    chapters.map((chapter: any, idx: number) => {
                      const isActive = activeChapterIndex === idx;
                      const startSec = parseTimeToSeconds(chapter.timestamp_start);
                      
                      return (
                        <button
                          key={chapter.id || idx}
                          onClick={() => {
                            if (useNativeEmbed && ytPlayerRef.current?.seekTo) {
                              ytPlayerRef.current.seekTo(startSec, true);
                            } else if (playerRef.current) {
                              playerRef.current.currentTime = startSec;
                              playerRef.current.play();
                            }
                          }}
                          className={cn(
                            "w-full text-left p-4 rounded-none border-b transition-all flex items-center justify-between gap-4 group/chapter",
                            isActive
                              ? (chapter.chapter_type === "round" ? "bg-purple-600 text-foreground border-purple-600" : "bg-primary text-primary-foreground border-primary")
                              : (chapter.chapter_type === "round" ? "bg-purple-900/10 border-border hover:bg-purple-900/30 text-foreground" : "bg-transparent border-border hover:bg-muted/50 text-muted-foreground hover:text-foreground")
                          )}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className={cn(
                              "w-8 h-8 rounded-none flex items-center justify-center shrink-0 text-xs font-mono font-bold uppercase",
                              isActive 
                                ? (chapter.chapter_type === "round" ? "bg-white text-purple-900" : "bg-background text-foreground") 
                                : (chapter.chapter_type === "round" ? "bg-purple-500/20 text-purple-400 group-hover/chapter:text-purple-300 group-hover/chapter:bg-purple-500/40" : "bg-muted/50 text-muted-foreground group-hover/chapter:text-foreground group-hover/chapter:bg-muted")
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
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
