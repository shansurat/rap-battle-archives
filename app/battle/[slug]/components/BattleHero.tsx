"use client";

import { useMemo, Fragment, useCallback, useState, useEffect } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { BattleData } from "./types";
import { formatDate } from "./utils";
import { formatMatchFormat } from "@/lib/utils";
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
  isUploaded?: boolean;
  hasJudgments?: boolean;
}

export function BattleHero({
  battle,
  teamList,
  heroThumbnail,
  heroThumbnailFallback,
  scoreDisplay,
  transcriptions,
  rawTranscription,
  isUploaded = true,
  hasJudgments = true
}: BattleHeroProps) {
  const [showWinner, setShowWinner] = useState(false);
  const [showPublished, setShowPublished] = useState(false);
  const [imgSrc, setImgSrc] = useState<string | null>(heroThumbnail);

  useEffect(() => {
    setImgSrc(heroThumbnail);
  }, [heroThumbnail]);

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
    <header className="relative w-full overflow-hidden bg-black -mt-14 sm:-mt-20 pt-[35vh] md:pt-[50vh] pb-0 border-b border-neutral-900">
      {/* Hero Image Backdrop (Letterboxd Style) */}
      {heroThumbnail && (
        <div className="absolute inset-x-0 top-0 z-0 h-[45vh] md:h-[65vh] w-full bg-black pointer-events-none">
          <div className="relative w-full max-w-screen-2xl mx-auto h-full overflow-hidden">
            <img
              src={imgSrc || undefined}
              alt=""
              className="w-full h-full object-cover scale-[1.6] origin-center transition-opacity duration-1000"
              onLoad={(e) => {
                // YouTube sometimes returns a 120x90 placeholder instead of a 404 for maxresdefault
                if (e.currentTarget.naturalWidth === 120 && imgSrc === heroThumbnail && heroThumbnailFallback) {
                  setImgSrc(heroThumbnailFallback);
                }
              }}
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
            {/* Smooth Vignette Fades */}
            {/* Bottom fade: Made taller and smoother */}
            <div className="absolute inset-x-0 bottom-0 h-[28rem] bg-gradient-to-t from-black via-black/60 to-transparent" />

            {/* Side fades: Made wider and smoother */}
            <div className="absolute inset-y-0 left-0 w-80 bg-gradient-to-r from-black via-black/50 to-transparent" />
            <div className="absolute inset-y-0 right-0 w-80 bg-gradient-to-l from-black via-black/50 to-transparent" />

            {/* Top fade: Prominent top-down gradient for header readability */}
            <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-black/80 via-black/40 to-transparent" />
          </div>
        </div>
      )}

      <div className="container relative z-10 mx-auto max-w-7xl px-6 sm:px-8">


        <div className="flex flex-col items-center text-center">

          {/* Battle Class & Matchup Setup Badge Row */}
          {(battle.tournament || battle.is_promo || battle.is_tryout || battle.match_format) && (
            <div className="mb-3 md:mb-4 flex flex-wrap justify-center items-center gap-3">
              {battle.tournament && (
                <span
                  className="px-2 py-0.5 rounded-none text-[9px] md:text-[10px] font-bold uppercase tracking-widest border backdrop-blur-sm bg-white text-black/10 text-neutral-400 border-purple-500/20"
                >
                  {`${battle.tournament.name}${battle.tournament_stage ? ` • ${battle.tournament_stage.replace(/_/g, " ")}` : ""}`}
                </span>
              )}
              {battle.is_promo && (
                <span className="px-2 py-0.5 rounded-none text-[9px] md:text-[10px] font-bold uppercase tracking-widest border backdrop-blur-sm bg-violet-500/10 text-violet-300 border-violet-500/20">
                  Promo
                </span>
              )}
              {battle.is_tryout && (
                <span className="px-2 py-0.5 rounded-none text-[9px] md:text-[10px] font-bold uppercase tracking-widest border backdrop-blur-sm bg-amber-500/10 text-amber-400 border-amber-500/20">
                  Tryout
                </span>
              )}
              {!battle.tournament && !battle.is_promo && !battle.is_tryout && (
                <span className="px-2 py-0.5 rounded-none text-[9px] md:text-[10px] font-bold uppercase tracking-widest border backdrop-blur-sm bg-neutral-800/60 text-neutral-300 border-neutral-700/50">
                  Judged
                </span>
              )}
              {battle.match_format && (
                <span className="px-2 py-0.5 rounded-none text-[9px] md:text-[10px] font-bold uppercase tracking-widest border backdrop-blur-sm bg-neutral-800/60 text-neutral-300 border-neutral-700/50">
                  {formatMatchFormat(battle.match_format)}
                </span>
              )}
            </div>
          )}

          {/* Dynamic Matchup Title */}
          <div className="relative mb-5 md:mb-7 w-full">
            <h1 className={cn(
              "text-white max-w-7xl mx-auto  flex justify-center items-center gap-y-6 md:gap-y-10 gap-x-4 md:gap-x-6",
              is1v1 ? "flex-col md:flex-row md:flex-wrap" : "flex-col",
              fontStyles.title
            )}>
              {teamList.map((team: any, idx: number) => (
                <Fragment key={idx}>
                  {idx > 0 && (
                    <span className={cn(
                      "text-white/40 font-black uppercase tracking-tight italic -[0_0_15px_rgba(255,255,255,0.1)] shrink-0 select-none",
                      fontStyles.separator
                    )}>
                      vs
                    </span>
                  )}
                  <span className="inline-flex flex-wrap items-center justify-center gap-x-4 md:gap-x-5 transition-transform duration-300 cursor-default">
                    {team.map((p: any, pIdx: number) => {
                      const displayName = p.emcee?.stage_name || p.billed_as || "Unknown";
                      const is1v1Team = team.length === 1;
                      const breakOnDesktop = is1v1Team && (is1v1 ? shouldBreak1v1Name(idx) : displayName.length > 12);
                      const emceeSlug = p.emcee?.slug;

                      const NameContent = () => {
                        const parts = displayName.split(/\s+/).filter(Boolean);
                        return (
                          <span className={cn(p.is_unofficial && "text-white/60")}>
                            {parts.map((part: string, pIdx: number) => (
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
                            ))}
                            {p.is_unofficial && (
                              <span className="text-neutral-400 font-bold tracking-widest uppercase text-[0.4em] ml-3 align-middle border border-neutral-700 rounded-none px-1.5 py-0.5 bg-neutral-900/50 relative -top-1 md:-top-2">
                                Unofficial
                              </span>
                            )}
                          </span>
                        );
                      };

                      return (
                        <Fragment key={pIdx}>
                          {pIdx > 0 && (
                            <span className="text-white/30 font-black italic -[0_0_15px_rgba(255,255,255,0.1)] shrink-0 select-none leading-none text-[0.6em] md:text-[0.7em]">
                              /
                            </span>
                          )}
                          {emceeSlug ? (
                            <Link
                              href={`/emcee/${emceeSlug}`}
                              className={cn("block text-center hover:text-neutral-300 transition-colors pointer-events-auto cursor-pointer", !breakOnDesktop && "md:whitespace-nowrap")}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <NameContent />
                            </Link>
                          ) : (
                            <span className={cn("block text-center", !breakOnDesktop && "md:whitespace-nowrap")}>
                              <NameContent />
                            </span>
                          )}
                        </Fragment>
                      );
                    })}
                  </span>
                </Fragment>
              ))}
            </h1>
          </div>

          {/* Context Subheader */}
          <div className="flex flex-wrap justify-center items-center gap-4 text-[10px] md:text-[11px] font-black uppercase tracking-[0.3em] text-neutral-500 mb-16 md:mb-24">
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
                <span className="text-neutral-800 select-none">•</span>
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
          <div className={cn(
            "grid gap-8 md:gap-12 w-full max-w-4xl p-8 rounded-none-t-lg border-x border-t border-neutral-800 bg-neutral-900/30 backdrop-blur-md",
            isUploaded && hasJudgments ? "grid-cols-2 md:grid-cols-4 lg:grid-cols-5" :
            isUploaded && !hasJudgments ? "grid-cols-2 md:grid-cols-4" :
            !isUploaded && hasJudgments ? "grid-cols-2 md:grid-cols-3" : "grid-cols-2"
          )}>
            {isUploaded ? (
              <button
                onClick={() => setShowPublished(prev => !prev)}
                className="flex flex-col gap-2 items-center cursor-pointer select-none group focus:outline-none transition-all"
                aria-label="Toggle between event date and published date"
              >
                <span className="text-[9px] font-black uppercase tracking-widest text-neutral-600 group-hover:text-neutral-400 transition-colors">
                  {showPublished ? "Published Date" : "Event Date"}
                </span>
                <span className={cn(
                  "text-sm font-bold transition-all duration-300 tracking-tight",
                  showPublished ? "text-violet-400 font-extrabold" : "text-neutral-200"
                )}>
                  {showPublished
                    ? (battle.youtube_published_at ? formatDate(battle.youtube_published_at) : "Unknown")
                    : (battle.event?.date ? formatDate(battle.event.date) : "Unknown")}
                </span>
              </button>
            ) : (
              <div className="flex flex-col gap-2 items-center select-none">
                <span className="text-[9px] font-black uppercase tracking-widest text-neutral-600">Event Date</span>
                <span className="text-sm font-bold text-neutral-200 tracking-tight">
                  {battle.event?.date ? formatDate(battle.event.date) : "Unknown"}
                </span>
              </div>
            )}

            {isUploaded && (
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex flex-col gap-2 items-center cursor-default select-none group">
                      <span className="text-[9px] font-black uppercase tracking-widest text-neutral-600 group-hover:text-neutral-400 transition-colors">Total Views</span>
                      <span className="text-sm font-bold text-neutral-200 group-hover:text-white transition-colors">{(battle.view_count || 0).toLocaleString()}</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" sideOffset={8} className="bg-black border border-neutral-800 text-neutral-400 text-[10px] py-1 px-2.5 font-bold tracking-wider rounded-none">
                    {lastUpdatedText}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}

            {hasJudgments && (
              <button
                onClick={() => setShowWinner(prev => !prev)}
                className="flex flex-col gap-2 items-center cursor-pointer select-none group focus:outline-none transition-all"
                aria-label="Toggle between judgment score and winner"
              >
                <span className="text-[9px] font-black uppercase tracking-widest text-neutral-600 group-hover:text-neutral-400 transition-colors">
                  {showWinner ? "Winner" : "Judgement"}
                </span>
                <span className={cn(
                  "text-sm font-bold transition-all duration-300 tracking-tight",
                  !showWinner && "uppercase",
                  showWinner ? "text-yellow-500 font-extrabold" : (scoreDisplay ? "text-yellow-500" : "text-neutral-500")
                )}>
                  {showWinner ? winnerDisplay : (scoreDisplay || "Unjudged")}
                </span>
              </button>
            )}

            {isUploaded && (
              <div className="flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-neutral-600">Transcription</span>
                <div className="flex items-center gap-2">
                  <div className={cn("w-1.5 h-1.5 rounded-none", (transcriptions.length > 0 || rawTranscription) ? "bg-green-500 animate-pulse" : "bg-neutral-800")} />
                  <span className={cn("text-sm font-bold", (transcriptions.length > 0 || rawTranscription) ? "text-neutral-200" : "text-neutral-500")}>
                    {(transcriptions.length > 0 || rawTranscription) ? (transcriptions.length > 0 ? "Transcribed" : "AI Raw") : "Pending"}
                  </span>
                </div>
              </div>
            )}

            <div className={cn("flex flex-col gap-2 items-center", isUploaded ? "hidden lg:flex" : "flex")}>
              <span className="text-[9px] font-black uppercase tracking-widest text-neutral-600">Vocal Style</span>
              <span className="text-sm font-bold text-neutral-200 truncate">{battle.vocal_format?.replace('_', ' ') || "A Cappella"}</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
