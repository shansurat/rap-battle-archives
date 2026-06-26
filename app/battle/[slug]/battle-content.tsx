"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Info, SquarePlay, SquareUser, ListChecks, Calendar, AppStarIcon } from "@/components/ui/icons";
import { type MediaPlayerInstance } from "@vidstack/react";
import { cn, formatMatchFormat } from "@/lib/utils";
import useSWR from "swr";
import { createClient } from "@/lib/supabase/client";
import { processTranscriptionWords, processYoutubeTranscriptionWords } from "@/lib/utils/transcription";
import Link from "next/link";
import { Eye, Heart, Clock as LucideClock, AlignLeft } from "lucide-react";

// Sub-components
import { BattleBackdrop } from "./components/BattleBackdrop";
import { BattleTabs } from "./components/BattleTabs";
import { OverviewTab } from "./components/OverviewTab";
import { WatchTab } from "./components/WatchTab";
import { IntelTab } from "./components/IntelTab";
import { EmceesTab } from "./components/EmceesTab";

import { JudgementTab } from "./components/JudgementTab";
import { PlayerState, OrgStats } from "./components/types";

function RatingWidget() {
  const [hoveredRating, setHoveredRating] = useState(0);

  return (
    <div className="flex flex-col items-center justify-center gap-1.5 p-3 border-b border-border/50 hover:bg-muted transition-colors">
      <span className="font-medium tracking-wide text-[10px] text-muted-foreground transition-colors">Rate</span>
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
              <div key={star} className="relative w-5 h-5">
                <AppStarIcon variant="filled" className={`w-5 h-5 absolute inset-0 transition-colors ${isFull ? 'text-foreground' : 'text-muted-foreground/20'}`} />
                {isHalf && (
                  <AppStarIcon variant="filled" className="w-5 h-5 absolute inset-0 text-foreground transition-colors" style={{ clipPath: 'inset(0 50% 0 0)' }} />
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
        event:event_id(id, event_name, slug, city, country, date, poster_id, poster:poster_id(*), organization:organization_id(id, name, slug, logo_id, logo:logo_id(*), description, year_established, founder)),
        tournament_battles(stage, tournament:tournaments(id, name, slug, year, logo_id, logo:logo_id(*), series:series_id(id, name, slug))),
        division:division_id(id, name, slug),
        host:host_id(id, stage_name, slug),
        battle_participants(
          id,
          team_side,
          billed_as,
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

    if (teamList.length === 2) {
      const sides = teamList.map(t => t[0]?.team_side || "1").sort();
      return `${score[sides[0]] || 0} - ${score[sides[1]] || 0}`;
    }
    return null;
  }, [judgments, teamList]);

  const matchupString = useMemo(() => {
    return teamList.map(team => team.map((p: any) => p.emcee?.stage_name || p.billed_as || "Unknown").join(" / ")).join(" vs ");
  }, [teamList]);

  const matchupTitle = useMemo(() => {
    return (
      <span className="inline-flex items-center flex-wrap gap-x-2 gap-y-1">
        {teamList.map((team, tIdx) => (
          <span key={tIdx} className="inline-flex items-center flex-wrap gap-x-2">
            {team.map((p: any, pIdx: number) => (
              <span key={p.id || pIdx} className="inline-flex items-center gap-x-2">
                <span>{p.emcee?.stage_name || p.billed_as || "Unknown"}</span>
                {pIdx < team.length - 1 && <span className="text-muted-foreground/60 font-light mx-0.5">/</span>}
              </span>
            ))}
            {tIdx < teamList.length - 1 && <span className="text-muted-foreground/60 font-medium italic lowercase mx-1">vs</span>}
          </span>
        ))}
      </span>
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
    { id: "emcees", label: "Emcees", icon: SquareUser },
    ...(hasJudgments ? [{ id: "judgement", label: "Judgement", icon: ListChecks }] : []),
  ];

  const winnerDisplay = useMemo(() => {
    const winnersArray = Array.isArray(battle.winner) ? battle.winner : (battle.winner ? [battle.winner] : []);
    if (winnersArray.includes("Draw")) return "Draw";
    if (winnersArray.includes("Unjudged")) return "Unjudged";
    if (winnersArray.length > 0) {
      const participants = battle.battle_participants || [];
      const winners = participants.filter((p: any) => winnersArray.includes(p.team_side));
      if (winners.length > 0) {
        return winners.map((w: any) => w.emcee?.stage_name || w.billed_as || "Unknown").join(" / ");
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

  return (
    <div className="flex flex-col min-h-[100dvh] bg-black">
      <BattleBackdrop 
        heroThumbnail={heroThumbnail}
        heroThumbnailFallback={heroThumbnailFallback}
      />

      <main className="w-full max-w-7xl mx-auto px-4 sm:px-8 relative z-10 pt-[30vh] md:pt-[400px] pb-12 transition-all duration-300">
        <div className="flex flex-col md:flex-row gap-6 md:gap-8">
          
          {/* Left Column: Poster & Quick Stats */}
          <div className="w-full md:w-[230px] shrink-0 flex flex-col gap-4">
            <div className="aspect-[4/5] w-full bg-card border border-border rounded-none flex items-center justify-center overflow-hidden shadow-2xl z-20">
               {posterSrc ? (
                 <img src={posterSrc} className="w-full h-full object-cover" />
               ) : heroThumbnail ? (
                 <img src={heroThumbnail} className="w-full h-full object-cover" />
               ) : (
                 <Calendar className="size-10 text-muted-foreground" />
               )}
            </div>
            
            <div className="flex flex-col gap-0 text-xs font-semibold text-muted-foreground mt-2 px-2">
               <div className="flex justify-between py-1 border-b border-border/50">
                 <span>Views</span>
                 <span className="text-card-foreground">{(battle.view_count || 0).toLocaleString()}</span>
               </div>
               <div className="flex justify-between py-1 border-b border-border/50">
                 <span>Date</span>
                 <span className="text-card-foreground">
                    {battle.event?.date ? new Date(battle.event.date).toLocaleDateString() : (battle.youtube_published_at ? new Date(battle.youtube_published_at).toLocaleDateString() : "Unknown")}
                 </span>
               </div>
           </div>
          </div>

          {/* Right Column: Main Info & Tabs */}
          <div className="flex-1 flex flex-col z-10">
            
            {/* Header Row */}
            <div className="flex flex-wrap items-baseline gap-x-3 mb-6">
               <h1 className="text-3xl md:text-4xl font-black text-foreground tracking-tighter leading-none shadow-black/50 drop-shadow-md mr-1">{matchupTitle}</h1>
               <div>
                 <span className="text-sm md:text-base font-normal text-muted-foreground hover:text-foreground transition-colors border-b border-border hover:border-foreground cursor-pointer">
                   {new Date(battle.effective_date || battle.created_at).getFullYear()}
                 </span>
               </div>
               <div className="text-sm md:text-base font-normal text-muted-foreground ml-1">
                 Produced by <span className="text-foreground">
                   {battle.event?.organization ? (
                     <Link href={`/leagues/${battle.event.organization.slug}`} className="hover:text-foreground transition-colors border-b border-muted-foreground/30 hover:border-foreground">{battle.event.organization.name}</Link>
                   ) : "Independent"}
                 </span>
               </div>
            </div>

            {/* Body Split */}
            <div className="flex flex-col lg:flex-row gap-8">
              {/* Left Side: Tabs & Content */}
              <div className="flex-1 min-w-0">
                 <BattleTabs tabs={tabs} activeTab={activeTab} changeTab={changeTab} />
                 <div className="transition-all duration-300 ease-in-out">
                    {activeTab === "overview" && (
                      <OverviewTab
                        battle={battle}
                        teamList={teamList}
                        matchupString={matchupString}
                        scoreDisplay={scoreDisplay}
                        hasJudgments={hasJudgments}
                        winnerDisplay={winnerDisplay}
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

                    {activeTab === "emcees" && (
                      <EmceesTab teamList={teamList} winner={battle.winner} />
                    )}

                    {activeTab === "judgement" && (
                      <JudgementTab 
                        scoreDisplay={scoreDisplay}
                        judgments={judgments}
                        battle={battle}
                        judgeStats={judgeStats}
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
              <div className="w-full lg:w-[230px] shrink-0 flex flex-col gap-8">
                 
                 {/* Rating Form Placeholder */}
                 <div className="bg-card border border-border/50 rounded-none flex flex-col text-card-foreground text-xs shadow-md">
                   {/* Top Icons */}
                   <div className="grid grid-cols-3 border-b border-border/50">
                     <button className="flex flex-col justify-center items-center gap-1.5 py-3 hover:bg-muted transition-colors group">
                        <Eye className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                        <span className="text-[10px] text-muted-foreground group-hover:text-foreground font-medium tracking-wide">Watch</span>
                     </button>
                     <button className="flex flex-col justify-center items-center gap-1.5 py-3 border-x border-border/50 hover:bg-muted transition-colors group">
                        <Heart className="w-5 h-5 text-muted-foreground group-hover:text-red-500 transition-colors" />
                        <span className="text-[10px] text-muted-foreground group-hover:text-foreground font-medium tracking-wide">Like</span>
                     </button>
                     <button className="flex flex-col justify-center items-center gap-1.5 py-3 hover:bg-muted transition-colors group">
                        <LucideClock className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                        <span className="text-[10px] text-muted-foreground group-hover:text-foreground font-medium tracking-wide">Watchlist</span>
                     </button>
                   </div>
                   
                   {/* Rate Row */}
                   <RatingWidget />
                   
                   {/* Review / Log */}
                   <button className="w-full text-center p-3 hover:bg-muted hover:text-foreground transition-colors text-muted-foreground font-medium tracking-wide border-b border-border/50">
                     Review or log...
                   </button>
                   
                   {/* Add to list */}
                   <button className="w-full text-center p-3 hover:bg-muted hover:text-foreground transition-colors text-muted-foreground font-medium tracking-wide border-b border-border/50">
                     Add to list...
                   </button>
                   
                   {/* Share */}
                   <button className="w-full text-center p-3 hover:bg-muted hover:text-foreground transition-colors text-muted-foreground font-medium tracking-wide">
                     Share...
                   </button>
                 </div>
                 {/* Winner/Score */}
                 <div className="flex flex-col gap-3">
                   <div className="flex items-center gap-2 border-b border-border pb-2">
                     <h3 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">Results</h3>
                   </div>
                   <div className="text-sm font-bold text-card-foreground">
                      {scoreDisplay ? `Score: ${scoreDisplay}` : (winnerDisplay || "Unjudged")}
                   </div>
                 </div>
                 {/* Transcription */}
                 <div className="flex flex-col gap-3">
                   <div className="flex items-center gap-2 border-b border-border pb-2">
                     <h3 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">Transcription</h3>
                   </div>
                   <div className="flex items-center gap-2 text-sm font-bold text-card-foreground">
                      <div className={cn("w-1.5 h-1.5 rounded-none", (transcriptions.length > 0 || rawTranscription) ? "bg-green-500" : "bg-muted")} />
                      {(transcriptions.length > 0 || rawTranscription) ? "Available" : "Pending"}
                   </div>
                 </div>
                 {/* Metadata */}
                 <div className="flex flex-col gap-3">
                   <div className="flex items-center gap-2 border-b border-border pb-2">
                     <h3 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">Details</h3>
                   </div>
                   <ul className="flex flex-col gap-2 text-sm font-medium text-muted-foreground">
                      <li className="flex justify-between items-start gap-4">
                        <span className="text-muted-foreground">Format</span> 
                        <span className="text-card-foreground text-right">{battle.match_format ? formatMatchFormat(battle.match_format) : "Standard"}</span>
                      </li>
                      {battle.tournament && (
                        <li className="flex justify-between items-start gap-4">
                          <span className="text-muted-foreground">Tournament</span> 
                          <span className="text-card-foreground text-right max-w-[120px] line-clamp-2" title={battle.tournament.name}>{battle.tournament.name}</span>
                        </li>
                      )}
                   </ul>
                 </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
