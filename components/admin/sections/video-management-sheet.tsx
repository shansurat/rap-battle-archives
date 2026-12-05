"use client";

import { useState, useRef, useEffect, memo } from "react";
import {
  SquarePlay,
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
} from "@/components/ui/icons";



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
import { createClient } from "@/lib/supabase/client";
import useSWR from "swr";
import { Swords, Shield, Loader2 } from "@/components/ui/icons";
import { useRouter, usePathname, useSearchParams } from "next/navigation";

const getBattleTitle = (battle: any) => {
  if (battle?.name) return battle.name;
  const participants = battle?.battle_participants || [];
  if (participants.length === 0) return battle?.slug || "Unknown Battle";

  const sides = Array.from(new Set(participants.map((p: any) => p.team_side))).sort() as string[];
  const sideStrings = sides.map(side =>
    participants
      .filter((p: any) => p.team_side === side)
      .map((p: any) => p.billed_as || p.emcee?.stage_name || "Unknown Emcee")
      .join(" / ")
  );

  if (sideStrings.length > 1) {
    return sideStrings.join(" vs ");
  } else if (sideStrings.length === 1) {
    return `${sideStrings[0]} Exhibition`;
  }
  return battle?.slug || "Unknown Battle";
};


interface VideoManagementSheetProps {
  video: any;
  onDelete: (id: string) => void;
  onRefresh?: (data?: any, options?: any) => void;
  onClose?: () => void;

  initialTab?: "details" | "battles" | "transcription" | "chapters";
}


