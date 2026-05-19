"use client";

import { useMemo, Fragment } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { BattleData } from "./types";
import { formatDate } from "./utils";

interface BattleHeroProps {
  battle: BattleData;
  teamList: any[][];
  heroThumbnail: string | null;
  scoreDisplay: string | null;
  transcriptions: any[];
  rawTranscription: any;
}

export function BattleHero({
  battle,
  teamList,
  heroThumbnail,
  scoreDisplay,
  transcriptions,
  rawTranscription
}: BattleHeroProps) {
  const totalEmceeChars = useMemo(() => {
    return teamList
      .flatMap(team => team.map((p: any) => p.emcee?.stage_name || p.billed_as || ""))
      .join("").length;
  }, [teamList]);

  const is1v1 = useMemo(() => teamList.length === 2 && teamList.every((t) => t.length === 1), [teamList]);

  // Dynamically determine the best cinematic font sizes based on total characters and battle type
  const fontStyles = useMemo(() => {
    if (is1v1) {
      if (totalEmceeChars <= 12) {
        // Very short names (e.g. Loonie vs Aklas) -> absolute maximum size
        return {
          title: "text-7xl md:text-[8.5rem] lg:text-[10.5rem] font-black leading-[0.85] tracking-tighter",
          separator: "text-3xl md:text-[5rem] lg:text-[6rem] mx-5 lg:mx-8 text-white/20"
        };
      } else if (totalEmceeChars <= 25) {
        // Standard 1v1 with a long name (e.g. Apoc vs Marshall Bonifacio)
        return {
          title: "text-6xl md:text-[7.5rem] lg:text-[9.5rem] font-black leading-[0.85] tracking-tighter",
          separator: "text-2.5xl md:text-[4rem] lg:text-[5rem] mx-4 lg:mx-6 text-white/20"
        };
      } else if (totalEmceeChars <= 40) {
        // 2v2 or multiple emcees with medium names
        return {
          title: "text-5xl md:text-[5.5rem] lg:text-[7.5rem] font-black leading-[0.85] tracking-tighter",
          separator: "text-2xl md:text-[3rem] lg:text-[4rem] mx-2 lg:mx-3 text-white/20"
        };
      } else {
        // Multi-participant or Royal Rumble battles (5+ emcees)
        return {
          title: "text-4xl md:text-[4.5rem] lg:text-[5.5rem] font-black leading-[0.9] tracking-tight",
          separator: "text-lg md:text-[2.5rem] lg:text-[3rem] mx-3 lg:mx-4 text-white/20"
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
    <header className="relative w-full overflow-hidden bg-zinc-950 pt-10 pb-0 md:pt-16 border-b border-zinc-900">
      {/* Background Atmosphere */}
      {heroThumbnail && (
        <div className="absolute inset-0 z-0 overflow-hidden bg-zinc-950">
          <img
            src={heroThumbnail}
            alt=""
            className="w-full h-full object-cover opacity-40 blur-3xl scale-110 transition-opacity duration-1000"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/50 to-transparent opacity-80" />
          <div className="absolute inset-0 bg-zinc-950/20" />
        </div>
      )}

      <div className="container relative z-10 mx-auto max-w-7xl px-6 sm:px-8">
        <nav className="mb-6 md:mb-8">
          <Link
            href="/battles"
            className="group inline-flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.3em] text-zinc-600 hover:text-white transition-all"
          >
            <span className="text-sm group-hover:-translate-x-1 transition-transform">←</span>
            <span>Archive</span>
          </Link>
        </nav>

        <div className="flex flex-col items-center text-center">

          {/* Battle Class & Matchup Setup Badge Row */}
          {(battle.match_type || battle.battle_class || battle.matchup_setup) && (
            <div className="mb-6 md:mb-8 flex flex-wrap justify-center items-center gap-3">
              {(battle.match_type || battle.battle_class) && (
                <span
                  className={cn(
                    "rounded-full px-3.5 py-1 text-[9px] md:text-[10px] font-black tracking-[0.2em] border leading-none uppercase shadow-lg backdrop-blur-sm",
                    (battle.match_type || battle.battle_class) === "tournament"
                      ? "bg-red-500/10 text-red-400 border-red-500/20"
                      : (battle.match_type || battle.battle_class) === "promo"
                        ? "bg-violet-500/10 text-violet-300 border-violet-500/20"
                        : (battle.match_type || battle.battle_class) === "tryout"
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          : "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"
                  )}
                >
                  {(battle.match_type || battle.battle_class || "").replace(/_/g, " ")}
                </span>
              )}
              {battle.matchup_setup && (
                <span className="rounded-full px-3.5 py-1 text-[9px] md:text-[10px] font-black tracking-[0.2em] border leading-none uppercase shadow-lg backdrop-blur-sm bg-zinc-900/50 text-zinc-300 border-zinc-800/80">
                  {battle.matchup_setup.replace(/_/g, " ")}
                </span>
              )}
            </div>
          )}

          {/* Dynamic Matchup Title */}
          <div className="relative mb-6 md:mb-8 w-full">
            <h1 className={cn(
              "text-white max-w-7xl mx-auto drop-shadow-2xl flex justify-center items-center gap-y-6 md:gap-y-10 gap-x-4 md:gap-x-6",
              is1v1 ? "flex-col md:flex-row md:flex-wrap" : "flex-col",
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
                    {team.map((p: any, pIdx: number) => (
                      <Fragment key={pIdx}>
                        {pIdx > 0 && (
                          <span className="text-white/30 font-black italic drop-shadow-[0_0_15px_rgba(255,255,255,0.1)] shrink-0 select-none leading-none text-[0.6em] md:text-[0.7em]">
                            /
                          </span>
                        )}
                        <span className="block text-center">
                          {(() => {
                            const displayName = p.emcee?.stage_name || p.billed_as || "Unknown";
                            const parts = displayName.split(/\s+/).filter(Boolean);
                            const is1v1 = team.length === 1;
                            return parts.map((part: string, pIdx: number) => (
                              <Fragment key={pIdx}>
                                {pIdx > 0 && (
                                  <>
                                    {is1v1 ? (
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
                    ))}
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

            {battle.tournament && (
              <>
                <span className="text-zinc-800 select-none">•</span>
                <Link
                  href={`/tournament/${battle.tournament.slug}`}
                  className="hover:text-white transition-colors"
                >
                  {battle.tournament.name}
                </Link>
              </>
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
  );
}
