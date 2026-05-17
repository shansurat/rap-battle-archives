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

  // Dynamically determine the best cinematic font sizes based on total characters
  const fontStyles = useMemo(() => {
    if (totalEmceeChars <= 12) {
      return {
        title: "text-5xl md:text-8xl lg:text-9xl font-black leading-none",
        separator: "text-2xl md:text-5xl lg:text-6xl mx-4 lg:mx-6"
      };
    } else if (totalEmceeChars <= 24) {
      return {
        title: "text-4xl md:text-7xl lg:text-8xl font-black leading-none",
        separator: "text-xl md:text-4xl lg:text-5xl mx-3 lg:mx-4"
      };
    } else if (totalEmceeChars <= 40) {
      return {
        title: "text-3xl md:text-5xl lg:text-6xl font-black leading-none",
        separator: "text-lg md:text-2.5xl lg:text-3.5xl mx-3 lg:mx-4"
      };
    } else {
      // Multi-participant or Royal Rumble battles (5+ emcees)
      return {
        title: "text-2.5xl md:text-4.5xl lg:text-5.5xl font-black leading-tight",
        separator: "text-base md:text-xl lg:text-2xl mx-2 lg:mx-3"
      };
    }
  }, [totalEmceeChars]);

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
          {(battle.battle_class || battle.matchup_setup) && (
            <div className="mb-6 md:mb-8 flex flex-wrap justify-center items-center gap-3">
              {battle.battle_class && (
                <span
                  className={cn(
                    "rounded-full px-3.5 py-1 text-[9px] md:text-[10px] font-black tracking-[0.2em] border leading-none uppercase shadow-lg backdrop-blur-sm",
                    battle.battle_class === "tournament"
                      ? "bg-red-500/10 text-red-400 border-red-500/20"
                      : battle.battle_class === "promo"
                        ? "bg-violet-500/10 text-violet-300 border-violet-500/20"
                        : battle.battle_class === "tryout"
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          : "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"
                  )}
                >
                  {battle.battle_class.replace(/_/g, " ")}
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
              "text-white max-w-7xl mx-auto drop-shadow-2xl flex flex-wrap justify-center items-center gap-y-3 md:gap-y-4 gap-x-4 md:gap-x-6",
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
                  <span className="inline-flex flex-wrap items-center justify-center gap-x-1 md:gap-x-2 transition-transform hover:scale-105 duration-500 cursor-default">
                    {team.map((p: any, pIdx: number) => (
                      <Fragment key={pIdx}>
                        {pIdx > 0 && (
                          <span className={cn(
                            "text-white/40 font-black tracking-tight italic drop-shadow-[0_0_15px_rgba(255,255,255,0.1)] shrink-0 select-none leading-none",
                            fontStyles.separator
                          )}>
                            /
                          </span>
                        )}
                        <span className="shrink-0 leading-none">
                          {p.emcee?.stage_name || p.billed_as || "Unknown"}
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
