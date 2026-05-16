"use client";

import { useState, useRef, useEffect, memo } from "react";
import {
  Youtube,
  FileText,
  Trash2,
  ExternalLink,
  ChevronDown,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Clock,
  Calendar,
  Info,
  RefreshCw,
  History,
  AlignLeft,
  Hash,
  BrainCircuit,
  ListTree
} from "lucide-react";



import { refreshYoutubeVideoDetailsAction } from "@/app/admin/youtube-videos/actions";
import { toast } from "sonner";

import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { NativeYoutubePlayer, type NativeYoutubePlayerHandle } from "@/components/global/native-youtube-player";
import YoutubeVideoTranscriptionTab from "@/components/admin/sections/youtube-video-transcription-tab";
import YoutubeVideoChaptersTab from "./youtube-video-chapters-tab";

interface VideoManagementSheetProps {
  video: any;
  onDelete: (id: string) => void;
  onRefresh?: (data?: any, options?: any) => void;

  initialTab?: "details" | "transcription" | "chapters";
}


export const VideoManagementSheet = memo(({ video, onDelete, onRefresh, initialTab = "details" }: VideoManagementSheetProps) => {
  const [activeTab, setActiveTab] = useState<"details" | "transcription" | "chapters">(initialTab);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [localVideo, setLocalVideo] = useState(video);

  useEffect(() => {
    setLocalVideo(video);
  }, [video]);





  const [isPlayerMinimized, setIsPlayerMinimized] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [duration, setDuration] = useState(0);
  const [isPaused, setIsPaused] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const playerRef = useRef<NativeYoutubePlayerHandle>(null);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input/textarea
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (!playerRef.current) return;

      switch (e.code) {
        case "Space":
        case "KeyK":
          e.preventDefault();
          if (playerRef.current.paused) {
            playerRef.current.play();
          } else {
            playerRef.current.pause();
          }
          break;
        case "KeyL":
          e.preventDefault();
          playerRef.current.currentTime += 5;
          break;
        case "KeyJ":
          e.preventDefault();
          playerRef.current.currentTime -= 5;
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Duration, Paused and Muted state are now handled via local state
  // and updated via callbacks from NativeYoutubePlayer

  const handleSeek = (seconds: number) => {
    if (playerRef.current) {
      playerRef.current.currentTime += seconds;
    }
  };

  const handleTogglePlay = () => {
    if (!playerRef.current) return;
    if (isPaused) {
      playerRef.current.play();
    } else {
      playerRef.current.pause();
    }
  };

  const handleToggleMute = () => {
    if (!playerRef.current) return;
    const nextMuted = !isMuted;
    playerRef.current.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return "0:00";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const handleRefreshDetails = async () => {
    if (!video?.id || !video?.youtube_id) return;
    setIsRefreshing(true);
    try {
      const response = await fetch("/api/videos/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ videoId: video.id }),
      });

      const result = await response.json();
      
      if (response.ok && result.video) {
        setLocalVideo((prev: any) => ({ ...prev, ...result.video }));
        toast.success("Video details updated");
        onRefresh?.();
      } else {
        toast.error(result.error || "Failed to update video details");
      }
    } catch (err) {
      console.error(err);
      toast.error("An unexpected error occurred");
    } finally {
      setIsRefreshing(false);
    }
  };



  const formatHumanReadableDate = (dateString: string | null | undefined) => {
    if (!dateString) return "—";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatFullDateTime = (dateString: string | null | undefined) => {
    if (!dateString) return "Never synced";
    const date = new Date(dateString);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };


  return (
    <div className="flex h-full flex-col overflow-hidden">
      <SheetHeader
        className="px-6 py-4 border-b border-zinc-800 items-center shrink-0"
        right={
          <div className="flex items-center gap-2">
            {video?.youtube_id && (
              <Link
                href={`https://youtube.com/watch?v=${video.youtube_id}`}
                target="_blank"
                rel="noreferrer noopener"
                className="rounded-full h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white shrink-0"
                title="Open in YouTube"
              >
                <ExternalLink size={16} />
              </Link>
            )}
            {video && (
              <button
                onClick={() => onDelete(video.id)}
                className="rounded-full h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-red-500 shrink-0"
                title="Delete Video"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        }
      >
        <div className="flex flex-row items-center gap-4 text-left">
          <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0 shadow-inner">
            {video?.youtube_id ? (
              <Image
                src={`https://img.youtube.com/vi/${video.youtube_id}/mqdefault.jpg`}
                alt=""
                fill
                className="object-cover"
                unoptimized
              />
            ) : (
              <div
                className="flex h-full w-full items-center justify-center text-lg font-bold uppercase text-white"
                style={{
                  backgroundColor: video?.youtube_title
                    ? `hsl(${Math.abs(video.youtube_title.split("").reduce((a: number, b: string) => a + b.charCodeAt(0), 0)) % 360}, 65%, 45%)`
                    : "#27272a",
                }}
              >
                {(video?.youtube_title || "V").charAt(0)}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-zinc-100 mt-0 truncate text-xl font-bold tracking-tight pr-4">
              {video?.youtube_title || "Edit Video"}
            </SheetTitle>
            <div className="flex items-center gap-2 mt-0.5 min-w-0">
              <SheetDescription className="text-zinc-400 truncate text-[10px] font-mono tracking-widest flex items-center gap-2">
                <span>{video?.youtube_id || "NO YOUTUBE ID"}</span>
                <span className="text-zinc-700 font-bold">•</span>
                <span className="truncate">{video?.id}</span>
              </SheetDescription>
            </div>
          </div>
        </div>
      </SheetHeader>

      <div className="flex border-b border-zinc-800 bg-zinc-950 overflow-hidden relative shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab("details")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 active:outline-none active:ring-0 transition-all",
            activeTab === "details"
              ? "bg-zinc-900/50 text-red-500 border-b-2 border-b-red-500"
              : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900"
          )}
        >
          <FileText size={14} className={activeTab === "details" ? "text-red-500" : "text-zinc-600"} />
          Details
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("transcription")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-zinc-800 !outline-none !ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 active:outline-none active:ring-0 transition-all",
            activeTab === "transcription"
              ? "bg-zinc-900/50 text-red-500 border-b-2 border-b-red-500"
              : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900"
          )}
        >
          <BrainCircuit size={14} className={activeTab === "transcription" ? "text-red-500" : "text-zinc-600"} />
          Transcriptions
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("chapters")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-zinc-800 !outline-none !ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 active:outline-none active:ring-0 transition-all",
            activeTab === "chapters"
              ? "bg-zinc-900/50 text-red-500 border-b-2 border-b-red-500"
              : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900"
          )}
        >
          <ListTree size={14} className={activeTab === "chapters" ? "text-red-500" : "text-zinc-600"} />
          Chapters
        </button>
      </div>

      <div className={cn(
        "flex min-h-0 flex-1 flex-col bg-zinc-950",
        activeTab === "details" ? "overflow-y-auto" : "overflow-hidden"
      )}>
        <div className="flex flex-col h-full">
          {/* Player Container */}
          <div className={cn(
            "w-full bg-black border-b border-zinc-900 transition-all duration-500 ease-in-out relative z-40 shadow-2xl overflow-hidden",
            isPlayerMinimized ? "h-16" : "h-auto"
          )}>
            <div className={cn(
              "transition-all duration-500 ease-in-out relative",
              isPlayerMinimized
                ? "w-full h-full flex items-center justify-between px-8"
                : "w-full aspect-video"
            )}>
              <div className={cn(
                "transition-all duration-500 ease-in-out",
                isPlayerMinimized
                  ? "opacity-0 pointer-events-none absolute h-0 w-0"
                  : "w-full h-full opacity-100"
              )}>
                <NativeYoutubePlayer
                  ref={playerRef}
                  youtubeId={video.youtube_id}
                  onTimeUpdate={(t) => setCurrentTime(t)}
                  onReady={(d) => setDuration(d)}
                  onStateChange={(s) => setIsPaused(s !== 1)}
                  className="w-full h-full aspect-video bg-black"
                />
              </div>

              {isPlayerMinimized && (
                <div className="flex-1 flex items-center justify-between">
                  <div className="flex items-center gap-4 min-w-0 mr-8">
                    <div className="h-8 w-8 rounded-lg bg-red-500/10 flex items-center justify-center text-red-500 shrink-0">
                      <Youtube size={16} />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] font-black text-zinc-100 uppercase tracking-tight truncate max-w-[200px]">
                        {video.youtube_title}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] font-mono text-zinc-600 tabular-nums">
                          {Math.floor(currentTime / 60)}:{(currentTime % 60).toFixed(0).padStart(2, '0')}
                        </span>
                        <span className="text-[9px] font-mono text-zinc-800">/</span>
                        <span className="text-[9px] font-mono text-zinc-600 tabular-nums">
                          {Math.floor(duration / 60)}:{(duration % 60).toFixed(0).padStart(2, '0')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 max-w-xl px-8">
                    <Slider
                      value={[currentTime]}
                      max={duration || 100}
                      step={0.1}
                      onValueChange={(val) => {
                        if (playerRef.current) {
                          playerRef.current.currentTime = val[0];
                        }
                      }}
                      className="py-4"
                    />
                  </div>

                  <div className="flex items-center gap-4">
                    <select
                      value={playbackRate}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setPlaybackRate(val);
                        if (playerRef.current) {
                          playerRef.current.playbackRate = val;
                        }
                      }}
                      className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-[10px] font-bold text-zinc-400 focus:outline-none hover:text-white transition-colors cursor-pointer"
                    >
                      <option value="0.5">0.5x</option>
                      <option value="0.75">0.75x</option>
                      <option value="1">1.0x</option>
                      <option value="1.25">1.25x</option>
                      <option value="1.5">1.5x</option>
                      <option value="2">2.0x</option>
                    </select>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg p-1 mr-4 shadow-inner">
                        <button
                          onClick={handleTogglePlay}
                          className="p-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-md transition-colors"
                          title={isPaused ? "Play" : "Pause"}
                        >
                          {isPaused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}
                        </button>
                        <button
                          onClick={() => handleSeek(-10)}
                          className="p-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-md transition-colors"
                          title="Back 10s"
                        >
                          <SkipBack size={14} />
                        </button>
                        <button
                          onClick={() => handleSeek(10)}
                          className="p-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-md transition-colors"
                          title="Forward 10s"
                        >
                          <SkipForward size={14} />
                        </button>
                        <div className="w-[1px] h-4 bg-zinc-800 mx-0.5" />
                        <button
                          onClick={handleToggleMute}
                          className="p-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-md transition-colors"
                          title={isMuted ? "Unmute" : "Mute"}
                        >
                          {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                        </button>
                      </div>
                      <button
                        onClick={() => setIsPlayerMinimized(false)}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-[10px] font-bold text-white transition-all shadow-lg active:scale-95"
                      >
                        <ChevronDown size={14} className="rotate-180" />
                        Restore View
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {!isPlayerMinimized && (
                <div className="absolute top-4 right-4 z-10">
                  <button
                    onClick={() => setIsPlayerMinimized(true)}
                    className="p-2 rounded-xl bg-black/60 hover:bg-black/90 text-white/50 hover:text-white backdrop-blur-md border border-white/10 transition-all group shadow-xl"
                    title="Minimize (Keep Playing)"
                  >
                    <ChevronDown size={18} className="group-hover:-translate-y-0.5 transition-transform" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 min-h-0">
            {activeTab === "details" ? (
              <div className="p-8 space-y-10 pb-24">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-12 gap-y-10">

                  {/* Video Title */}
                  <div className="md:col-span-2 lg:col-span-3 flex items-start justify-between gap-6">
                    <div className="space-y-2">
                      <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block">Video Title</span>
                      <p className="text-xl font-black text-white leading-tight">
                        {localVideo.youtube_title || "—"}
                      </p>
                    </div>
                    <button
                      onClick={handleRefreshDetails}
                      disabled={isRefreshing}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-900/50 border border-zinc-800 hover:bg-zinc-800 hover:border-zinc-700 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-red-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed group shadow-sm mt-1 shrink-0"
                    >
                      <RefreshCw size={12} className={cn("text-zinc-500 group-hover:text-red-500 transition-colors", isRefreshing && "animate-spin")} />
                      <span>{isRefreshing ? "Syncing..." : "Sync from YouTube"}</span>
                    </button>
                  </div>

                  {/* YouTube ID */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block">YouTube Video ID</span>
                    <div className="font-mono text-zinc-100 font-bold">
                      {localVideo.youtube_id}
                    </div>
                  </div>


                  {/* Duration */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block">Duration</span>
                    <div className="text-zinc-100 font-bold">
                      {formatDuration(localVideo.duration_seconds)}
                    </div>
                  </div>

                  {/* Published Date */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block">Published Date</span>
                    <div className="text-zinc-100 font-bold">
                      {formatHumanReadableDate(localVideo.published_at)}
                    </div>
                  </div>

                  {/* Views */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block">Views</span>
                    <div className="text-zinc-100 font-bold font-mono">
                      {(localVideo.view_count || 0).toLocaleString()}
                    </div>
                  </div>

                  {/* Last Synced */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block">Last Synced</span>
                    <div className="text-zinc-100 font-bold">
                      {formatFullDateTime(localVideo.view_count_updated_at)}
                    </div>
                  </div>



                  {/* YouTube Description */}
                  <div className="md:col-span-2 lg:col-span-3 space-y-2 pt-4">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block">YouTube Description</span>
                    <div className="relative">
                      <div 
                        className={cn(
                          "text-sm text-zinc-400 leading-relaxed transition-all duration-300 whitespace-pre-wrap",
                          !isDescriptionExpanded && "line-clamp-3"
                        )}
                      >
                        {localVideo.youtube_description || "No description available."}
                      </div>
                      {localVideo.youtube_description && (localVideo.youtube_description.split('\n').length > 3 || localVideo.youtube_description.length > 150) && (
                        <button
                          onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                          className="mt-2 text-[10px] font-bold uppercase tracking-widest text-red-500 hover:text-red-400 transition-colors"
                        >
                          {isDescriptionExpanded ? "Show Less" : "Read More"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) :



              activeTab === "transcription" ? (
                <YoutubeVideoTranscriptionTab
                  videoId={video.id}
                  youtubeId={video.youtube_id}
                  currentTime={currentTime}
                  onSeek={(time) => {
                    if (playerRef.current) {
                      playerRef.current.currentTime = time;
                    }
                  }}
                />
              ) : (
                <YoutubeVideoChaptersTab
                  videoId={video.id}
                  youtubeId={video.youtube_id}
                  currentTime={currentTime}
                  onSeek={(time: number) => {
                    if (playerRef.current) {
                      playerRef.current.currentTime = time;
                    }
                  }}
                />
              )}
          </div>
        </div>
      </div>
    </div>
  );
});

VideoManagementSheet.displayName = "VideoManagementSheet";
