"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LayoutGridSolid,
  RectangleVertical,
  ChevronDown,
  X,
  SlidersHorizontal,
  Eye,
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { EmceeSearch } from "./emcee-search";

const battleRangeOptions = [
  { label: "1 to 5", value: "0-5" },
  { label: "5 to 10", value: "5-10" },
  { label: "10 to 15", value: "10-15" },
  { label: "15 to 20", value: "15-20" },
  { label: "20+", value: "20-999" },
];

interface EmceeFilterToolbarProps {
  displayedCount: number;
  totalCount: number;
  isPending: boolean;
  loading: boolean;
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
  viewMode: "standard" | "compact";
  onViewModeChange: (mode: "standard" | "compact") => void;
  buildQuery: (params: Record<string, any>) => string;
  startTransition: (callback: () => void) => void;
}

export function EmceeFilterToolbar({
  displayedCount,
  totalCount,
  isPending,
  loading,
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
  soloWinLoss = false,
  viewMode,
  onViewModeChange,
  buildQuery,
  startTransition,
}: EmceeFilterToolbarProps) {
  const router = useRouter();
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  return (
    <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] sm:top-[calc(5rem+env(safe-area-inset-top))] z-40 backdrop-blur-xl py-3 sm:py-1.5 border-b border-border bg-background/80 -mx-4 sm:-mx-6 px-4 sm:px-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-3">
        {/* Top Row: Title + Mobile Icons */}
        <div className="flex items-center justify-between w-full sm:w-auto">
          <h2 className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground flex items-center gap-2">
            {displayedCount.toLocaleString()} OF {totalCount.toLocaleString()} EMCEES
            {(isPending || loading) && (
              <div className="w-2 h-2 rounded-none bg-foreground text-background animate-pulse" />
            )}
          </h2>

          {/* Mobile Only: Filter Toggle */}
          <div className="flex items-center gap-3 sm:hidden">
            <button
              type="button"
              className={cn(
                "flex items-center justify-center transition-colors outline-none",
                isMobileFiltersOpen ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
              onClick={() => setIsMobileFiltersOpen(!isMobileFiltersOpen)}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Desktop Filters Row AND Mobile Collapsible Filters */}
        <div
          className={cn(
            "w-full sm:w-auto",
            isMobileFiltersOpen
              ? "flex flex-col mt-3 gap-3"
              : "hidden sm:flex sm:flex-row sm:items-center sm:gap-0"
          )}
        >
          <div className="w-full sm:w-40 shrink-0">
            <EmceeSearch defaultValue={searchQuery} />
          </div>

          <div
            className={cn(
              "w-full sm:w-auto sm:flex sm:flex-row sm:items-center",
              isMobileFiltersOpen ? "grid grid-cols-2 gap-x-2 gap-y-0" : ""
            )}
          >
            {/* Crew Dropdown */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <div
                  role="button"
                  tabIndex={0}
                  className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground normal-case sm:hidden">Crew</span>
                    <span className={cn(crew !== "any" ? "text-foreground" : "sm:inline-block hidden")}>
                      {crew === "any" ? "Crew" : crew}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {crew !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-muted-foreground hover:text-foreground opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-30 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(
                              `/emcees/all${buildQuery({
                                page: 1,
                                ...(searchQuery ? { q: searchQuery } : {}),
                                crew: "any",
                                region,
                                battleRange,
                                sortBy,
                                sortOrder,
                              })}`,
                              { scroll: false }
                            );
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
              <DropdownMenuContent
                align="start"
                sideOffset={0}
                className="w-full sm:w-56 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-popover text-popover-foreground border border-border rounded-none p-0 z-50 shadow-md"
              >
                <div className="flex flex-col">
                  {availableCrews.map((c) => (
                    <DropdownMenuItem
                      key={c}
                      asChild
                      className={cn(
                        "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs",
                        crew === c ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
                      )}
                    >
                      <Link
                        href={`/emcees/all${buildQuery({
                          page: 1,
                          ...(searchQuery ? { q: searchQuery } : {}),
                          crew: c,
                          region,
                          battleRange,
                          sortBy,
                          sortOrder,
                        })}`}
                        scroll={false}
                        className="w-full"
                      >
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
                <div
                  role="button"
                  tabIndex={0}
                  className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground normal-case sm:hidden">Region</span>
                    <span className={cn(region !== "any" ? "text-foreground" : "sm:inline-block hidden")}>
                      {region === "any" ? "Region" : region}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {region !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-muted-foreground hover:text-foreground opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-30 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(
                              `/emcees/all${buildQuery({
                                page: 1,
                                ...(searchQuery ? { q: searchQuery } : {}),
                                crew,
                                region: "any",
                                battleRange,
                                sortBy,
                                sortOrder,
                              })}`,
                              { scroll: false }
                            );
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
              <DropdownMenuContent
                align="start"
                sideOffset={0}
                className="w-full sm:w-48 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-popover text-popover-foreground border border-border rounded-none p-0 z-50 shadow-md"
              >
                <div className="flex flex-col">
                  {availableRegions.map((r) => (
                    <DropdownMenuItem
                      key={r}
                      asChild
                      className={cn(
                        "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs",
                        region === r ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
                      )}
                    >
                      <Link
                        href={`/emcees/all${buildQuery({
                          page: 1,
                          ...(searchQuery ? { q: searchQuery } : {}),
                          crew,
                          region: r,
                          battleRange,
                          sortBy,
                          sortOrder,
                        })}`}
                        scroll={false}
                        className="w-full"
                      >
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
                <div
                  role="button"
                  tabIndex={0}
                  className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground normal-case sm:hidden">Battles</span>
                    <span className={cn(battleRange !== "any" ? "text-foreground" : "sm:inline-block hidden")}>
                      {battleRange === "any"
                        ? "Battles"
                        : battleRangeOptions.find((b) => b.value === battleRange)?.label || battleRange}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {battleRange !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-muted-foreground hover:text-foreground opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-30 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(
                              `/emcees/all${buildQuery({
                                page: 1,
                                ...(searchQuery ? { q: searchQuery } : {}),
                                crew,
                                region,
                                battleRange: "any",
                                sortBy,
                                sortOrder,
                              })}`,
                              { scroll: false }
                            );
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
              <DropdownMenuContent
                align="start"
                sideOffset={0}
                className="w-full sm:w-48 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-popover text-popover-foreground border border-border rounded-none p-0 z-50 shadow-md"
              >
                <div className="flex flex-col">
                  {battleRangeOptions.map((b) => (
                    <DropdownMenuItem
                      key={b.value}
                      asChild
                      className={cn(
                        "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs",
                        battleRange === b.value ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
                      )}
                    >
                      <Link
                        href={`/emcees/all${buildQuery({
                          page: 1,
                          ...(searchQuery ? { q: searchQuery } : {}),
                          crew,
                          region,
                          battleRange: b.value,
                          sortBy,
                          sortOrder,
                        })}`}
                        scroll={false}
                        className="w-full"
                      >
                        {b.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Sort Dropdown */}
            <div className="flex flex-col sm:flex-row sm:items-center w-full sm:w-auto">
              <span className="hidden sm:inline-block text-[11px] text-muted-foreground capitalize shrink-0 sm:mr-0.5">
                Sort By
              </span>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <div
                    role="button"
                    tabIndex={0}
                    className="flex items-center justify-between sm:justify-start gap-1 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground normal-case sm:hidden">Sort By</span>
                      <span className="text-foreground sm:text-muted-foreground group-hover:text-foreground sm:data-[state=open]:text-foreground">
                        {sortBy === "name"
                          ? sortOrder === "asc"
                            ? "Name (A-Z)"
                            : "Name (Z-A)"
                          : sortBy === "battles"
                            ? sortOrder === "desc"
                              ? "Battles (Highest)"
                              : "Battles (Lowest)"
                            : sortBy === "tournaments"
                              ? sortOrder === "desc"
                                ? "Tournaments Joined (Highest)"
                                : "Tournaments Joined (Lowest)"
                              : sortBy === "tournaments-won"
                                ? sortOrder === "desc"
                                ? "Tournaments Won (Highest)"
                                : "Tournaments Won (Lowest)"
                              : sortBy === "views"
                                ? sortOrder === "desc"
                                  ? "Total Views (Highest)"
                                  : "Total Views (Lowest)"
                                : sortBy === "published"
                                  ? sortOrder === "desc"
                                    ? "Most Recent"
                                    : "Oldest"
                                  : sortBy === "win-loss"
                                    ? sortOrder === "desc"
                                      ? "Win-Loss (Highest)"
                                      : "Win-Loss (Lowest)"
                                    : sortBy === "wins"
                                      ? sortOrder === "desc"
                                        ? "Total Wins (Highest)"
                                        : "Total Wins (Lowest)"
                                      : sortBy === "losses"
                                        ? sortOrder === "desc"
                                          ? "Total Losses (Highest)"
                                          : "Total Losses (Lowest)"
                                        : sortBy === "win-rate"
                                          ? sortOrder === "desc"
                                            ? "Win Rate (Highest)"
                                            : "Win Rate (Lowest)"
                                          : sortBy}
                      </span>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  sideOffset={0}
                  className="w-[var(--radix-dropdown-menu-trigger-width)] sm:w-auto min-w-[var(--radix-dropdown-menu-trigger-width)] whitespace-nowrap max-h-[450px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-popover text-popover-foreground border border-border rounded-none py-1 px-0 z-50 shadow-md"
                >
                  <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Name
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "name" && sortOrder === "asc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "name",
                            sortOrder: "asc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    A-Z
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "name" && sortOrder === "desc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "name",
                            sortOrder: "desc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Z-A
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Battles
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "battles" && sortOrder === "desc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "battles",
                            sortOrder: "desc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "battles" && sortOrder === "asc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "battles",
                            sortOrder: "asc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Tournaments Joined
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "tournaments" && sortOrder === "desc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "tournaments",
                            sortOrder: "desc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "tournaments" && sortOrder === "asc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "tournaments",
                            sortOrder: "asc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Tournaments Won
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "tournaments-won" && sortOrder === "desc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "tournaments-won",
                            sortOrder: "desc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "tournaments-won" && sortOrder === "asc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "tournaments-won",
                            sortOrder: "asc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Win Rate
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "win-rate" && sortOrder === "desc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "win-rate",
                            sortOrder: "desc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "win-rate" && sortOrder === "asc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "win-rate",
                            sortOrder: "asc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Win-Loss Record
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "win-loss" && sortOrder === "desc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "win-loss",
                            sortOrder: "desc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "win-loss" && sortOrder === "asc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "win-loss",
                            sortOrder: "asc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Total Wins
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "wins" && sortOrder === "desc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "wins",
                            sortOrder: "desc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "wins" && sortOrder === "asc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "wins",
                            sortOrder: "asc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Total Losses
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "losses" && sortOrder === "desc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "losses",
                            sortOrder: "desc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "losses" && sortOrder === "asc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "losses",
                            sortOrder: "asc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Total Views
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "views" && sortOrder === "desc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "views",
                            sortOrder: "desc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Highest First
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "views" && sortOrder === "asc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "views",
                            sortOrder: "asc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Lowest First
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Recently Published
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "published" && sortOrder === "desc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "published",
                            sortOrder: "desc",
                          })}`,
                          { scroll: false }
                        )
                      );
                    }}
                  >
                    Most Recent
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "published" && sortOrder === "asc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                    onSelect={() => {
                      startTransition(() =>
                        router.push(
                          `/emcees/all${buildQuery({
                            page: 1,
                            ...(searchQuery ? { q: searchQuery } : {}),
                            sortBy: "published",
                            sortOrder: "asc",
                          })}`,
                          { scroll: false }
                        )
                      );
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
                  <div
                    role="button"
                    tabIndex={0}
                    className="flex items-center justify-between sm:justify-start gap-1 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground normal-case sm:hidden">Filters</span>
                      <Eye className="w-4 h-4 transition-colors hidden sm:block" />
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={0}
                  className="w-full sm:w-64 max-h-[500px] overflow-y-auto bg-popover text-popover-foreground border border-border rounded-none p-0 z-50 shadow-md"
                >
                  <div className="flex items-center justify-between px-3 py-2.5 border-b border-border">
                    <span className="text-xs font-semibold text-foreground">Show win/loss record</span>
                    <Switch
                      size="sm"
                      checked={showWinLoss}
                      onCheckedChange={(checked) => {
                        startTransition(() => {
                          router.push(
                            `/emcees/all${buildQuery({ page: 1, showWinLoss: checked, soloWinLoss })}`,
                            { scroll: false }
                          );
                        });
                      }}
                    />
                  </div>

                  {showWinLoss && (
                    <div className="flex items-center justify-between px-3 py-2.5 border-b border-border">
                      <span className="text-xs font-semibold text-foreground">1v1 battles only</span>
                      <Switch
                        size="sm"
                        checked={soloWinLoss}
                        onCheckedChange={(checked) => {
                          startTransition(() => {
                            router.push(
                              `/emcees/all${buildQuery({ page: 1, showWinLoss, soloWinLoss: checked })}`,
                              { scroll: false }
                            );
                          });
                        }}
                      />
                    </div>
                  )}

                  <div className="flex flex-col bg-muted/40 pb-1 pt-1">
                    <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                      Content Filters
                    </DropdownMenuLabel>

                    <DropdownMenuItem
                      asChild
                      className="cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-muted-foreground hover:text-foreground"
                    >
                      <Link
                        href={`/emcees/all${buildQuery({
                          page: 1,
                          avatarless: avatarless === "show" ? "hide" : "show",
                        })}`}
                        scroll={false}
                        className="w-full"
                      >
                        {avatarless === "show" ? "Hide avatarless emcees" : "Show avatarless emcees"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      asChild
                      className="cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-muted-foreground hover:text-foreground"
                    >
                      <Link
                        href={`/emcees/all${buildQuery({
                          page: 1,
                          zeroBattles: zeroBattles === "show" ? "hide" : "show",
                        })}`}
                        scroll={false}
                        className="w-full"
                      >
                        {zeroBattles === "show" ? "Hide zero battle emcees" : "Show zero battle emcees"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      asChild
                      className="cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-muted-foreground hover:text-foreground"
                    >
                      <Link
                        href={`/emcees/all${buildQuery({
                          page: 1,
                          nonTournament: nonTournament === "show" ? "hide" : "show",
                        })}`}
                        scroll={false}
                        className="w-full"
                      >
                        {nonTournament === "show"
                          ? "Hide non-tournament emcees"
                          : "Show non-tournament emcees"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      asChild
                      className="cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-muted-foreground hover:text-foreground"
                    >
                      <Link
                        href={`/emcees/all${buildQuery({
                          page: 1,
                          nonWinners: nonWinners === "show" ? "hide" : "show",
                        })}`}
                        scroll={false}
                        className="w-full"
                      >
                        {nonWinners === "show" ? "Hide non-winners" : "Show non-winners"}
                      </Link>
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Desktop View Toggles */}
          <div className="hidden sm:flex items-center gap-1.5 ml-2 order-last">
            <button
              type="button"
              className={cn(
                "flex items-center justify-center py-1 transition-colors outline-none focus-visible:ring-1 focus-visible:ring-ring",
                viewMode === "compact"
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
              onClick={() => onViewModeChange("compact")}
              title="Compact View"
              aria-label="Compact view"
              aria-pressed={viewMode === "compact"}
            >
              <LayoutGridSolid className="w-[12px] h-[12px]" />
            </button>
            <button
              type="button"
              className={cn(
                "flex items-center justify-center py-1 transition-colors outline-none focus-visible:ring-1 focus-visible:ring-ring",
                viewMode === "standard"
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
              onClick={() => onViewModeChange("standard")}
              title="Standard View"
              aria-label="Standard view"
              aria-pressed={viewMode === "standard"}
            >
              <RectangleVertical className="w-[11px] h-[14px]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
