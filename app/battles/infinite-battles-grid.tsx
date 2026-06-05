"use client";

import { useState, useEffect, useRef, useCallback, useTransition } from "react";
import { BattleCard } from "./battle-card";
import { BattleCardCompact } from "./battle-card-compact";
import { BattleCardPoster } from "./battle-card-poster";
import { loadMoreBattles } from "./actions";
import { cn } from "@/lib/utils";
import { LayoutGrid, RectangleVertical, Check, ChevronDown, X, SlidersHorizontal, Eye, Grid3x3 } from "@/components/ui/icons";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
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
  year = "any",
  availableYears = [],
  format = "any",
  type = "any",
  league = "any",
  availableFormats = [],
  availableTypes = [],
  availableLeagues = [],
  promo = "show",
  judged = "show",
  tournament = "show",
  unreleased = "show",
  upcoming = "show",
  fadeUnreleased = false,
}: {
  initialBattles: any[];
  totalCount: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  year?: string;
  availableYears?: string[];
  format?: string;
  type?: string;
  league?: string;
  availableFormats?: string[];
  availableTypes?: string[];
  availableLeagues?: string[];
  promo?: string;
  judged?: string;
  tournament?: string;
  unreleased?: string;
  upcoming?: string;
  fadeUnreleased?: boolean;
}) {
  const router = useRouter();
  const [battles, setBattles] = useState<any[]>(initialBattles);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialBattles.length < totalCount);
  const [viewMode, setViewMode] = useState<"standard" | "compact" | "poster">("standard");
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  // When search/sort parameters change, we need to reset the state.
  // Next.js passes down the new initialBattles, so we update state.
  useEffect(() => {
    setBattles(initialBattles);
    setPage(1);
    setHasMore(initialBattles.length < totalCount);
  }, [initialBattles, totalCount, searchQuery, sortBy, sortOrder, year, format, type, league, promo, judged, tournament, unreleased, upcoming]);

  const observerTarget = useRef<HTMLDivElement>(null);

  const fetchMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const nextPage = page + 1;
      const res = await loadMoreBattles({ page: nextPage, searchQuery, sortBy, sortOrder, year, format, type, league, promo, judged, tournament, unreleased, upcoming });
      if (res.battles.length === 0) {
        setHasMore(false);
      } else {
        setBattles((prev) => [...prev, ...res.battles]);
        setPage(nextPage);
        setHasMore(battles.length + res.battles.length < totalCount);
      }
    } catch (error) {
      console.error("Failed to load more battles:", error);
    } finally {
      setLoading(false);
    }
  }, [page, loading, hasMore, searchQuery, sortBy, sortOrder, year, format, type, league, promo, judged, tournament, unreleased, upcoming, battles.length, totalCount]);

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
    
    const isUnreleased = !battle.youtubeId;
    const fadeClass = fadeUnreleased && isUnreleased ? "opacity-30 grayscale-[0.5] hover:opacity-100 transition-opacity duration-300" : "";

    return (
      <div key={battle.id} className={fadeClass}>
        {viewMode === "poster"
          ? <BattleCardPoster battle={battle} participantsWithLabels={participantsWithLabels} />
          : viewMode === "compact"
            ? <BattleCardCompact battle={battle} participantsWithLabels={participantsWithLabels} />
            : <BattleCard battle={battle} participantsWithLabels={participantsWithLabels} />}
      </div>
    );
  });

  const renderCols = (numCols: number) => {
    const columns = Array.from({ length: numCols }, () => [] as React.ReactNode[]);
    cards.forEach((child, i) => {
      columns[i % numCols].push(child);
    });

    // In compact mode, we want smaller gaps
    const gapClass = viewMode === "compact" ? "gap-3" : "gap-5";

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



  // Build query string helper for links
  const buildQuery = (params: { page?: number; q?: string; sort?: string; order?: string; year?: string; format?: string; type?: string; league?: string; promo?: string; judged?: string; tournament?: string; unreleased?: string; upcoming?: string; fadeUnreleased?: boolean }) => {
    const search = new URLSearchParams();
    
    const q = 'q' in params ? params.q : searchQuery;
    const sBy = 'sort' in params ? params.sort : sortBy;
    const sOrder = 'order' in params ? params.order : sortOrder;

    if (q) search.set("q", q);
    if (sBy && sBy !== "date") search.set("sort", sBy);
    if (sOrder && sOrder !== "desc") search.set("order", sOrder);

    const y = 'year' in params ? params.year : year;
    const f = 'format' in params ? params.format : format;
    const t = 'type' in params ? params.type : type;
    const l = 'league' in params ? params.league : league;
    const p = 'promo' in params ? params.promo : promo;
    const j = 'judged' in params ? params.judged : judged;
    const tm = 'tournament' in params ? params.tournament : tournament;
    const ur = 'unreleased' in params ? params.unreleased : unreleased;
    const uc = 'upcoming' in params ? params.upcoming : upcoming;
    const fu = 'fadeUnreleased' in params ? params.fadeUnreleased : fadeUnreleased;

    if (y && y !== "any") search.set("year", y);
    if (f && f !== "any") search.set("format", f);
    if (t && t !== "any") search.set("type", t);
    if (l && l !== "any") search.set("league", l);
    if (p && p !== "show") search.set("promo", p);
    if (j && j !== "show") search.set("judged", j);
    if (tm && tm !== "show") search.set("tournament", tm);
    if (ur && ur !== "show") search.set("unreleased", ur);
    if (uc && uc !== "show") search.set("upcoming", uc);
    if (fu) search.set("fadeUnreleased", "true");

    return `?${search.toString()}`;
  };

  const formatLabel = (value: string) => {
    if (!value) return "—";
    if (/^\d+v\d+$/i.test(value)) return value.toLowerCase();
    return value.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(" ");
  };

  const currentYear = new Date().getFullYear();
  const latestYear = availableYears.length > 0 ? availableYears[0] : String(currentYear);
  const remainingYears = availableYears.filter(y => y !== latestYear);

  return (
    <div className="flex flex-col gap-8">
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] sm:top-[calc(5rem+env(safe-area-inset-top))] z-40 backdrop-blur-xl py-3 sm:py-1.5 border-b border-neutral-900 bg-black/80 -mx-6 px-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-3">
          {/* Top Row: Title + Mobile Icons */}
          <div className="flex items-center justify-between w-full sm:w-auto">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.15em] text-neutral-500 flex items-center gap-2">
              {battles.length.toLocaleString()} OF {totalCount.toLocaleString()} BATTLES
              {isPending && <div className="w-2 h-2 rounded-none bg-white text-black animate-pulse" />}
            </h2>

            {/* Mobile Only: Filter Toggle */}
            <div className="flex items-center gap-3 sm:hidden">
              <button
                type="button"
                className={cn("flex items-center justify-center transition-colors outline-none", isMobileFiltersOpen ? "text-white" : "text-neutral-500 hover:text-white")}
                onClick={() => setIsMobileFiltersOpen(!isMobileFiltersOpen)}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Desktop Filters Row AND Mobile Collapsible Filters */}
          <div className={cn(
            "flex-col sm:flex-row sm:items-center sm:gap-0 w-full sm:w-auto",
            isMobileFiltersOpen ? "flex mt-2" : "hidden sm:flex"
          )}>
            <div className="w-full sm:w-40 shrink-0 mb-3 sm:mb-0 mx-4">
              <BattleSearch defaultValue={searchQuery} />
            </div>


            {/* League Dropdown */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors outline-none cursor-pointer border-b border-neutral-800/50 sm:border-none bg-transparent">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-neutral-500 normal-case sm:hidden">League</span>
                    <span className={cn(league !== "any" ? "text-white" : "sm:inline-block hidden")}>{league === "any" ? "League" : league}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {league !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-neutral-400 hover:text-white opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-50 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), year: year, league: "any", format: format, type: type, sort: sortBy, order: sortOrder })}`, { scroll: false });
                          });
                        }}
                      >
                        <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      </div>
                    )}
                    <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
                  </div>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" sideOffset={0} className="w-full sm:w-56 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-neutral-800 border-none rounded-none rounded-none-b-sm rounded-none-tr-sm p-0 z-50">
                <div className="flex flex-col bg-neutral-700/50">
                  {availableLeagues.map((l) => (
                    <DropdownMenuItem key={l} asChild className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-b border-neutral-700/50 last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs", league === l ? "text-white font-bold bg-neutral-700" : "text-neutral-300 bg-neutral-800")}>
                      <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), year: year, league: l, format: format, type: type, sort: sortBy, order: sortOrder })}`} scroll={false}>
                        {l}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Format Dropdown */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors outline-none cursor-pointer border-b border-neutral-800/50 sm:border-none bg-transparent">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-neutral-500 normal-case sm:hidden">Format</span>
                    <span className={cn(format !== "any" ? "text-white" : "sm:inline-block hidden")}>{format === "any" ? "Format" : formatLabel(format)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {format !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-neutral-400 hover:text-white opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-50 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), year: year, type: type, format: "any", sort: sortBy, order: sortOrder })}`, { scroll: false });
                          });
                        }}
                      >
                        <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      </div>
                    )}
                    <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
                  </div>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" sideOffset={0} className="w-full sm:w-48 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-neutral-800 border-none rounded-none rounded-none-b-sm rounded-none-tr-sm p-0 z-50">
                <div className="flex flex-col bg-neutral-700/50">
                  {availableFormats.map((f) => (
                    <DropdownMenuItem key={f} asChild className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-b border-neutral-700/50 last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs", format === f ? "text-white font-bold bg-neutral-700" : "text-neutral-300 bg-neutral-800")}>
                      <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), year: year, type: type, format: f, sort: sortBy, order: sortOrder })}`} scroll={false}>
                        {formatLabel(f)}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Type Dropdown */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors outline-none cursor-pointer border-b border-neutral-800/50 sm:border-none bg-transparent">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-neutral-500 normal-case sm:hidden">Type</span>
                    <span className={cn(type !== "any" ? "text-white" : "sm:inline-block hidden")}>{type === "any" ? "Type" : formatLabel(type)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {type !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-neutral-400 hover:text-white opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-50 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), year: year, format: format, type: "any", sort: sortBy, order: sortOrder })}`, { scroll: false });
                          });
                        }}
                      >
                        <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      </div>
                    )}
                    <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
                  </div>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" sideOffset={0} className="w-full sm:w-56 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-neutral-800 border-none rounded-none rounded-none-b-sm rounded-none-tr-sm p-0 z-50">
                <div className="flex flex-col bg-neutral-700/50">
                  {availableTypes.map((t) => (
                    <DropdownMenuItem key={t} asChild className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-b border-neutral-700/50 last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs", type === t ? "text-white font-bold bg-neutral-700" : "text-neutral-300 bg-neutral-800")}>
                      <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), year: year, format: format, type: t, sort: sortBy, order: sortOrder })}`} scroll={false}>
                        {formatLabel(t)}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Year Dropdown */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors outline-none cursor-pointer border-b border-neutral-800/50 sm:border-none bg-transparent">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-neutral-500 normal-case sm:hidden">Decade/Year</span>
                    <span className={cn(year !== "any" ? "text-white" : "sm:inline-block hidden")}>{year === "any" ? "Year" : year === "upcoming" ? "Upcoming" : year}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {year !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-neutral-400 hover:text-white opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-50 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), year: "any", sort: sortBy, order: sortOrder })}`, { scroll: false });
                          });
                        }}
                      >
                        <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      </div>
                    )}
                    <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
                  </div>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" sideOffset={0} className="w-full sm:w-64 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-neutral-800 border-none rounded-none rounded-none-b-sm rounded-none-tr-sm p-0 z-50">
                <div className="grid grid-cols-2 gap-px bg-neutral-700/50 border-b border-neutral-700/50">
                  <DropdownMenuItem asChild className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 flex items-center justify-center relative transition-colors text-xs", year === "upcoming" ? "text-white font-bold bg-neutral-700" : "text-neutral-300 bg-neutral-800")}>
                    <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), year: "upcoming", sort: sortBy, order: sortOrder })}`} scroll={false}>
                      Upcoming
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 flex items-center justify-center relative transition-colors text-xs", year === latestYear ? "text-white font-bold bg-neutral-700" : "text-neutral-300 bg-neutral-800")}>
                    <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), year: latestYear, sort: sortBy, order: sortOrder })}`} scroll={false}>
                      {latestYear}
                    </Link>
                  </DropdownMenuItem>
                </div>

                <div className="grid grid-cols-4 gap-px bg-neutral-700/50">
                  {remainingYears.map((y) => (
                    <DropdownMenuItem key={y} asChild className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 flex items-center justify-center relative transition-colors text-xs", year === y ? "text-white font-bold bg-neutral-700" : "text-neutral-300 bg-neutral-800")}>
                      <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), year: y, sort: sortBy, order: sortOrder })}`} scroll={false}>
                        {y}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Sort Dropdown */}
            <div className="flex flex-col sm:flex-row sm:items-center w-full sm:w-auto">
              <span className="hidden sm:inline-block text-[11px] text-neutral-500 capitalize shrink-0 sm:-mr-1">Sort By</span>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-start gap-1 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors outline-none cursor-pointer border-b border-neutral-800/50 sm:border-none bg-transparent">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-neutral-500 normal-case sm:hidden">Sort By</span>
                      <span className="text-white sm:text-neutral-400 group-hover:text-white sm:data-[state=open]:text-white">
                        {sortBy === "date"
                          ? (sortOrder === "desc" ? "Newest First" : "Oldest First")
                          : sortBy === "published"
                            ? (sortOrder === "desc" ? "Recently Uploaded" : "Oldest Uploaded")
                            : (sortOrder === "desc" ? "Most Viewed" : "Least Viewed")}
                      </span>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" sideOffset={0} className="w-full sm:w-auto min-w-[130px] whitespace-nowrap max-h-[300px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-neutral-800 border-none rounded-none rounded-none-b-sm py-1 px-0 z-50">
                  <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                    Battle Date
                  </DropdownMenuLabel>
                  <DropdownMenuItem asChild className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "date" && sortOrder === "desc" ? "text-white font-bold" : "text-neutral-300")}>
                    <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), year: year !== "any" ? year : undefined, format: format !== "any" ? format : undefined, type: type !== "any" ? type : undefined })}`} scroll={false}>
                      Newest First
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "date" && sortOrder === "asc" ? "text-white font-bold" : "text-neutral-300")}>
                    <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), order: "asc", year: year !== "any" ? year : undefined, format: format !== "any" ? format : undefined, type: type !== "any" ? type : undefined })}`} scroll={false}>
                      Earliest First
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-neutral-700/50 my-1" />

                  <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                    YouTube Upload
                  </DropdownMenuLabel>
                  <DropdownMenuItem asChild className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "published" && sortOrder === "desc" ? "text-white font-bold" : "text-neutral-300")}>
                    <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sort: "published", order: "desc", year: year !== "any" ? year : undefined, format: format !== "any" ? format : undefined, type: type !== "any" ? type : undefined })}`} scroll={false}>
                      Recently Uploaded
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "published" && sortOrder === "asc" ? "text-white font-bold" : "text-neutral-300")}>
                    <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sort: "published", order: "asc", year: year !== "any" ? year : undefined, format: format !== "any" ? format : undefined, type: type !== "any" ? type : undefined })}`} scroll={false}>
                      Oldest Uploaded
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-neutral-700/50 my-1" />

                  <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                    Battle Views
                  </DropdownMenuLabel>
                  <DropdownMenuItem asChild className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "views" && sortOrder === "desc" ? "text-white font-bold" : "text-neutral-300")}>
                    <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sort: "views", year: year !== "any" ? year : undefined, format: format !== "any" ? format : undefined, type: type !== "any" ? type : undefined })}`} scroll={false}>
                      Most Viewed
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "views" && sortOrder === "asc" ? "text-white font-bold" : "text-neutral-300")}>
                    <Link href={`/battles/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sort: "views", order: "asc", year: year !== "any" ? year : undefined, format: format !== "any" ? format : undefined, type: type !== "any" ? type : undefined })}`} scroll={false}>
                      Least Viewed
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>


            {/* View Filters Dropdown */}
            <div className="flex flex-col sm:flex-row sm:items-center w-full sm:w-auto">
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-start gap-1 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors outline-none cursor-pointer border-b border-neutral-800/50 sm:border-none bg-transparent">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-neutral-500 normal-case sm:hidden">Filters</span>
                      <Eye className="w-4 h-4 transition-colors hidden sm:block" />
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={0} className="w-full sm:w-64 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-neutral-800 border-none rounded-none rounded-none-b-sm p-0 z-50">
                  <div className="flex items-center justify-between px-3 py-2.5 border-b border-neutral-700/50">
                    <span className="text-xs font-semibold text-white">Fade not yet uploaded</span>
                    <Switch
                      checked={fadeUnreleased}
                      onCheckedChange={(checked) => {
                        startTransition(() => {
                          router.push(`/battles/all${buildQuery({ page: 1, fadeUnreleased: checked })}`, { scroll: false });
                        });
                      }}
                      className="data-[state=checked]:bg-neutral-600"
                    />
                  </div>
                  
                  <div className="flex flex-col bg-neutral-700/50 pb-1 pt-1">
                    <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                      Content Filters
                    </DropdownMenuLabel>
                    
                    <DropdownMenuItem asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-b border-neutral-700/50 last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-neutral-300">
                      <Link href={`/battles/all${buildQuery({ page: 1, promo: promo === "show" ? "hide" : "show" })}`} scroll={false} className="w-full">
                        {promo === "show" ? "Hide promo battles" : "Show promo battles"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-b border-neutral-700/50 last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-neutral-300">
                      <Link href={`/battles/all${buildQuery({ page: 1, judged: judged === "show" ? "hide" : "show" })}`} scroll={false} className="w-full">
                        {judged === "show" ? "Hide judged battles" : "Show judged battles"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-b border-neutral-700/50 last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-neutral-300">
                      <Link href={`/battles/all${buildQuery({ page: 1, tournament: tournament === "show" ? "hide" : "show" })}`} scroll={false} className="w-full">
                        {tournament === "show" ? "Hide tournament battles" : "Show tournament battles"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-b border-neutral-700/50 last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-neutral-300">
                      <Link href={`/battles/all${buildQuery({ page: 1, unreleased: unreleased === "show" ? "hide" : "show" })}`} scroll={false} className="w-full">
                        {unreleased === "show" ? "Hide unreleased battles" : "Show unreleased battles"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-neutral-300">
                      <Link href={`/battles/all${buildQuery({ page: 1, upcoming: upcoming === "show" ? "hide" : "show" })}`} scroll={false} className="w-full">
                        {upcoming === "show" ? "Hide upcoming battles" : "Show upcoming battles"}
                      </Link>
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>


            {/* Desktop View Toggles */}
            <div className="hidden sm:flex items-center gap-2 ml-2 order-last">
              <button
                type="button"
                className={cn("flex items-center justify-center transition-colors outline-none", viewMode === "poster" ? "text-white" : "text-neutral-500 hover:text-white")}
                onClick={() => setViewMode("poster")}
              >
                <Grid3x3 className={cn("w-4 h-4 transition-colors", viewMode === "poster" ? "fill-current" : "")} />
              </button>
              <button
                type="button"
                className={cn("flex items-center justify-center transition-colors outline-none", viewMode === "compact" ? "text-white" : "text-neutral-500 hover:text-white")}
                onClick={() => setViewMode("compact")}
              >
                <LayoutGrid className={cn("w-4 h-4 transition-colors", viewMode === "compact" ? "fill-current" : "")} />
              </button>
              <button
                type="button"
                className={cn("flex items-center justify-center transition-colors outline-none", viewMode === "standard" ? "text-white" : "text-neutral-500 hover:text-white")}
                onClick={() => setViewMode("standard")}
              >
                <RectangleVertical className={cn("w-4 h-4 transition-colors", viewMode === "standard" ? "fill-current" : "")} />
              </button>
            </div>
          </div>
        </div>
      </div>
      {!battles.length ? (
        <div className="flex flex-col items-center justify-center py-24 mt-4">
          <div className="relative w-80 sm:w-[480px] aspect-video rounded-none overflow-hidden opacity-90 mb-6 pointer-events-none">
            <Image
              src="/images/placeholders/zero-results.jpeg"
              alt="No results"
              fill
              className="object-cover"
            />
          </div>
          <p className="text-base text-neutral-500 tracking-wide font-medium">0 battles found :(</p>
        </div>
      ) : viewMode === "poster" ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6 items-start">
          {cards}
        </div>
      ) : viewMode === "compact" ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3 items-start">
          {cards}
        </div>
      ) : (
        <>
          <div className="block sm:hidden">
            <div className="grid grid-cols-2 gap-3 items-start">
              {battles.map(battle => {
                const participantsWithLabels = battle.participants.map((p: any, idx: number) => ({
                  ...p,
                  label: getParticipantLetter(idx),
                }));
                const isUnreleased = !battle.youtubeId;
                const fadeClass = fadeUnreleased && isUnreleased ? "opacity-30 grayscale-[0.5] hover:opacity-100 transition-opacity duration-300" : "";
                
                return (
                  <div key={battle.id} className={fadeClass}>
                    <BattleCardCompact battle={battle} participantsWithLabels={participantsWithLabels} />
                  </div>
                );
              })}
            </div>
          </div>
          <div className="hidden sm:block md:hidden">
            {renderCols(2)}
          </div>
          <div className="hidden md:block lg:hidden">
            {renderCols(3)}
          </div>
          <div className="hidden lg:block">
            {renderCols(4)}
          </div>
        </>
      )}

      {hasMore && (
        <div ref={observerTarget} className="flex items-center justify-center py-12">
          <div className="flex flex-col items-center gap-4 text-neutral-500">
            <div className="h-6 w-6 animate-spin rounded-none border-2 border-purple-600 border-t-transparent" />
            <span className="text-[10px] font-bold uppercase tracking-widest">Loading Archives...</span>
          </div>
        </div>
      )}

      {!hasMore && battles.length > 0 && (
        <div className="flex items-center justify-center py-12 border-t border-neutral-900 mt-4">
          <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-600">End of Archives</span>
        </div>
      )}
    </div>
  );
}
