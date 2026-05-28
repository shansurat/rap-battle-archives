"use client";

import { useMemo, Fragment, useCallback, useState, useEffect } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { BattleData } from "./types";
import { formatDate } from "./utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface BattleHeroProps {
  battle: BattleData;
  teamList: any[][];
  heroThumbnail: string | null;
  heroThumbnailFallback?: string | null;
  scoreDisplay: string | null;
  transcriptions: any[];
  rawTranscription: any;
}

export function BattleHero({
  battle,
  teamList,
  heroThumbnail,
  heroThumbnailFallback,
  scoreDisplay,
  transcriptions,
  rawTranscription
}: BattleHeroProps) {
  const [showWinner, setShowWinner] = useState(false);
  const [showPublished, setShowPublished] = useState(false);
  const [imgSrc, setImgSrc] = useState<string | null>(heroThumbnail);

  useEffect(() => {
    setImgSrc(heroThumbnail);
  }, [heroThumbnail]);

  const winners = useMemo(() => {
    const participants = battle.battle_participants || [];
    return participants.filter((p: any) => p.is_winner);
  }, [battle.battle_participants]);

  const winnerDisplay = useMemo(() => {
    if (winners.length === 0) {
      return scoreDisplay ? "Draw" : "Unjudged";
    }
    return winners.map((w: any) => w.emcee?.stage_name || w.billed_as || "Unknown").join(" / ");
  }, [winners, scoreDisplay]);

  const lastUpdatedText = useMemo(() => {
    if (!battle.updated_at) return "N/A";
    const date = new Date(battle.updated_at);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  }, [battle.updated_at]);

  const totalEmceeChars = useMemo(() => {
    return teamList
      .flatMap(team => team.map((p: any) => p.emcee?.stage_name || p.billed_as || ""))
      .join("").length;
  }, [teamList]);

  const is1v1 = useMemo(() => teamList.length === 2 && teamList.every((t) => t.length === 1), [teamList]);

  const participantNames = useMemo(() => {
    if (!is1v1) return ["", ""];
    const p1 = teamList[0]?.[0];
    const p2 = teamList[1]?.[0];
    const name1 = p1?.emcee?.stage_name || p1?.billed_as || "";
    const name2 = p2?.emcee?.stage_name || p2?.billed_as || "";
    return [name1, name2];
  }, [is1v1, teamList]);

  const shouldBreak1v1Name = useCallback((currentIdx: number) => {
    if (!is1v1) return false;
    const currentName = participantNames[currentIdx];
    const otherName = participantNames[1 - currentIdx];
    if (!currentName.includes(" ")) return false;
    const diff = Math.abs(currentName.length - otherName.length);
    return diff > 8 || currentName.length > 12;
  }, [is1v1, participantNames]);
  // Dynamically determine the best cinematic font sizes based on total characters and battle type
  const fontStyles = useMemo(() => {
    if (is1v1) {
      if (totalEmceeChars <= 12) {
        // Very short names (e.g. Loonie vs Aklas) -> absolute maximum size
        return {
          title: "text-7xl md:text-[8rem] lg:text-[9.5rem] font-black leading-[0.85] tracking-tighter",
          separator: "text-3xl md:text-[4.5rem] lg:text-[5.5rem] mx-5 lg:mx-8 text-white/20"
        };
      } else if (totalEmceeChars <= 20) {
        // Standard 1v1 with medium-long names (e.g. Jawz vs Dave Denver)
        return {
          title: "text-6xl md:text-[5.5rem] lg:text-[7rem] font-black leading-[0.85] tracking-tighter",
          separator: "text-2.5xl md:text-[3rem] lg:text-[3.5rem] mx-4 lg:mx-6 text-white/20"
        };
      } else if (totalEmceeChars <= 30) {
        // Standard 1v1 with long names (e.g. Apoc vs Marshall Bonifacio)
        return {
          title: "text-5xl md:text-[4.5rem] lg:text-[5.5rem] font-black leading-[0.85] tracking-tighter",
          separator: "text-2xl md:text-[2.5rem] lg:text-[3rem] mx-3 lg:mx-4 text-white/20"
        };
      } else {
        // Multi-participant or Royal Rumble battles (5+ emcees)
        return {
          title: "text-4xl md:text-[3.5rem] lg:text-[4.5rem] font-black leading-[0.9] tracking-tight",
          separator: "text-lg md:text-[2rem] lg:text-[2.5rem] mx-3 lg:mx-4 text-white/20"
        };
      }
    } else {
      // 2v2, 3v3 or multi-participant battles -> slightly scaled down to guarantee single-line team flow
      if (totalEmceeChars <= 25) {
        // e.g. BLKD / Kahir vs Harlem / Juan Lazy
        return {
          title: "text-6xl md:text-[7rem] lg:text-[8.5rem] font-black leading-[0.85] tracking-tighter",
          separator: "text-2.5xl md:text-[3.5rem] lg:text-[4.5rem] mx-4 lg:mx-6 text-white/20"
        };
      } else if (totalEmceeChars <= 40) {
        // e.g. Sinio / Tipsy D vs PriceTagg / Kris Delano
        return {
          title: "text-5xl md:text-[5.5rem] lg:text-[6.5rem] font-black leading-[0.9] tracking-tight",
          separator: "text-2xl md:text-[2.5rem] lg:text-[3.5rem] mx-3 lg:mx-5 text-white/20"
        };
      } else {
        return {
          title: "text-4xl md:text-[4rem] lg:text-[5rem] font-black leading-[0.9] tracking-tight",
          separator: "text-xl md:text-[2rem] lg:text-[2.5rem] mx-2 lg:mx-3 text-white/20"
        };
      }
    }
  }, [totalEmceeChars, is1v1]);

  return (
    <header className="relative w-full overflow-hidden bg-zinc-950 pt-20 pb-0 md:pt-28 lg:pt-36 border-b border-zinc-900">
      {/* Background Atmosphere */}
      {heroThumbnail && (
        <div className="absolute inset-0 z-0 bg-zinc-950 flex justify-center">
          <div className="relative w-full h-full max-w-6xl overflow-hidden">
            <img
              src={imgSrc || undefined}
              alt=""
              className="w-full h-full object-cover opacity-60 transition-opacity duration-1000 scale-[1.2]"
              onError={() => {
                if (imgSrc === heroThumbnail && heroThumbnailFallback) {
                  setImgSrc(heroThumbnailFallback);
                } else if (heroThumbnailFallback && imgSrc === heroThumbnailFallback && heroThumbnailFallback.includes("hqdefault")) {
                  setImgSrc(heroThumbnailFallback.replace("hqdefault.jpg", "mqdefault.jpg"));
                } else if (imgSrc?.includes("mqdefault")) {
                  // Final fallback to 0.jpg which is guaranteed to exist for all videos
                  setImgSrc(imgSrc.replace("mqdefault.jpg", "0.jpg"));
                }
              }}
            />
            {/* Vignette gradients for edge fading */}
            <div className="absolute inset-y-0 left-0 w-1/4 lg:w-1/3 bg-gradient-to-r from-zinc-950 via-zinc-950/80 to-transparent" />
            <div className="absolute inset-y-0 right-0 w-1/4 lg:w-1/3 bg-gradient-to-l from-zinc-950 via-zinc-950/80 to-transparent" />
            <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-zinc-950 via-zinc-950/50 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-zinc-950 via-zinc-950/90 to-transparent" />
          </div>
        </div>
      )}

      <div className="container relative z-10 mx-auto max-w-7xl px-6 sm:px-8">


        <div className="flex flex-col items-center text-center">

          {/* Battle Class & Matchup Setup Badge Row */}
          {(battle.match_type || battle.match_format) && (
            <div className="mb-3 md:mb-4 flex flex-wrap justify-center items-center gap-3">
              {battle.match_type && (
                <span
                  className={cn(
                    "px-2 py-0.5 rounded text-[9px] md:text-[10px] font-bold uppercase tracking-widest border backdrop-blur-sm shadow-sm",
                    battle.match_type === "tournament"
                      ? "bg-red-500/10 text-red-400 border-red-500/20"
                      : battle.match_type === "promo"
                        ? "bg-violet-500/10 text-violet-300 border-violet-500/20"
                        : battle.match_type === "tryout"
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          : "bg-zinc-800/60 text-zinc-300 border-zinc-700/50"
                  )}
                >
                  {battle.match_type === "tournament" && battle.tournament?.name
                    ? `${battle.tournament.name}${battle.tournament_stage ? ` • ${battle.tournament_stage.replace(/_/g, " ")}` : ""}`
                    : battle.match_type === "non_tournament_judged"
                      ? "Judged"
                      : battle.match_type.replace(/_/g, " ")}
                </span>
              )}
              {battle.match_format && (
                <span className="px-2 py-0.5 rounded text-[9px] md:text-[10px] font-bold uppercase tracking-widest border backdrop-blur-sm shadow-sm bg-zinc-800/60 text-zinc-300 border-zinc-700/50">
                  {battle.match_format.replace(/_/g, " ")}
                </span>
              )}
            </div>
          )}

          {/* Dynamic Matchup Title */}
          <div className="relative mb-5 md:mb-7 w-full">
            <h1 className={cn(
              "text-white max-w-7xl mx-auto drop-shadow-2xl flex justify-center items-center gap-y-6 md:gap-y-10 gap-x-4 md:gap-x-6",
              is1v1 ? "flex-col md:flex-row md:flex-nowrap" : "flex-col",
              fontStyles.title
            )}>
              {teamList.map((team: any, idx: number) => (
                <Fragment key={idx}>
                  {idx > 0 && (
                    <span className={cn(
                      "text-white/40 font-black uppercase tracking-tight italic drop-shadow-[0_0_15px_rgba(255,255,255,0.1)] shrink-0 select-none",
                      fontStyles.separator
                    )}>
                      vs
                    </span>
                  )}
                  <span className="inline-flex flex-wrap items-center justify-center gap-x-4 md:gap-x-5 transition-transform hover:scale-105 duration-500 cursor-default">
                    {team.map((p: any, pIdx: number) => {
                      const displayName = p.emcee?.stage_name || p.billed_as || "Unknown";
                      const is1v1Team = team.length === 1;
                      const breakOnDesktop = is1v1Team && (is1v1 ? shouldBreak1v1Name(idx) : displayName.length > 12);
                      return (
                        <Fragment key={pIdx}>
                          {pIdx > 0 && (
                            <span className="text-white/30 font-black italic drop-shadow-[0_0_15px_rgba(255,255,255,0.1)] shrink-0 select-none leading-none text-[0.6em] md:text-[0.7em]">
                              /
                            </span>
                          )}
                          <span className={cn("block text-center", !breakOnDesktop && "md:whitespace-nowrap")}>
                            {(() => {
                              const parts = displayName.split(/\s+/).filter(Boolean);
                              return parts.map((part: string, pIdx: number) => (
                                <Fragment key={pIdx}>
                                  {pIdx > 0 && (
                                    <>
                                      {breakOnDesktop ? (
                                        <>
                                          <br className="hidden md:inline" />
                                          <span className="inline md:hidden">&nbsp;</span>
                                        </>
                                      ) : (
                                        <span>&nbsp;</span>
                                      )}
                                    </>
                                  )}
                                  {part}
                                </Fragment>
                              ));
                            })()}
                          </span>
                        </Fragment>
                      );
                    })}
                  </span>
                </Fragment>
              ))}
            </h1>
          </div>

          {/* Context Subheader */}
          <div className="flex flex-wrap justify-center items-center gap-4 text-[10px] md:text-[11px] font-black uppercase tracking-[0.3em] text-zinc-500 mb-16 md:mb-24">
            {battle.event?.organization && (
              <Link
                href={`/leagues/${battle.event.organization.slug}`}
                className="hover:text-white transition-colors"
              >
                {battle.event.organization.name}
              </Link>
            )}

            {battle.event && (
              <>
                <span className="text-zinc-800 select-none">•</span>
                <Link
                  href={`/events/${battle.event.slug}`}
                  className="hover:text-white transition-colors"
                >
                  {battle.event.event_name}
                </Link>
              </>
            )}
          </div>

          {/* Streamlined Metadata Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 md:gap-12 w-full max-w-4xl p-8 rounded-t-lg border-x border-t border-zinc-800 bg-zinc-900/30 backdrop-blur-md">
            <button
              onClick={() => setShowPublished(prev => !prev)}
              className="flex flex-col gap-2 items-center cursor-pointer select-none group focus:outline-none transition-all hover:scale-105 active:scale-95"
              aria-label="Toggle between event date and published date"
            >
              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600 group-hover:text-zinc-400 transition-colors">
                {showPublished ? "Published Date" : "Event Date"}
              </span>
              <span className={cn(
                "text-sm font-bold transition-all duration-300 tracking-tight",
                showPublished ? "text-violet-400 font-extrabold" : "text-zinc-200"
              )}>
                {showPublished 
                  ? (battle.youtube_published_at ? formatDate(battle.youtube_published_at) : "Unknown") 
                  : (battle.event?.date ? formatDate(battle.event.date) : "Unknown")}
              </span>
            </button>
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex flex-col gap-2 items-center cursor-default select-none group">
                    <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600 group-hover:text-zinc-400 transition-colors">Total Views</span>
                    <span className="text-sm font-bold text-zinc-200 group-hover:text-white transition-colors">{(battle.view_count || 0).toLocaleString()}</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom" sideOffset={8} className="bg-zinc-950 border border-zinc-800 text-zinc-400 text-[10px] py-1 px-2.5 font-bold tracking-wider rounded-md shadow-2xl">
                  {lastUpdatedText}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <button
              onClick={() => setShowWinner(prev => !prev)}
              className="flex flex-col gap-2 items-center cursor-pointer select-none group focus:outline-none transition-all hover:scale-105 active:scale-95"
              aria-label="Toggle between judgment score and winner"
            >
              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600 group-hover:text-zinc-400 transition-colors">
                {showWinner ? "Winner" : "Judgement"}
              </span>
              <span className={cn(
                "text-sm font-bold transition-all duration-300 tracking-tight",
                !showWinner && "uppercase",
                showWinner ? "text-yellow-500 font-extrabold" : (scoreDisplay ? "text-yellow-500" : "text-zinc-500")
              )}>
                {showWinner ? winnerDisplay : (scoreDisplay || "Unjudged")}
              </span>
            </button>
            <div className="flex flex-col gap-2 items-center">
              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Transcription</span>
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
  );
}
