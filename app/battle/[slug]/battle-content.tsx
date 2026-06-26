"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Info, SquarePlay, SquareUser, ListChecks, Calendar, AppStarIcon, AppLiveIcon, AppOnlineIcon, AppHeartIcon, AppWatchlistIcon, AppFireIcon, Clock, Eye, Play, Video } from "@/components/ui/icons";
import { type MediaPlayerInstance } from "@vidstack/react";
import { cn, formatMatchFormat } from "@/lib/utils";
import useSWR from "swr";
import { createClient } from "@/lib/supabase/client";
import { processTranscriptionWords, processYoutubeTranscriptionWords } from "@/lib/utils/transcription";
import Link from "next/link";
import Image from "next/image";
import { AlignLeft } from "lucide-react";

// Sub-components
import { BattleBackdrop } from "./components/BattleBackdrop";
import { BattleTabs } from "./components/BattleTabs";
import { OverviewTab } from "./components/OverviewTab";
import { WatchTab } from "./components/WatchTab";
import { IntelTab } from "./components/IntelTab";
import { PlayerState, OrgStats } from "./components/types";

function RatingWidget() {
  const [hoveredRating, setHoveredRating] = useState(0);

  return (
    <div className="flex flex-col items-center justify-center gap-2 p-4 border-b border-black transition-colors">
      <span className="font-medium text-sm text-muted-foreground/50 transition-colors">Rate</span>
      <div 
        className="flex gap-1 relative" 
        onMouseLeave={() => setHoveredRating(0)}
      >
        {/* Visual Stars */}
        <div className="flex gap-1 pointer-events-none">
          {[1, 2, 3, 4, 5].map((star) => {
            const isFull = hoveredRating >= star;
            const isHalf = hoveredRating === star - 0.5;
            
            return (
              <div key={star} className="relative w-8 h-8">
                <AppStarIcon variant="filled" className={`w-8 h-8 absolute inset-0 transition-all ${isFull ? 'text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]' : 'text-muted-foreground/20'}`} />
                {isHalf && (
                  <AppStarIcon variant="filled" className="w-8 h-8 absolute inset-0 text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)] transition-all" style={{ clipPath: 'inset(0 50% 0 0)' }} />
                )}
              </div>
            );
          })}
        </div>

        {/* 10 Interaction Hitboxes */}
        <div className="absolute inset-0 flex">
          {[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((val) => (
            <div 
              key={val} 
              className="flex-1 h-full cursor-pointer z-10"
              onMouseEnter={() => setHoveredRating(val)}
              title={`Rate ${val} stars`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function RatingSidebarCard() {
  const [hoveredAction, setHoveredAction] = useState<"live" | "online" | "like" | "watchlist" | null>(null);
  const [isWatchedLive, setIsWatchedLive] = useState(false);
  const [isWatchedOnline, setIsWatchedOnline] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [isWatchlisted, setIsWatchlisted] = useState(false);

  return (
    <div className="bg-card rounded-md flex flex-col text-card-foreground text-xs shadow-xl shadow-black/40 overflow-hidden">
      {/* Top Icons */}
      <div className="grid grid-cols-2 border-b border-black">
        <button 
          onMouseEnter={() => setHoveredAction("live")}
          onMouseLeave={() => setHoveredAction(null)}
          onClick={() => setIsWatchedLive(!isWatchedLive)}
          className="flex flex-col justify-center items-center gap-2 py-4 transition-colors group border-b border-r border-black"
        >
          <AppLiveIcon variant={isWatchedLive || hoveredAction === "live" ? "filled" : "lineal"} className={`w-6 h-6 transition-colors ${isWatchedLive || hoveredAction === "live" ? "text-amber-500" : "text-muted-foreground/50"}`} />
          <span className={`text-sm font-medium transition-colors ${isWatchedLive || hoveredAction === "live" ? "text-amber-500" : "text-muted-foreground/50"}`}>Live</span>
        </button>
        <button 
          onMouseEnter={() => setHoveredAction("online")}
          onMouseLeave={() => setHoveredAction(null)}
          onClick={() => setIsWatchedOnline(!isWatchedOnline)}
          className="flex flex-col justify-center items-center gap-2 py-4 border-b border-black transition-colors group"
        >
          <AppOnlineIcon variant={isWatchedOnline || hoveredAction === "online" ? "filled" : "lineal"} className={`w-6 h-6 transition-colors ${isWatchedOnline || hoveredAction === "online" ? "text-cyan-500" : "text-muted-foreground/50"}`} />
          <span className={`text-sm font-medium transition-colors ${isWatchedOnline || hoveredAction === "online" ? "text-cyan-500" : "text-muted-foreground/50"}`}>Online</span>
        </button>
        <button 
          onMouseEnter={() => setHoveredAction("like")}
          onMouseLeave={() => setHoveredAction(null)}
          onClick={() => setIsLiked(!isLiked)}
          className="flex flex-col justify-center items-center gap-2 py-4 border-r border-black transition-colors group"
        >
          <AppFireIcon variant={isLiked || hoveredAction === "like" ? "colored" : "lineal"} className={`w-6 h-6 transition-colors ${isLiked || hoveredAction === "like" ? "" : "text-muted-foreground/50"}`} />
          <span className={`text-sm font-medium transition-colors ${isLiked || hoveredAction === "like" ? "text-orange-500" : "text-muted-foreground/50"}`}>Fire</span>
        </button>
        <button 
          onMouseEnter={() => setHoveredAction("watchlist")}
          onMouseLeave={() => setHoveredAction(null)}
          onClick={() => setIsWatchlisted(!isWatchlisted)}
          className="flex flex-col justify-center items-center gap-2 py-4 transition-colors group"
        >
          <AppWatchlistIcon variant={isWatchlisted || hoveredAction === "watchlist" ? "filled" : "lineal"} className={`w-6 h-6 transition-colors ${isWatchlisted || hoveredAction === "watchlist" ? "text-emerald-500" : "text-muted-foreground/50"}`} />
          <span className={`text-sm font-medium transition-colors ${isWatchlisted || hoveredAction === "watchlist" ? "text-emerald-500" : "text-muted-foreground/50"}`}>Watchlist</span>
        </button>
      </div>
      
      {/* Rate Row */}
      <RatingWidget />
      
      {/* Review / Log */}
      <button className="w-full text-center p-4 hover:text-foreground transition-colors text-muted-foreground/50 font-medium border-b border-black text-sm">
        Review or log...
      </button>
      
      {/* Add to list */}
      <button className="w-full text-center p-4 hover:text-foreground transition-colors text-muted-foreground/50 font-medium border-b border-black text-sm">
        Add to list...
      </button>
      
      {/* Share */}
      <button className="w-full text-center p-4 hover:text-foreground transition-colors text-muted-foreground/50 font-medium text-sm">
        Share...
      </button>
    </div>
  );
}

function CountdownTimer({ targetDate, className }: { targetDate: string; className?: string }) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isOver: boolean;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0, isOver: false });

  useEffect(() => {
    const target = new Date(targetDate).getTime();
    if (isNaN(target)) return;

    const calculateTimeLeft = () => {
      const difference = target - Date.now();
      if (difference <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isOver: true });
        return true;
      }

      setTimeLeft({
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((difference / 1000 / 60) % 60),
        seconds: Math.floor((difference / 1000) % 60),
        isOver: false,
      });
      return false;
    };

    calculateTimeLeft();
    const interval = setInterval(() => {
      const completed = calculateTimeLeft();
      if (completed) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [targetDate]);

  if (timeLeft.isOver) {
    return (
      <span className="text-sm font-bold animate-pulse mt-1 opacity-90">
        Event is Live / Pending Release
      </span>
    );
  }

  return (
    <div className={cn("flex items-center justify-center gap-1.5 text-2xl font-black font-mono select-none", className)}>
      <span>{timeLeft.days.toString().padStart(2, '0')}</span>
      <span className="text-xs font-bold mr-1.5 opacity-70">d</span>
      <span>{timeLeft.hours.toString().padStart(2, '0')}</span>
      <span className="text-xs font-bold mr-1.5 opacity-70">h</span>
      <span>{timeLeft.minutes.toString().padStart(2, '0')}</span>
      <span className="text-xs font-bold mr-1.5 opacity-70">m</span>
      <span>{timeLeft.seconds.toString().padStart(2, '0')}</span>
      <span className="text-xs font-bold opacity-70">s</span>
    </div>
  );
}

function useTrimmedImage(src: string | null) {
  const [trimmedSrc, setTrimmedSrc] = useState<string | null>(src);

  useEffect(() => {
    if (!src) {
      setTrimmedSrc(null);
      return;
    }

    if (typeof window === "undefined") return;

    // Only attempt to trim for supabase storage images (avoiding CORS issues on YouTube or other third-party images)
    if (!src.includes("supabase.co")) {
      setTrimmedSrc(src);
      return;
    }

    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.src = src;

    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          setTrimmedSrc(src);
          return;
        }

        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;

        // Find minY (top to bottom)
        let minY = 0;
        let found = false;
        for (let y = 0; y < canvas.height; y++) {
          for (let x = 0; x < canvas.width; x++) {
            if (data[(y * canvas.width + x) * 4 + 3] > 10) {
              minY = y;
              found = true;
              break;
            }
          }
          if (found) break;
        }

        if (!found) {
          setTrimmedSrc(src);
          return;
        }

        // Find maxY (bottom to top)
        let maxY = canvas.height - 1;
        found = false;
        for (let y = canvas.height - 1; y >= 0; y--) {
          for (let x = 0; x < canvas.width; x++) {
            if (data[(y * canvas.width + x) * 4 + 3] > 10) {
              maxY = y;
              found = true;
              break;
            }
          }
          if (found) break;
        }

        // Find minX (left to right)
        let minX = 0;
        found = false;
        for (let x = 0; x < canvas.width; x++) {
          for (let y = 0; y < canvas.height; y++) {
            if (data[(y * canvas.width + x) * 4 + 3] > 10) {
              minX = x;
              found = true;
              break;
            }
          }
          if (found) break;
        }

        // Find maxX (right to left)
        let maxX = canvas.width - 1;
        found = false;
        for (let x = canvas.width - 1; x >= 0; x--) {
          for (let y = 0; y < canvas.height; y++) {
            if (data[(y * canvas.width + x) * 4 + 3] > 10) {
              maxX = x;
              found = true;
              break;
            }
          }
          if (found) break;
        }

        const cropWidth = maxX - minX + 1;
        const cropHeight = maxY - minY + 1;

        if (cropWidth < canvas.width || cropHeight < canvas.height) {
          const croppedCanvas = document.createElement("canvas");
          croppedCanvas.width = cropWidth;
          croppedCanvas.height = cropHeight;
          const croppedCtx = croppedCanvas.getContext("2d");
          if (croppedCtx) {
            croppedCtx.drawImage(
              canvas,
              minX,
              minY,
              cropWidth,
              cropHeight,
              0,
              0,
              cropWidth,
              cropHeight
            );
            setTrimmedSrc(croppedCanvas.toDataURL());
            return;
          }
        }
        setTrimmedSrc(src);
      } catch (err) {
        console.error("Error trimming image:", err);
        setTrimmedSrc(src);
      }
    };

    img.onerror = () => {
      setTrimmedSrc(src);
    };
  }, [src]);

  return trimmedSrc;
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
  heroThumbnailFallback,
  orgStats: initialOrgStats = { battles: 0, events: 0, tournaments: 0 }
}: any) {
  const supabase = createClient();
  const { data: battle } = useSWR(`battle-${initialBattle.slug}`, async () => {
    const { data } = await supabase
      .from("battles")
      .select(`
        *,
        poster:poster_id(*),
        cover_image:cover_image_id(*),
        event:event_id(id, event_name, slug, city, country, date, poster_id, poster:poster_id(*), logo_id, logo:logo_id(*), parent_event:parent_event_id(id, event_name, logo_id, logo:logo_id(*)), organization:organization_id(id, name, slug, logo_id, logo:logo_id(*), description, year_established, founder)),
        tournament_battles(stage, tournament:tournaments(id, name, slug, year, logo_id, logo:logo_id(*), series:series_id(id, name, slug))),
        division:division_id(id, name, slug),
        host:host_id(id, stage_name, slug),
        battle_participants(
          id,
          team_side,
          billed_as,
          is_unofficial,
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
            published_at,
            youtube_video_transcriptions(full_text, utterances, words),
            video_chapters(*)
          )
        ),
        battle_judgments(
          voted_for_team,
          judge:judge_id(
            id,
            emcee_id,
            guest_name,
            guest_image_url,
            emcee:emcee_id(
              id,
              stage_name,
              slug,
              avatar:avatar_id(storage_path)
            )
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

    if (data) {
      const tournamentBattlesRow = Array.isArray(data.tournament_battles) ? data.tournament_battles[0] : data.tournament_battles;
      data.tournament = tournamentBattlesRow?.tournament;
      data.tournament_stage = tournamentBattlesRow?.stage || null;

      const videoParts = (data.battle_youtube_parts || []).sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0));
      const primaryPart = videoParts[0] || null;
      const primaryVideo = primaryPart?.youtube_video ? (Array.isArray(primaryPart.youtube_video) ? primaryPart.youtube_video[0] : primaryPart.youtube_video) : null;
      const youtubePublishedAt = primaryVideo?.published_at || null;
      const rawDate = data.event?.date || youtubePublishedAt || data.created_at;
      data.effective_date = typeof rawDate === 'string' ? rawDate.replace(" ", "T") : rawDate;
      data.youtube_published_at = typeof youtubePublishedAt === 'string' ? youtubePublishedAt.replace(" ", "T") : youtubePublishedAt;
    }

    return data || initialBattle;
  }, { fallbackData: initialBattle, refreshInterval: 300000 });

  const playerRef = useRef<MediaPlayerInstance>(null);
  const ytPlayerRef = useRef<any>(null);
  const [playerState, setPlayerState] = useState<PlayerState>({
    paused: true,
    currentTime: 0,
    duration: 0,
    muted: false,
    volume: 1,
    isBuffering: true
  });
  const [showFeedback, setShowFeedback] = useState<'play' | 'pause' | null>(null);
  const [isImmersionMode, setIsImmersionMode] = useState(false);
  const [isWordSyncEnabled, setIsWordSyncEnabled] = useState(false);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [useNativeEmbed, setUseNativeEmbed] = useState(true);
  const [isSwitching, setIsSwitching] = useState(false);

  const isInitialLoad = useRef(true);
  const currentTimeRef = useRef(0);

  const [activeTab, setActiveTab] = useState("overview");
  const [judgeStats, setJudgeStats] = useState<Record<string, { fought: number; judged: number }>>({});

  const computedCoverImageUrl = battle?.cover_image?.public_url || null;
  const computedPrimaryVideo = useMemo(() => {
    const parts = (battle?.battle_youtube_parts || []).sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0));
    const firstPart = parts[0] || null;
    return firstPart?.youtube_video ? (Array.isArray(firstPart.youtube_video) ? firstPart.youtube_video[0] : firstPart.youtube_video) : null;
  }, [battle?.battle_youtube_parts]);

  const eventDate = useMemo(() => battle?.event?.date ? new Date(battle.event.date) : null, [battle?.event?.date]);
  const isUpcoming = useMemo(() => eventDate ? eventDate > new Date() : false, [eventDate]);
  
  const totalDuration = useMemo(() => {
    return (battle?.battle_youtube_parts || []).reduce((sum: number, p: any) => sum + (p.youtube_video?.duration_seconds || 0), 0);
  }, [battle?.battle_youtube_parts]);
  const hasDuration = totalDuration > 0;
  
  const computedHeroThumbnail = computedCoverImageUrl || (computedPrimaryVideo ? `https://img.youtube.com/vi/${computedPrimaryVideo.youtube_id}/maxresdefault.jpg` : heroThumbnail);
  const computedHeroThumbnailFallback = computedCoverImageUrl ? null : (computedPrimaryVideo ? `https://img.youtube.com/vi/${computedPrimaryVideo.youtube_id}/hqdefault.jpg` : heroThumbnailFallback);

  useEffect(() => {
    if (!battle?.battle_judgments) return;
    
    const fetchJudgeStats = async () => {
      const jds = battle.battle_judgments || [];
      const judgeIds = jds.map((j: any) => j.judge?.id).filter(Boolean);
      const emceeIds = jds.map((j: any) => j.judge?.emcee?.id).filter(Boolean);
      
      if (judgeIds.length === 0) return;
      
      try {
        const [foughtRes, judgedRes] = await Promise.all([
          emceeIds.length > 0
            ? supabase.from("battle_participants").select("emcee_id").in("emcee_id", emceeIds)
            : { data: [] },
          supabase.from("battle_judgments").select("judge_id").in("judge_id", judgeIds)
        ]);
        
        const stats: Record<string, { fought: number; judged: number }> = {};
        
        // Count fought
        const foughtCounts: Record<string, number> = {};
        (foughtRes.data || []).forEach((row: any) => {
          foughtCounts[row.emcee_id] = (foughtCounts[row.emcee_id] || 0) + 1;
        });
        
        // Count judged
        const judgedCounts: Record<string, number> = {};
        (judgedRes.data || []).forEach((row: any) => {
          judgedCounts[row.judge_id] = (judgedCounts[row.judge_id] || 0) + 1;
        });
        
        jds.forEach((j: any) => {
          const judgeId = j.judge?.id;
          const emceeId = j.judge?.emcee?.id;
          if (judgeId) {
            stats[judgeId] = {
              fought: emceeId ? (foughtCounts[emceeId] || 0) : 0,
              judged: judgedCounts[judgeId] || 0
            };
          }
        });
        
        setJudgeStats(stats);
      } catch (err) {
        console.error("Error fetching judge stats:", err);
      }
    };
    
    fetchJudgeStats();
  }, [battle?.battle_judgments, supabase]);

  const changeTab = (tab: string) => {
    setActiveTab(tab);
  };


  const toggleNativeEmbed = (val: boolean) => {
    setIsSwitching(true);
    const wasPlaying = !playerState.paused;
    const targetTime = currentTimeRef.current;

    if (playerRef.current) {
      try { playerRef.current.pause(); } catch (e) { }
    }
    if (ytPlayerRef.current && ytPlayerRef.current.pauseVideo) {
      try { ytPlayerRef.current.pauseVideo(); } catch (e) { }
    }

    setUseNativeEmbed(val);
    isInitialLoad.current = false;


    // Handle seamless resumption and sync
    setTimeout(() => {
      if (val) {
        // Switching TO Native
        if (ytPlayerRef.current && ytPlayerRef.current.seekTo) {
          ytPlayerRef.current.seekTo(targetTime, true);
          if (wasPlaying) ytPlayerRef.current.playVideo();
          setIsSwitching(false);
        }
      } else {
        // Switching TO Archive
        if (playerRef.current) {
          try {
            // Safely set time - check if player is actually ready for commands
            if (playerRef.current.state) {
              playerRef.current.currentTime = targetTime;
              
              if (wasPlaying) {
                playerRef.current.play().catch((err) => {
                  console.warn("Archive play failed:", err);
                });
              }
            }
          } catch (e) {
            console.error("Vidstack sync error:", e);
          }
          setIsSwitching(false);
        } else {
          setIsSwitching(false);
        }
      }
    }, 200);
  };

  const videoParts = useMemo(() => {
    return (battle?.battle_youtube_parts || [])
      .sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0));
  }, [battle]);

  const activeVideoPart = videoParts[activeVideoIndex] || videoParts[0];
  const activeVideoRaw = activeVideoPart?.youtube_video;
  const activeVideo = Array.isArray(activeVideoRaw) ? activeVideoRaw[0] : activeVideoRaw;

  const currentProcessedLines = useMemo(() => {
    let lines = (activeVideoIndex === 0 && Array.isArray(processedLines)) ? processedLines : [];
    const rawYT = activeVideo?.youtube_video_transcriptions;
    const raw = Array.isArray(rawYT) ? rawYT[0] : rawYT;

    if (raw?.words && lines.length === 0) {
      try {
        const isYoutube = raw.words.some((w: any) => w.isLineBreak !== undefined);
        const dynamicLines = isYoutube 
          ? processYoutubeTranscriptionWords(raw.words) 
          : processTranscriptionWords(raw.words);
        if (dynamicLines.length > 0) {
          lines = dynamicLines;
        }
      } catch (e) {
        console.error("Error processing dynamic transcription:", e);
      }
    }
    return lines;
  }, [activeVideoIndex, processedLines, activeVideo]);

  const handleTimeUpdate = useCallback((time: number) => {
    currentTimeRef.current = time;
    setPlayerState(prev => ({
      ...prev,
      currentTime: time,
      // Only sync metadata from Vidstack if we are NOT in native mode
      ...(!useNativeEmbed && playerRef.current ? {
        duration: playerRef.current.duration,
        paused: playerRef.current.paused,
        muted: playerRef.current.muted,
        volume: playerRef.current.volume,
        isBuffering: playerRef.current.state?.waiting || false
      } : {})
    }));
  }, [useNativeEmbed]);

  useEffect(() => {
    return () => {
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch (e) { }
        ytPlayerRef.current = null;
      }
    };
  }, [activeTab, activeVideo?.youtube_id]);

  useEffect(() => {
    // Pre-load YouTube API if on watch tab
    if (activeTab === "watch" && !document.getElementById('youtube-api')) {
      const tag = document.createElement('script');
      tag.id = 'youtube-api';
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
    }

    if (activeTab !== "watch" || !activeVideo?.youtube_id) {
      return;
    }

    let interval: NodeJS.Timeout;

    const setupInterval = () => {
      if (interval) clearInterval(interval);
      interval = setInterval(() => {
        // ONLY sync time if Native mode is actually active
        if (useNativeEmbed && ytPlayerRef.current && ytPlayerRef.current.getCurrentTime) {
          try {
            const time = ytPlayerRef.current.getCurrentTime();
            if (time >= 0) setIsSwitching(false);
            handleTimeUpdate(time);
          } catch (e) { }
        }
      }, 200);
    };

    const initPlayer = () => {
      // @ts-ignore
      if (window.YT && window.YT.Player) {
        const element = document.getElementById('native-youtube-player');
        if (!element) return;

        if (ytPlayerRef.current) {
          // Player already exists, just restart sync
          setupInterval();
          return;
        }

        // @ts-ignore
        ytPlayerRef.current = new window.YT.Player('native-youtube-player', {
          videoId: activeVideo?.youtube_id,
          playerVars: {
            rel: 0,
            modestbranding: 1,
            enablejsapi: 1,
            origin: window.location.origin
          },
          events: {
            onReady: (event: any) => {
              const duration = event.target.getDuration();
              setPlayerState(prev => ({ ...prev, duration }));

              if (playerState.currentTime > 0) {
                event.target.seekTo(playerState.currentTime, true);
              }
              
              // Only autoplay on load if Native mode is the active mode
              if (isInitialLoad.current && useNativeEmbed) {
                event.target.playVideo();
                isInitialLoad.current = false;
              } else {
                event.target.pauseVideo();
              }

              setupInterval();
            },
            onStateChange: (event: any) => {
              // -1 = unstarted, 0 = ended, 1 = playing, 2 = paused, 3 = buffering, 5 = video cued
              const isBuffering = event.data === 3 || event.data === -1;
              setPlayerState(prev => ({
                ...prev,
                paused: event.data !== 1,
                isBuffering,
                duration: event.target.getDuration()
              }));
            }
          }
        });
      } else {
        setTimeout(initPlayer, 200);
      }
    };

    const timer = setTimeout(initPlayer, 500);

    return () => {
      clearTimeout(timer);
      if (interval) clearInterval(interval);
    };
  }, [activeTab, activeVideo?.youtube_id, handleTimeUpdate, useNativeEmbed]);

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

    if (teamList.length === 2 && judgments.length > 0) {
      const sides = teamList.map(t => t[0]?.team_side || "1").sort();
      return `${score[sides[0]] || 0} - ${score[sides[1]] || 0}`;
    }
    return null;
  }, [judgments, teamList]);

  const matchupString = useMemo(() => {
    return teamList.map(team => team.map((p: any) => p.billed_as || p.emcee?.stage_name || "Unknown").join(" / ")).join(" vs ");
  }, [teamList]);

  const matchupTitle = useMemo(() => {
    return (
      <>
        {teamList.map((team, tIdx) => (
          <span key={tIdx}>
            {team.map((p: any, pIdx: number) => (
              <span key={p.id || pIdx}>
                <span className="whitespace-nowrap">{p.billed_as || p.emcee?.stage_name || "Unknown"}</span>
                {pIdx < team.length - 1 && (
                  <>
                    {" "}
                    <span className="text-muted-foreground/60 font-light">/</span>
                    {" "}
                  </>
                )}
              </span>
            ))}
            {tIdx < teamList.length - 1 && (
              <>
                {" "}
                <span className="text-muted-foreground/60 font-medium italic lowercase">vs</span>
                {" "}
              </>
            )}
          </span>
        ))}
      </>
    );
  }, [teamList]);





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

  const activeLineIndex = useMemo(() => {
    if (currentProcessedLines.length === 0) return -1;
    const ms = playerState.currentTime * 1000;
    return currentProcessedLines.findIndex((line: any) =>
      ms >= line.start && ms <= line.end
    );
  }, [currentProcessedLines, playerState.currentTime]);

  const feedRef = useRef<HTMLDivElement>(null);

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

  const isUploaded = videoParts.length > 0;
  const hasJudgments = judgments.length > 0;

  const tabs = [
    { id: "overview", label: "Overview", icon: AlignLeft },
    { id: "intel", label: "Intel", icon: Info },
    ...(isUploaded ? [{ id: "watch", label: "Watch", icon: SquarePlay }] : []),
  ];

  const winnerDisplay = useMemo(() => {
    const winnersArray = Array.isArray(battle.winner) ? battle.winner : (battle.winner ? [battle.winner] : []);
    if (winnersArray.includes("Draw")) return "Draw";
    if (winnersArray.includes("Unjudged")) return "Unjudged";
    if (winnersArray.length > 0) {
      const participants = battle.battle_participants || [];
      const winners = participants.filter((p: any) => winnersArray.includes(p.team_side) && !p.is_unofficial);
      if (winners.length > 0) {
        return winners.map((w: any) => w.billed_as || w.emcee?.stage_name || "Unknown").join(" / ");
      }
    }
    return scoreDisplay ? "Draw" : "Unjudged";
  }, [battle.winner, battle.battle_participants, scoreDisplay]);

  const posterStoragePath = battle.poster?.storage_path 
                 || battle.event?.poster?.storage_path 
                 || battle.event?.organization?.logo?.storage_path;

  const posterSrc = posterStoragePath 
    ? `https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${posterStoragePath}`
    : (battle.poster?.public_url || battle.event?.poster?.public_url || battle.event?.organization?.logo?.public_url);

  const formattedScoreDisplay = useMemo(() => {
    if (!scoreDisplay) return null;
    const scores = scoreDisplay.match(/\d+/g)?.map(Number) || [0, 0];
    return `${Math.max(scores[0] || 0, scores[1] || 0)}-${Math.min(scores[0] || 0, scores[1] || 0)}`;
  }, [scoreDisplay]);

  const getNaturalSynopsis = () => {
    const isPromo = battle.is_promo;
    const isTryout = battle.is_tryout;
    const winnersArray = Array.isArray(battle.winner) ? battle.winner : (battle.winner ? [battle.winner] : []);
    
    // Check if battle explicitly has a No Show winner OR any participant is marked unofficial
    const isNoShowWinner = winnersArray.includes("No Show");
    const hasUnofficial = battle.battle_participants?.some((p: any) => p.is_unofficial);
    const isNoShow = isNoShowWinner || hasUnofficial;
    const totalViews = (battle.battle_youtube_parts || []).reduce((acc: number, p: any) => acc + (p.youtube_video?.view_count || 0), 0);
    const isViral = totalViews > 1000000;
    const isClassic = battle.effective_date && (new Date().getFullYear() - new Date(battle.effective_date).getFullYear()) >= 10;
    const language = battle.primary_language ? battle.primary_language : "";
    const format = battle.match_format ? formatMatchFormat(battle.match_format) : "1v1";
    const vocal = battle.vocal_format ? ` (${battle.vocal_format.replace('_', ' ').toLowerCase()})` : "";

    const adjectives = [
      isClassic ? "classic" : "",
      isViral ? "viral" : "",
      isPromo ? "promotional" : "",
      isTryout ? "tryout" : "",
      language,
      format
    ].filter(Boolean).join(" ");

    const league = battle.event?.organization?.name;
    const event = battle.event?.event_name;
    const venue = battle.event?.venue_name;
    const locationStr = league && event ? ` at ${league}'s ${event}` : (event ? ` at ${event}` : "");
    const venueStr = venue ? `, held at ${venue}` : "";
    
    const eventDate = battle.event?.date ? new Date(battle.event.date) : null;
    const isUpcoming = eventDate ? eventDate > new Date() : false;
    
    const dateStr = eventDate 
      ? (isUpcoming ? " scheduled for " : " on ") + eventDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) 
      : "";

    const tournament = battle.tournament;
    const division = battle.division;
    let tournamentStr = "";
    if (tournament) {
      const stage = battle.tournament_stage ? `${battle.tournament_stage} matchup` : "matchup";
      const tournamentYearStr = tournament.year && !tournament.name.includes(String(tournament.year)) ? ` ${tournament.year}` : "";
      tournamentStr = ` This was a ${stage} in the ${tournament.name}${tournamentYearStr} tournament`;
      if (division) {
        tournamentStr += ` (${division.name} Division)`;
      }
      tournamentStr += ".";
    } else if (division) {
      tournamentStr = ` This was a ${division.name} Division matchup.`;
    }

    const formatNamesList = (names: string[]) => {
      if (!names || names.length === 0) return "";
      if (names.length === 1) return names[0];
      if (names.length === 2) return `${names[0]} and ${names[1]}`;
      return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
    };

    // Filter out unofficial participants for the narrative text
    const officialTeamList = teamList.map((t: any) => t.filter((p: any) => !p.is_unofficial));
    const teamNamesLists = officialTeamList.map((t: any) => t.map((p: any) => p.billed_as || p.emcee?.stage_name || "Unknown"));
    
    let formattedMatchup = "";
    if (teamNamesLists.length === 2) {
      const hasMultiple = teamNamesLists.some((t: any) => t.length > 1);
      const formattedSides = teamNamesLists.map((t: any) => formatNamesList(t));
      formattedMatchup = formattedSides.join(hasMultiple ? ", and " : " and ");
    } else {
      formattedMatchup = formatNamesList(teamNamesLists.map((t: any) => formatNamesList(t)));
    }

    let decisionText = "";
    if (scoreDisplay) {
      const scores = scoreDisplay.match(/\d+/g)?.map(Number) || [0, 0];
      const score1 = scores[0] || 0;
      const score2 = scores[1] || 0;
      const higherScore = Math.max(score1, score2);
      const lowerScore = Math.min(score1, score2);
      const formattedScore = `${higherScore}-${lowerScore}`;

      if (lowerScore === 0) decisionText = ` in a unanimous ${formattedScore} decision`;
      else if (higherScore === lowerScore) decisionText = ` in a ${formattedScore} tie`;
      else decisionText = ` by a ${formattedScore} split decision`;
    }

    if (isUpcoming) {
      return (
        <>An upcoming {adjectives} rap battle between <span className="font-semibold text-foreground">{formattedMatchup}</span>{vocal}{locationStr}{venueStr}{dateStr}.{tournamentStr}</>
      );
    }

    if (!winnerDisplay || winnerDisplay === "Unjudged") {
      return (
        <>The {adjectives} rap battle between <span className="font-semibold text-foreground">{formattedMatchup}</span>{vocal}{locationStr}{venueStr}{dateStr}.{tournamentStr}</>
      );
    }

    if (winnerDisplay === "Draw") {
      let drawText = "";
      if (scoreDisplay) drawText = ` resulting in a ${scoreDisplay} tie`;
      return (
        <><span className="font-semibold text-foreground">A Draw</span> between <span className="font-semibold text-foreground">{formattedMatchup}</span>{drawText} in a {adjectives} rap battle{vocal}{locationStr}{venueStr}{dateStr}.{tournamentStr}</>
      );
    }

    const allEmceesNames = teamNamesLists.flat();
    const winners = winnerDisplay.split(" / ");
    const losers = allEmceesNames.filter((name: string) => !winners.includes(name));

    if (winners.length > 0 && losers.length > 0) {
      if (isNoShow) {
        return (
          <><span className="font-semibold text-foreground">{formatNamesList(winners)}</span> won by default (no-show) against <span className="font-semibold text-foreground">{formatNamesList(losers)}</span> in a {adjectives} rap battle{vocal}{locationStr}{venueStr}{dateStr}.{tournamentStr}</>
        );
      }
      return (
        <><span className="font-semibold text-foreground">{formatNamesList(winners)}</span> defeated <span className="font-semibold text-foreground">{formatNamesList(losers)}</span>{decisionText} in a {adjectives} rap battle{vocal}{locationStr}{venueStr}{dateStr}.{tournamentStr}</>
      );
    }

    return (
      <>The {adjectives} rap battle between <span className="font-semibold text-foreground">{formattedMatchup}</span>{vocal}{locationStr}{venueStr}{dateStr}.{tournamentStr}</>
    );
  };

  const trimmedPosterSrc = useTrimmedImage(posterSrc);
  const trimmedHeroThumbnail = useTrimmedImage(computedHeroThumbnail);

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background">
      <BattleBackdrop 
        heroThumbnail={computedHeroThumbnail}
        heroThumbnailFallback={computedHeroThumbnailFallback}
      />

      <main className="w-full max-w-7xl mx-auto px-4 sm:px-8 relative z-10 pt-[25vh] md:pt-[375px] pb-12 transition-all duration-300">
        <div className="flex flex-col md:flex-row gap-6 md:gap-8">
          
          {/* Left Column: Poster & Quick Stats */}
          <div className="w-full md:w-[230px] shrink-0 flex flex-col gap-4 md:sticky md:top-24 self-start">
            <div className={cn(
              "relative w-full bg-card border border-border rounded-none flex items-center justify-center overflow-hidden shadow-2xl z-20",
              (!trimmedPosterSrc && !trimmedHeroThumbnail) && "aspect-[4/5]"
            )}>
               {trimmedPosterSrc ? (
                 <img 
                   src={trimmedPosterSrc} 
                   alt="Battle Event Poster" 
                   className="w-full h-auto block" 
                 />
               ) : trimmedHeroThumbnail ? (
                 <img 
                   src={trimmedHeroThumbnail} 
                   alt="Battle Thumbnail" 
                   className="w-full h-auto block" 
                 />
               ) : (
                 <Calendar className="size-10 text-muted-foreground" />
               )}
            </div>
            
             {!isUpcoming && (
               <div className="grid grid-cols-2 gap-3 mt-4">
                 {!primaryVideo ? (
                   <div className="bg-card/40 border border-border/30 rounded-md p-4 col-span-2 flex flex-col items-center justify-center gap-1.5 text-center">
                     <Clock className="w-5 h-5 text-amber-500/80 animate-pulse" />
                     <span className="text-xs uppercase tracking-wider text-muted-foreground/60 font-bold">
                       {isUpcoming ? "Upcoming Battle" : "Video Pending"}
                     </span>
                     <span className="text-[10px] text-muted-foreground/80 max-w-[180px] mt-1 leading-relaxed">
                       {isUpcoming 
                         ? "Event scheduled. Ticking live countdown is active on this page." 
                         : "The battle has occurred but the video is not yet released."}
                     </span>
                   </div>
                 ) : (
                   <>
                     <div className={cn(
                       "bg-card/40 border border-border/30 rounded-md p-3 flex flex-col items-center justify-center gap-1",
                       !(() => {
                          const totalDuration = battle.battle_youtube_parts?.reduce((sum: number, p: any) => sum + (p.youtube_video?.duration_seconds || 0), 0) || 0;
                          return totalDuration > 0;
                       })() && "col-span-2"
                     )}>
                       <Eye className="w-4 h-4 text-muted-foreground/60" />
                       <span className="text-xl font-black text-foreground tracking-tight">
                         {(() => {
                           const views = battle.view_count || 0;
                           if (views >= 1000000) {
                             return `${(views / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
                           }
                           if (views >= 1000) {
                             return `${(views / 1000).toFixed(0)}K`;
                           }
                           return String(views);
                         })()}
                       </span>
                       <span className="text-[9px] uppercase tracking-wider text-muted-foreground/60 font-medium">Views</span>
                     </div>
                     
                     {(() => {
                        const totalDuration = battle.battle_youtube_parts?.reduce((sum: number, p: any) => sum + (p.youtube_video?.duration_seconds || 0), 0) || 0;
                        if (totalDuration > 0) {
                          const mins = Math.floor(totalDuration / 60);
                          return (
                             <div className="bg-card/40 border border-border/30 rounded-md p-3 flex flex-col items-center justify-center gap-1">
                                <Clock className="w-4 h-4 text-muted-foreground/60" />
                                <span className="text-xl font-black text-foreground tracking-tight">{mins}m</span>
                                <span className="text-[9px] uppercase tracking-wider text-muted-foreground/60 font-medium">Duration</span>
                             </div>
                          );
                        }
                        return null;
                     })()}
                   </>
                 )}

                 {(battle.event?.date || battle.effective_date) && (
                   <div className="bg-card/40 border border-border/30 rounded-md p-3 col-span-2 flex items-center justify-between gap-3 px-4">
                     <div className="flex items-center gap-2">
                       <Calendar className="w-4 h-4 text-muted-foreground/60 shrink-0" />
                       <span className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-bold">Held</span>
                     </div>
                     <span className="text-xs font-black text-foreground tracking-tight">
                        {new Date(battle.event?.date || battle.effective_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                     </span>
                   </div>
                 )}

                 {battle.youtube_published_at && (
                   <div className="bg-card/40 border border-border/30 rounded-md p-3 col-span-2 flex items-center justify-between gap-3 px-4">
                     <div className="flex items-center gap-2">
                       <Video className="w-4 h-4 text-muted-foreground/60 shrink-0" />
                       <span className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-bold">Released</span>
                     </div>
                     <span className="text-xs font-black text-foreground tracking-tight">
                        {new Date(battle.youtube_published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                     </span>
                   </div>
                 )}
               </div>
             )}

             <div className="flex flex-wrap justify-center gap-2 mt-4">
                  {battle.match_format && (
                    <span className="bg-muted/40 text-muted-foreground border border-border/30 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider">
                      {formatMatchFormat(battle.match_format)}
                    </span>
                  )}
                  {battle.vocal_format && (
                    <span className="bg-muted/40 text-muted-foreground border border-border/30 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider">
                      {battle.vocal_format.replace('_', ' ')}
                    </span>
                  )}
                  {battle.primary_language && (
                    <span className="bg-muted/40 text-muted-foreground border border-border/30 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider">
                      {battle.primary_language}
                    </span>
                  )}
                  {battle.tournament && (
                    <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider">
                      Tournament
                    </span>
                  )}
                  {battle.is_promo && (
                    <span className="bg-red-500/10 text-red-400 border border-red-500/20 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider">
                      Promo
                    </span>
                  )}
                  {battle.is_tryout && (
                    <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider">
                      Tryout
                    </span>
                  )}
             </div>

             {primaryVideo ? (
               <button
                 onClick={() => changeTab("watch")}
                 className="w-full mt-4 flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 px-4 rounded-md text-[10px] uppercase tracking-wider transition-colors shadow-lg shadow-red-600/10"
               >
                 <Play className="w-3 h-3 fill-current" />
                 Watch Battle
               </button>
             ) : (
               <div className="w-full mt-4 flex items-center justify-center gap-2 bg-muted/20 border border-border/30 text-muted-foreground/50 py-2.5 px-4 rounded-md text-[10px] uppercase tracking-wider font-semibold cursor-not-allowed select-none">
                 <Play className="w-3 h-3 fill-current" />
                 {isUpcoming ? "Video Unreleased" : "Video Pending"}
               </div>
             )}
          </div>

          {/* Right Column: Main Info & Tabs */}
          <div className="flex-1 flex flex-col z-10">
            
            {/* Header Row */}
            <div className="mb-6 leading-[1.4] md:leading-[1.4]">
               <h1 className="inline text-3xl md:text-4xl font-black text-foreground tracking-tighter shadow-black/50 drop-shadow-md mr-3">
                 {matchupTitle}
               </h1>
               {" "}
               <span className="inline-block text-sm md:text-base font-normal text-muted-foreground hover:text-foreground transition-colors border-b border-border hover:border-foreground cursor-pointer mr-3 align-baseline">
                 {new Date(battle.effective_date || battle.created_at).getFullYear()}
               </span>
               {" "}
               <span className="inline-block text-sm md:text-base font-normal text-muted-foreground align-baseline">
                 Produced by <span className="text-foreground">
                   {battle.event?.organization ? (
                     <Link href={`/leagues/${battle.event.organization.slug}`} className="hover:text-foreground transition-colors border-b border-muted-foreground/30 hover:border-foreground">{battle.event.organization.name}</Link>
                   ) : "Independent"}
                 </span>
               </span>
            </div>

            {/* Body Split */}
            <div className="flex flex-col lg:flex-row gap-8">
              {/* Left Side: Synopsis, Tabs & Content */}
              <div className="flex-1 min-w-0">
                {/* Synopsis Row */}
                <p className="text-sm md:text-base text-muted-foreground leading-relaxed max-w-3xl mb-8">
                  {getNaturalSynopsis()}
                </p>

                {isUpcoming && battle?.event?.date && (
                  <div className="mb-8 p-5 bg-amber-500 border border-amber-600 rounded-lg max-w-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg shadow-amber-500/15 text-neutral-950">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-black/10 flex items-center justify-center shrink-0">
                        <Clock className="w-5 h-5 text-neutral-950 animate-pulse" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black uppercase tracking-wider text-neutral-950">Upcoming Matchup</h3>
                        <p className="text-xs text-neutral-900/80 mt-0.5">
                          Scheduled to take place on {new Date(battle.event.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-start sm:justify-end shrink-0">
                      <CountdownTimer targetDate={battle.event.date} className="text-neutral-950" />
                    </div>
                  </div>
                )}

                 <BattleTabs tabs={tabs} activeTab={activeTab} changeTab={changeTab} />
                 <div className="transition-all duration-300 ease-in-out">
                    {activeTab === "overview" && (
                      <OverviewTab
                        battle={battle}
                        teamList={teamList}
                        matchupString={matchupString}
                        scoreDisplay={formattedScoreDisplay}
                        hasJudgments={hasJudgments}
                        winnerDisplay={winnerDisplay}
                        judgments={judgments}
                        judgeStats={judgeStats}
                      />
                    )}

                    {activeTab === "watch" && (
                      <WatchTab 
                        battle={battle}
                        activeVideo={activeVideo}
                        videoParts={videoParts}
                        activeVideoIndex={activeVideoIndex}
                        setActiveVideoIndex={setActiveVideoIndex}
                        useNativeEmbed={useNativeEmbed}
                        toggleNativeEmbed={toggleNativeEmbed}
                        playerRef={playerRef}
                        ytPlayerRef={ytPlayerRef}
                        playerState={playerState}
                        handleTimeUpdate={handleTimeUpdate}
                        showFeedback={showFeedback}
                        setShowFeedback={setShowFeedback}
                        isImmersionMode={isImmersionMode}
                        setIsImmersionMode={setIsImmersionMode}
                        isWordSyncEnabled={isWordSyncEnabled}
                        setIsWordSyncEnabled={setIsWordSyncEnabled}
                        currentProcessedLines={currentProcessedLines}
                        activeLineIndex={activeLineIndex}
                        feedRef={feedRef}
                        volumeSliderRef={volumeSliderCallback}
                        progressSliderRef={progressSliderRef}
                        isDraggingVolume={isDraggingVolume}
                        setIsDraggingVolume={setIsDraggingVolume}
                        isDraggingProgress={isDraggingProgress}
                        setIsDraggingProgress={setIsDraggingProgress}
                        handleVolumeChange={handleVolumeChange}
                        handleProgressChange={handleProgressChange}
                        isSwitching={isSwitching}
                        setIsSwitching={setIsSwitching}
                      />
                    )}

                    {activeTab === "intel" && (
                      <IntelTab 
                        battle={battle}
                        orgStats={initialOrgStats}
                        primaryVideo={primaryVideo}
                        teamList={teamList}
                      />
                    )}
                 </div>
              </div>

              {/* Right Side: Activity/Meta Sidebar */}
              <div className="w-full lg:w-[230px] shrink-0 flex flex-col gap-8 lg:sticky lg:top-24 self-start">
                 
                 {/* Rating Form Card */}
                 <RatingSidebarCard />



              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
