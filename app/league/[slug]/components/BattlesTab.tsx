"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Eye, Swords, Calendar } from "@/components/ui/icons";
import { formatViews, formatDate, formatMatchFormat } from "@/lib/utils";
import { LeagueBattle } from "./types";

interface BattlesTabProps {
  battles: LeagueBattle[];
}

export function BattlesTab({ battles }: BattlesTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"views" | "newest" | "oldest">("views");

  const filteredBattles = useMemo(() => {
    let result = [...battles];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((b) => {
        const battleName = (b.name || "").toLowerCase();
        const slug = (b.slug || "").toLowerCase();
        const eventName = (b.event?.event_name || "").toLowerCase();
        const participants = (b.participants || [])
          .map((p) => `${p.billed_as || ""} ${p.emcee?.stage_name || ""}`.toLowerCase())
          .join(" ");

        return (
          battleName.includes(q) ||
          slug.includes(q) ||
          eventName.includes(q) ||
          participants.includes(q)
        );
      });
    }

    if (sortBy === "views") {
      result.sort((a, b) => (b.view_count || 0) - (a.view_count || 0));
    } else if (sortBy === "newest") {
      result.sort((a, b) => {
        const dateA = a.event?.date || a.created_at || "";
        const dateB = b.event?.date || b.created_at || "";
        return new Date(dateB).getTime() - new Date(dateA).getTime();
      });
    } else if (sortBy === "oldest") {
      result.sort((a, b) => {
        const dateA = a.event?.date || a.created_at || "";
        const dateB = b.event?.date || b.created_at || "";
        return new Date(dateA).getTime() - new Date(dateB).getTime();
      });
    }

    return result;
  }, [battles, searchQuery, sortBy]);

  return (
    <div className="flex flex-col gap-6 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      {/* Search and Sort Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-b border-border/40 pb-4">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search battles by emcee, title, event..."
            className="w-full bg-card border border-border pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring rounded-none transition-all"
          />
        </div>

        {/* Sort Controls */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground shrink-0">
            Sort:
          </span>
          <div className="flex items-center border border-border bg-card rounded-none overflow-hidden">
            <button
              onClick={() => setSortBy("views")}
              className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                sortBy === "views"
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Most Viewed
            </button>
            <button
              onClick={() => setSortBy("newest")}
              className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors border-l border-border ${
                sortBy === "newest"
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Newest
            </button>
            <button
              onClick={() => setSortBy("oldest")}
              className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors border-l border-border ${
                sortBy === "oldest"
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Oldest
            </button>
          </div>
        </div>
      </div>

      {/* Battles Grid */}
      {filteredBattles.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredBattles.map((battle) => {
            const matchupText =
              battle.participants && battle.participants.length > 0
                ? battle.participants
                    .map((p) => p.billed_as || p.emcee?.stage_name || "Unknown")
                    .join(" vs ")
                : battle.name || battle.slug;

            return (
              <Link
                key={battle.id}
                href={`/battle/${battle.slug}`}
                className="group flex flex-col border border-border bg-card hover:bg-accent/40 hover:border-foreground/30 transition-all rounded-none overflow-hidden"
              >
                {/* Thumbnail & Badges */}
                <div className="relative aspect-video w-full bg-muted overflow-hidden">
                  {battle.coverUrl || battle.posterUrl ? (
                    <Image
                      src={battle.coverUrl || battle.posterUrl!}
                      alt={matchupText}
                      fill
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex items-center justify-center w-full h-full text-xs font-bold uppercase text-muted-foreground">
                      No Poster
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

                  {/* Top Badges (Format / Promo) */}
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 flex-wrap">
                    {battle.match_format && (
                      <span className="bg-black/80 backdrop-blur-sm text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 text-neutral-300 border border-white/10 rounded-none">
                        {formatMatchFormat(battle.match_format)}
                      </span>
                    )}
                    {battle.is_promo && (
                      <span className="bg-red-950/80 backdrop-blur-sm text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 text-red-300 border border-red-500/30 rounded-none">
                        Promo
                      </span>
                    )}
                  </div>

                  {/* Bottom Stats Overlay */}
                  <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[10px] font-mono font-bold text-white">
                    {battle.view_count > 0 ? (
                      <span className="flex items-center gap-1 bg-black/70 px-1.5 py-0.5 rounded-none backdrop-blur-sm">
                        <Eye className="w-3 h-3" />
                        {formatViews(battle.view_count)}
                      </span>
                    ) : (
                      <span />
                    )}
                    {battle.duration_seconds && battle.duration_seconds > 0 ? (
                      <span className="bg-black/70 px-1.5 py-0.5 rounded-none backdrop-blur-sm">
                        {Math.floor(battle.duration_seconds / 60)}m
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Content */}
                <div className="p-4 flex flex-col gap-2">
                  <h3 className="text-sm font-black uppercase tracking-tight text-foreground line-clamp-2 leading-snug group-hover:text-foreground">
                    {matchupText}
                  </h3>

                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-auto">
                    {battle.event?.event_name && (
                      <span className="truncate max-w-[160px]">
                        {battle.event.event_name}
                      </span>
                    )}
                    {battle.event?.date && (
                      <>
                        <span>•</span>
                        <span>{formatDate(battle.event.date)}</span>
                      </>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center p-12 border border-border bg-card rounded-none text-center">
          <Swords className="w-8 h-8 text-muted-foreground/40 mb-3" />
          <p className="text-sm font-bold uppercase tracking-wider text-foreground">
            No battles found
          </p>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            {searchQuery
              ? `No battles match "${searchQuery}". Try a different keyword.`
              : "No battles are currently published for this league."}
          </p>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="mt-4 px-3 py-1.5 border border-border text-xs font-bold uppercase tracking-wider text-foreground hover:bg-muted rounded-none transition-colors"
            >
              Clear Search
            </button>
          )}
        </div>
      )}
    </div>
  );
}
