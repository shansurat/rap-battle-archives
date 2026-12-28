"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Mic2, Search, X } from "@/components/ui/icons";
import { cn, formatDate, formatMatchFormat } from "@/lib/utils";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import type { EmceeHostedBattle } from "../types";
import { MatchupText } from "./MatchupText";

interface HostingTabProps {
  hostedBattles: EmceeHostedBattle[];
}

export function HostingTab({ hostedBattles }: HostingTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "views">("newest");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = hostedBattles.filter((b) => {
      if (!q) return true;
      return [b.matchupLabel, b.eventName, b.leagueName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    list.sort((a, b) => {
      if (sortBy === "views") {
        if (b.viewCount !== a.viewCount) return b.viewCount - a.viewCount;
      }
      return b.effectiveDateMs - a.effectiveDateMs;
    });

    return list;
  }, [hostedBattles, searchQuery, sortBy]);

  return (
    <div className="flex flex-col gap-5 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search hosted matchup, event, league..."
            aria-label="Search hosted battles"
            className="w-full bg-muted/60 border border-border pl-8 pr-7 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground/40 rounded-none"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear hosting search"
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
          <span className="text-muted-foreground mr-1">Sort:</span>
          <button
            type="button"
            onClick={() => setSortBy("newest")}
            className={cn(
              "px-2 py-1 transition-colors",
              sortBy === "newest"
                ? "text-foreground border-b border-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Newest
          </button>
          <button
            type="button"
            onClick={() => setSortBy("views")}
            className={cn(
              "px-2 py-1 transition-colors",
              sortBy === "views"
                ? "text-foreground border-b border-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Most Viewed
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-10 border border-border/50 bg-card/40 rounded-none text-center">
          <Mic2 className="w-6 h-6 text-muted-foreground/30 mb-2" />
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            No hosted battles match your search.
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
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5 truncate">
                  {item.leagueName && <span>{item.leagueName}</span>}
                  {item.leagueName && item.eventName && (
                    <span
                      aria-hidden="true"
                      className="w-1 h-1 rounded-none bg-neutral-700 shrink-0"
                    />
                  )}
                  {item.eventName && (
                    <span className="truncate">{item.eventName}</span>
                  )}
                  {item.matchFormat && (
                    <>
                      <span
                        aria-hidden="true"
                        className="w-1 h-1 rounded-none bg-neutral-700 shrink-0"
                      />
                      <span className="uppercase text-[10px]">
                        {formatMatchFormat(item.matchFormat)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 text-[11px] text-muted-foreground">
                {item.viewCount > 0 && (
                  <span className="font-mono font-semibold text-neutral-300 tabular-nums">
                    {formatViews(item.viewCount)}
                  </span>
                )}
                <span className="tabular-nums w-24 sm:text-right">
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
