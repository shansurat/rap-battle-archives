"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Gavel, Search, X } from "@/components/ui/icons";
import { cn, formatDate } from "@/lib/utils";
import type { EmceeJudgedBattle, EmceeJudgingStats } from "../types";
import { MatchupText } from "./MatchupText";

interface JudgingTabProps {
  judgedBattles: EmceeJudgedBattle[];
  judgingStats: EmceeJudgingStats;
}

type AlignmentFilter = "all" | "majority" | "dissent";

export function JudgingTab({ judgedBattles, judgingStats }: JudgingTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [alignmentFilter, setAlignmentFilter] =
    useState<AlignmentFilter>("all");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return judgedBattles.filter((item) => {
      if (q) {
        const hay = [
          item.matchupLabel,
          item.votedForLabel,
          item.eventName,
          item.leagueName,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (alignmentFilter !== "all" && item.alignment !== alignmentFilter) {
        return false;
      }
      return true;
    });
  }, [judgedBattles, searchQuery, alignmentFilter]);

  return (
    <div className="flex flex-col gap-5 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      {/* Judging Analytics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-card/50 border border-border/40 p-4 rounded-none">
        <div className="flex flex-col">
          <span className="text-xl font-black text-foreground tabular-nums">
            {judgingStats.totalJudged}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
            Battles Judged
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-xl font-black text-foreground tabular-nums">
            {judgingStats.majorityRate !== null
              ? `${judgingStats.majorityRate}%`
              : "—"}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
            Majority Alignment
          </span>
        </div>

        <div className="flex flex-col col-span-2 sm:col-span-1">
          <span className="text-xl font-black text-foreground tabular-nums">
            {judgingStats.leaguesJudged.length}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
            {judgingStats.leaguesJudged.length === 1 ? "League" : "Leagues"}{" "}
            Judged
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search judged battle, voted emcee, event..."
            aria-label="Search judged battles"
            className="w-full bg-muted/60 border border-border pl-8 pr-7 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground/40 rounded-none"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear judging search"
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
          {(
            [
              { id: "all", label: "All" },
              { id: "majority", label: "With Majority" },
              { id: "dissent", label: "Dissent" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setAlignmentFilter(opt.id)}
              className={cn(
                "px-2 py-1 transition-colors",
                alignmentFilter === opt.id
                  ? "text-foreground border-b border-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-10 border border-border/50 bg-card/40 rounded-none text-center">
          <Gavel className="w-6 h-6 text-muted-foreground/30 mb-2" />
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            No judged battles match your filter.
          </p>
        </div>
      ) : (
        <div className="flex flex-col border border-border/50 divide-y divide-border/40 bg-card/30 rounded-none">
          {filtered.map((item) => (
            <Link
              key={item.battleId}
              href={`/battle/${item.slug}`}
              className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 px-3.5 py-3 hover:bg-card/80 transition-colors"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-foreground group-hover:text-neutral-200 truncate">
                  <MatchupText text={item.matchupLabel} />
                </p>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5 flex-wrap">
                  <span>
                    Voted{" "}
                    <strong className="text-foreground font-semibold">
                      <MatchupText text={item.votedForLabel} />
                    </strong>
                  </span>
                  {item.scoreLabel && (
                    <>
                      <span
                        aria-hidden="true"
                        className="w-1 h-1 rounded-none bg-neutral-700 shrink-0"
                      />
                      <span className="font-mono text-[10px]">
                        Final {item.scoreLabel}
                      </span>
                    </>
                  )}
                  {item.eventName && (
                    <>
                      <span
                        aria-hidden="true"
                        className="w-1 h-1 rounded-none bg-neutral-700 shrink-0"
                      />
                      <span className="truncate">{item.eventName}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                {item.alignment === "majority" && (
                  <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 rounded-none">
                    Majority
                  </span>
                )}
                {item.alignment === "dissent" && (
                  <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/25 rounded-none">
                    Dissent
                  </span>
                )}
                <span className="text-[11px] text-muted-foreground tabular-nums w-24 sm:text-right">
                  {item.effectiveDate ? formatDate(item.effectiveDate) : "—"}
                </span>
                {item.leagueLogoUrl && (
                  <div className="hidden sm:block relative w-5 h-5 overflow-hidden rounded-none border border-border/50 bg-neutral-950 shrink-0">
                    <Image
                      src={item.leagueLogoUrl}
                      alt={item.leagueName || "League"}
                      fill
                      sizes="20px"
                      className="object-cover"
                    />
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
