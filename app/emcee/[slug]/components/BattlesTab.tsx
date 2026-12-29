"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ChevronDown,
  LayoutGridHorizontal,
  LayoutGridVertical,
  ListSolid,
  RectangleHorizontal,
  RectangleVertical,
  Search,
  SlidersHorizontal,
  Trophy,
  X,
} from "@/components/ui/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ArchiveDisplayMenu,
  ArchiveEmptyState,
  ArchiveFilterDropdown,
  ArchivePosterTooltipProvider,
  ArchiveSortDropdown,
  ArchiveViewSwitcher,
} from "@/components/archive";
import { BattleCardCompact } from "@/app/battles/cards/battle-card-compact";
import { BattleCardPoster } from "@/app/battles/cards/battle-card-poster";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import { cn, formatDate, formatMatchFormat } from "@/lib/utils";
import type { EmceeBattleItem } from "../types";
import { OutcomeBadge } from "./OverviewTab";
import { OpponentMatchupText } from "./MatchupText";

export type EmceeBattleViewMode =
  | "poster-grid"
  | "poster"
  | "grid"
  | "compact"
  | "list";

type EmceeBattleSortBy = "date" | "published" | "views";
type OutcomeFilter =
  | "any"
  | "win"
  | "loss"
  | "draw"
  | "unjudged"
  | "upcoming";

const VIEW_STORAGE_KEY = "emcee.battlesViewMode";
const FADE_STORAGE_KEY = "battles.fadeUnreleased";
const COVER_STORAGE_KEY = "battles.useCoverImage";

const OUTCOME_LABELS: Record<Exclude<OutcomeFilter, "any">, string> = {
  win: "Wins",
  loss: "Losses",
  draw: "Draws",
  unjudged: "Unjudged / Promo",
  upcoming: "Upcoming",
};

function getParticipantLetter(idx: number): string {
  return String.fromCharCode(97 + idx);
}

interface BattleCardCompatItem {
  id: string;
  slug: string;
  title: string;
  youtubeId: string | null;
  thumbnailUrl: string | null;
  coverImageUrl: string | null;
  posterUrl: string | null;
  battleClass: string;
  battleFormat: string | null;
  vocalFormat: string | null;
  eventName: string | null;
  eventSlug: string | null;
  eventLogo: string | null;
  eventCity: string | null;
  eventDate: string | null;
  dateMs: number;
  youtubePublishedAt: string | null;
  yearInt: number | null;
  viewCount: number;
  organizations: Array<{
    id: string;
    name: string;
    slug: string | null;
    logo: string | null;
  }>;
  organizationName: string | null;
  organizationSlug: string | null;
  organizationLogo: string | null;
  tournamentName: string | null;
  tournamentSlug: string | null;
  tournamentStage: string | null;
  tournamentLogo: string | null;
  participants: Array<{
    id: string;
    teamSide: string;
    billedAs: string | null;
    emceeName: string;
    emceeSlug: string | null;
    avatarUrl: string | null;
    isUnofficial: boolean;
    label: string;
  }>;
}

function toBattleCardItem(battle: EmceeBattleItem): BattleCardCompatItem {
  return {
    id: battle.id,
    slug: battle.slug,
    title: battle.matchupLabel,
    youtubeId: battle.primaryYoutubeId,
    thumbnailUrl: battle.primaryYoutubeId
      ? `https://img.youtube.com/vi/${battle.primaryYoutubeId}/hqdefault.jpg`
      : null,
    coverImageUrl: battle.customCoverUrl,
    posterUrl: battle.posterUrl,
    battleClass: battle.battleClass,
    battleFormat: battle.matchFormat,
    vocalFormat: battle.vocalFormat,
    eventName: battle.eventName,
    eventSlug: battle.eventSlug,
    eventLogo: battle.eventLogoUrl,
    eventCity: battle.city,
    eventDate: battle.eventDate,
    dateMs: battle.effectiveDateMs,
    youtubePublishedAt: battle.youtubePublishedAt,
    yearInt: battle.yearInt,
    viewCount: battle.viewCount,
    organizations: battle.organizers.map((org) => ({
      id: org.id,
      name: org.name,
      slug: org.slug,
      logo: org.logoUrl,
    })),
    organizationName: battle.primaryLeagueName,
    organizationSlug: battle.primaryLeagueSlug,
    organizationLogo: battle.primaryLeagueLogoUrl,
    tournamentName: battle.tournament?.name || null,
    tournamentSlug: battle.tournament?.slug || null,
    tournamentStage: battle.tournament?.stage || null,
    tournamentLogo: battle.tournament?.logoUrl || null,
    participants: battle.participants.map((p, idx) => ({
      id: p.id,
      teamSide: p.teamSide,
      billedAs: p.billedAs,
      emceeName: p.stageName,
      emceeSlug: p.slug,
      avatarUrl: p.avatarUrl,
      isUnofficial: p.isUnofficial,
      label: getParticipantLetter(idx),
    })),
  };
}

