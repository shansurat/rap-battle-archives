"use client";

import { useState, useEffect, useRef, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LayoutGridHorizontal,
  LayoutGridVertical,
  RectangleVertical,
  RectangleHorizontal,
  ChevronDown,
  X,
  SlidersHorizontal,
  Eye,
} from "@/components/ui/icons";
import { cn, formatMatchFormat } from "@/lib/utils";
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

export type BattleViewMode = "poster" | "poster-grid" | "compact" | "grid";

interface BattleFilterToolbarProps {
  displayedCount: number;
  totalCount: number;
  isPending: boolean;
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
  useCoverImage?: boolean;
  onFadeUnreleasedChange?: (checked: boolean) => void;
  onUseCoverImageChange?: (checked: boolean) => void;
  viewMode: BattleViewMode;
  onViewModeChange: (mode: BattleViewMode) => void;
  buildQuery: (params: Record<string, any>) => string;
  startTransition: (callback: () => void) => void;
}

export function BattleFilterToolbar({
  displayedCount,
  totalCount,
  isPending,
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
  useCoverImage = false,
  onFadeUnreleasedChange,
  onUseCoverImageChange,
  viewMode,
  onViewModeChange,
  buildQuery,
  startTransition,
}: BattleFilterToolbarProps) {
  const router = useRouter();
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [isStuck, setIsStuck] = useState(false);
  const stickyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (stickyRef.current) {
            const headerOffset = window.innerWidth >= 640 ? 80 : 56;
            const rect = stickyRef.current.getBoundingClientRect();
            const stuck = rect.top <= headerOffset + 1;
            setIsStuck((prev) => (prev !== stuck ? stuck : prev));
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  const formatLabel = (value: string) => {
    return formatMatchFormat(value);
  };

  const currentYear = new Date().getFullYear();
  const latestYear = availableYears.length > 0 ? availableYears[0] : String(currentYear);
  const remainingYears = availableYears.filter((y) => y !== latestYear);

  const navigateFilter = (params: Record<string, any>) => {
    startTransition(() => {
      router.push(`/battles/all${buildQuery({ page: 1, ...params })}`, {
        scroll: false,
      });
    });
  };

  const handleFilterLinkClick = (
    e: MouseEvent<HTMLAnchorElement>,
    params: Record<string, any>
  ) => {
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      return;
    }
    e.preventDefault();
    navigateFilter(params);
  };

  const viewToggleButtons = (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        className={cn(
          "flex items-center justify-center py-1 transition-colors outline-none focus-visible:ring-1 focus-visible:ring-ring",
          viewMode === "poster-grid"
            ? "text-foreground"
            : "text-muted-foreground hover:text-foreground"
        )}
        onClick={() => onViewModeChange("poster-grid")}
        title="Poster Grid View"
        aria-label="Poster grid view"
        aria-pressed={viewMode === "poster-grid"}
      >
        <LayoutGridVertical className="w-[12px] h-[14px]" />
      </button>
      <button
        type="button"
        className={cn(
          "flex items-center justify-center py-1 transition-colors outline-none focus-visible:ring-1 focus-visible:ring-ring",
          viewMode === "poster"
            ? "text-foreground"
            : "text-muted-foreground hover:text-foreground"
        )}
        onClick={() => onViewModeChange("poster")}
        title="Poster View"
        aria-label="Poster view"
        aria-pressed={viewMode === "poster"}
      >
        <RectangleVertical className="w-[11px] h-[14px]" />
      </button>
      <button
        type="button"
        className={cn(
          "flex items-center justify-center py-1 transition-colors outline-none focus-visible:ring-1 focus-visible:ring-ring",
          viewMode === "grid"
            ? "text-foreground"
            : "text-muted-foreground hover:text-foreground"
        )}
        onClick={() => onViewModeChange("grid")}
        title="Grid View"
        aria-label="Grid view"
        aria-pressed={viewMode === "grid"}
      >
        <LayoutGridHorizontal className="w-[14px] h-[10px]" />
      </button>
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
        <RectangleHorizontal className="w-[14px] h-[10px]" />
      </button>
    </div>
  );

  return (
    <div
      ref={stickyRef}
      className={cn(
        "sticky top-[calc(3.5rem+env(safe-area-inset-top))] sm:top-[calc(5rem+env(safe-area-inset-top))] z-40 w-full mt-4 sm:mt-6 transition-colors duration-150",
        isStuck ? "bg-background/95 backdrop-blur-xl" : "bg-transparent backdrop-blur-none"
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div
          className={cn(
            "py-3 sm:py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-3 border-b transition-colors duration-150",
            isStuck ? "border-transparent" : "border-border"
          )}
        >
          {/* Top Row: Title + Mobile Icons */}
          <div className="flex items-center justify-between w-full sm:w-auto">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground flex items-center gap-2">
              {displayedCount.toLocaleString()} OF {totalCount.toLocaleString()} BATTLES
              {isPending && (
                <span
                  data-testid="toolbar-updating-indicator"
                  className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground/70 animate-pulse"
                >
                  · Updating...
                </span>
              )}
            </h2>

            {/* Mobile Only: View Toggles + Filter Toggle */}
            <div className="flex items-center gap-2 sm:hidden">
              {viewToggleButtons}
              <div className="h-3.5 w-px bg-border" aria-hidden="true" />
              <button
                type="button"
                className={cn(
                  "flex items-center justify-center transition-colors outline-none",
                  isMobileFiltersOpen
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
                onClick={() => setIsMobileFiltersOpen(!isMobileFiltersOpen)}
                aria-label="Toggle filters"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Desktop Filters Row AND Mobile Collapsible Filters */}
          <div
            className={cn(
              "flex-col sm:flex-row sm:items-center sm:gap-0 w-full sm:w-auto",
              isMobileFiltersOpen ? "flex mt-2" : "hidden sm:flex"
            )}
          >
            <div className="w-full sm:w-40 shrink-0 mb-3 sm:mb-0 mx-4">
              <BattleSearch defaultValue={searchQuery} onStartTransition={startTransition} />
            </div>

            {/* League Dropdown */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <div
                  role="button"
                  tabIndex={0}
                  className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground normal-case sm:hidden">League</span>
                    <span className={cn(league !== "any" ? "text-foreground" : "sm:inline-block hidden")}>
                      {league === "any" ? "League" : league}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {league !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-muted-foreground hover:text-foreground opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-50 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(
                              `/battles/all${buildQuery({
                                page: 1,
                                ...(searchQuery ? { q: searchQuery } : {}),
                                year,
                                league: "any",
                                format,
                                type,
                                sort: sortBy,
                                order: sortOrder,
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
                  {availableLeagues.map((l) => (
                    <DropdownMenuItem
                      key={l}
                      asChild
                      className={cn(
                        "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs",
                        league === l ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
                      )}
                    >
                      <Link
                        href={`/battles/all${buildQuery({
                          page: 1,
                          ...(searchQuery ? { q: searchQuery } : {}),
                          year,
                          league: l,
                          format,
                          type,
                          sort: sortBy,
                          order: sortOrder,
                        })}`}
                        onClick={(e) =>
                          handleFilterLinkClick(e, {
                            ...(searchQuery ? { q: searchQuery } : {}),
                            year,
                            league: l,
                            format,
                            type,
                            sort: sortBy,
                            order: sortOrder,
                          })
                        }
                        scroll={false}
                      >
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
                <div
                  role="button"
                  tabIndex={0}
                  className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground normal-case sm:hidden">Format</span>
                    <span className={cn(format !== "any" ? "text-foreground" : "sm:inline-block hidden")}>
                      {format === "any" ? "Format" : formatLabel(format)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {format !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-muted-foreground hover:text-foreground opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-50 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(
                              `/battles/all${buildQuery({
                                page: 1,
                                ...(searchQuery ? { q: searchQuery } : {}),
                                year,
                                type,
                                format: "any",
                                sort: sortBy,
                                order: sortOrder,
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
                  {availableFormats.map((f) => (
                    <DropdownMenuItem
                      key={f}
                      asChild
                      className={cn(
                        "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs",
                        format === f ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
                      )}
                    >
                      <Link
                        href={`/battles/all${buildQuery({
                          page: 1,
                          ...(searchQuery ? { q: searchQuery } : {}),
                          year,
                          type,
                          format: f,
                          sort: sortBy,
                          order: sortOrder,
                        })}`}
                        onClick={(e) =>
                          handleFilterLinkClick(e, {
                            ...(searchQuery ? { q: searchQuery } : {}),
                            year,
                            type,
                            format: f,
                            sort: sortBy,
                            order: sortOrder,
                          })
                        }
                        scroll={false}
                      >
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
                <div
                  role="button"
                  tabIndex={0}
                  className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground normal-case sm:hidden">Type</span>
                    <span className={cn(type !== "any" ? "text-foreground" : "sm:inline-block hidden")}>
                      {type === "any" ? "Type" : formatLabel(type)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {type !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-muted-foreground hover:text-foreground opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-50 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(
                              `/battles/all${buildQuery({
                                page: 1,
                                ...(searchQuery ? { q: searchQuery } : {}),
                                year,
                                format,
                                type: "any",
                                sort: sortBy,
                                order: sortOrder,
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
                  {availableTypes.map((t) => (
                    <DropdownMenuItem
                      key={t}
                      asChild
                      className={cn(
                        "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs",
                        type === t ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
                      )}
                    >
                      <Link
                        href={`/battles/all${buildQuery({
                          page: 1,
                          ...(searchQuery ? { q: searchQuery } : {}),
                          year,
                          format,
                          type: t,
                          sort: sortBy,
                          order: sortOrder,
                        })}`}
                        onClick={(e) =>
                          handleFilterLinkClick(e, {
                            ...(searchQuery ? { q: searchQuery } : {}),
                            year,
                            format,
                            type: t,
                            sort: sortBy,
                            order: sortOrder,
                          })
                        }
                        scroll={false}
                      >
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
                <div
                  role="button"
                  tabIndex={0}
                  className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground normal-case sm:hidden">Decade/Year</span>
                    <span className={cn(year !== "any" ? "text-foreground" : "sm:inline-block hidden")}>
                      {year === "any" ? "Year" : year === "upcoming" ? "Upcoming" : year}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {year !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-muted-foreground hover:text-foreground opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-50 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          startTransition(() => {
                            router.push(
                              `/battles/all${buildQuery({
                                page: 1,
                                ...(searchQuery ? { q: searchQuery } : {}),
                                year: "any",
                                sort: sortBy,
                                order: sortOrder,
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
                className="w-full sm:w-64 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-popover text-popover-foreground border border-border rounded-none p-0 z-50 shadow-md"
              >
                <div className="grid grid-cols-2 gap-px bg-border border-b border-border">
                  <DropdownMenuItem
                    asChild
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-3 flex items-center justify-center relative transition-colors text-xs bg-popover",
                      year === "upcoming" ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
                    )}
                  >
                    <Link
                      href={`/battles/all${buildQuery({
                        page: 1,
                        ...(searchQuery ? { q: searchQuery } : {}),
                        year: "upcoming",
                        sort: sortBy,
                        order: sortOrder,
                      })}`}
                      onClick={(e) =>
                        handleFilterLinkClick(e, {
                          ...(searchQuery ? { q: searchQuery } : {}),
                          year: "upcoming",
                          sort: sortBy,
                          order: sortOrder,
                        })
                      }
                      scroll={false}
                    >
                      Upcoming
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    asChild
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-3 flex items-center justify-center relative transition-colors text-xs bg-popover",
                      year === latestYear ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
                    )}
                  >
                    <Link
                      href={`/battles/all${buildQuery({
                        page: 1,
                        ...(searchQuery ? { q: searchQuery } : {}),
                        year: latestYear,
                        sort: sortBy,
                        order: sortOrder,
                      })}`}
                      onClick={(e) =>
                        handleFilterLinkClick(e, {
                          ...(searchQuery ? { q: searchQuery } : {}),
                          year: latestYear,
                          sort: sortBy,
                          order: sortOrder,
                        })
                      }
                      scroll={false}
                    >
                      {latestYear}
                    </Link>
                  </DropdownMenuItem>
                </div>

                <div className="grid grid-cols-4 gap-px bg-border">
                  {remainingYears.map((y) => (
                    <DropdownMenuItem
                      key={y}
                      asChild
                      className={cn(
                        "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 flex items-center justify-center relative transition-colors text-xs bg-popover",
                        year === y ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
                      )}
                    >
                      <Link
                        href={`/battles/all${buildQuery({
                          page: 1,
                          ...(searchQuery ? { q: searchQuery } : {}),
                          year: y,
                          sort: sortBy,
                          order: sortOrder,
                        })}`}
                        onClick={(e) =>
                          handleFilterLinkClick(e, {
                            ...(searchQuery ? { q: searchQuery } : {}),
                            year: y,
                            sort: sortBy,
                            order: sortOrder,
                          })
                        }
                        scroll={false}
                      >
                        {y}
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
                        {sortBy === "date"
                          ? sortOrder === "desc"
                            ? "Newest First"
                            : "Oldest First"
                          : sortBy === "published"
                            ? sortOrder === "desc"
                              ? "Recently Uploaded"
                              : "Oldest Uploaded"
                            : sortOrder === "desc"
                              ? "Most Viewed"
                              : "Least Viewed"}
                      </span>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  sideOffset={0}
                  className="w-[var(--radix-dropdown-menu-trigger-width)] sm:w-auto min-w-[var(--radix-dropdown-menu-trigger-width)] whitespace-nowrap max-h-[300px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-popover text-popover-foreground border border-border rounded-none py-1 px-0 z-50 shadow-md"
                >
                  <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Battle Date
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    asChild
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "date" && sortOrder === "desc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                  >
                    <Link
                      href={`/battles/all${buildQuery({
                        page: 1,
                        ...(searchQuery ? { q: searchQuery } : {}),
                        sort: "date",
                        order: "desc",
                        year: year !== "any" ? year : undefined,
                        format: format !== "any" ? format : undefined,
                        type: type !== "any" ? type : undefined,
                      })}`}
                      onClick={(e) =>
                        handleFilterLinkClick(e, {
                          ...(searchQuery ? { q: searchQuery } : {}),
                          sort: "date",
                          order: "desc",
                          year: year !== "any" ? year : undefined,
                          format: format !== "any" ? format : undefined,
                          type: type !== "any" ? type : undefined,
                        })
                      }
                      scroll={false}
                    >
                      Newest First
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    asChild
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "date" && sortOrder === "asc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                  >
                    <Link
                      href={`/battles/all${buildQuery({
                        page: 1,
                        ...(searchQuery ? { q: searchQuery } : {}),
                        sort: "date",
                        order: "asc",
                        year: year !== "any" ? year : undefined,
                        format: format !== "any" ? format : undefined,
                        type: type !== "any" ? type : undefined,
                      })}`}
                      onClick={(e) =>
                        handleFilterLinkClick(e, {
                          ...(searchQuery ? { q: searchQuery } : {}),
                          sort: "date",
                          order: "asc",
                          year: year !== "any" ? year : undefined,
                          format: format !== "any" ? format : undefined,
                          type: type !== "any" ? type : undefined,
                        })
                      }
                      scroll={false}
                    >
                      Earliest First
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    YouTube Upload
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    asChild
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "published" && sortOrder === "desc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                  >
                    <Link
                      href={`/battles/all${buildQuery({
                        page: 1,
                        ...(searchQuery ? { q: searchQuery } : {}),
                        sort: "published",
                        order: "desc",
                        year: year !== "any" ? year : undefined,
                        format: format !== "any" ? format : undefined,
                        type: type !== "any" ? type : undefined,
                      })}`}
                      onClick={(e) =>
                        handleFilterLinkClick(e, {
                          ...(searchQuery ? { q: searchQuery } : {}),
                          sort: "published",
                          order: "desc",
                          year: year !== "any" ? year : undefined,
                          format: format !== "any" ? format : undefined,
                          type: type !== "any" ? type : undefined,
                        })
                      }
                      scroll={false}
                    >
                      Recently Uploaded
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    asChild
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "published" && sortOrder === "asc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                  >
                    <Link
                      href={`/battles/all${buildQuery({
                        page: 1,
                        ...(searchQuery ? { q: searchQuery } : {}),
                        sort: "published",
                        order: "asc",
                        year: year !== "any" ? year : undefined,
                        format: format !== "any" ? format : undefined,
                        type: type !== "any" ? type : undefined,
                      })}`}
                      onClick={(e) =>
                        handleFilterLinkClick(e, {
                          ...(searchQuery ? { q: searchQuery } : {}),
                          sort: "published",
                          order: "asc",
                          year: year !== "any" ? year : undefined,
                          format: format !== "any" ? format : undefined,
                          type: type !== "any" ? type : undefined,
                        })
                      }
                      scroll={false}
                    >
                      Oldest Uploaded
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Battle Views
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    asChild
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "views" && sortOrder === "desc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                  >
                    <Link
                      href={`/battles/all${buildQuery({
                        page: 1,
                        ...(searchQuery ? { q: searchQuery } : {}),
                        sort: "views",
                        order: "desc",
                        year: year !== "any" ? year : undefined,
                        format: format !== "any" ? format : undefined,
                        type: type !== "any" ? type : undefined,
                      })}`}
                      onClick={(e) =>
                        handleFilterLinkClick(e, {
                          ...(searchQuery ? { q: searchQuery } : {}),
                          sort: "views",
                          order: "desc",
                          year: year !== "any" ? year : undefined,
                          format: format !== "any" ? format : undefined,
                          type: type !== "any" ? type : undefined,
                        })
                      }
                      scroll={false}
                    >
                      Most Viewed
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    asChild
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      sortBy === "views" && sortOrder === "asc"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                  >
                    <Link
                      href={`/battles/all${buildQuery({
                        page: 1,
                        ...(searchQuery ? { q: searchQuery } : {}),
                        sort: "views",
                        order: "asc",
                        year: year !== "any" ? year : undefined,
                        format: format !== "any" ? format : undefined,
                        type: type !== "any" ? type : undefined,
                      })}`}
                      onClick={(e) =>
                        handleFilterLinkClick(e, {
                          ...(searchQuery ? { q: searchQuery } : {}),
                          sort: "views",
                          order: "asc",
                          year: year !== "any" ? year : undefined,
                          format: format !== "any" ? format : undefined,
                          type: type !== "any" ? type : undefined,
                        })
                      }
                      scroll={false}
                    >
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
                  className="w-full sm:w-64 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-popover text-popover-foreground border border-border rounded-none p-0 z-50 shadow-md"
                >
                  <div className="flex items-center justify-between px-3 py-2.5 border-b border-border">
                    <span className="text-xs font-semibold text-foreground">Fade not yet uploaded</span>
                    <Switch
                      size="sm"
                      aria-label="Fade not yet uploaded"
                      checked={fadeUnreleased}
                      onCheckedChange={(checked) => {
                        if (onFadeUnreleasedChange) {
                          onFadeUnreleasedChange(checked);
                        } else {
                          navigateFilter({ fadeUnreleased: checked });
                        }
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between px-3 py-2.5 border-b border-border">
                    <span className="text-xs font-semibold text-foreground">
                      Use cover image if existing
                    </span>
                    <Switch
                      size="sm"
                      aria-label="Use cover image if existing"
                      checked={useCoverImage}
                      onCheckedChange={(checked) => {
                        if (onUseCoverImageChange) {
                          onUseCoverImageChange(checked);
                        } else {
                          navigateFilter({ useCoverImage: checked });
                        }
                      }}
                    />
                  </div>

                  <div className="flex flex-col bg-muted/40 pb-1 pt-1">
                    <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                      Content Filters
                    </DropdownMenuLabel>

                    <DropdownMenuItem
                      asChild
                      className="cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-muted-foreground hover:text-foreground"
                    >
                      <Link
                        href={`/battles/all${buildQuery({
                          page: 1,
                          promo: promo === "show" ? "hide" : "show",
                        })}`}
                        onClick={(e) =>
                          handleFilterLinkClick(e, {
                            promo: promo === "show" ? "hide" : "show",
                          })
                        }
                        scroll={false}
                        className="w-full"
                      >
                        {promo === "show" ? "Hide promo battles" : "Show promo battles"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      asChild
                      className="cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-muted-foreground hover:text-foreground"
                    >
                      <Link
                        href={`/battles/all${buildQuery({
                          page: 1,
                          judged: judged === "show" ? "hide" : "show",
                        })}`}
                        onClick={(e) =>
                          handleFilterLinkClick(e, {
                            judged: judged === "show" ? "hide" : "show",
                          })
                        }
                        scroll={false}
                        className="w-full"
                      >
                        {judged === "show" ? "Hide judged battles" : "Show judged battles"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      asChild
                      className="cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-muted-foreground hover:text-foreground"
                    >
                      <Link
                        href={`/battles/all${buildQuery({
                          page: 1,
                          tournament: tournament === "show" ? "hide" : "show",
                        })}`}
                        onClick={(e) =>
                          handleFilterLinkClick(e, {
                            tournament: tournament === "show" ? "hide" : "show",
                          })
                        }
                        scroll={false}
                        className="w-full"
                      >
                        {tournament === "show" ? "Hide tournament battles" : "Show tournament battles"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      asChild
                      className="cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-muted-foreground hover:text-foreground"
                    >
                      <Link
                        href={`/battles/all${buildQuery({
                          page: 1,
                          unreleased: unreleased === "show" ? "hide" : "show",
                        })}`}
                        onClick={(e) =>
                          handleFilterLinkClick(e, {
                            unreleased: unreleased === "show" ? "hide" : "show",
                          })
                        }
                        scroll={false}
                        className="w-full"
                      >
                        {unreleased === "show" ? "Hide unreleased battles" : "Show unreleased battles"}
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      asChild
                      className="cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-muted-foreground hover:text-foreground"
                    >
                      <Link
                        href={`/battles/all${buildQuery({
                          page: 1,
                          upcoming: upcoming === "show" ? "hide" : "show",
                        })}`}
                        onClick={(e) =>
                          handleFilterLinkClick(e, {
                            upcoming: upcoming === "show" ? "hide" : "show",
                          })
                        }
                        scroll={false}
                        className="w-full"
                      >
                        {upcoming === "show" ? "Hide upcoming battles" : "Show upcoming battles"}
                      </Link>
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Desktop View Toggles */}
            <div className="hidden sm:flex items-center ml-2 order-last">
              {viewToggleButtons}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
