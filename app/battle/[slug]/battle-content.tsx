"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Calendar, Trophy, Eye, Shield, User, MapPin,
  Captions, Share2, Youtube, Info, ListChecks, ArrowRight,
  Play, Pause, Volume2, VolumeX, Maximize, RotateCcw, RotateCw,
  AudioLines, ExternalLink
} from "lucide-react";
import { type MediaPlayerInstance } from "@vidstack/react";
import { cn } from "@/lib/utils";
import { ArchivePlayer } from "@/components/global/archive-player";
import Image from "next/image";
import useSWR from "swr";
import { createClient } from "@/lib/supabase/client";
import { processTranscriptionWords } from "@/lib/transcription-utils";

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatViews(count: number) {
  if (count >= 1000000) {
    return (count / 1000000).toFixed(1) + 'M Plays';
  }
  if (count >= 1000) {
    return (count / 1000).toFixed(1) + 'K Plays';
  }
  return count.toLocaleString() + ' Plays';
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function BattleContent({
  battle: initialBattle,
  teamList: initialTeamList,
  judgments: initialJudgments,
  transcriptions,
  rawTranscription,
  processedLines,
  scoreDisplay: initialScoreDisplay,
  videoParts: initialVideoParts,
  primaryVideo,
  heroThumbnail,
  orgStats = { battles: 0, events: 0, tournaments: 0 }
}: any) {
  const supabase = createClient();
  const { data: battle } = useSWR(`battle-${initialBattle.slug}`, async () => {
    const { data } = await supabase
      .from("battles")
      .select(`
        *,
        event:event_id(id, event_name, slug, city, country, date, organization:organization_id(id, name, slug, logo_id, logo:logo_id(*), description, year_established, founder)),
        tournament:tournament_id(id, name, slug, year, logo_id, logo:logo_id(*), series:series_id(id, name, slug)),
        division:division_id(id, name, slug),
        host:host_id(id, stage_name, slug),
        battle_participants(
          id,
          team_side,
          billed_as,
          is_winner,
          emcee:emcee_id(id, stage_name, slug, avatar_id, avatar:avatar_id(*)),
          battle_participant_crews(
            crew:crew_id(id, name, slug)
          )
        ),
        battle_youtube_parts(
          part_index,
          part_label,
          youtube_video:youtube_video_id(
            id, 
            youtube_id, 
            youtube_title,
            view_count, 
            duration_seconds,
            youtube_video_transcriptions(full_text, utterances, words)
          )
        ),
        battle_judgments(
          voted_for_team,
          judge:judge_id(
            emcee:emcee_id(stage_name),
            guest_name
          )
        ),
        transcriptions(
          emcee_id,
          round_name,
          lyrics,
          timestamp_start,
          timestamp_end,
          is_rebuttal
        )
      `)
      .eq("slug", initialBattle.slug)
      .single();
    return data || initialBattle;
  }, { fallbackData: initialBattle, refreshInterval: 300000 }); // Refresh every 5 mins

  const playerRef = useRef<MediaPlayerInstance>(null);
  const ytPlayerRef = useRef<any>(null);
  const [playerState, setPlayerState] = useState({
    paused: true,
    currentTime: 0,
    duration: 0,
    muted: false,
    volume: 1
  });
  const [showFeedback, setShowFeedback] = useState<'play' | 'pause' | null>(null);
  const [isImmersionMode, setIsImmersionMode] = useState(false);
  const [isWordSyncEnabled, setIsWordSyncEnabled] = useState(false);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [useNativeEmbed, setUseNativeEmbed] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("battle_use_native_embed");
    if (saved === "true") setUseNativeEmbed(true);
  }, []);

  const toggleNativeEmbed = (val: boolean) => {
    // Explicitly pause both players before switching to avoid dual-audio
    if (playerRef.current) {
      try { playerRef.current.pause(); } catch(e) {}
    }
    if (ytPlayerRef.current && ytPlayerRef.current.pauseVideo) {
      try { ytPlayerRef.current.pauseVideo(); } catch(e) {}
    }
    
    setUseNativeEmbed(val);
    localStorage.setItem("battle_use_native_embed", String(val));
  };


  const videoParts = useMemo(() => {
    return (battle?.battle_youtube_parts || [])
      .sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0));
  }, [battle]);

  const activeVideoPart = videoParts[activeVideoIndex] || videoParts[0];
  const activeVideoRaw = activeVideoPart?.youtube_video;
  const activeVideo = Array.isArray(activeVideoRaw) ? activeVideoRaw[0] : activeVideoRaw;

  const currentProcessedLines = useMemo(() => {
    // 1. Initialize with server-provided lines for the primary video
    let lines = (activeVideoIndex === 0 && Array.isArray(processedLines)) ? processedLines : [];

    // 2. Try to supplement or override with dynamic data from SWR if it's valid
    const rawYT = activeVideo?.youtube_video_transcriptions;
    const raw = Array.isArray(rawYT) ? rawYT[0] : rawYT;
    
    if (raw?.words && Array.isArray(raw.words) && raw.words.length > 0) {
      try {
        const dynamicLines = processTranscriptionWords(raw.words);
        if (dynamicLines.length > 0) {
          lines = dynamicLines;
        }
      } catch (e) {
        console.error("Error processing dynamic transcription:", e);
      }
    }
    
    return lines;
  }, [activeVideo, activeVideoIndex, processedLines]);

  // YouTube Iframe API Bridge for Native Player Sync
  useEffect(() => {
    if (!useNativeEmbed) {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch (e) {}
        ytPlayerRef.current = null;
      }
      return;
    }

    let interval: NodeJS.Timeout;

    const initPlayer = () => {
      // @ts-ignore
      if (window.YT && window.YT.Player) {
        if (ytPlayerRef.current) return;
        
        // @ts-ignore
        ytPlayerRef.current = new window.YT.Player('native-youtube-player', {
          events: {
            onReady: (event: any) => {
              const duration = event.target.getDuration();
              setPlayerState(prev => ({ ...prev, duration }));
              
              interval = setInterval(() => {
                if (ytPlayerRef.current && ytPlayerRef.current.getCurrentTime) {
                  try {
                    const time = ytPlayerRef.current.getCurrentTime();
                    handleTimeUpdate(time);
                  } catch (e) {}
                }
              }, 250);
            },
            onStateChange: (event: any) => {
              // 1 = playing, 2 = paused
              setPlayerState(prev => ({ 
                ...prev, 
                paused: event.data !== 1,
                duration: event.target.getDuration() 
              }));
            }
          }
        });
      } else {
        if (!document.getElementById('youtube-api')) {
          const tag = document.createElement('script');
          tag.id = 'youtube-api';
          tag.src = "https://www.youtube.com/iframe_api";
          const firstScriptTag = document.getElementsByTagName('script')[0];
          firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
        }
        setTimeout(initPlayer, 200);
      }
    };

    const timer = setTimeout(initPlayer, 500);

    return () => {
      clearTimeout(timer);
      if (interval) clearInterval(interval);
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch(e) {}
        ytPlayerRef.current = null;
      }
    };
  }, [useNativeEmbed, activeVideo?.youtube_id]);

  const teamList = useMemo(() => {
    const participants = battle?.battle_participants || [];
    const teams = participants.reduce((acc: any, p: any) => {
      const side = p.team_side || "1";
      if (!acc[side]) acc[side] = [];
      acc[side].push(p);
      return acc;
    }, {});
    return Object.keys(teams).sort().map(side => teams[side]);
  }, [battle]);

  const judgments = useMemo(() => battle?.battle_judgments || [], [battle]);

  const scoreDisplay = useMemo(() => {
    const score: Record<string, number> = {};
    judgments.forEach((j: any) => {
      const side = j.voted_for_team;
      if (side) score[side] = (score[side] || 0) + 1;
    });
    
    if (teamList.length === 2) {
      const sides = teamList.map(t => t[0]?.team_side || "1").sort();
      return `${score[sides[0]] || 0} - ${score[sides[1]] || 0}`;
    }
    return null;
  }, [judgments, teamList]);

  const handleTimeUpdate = (time: number) => {
    setPlayerState(prev => ({ 
      ...prev, 
      currentTime: time,
      ...(playerRef.current ? {
        duration: playerRef.current.duration,
        paused: playerRef.current.paused,
        muted: playerRef.current.muted,
        volume: playerRef.current.volume
      } : {})
    }));
  };

  const [activeTab, setActiveTab] = useState("intel");

  useEffect(() => {
    const saved = localStorage.getItem("battle_active_tab");
    if (saved) setActiveTab(saved);
  }, []);

  const changeTab = (tab: string) => {
    setActiveTab(tab);
    localStorage.setItem("battle_active_tab", tab);
  };
  const [isSticky, setIsSticky] = useState(false);
  const [isDraggingVolume, setIsDraggingVolume] = useState(false);
  const [isDraggingProgress, setIsDraggingProgress] = useState(false);
  const volumeSliderRef = useRef<HTMLDivElement>(null);
  const progressSliderRef = useRef<HTMLDivElement>(null);

  const handleVolumeChange = (e: React.MouseEvent | MouseEvent) => {
    if (!playerRef.current || !volumeSliderRef.current) return;
    const rect = volumeSliderRef.current.getBoundingClientRect();
    const x = (e as MouseEvent).clientX - rect.left;
    const vol = Math.max(0, Math.min(1, x / rect.width));
    playerRef.current.volume = vol;
    playerRef.current.muted = false;
  };

  const handleProgressChange = (e: React.MouseEvent | MouseEvent) => {
    if (!playerRef.current || !progressSliderRef.current) return;
    const rect = progressSliderRef.current.getBoundingClientRect();
    const x = (e as MouseEvent).clientX - rect.left;
    const percentage = x / rect.width;
    playerRef.current.currentTime = percentage * playerState.duration;
  };

  useEffect(() => {
    if (!isDraggingVolume) return;
    const onMouseMove = (e: MouseEvent) => handleVolumeChange(e);
    const onMouseUp = () => setIsDraggingVolume(false);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [isDraggingVolume]);

  useEffect(() => {
    if (!isDraggingProgress) return;
    const onMouseMove = (e: MouseEvent) => handleProgressChange(e);
    const onMouseUp = () => setIsDraggingProgress(false);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [isDraggingProgress]);

  const volumeSliderCallback = useCallback((node: HTMLDivElement | null) => {
    if (node) {
      // @ts-ignore
      volumeSliderRef.current = node;
      const handleWheel = (e: WheelEvent) => {
        if (!playerRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        const delta = e.deltaY > 0 ? -0.05 : 0.05;
        const newVol = Math.max(0, Math.min(1, playerRef.current.volume + delta));
        playerRef.current.volume = newVol;
        playerRef.current.muted = false;
      };
      node.addEventListener("wheel", handleWheel, { passive: false });
    }
  }, []);

  // Using processedLines from props

  const activeLineIndex = useMemo(() => {
    if (currentProcessedLines.length === 0) return -1;
    const ms = playerState.currentTime * 1000;
    return currentProcessedLines.findIndex((line: any) =>
      ms >= line.start && ms <= line.end
    );
  }, [currentProcessedLines, playerState.currentTime]);

  const feedRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (activeLineIndex !== -1 && feedRef.current) {
      const activeEl = feedRef.current.children[activeLineIndex + 1] as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [activeLineIndex]);

  useEffect(() => {
    if (activeTab === "watch" && playerRef.current) {
      playerRef.current.play().catch(() => { });
    }
  }, [activeTab, activeVideoIndex]);

  useEffect(() => {
    if (activeTab !== "watch") return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!playerRef.current) return;

      switch (e.key) {
        case "ArrowRight":
          e.preventDefault();
          playerRef.current.currentTime += 5;
          break;
        case "ArrowLeft":
          e.preventDefault();
          playerRef.current.currentTime -= 5;
          break;
        case " ":
          e.preventDefault();
          if (playerRef.current.paused) playerRef.current.play();
          else playerRef.current.pause();
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTab]);

  useEffect(() => {
    const handleScroll = () => {
      setIsSticky(window.scrollY > 450);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const tabs = [
    { id: "intel", label: "Intel", icon: Info },
    { id: "watch", label: "Watch", icon: Youtube },
    { id: "emcees", label: "Emcees", icon: User },
    { id: "lyrics", label: "Lyrics", icon: Captions },
    { id: "judgement", label: "Judgement", icon: ListChecks },
  ];

  return (
    <div className="flex flex-col min-h-screen">
      {/* Cinematic Hero Section (Integrated with Tabs) */}
      <header className="relative w-full overflow-hidden bg-zinc-950 pt-10 pb-0 md:pt-16 border-b border-zinc-900">
        {/* Background Atmosphere */}
        {heroThumbnail && (
          <div className="absolute inset-0 z-0">
            <Image
              src={heroThumbnail}
              alt=""
              fill
              priority
              className="object-cover opacity-20 blur-3xl scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/80 to-transparent" />
          </div>
        )}

        <div className="container relative z-10 mx-auto max-w-7xl px-6 sm:px-8">
          <nav className="mb-8 md:mb-10">
            <Link
              href="/battles"
              className="group inline-flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.3em] text-zinc-600 hover:text-white transition-all"
            >
              <span className="text-sm group-hover:-translate-x-1 transition-transform">←</span>
              <span>Archive</span>
            </Link>
          </nav>

          <div className="flex flex-col items-center text-center">
            {/* Primary Status Badge */}
            {(battle.is_promo || battle.tournament) && (
              <div className="mb-8">
                <span className={cn(
                  "px-5 py-2 rounded-md text-[9px] font-black uppercase tracking-[0.2em] backdrop-blur-md border",
                  battle.is_promo ? "bg-red-600/10 text-red-500 border-red-500/20" : "bg-yellow-500/10 text-yellow-500 border-yellow-500/20"
                )}>
                  {battle.is_promo ? "Promo Battle" : (battle.tournament?.name || "Tournament")}
                </span>
              </div>
            )}

            {/* Dynamic Matchup Title */}
            <div className="relative mb-10">
              <h1 className="text-4xl md:text-7xl lg:text-8xl font-black tracking-tighter leading-[0.85] uppercase text-white max-w-5xl mx-auto drop-shadow-2xl">
                {teamList.map((team: any, idx: number) => (
                  <span key={idx} className="block lg:inline">
                    {idx > 0 && <span className="text-red-600 mx-4 lg:mx-8 block lg:inline-block">VS</span>}
                    <span className="inline-block transition-transform hover:scale-105 duration-500 cursor-default">
                      {team.map((p: any) => p.emcee?.stage_name).join(" & ")}
                    </span>
                  </span>
                ))}
              </h1>
            </div>

            {/* Context Subheader */}
            <div className="flex flex-wrap justify-center items-center gap-4 text-[10px] md:text-[11px] font-black uppercase tracking-[0.3em] text-zinc-500 mb-16 md:mb-24">
              {battle.event?.organization && (
                <Link
                  href={`/leagues/${battle.event.organization.slug}`}
                  className="hover:text-red-500 transition-colors"
                >
                  {battle.event.organization.name}
                </Link>
              )}
              {(battle.event?.organization && battle.event) && (
                <span className="text-zinc-800 font-normal select-none">//</span>
              )}
              {battle.event && (
                <span className="text-zinc-400">{battle.event.event_name}</span>
              )}
            </div>

            {/* Streamlined Metadata Bar */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 md:gap-12 w-full max-w-4xl p-8 rounded-t-lg border-x border-t border-zinc-800 bg-zinc-900/30 backdrop-blur-md">
              <div className="flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Broadcast Date</span>
                <span className="text-sm font-bold text-zinc-200">
                  {battle.effective_date ? formatDate(battle.effective_date) : (battle.event?.date ? formatDate(battle.event.date) : "TBA")}
                </span>
              </div>
              <div className="flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Total Views</span>
                <span className="text-sm font-bold text-zinc-200">{(battle.view_count || 0).toLocaleString()}</span>
              </div>
              <div className="flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Official Score</span>
                <span className={cn("text-sm font-bold", scoreDisplay ? "text-yellow-500" : "text-zinc-500")}>
                  {scoreDisplay || "Unjudged"}
                </span>
              </div>
              <div className="flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Lyrics Status</span>
                <div className="flex items-center gap-2">
                  <div className={cn("w-1.5 h-1.5 rounded-full", (transcriptions.length > 0 || rawTranscription) ? "bg-green-500 animate-pulse" : "bg-zinc-800")} />
                  <span className={cn("text-sm font-bold", (transcriptions.length > 0 || rawTranscription) ? "text-zinc-200" : "text-zinc-500")}>
                    {(transcriptions.length > 0 || rawTranscription) ? (transcriptions.length > 0 ? "Transcribed" : "AI Raw") : "Pending"}
                  </span>
                </div>
              </div>
              <div className="hidden lg:flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Vocal Style</span>
                <span className="text-sm font-bold text-zinc-200 truncate">{battle.vocal_format?.replace('_', ' ') || "A Cappella"}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Connected Tabs Navigation */}
      <div className="sticky top-[64px] z-50 bg-zinc-950/80 backdrop-blur-xl border-y border-zinc-900">
        <div className="container mx-auto max-w-7xl px-6 sm:px-8">
          <div className="flex items-center w-full">
            {/* Sticky Title (Shows only when sticky) */}
            <div className={cn(
              "flex items-center gap-4 transition-all duration-700 ease-in-out overflow-hidden shrink-0",
              isSticky ? "max-w-[400px] opacity-100" : "max-w-0 opacity-0"
            )}>
              <div className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center border border-zinc-800 shrink-0">
                <Shield className="w-4 h-4 text-zinc-600" />
              </div>
              <span className="text-xs font-black uppercase tracking-tighter text-white truncate max-w-[300px] whitespace-nowrap">
                {battle.name}
              </span>
            </div>

            {/* Left Spacer (Always grows) */}
            <div className="flex-1" />

            {/* Tabs List */}
            <div className="flex items-center shrink-0">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => changeTab(tab.id)}
                  className={cn(
                    "relative flex items-center gap-3 px-10 py-6 text-[10px] font-black uppercase tracking-[0.3em] transition-all",
                    activeTab === tab.id
                      ? "text-red-500"
                      : "text-zinc-600 hover:text-zinc-400"
                  )}
                >
                  <tab.icon className={cn("w-4 h-4", activeTab === tab.id ? "text-red-600" : "text-zinc-800")} />
                  <span className="hidden sm:inline">{tab.label}</span>
                  {activeTab === tab.id && (
                    <div className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-red-600 shadow-[0_0_20px_rgba(220,38,38,0.8)]" />
                  )}
                </button>
              ))}
            </div>

            {/* Right Spacer (Grows only when NOT sticky) */}
            <div className={cn(
              "transition-all duration-700 ease-in-out",
              isSticky ? "flex-[0.0001] opacity-0" : "flex-1 opacity-100"
            )} />
          </div>
        </div>
      </div>
      <main className={cn(
        "container mx-auto max-w-7xl px-6 sm:px-8 flex-1 transition-all duration-500",
        isImmersionMode ? "py-6" : "py-12"
      )}>
        {/* Tab Content */}
        <div className="transition-all duration-500 ease-in-out">

          {activeTab === "watch" && (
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
                    <div className="relative w-full h-full cursor-pointer" onClick={() => {
                      if (!playerRef.current) return;
                      if (playerRef.current.paused) {
                        playerRef.current.play();
                        setShowFeedback('play');
                      } else {
                        playerRef.current.pause();
                        setShowFeedback('pause');
                      }
                      setTimeout(() => setShowFeedback(null), 250);
                    }}>
                      {useNativeEmbed ? (
                        <iframe
                          id="native-youtube-player"
                          src={`https://www.youtube.com/embed/${activeVideo?.youtube_id}?autoplay=1&rel=0&modestbranding=1&enablejsapi=1`}
                          title={battle.name}
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        ></iframe>
                      ) : (
                        <>
                          <ArchivePlayer
                            key={activeVideo?.youtube_id}
                            ref={playerRef}
                            youtubeId={activeVideo?.youtube_id}
                            title={battle.name}
                            className="w-full h-full"
                            showDefaultLayout={false}
                            autoplay={activeTab === "watch"}
                            onTimeUpdate={handleTimeUpdate}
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
                        </>
                      )}
                    </div>
                  </div>

                  {/* Container: Immersion Transcription Line (Only in Immersion Mode) */}
                  {isImmersionMode && (
                    <div className="bg-zinc-950/50 border border-zinc-900/50 rounded-xl p-8 min-h-[140px] flex items-center justify-center transition-all duration-500 shadow-xl backdrop-blur-sm">
                      {activeLineIndex !== -1 ? (
                        <div className="text-2xl font-mono font-bold tracking-tight text-center flex flex-wrap justify-center gap-x-[0.3em] animate-in fade-in slide-in-from-bottom-2 duration-300">
                          {processedLines[activeLineIndex].words.map((word: any, i: number) => {
                            const ms = playerState.currentTime * 1000;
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
                              const ms = playerState.currentTime * 1000;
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
            )}

          {/* EMCEES TAB */}
          {activeTab === "emcees" && (
            <div className="max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-16">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                {teamList.map((team: any, tIdx: number) => (
                  <div key={tIdx} className="space-y-8">
                    <div className="flex items-center gap-4 mb-2">
                      <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-700">Team {tIdx + 1}</span>
                      <div className="h-px flex-1 bg-zinc-900" />
                    </div>
                    {team.map((p: any, pIdx: number) => (
                      <Link
                        key={pIdx}
                        href={`/emcee/${p.emcee?.slug}`}
                        className="group relative block"
                      >
                        <div className="relative flex items-center gap-8 p-8 bg-zinc-950 border border-zinc-900 rounded-lg transition-all group-hover:border-zinc-700 group-hover:bg-zinc-900/50">
                          <div className="relative w-24 h-24 flex-shrink-0">
                            {p.emcee?.avatar?.storage_path ? (
                              <Image
                                src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${p.emcee.avatar.storage_path}`}
                                alt={p.emcee.stage_name}
                                fill
                                className="object-cover rounded-full transition-all duration-700"
                              />
                            ) : (
                              <div className="relative w-full h-full bg-zinc-900 rounded-full flex items-center justify-center border border-zinc-800">
                                <User className="w-10 h-10 text-zinc-800" />
                              </div>
                            )}
                            {p.is_winner && (
                              <div className="absolute -top-3 -right-3 bg-yellow-500 text-black p-2 rounded-md shadow-2xl rotate-12 z-20">
                                <Trophy className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                          <div className="space-y-3">
                            <div className="text-3xl font-black tracking-tighter group-hover:text-red-500 transition-colors uppercase">
                              {p.emcee?.stage_name}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {p.battle_participant_crews?.map((c: any) => (
                                <span key={c.crew?.id} className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest bg-zinc-900 px-2 py-0.5 rounded">
                                  {c.crew?.name}
                                </span>
                              ))}
                            </div>
                            {p.billed_as && (
                              <div className="text-[9px] font-black text-red-500/50 uppercase tracking-widest italic">
                                Billed as {p.billed_as}
                              </div>
                            )}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* LYRICS TAB */}
          {activeTab === "lyrics" && (
            <div className="max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
              <section className="space-y-10">
                <div className="flex items-center justify-between gap-4 mb-12">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-md bg-zinc-900 border border-zinc-800">
                      <Captions className="w-6 h-6 text-red-600" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black tracking-tight uppercase italic">Verbatim Transcript</h2>
                      <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">Authorized lyrical log</p>
                    </div>
                  </div>
                </div>

                {(transcriptions.length > 0 || rawTranscription) ? (
                  <div className="space-y-12 p-12 bg-zinc-950 border border-zinc-900 rounded-lg shadow-2xl">
                    {transcriptions.length > 0 ? (
                      transcriptions.map((t: any, idx: number) => (
                        <div key={idx} className="space-y-6 border-l-2 border-zinc-900 pl-10 relative">
                          <div className="absolute left-[-5px] top-0 w-2 h-2 rounded-full bg-red-600" />
                          <div className="flex items-center justify-between mb-4">
                            <span className="text-xs font-black text-red-600 uppercase tracking-[0.3em]">{t.round_name || "Round"}</span>
                            {t.is_rebuttal && (
                              <span className="text-[10px] font-black text-yellow-500 uppercase tracking-widest italic bg-yellow-500/10 px-3 py-1 rounded">Rebuttal</span>
                            )}
                          </div>
                          <p className="text-zinc-300 font-mono text-lg leading-[1.8] whitespace-pre-wrap">
                            {t.lyrics}
                          </p>
                        </div>
                      ))
                    ) : (
                      <div className="space-y-8">
                        <div className="flex items-center gap-3 pb-6 border-b border-zinc-900">
                          <div className="p-2 rounded bg-red-600/10 border border-red-500/20">
                            <Shield className="w-3 h-3 text-red-500" />
                          </div>
                          <span className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Automated Raw Transcript</span>
                        </div>
                        <p className="text-zinc-400 font-mono text-base leading-[2] whitespace-pre-wrap italic opacity-80">
                          {rawTranscription.full_text}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center p-32 bg-zinc-950 border border-dashed border-zinc-900 rounded-lg text-center shadow-inner">
                    <Captions className="w-16 h-16 text-zinc-900 mb-8" />
                    <h3 className="text-lg font-black uppercase tracking-widest text-zinc-700 mb-4">Transcription in Progress</h3>
                    <p className="text-sm text-zinc-800 max-w-sm mx-auto font-bold uppercase tracking-wider">The bars for this match are currently being logged by our team.</p>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* JUDGEMENT TAB */}
          {activeTab === "judgement" && (
            <div className="max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-12">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
                <div className="md:col-span-5 space-y-8">
                  <div className="p-10 bg-zinc-900/30 border border-zinc-800 rounded-lg text-center backdrop-blur-sm">
                    <Trophy className="w-12 h-12 text-yellow-500 mx-auto mb-6" />
                    <div className="text-[10px] font-black text-zinc-600 uppercase tracking-widest mb-2">Final Verdict</div>
                    <div className="text-6xl font-black tracking-tighter text-white mb-6">
                      {scoreDisplay || "N/A"}
                    </div>
                    {judgments.length > 0 && (
                      <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                        Decision by {judgments.length} Registered Judges
                      </p>
                    )}
                  </div>

                  {battle.tournament && (
                    <div className="p-8 bg-red-950/10 border border-red-900/20 rounded-lg">
                      <div className="flex items-center gap-5">
                        <div className="p-4 bg-red-600 rounded-md shadow-lg shadow-red-900/40">
                          <Trophy className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <div className="text-sm font-black tracking-tighter uppercase text-white">{battle.tournament.name}</div>
                          <div className="text-[10px] font-bold text-red-500 uppercase tracking-widest mt-1">
                            {battle.tournament_stage || "Official Bracket"}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="md:col-span-7 space-y-8">
                  <h3 className="text-sm font-black uppercase tracking-[0.3em] text-zinc-600 px-2">Individual Ballots</h3>
                  {judgments.length > 0 ? (
                    <div className="space-y-4">
                      {judgments.map((j: any, idx: number) => (
                        <div key={idx} className="flex items-center justify-between p-6 bg-zinc-950/50 border border-zinc-900 rounded-lg group hover:border-zinc-700 transition-colors">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-zinc-900 flex items-center justify-center border border-zinc-800 text-[10px] font-bold text-zinc-500 uppercase">
                              {idx + 1}
                            </div>
                            <span className="text-sm font-black text-zinc-300 uppercase tracking-tight">
                              {j.judge?.emcee?.stage_name || j.judge?.guest_name || "Official Judge"}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest">Voted For</span>
                            <span className="text-xs font-black text-red-500 uppercase tracking-widest bg-red-500/5 px-3 py-1 rounded border border-red-500/10">
                              Team {j.voted_for_team}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-16 bg-zinc-950 border border-dashed border-zinc-900 rounded-lg text-center">
                      <p className="text-xs font-black text-zinc-700 uppercase tracking-widest italic">No Ballots Recorded for this Match</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* INTEL TAB */}
          {activeTab === "intel" && (
            <div className="mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-20">

                {/* Main Content Sections */}
                <div className="lg:col-span-9 space-y-16">
                  {/* Organization Section */}
                  <section id="league" className="space-y-10 group/league">
                    <div className="flex items-center gap-4">
                      <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-zinc-800">League</h4>
                      <div className="h-px flex-1 bg-zinc-900/50" />
                    </div>
                    <div className="relative flex items-center justify-between gap-8">
                      <div className="flex items-center gap-8">
                        <div className="w-24 h-24 bg-zinc-900/50 rounded-full flex items-center justify-center overflow-hidden border border-zinc-900 shrink-0 relative">
                          {battle.event?.organization?.logo?.storage_path ? (
                            <Image
                              src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${battle.event.organization.logo.storage_path}`}
                              alt={battle.event.organization.name}
                              fill
                              className="object-cover"
                            />
                          ) : (
                            <Shield className="w-10 h-10 text-zinc-800" />
                          )}
                        </div>
                        <div className="space-y-6 flex-1">
                          <div>
                            <Link href={`/leagues/${battle.event?.organization?.slug}`}>
                              <h3 className="text-4xl font-black tracking-tight text-white leading-none hover:text-red-500 transition-colors">
                                {battle.event?.organization?.name}
                              </h3>
                            </Link>
                            <div className="flex items-center gap-6 mt-4 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">
                              <span className="flex items-center gap-2">
                                <Shield className="w-3.5 h-3.5 text-zinc-400" />
                                {orgStats.battles} Battles
                              </span>
                              <span className="flex items-center gap-2">
                                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                                {orgStats.events} Events
                              </span>
                              <span className="flex items-center gap-2">
                                <Trophy className="w-3.5 h-3.5 text-zinc-400" />
                                {orgStats.tournaments} Tournaments
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <Link
                        href={`/leagues/${battle.event?.organization?.slug}`}
                        className="opacity-0 translate-x-4 group-hover/league:opacity-100 group-hover/league:translate-x-0 transition-all duration-300 ease-out p-4 rounded-full bg-zinc-900/50 border border-zinc-900 hover:border-zinc-700 hover:bg-zinc-800 text-zinc-500 hover:text-white"
                      >
                        <ArrowRight className="w-6 h-6" />
                      </Link>
                    </div>
                  </section>

                  {/* Tournament Section */}
                  {battle.tournament && (
                    <section id="tournament" className="space-y-10 group/tournament">
                      <div className="flex items-center gap-4">
                        <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-zinc-800">Tournament</h4>
                        <div className="h-px flex-1 bg-zinc-900/50" />
                      </div>
                      <div className="relative flex items-center justify-between gap-8">
                        <div className="flex items-center gap-8">
                          <div className="w-24 h-24 bg-zinc-900/50 rounded-full flex items-center justify-center overflow-hidden border border-zinc-900 shrink-0 relative">
                            {battle.tournament.logo?.storage_path ? (
                              <Image
                                src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${battle.tournament.logo.storage_path}`}
                                alt={battle.tournament.name}
                                fill
                                className="object-cover"
                              />
                            ) : (
                              <Trophy className="w-10 h-10 text-zinc-800" />
                            )}
                          </div>
                          <div className="space-y-6 flex-1">
                            <div>
                              <Link href={`/tournaments/${battle.tournament.slug}`}>
                                <h3 className="text-4xl font-black tracking-tight text-white leading-none hover:text-red-500 transition-colors">
                                  {battle.tournament.name}
                                </h3>
                              </Link>
                              <div className="flex items-center gap-6 mt-4 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">
                                {battle.tournament_stage && (
                                  <span className="flex items-center gap-2 text-red-600/80">
                                    <Info className="w-3.5 h-3.5" />
                                    {battle.tournament_stage}
                                  </span>
                                )}
                                <span className="flex items-center gap-2">
                                  <Shield className="w-3.5 h-3.5 text-zinc-400" />
                                  {orgStats.tournamentBattles} Battles
                                </span>
                                <span className="flex items-center gap-2">
                                  <User className="w-3.5 h-3.5 text-zinc-400" />
                                  {orgStats.tournamentEmcees} Emcees
                                </span>
                                <span className="flex items-center gap-2">
                                  <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                                  {battle.tournament.year}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <Link
                          href={`/tournaments/${battle.tournament.slug}`}
                          className="opacity-0 translate-x-4 group-hover/tournament:opacity-100 group-hover/tournament:translate-x-0 transition-all duration-300 ease-out p-4 rounded-full bg-zinc-900/50 border border-zinc-900 hover:border-zinc-700 hover:bg-zinc-800 text-zinc-500 hover:text-white"
                        >
                          <ArrowRight className="w-6 h-6" />
                        </Link>
                      </div>
                    </section>
                  )}

                  {/* Event & Venue Section */}
                  <section id="event" className="space-y-10 group/event">
                    <div className="flex items-center gap-4">
                      <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-zinc-800">Event Details</h4>
                      <div className="h-px flex-1 bg-zinc-900/50" />
                    </div>
                    <div className="relative flex items-center justify-between gap-8">
                      <div className="flex items-center gap-8">
                        <div className="w-24 h-24 bg-zinc-900/50 rounded-full flex items-center justify-center border border-zinc-900 shrink-0">
                          <Calendar className="w-10 h-10 text-zinc-800" />
                        </div>
                        <div className="space-y-6 flex-1">
                          <div>
                            <Link href={`/events/${battle.event?.slug}`}>
                              <h3 className="text-4xl font-black tracking-tight text-white leading-none hover:text-red-500 transition-colors">
                                {battle.event?.event_name || "Official Event"}
                              </h3>
                            </Link>
                            <div className="flex items-center gap-6 mt-4 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">
                              <span className="flex items-center gap-2">
                                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                                {battle.event?.date ? formatDate(battle.event.date) : "Pending"}
                              </span>
                              <span className="flex items-center gap-2">
                                <MapPin className="w-3.5 h-3.5" />
                                {battle.event?.venue_name || "Official Venue"}, {battle.event?.city}
                              </span>
                              <span className="flex items-center gap-2">
                                <Shield className="w-3.5 h-3.5 text-zinc-400" />
                                {orgStats.eventBattles} Battles
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <Link
                        href={`/events/${battle.event?.slug}`}
                        className="opacity-0 translate-x-4 group-hover/event:opacity-100 group-hover/event:translate-x-0 transition-all duration-300 ease-out p-4 rounded-full bg-zinc-900/50 border border-zinc-900 hover:border-zinc-700 hover:bg-zinc-800 text-zinc-500 hover:text-white"
                      >
                        <ArrowRight className="w-6 h-6" />
                      </Link>
                    </div>
                  </section>

                  {/* Media Section */}
                  <section id="video" className="space-y-10 group/video">
                    <div className="flex items-center gap-4">
                      <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-zinc-800">Video Information</h4>
                      <div className="h-px flex-1 bg-zinc-900/50" />
                    </div>
                    <div className="relative flex items-center justify-between gap-8">
                      <div className="flex items-center gap-8">
                        <div className="w-24 h-24 bg-zinc-900/50 rounded-full flex items-center justify-center border border-zinc-900 shrink-0">
                          <Youtube className="w-10 h-10 text-zinc-800" />
                        </div>
                        <div className="space-y-6 flex-1">
                          <div>
                            <h3 className="text-4xl font-black tracking-tight text-white leading-none">Media Registry</h3>
                            <div className="text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 mt-4">
                              Source: YouTube Content Delivery Network
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-10 pt-4">
                            <div className="space-y-2">
                              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Total Views</span>
                              <div className="text-[14px] font-bold text-zinc-200">
                                {formatViews(primaryVideo?.view_count || 0).replace(' Plays', '')} Views
                              </div>
                            </div>
                            <div className="space-y-2">
                              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Duration</span>
                              <div className="text-[14px] font-bold text-zinc-200">
                                {Math.floor((primaryVideo?.duration_seconds || 0) / 60)}m {((primaryVideo?.duration_seconds || 0) % 60)}s
                              </div>
                            </div>
                            <div className="space-y-2">
                              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Source ID</span>
                              <div className="text-[12px] font-mono font-bold text-zinc-400">
                                {primaryVideo?.youtube_id}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      <a
                        href={`https://youtube.com/watch?v=${primaryVideo?.youtube_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="opacity-0 translate-x-4 group-hover/video:opacity-100 group-hover/video:translate-x-0 transition-all duration-300 ease-out p-4 rounded-full bg-zinc-900/50 border border-zinc-900 hover:border-zinc-700 hover:bg-zinc-800 text-zinc-500 hover:text-white"
                      >
                        <ArrowRight className="w-6 h-6" />
                      </a>
                    </div>
                  </section>

                  {/* Technical Profile */}
                  <section id="specs" className="space-y-10">
                    <div className="flex items-center gap-4">
                      <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-zinc-800">Match Specifications</h4>
                      <div className="h-px flex-1 bg-zinc-900/50" />
                    </div>
                    <div className="flex items-center gap-8">
                      <div className="w-24 h-24 bg-zinc-900/50 rounded-full flex items-center justify-center border border-zinc-900 shrink-0">
                        <ListChecks className="w-10 h-10 text-zinc-800" />
                      </div>
                      <div className="space-y-6 flex-1">
                        <div>
                          <h3 className="text-4xl font-black tracking-tight text-white leading-none">Technical Profile</h3>
                          <div className="text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 mt-4">
                            Format: Standard {battle.battle_format || "1v1"} Matchup
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-10 pt-4">
                          <div className="space-y-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Vocal Type</span>
                            <div className="text-[14px] font-bold text-zinc-200">
                              {battle.vocal_format?.replace('_', ' ') || "A Cappella"}
                            </div>
                          </div>
                          <div className="space-y-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Official Host</span>
                            <div className="text-[14px] font-bold text-zinc-200">
                              {battle.host?.stage_name || battle.guest_host_name || "Pending"}
                            </div>
                          </div>
                          <div className="space-y-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Language</span>
                            <div className="text-[14px] font-bold text-zinc-200">
                              {battle.primary_language || "Tagalog"}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>

                </div>

                {/* Sidebar Bookmarks */}
                <div className="lg:col-span-3">
                  <div className="sticky top-[150px] space-y-16">
                    <nav className="flex flex-col gap-6 pl-6 border-l border-zinc-900/50">
                      {[
                        { id: "league", label: "League" },
                        ...(battle.tournament ? [{ id: "tournament", label: "Tournament" }] : []),
                        { id: "event", label: "Event Details" },
                        { id: "video", label: "Video Information" },
                        { id: "specs", label: "Specifications" }
                      ].map((link) => (
                        <a
                          key={link.id}
                          href={`#${link.id}`}
                          className="group flex items-center gap-4 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 hover:text-zinc-200 transition-colors"
                        >
                          <div className="w-1.5 h-1.5 rounded-full bg-zinc-800 group-hover:bg-red-500 transition-colors" />
                          {link.label}
                        </a>
                      ))}
                    </nav>

                    <div className="pl-6 space-y-8">
                      <div className="space-y-2">
                        <span className="text-[8px] font-black uppercase tracking-widest text-zinc-700">Battle ID</span>
                        <div className="text-[10px] font-mono text-zinc-600 select-all leading-tight">{battle.id}</div>
                      </div>
                      <div className="pt-6">
                        <div className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-900/30 border border-zinc-900 rounded-full">
                          <Shield className="w-3 h-3 text-zinc-800" />
                          <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest">Verified</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
