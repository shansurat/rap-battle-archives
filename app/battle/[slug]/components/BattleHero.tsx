"use client";

import Link from "next/link";
import Image from "next/image";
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
  return (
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
            <h1 className="text-5xl md:text-8xl lg:text-9xl font-black tracking-normal leading-none text-white max-w-7xl mx-auto drop-shadow-2xl flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-0">
              {teamList.map((team: any, idx: number) => (
                <span key={idx} className="flex items-center">
                  {idx > 0 && (
                    <span className="text-white/40 mx-4 lg:mx-6 font-black uppercase tracking-tight italic text-2xl md:text-5xl lg:text-6xl drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]">
                      vs
                    </span>
                  )}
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
  );
}
