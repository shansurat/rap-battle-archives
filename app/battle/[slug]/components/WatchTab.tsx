"use client";

import { useRef, useEffect } from "react";
import Link from "next/link";
import { 
  Play, Pause, RotateCcw, RotateCw, VolumeX, Volume2, 
  Captions, AudioLines, Maximize, Youtube 
} from "lucide-react";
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
  showFeedback,
  setShowFeedback,
  isImmersionMode,
  setIsImmersionMode,
  isWordSyncEnabled,
  setIsWordSyncEnabled,
  currentProcessedLines,
  activeLineIndex,
  feedRef,
  volumeSliderRef,
  progressSliderRef,
  isDraggingVolume,
  setIsDraggingVolume,
  isDraggingProgress,
  setIsDraggingProgress,
  handleVolumeChange,
  handleProgressChange,
  isSwitching = false,
  setIsSwitching,
}: WatchTabProps) {
  const ms = playerState.currentTime * 1000;

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">

        {/* 1. Media Column (Video + Controls + Immersion Transcription) */}
        <div className={cn(
          "flex flex-col gap-6 transition-all duration-700 ease-in-out",
          !isImmersionMode ? "lg:col-span-8" : "lg:col-span-12"
        )}>

          {/* Container: Video Panel */}
          <div className={cn(
            "relative bg-black rounded-xl overflow-hidden border border-zinc-900 shadow-2xl transition-all duration-700 ease-in-out aspect-video",
            !isImmersionMode ? "w-full" : "lg:max-h-[calc(100vh-580px)] lg:min-h-[400px] lg:w-auto lg:mx-auto"
          )}>
            <div className="absolute -inset-1 bg-gradient-to-r from-red-600 to-zinc-800 rounded-lg blur opacity-10"></div>
            <div className="relative w-full h-full cursor-pointer">
              {/* Native Player Container */}
              <div 
                className={cn(
                  "w-full h-full transition-opacity duration-500", 
                  !useNativeEmbed 
                    ? "opacity-0 pointer-events-none absolute inset-0 z-0" 
                    : "opacity-100 z-10"
                )}
              >
                <div id="native-youtube-player" className="w-full h-full" />
              </div>

              {/* Archive Player Container */}
              <div 
                className={cn(
                  "w-full h-full transition-opacity duration-500", 
                  useNativeEmbed 
                    ? "opacity-0 pointer-events-none absolute inset-0 z-0" 
                    : "opacity-100 z-10"
                )}
                onClick={() => {
                  if (!playerRef.current) return;
                  if (playerRef.current.paused) {
                    playerRef.current.play();
                    setShowFeedback('play');
                  } else {
                    playerRef.current.pause();
                    setShowFeedback('pause');
                  }
                  setTimeout(() => setShowFeedback(null), 250);
                }}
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
                {showFeedback && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
                    <div className="w-20 h-20 bg-zinc-950/80 rounded-full flex items-center justify-center animate-ping-once border border-white/10 backdrop-blur-md">
                      {showFeedback === 'play' ? (
                        <Play className="w-8 h-8 text-white fill-current translate-x-1" />
                      ) : (
                        <Pause className="w-8 h-8 text-white fill-current" />
                      )}
                    </div>
                  </div>
                )}
              </div>

            </div>
          </div>

          {/* Container: Immersion Transcription Line (Only in Immersion Mode) */}
          {isImmersionMode && (
            <div className="bg-zinc-950/50 border border-zinc-900/50 rounded-xl p-8 min-h-[140px] flex items-center justify-center transition-all duration-500 shadow-xl backdrop-blur-sm">
              {activeLineIndex !== -1 ? (
                <div className="text-2xl font-mono font-bold tracking-tight text-center flex flex-wrap justify-center gap-x-[0.3em] animate-in fade-in slide-in-from-bottom-2 duration-300">
                  {currentProcessedLines[activeLineIndex].words.map((word: any, i: number) => {
                    return (
                      <span
                        key={i}
                        className={cn(
                          "transition-all duration-150 ease-out",
                          isWordSyncEnabled
                            ? (ms >= word.start ? "text-white" : "text-zinc-600")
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
                    <div className="w-1 h-1 rounded-full bg-zinc-500 animate-pulse" />
                    <div className="w-1 h-1 rounded-full bg-zinc-500 animate-pulse [animation-delay:0.2s]" />
                    <div className="w-1 h-1 rounded-full bg-zinc-500 animate-pulse [animation-delay:0.4s]" />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Container: Player Controls (Only in Archive Mode) */}
          {!useNativeEmbed && (
            <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-4 shadow-2xl space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
              {/* Progress Bar */}
              <div
                ref={progressSliderRef}
                className="group/progress relative h-1.5 w-full bg-zinc-900 rounded-full cursor-pointer overflow-hidden"
                onMouseDown={(e) => {
                  setIsDraggingProgress(true);
                  handleProgressChange(e);
                }}
              >
                <div
                  className="absolute h-full bg-red-600 transition-all duration-150"
                  style={{ width: `${(playerState.currentTime / (playerState.duration || 1)) * 100}%` }}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-5">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => playerRef.current ? playerRef.current.currentTime -= 5 : null}
                      className="w-8 h-8 rounded-full flex items-center justify-center opacity-40 hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all"
                      title="Rewind 5s"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => playerRef.current?.paused ? playerRef.current.play() : playerRef.current?.pause()}
                      className="w-10 h-10 rounded-full bg-red-600 text-white flex items-center justify-center hover:bg-red-500 transition-all active:scale-95 shadow-lg shadow-red-900/20"
                    >
                      {playerState.paused ? <Play className="w-5 h-5 fill-current translate-x-0.5" /> : <Pause className="w-5 h-5 fill-current" />}
                    </button>

                    <button
                      onClick={() => playerRef.current ? playerRef.current.currentTime += 5 : null}
                      className="w-8 h-8 rounded-full flex items-center justify-center opacity-40 hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all"
                      title="Forward 5s"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-col">
                    <div className="flex items-center gap-4 text-[12px] font-mono font-black tracking-widest text-zinc-500">
                      <span className="text-white">{formatTime(playerState.currentTime)}</span>
                      <span className="text-zinc-800">/</span>
                      <span>{formatTime(playerState.duration)}</span>
                    </div>
                  </div>

                  {/* Volume Control */}
                  <div className="flex items-center gap-0 group/volume">
                    <button
                      onClick={() => playerRef.current ? playerRef.current.muted = !playerRef.current.muted : null}
                      className="w-8 h-8 rounded-full flex items-center justify-center opacity-40 group-hover/volume:opacity-100 group-hover/volume:bg-zinc-800 text-zinc-400 hover:text-white transition-all z-10"
                    >
                      {playerState.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>

                    <div className="w-0 group-hover/volume:w-28 overflow-hidden transition-all duration-300 ease-out flex items-center ml-2">
                      <div
                        ref={volumeSliderRef}
                        className="w-24 h-8 flex items-center cursor-pointer group/vol-slider relative"
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          setIsDraggingVolume(true);
                          handleVolumeChange(e);
                        }}
                      >
                        <div className="absolute w-full h-1 bg-zinc-900 rounded-full" />
                        <div className="absolute h-1 bg-red-600 rounded-full" style={{ width: `${playerState.muted ? 0 : playerState.volume * 100}%` }} />
                        <div className="absolute w-3 h-3 bg-white rounded-full shadow-lg border border-zinc-400 opacity-0 group-hover/vol-slider:opacity-100 transition-opacity z-20" style={{ left: `calc(${playerState.muted ? 0 : playerState.volume * 100}% - 6px)` }} />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsImmersionMode(!isImmersionMode)}
                    className={cn("w-8 h-8 rounded-full flex items-center justify-center transition-all", isImmersionMode ? "bg-red-500/15 text-red-500" : "opacity-40 hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white")}
                    title={isImmersionMode ? "Exit Immersion Mode" : "Enter Immersion Mode"}
                  >
                    <Captions className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setIsWordSyncEnabled(!isWordSyncEnabled)}
                    className={cn("w-8 h-8 rounded-full flex items-center justify-center transition-all", isWordSyncEnabled ? "bg-red-500/15 text-red-500" : "opacity-40 hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white")}
                    title={isWordSyncEnabled ? "Disable Word Sync" : "Enable Word Sync"}
                  >
                    <AudioLines className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => playerRef.current?.enterFullscreen()}
                    className="w-8 h-8 rounded-full flex items-center justify-center opacity-40 hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all"
                    title="Fullscreen"
                  >
                    <Maximize className="w-4 h-4" />
                  </button>
                  <Link
                    href={`https://youtube.com/watch?v=${activeVideo?.youtube_id}`}
                    target="_blank"
                    className="w-8 h-8 rounded-full flex items-center justify-center opacity-40 hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all"
                    title="Watch on YouTube"
                  >
                    <Youtube className="w-4 h-4" />
                  </Link>
                </div>
              </div>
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
                      className={cn(
                        "w-8 h-8 rounded flex items-center justify-center text-[10px] font-black transition-all",
                        activeVideoIndex === idx
                          ? "bg-red-600 text-white shadow-lg shadow-red-900/20"
                          : "bg-zinc-900 text-zinc-600 hover:text-white hover:bg-zinc-800"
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
                    useNativeEmbed ? "text-zinc-500" : "text-zinc-200"
                  )}>
                    {activeVideo.youtube_title}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              {isSwitching && (
                <div className="flex items-center gap-2 px-3 py-1 bg-red-500/10 border border-red-500/20 rounded-full animate-in fade-in zoom-in duration-300">
                  <div className="w-1 h-1 bg-red-500 rounded-full animate-ping" />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-red-500">
                    Switching...
                  </span>
                </div>
              )}
              {playerState.isBuffering && !isSwitching && (
                <div className="flex items-center gap-2 px-3 py-1 bg-zinc-900/50 border border-zinc-800/50 rounded-full animate-in fade-in zoom-in duration-300">
                  <div className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-pulse" />
                  <span className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500">
                    Buffering...
                  </span>
                </div>
              )}
              <div className="flex items-center gap-1.5 p-1 bg-zinc-900/50 border border-zinc-800/50 rounded-full">
                <button
                  onClick={() => toggleNativeEmbed(false)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-[0.15em] transition-all",
                    !useNativeEmbed
                      ? "bg-red-600 text-white shadow-lg shadow-red-900/20"
                      : "text-zinc-500 hover:text-zinc-300"
                  )}
                >
                  Archive
                </button>
                <button
                  onClick={() => toggleNativeEmbed(true)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-[0.15em] transition-all",
                    useNativeEmbed
                      ? "bg-red-600 text-white shadow-lg shadow-red-900/20"
                      : "text-zinc-500 hover:text-zinc-300"
                  )}
                >
                  Native
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Transcription Column (Bento Card) */}
        {!isImmersionMode && (
          <div className="lg:col-span-4 relative min-h-[500px] lg:min-h-0">
            <div className="lg:absolute lg:inset-0 bg-zinc-950 rounded-xl border border-zinc-900 flex flex-col shadow-2xl overflow-hidden">
              <div className="flex-1 overflow-y-auto p-0 scrollbar-hide overflow-x-hidden mask-fade-edges" ref={feedRef}>
                {currentProcessedLines.length > 0 && <div className="h-1/2 flex-shrink-0" />}
                {currentProcessedLines.length > 0 ? (
                  currentProcessedLines.map((line: any, idx: number) => {
                    const isActive = activeLineIndex === idx;
                    return (
                      <div
                        key={idx}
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
                          "group cursor-pointer transition-all duration-200 ease-out py-3 px-6 border-l-4",
                          isActive
                            ? "bg-zinc-900/60 border-l-red-600 opacity-100 translate-x-1"
                            : "bg-transparent border-l-transparent opacity-60 hover:opacity-100 hover:bg-zinc-900/20"
                        )}
                      >
                        <div className="flex items-center justify-between gap-4 mb-2">
                          <span className={cn(
                            "text-[9px] font-mono font-black tracking-widest transition-colors",
                            isActive ? "text-red-600" : "text-zinc-600"
                          )}>
                            {formatTime(line.start / 1000)}
                          </span>
                          {line.isFirstInUtterance && (
                            <span className={cn(
                              "text-[9px] font-black uppercase tracking-[0.2em]",
                              isActive
                                ? (line.speaker === 'A' ? "text-red-400" : "text-blue-400")
                                : "text-zinc-800"
                            )}>
                              Speaker {line.speaker}
                            </span>
                          )}
                        </div>
                        <div className={cn(
                          "text-sm font-mono leading-relaxed transition-colors flex flex-wrap gap-x-[0.3em]",
                          isActive ? "text-zinc-100" : "text-zinc-400"
                        )}>
                          {line.words.map((word: any, i: number) => (
                            <span
                              key={i}
                              className={cn(
                                "transition-all duration-100 ease-out",
                                isWordSyncEnabled
                                  ? (isActive && ms >= word.start ? "text-red-500" : "text-inherit")
                                  : "text-inherit"
                              )}
                            >
                              {word.text}
                            </span>
                          ))}
                        </div>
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
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
