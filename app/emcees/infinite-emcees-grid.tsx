"use client";

import { useState, useEffect, useRef, useCallback, useTransition } from "react";
import { EmceeCard } from "./emcee-card";
import { EmceeCardCompact } from "./emcee-card-compact";
import { loadMoreEmcees } from "./actions";
import { cn } from "@/lib/utils";
import { LayoutGrid, RectangleVertical, Check, ChevronDown, X, SlidersHorizontal, Activity, Users, MapPin, Eye, Info } from "@/components/ui/icons";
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Switch } from "@/components/ui/switch";
import { EmceeSearch } from "./emcee-search";

export function InfiniteEmceesGrid({
  initialEmcees,
  totalCount,
  searchQuery = "",
  sortBy = "name",
  sortOrder = "asc",
  crew = "any",
  region = "any",
  battleRange = "any",
  availableCrews = [],
  availableRegions = [],
  avatarless = "show",
  zeroBattles = "show",
  nonTournament = "show",
  nonWinners = "show",
  showWinLoss = false,
  winLossAccuracy,
  missingRecords,
  missingBattles = [],
  soloWinLoss = false,
}: {
  initialEmcees: any[];
  totalCount: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  crew?: string;
  region?: string;
  battleRange?: string;
  availableCrews?: string[];
  availableRegions?: string[];
  avatarless?: string;
  zeroBattles?: string;
  nonTournament?: string;
  nonWinners?: string;
  showWinLoss?: boolean;
  soloWinLoss?: boolean;
  winLossAccuracy?: string;
  missingRecords?: number;
  missingBattles?: string[];
}) {
  const router = useRouter();
  const [emcees, setEmcees] = useState<any[]>(initialEmcees);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialEmcees.length < totalCount);
  const [viewMode, setViewMode] = useState<"standard" | "compact">("standard");

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setViewMode("compact");
    }
  }, []);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setEmcees(initialEmcees);
    setPage(1);
    setHasMore(initialEmcees.length < totalCount);
  }, [initialEmcees, totalCount, searchQuery, sortBy, sortOrder, crew, region, battleRange]);

  const observerTarget = useRef<HTMLDivElement>(null);

  const fetchMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const nextPage = page + 1;
      const res = await loadMoreEmcees({ page: nextPage, searchQuery, sortBy, sortOrder, crew, region, battleRange });
      if (res.emcees.length === 0) {
        setHasMore(false);
      } else {
        setEmcees((prev) => {
          const next = [...prev, ...res.emcees];
          setHasMore(next.length < totalCount);
          return next;
        });
        setPage(nextPage);
      }
    } catch (error) {
      console.error("Failed to load more emcees:", error);
    } finally {
      setLoading(false);
    }
  }, [page, loading, hasMore, searchQuery, sortBy, sortOrder, crew, region, battleRange, totalCount]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          fetchMore();
        }
      },
      { threshold: 0.1 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [fetchMore]);

  const buildQuery = (params: { page?: number; q?: string; sortBy?: string; sortOrder?: string; crew?: string; region?: string; battleRange?: string; avatarless?: string; zeroBattles?: string; nonTournament?: string; nonWinners?: string; showWinLoss?: boolean; soloWinLoss?: boolean; }) => {
    const search = new URLSearchParams();
    
    const q = 'q' in params ? params.q : searchQuery;
    const sBy = 'sortBy' in params ? params.sortBy : sortBy;
    const sOrder = 'sortOrder' in params ? params.sortOrder : sortOrder;

    if (q) search.set("q", q);
    if (sBy && sBy !== "name") search.set("sortBy", sBy);
    if (sOrder && sOrder !== "asc") search.set("sortOrder", sOrder);

    const c = 'crew' in params ? params.crew : crew;
    const r = 'region' in params ? params.region : region;
    const b = 'battleRange' in params ? params.battleRange : battleRange;
    const a = 'avatarless' in params ? params.avatarless : avatarless;
    const z = 'zeroBattles' in params ? params.zeroBattles : zeroBattles;
    const nt = 'nonTournament' in params ? params.nonTournament : nonTournament;
    const nw = 'nonWinners' in params ? params.nonWinners : nonWinners;
    const wl = 'showWinLoss' in params ? params.showWinLoss : showWinLoss;
    const swl = 'soloWinLoss' in params ? params.soloWinLoss : soloWinLoss;

    if (c && c !== "any") search.set("crew", c);
    if (r && r !== "any") search.set("region", r);
    if (b && b !== "any") search.set("battleRange", b);
    if (a && a !== "show") search.set("avatarless", a);
    if (z && z !== "show") search.set("zeroBattles", z);
    if (nt && nt !== "show") search.set("nonTournament", nt);
    if (nw && nw !== "show") search.set("nonWinners", nw);
    if (wl) search.set("showWinLoss", "true");
    if (swl) search.set("soloWinLoss", "true");

    return `?${search.toString()}`;
  };

  const battleRangeOptions = [
    { label: "1 to 5", value: "0-5" },
    { label: "5 to 10", value: "5-10" },
    { label: "10 to 15", value: "10-15" },
    { label: "15 to 20", value: "15-20" },
    { label: "20+", value: "20-999" }
  ];

  return (
    <div className="flex flex-col gap-8">
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] sm:top-[calc(5rem+env(safe-area-inset-top))] z-40 backdrop-blur-xl py-3 sm:py-1.5 border-b border-border bg-background/80 -mx-4 sm:-mx-6 px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-3">
          {/* Top Row: Title + Mobile Icons */}
          <div className="flex items-center justify-between w-full sm:w-auto">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground flex items-center gap-2">
              {emcees.length.toLocaleString()} OF {totalCount.toLocaleString()} EMCEES
              {(isPending || loading) && <div className="w-2 h-2 rounded-none bg-foreground text-background animate-pulse" />}
            </h2>

            {/* Mobile Only: Filter Toggle */}
            <div className="flex items-center gap-3 sm:hidden">
              <button
                type="button"
                className={cn("flex items-center justify-center transition-colors outline-none", isMobileFiltersOpen ? "text-foreground" : "text-muted-foreground hover:text-white")}
                onClick={() => setIsMobileFiltersOpen(!isMobileFiltersOpen)}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Desktop Filters Row AND Mobile Collapsible Filters */}
          <div className={cn(
            "w-full sm:w-auto",
            isMobileFiltersOpen ? "flex flex-col mt-3 gap-3" : "hidden sm:flex sm:flex-row sm:items-center sm:gap-0"
          )}>
            <div className="w-full sm:w-40 shrink-0">
              <EmceeSearch defaultValue={searchQuery} />
            </div>
            
            <div className={cn(
              "w-full sm:w-auto sm:flex sm:flex-row sm:items-center",
              isMobileFiltersOpen ? "grid grid-cols-2 gap-x-2 gap-y-0" : ""
            )}>

            {/* Crew Dropdown */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors outline-none cursor-pointer border-b border-neutral-700/50 sm:border-none bg-transparent">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-neutral-500 normal-case sm:hidden">Crew</span>
                    <span className={cn(crew !== "any" ? "text-foreground" : "sm:inline-block hidden")}>{crew === "any" ? "Crew" : crew}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {crew !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-muted-foreground hover:text-white opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-30 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), crew: "any", region: region, battleRange: battleRange, sortBy: sortBy, sortOrder: sortOrder })}`, { scroll: false });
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
                  {availableCrews.map((c) => (
                    <DropdownMenuItem 
                      key={c} 
                      asChild
                      className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-b border-neutral-700/50 last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs", crew === c ? "text-white font-bold bg-neutral-700" : "text-neutral-300 bg-neutral-800")}
                    >
                      <Link href={`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), crew: c, region: region, battleRange: battleRange, sortBy: sortBy, sortOrder: sortOrder })}`} scroll={false} className="w-full">
                        {c}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Region Dropdown */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors outline-none cursor-pointer border-b border-neutral-700/50 sm:border-none bg-transparent">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-neutral-500 normal-case sm:hidden">Region</span>
                    <span className={cn(region !== "any" ? "text-foreground" : "sm:inline-block hidden")}>{region === "any" ? "Region" : region}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {region !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-muted-foreground hover:text-white opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-30 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), crew: crew, region: "any", battleRange: battleRange, sortBy: sortBy, sortOrder: sortOrder })}`, { scroll: false });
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
                  {availableRegions.map((r) => (
                    <DropdownMenuItem 
                      key={r} 
                      asChild
                      className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-b border-neutral-700/50 last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs", region === r ? "text-white font-bold bg-neutral-700" : "text-neutral-300 bg-neutral-800")}
                    >
                      <Link href={`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), crew: crew, region: r, battleRange: battleRange, sortBy: sortBy, sortOrder: sortOrder })}`} scroll={false} className="w-full">
                        {r}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* BattleRange Dropdown */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors outline-none cursor-pointer border-b border-neutral-700/50 sm:border-none bg-transparent">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-neutral-500 normal-case sm:hidden">Battles</span>
                    <span className={cn(battleRange !== "any" ? "text-foreground" : "sm:inline-block hidden")}>{battleRange === "any" ? "Battles" : battleRangeOptions.find(b => b.value === battleRange)?.label || battleRange}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {battleRange !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-muted-foreground hover:text-white opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-30 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), crew: crew, region: region, battleRange: "any", sortBy: sortBy, sortOrder: sortOrder })}`, { scroll: false });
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
                  {battleRangeOptions.map((b) => (
                    <DropdownMenuItem 
                      key={b.value} 
                      asChild
                      className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-b border-neutral-700/50 last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs", battleRange === b.value ? "text-white font-bold bg-neutral-700" : "text-neutral-300 bg-neutral-800")}
                    >
                      <Link href={`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), crew: crew, region: region, battleRange: b.value, sortBy: sortBy, sortOrder: sortOrder })}`} scroll={false} className="w-full">
                        {b.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Sort Dropdown */}
            <div className="flex flex-col sm:flex-row sm:items-center w-full sm:w-auto">
              <span className="hidden sm:inline-block text-[11px] text-muted-foreground capitalize shrink-0 sm:-mr-1">Sort By</span>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-start gap-1 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors outline-none cursor-pointer border-b border-neutral-700/50 sm:border-none bg-transparent">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-neutral-500 normal-case sm:hidden">Sort By</span>
                      <span className="text-foreground sm:text-muted-foreground group-hover:text-white sm:data-[state=open]:text-white">
                        {sortBy === "name" ? (sortOrder === "asc" ? "Name (A-Z)" : "Name (Z-A)") 
                          : sortBy === "battles" ? (sortOrder === "desc" ? "Battles (Highest)" : "Battles (Lowest)") 
                          : sortBy === "tournaments" ? (sortOrder === "desc" ? "Tournaments Joined (Highest)" : "Tournaments Joined (Lowest)")
                          : sortBy === "tournaments-won" ? (sortOrder === "desc" ? "Tournaments Won (Highest)" : "Tournaments Won (Lowest)")
                          : sortBy === "views" ? (sortOrder === "desc" ? "Total Views (Highest)" : "Total Views (Lowest)")
                          : sortBy === "published" ? (sortOrder === "desc" ? "Most Recent" : "Oldest")
                          : sortBy === "win-loss" ? (sortOrder === "desc" ? "Win-Loss (Highest)" : "Win-Loss (Lowest)")
                          : sortBy === "wins" ? (sortOrder === "desc" ? "Total Wins (Highest)" : "Total Wins (Lowest)")
                          : sortBy === "losses" ? (sortOrder === "desc" ? "Total Losses (Highest)" : "Total Losses (Lowest)")
                          : sortBy === "win-rate" ? (sortOrder === "desc" ? "Win Rate (Highest)" : "Win Rate (Lowest)")
                          : sortBy}
                      </span>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" sideOffset={0} className="w-full sm:w-auto min-w-[130px] whitespace-nowrap max-h-[450px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-neutral-800 border-none rounded-none rounded-none-b-sm py-1 px-0 z-50">
                  <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                    Name
                  </DropdownMenuLabel>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "name" && sortOrder === "asc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "name", sortOrder: "asc" })}`, { scroll: false }));
                    }}
                  >
                    A-Z
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "name" && sortOrder === "desc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "name", sortOrder: "desc" })}`, { scroll: false }));
                    }}
                  >
                    Z-A
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-neutral-700/50 my-1" />

                  <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                    Battles
                  </DropdownMenuLabel>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "battles" && sortOrder === "desc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "battles", sortOrder: "desc" })}`, { scroll: false }));
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "battles" && sortOrder === "asc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "battles", sortOrder: "asc" })}`, { scroll: false }));
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>
                  
                  <DropdownMenuSeparator className="bg-neutral-700/50 my-1" />

                  <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                    Tournaments Joined
                  </DropdownMenuLabel>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "tournaments" && sortOrder === "desc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "tournaments", sortOrder: "desc" })}`, { scroll: false }));
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "tournaments" && sortOrder === "asc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "tournaments", sortOrder: "asc" })}`, { scroll: false }));
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-neutral-700/50 my-1" />

                  <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                    Tournaments Won
                  </DropdownMenuLabel>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "tournaments-won" && sortOrder === "desc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "tournaments-won", sortOrder: "desc" })}`, { scroll: false }));
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "tournaments-won" && sortOrder === "asc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "tournaments-won", sortOrder: "asc" })}`, { scroll: false }));
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-neutral-700/50 my-1" />

                  <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                    Win Rate
                  </DropdownMenuLabel>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "win-rate" && sortOrder === "desc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "win-rate", sortOrder: "desc" })}`, { scroll: false }));
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "win-rate" && sortOrder === "asc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "win-rate", sortOrder: "asc" })}`, { scroll: false }));
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-neutral-700/50 my-1" />

                  <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                    Win-Loss Record
                  </DropdownMenuLabel>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "win-loss" && sortOrder === "desc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "win-loss", sortOrder: "desc" })}`, { scroll: false }));
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "win-loss" && sortOrder === "asc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "win-loss", sortOrder: "asc" })}`, { scroll: false }));
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-neutral-700/50 my-1" />

                  <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                    Total Wins
                  </DropdownMenuLabel>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "wins" && sortOrder === "desc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "wins", sortOrder: "desc" })}`, { scroll: false }));
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "wins" && sortOrder === "asc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "wins", sortOrder: "asc" })}`, { scroll: false }));
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-neutral-700/50 my-1" />

                  <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                    Total Losses
                  </DropdownMenuLabel>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "losses" && sortOrder === "desc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "losses", sortOrder: "desc" })}`, { scroll: false }));
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "losses" && sortOrder === "asc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "losses", sortOrder: "asc" })}`, { scroll: false }));
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-neutral-700/50 my-1" />
                  <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                    Total Views
                  </DropdownMenuLabel>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "views" && sortOrder === "desc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "views", sortOrder: "desc" })}`, { scroll: false }));
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "views" && sortOrder === "asc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "views", sortOrder: "asc" })}`, { scroll: false }));
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-neutral-700/50 my-1" />

                  <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                    Recently Published
                  </DropdownMenuLabel>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "published" && sortOrder === "desc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "published", sortOrder: "desc" })}`, { scroll: false }));
                    }}
                  >
                    Most Recent
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    className={cn("cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 relative transition-colors text-xs", sortBy === "published" && sortOrder === "asc" ? "text-white font-bold" : "text-neutral-300")}
                    onSelect={() => {
                      startTransition(() => router.push(`/emcees/all${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sortBy: "published", sortOrder: "asc" })}`, { scroll: false }));
                    }}
                  >
                    Oldest
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* View Filters Dropdown */}
            <div className="flex flex-col sm:flex-row sm:items-center w-full sm:w-auto">
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-start gap-1 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors outline-none cursor-pointer border-b border-neutral-700/50 sm:border-none bg-transparent">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-neutral-500 normal-case sm:hidden">Filters</span>
                      <Eye className="w-4 h-4 transition-colors hidden sm:block" />
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={0} className="w-full sm:w-64 max-h-[500px] overflow-y-auto bg-neutral-800 border-none rounded-none rounded-none-b-sm p-0 z-50">
                  <div className="flex items-center justify-between px-3 py-2.5 border-b border-neutral-700/50">
                    <span className="text-xs font-semibold text-foreground">Show win/loss record</span>
                    <Switch
                      checked={showWinLoss}
                      onCheckedChange={(checked) => {
                        startTransition(() => {
                          router.push(`/emcees/all${buildQuery({ page: 1, showWinLoss: checked, soloWinLoss })}`, { scroll: false });
                        });
                      }}
                      className="data-[state=checked]:bg-primary"
                    />
                  </div>

                  {showWinLoss && (
                    <div className="flex items-center justify-between px-3 py-2.5 border-b border-neutral-700/50">
                      <span className="text-xs font-semibold text-foreground">1v1 battles only</span>
                      <Switch
                        checked={soloWinLoss}
                        onCheckedChange={(checked) => {
                          startTransition(() => {
                            router.push(`/emcees/all${buildQuery({ page: 1, showWinLoss, soloWinLoss: checked })}`, { scroll: false });
                          });
                        }}
                        className="data-[state=checked]:bg-primary"
                      />
                    </div>
                  )}
                  
                  <div className="flex flex-col bg-neutral-700/50 pb-1 pt-1">
                    <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500">
                      Content Filters
                    </DropdownMenuLabel>
                    
                    <DropdownMenuItem asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-b border-neutral-700/50 last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-neutral-300">
                      <Link href={`/emcees/all${buildQuery({ page: 1, avatarless: avatarless === "show" ? "hide" : "show" })}`} scroll={false} className="w-full">
                        {avatarless === "show" ? "Hide avatarless emcees" : "Show avatarless emcees"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-b border-neutral-700/50 last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-neutral-300">
                      <Link href={`/emcees/all${buildQuery({ page: 1, zeroBattles: zeroBattles === "show" ? "hide" : "show" })}`} scroll={false} className="w-full">
                        {zeroBattles === "show" ? "Hide zero battle emcees" : "Show zero battle emcees"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-b border-neutral-700/50 last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-neutral-300">
                      <Link href={`/emcees/all${buildQuery({ page: 1, nonTournament: nonTournament === "show" ? "hide" : "show" })}`} scroll={false} className="w-full">
                        {nonTournament === "show" ? "Hide non-tournament emcees" : "Show non-tournament emcees"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white data-[highlighted]:bg-neutral-700 data-[highlighted]:text-white rounded-none outline-none focus:outline-none border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-neutral-300">
                      <Link href={`/emcees/all${buildQuery({ page: 1, nonWinners: nonWinners === "show" ? "hide" : "show" })}`} scroll={false} className="w-full">
                        {nonWinners === "show" ? "Hide non-winners" : "Show non-winners"}
                      </Link>
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            </div>

            {/* Desktop View Toggles */}
            <div className="hidden sm:flex items-center gap-2 ml-2 order-last">
              <button
                type="button"
                className={cn("flex items-center justify-center transition-colors outline-none", viewMode === "compact" ? "text-foreground" : "text-muted-foreground hover:text-white")}
                onClick={() => setViewMode("compact")}
              >
                <LayoutGrid className={cn("w-4 h-4 transition-colors", viewMode === "compact" ? "fill-current" : "")} />
              </button>
              <button
                type="button"
                className={cn("flex items-center justify-center transition-colors outline-none", viewMode === "standard" ? "text-foreground" : "text-muted-foreground hover:text-white")}
                onClick={() => setViewMode("standard")}
              >
                <RectangleVertical className={cn("w-4 h-4 transition-colors", viewMode === "standard" ? "fill-current" : "")} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {(showWinLoss || ["win-loss", "wins", "losses", "win-rate"].includes(sortBy)) && winLossAccuracy && winLossAccuracy !== "100.0" && (
        <div className="bg-primary/10 border border-primary/20 text-primary px-4 py-3 rounded-none text-xs mb-[-1rem] flex gap-2">
          <Info className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
          <div className="flex-1">
            <strong>Note:</strong> Win/Loss records are based on available judging data. Currently, <strong>{winLossAccuracy}%</strong> of judged (non-promo) battles have results recorded.{" "}
            {missingRecords && missingRecords > 0 ? (
              <span className="inline-block">
                There are{" "}
                <TooltipProvider delayDuration={0}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="underline decoration-dotted underline-offset-4 cursor-help opacity-90 hover:opacity-100 transition-opacity">
                        <strong>{missingRecords}</strong> judged battles
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="top" align="center" className="max-w-[300px] bg-neutral-900 border-neutral-800 text-neutral-300 p-3">
                      <p className="font-bold text-white text-xs mb-2 uppercase tracking-widest">Missing Results</p>
                      <ul className="text-xs space-y-1">
                        {missingBattles.slice(0, 10).map((b, i) => (
                          <li key={i} className="truncate">
                            • {b}
                          </li>
                        ))}
                        {missingBattles.length > 10 && (
                          <li className="text-neutral-500 italic mt-1">...and {missingBattles.length - 10} more</li>
                        )}
                      </ul>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                {" "}that do not have any recorded results yet.
              </span>
            ) : null}
            {["win-loss", "wins", "losses", "win-rate"].includes(sortBy) && (
              <span className="block mt-1 opacity-80 text-[11px]">
                Emcees with 0 wins and 0 losses are hidden when sorting by win/loss metrics.
              </span>
            )}
          </div>
        </div>
      )}

      {/* Grid */}
      <div 
        className={cn(
          "grid gap-4 sm:gap-6",
          viewMode === "standard" 
            ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" 
            : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
        )}
      >
        {emcees.map((emcee) => (
          viewMode === "standard" ? (
            <EmceeCard key={emcee.id} emcee={emcee} showWinLoss={showWinLoss} />
          ) : (
            <EmceeCardCompact key={emcee.id} emcee={emcee} showWinLoss={showWinLoss} />
          )
        ))}
      </div>

      {/* States */}
      {emcees.length === 0 && !loading && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-none bg-card flex items-center justify-center mb-4">
            <Activity className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-xl font-bold text-foreground mb-2 uppercase tracking-tight">No emcees found</h3>
          <p className="text-muted-foreground text-sm max-w-xs">
            Try adjusting your filters or search query to find who you&apos;re looking for.
          </p>
          <button
            onClick={() => router.push("/emcees/all")}
            className="mt-6 px-6 py-2 bg-foreground text-background text-xs font-bold uppercase tracking-widest rounded-none hover:bg-purple-700 transition-colors"
          >
            Reset All Filters
          </button>
        </div>
      )}

      <div ref={observerTarget} className="h-20 flex items-center justify-center">
        {loading && (
          <div className="flex flex-col items-center gap-2">
            <div className="w-5 h-5 border-2 border-purple-600 border-t-transparent rounded-none animate-spin" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Loading</span>
          </div>
        )}
      </div>
    </div>
  );
}
