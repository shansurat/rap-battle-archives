"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { BattleCard } from "./battle-card";
import { BattleCardCompact } from "./battle-card-compact";
import { loadMoreBattles } from "./actions";
import { cn } from "@/lib/utils";
import { LayoutGrid, Grid3x3, Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BattleSearch } from "./battle-search";

// Assign participant letters: a, b, c, ...
function getParticipantLetter(idx: number) {
  return String.fromCharCode(97 + idx); // 97 = 'a'
}

export function InfiniteBattlesGrid({
  initialBattles,
  totalCount,
  searchQuery = "",
  sortBy = "date",
  sortOrder = "desc",
}: {
  initialBattles: any[];
  totalCount: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}) {
  const [battles, setBattles] = useState<any[]>(initialBattles);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialBattles.length < totalCount);
  const [viewMode, setViewMode] = useState<"standard" | "compact">("standard");

  // When search/sort parameters change, we need to reset the state.
  // Next.js passes down the new initialBattles, so we update state.
  useEffect(() => {
    setBattles(initialBattles);
    setPage(1);
    setHasMore(initialBattles.length < totalCount);
  }, [initialBattles, totalCount, searchQuery, sortBy, sortOrder]);

  const observerTarget = useRef<HTMLDivElement>(null);

  const fetchMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const nextPage = page + 1;
      const res = await loadMoreBattles({ page: nextPage, searchQuery, sortBy, sortOrder });
      if (res.battles.length === 0) {
        setHasMore(false);
      } else {
        setBattles((prev) => [...prev, ...res.battles]);
        setPage(nextPage);
        if (battles.length + res.battles.length >= res.count) {
          setHasMore(false);
        }
      }
    } catch (error) {
      console.error("Failed to load more battles:", error);
    } finally {
      setLoading(false);
    }
  }, [page, loading, hasMore, searchQuery, sortBy, sortOrder, battles.length]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          fetchMore();
        }
      },
      { threshold: 0.1, rootMargin: "200px" } // Load a bit before it comes into view
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [fetchMore]);

  const cards = battles.map((battle) => {
    const participantsWithLabels = battle.participants.map((p: any, idx: number) => ({
      ...p,
      label: getParticipantLetter(idx),
    }));
    return viewMode === "compact" 
      ? <BattleCardCompact key={battle.id} battle={battle} participantsWithLabels={participantsWithLabels} />
      : <BattleCard key={battle.id} battle={battle} participantsWithLabels={participantsWithLabels} />;
  });

  const renderCols = (numCols: number) => {
    const columns = Array.from({ length: numCols }, () => [] as React.ReactNode[]);
    cards.forEach((child, i) => {
      columns[i % numCols].push(child);
    });
    
    // In compact mode, we want smaller gaps
    const gapClass = viewMode === "compact" ? "gap-4" : "gap-8";
    
    return (
      <div 
        className={cn(
          "grid items-start", 
          gapClass,
          numCols === 1 ? "grid-cols-1" : 
          numCols === 2 ? "grid-cols-2" : 
          numCols === 3 ? "grid-cols-3" : 
          numCols === 4 ? "grid-cols-4" : 
          numCols === 5 ? "grid-cols-5" : 
          numCols === 6 ? "grid-cols-6" : "grid-cols-1"
        )}
      >
        {columns.map((col, i) => (
          <div key={i} className={cn("flex flex-col", gapClass)}>
            {col}
          </div>
        ))}
      </div>
    );
  };

  if (!battles.length) {
    return (
      <div className="flex h-64 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950/20 text-zinc-400">
        <p>No battles found.</p>
      </div>
    );
  }

  // Build query string helper for links
  const buildQuery = (params: Record<string, string | number>) => {
    const parts = Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`);
    return parts.length ? `?${parts.join("&")}` : "";
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="sticky top-20 z-40 flex flex-col gap-3 backdrop-blur-xl py-4 border-b border-zinc-900 bg-zinc-950/80 -mx-6 px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 px-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-zinc-400">
            {battles.length.toLocaleString()} OF {totalCount.toLocaleString()} BATTLES
          </h2>

          <div className="flex items-center gap-6">
            <div className="w-full sm:w-48 shrink-0">
              <BattleSearch defaultValue={searchQuery} />
            </div>

            <div className="h-4 w-px bg-zinc-800" />

            {/* Sort Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-zinc-200 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-zinc-600 rounded">
                  <span className="text-zinc-600 font-normal mr-1 hidden sm:inline-block">Sort by</span>
                  {sortBy === "views" ? "BATTLE VIEWS" : "BATTLE DATE"}
                  <ChevronDown className="w-3.5 h-3.5 ml-1 opacity-50" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-48 bg-zinc-800/95 border-zinc-700/50 backdrop-blur-xl text-zinc-300 shadow-2xl p-0 overflow-hidden" align="end" sideOffset={8}>
                
                <DropdownMenuLabel className="text-[11px] font-normal text-zinc-400 pt-3 pb-1 px-3 uppercase tracking-widest border-b border-zinc-700/50 mb-1 mx-2">
                  Battle Date
                </DropdownMenuLabel>
                <DropdownMenuItem asChild className="cursor-pointer focus:bg-zinc-700/50 focus:text-white rounded-md mx-1 py-1.5 px-2 pl-8 relative transition-colors text-sm">
                  <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}) })}`} scroll={false}>
                    {sortBy === "date" && sortOrder === "desc" && <Check className="w-3.5 h-3.5 absolute left-2 text-green-500 font-bold" />}
                    Newest First
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer focus:bg-zinc-700/50 focus:text-white rounded-md mx-1 py-1.5 px-2 pl-8 relative transition-colors text-sm">
                  <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), order: "asc" })}`} scroll={false}>
                    {sortBy === "date" && sortOrder === "asc" && <Check className="w-3.5 h-3.5 absolute left-2 text-green-500 font-bold" />}
                    Earliest First
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuLabel className="text-[11px] font-normal text-zinc-400 pt-4 pb-1 px-3 uppercase tracking-widest border-b border-zinc-700/50 mb-1 mx-2 mt-1">
                  Battle Views
                </DropdownMenuLabel>
                <DropdownMenuItem asChild className="cursor-pointer focus:bg-zinc-700/50 focus:text-white rounded-md mx-1 py-1.5 px-2 pl-8 relative transition-colors text-sm">
                  <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sort: "views" })}`} scroll={false}>
                    {sortBy === "views" && sortOrder === "desc" && <Check className="w-3.5 h-3.5 absolute left-2 text-green-500 font-bold" />}
                    Most Viewed First
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer focus:bg-zinc-700/50 focus:text-white rounded-md mx-1 py-1.5 px-2 pl-8 relative mb-2 transition-colors text-sm">
                  <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sort: "views", order: "asc" })}`} scroll={false}>
                    {sortBy === "views" && sortOrder === "asc" && <Check className="w-3.5 h-3.5 absolute left-2 text-green-500 font-bold" />}
                    Least Viewed First
                  </Link>
                </DropdownMenuItem>

              </DropdownMenuContent>
            </DropdownMenu>

            <div className="h-4 w-px bg-zinc-800" />

            {/* View toggle */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setViewMode("standard")}
                className={cn(
                  "p-1.5 rounded-sm transition-colors",
                  viewMode === "standard" ? "bg-zinc-700/80 text-zinc-100 shadow-sm" : "text-zinc-500 hover:text-zinc-300"
                )}
                title="Standard View"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("compact")}
                className={cn(
                  "p-1.5 rounded-sm transition-colors",
                  viewMode === "compact" ? "bg-zinc-700/80 text-zinc-100 shadow-sm" : "text-zinc-500 hover:text-zinc-300"
                )}
                title="Compact View"
              >
                <Grid3x3 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {viewMode === "compact" ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4 items-start">
          {cards}
        </div>
      ) : (
        <>
          <div className="block sm:hidden">
            {renderCols(1)}
          </div>
          <div className="hidden sm:block lg:hidden">
            {renderCols(2)}
          </div>
          <div className="hidden lg:block">
            {renderCols(3)}
          </div>
        </>
      )}

      {hasMore && (
        <div ref={observerTarget} className="flex items-center justify-center py-12">
          <div className="flex flex-col items-center gap-4 text-zinc-500">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-red-600 border-t-transparent" />
            <span className="text-[10px] font-bold uppercase tracking-widest">Loading Archives...</span>
          </div>
        </div>
      )}

      {!hasMore && battles.length > 0 && (
        <div className="flex items-center justify-center py-12 border-t border-zinc-900 mt-4">
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">End of Archives</span>
        </div>
      )}
    </div>
  );
}