function parseSavedViewMode(raw: string | null): EmceeBattleViewMode | null {
  if (
    raw === "poster-grid" ||
    raw === "poster" ||
    raw === "grid" ||
    raw === "compact" ||
    raw === "list"
  ) {
    return raw;
  }
  if (raw === "ledger") return "list";
  return null;
}

function isTournamentFinalsBattle(battle: EmceeBattleItem): boolean {
  const stage = battle.tournament?.stage?.trim();
  if (!stage) return false;
  return /^finals?$|^championship$/i.test(stage);
}

interface BattlesTabProps {
  battles: EmceeBattleItem[];
  stageName?: string;
  initialYear?: string;
  onYearChange?: (year: string) => void;
  initialFormat?: string;
  onFormatChange?: (format: string) => void;
  initialLeague?: string;
  onLeagueChange?: (league: string) => void;
}

export function BattlesTab({
  battles,
  stageName,
  initialYear = "any",
  onYearChange,
  initialFormat = "any",
  onFormatChange,
  initialLeague = "any",
  onLeagueChange,
}: BattlesTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [league, setLeague] = useState(initialLeague);
  const [format, setFormat] = useState(initialFormat);
  const [type, setType] = useState("any");
  const [outcome, setOutcome] = useState<OutcomeFilter>("any");
  const [year, setYear] = useState(initialYear);
  const [sortBy, setSortBy] = useState<EmceeBattleSortBy>("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [promo, setPromo] = useState<"show" | "hide">("show");
  const [judged, setJudged] = useState<"show" | "hide">("show");
  const [tournament, setTournament] = useState<"show" | "hide">("show");
  const [unreleased, setUnreleased] = useState<"show" | "hide">("show");
  const [upcoming, setUpcoming] = useState<"show" | "hide">("show");
  const [fadeUnreleased, setFadeUnreleased] = useState(false);
  const [useCoverImage, setUseCoverImage] = useState(false);
  const [viewMode, setViewMode] = useState<EmceeBattleViewMode>("list");
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setYear(initialYear);
  }, [initialYear]);

  useEffect(() => {
    setFormat(initialFormat);
  }, [initialFormat]);

  useEffect(() => {
    setLeague(initialLeague);
  }, [initialLeague]);

  useEffect(() => {
    try {
      const savedView = parseSavedViewMode(
        window.localStorage.getItem(VIEW_STORAGE_KEY)
      );
      if (savedView) setViewMode(savedView);
      if (window.localStorage.getItem(FADE_STORAGE_KEY) === "true") {
        setFadeUnreleased(true);
      }
      if (window.localStorage.getItem(COVER_STORAGE_KEY) === "true") {
        setUseCoverImage(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleViewModeChange = (mode: EmceeBattleViewMode) => {
    setViewMode(mode);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, mode);
    } catch {
      // Ignore storage access errors
    }
  };

  const handleFadeChange = (checked: boolean) => {
    setFadeUnreleased(checked);
    try {
      window.localStorage.setItem(FADE_STORAGE_KEY, String(checked));
    } catch {
      // Ignore storage access errors
    }
  };

  const handleUseCoverChange = (checked: boolean) => {
    setUseCoverImage(checked);
    try {
      window.localStorage.setItem(COVER_STORAGE_KEY, String(checked));
    } catch {
      // Ignore storage access errors
    }
  };

  const updateYear = (nextYear: string) => {
    setYear(nextYear);
    onYearChange?.(nextYear);
  };

  const updateFormat = (nextFormat: string) => {
    setFormat(nextFormat);
    onFormatChange?.(nextFormat);
  };

  const updateLeague = (nextLeague: string) => {
    setLeague(nextLeague);
    onLeagueChange?.(nextLeague);
  };

  const facets = useMemo(() => {
    const leagues = new Set<string>();
    const formats = new Set<string>();
    const types = new Set<string>();
    const years = new Set<string>();

    for (const b of battles) {
      for (const org of b.organizers) {
        if (org.name) leagues.add(org.name);
      }
      if (b.matchFormat) formats.add(b.matchFormat);
      if (b.vocalFormat) types.add(b.vocalFormat);
      if (b.yearInt) years.add(String(b.yearInt));
    }

    return {
      leagues: Array.from(leagues).sort((a, b) => a.localeCompare(b)),
      formats: Array.from(formats).sort((a, b) => a.localeCompare(b)),
      types: Array.from(types).sort((a, b) => a.localeCompare(b)),
      years: Array.from(years).sort((a, b) => Number(b) - Number(a)),
    };
  }, [battles]);

  const filteredBattles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const nowMs = Date.now();

    const list = battles.filter((b) => {
      if (q) {
        const hay = [
          b.matchupLabel,
          b.opponentsLabel,
          b.teammatesLabel,
          b.eventName,
          b.primaryLeagueName,
          b.tournament?.name,
          b.yearInt ? String(b.yearInt) : "",
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (league !== "any" && !b.organizers.some((o) => o.name === league)) {
        return false;
      }

      if (
        format !== "any" &&
        (b.matchFormat || "").trim().toLowerCase() !== format.toLowerCase()
      ) {
        return false;
      }

      if (type !== "any" && b.vocalFormat !== type) {
        return false;
      }

      if (outcome !== "any") {
        if (outcome === "unjudged") {
          if (
            b.outcome !== "unjudged" &&
            b.outcome !== "promo" &&
            b.outcome !== "tryout" &&
            b.outcome !== "unofficial"
          ) {
            return false;
          }
        } else if (b.outcome !== outcome) {
          return false;
        }
      }

      const isUpcomingBattle =
        b.outcome === "upcoming" || (b.effectiveDateMs > nowMs && !b.isUploaded);

      if (year !== "any") {
        if (year === "upcoming") {
          if (!isUpcomingBattle) return false;
        } else if (String(b.yearInt ?? "") !== year) {
          return false;
        }
      }

      if (promo === "hide" && b.isPromo) return false;
      if (judged === "hide" && b.isJudged) return false;
      if (tournament === "hide" && Boolean(b.tournament)) return false;
      if (unreleased === "hide" && !b.isUploaded && !isUpcomingBattle) {
        return false;
      }
      if (upcoming === "hide" && isUpcomingBattle) return false;

      return true;
    });

    const dir = sortOrder === "asc" ? 1 : -1;
    list.sort((a, b) => {
      if (sortBy === "views") {
        if (a.viewCount !== b.viewCount) {
          return (a.viewCount - b.viewCount) * dir;
        }
        return b.effectiveDateMs - a.effectiveDateMs;
      }
      if (sortBy === "published") {
        const aPub = a.youtubePublishedAt
          ? new Date(a.youtubePublishedAt.replace(" ", "T")).getTime()
          : 0;
        const bPub = b.youtubePublishedAt
          ? new Date(b.youtubePublishedAt.replace(" ", "T")).getTime()
          : 0;
        if (aPub !== bPub) return (aPub - bPub) * dir;
        return b.effectiveDateMs - a.effectiveDateMs;
      }
      return (a.effectiveDateMs - b.effectiveDateMs) * dir;
    });

    return list;
  }, [
    battles,
    searchQuery,
    league,
    format,
    type,
    outcome,
    year,
    promo,
    judged,
    tournament,
    unreleased,
    upcoming,
    sortBy,
    sortOrder,
  ]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    league !== "any" ||
    format !== "any" ||
    type !== "any" ||
    outcome !== "any" ||
    year !== "any" ||
    promo !== "show" ||
    judged !== "show" ||
    tournament !== "show" ||
    unreleased !== "show" ||
    upcoming !== "show";

  const clearAllFilters = () => {
    setSearchQuery("");
    updateLeague("any");
    updateFormat("any");
    setType("any");
    setOutcome("any");
    updateYear("any");
    setPromo("show");
    setJudged("show");
    setTournament("show");
    setUnreleased("show");
    setUpcoming("show");
  };

  const activeSortLabel =
    sortBy === "date"
      ? sortOrder === "desc"
        ? "Newest First"
        : "Earliest First"
      : sortBy === "published"
        ? sortOrder === "desc"
          ? "Recently Uploaded"
          : "Oldest Uploaded"
        : sortOrder === "desc"
          ? "Most Viewed"
          : "Least Viewed";

  const currentYear = new Date().getFullYear();
  const latestYear =
    facets.years.length > 0 ? facets.years[0] : String(currentYear);
  const remainingYears = facets.years.filter((y) => y !== latestYear);

  const viewSwitcher = (
    <ArchiveViewSwitcher<EmceeBattleViewMode>
      value={viewMode}
      onChange={handleViewModeChange}
      options={[
        {
          value: "poster-grid",
          title: "Poster Grid View",
          ariaLabel: "Poster grid view",
          icon: <LayoutGridVertical className="w-[12px] h-[14px]" />,
        },
        {
          value: "poster",
          title: "Poster View",
          ariaLabel: "Poster view",
          icon: <RectangleVertical className="w-[11px] h-[14px]" />,
        },
        {
          value: "grid",
          title: "Grid View",
          ariaLabel: "Grid view",
          icon: <LayoutGridHorizontal className="w-[14px] h-[10px]" />,
        },
        {
          value: "compact",
          title: "Compact View",
          ariaLabel: "Compact view",
          icon: <RectangleHorizontal className="w-[14px] h-[10px]" />,
        },
        {
          value: "list",
          title: "List View",
          ariaLabel: "List view",
          icon: <ListSolid className="w-[14px] h-[10px]" />,
        },
      ]}
    />
  );

  const renderSection = (items: EmceeBattleItem[], heading?: string) => {
    if (items.length === 0) return null;

    if (viewMode === "list") {
      return (
        <div className="mb-10 last:mb-0">
          {heading && (
            <h3 className="text-sm font-black uppercase tracking-[0.2em] text-muted-foreground mb-4">
              {heading}
            </h3>
          )}
          <div
            data-testid="emcee-battles-list"
            className="flex flex-col border border-border/50 divide-y divide-border/40 bg-card/30 rounded-none"
          >
            {items.map((battle) => {
              const isUnreleased = !battle.isUploaded;
              const fadeClass =
                fadeUnreleased && isUnreleased
                  ? "opacity-35 grayscale-[0.5] hover:opacity-100 transition-opacity duration-300"
                  : "";
              const isFinalsWin =
                Boolean(battle.tournament) &&
                isTournamentFinalsBattle(battle) &&
                battle.outcome === "win";
              const isTournamentRow = Boolean(battle.tournament) && !isFinalsWin;
              const rowAccent = isFinalsWin
                ? "finals-win"
                : isTournamentRow
                  ? "tournament"
                  : "default";

              return (
                <Link
                  key={battle.id}
                  href={`/battle/${battle.slug}`}
                  data-row-accent={rowAccent}
                  className={cn(
                    "group flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 px-3.5 py-3 border-l-2 transition-colors",
                    isFinalsWin
                      ? "border-l-amber-400/80 bg-amber-500/[0.045] hover:bg-amber-500/[0.08]"
                      : isTournamentRow
                        ? "border-l-purple-400/60 bg-purple-500/[0.03] hover:bg-purple-500/[0.06]"
                        : "border-l-transparent hover:bg-card/80",
                    fadeClass
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-[76px] shrink-0 flex items-center">
                      <OutcomeBadge
                        outcome={battle.outcome}
                        scoreLabel={battle.scoreLabel}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-bold text-foreground group-hover:text-neutral-200 truncate">
                          <OpponentMatchupText
                            opponentsLabel={battle.opponentsLabel}
                            teammatesLabel={battle.teammatesLabel}
                            billedAs={battle.billedAs}
                            primaryStageName={stageName}
                          />
                        </span>
                        {battle.tournament && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 text-[10px] font-semibold shrink-0",
                              isFinalsWin
                                ? "text-amber-400/90"
                                : "text-purple-400/85"
                            )}
                          >
                            <Trophy
                              solid
                              aria-hidden="true"
                              className="w-2.5 h-2.5"
                            />
                            <span className="hidden sm:inline truncate max-w-[140px]">
                              {battle.tournament.stage || battle.tournament.name}
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5 truncate">
                        {battle.primaryLeagueName && (
                          <span className="shrink-0">
                            {battle.primaryLeagueName}
                          </span>
                        )}
                        {battle.primaryLeagueName && battle.eventName && (
                          <span
                            aria-hidden="true"
                            className="w-1 h-1 rounded-none bg-neutral-700 shrink-0"
                          />
                        )}
                        {battle.eventName && (
                          <span className="truncate">{battle.eventName}</span>
                        )}
                        {battle.matchFormat && (
                          <>
                            <span
                              aria-hidden="true"
                              className="w-1 h-1 rounded-none bg-neutral-700 shrink-0"
                            />
                            <span className="uppercase text-[10px] shrink-0">
                              {formatMatchFormat(battle.matchFormat)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 pl-[76px] sm:pl-0 shrink-0 text-[11px] text-muted-foreground">
                    {battle.viewCount > 0 && (
                      <span className="font-mono font-semibold text-neutral-300 tabular-nums">
                        {formatViews(battle.viewCount)}
                      </span>
                    )}
                    <span className="tabular-nums text-[11px] w-24 sm:text-right">
                      {battle.effectiveDate
                        ? formatDate(battle.effectiveDate)
                        : battle.yearInt || "—"}
                    </span>
                    {battle.primaryLeagueLogoUrl && (
                      <div className="hidden sm:block relative w-5 h-5 overflow-hidden rounded-none border border-border/50 bg-neutral-950 shrink-0">
                        <Image
                          src={battle.primaryLeagueLogoUrl}
                          alt={battle.primaryLeagueName || "League"}
                          fill
                          sizes="20px"
                          className="object-cover"
                        />
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      );
    }

    const cards = items.map((battle) => {
      const compat = toBattleCardItem(battle);
      const isUnreleased = !battle.primaryYoutubeId;
      const fadeClass =
        fadeUnreleased && isUnreleased
          ? "opacity-30 grayscale-[0.5] hover:opacity-100 transition-opacity duration-300"
          : "";

      if (viewMode === "poster" || viewMode === "poster-grid") {
        return (
          <div key={battle.id} className={fadeClass}>
            <BattleCardPoster
              battle={compat}
              participantsWithLabels={compat.participants}
              dense={viewMode === "poster-grid"}
            />
          </div>
        );
      }

      return (
        <div key={battle.id} className={fadeClass}>
          <BattleCardCompact
            battle={compat}
            participantsWithLabels={compat.participants}
            useCoverImage={useCoverImage}
            dense={viewMode === "grid"}
            dateContext={sortBy === "published" ? "published" : "event"}
            denseMetric={
              sortBy === "views"
                ? "views"
                : sortBy === "published"
                  ? "published"
                  : "event"
            }
          />
        </div>
      );
    });

    const gridClass =
      viewMode === "poster-grid"
        ? "grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 sm:gap-2.5 items-start"
        : viewMode === "poster"
          ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 items-start"
          : viewMode === "grid"
            ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-3.5 items-start"
            : "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 items-start";

    return (
      <div className="mb-10 last:mb-0">
        {heading && (
          <h3 className="text-sm font-black uppercase tracking-[0.2em] text-muted-foreground mb-4">
            {heading}
          </h3>
        )}
        {viewMode === "poster" || viewMode === "poster-grid" ? (
          <ArchivePosterTooltipProvider>
            <div
              data-testid="emcee-battles-grid"
              data-view-mode={viewMode}
              className={gridClass}
            >
              {cards}
            </div>
          </ArchivePosterTooltipProvider>
        ) : (
          <div
            data-testid="emcee-battles-grid"
            data-view-mode={viewMode}
            className={gridClass}
          >
            {cards}
          </div>
        )}
      </div>
    );
  };

  const nowMs = Date.now();
  const shouldSplit =
    sortBy === "date" && sortOrder === "desc" && year !== "upcoming";
  const upcomingItems = shouldSplit
    ? filteredBattles.filter(
        (b) => b.outcome === "upcoming" || (b.effectiveDateMs > nowMs && !b.isUploaded)
      )
    : [];
  const pastItems = shouldSplit
    ? filteredBattles.filter(
        (b) => !(b.outcome === "upcoming" || (b.effectiveDateMs > nowMs && !b.isUploaded))
      )
    : filteredBattles;

  return (
    <div className="flex flex-col gap-5 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      {/* /battles/all-aligned Embedded Toolbar */}
      <div className="py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border">
        <div className="flex items-center justify-between w-full sm:w-auto">
          <h2 className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
            {filteredBattles.length.toLocaleString()} OF{" "}
            {battles.length.toLocaleString()} BATTLES
          </h2>

          <div className="flex items-center gap-2 sm:hidden">
            {viewSwitcher}
            <div className="h-3.5 w-px bg-border" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
              aria-label="Toggle battle filters"
              className={cn(
                "flex items-center justify-center transition-colors outline-none",
                isMobileFiltersOpen
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          className={cn(
            "flex-col sm:flex-row sm:items-center sm:flex-wrap sm:justify-end sm:gap-0 w-full sm:w-auto",
            isMobileFiltersOpen ? "flex mt-2" : "hidden sm:flex"
          )}
        >
          {/* Search Input */}
          <div className="w-full sm:w-36 shrink-0 mb-3 sm:mb-0 sm:mr-2">
            <div className="relative flex items-center">
              <Search className="absolute left-2.5 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search battles..."
                aria-label="Search emcee battles"
                className="w-full border border-border bg-muted/80 pl-8 pr-6 py-1.5 text-[11px] rounded-none text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {facets.leagues.length > 1 && (
            <ArchiveFilterDropdown
              label="League"
              value={league}
              widthClass="sm:w-52"
              emptyText="No leagues found"
              onClear={() => updateLeague("any")}
              options={facets.leagues.map((l) => ({
                value: l,
                label: l,
                onSelect: () => updateLeague(l),
              }))}
            />
          )}

          {facets.formats.length > 1 && (
            <ArchiveFilterDropdown
              label="Format"
              value={format}
              displayValue={
                format === "any" ? "Format" : formatMatchFormat(format)
              }
              widthClass="sm:w-44"
              emptyText="No formats found"
              onClear={() => updateFormat("any")}
              options={facets.formats.map((f) => ({
                value: f,
                label: formatMatchFormat(f),
                onSelect: () => updateFormat(f),
              }))}
            />
          )}

          {facets.types.length > 1 && (
            <ArchiveFilterDropdown
              label="Type"
              value={type}
              displayValue={type === "any" ? "Type" : formatMatchFormat(type)}
              widthClass="sm:w-48"
              emptyText="No types found"
              onClear={() => setType("any")}
              options={facets.types.map((t) => ({
                value: t,
                label: formatMatchFormat(t),
                onSelect: () => setType(t),
              }))}
            />
          )}

          <ArchiveFilterDropdown
            label="Result"
            value={outcome}
            displayValue={
              outcome === "any" ? "Result" : OUTCOME_LABELS[outcome]
            }
            widthClass="sm:w-44"
            onClear={() => setOutcome("any")}
            options={(
              Object.entries(OUTCOME_LABELS) as Array<
                [Exclude<OutcomeFilter, "any">, string]
              >
            ).map(([val, label]) => ({
              value: val,
              label,
              onSelect: () => setOutcome(val),
            }))}
          />

          {/* Year Grid Dropdown (mirrors /battles/all) */}
          {facets.years.length > 0 && (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <div
                  role="button"
                  tabIndex={0}
                  className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground normal-case sm:hidden">
                      Decade/Year
                    </span>
                    <span
                      className={cn(
                        year !== "any"
                          ? "text-foreground"
                          : "sm:inline-block hidden"
                      )}
                    >
                      {year === "any"
                        ? "Year"
                        : year === "upcoming"
                          ? "Upcoming"
                          : year}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {year !== "any" && (
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label="Clear Year"
                        className="text-muted-foreground hover:text-foreground opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-50 p-1 rounded-none pointer-events-auto"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          updateYear("any");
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
                className="w-full sm:w-64 max-h-[360px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-popover text-popover-foreground border border-border rounded-none p-0 z-50 shadow-md"
              >
                <div className="grid grid-cols-2 gap-px bg-border border-b border-border">
                  <DropdownMenuItem
                    onSelect={() => updateYear("upcoming")}
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground rounded-none outline-none border-none py-2 px-3 flex items-center justify-center text-xs bg-popover",
                      year === "upcoming"
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                  >
                    Upcoming
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => updateYear(latestYear)}
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground rounded-none outline-none border-none py-2 px-3 flex items-center justify-center text-xs bg-popover",
                      year === latestYear
                        ? "text-foreground font-bold bg-accent"
                        : "text-muted-foreground"
                    )}
                  >
                    {latestYear}
                  </DropdownMenuItem>
                </div>

                {remainingYears.length > 0 && (
                  <div className="grid grid-cols-4 gap-px bg-border">
                    {remainingYears.map((y) => (
                      <DropdownMenuItem
                        key={y}
                        onSelect={() => updateYear(y)}
                        className={cn(
                          "cursor-pointer focus:bg-accent focus:text-accent-foreground rounded-none outline-none border-none py-2 flex items-center justify-center text-xs bg-popover",
                          year === y
                            ? "text-foreground font-bold bg-accent"
                            : "text-muted-foreground"
                        )}
                      >
                        {y}
                      </DropdownMenuItem>
                    ))}
                  </div>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <ArchiveSortDropdown
            activeLabel={activeSortLabel}
            maxHeightClass="max-h-[300px]"
            sections={[
              {
                label: "Battle Date",
                options: [
                  {
                    label: "Newest First",
                    active: sortBy === "date" && sortOrder === "desc",
                    onSelect: () => {
                      setSortBy("date");
                      setSortOrder("desc");
                    },
                  },
                  {
                    label: "Earliest First",
                    active: sortBy === "date" && sortOrder === "asc",
                    onSelect: () => {
                      setSortBy("date");
                      setSortOrder("asc");
                    },
                  },
                ],
              },
              {
                label: "YouTube Upload",
                options: [
                  {
                    label: "Recently Uploaded",
                    active: sortBy === "published" && sortOrder === "desc",
                    onSelect: () => {
                      setSortBy("published");
                      setSortOrder("desc");
                    },
                  },
                  {
                    label: "Oldest Uploaded",
                    active: sortBy === "published" && sortOrder === "asc",
                    onSelect: () => {
                      setSortBy("published");
                      setSortOrder("asc");
                    },
                  },
                ],
              },
              {
                label: "Battle Views",
                options: [
                  {
                    label: "Most Viewed",
                    active: sortBy === "views" && sortOrder === "desc",
                    onSelect: () => {
                      setSortBy("views");
                      setSortOrder("desc");
                    },
                  },
                  {
                    label: "Least Viewed",
                    active: sortBy === "views" && sortOrder === "asc",
                    onSelect: () => {
                      setSortBy("views");
                      setSortOrder("asc");
                    },
                  },
                ],
              },
            ]}
          />

          <ArchiveDisplayMenu
            switches={[
              {
                id: "fadeUnreleased",
                label: "Fade not yet uploaded",
                checked: fadeUnreleased,
                onCheckedChange: handleFadeChange,
              },
              {
                id: "useCoverImage",
                label: "Use cover image if existing",
                checked: useCoverImage,
                onCheckedChange: handleUseCoverChange,
              },
            ]}
            contentFilters={[
              {
                id: "promo",
                label:
                  promo === "show"
                    ? "Hide promo battles"
                    : "Show promo battles",
                onSelect: () =>
                  setPromo((prev) => (prev === "show" ? "hide" : "show")),
              },
              {
                id: "judged",
                label:
                  judged === "show"
                    ? "Hide judged battles"
                    : "Show judged battles",
                onSelect: () =>
                  setJudged((prev) => (prev === "show" ? "hide" : "show")),
              },
              {
                id: "tournament",
                label:
                  tournament === "show"
                    ? "Hide tournament battles"
                    : "Show tournament battles",
                onSelect: () =>
                  setTournament((prev) => (prev === "show" ? "hide" : "show")),
              },
              {
                id: "unreleased",
                label:
                  unreleased === "show"
                    ? "Hide unreleased battles"
                    : "Show unreleased battles",
                onSelect: () =>
                  setUnreleased((prev) => (prev === "show" ? "hide" : "show")),
              },
              {
                id: "upcoming",
                label:
                  upcoming === "show"
                    ? "Hide upcoming battles"
                    : "Show upcoming battles",
                onSelect: () =>
                  setUpcoming((prev) => (prev === "show" ? "hide" : "show")),
              },
            ]}
          />

          <div className="hidden sm:flex items-center ml-2">{viewSwitcher}</div>
        </div>
      </div>

      {/* Results */}
      {filteredBattles.length === 0 ? (
        <ArchiveEmptyState
          entityPlural="battles"
          onReset={hasActiveFilters ? clearAllFilters : undefined}
        />
      ) : upcomingItems.length > 0 ? (
        <>
          {renderSection(upcomingItems, "Upcoming Battles")}
          {renderSection(pastItems, "Recent Battles")}
        </>
      ) : (
        renderSection(filteredBattles)
      )}
    </div>
  );
}
