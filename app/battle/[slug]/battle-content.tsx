"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Info, SquarePlay, SquareUser, ListChecks, Calendar, AppStarIcon, AppLiveIcon, AppOnlineIcon, AppHeartIcon, AppWatchlistIcon, Clock, Eye, Play, Video, MoreHorizontal } from "@/components/ui/icons";
import { cn, formatMatchFormat, getStorageUrl } from "@/lib/utils";
import { resolveEventOrganizers, formatOrganizersLabel } from "@/lib/utils/event-organizers";
import useSWR from "swr";
import { createClient } from "@/lib/supabase/client";
import { processTranscriptionWords, processYoutubeTranscriptionWords } from "@/lib/utils/transcription";
import Link from "next/link";
import Image from "next/image";
import { AlignLeft, User } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

// Sub-components
import { BattleBackdrop } from "./components/BattleBackdrop";
import { BattleTabs } from "./components/BattleTabs";
import { OverviewTab } from "./components/OverviewTab";
import { WatchTab } from "./components/WatchTab";
import { PostersTab } from "./components/PostersTab";
import { IntelTab } from "./components/IntelTab";
import { PlayerState, OrgStats } from "./components/types";
import { RatingSidebarCard } from "./components/rating-widget";
import { ImageLightbox, LightboxItem } from "@/components/ui/image-lightbox";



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
  orgStats: initialOrgStats = { battles: 0, events: 0, tournaments: 0 },
  user
}: any) {
  const supabase = createClient();
  const { data: battle } = useSWR(`battle-${initialBattle.slug}`, async () => {
    const { data } = await supabase
      .from("battles")
      .select(`
        *,
        poster:poster_id(*),
        battle_posters(id, image_id, is_main, sort_order, image:images!image_id(*)),
        cover_image:cover_image_id(*),
        event:event_id(id, event_name, slug, city, country, venue_name, date, poster_id, poster:poster_id(*), logo_id, logo:logo_id(*), parent_event:parent_event_id(id, event_name, venue_name, city, country, poster_id, poster:poster_id(*), logo_id, logo:logo_id(*)), organization:organization_id(id, name, slug, logo_id, logo:logo_id(*), description, year_established, founder), event_organizations(organization_id, is_primary, sort_order, organization:organization_id(id, name, slug, logo_id, logo:logo_id(*), description, year_established, founder))),
        tournament_battles(stage, tournament:tournaments(id, name, slug, year, logo_id, logo:logo_id(*), series:series_id(id, name, slug))),
        division:division_id(id, name, slug),
        host:host_id(id, stage_name, slug),
        battle_participants(
          id,
          team_side,
          billed_as,
          guest_name,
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
            updated_at,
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

      const rawPosters = Array.isArray(data.battle_posters) ? data.battle_posters : [];
      data.posters = rawPosters
        .map((bp: any) => {
          const img = Array.isArray(bp.image) ? bp.image[0] : bp.image;
          if (!img) return null;
          return {
            id: bp.id,
            image_id: bp.image_id,
            is_main: Boolean(bp.is_main),
            sort_order: Number(bp.sort_order) || 0,
            public_url: img.public_url,
            storage_path: img.storage_path,
            alt_text: img.alt_text,
            caption: img.caption,
            credit: img.credit,
            source_url: img.source_url,
          };
        })
        .filter(Boolean)
        .sort((a: any, b: any) => a.sort_order - b.sort_order);

      if (data.posters.length === 0 && data.poster) {
        data.posters = [{
          public_url: data.poster.public_url,
          storage_path: data.poster.storage_path,
          alt_text: data.poster.alt_text,
          caption: data.poster.caption,
          credit: data.poster.credit,
          source_url: data.poster.source_url,
          is_main: true,
          sort_order: 0,
        }];
      }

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
  const [isSwitching, setIsSwitching] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setIsImmersionMode(true);
      setIsWordSyncEnabled(true);
    }
  }, []);

  const isInitialLoad = useRef(true);
  const currentTimeRef = useRef(0);

  const [activeTab, setActiveTab] = useState("overview");
  const [judgeStats, setJudgeStats] = useState<Record<string, { fought: number; judged: number }>>({});
  const [emceeLeagueStats, setEmceeLeagueStats] = useState<Record<string, number>>({});
  const [emceeOverallStats, setEmceeOverallStats] = useState<Record<string, number>>({});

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
      currentTime: time
    }));
  }, []);

  useEffect(() => {
    return () => {
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch (e) { }
        ytPlayerRef.current = null;
      }
    };
  }, [activeTab, activeVideo?.youtube_id]);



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

  const eventOrganizers = useMemo(() => resolveEventOrganizers(battle?.event), [battle?.event]);
  const eventOrganizerIds = useMemo(() => eventOrganizers.map((o) => o.id), [eventOrganizers]);
  const organizersLabel = useMemo(() => formatOrganizersLabel(eventOrganizers), [eventOrganizers]);

  useEffect(() => {
    if (!battle || eventOrganizerIds.length === 0 || !teamList) return;
    
    const emceeIds = teamList.flat().map((p: any) => p.emcee?.id).filter(Boolean);
    if (emceeIds.length === 0) return;
    
    const currentDateStr = battle.event?.date || battle.created_at;
    const currentDate = new Date(typeof currentDateStr === 'string' ? currentDateStr.replace(" ", "T") : currentDateStr);

    const fetchLeagueStats = async () => {
      try {
        const { data, error } = await supabase
          .from("battle_participants")
          .select(`
            emcee_id,
            battle:battle_id (
              id,
              is_tryout,
              created_at,
              event:event_id (
                date,
                organization_id,
                event_organizations(organization_id),
                parent_event:parent_event_id (
                  organization_id,
                  event_organizations(organization_id)
                )
              )
            )
          `)
          .in("emcee_id", emceeIds);
          
        if (error) throw error;
        
        const leagueStats: Record<string, number> = {};
        const overallStats: Record<string, number> = {};
        
        emceeIds.forEach((id: string) => {
          const allMatches = (data || []).filter((row: any) => {
            if (row.emcee_id !== id) return false;
            const b = Array.isArray(row.battle) ? row.battle[0] : row.battle;
            if (!b) return false;
            
            // Filter out tryouts
            if (b.is_tryout) return false;
            
            // Only count battles that occurred on or before the current battle
            const bDateStr = b.event?.date || b.created_at;
            const bDate = new Date(typeof bDateStr === 'string' ? bDateStr.replace(" ", "T") : bDateStr);
            return bDate <= currentDate;
          });
          
          overallStats[id] = allMatches.length;

          const leagueMatches = allMatches.filter((row: any) => {
            const b = Array.isArray(row.battle) ? row.battle[0] : row.battle;
            const bOrgIds = new Set<string>([
              b.event?.organization_id,
              b.event?.parent_event?.organization_id,
              ...(Array.isArray(b.event?.event_organizations)
                ? b.event.event_organizations.map((eo: any) => eo.organization_id)
                : []),
              ...(Array.isArray(b.event?.parent_event?.event_organizations)
                ? b.event.parent_event.event_organizations.map((eo: any) => eo.organization_id)
                : []),
            ].filter(Boolean));
            return eventOrganizerIds.some((targetOrgId) => bOrgIds.has(targetOrgId));
          });
          
          leagueStats[id] = leagueMatches.length;
        });
        
        setEmceeLeagueStats(leagueStats);
        setEmceeOverallStats(overallStats);
      } catch (err: any) {
        console.error("Error fetching emcee league stats:", err);
      }
    };
    
    fetchLeagueStats();
  }, [battle, teamList, supabase]);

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

  const activeLineIndex = useMemo(() => {
    if (currentProcessedLines.length === 0) return -1;
    const ms = playerState.currentTime * 1000;
    // First, check if we're exactly within a line's time range
    const exactIdx = currentProcessedLines.findIndex((line: any) =>
      ms >= line.start && ms <= line.end
    );
    if (exactIdx !== -1) return exactIdx;
    // If we're in a gap between lines, hold the last line that has already ended
    // This prevents the loading dots from flashing between every line
    for (let i = currentProcessedLines.length - 1; i >= 0; i--) {
      if (ms > currentProcessedLines[i].end) return i;
    }
    return -1;
  }, [currentProcessedLines, playerState.currentTime]);

  const feedRef = useRef<HTMLDivElement>(null);



  useEffect(() => {
    const handleScroll = () => {
      setIsSticky(window.scrollY > 450);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const [isHeroLightboxOpen, setIsHeroLightboxOpen] = useState(false);

  const postersList = (battle?.posters && battle.posters.length > 0)
    ? battle.posters
    : battle?.poster
    ? [{
        public_url: battle.poster.public_url,
        storage_path: battle.poster.storage_path,
        alt_text: battle.poster.alt_text,
        caption: battle.poster.caption,
        credit: battle.poster.credit,
        source_url: battle.poster.source_url,
        is_main: true,
        sort_order: 0,
      }]
    : [];

  const isUploaded = videoParts.length > 0;
  const hasJudgments = judgments.length > 0;
  const hasPosters = postersList.length > 0;

  const tabs = [
    { id: "overview", label: "Overview", icon: AlignLeft },
    ...(isUploaded ? [{ id: "watch", label: "Watch", icon: SquarePlay }] : []),
    ...(hasPosters ? [{ id: "posters", label: "Posters", icon: AlignLeft }] : []),
    { id: "intel", label: "Full Details", icon: Info },
  ];

  const winnerDisplay = useMemo(() => {
    const winnersArray = Array.isArray(battle.winner) ? battle.winner : (battle.winner ? [battle.winner] : []);
    if (winnersArray.includes("Draw")) return "Draw";
    if (winnersArray.includes("Unjudged")) return "Unjudged";
    if (winnersArray.length > 0) {
      const participants = battle.battle_participants || [];
      const winners = participants.filter((p: any) => winnersArray.includes(p.team_side) && !p.is_unofficial);
      if (winners.length > 0) {
        return winners.map((w: any) => w.billed_as || w.emcee?.stage_name || w.guest_name || "Unknown").join(" / ");
      }
    }
    return scoreDisplay ? "Draw" : "Unjudged";
  }, [battle.winner, battle.battle_participants, scoreDisplay]);

  const posterStoragePath = battle.poster?.storage_path
    || battle.event?.poster?.storage_path
    || eventOrganizers[0]?.logoStoragePath
    || battle.event?.organization?.logo?.storage_path;

  const posterSrc = posterStoragePath
    ? getStorageUrl(posterStoragePath)
    : (battle.poster?.public_url || battle.event?.poster?.public_url || eventOrganizers[0]?.logoUrl || battle.event?.organization?.logo?.public_url);

  const formattedScoreDisplay = useMemo(() => {
    if (!scoreDisplay) return null;
    const scores = scoreDisplay.match(/\d+/g)?.map(Number) || [0, 0];
    return `${Math.max(scores[0] || 0, scores[1] || 0)}-${Math.min(scores[0] || 0, scores[1] || 0)}`;
  }, [scoreDisplay]);

  const getNaturalSynopsis = () => {
    const winnersArray = Array.isArray(battle.winner) ? battle.winner : (battle.winner ? [battle.winner] : []);

    // Check if battle explicitly has a No Show winner OR any participant is marked unofficial
    const isNoShowWinner = winnersArray.includes("No Show");
    const hasUnofficial = battle.battle_participants?.some((p: any) => p.is_unofficial);
    const isNoShow = isNoShowWinner || hasUnofficial;

    const league = organizersLabel || battle.event?.organization?.name;
    const event = battle.event?.event_name;
    const locationStr = league && event ? ` at ${league}'s ${event}` : (event ? ` at ${event}` : "");

    const eventDate = battle.event?.date ? new Date(battle.event.date) : null;
    const isUpcoming = eventDate ? eventDate > new Date() : false;
    const dateStr = eventDate
      ? (isUpcoming ? " scheduled for " : " on ") + eventDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
      : "";

    const formatNamesList = (names: string[]) => {
      if (!names || names.length === 0) return "";
      if (names.length === 1) return names[0];
      if (names.length === 2) return `${names[0]} and ${names[1]}`;
      return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
    };

    // Filter out unofficial participants for the narrative text
    const officialTeamList = teamList.map((t: any) => t.filter((p: any) => !p.is_unofficial));
    const teamNamesLists = officialTeamList
      .map((t: any) => t.map((p: any) => p.billed_as || p.emcee?.stage_name || p.guest_name || "Unknown"))
      .filter((names: string[]) => names.length > 0);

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

      if (lowerScore === 0) decisionText = `, ${formattedScore}`;
      else if (higherScore === lowerScore) decisionText = `, ${formattedScore} tie`;
      else decisionText = `, ${formattedScore} split`;
    }

    if (isUpcoming) {
      return (
        <>An upcoming matchup between <span className="font-semibold text-foreground">{formattedMatchup}</span>{locationStr}{dateStr}.</>
      );
    }

    if (!winnerDisplay || winnerDisplay === "Unjudged") {
      return (
        <>A matchup between <span className="font-semibold text-foreground">{formattedMatchup}</span>{locationStr}{dateStr}.</>
      );
    }

    if (winnerDisplay === "Draw") {
      let drawText = "";
      if (scoreDisplay) drawText = ` (${scoreDisplay})`;
      return (
        <><span className="font-semibold text-foreground">A Draw</span> between <span className="font-semibold text-foreground">{formattedMatchup}</span>{drawText}{locationStr}{dateStr}.</>
      );
    }

    const allEmceesNames = teamNamesLists.flat();
    const winners = winnerDisplay.split(" / ");
    const losers = allEmceesNames.filter((name: string) => !winners.includes(name));

    if (winners.length > 0 && losers.length > 0) {
      if (isNoShow) {
        return (
          <><span className="font-semibold text-foreground">{formatNamesList(winners)}</span> won by default (no-show) against <span className="font-semibold text-foreground">{formatNamesList(losers)}</span>{locationStr}{dateStr}.</>
        );
      }
      return (
        <><span className="font-semibold text-foreground">{formatNamesList(winners)}</span> defeated <span className="font-semibold text-foreground">{formatNamesList(losers)}</span>{decisionText}{locationStr}{dateStr}.</>
      );
    }

    return (
      <>A matchup between <span className="font-semibold text-foreground">{formattedMatchup}</span>{locationStr}{dateStr}.</>
    );
  };




  const mainPoster = postersList.find((p: any) => p.is_main) || postersList[0] || null;
  const fallbackEventPoster =
    battle?.event?.poster || battle?.event?.parent_event?.poster || null;
  const mainPosterStoragePath = mainPoster?.storage_path
    || battle?.poster?.storage_path
    || fallbackEventPoster?.storage_path
    || eventOrganizers[0]?.logoStoragePath
    || battle?.event?.organization?.logo?.storage_path;

  const mainPosterSrc = mainPosterStoragePath
    ? getStorageUrl(mainPosterStoragePath)
    : (mainPoster?.public_url || battle?.poster?.public_url || fallbackEventPoster?.public_url || eventOrganizers[0]?.logoUrl || battle?.event?.organization?.logo?.public_url);

  const heroLightboxImages =
    postersList.length > 0
      ? postersList.map((p: any) => ({
          src: p.storage_path ? getStorageUrl(p.storage_path) : p.public_url,
          alt: p.alt_text || p.caption || "Battle Event Poster",
          caption: p.caption,
          credit: p.credit,
          sourceUrl: p.source_url,
          isMain: p.is_main,
        }))
      : mainPosterSrc
        ? [
            {
              src: mainPosterSrc,
              alt: fallbackEventPoster?.alt_text || battle?.event?.event_name || "Event Poster",
              caption: fallbackEventPoster?.caption || null,
              credit: fallbackEventPoster?.credit || null,
              sourceUrl: fallbackEventPoster?.source_url || null,
              isMain: true,
            },
          ]
        : [];

  const posterElementChunk = (
    <>
      <div
        className={cn(
          "relative w-full bg-card border rounded-none flex items-center justify-center overflow-hidden shadow-2xl z-20 cursor-pointer select-none group",
          (!mainPosterSrc && !computedHeroThumbnail) && "aspect-[4/5]"
        )}
        onClick={() => mainPosterSrc && setIsHeroLightboxOpen(true)}
      >
        {mainPosterSrc ? (
          <img
            src={mainPosterSrc}
            alt={mainPoster?.alt_text || fallbackEventPoster?.alt_text || "Battle Event Poster"}
            className="w-full h-auto block transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : computedHeroThumbnail ? (
          <img src={computedHeroThumbnail} alt="Battle Thumbnail" className="w-full h-auto block" />
        ) : (
          <Calendar className="size-10 text-muted-foreground m-auto my-6" />
        )}
      </div>

      {heroLightboxImages.length > 0 && (
        <ImageLightbox
          images={heroLightboxImages}
          isOpen={isHeroLightboxOpen}
          onOpenChange={setIsHeroLightboxOpen}
          initialIndex={
            postersList.length > 0
              ? (postersList.findIndex((p: any) => p.is_main) >= 0
                  ? postersList.findIndex((p: any) => p.is_main)
                  : 0)
              : 0
          }
        />
      )}
    </>
  );

  const actionButtonElementChunk = primaryVideo ? (
    <button
      onClick={() => changeTab("watch")}
      className="w-full md:w-auto flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold py-1.5 md:py-2.5 px-3 md:px-4 rounded-md text-[9px] md:text-[10px] uppercase tracking-wider transition-colors shadow-lg shadow-red-600/10"
    >
      <Play className="w-3 h-3 fill-current" />
      Watch
    </button>
  ) : (
    <div className="w-full md:w-auto flex items-center justify-center gap-2 bg-muted/20 border border-border/30 text-muted-foreground/50 py-1.5 md:py-2.5 px-3 md:px-4 rounded-md text-[9px] md:text-[10px] uppercase tracking-wider font-semibold cursor-not-allowed select-none">
      <Play className="w-3 h-3 fill-current" />
      {isUpcoming ? "Video Unreleased" : "Video Pending"}
    </div>
  );

  const durationTextChunk = (() => {
    const totalDuration = battle.battle_youtube_parts?.reduce((sum: number, p: any) => sum + (p.youtube_video?.duration_seconds || 0), 0) || 0;
    if (totalDuration > 0) {
      return <span className="text-[10px] md:text-xs text-muted-foreground font-medium">{Math.floor(totalDuration / 60)} mins</span>;
    }
    return null;
  })();

  const titleAndMetaDesktopChunk = (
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
          {eventOrganizers.length > 0 ? (
            eventOrganizers.map((org, idx) => (
              <span key={org.id}>
                {idx > 0 && <span className="text-muted-foreground mx-1.5">×</span>}
                {org.slug ? (
                  <Link href={`/league/${org.slug}`} className="hover:text-foreground transition-colors border-b border-muted-foreground/30 hover:border-foreground">{org.name}</Link>
                ) : (
                  <span>{org.name}</span>
                )}
              </span>
            ))
          ) : "Independent"}
        </span>
      </span>
    </div>
  );

  const quickStatsGridChunk = !isUpcoming ? (
    <div className="grid grid-cols-2 gap-3 mt-4">
      {!primaryVideo ? (
        <div className="bg-card/40 border border-border/30 rounded-md p-4 col-span-2 flex flex-col items-center justify-center gap-1 text-center">
          <span className="text-xs uppercase tracking-wider text-muted-foreground/60 font-bold">
            {isUpcoming ? "Upcoming Battle" : "Video Pending"}
          </span>
          <span className="text-[10px] text-muted-foreground/80 max-w-[180px] leading-relaxed">
            {isUpcoming
              ? "Event scheduled. Ticking live countdown is active on this page."
              : "The battle has occurred but the video is not yet released."}
          </span>
        </div>
      ) : (
        <>
          {(() => {
            const primaryVid = battle.battle_youtube_parts?.[0]?.youtube_video;
            const vid = Array.isArray(primaryVid) ? primaryVid[0] : primaryVid;
            const hasUpdate = !!vid?.updated_at;
            
            const ViewsContent = (
              <div 
                className={cn(
                  "bg-card/40 border border-border/30 rounded-md p-3 flex flex-col items-center justify-center gap-1 cursor-default",
                  !(() => {
                    const totalDuration = battle.battle_youtube_parts?.reduce((sum: number, p: any) => sum + (p.youtube_video?.duration_seconds || 0), 0) || 0;
                    return totalDuration > 0;
                  })() && "col-span-2"
                )}
              >
                <span className="text-xl font-black text-foreground tracking-tight">
                  {(() => {
                    const totalViewsFallback = battle.battle_youtube_parts?.reduce((sum: number, p: any) => sum + (p.youtube_video?.view_count || 0), 0) || 0;
                    const views = battle.view_count || totalViewsFallback || 0;
                    if (views >= 1000000) return `${(views / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
                    if (views >= 1000) return `${(views / 1000).toFixed(0)}K`;
                    return String(views);
                  })()}
                </span>
                <span className="text-[9px] uppercase tracking-wider text-muted-foreground/60 font-medium">Views</span>
              </div>
            );

            if (!hasUpdate) return ViewsContent;

            return (
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    {ViewsContent}
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="bg-neutral-900 border border-neutral-700 text-neutral-300 shadow-xl rounded-md text-[10px] font-medium px-2.5 py-1.5">
                    <p>Last updated {formatDistanceToNow(new Date(vid.updated_at))} ago</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            );
          })()}

          {(() => {
            const totalDuration = battle.battle_youtube_parts?.reduce((sum: number, p: any) => sum + (p.youtube_video?.duration_seconds || 0), 0) || 0;
            if (totalDuration > 0) {
              return (
                <div className="bg-card/40 border border-border/30 rounded-md p-3 flex flex-col items-center justify-center gap-1">
                  <span className="text-xl font-black text-foreground tracking-tight">{Math.floor(totalDuration / 60)}m</span>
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
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-bold">Held</span>
          <span className="text-xs font-black text-foreground tracking-tight">
            {new Date(battle.event?.date || battle.effective_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
        </div>
      )}

      {battle.youtube_published_at && (
        <div className="bg-card/40 border border-border/30 rounded-md p-3 col-span-2 flex items-center justify-between gap-3 px-4">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-bold">Released</span>
          <span className="text-xs font-black text-foreground tracking-tight">
            {new Date(battle.youtube_published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
        </div>
      )}
    </div>
  ) : null;

  const badgesWrapChunk = (
    <div className="flex flex-wrap justify-center gap-2 mt-4 md:mt-0">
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
  );

  const tabsAreaChunk = (
    <>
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
            isSwitching={isSwitching}
            setIsSwitching={setIsSwitching}
          />
        )}

        {activeTab === "posters" && (
          <PostersTab battle={battle} />
        )}

        {activeTab === "intel" && (
          <IntelTab
            battle={battle}
            isUploaded={isUploaded}
            videoParts={videoParts}
            heroThumbnailFallback={heroThumbnailFallback}
            orgStats={initialOrgStats}
            judgments={judgments}
            judgeStats={judgeStats}
            winnerDisplay={winnerDisplay}
            scoreDisplay={formattedScoreDisplay}
            teamList={teamList}
            emceeLeagueStats={emceeLeagueStats}
            emceeOverallStats={emceeOverallStats}
          />
        )}
      </div>
    </>
  );
  return (
    <div className="flex flex-col min-h-[100dvh] bg-background">
      <BattleBackdrop
        heroThumbnail={computedHeroThumbnail}
        heroThumbnailFallback={computedHeroThumbnailFallback}
        isWatchMode={activeTab === "watch"}
      />

      <main className={cn(
        "w-full max-w-7xl mx-auto px-4 sm:px-8 relative z-10 pb-12 transition-all duration-300",
        computedHeroThumbnail ? "-mt-[40px] md:mt-0 md:pt-[375px]" : "pt-6 md:pt-28"
      )}>

        <div className="flex flex-col md:hidden relative z-20">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 flex flex-col justify-start gap-3 mt-0">
              <div className="flex flex-col">
                <h1 className="text-[22px] font-black text-foreground tracking-tighter shadow-black/50 drop-shadow-md leading-[1.15] mb-1">
                  {matchupTitle}
                </h1>
                <div className="mt-1 text-muted-foreground/80 text-[9px] font-bold tracking-[0.15em] uppercase">
                  {new Date(battle.effective_date || battle.created_at).getFullYear()} • Produced by
                </div>
                <div className="text-foreground/90 text-[11px] font-semibold mt-0.5">
                  {organizersLabel || battle.event?.organization?.name || "Independent"}
                </div>
              </div>

              {/* Action Row: Watch Button & Duration */}
              <div className="flex items-center gap-3">
                <div className="w-auto">
                  {actionButtonElementChunk}
                </div>
                {durationTextChunk}
              </div>

            </div>

            {/* Poster sitting naturally below backdrop */}
            <div className="w-[100px] xs:w-[120px] shrink-0 z-20 shadow-2xl rounded-sm overflow-hidden border border-white/10 bg-card">
              {posterElementChunk}
            </div>
          </div>

          {/* Synopsis */}
          {activeTab !== "watch" && (
            <p className="mt-5 text-[13px] text-muted-foreground/90 leading-relaxed line-clamp-4">
              {getNaturalSynopsis()}
            </p>
          )}

          {/* Ratings & Watched By */}
          <div className="mt-4">
            <RatingSidebarCard variant="mobile" serverUser={user} />
          </div>

          {/* Tabs Area */}
          <div className="mt-6 -mx-4 sm:-mx-8 md:mx-0">
            {tabsAreaChunk}
          </div>

          {/* Footer Stats / Badges */}
          <div className="mt-8 border-t border-border/30 pt-6">
            <div className="mb-4">
              {badgesWrapChunk}
            </div>
            {quickStatsGridChunk}
          </div>

        </div>

        {/* --- DESKTOP LAYOUT (Original) --- */}
        <div className="hidden md:flex flex-row gap-6 md:gap-8">

          {/* Left Column: Poster & Quick Stats */}
          {activeTab !== "watch" && (
            <div className="w-full md:w-[230px] shrink-0 flex flex-col gap-4 md:sticky md:top-24 self-start animate-in fade-in duration-300">
              {posterElementChunk}
              {quickStatsGridChunk}
              {badgesWrapChunk}
              <div className="mt-4">
                {actionButtonElementChunk}
              </div>
            </div>
          )}

          {/* Right Column: Main Info & Tabs */}
          <div className="flex-1 flex flex-col z-10">
            {titleAndMetaDesktopChunk}

            {/* Body Split */}
            <div className="flex flex-col lg:flex-row gap-8">
              {/* Left Side: Synopsis, Tabs & Content */}
              <div className="flex-1 min-w-0">
                {activeTab !== "watch" && (
                  <p className="text-sm md:text-base text-muted-foreground leading-relaxed max-w-3xl mb-8 animate-in fade-in duration-300">
                    {getNaturalSynopsis()}
                  </p>
                )}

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

                {tabsAreaChunk}
              </div>

              {/* Right Side: Activity/Meta Sidebar */}
              {activeTab !== "watch" && (
                <div className="w-full lg:w-[230px] shrink-0 flex flex-col gap-8 lg:sticky lg:top-24 self-start animate-in fade-in duration-300">
                  <RatingSidebarCard variant="desktop" serverUser={user} />
                </div>
              )}
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
