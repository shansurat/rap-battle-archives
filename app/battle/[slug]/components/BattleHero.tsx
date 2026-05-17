"use client";

import { useMemo } from "react";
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

          {/* Dynamic Matchup Title */}
          <div className="relative mb-10 w-full">
            <h1 className={cn(
              "text-white max-w-7xl mx-auto drop-shadow-2xl flex flex-wrap justify-center items-center gap-y-3 md:gap-y-4 gap-x-2",
              fontStyles.title
            )}>
              {teamList.map((team: any, idx: number) => (
                <span key={idx} className="flex items-center flex-wrap justify-center">
                  {idx > 0 && (
                    <span className={cn(
                      "text-white/40 font-black uppercase tracking-tight italic drop-shadow-[0_0_15px_rgba(255,255,255,0.1)] shrink-0",
                      fontStyles.separator
                    )}>
                      vs
                    </span>
                  )}
                  <span className="inline-block transition-transform hover:scale-105 duration-500 cursor-default shrink-0">
                    {team.map((p: any) => p.emcee?.stage_name || p.billed_as || "Unknown").join(" & ")}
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
                <span className="text-zinc-400">{battle.event.event_name}</span>
              </>
            )}

            {battle.battle_class && (
              <>
                <span className="text-zinc-800 select-none">•</span>
                <span
                  className={cn(
                    "rounded px-2 py-0.5 text-[9px] font-black tracking-[0.15em] border leading-none uppercase",
                    battle.battle_class === "tournament"
                      ? "bg-red-500/20 text-red-400 border-red-500/30"
                      : battle.battle_class === "promo"
                        ? "bg-violet-500/20 text-violet-300 border-violet-500/30"
                        : battle.battle_class === "tryout"
                          ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                          : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                  )}
                >
                  {battle.battle_class.replace(/_/g, " ")}
                </span>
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