export const VideoManagementSheet = memo(({ video, onDelete, onRefresh, onClose, initialTab = "details" }: VideoManagementSheetProps) => {
  const [activeTab, setActiveTab] = useState<"details" | "battles" | "transcription" | "chapters">(initialTab);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const fetchReferringBattles = async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("battle_youtube_parts")
      .select(`
        id,
        part_index,
        part_label,
        battle:battles(
          id,
          name,
          slug,
          slug,
          is_promo,
          is_tryout,
          status,
          battle_participants(
            id,
            team_side,
            billed_as,
            emcee:emcees(stage_name)
          ),
          event:events(
            id,
            event_name,
            organization:organizations!events_organization_id_fkey(
              id,
              name,
              logo_image:logo_id(public_url)
            )
          )
        )
      `)
      .eq("youtube_video_id", video.id);

    if (error) throw error;

    // Sort by part_index ascending
    const sorted = (data || []).sort((a, b) => (a.part_index || 0) - (b.part_index || 0));
    return sorted;
  };

  const { data: refParts, error: refError, isLoading: isLoadingRef } = useSWR(
    video?.id ? `video-referring-battles-${video.id}` : null,
    fetchReferringBattles
  );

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
        className="px-6 py-4 border-b border-neutral-800 items-center shrink-0"
        right={
          <div className="flex items-center gap-2">
            {video?.youtube_id && (
              <button
                onClick={handleRefreshDetails}
                disabled={isRefreshing}
                className="rounded-none h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-300 shrink-0 disabled:opacity-20 disabled:cursor-not-allowed group"
                title="Sync from YouTube"
              >
                <RefreshCw size={16} className={cn(isRefreshing && "animate-spin")} />
              </button>
            )}
            {video?.youtube_id && (
              <Link
                href={`https://youtube.com/watch?v=${video.youtube_id}`}
                target="_blank"
                rel="noreferrer noopener"
                className="rounded-none h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white shrink-0"
                title="Open in YouTube"
              >
                <ExternalLink size={16} />
              </Link>
            )}
            {video && (
              <button
                onClick={() => onDelete(video.id)}
                className="rounded-none h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-300 shrink-0"
                title="Delete Video"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        }
      >
        <div className="flex flex-row items-center gap-4 text-left">
          <div className="relative w-16 aspect-video rounded-none overflow-hidden bg-neutral-900 border border-neutral-800 flex items-center justify-center shrink-0">
            {video?.youtube_id ? (
              <Image
                src={`https://img.youtube.com/vi/${video.youtube_id}/mqdefault.jpg`}
                alt=""
                fill
                className="object-cover"
                unoptimized
              />
            ) : (
              <SquarePlay className="h-5 w-5 text-neutral-700" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-neutral-100 mt-0 truncate text-xl font-bold tracking-tight pr-4">
              {video?.youtube_title || "Edit Video"}
            </SheetTitle>
            <div className="flex items-center gap-2 mt-0.5 min-w-0">
              <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-widest flex items-center gap-2">
                <span>{video?.youtube_id || "NO YOUTUBE ID"}</span>
                <span className="text-neutral-700 font-bold">•</span>
                <span className="truncate">{video?.id}</span>
              </SheetDescription>
            </div>
          </div>
        </div>
      </SheetHeader>

      <div className="flex border-b border-neutral-800 bg-black overflow-hidden relative shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab("details")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all",
            activeTab === "details"
              ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500"
              : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"
          )}
        >
          <FileText size={14} className={activeTab === "details" ? "text-neutral-300" : "text-neutral-600"} />
          Details
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("battles")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all",
            activeTab === "battles"
              ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500"
              : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"
          )}
        >
          <Swords size={14} className={activeTab === "battles" ? "text-neutral-300" : "text-neutral-600"} />
          Battles
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("transcription")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all",
            activeTab === "transcription"
              ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500"
              : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"
          )}
        >
          <BrainCircuit size={14} className={activeTab === "transcription" ? "text-neutral-300" : "text-neutral-600"} />
          Transcriptions
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("chapters")}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all",
            activeTab === "chapters"
              ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500"
              : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"
          )}
        >
          <ListTree size={14} className={activeTab === "chapters" ? "text-neutral-300" : "text-neutral-600"} />
          Chapters
        </button>
      </div>

      <div className={cn(
        "flex min-h-0 flex-1 flex-col bg-black",
        activeTab === "details" || activeTab === "battles" ? "overflow-y-auto" : "overflow-hidden"
      )}>
        <div className="flex flex-col h-full">
          {/* Player Container */}
          <div className={cn(
            "w-full bg-black border-b border-neutral-950 transition-all duration-300 ease-in-out relative z-40  overflow-hidden",
            isPlayerMinimized ? "h-16" : "h-auto"
          )}>
            <div className={cn(
              "transition-all duration-300 ease-in-out relative",
              isPlayerMinimized
                ? "w-full h-full flex items-center justify-between px-8"
                : "w-full aspect-video"
            )}>
              <div className={cn(
                "transition-all duration-300 ease-in-out",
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
                    <div className="h-8 w-8 rounded-none bg-white text-black/10 flex items-center justify-center text-neutral-300 shrink-0">
                      <SquarePlay size={16} />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] font-black text-neutral-100 uppercase tracking-tight truncate max-w-[200px]">
                        {video.youtube_title}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] font-mono text-neutral-600 tabular-nums">
                          {Math.floor(currentTime / 60)}:{(currentTime % 60).toFixed(0).padStart(2, '0')}
                        </span>
                        <span className="text-[9px] font-mono text-neutral-800">/</span>
                        <span className="text-[9px] font-mono text-neutral-600 tabular-nums">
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
                      className="bg-neutral-900 border border-neutral-800 rounded-none px-2 py-1 text-[10px] font-bold text-neutral-400 focus:outline-none hover:text-white transition-colors cursor-pointer"
                    >
                      <option value="0.5">0.5x</option>
                      <option value="0.75">0.75x</option>
                      <option value="1">1.0x</option>
                      <option value="1.25">1.25x</option>
                      <option value="1.5">1.5x</option>
                      <option value="2">2.0x</option>
                    </select>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 bg-neutral-900 border border-neutral-800 rounded-none p-1 mr-4">
                        <button
                          onClick={handleTogglePlay}
                          className="p-1.5 hover:bg-neutral-800 text-neutral-400 hover:text-white rounded-none transition-colors"
                          title={isPaused ? "Play" : "Pause"}
                        >
                          {isPaused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}
                        </button>
                        <button
                          onClick={() => handleSeek(-10)}
                          className="p-1.5 hover:bg-neutral-800 text-neutral-400 hover:text-white rounded-none transition-colors"
                          title="Back 10s"
                        >
                          <SkipBack size={14} />
                        </button>
                        <button
                          onClick={() => handleSeek(10)}
                          className="p-1.5 hover:bg-neutral-800 text-neutral-400 hover:text-white rounded-none transition-colors"
                          title="Forward 10s"
                        >
                          <SkipForward size={14} />
                        </button>
                        <div className="w-[1px] h-4 bg-neutral-800 mx-0.5" />
                        <button
                          onClick={handleToggleMute}
                          className="p-1.5 hover:bg-neutral-800 text-neutral-400 hover:text-white rounded-none transition-colors"
                          title={isMuted ? "Unmute" : "Mute"}
                        >
                          {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                        </button>
                      </div>
                      <button
                        onClick={() => setIsPlayerMinimized(false)}
                        className="flex items-center gap-2 px-4 py-2 rounded-none bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-[10px] font-bold text-white transition-all"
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
                    className="p-2 rounded-none bg-black/60 hover:bg-black/90 text-white/50 hover:text-white backdrop-blur-md border border-white/10 transition-all group"
                    title="Minimize (Keep Playing)"
                  >
                    <ChevronDown size={18} className="transition-transform" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 min-h-0">
            {activeTab === "details" ? (
              <div className="p-8 space-y-10 pb-24">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-12 gap-y-10">
                  {/* Duration */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Duration</span>
                    <div className="text-neutral-100 font-bold">
                      {formatDuration(localVideo.duration_seconds)}
                    </div>
                  </div>

                  {/* Published Date */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Published Date</span>
                    <div className="text-neutral-100 font-bold">
                      {formatHumanReadableDate(localVideo.published_at)}
                    </div>
                  </div>

                  {/* Views */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Views</span>
                    <div className="text-neutral-100 font-bold font-mono">
                      {(localVideo.view_count || 0).toLocaleString()}
                    </div>
                  </div>

                  {/* Last Synced */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Last Synced</span>
                    <div className="text-neutral-100 font-bold">
                      {formatFullDateTime(localVideo.updated_at)}
                    </div>
                  </div>



                  {/* YouTube Description */}
                  <div className="md:col-span-2 lg:col-span-3 space-y-2 pt-4">
                    <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">YouTube Description</span>
                    <div className="relative">
                      <div
                        className={cn(
                          "text-sm text-neutral-400 leading-relaxed transition-all duration-300 whitespace-pre-wrap",
                          !isDescriptionExpanded && "line-clamp-3"
                        )}
                      >
                        {localVideo.youtube_description || "No description available."}
                      </div>
                      {localVideo.youtube_description && (localVideo.youtube_description.split('\n').length > 3 || localVideo.youtube_description.length > 150) && (
                        <button
                          onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                          className="mt-2 text-[10px] font-bold uppercase tracking-widest text-neutral-300 hover:text-neutral-400 transition-colors"
                        >
                          {isDescriptionExpanded ? "Show Less" : "Read More"}
                        </button>
                      )}
                    </div>
                  </div>

                </div>
              </div>
            ) : activeTab === "battles" ? (
              <div className="p-8 space-y-6 pb-24 overflow-y-auto h-full">
                <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
                  <div className="text-xs text-neutral-400 font-medium">
                    {refParts && refParts.filter((p: any) => p.battle).length > 0
                      ? `${refParts.filter((p: any) => p.battle).length} Linked Battle${refParts.filter((p: any) => p.battle).length === 1 ? "" : "s"}`
                      : "Battle Association"}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      const params = new URLSearchParams(searchParams.toString());
                      params.set("add-battle", "true");
                      params.set("from_video", video.id);
                      router.push(`${pathname}?${params.toString()}`, { scroll: false });
                    }}
                    className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-neutral-300 hover:text-white px-2.5 py-1.5 bg-neutral-900 border border-neutral-800 hover:border-neutral-700 hover:bg-neutral-800 transition-colors"
                  >
                    <Swords size={12} />
                    New Battle from Video
                  </button>
                </div>

                <div className="space-y-4">
                  {isLoadingRef ? (
                    <div className="text-sm text-neutral-500 animate-pulse">Loading linked battles...</div>
                  ) : refError ? (
                    <div className="text-xs text-neutral-400 font-mono bg-neutral-900 border border-neutral-800 rounded-none p-3">
                      Failed to load referring battles: {refError.message}
                    </div>
                  ) : !refParts || refParts.filter((p: any) => p.battle).length === 0 ? (
                    <div className="rounded-none border border-dashed border-neutral-800 bg-neutral-900/10 p-8 text-center flex flex-col items-center">
                      <div className="h-12 w-12 rounded-none bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-400 mb-4">
                        <Swords size={22} className="text-neutral-300" />
                      </div>
                      <p className="text-sm text-neutral-200 font-bold">No Linked Battle Records</p>
                      <p className="text-xs text-neutral-500 mt-1.5 max-w-md mx-auto leading-relaxed">
                        This video is currently not linked to any battle. You can create a new battle directly from this video with pre-filled matchup and participant details.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onClose?.();
                          const params = new URLSearchParams(searchParams.toString());
                          params.set("add-battle", "true");
                          params.set("from_video", video.id);
                          router.push(`${pathname}?${params.toString()}`, { scroll: false });
                        }}
                        className="inline-flex items-center gap-2 rounded-none bg-white text-black hover:bg-neutral-200 px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors mt-5"
                      >
                        <Swords size={14} />
                        Create Battle from this Video
                      </button>
                    </div>
                  ) : (
                    <div className="grid gap-3 pt-1">
                      {refParts
                        .filter((p: any) => p.battle)
                        .map((part: any) => {
                          const battle = part.battle;
                          const battleTitle = getBattleTitle(battle);
                          const org = battle.event?.organization;
                          const orgLogo = Array.isArray(org?.logo_image) ? org.logo_image[0] : org?.logo_image;

                          let classBadgeStyles = "bg-emerald-500/10 text-emerald-300 border-emerald-500/20";
                          let classBadgeLabel = "Judged";

                          if (battle.is_promo) {
                            classBadgeStyles = "bg-violet-500/10 text-violet-300 border border-violet-500/20";
                            classBadgeLabel = "Promo";
                          } else if (battle.is_tryout) {
                            classBadgeStyles = "bg-amber-500/10 text-amber-400 border border-amber-500/20";
                            classBadgeLabel = "Tryout";
                          }

                          const status = battle.status || "draft";
                          let statusStyles = "bg-neutral-800 text-neutral-400 border-neutral-700";
                          if (status === "published") {
                            statusStyles = "bg-green-500/10 text-green-400 border border-green-500/20";
                          } else if (status === "unlisted") {
                            statusStyles = "bg-amber-500/10 text-amber-400 border border-amber-500/20";
                          }

                          const adminParams = new URLSearchParams(searchParams.toString());
                          adminParams.set("edit-battle", battle.id);
                          const adminEditHref = `${pathname}?${adminParams.toString()}`;

                          return (
                            <div
                              key={part.id}
                              className="group flex items-center justify-between gap-4 rounded-none border border-neutral-800 bg-neutral-900/10 p-4 transition-all duration-300 hover:bg-neutral-900/40 hover:border-neutral-700"
                            >
                              <div className="flex items-center gap-4 min-w-0">
                                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-none border border-neutral-800 bg-black flex items-center justify-center">
                                  {orgLogo?.public_url ? (
                                    <Image
                                      src={orgLogo.public_url}
                                      alt={org.name || "League"}
                                      fill
                                      className="object-cover"
                                    />
                                  ) : (
                                    <div className="text-xs font-bold text-neutral-500 uppercase">
                                      {(org?.name || "L").charAt(0)}
                                    </div>
                                  )}
                                </div>

                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Link
                                      href={adminEditHref}
                                      className="text-sm font-bold text-neutral-100 hover:text-neutral-300 transition-colors truncate"
                                    >
                                      {battleTitle}
                                    </Link>
                                    <span className={cn("px-1.5 py-0.5 rounded-none text-[8px] font-bold uppercase tracking-wider border", classBadgeStyles)}>
                                      {classBadgeLabel}
                                    </span>
                                    <span className={cn("px-1.5 py-0.5 rounded-none text-[8px] font-bold uppercase tracking-wider border", statusStyles)}>
                                      {status}
                                    </span>
                                  </div>
                                  <div className="mt-1 flex items-center gap-3 text-[10px] text-neutral-500">
                                    {battle.event && (
                                      <div className="flex items-center gap-1">
                                        <Shield size={10} className="text-neutral-600" />
                                        <span>{battle.event.event_name}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <Link
                                  href={adminEditHref}
                                  className="p-2 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 rounded-none transition-colors border border-transparent hover:border-neutral-700"
                                  title="Manage battle"
                                >
                                  <Swords size={14} />
                                </Link>

                                {battle.slug && (
                                  <Link
                                    href={`/battle/${battle.slug}`}
                                    target="_blank"
                                    rel="noreferrer noopener"
                                    className="p-2 text-neutral-400 hover:text-neutral-200 rounded-none hover:bg-neutral-800 transition-colors border border-transparent hover:border-neutral-700"
                                    title="Open public page"
                                  >
                                    <ExternalLink size={14} />
                                  </Link>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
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
