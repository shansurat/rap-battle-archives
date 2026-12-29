"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  LayoutGridHorizontal,
  LayoutGridVertical,
  ListSolid,
  RectangleHorizontal,
  RectangleVertical,
  Search,
  SlidersHorizontal,
  Swords,
  Trophy,
  X,
} from "@/components/ui/icons";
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
import { MatchupText } from "@/app/emcee/[slug]/components/MatchupText";
import { cn, formatDate, formatMatchFormat } from "@/lib/utils";
import { OUTCOME_STYLES } from "@/lib/utils/outcome-styles";
import { formatDurationShort, isTournamentFinalsStage } from "../stats";
import type {
  EventBattleItem,
  EventCardStats,
  EventDetailData,
} from "../types";

export type EventBattleViewMode =
  | "poster-grid"
  | "poster"
  | "grid"
  | "compact"
  | "list";

type EventBattleSortBy = "card" | "views" | "duration" | "published";
type StatusFilter = "any" | "uploaded" | "unreleased" | "upcoming";
type ClassFilter = "any" | "tournament" | "standard" | "promo" | "tryout";

const VIEW_STORAGE_KEY = "event.battlesViewMode";
const FADE_STORAGE_KEY = "battles.fadeUnreleased";
const COVER_STORAGE_KEY = "battles.useCoverImage";

const STATUS_LABELS: Record<Exclude<StatusFilter, "any">, string> = {
  uploaded: "Uploaded",
  unreleased: "Not Yet Uploaded",
  upcoming: "Upcoming",
};

const CLASS_LABELS: Record<Exclude<ClassFilter, "any">, string> = {
  tournament: "Tournament",
  standard: "Standard",
  promo: "Promo",
  tryout: "Tryout",
};

function parseSavedViewMode(raw: string | null): EventBattleViewMode | null {
  if (
    raw === "poster-grid" ||
    raw === "poster" ||
    raw === "grid" ||
    raw === "compact" ||
    raw === "list"
  ) {
    return raw;
  }
  return null;
}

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

function toBattleCardItem(
  battle: EventBattleItem,
  event: EventDetailData
): BattleCardCompatItem {
  const primaryOrg = battle.organizers[0] || event.organizers[0] || null;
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
    eventLogo: event.logo?.url || null,
    eventCity: event.city,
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
    organizationName: primaryOrg?.name || null,
    organizationSlug: primaryOrg?.slug || null,
    organizationLogo: primaryOrg?.logoUrl || null,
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

function EventBattleMatchup({
  battle,
  showResults,
}: {
  battle: EventBattleItem;
  showResults: boolean;
}) {
  if (battle.participants.length === 0) {
    return <MatchupText text={battle.matchupLabel} />;
  }

  const bySide = new Map<string, string[]>();
  for (const p of battle.participants) {
    const side = p.teamSide || "1";
    const list = bySide.get(side) || [];
    list.push(p.billedAs || p.stageName);
    bySide.set(side, list);
  }

  const sides = Array.from(bySide.keys()).sort();
  const hasWinner = showResults && battle.winnerTeamSides.length > 0;

  return (
    <>
      {sides.map((side, teamIdx) => {
        const members = bySide.get(side) || [];
        const isWinningSide =
          hasWinner && battle.winnerTeamSides.includes(side);
        const isLosingSide = hasWinner && !isWinningSide;

        return (
          <Fragment key={side}>
            {teamIdx > 0 && (
              <>
                {" "}
                <span className="text-muted-foreground/60 font-medium italic lowercase">
                  vs
                </span>{" "}
              </>
            )}
            <span
              data-winner-side={isWinningSide ? "true" : undefined}
              className={cn(
                isWinningSide
                  ? "text-foreground font-extrabold"
                  : isLosingSide
                    ? "text-muted-foreground font-medium"
                    : "text-foreground font-bold"
              )}
            >
              {isWinningSide && (
                <span
                  aria-hidden="true"
                  className="inline-block w-1.5 h-1.5 bg-emerald-400 rounded-none mr-1.5 align-middle -translate-y-px"
                />
              )}
              {members.map((member, mIdx) => (
                <Fragment key={`${side}-${mIdx}`}>
                  {mIdx > 0 && (
                    <>
                      {" "}
                      <span className="text-muted-foreground/60 font-light">
                        /
                      </span>{" "}
                    </>
                  )}
                  <span>{member}</span>
                </Fragment>
              ))}
            </span>
          </Fragment>
        );
      })}
    </>
  );
}

function BattleDecisionPill({
  battle,
  showResults,
}: {
  battle: EventBattleItem;
  showResults: boolean;
}) {
  if (battle.isUpcoming) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-neutral-200 leading-none shrink-0 select-none">
        <span
          aria-hidden="true"
          className={cn(
            "inline-block w-1.5 h-1.5 rounded-none shrink-0",
            OUTCOME_STYLES.upcoming.dotClass
          )}
        />
        <span>Upcoming</span>
      </span>
    );
  }

  if (battle.isTryout) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-neutral-400 leading-none shrink-0 select-none">
        <span
          aria-hidden="true"
          className={cn(
            "inline-block w-1.5 h-1.5 rounded-none shrink-0",
            OUTCOME_STYLES.tryout.dotClass
          )}
        />
        <span>Tryout</span>
      </span>
    );
  }

  if (battle.isPromo) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-neutral-400 leading-none shrink-0 select-none">
        <span
          aria-hidden="true"
          className={cn(
            "inline-block w-1.5 h-1.5 rounded-none shrink-0",
            OUTCOME_STYLES.promo.dotClass
          )}
        />
        <span>Promo</span>
      </span>
    );
  }

  if (!showResults) {
    if (battle.isJudged || battle.isNoShow) {
      return (
        <span
          data-testid="spoiler-hidden-pill"
          className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground/70 leading-none shrink-0 select-none"
        >
          <span
            aria-hidden="true"
            className="inline-block w-1.5 h-1.5 rounded-none bg-neutral-600 shrink-0"
          />
          <span>Hidden</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground/60 leading-none shrink-0 select-none">
        <span
          aria-hidden="true"
          className="inline-block w-1.5 h-1.5 rounded-none bg-neutral-700 shrink-0"
        />
        <span>Unjudged</span>
      </span>
    );
  }

  if (battle.isNoShow) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-neutral-400 leading-none shrink-0 select-none">
        <span
          aria-hidden="true"
          className="inline-block w-1.5 h-1.5 rounded-none bg-neutral-500 shrink-0"
        />
        <span>No-Show</span>
      </span>
    );
  }

  if (battle.isDraw) {
    return (
      <span className="inline-flex items-center gap-1.5 leading-none shrink-0 select-none">
        <span
          aria-hidden="true"
          className={cn(
            "inline-block w-1.5 h-1.5 rounded-none shrink-0",
            OUTCOME_STYLES.draw.dotClass
          )}
        />
        <span
          className={cn(
            "text-[10px] font-black uppercase tracking-[0.12em]",
            OUTCOME_STYLES.draw.tooltipMetaClass
          )}
        >
          Draw
        </span>
        {battle.scoreLabel && (
          <span className="font-mono text-[11px] font-medium text-neutral-400 tabular-nums">
            {battle.scoreLabel}
          </span>
        )}
      </span>
    );
  }

  if (battle.winnerTeamSides.length > 0) {
    if (battle.scoreLabel) {
      const isClose = battle.decisionKind === "close-1-vote";
      return (
        <span
          data-testid="battle-score-pill"
          className="inline-flex items-center gap-1.5 leading-none shrink-0 select-none"
        >
          <span
            aria-hidden="true"
            className={cn(
              "inline-block w-1.5 h-1.5 rounded-none shrink-0",
              isClose ? "bg-amber-400" : "bg-emerald-500"
            )}
          />
          <span
            className={cn(
              "font-mono text-[11px] font-semibold tabular-nums",
              isClose ? "text-amber-300" : "text-neutral-300"
            )}
          >
            {battle.scoreLabel}
          </span>
        </span>
      );
    }

    return (
      <span
        data-testid="battle-score-pill"
        className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-400 leading-none shrink-0 select-none"
      >
        <span
          aria-hidden="true"
          className="inline-block w-1.5 h-1.5 rounded-none bg-emerald-500 shrink-0"
        />
        <span>Judged</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground/60 leading-none shrink-0 select-none">
      <span
        aria-hidden="true"
        className="inline-block w-1.5 h-1.5 rounded-none bg-neutral-700 shrink-0"
      />
      <span>Unjudged</span>
    </span>
  );
}

interface BattleCardTabProps {
  event: EventDetailData;
  battles: EventBattleItem[];
  stats: EventCardStats;
  showResults: boolean;
  onToggleResults: () => void;
}

export function BattleCardTab({
  event,
  battles,
  stats,
  showResults,
  onToggleResults,
}: BattleCardTabProps) {
  const [selectedDayId, setSelectedDayId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [format, setFormat] = useState("any");
  const [vocalType, setVocalType] = useState("any");
  const [battleClass, setBattleClass] = useState<ClassFilter>("any");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("any");
  const [sortBy, setSortBy] = useState<EventBattleSortBy>("card");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [promo, setPromo] = useState<"show" | "hide">("show");
  const [tournamentOnly, setTournamentOnly] = useState<"show" | "hide">("show");
  const [unreleased, setUnreleased] = useState<"show" | "hide">("show");
  const [fadeUnreleased, setFadeUnreleased] = useState(false);
  const [useCoverImage, setUseCoverImage] = useState(false);
  const [viewMode, setViewMode] = useState<EventBattleViewMode>("list");
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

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

  const handleViewModeChange = (mode: EventBattleViewMode) => {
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

  const facets = useMemo(() => {
    const formats = new Set<string>();
    const vocalTypes = new Set<string>();
    const classes = new Set<Exclude<ClassFilter, "any">>();
    const statuses = new Set<Exclude<StatusFilter, "any">>();

    for (const b of battles) {
      if (b.matchFormat) formats.add(b.matchFormat);
      if (b.vocalFormat) vocalTypes.add(b.vocalFormat);
      classes.add(b.battleClass);
      if (b.isUpcoming) statuses.add("upcoming");
      else if (b.isUploaded) statuses.add("uploaded");
      else statuses.add("unreleased");
    }

    return {
      formats: Array.from(formats).sort((a, b) => a.localeCompare(b)),
      vocalTypes: Array.from(vocalTypes).sort((a, b) => a.localeCompare(b)),
      classes: Array.from(classes),
      statuses: Array.from(statuses),
    };
  }, [battles]);

  const filteredBattles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = battles.filter((b) => {
      if (selectedDayId !== "all" && b.eventId !== selectedDayId) {
        return false;
      }

      if (q) {
        const hay = [
          b.matchupLabel,
          b.name,
          b.eventName,
          b.dayLabel,
          b.tournament?.name,
          b.tournament?.stage,
          ...b.participants.map((p) => p.stageName),
          ...b.participants.map((p) => p.billedAs || ""),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (format !== "any" && b.matchFormat !== format) return false;
      if (vocalType !== "any" && b.vocalFormat !== vocalType) return false;
      if (battleClass !== "any" && b.battleClass !== battleClass) return false;

      if (statusFilter !== "any") {
        if (statusFilter === "upcoming" && !b.isUpcoming) return false;
        if (statusFilter === "uploaded" && !b.isUploaded) return false;
        if (statusFilter === "unreleased" && (b.isUploaded || b.isUpcoming)) {
          return false;
        }
      }

      if (promo === "hide" && b.isPromo) return false;
      if (tournamentOnly === "hide" && Boolean(b.tournament)) return false;
      if (unreleased === "hide" && !b.isUploaded && !b.isUpcoming) {
        return false;
      }

      return true;
    });

    const dir = sortOrder === "asc" ? 1 : -1;
    list.sort((a, b) => {
      if (sortBy === "views") {
        if (a.viewCount !== b.viewCount) {
          return (a.viewCount - b.viewCount) * dir;
        }
        return a.cardOrderIndex - b.cardOrderIndex;
      }
      if (sortBy === "duration") {
        if (a.durationSeconds !== b.durationSeconds) {
          return (a.durationSeconds - b.durationSeconds) * dir;
        }
        return a.cardOrderIndex - b.cardOrderIndex;
      }
      if (sortBy === "published") {
        const aPub = a.youtubePublishedAt
          ? new Date(a.youtubePublishedAt.replace(" ", "T")).getTime()
          : 0;
        const bPub = b.youtubePublishedAt
          ? new Date(b.youtubePublishedAt.replace(" ", "T")).getTime()
          : 0;
        if (aPub !== bPub) return (aPub - bPub) * dir;
        return a.cardOrderIndex - b.cardOrderIndex;
      }
      return (a.cardOrderIndex - b.cardOrderIndex) * dir;
    });

    return list;
  }, [
    battles,
    selectedDayId,
    searchQuery,
    format,
    vocalType,
    battleClass,
    statusFilter,
    promo,
    tournamentOnly,
    unreleased,
    sortBy,
    sortOrder,
  ]);

  const hasActiveFilters =
    selectedDayId !== "all" ||
    Boolean(searchQuery.trim()) ||
    format !== "any" ||
    vocalType !== "any" ||
    battleClass !== "any" ||
    statusFilter !== "any" ||
    promo !== "show" ||
    tournamentOnly !== "show" ||
    unreleased !== "show";

  const clearAllFilters = () => {
    setSelectedDayId("all");
    setSearchQuery("");
    setFormat("any");
    setVocalType("any");
    setBattleClass("any");
    setStatusFilter("any");
    setPromo("show");
    setTournamentOnly("show");
    setUnreleased("show");
  };

  const activeSortLabel =
    sortBy === "card"
      ? sortOrder === "asc"
        ? "Card Order"
        : "Reverse Order"
      : sortBy === "views"
        ? sortOrder === "desc"
          ? "Most Viewed"
          : "Least Viewed"
        : sortBy === "duration"
          ? sortOrder === "desc"
            ? "Longest First"
            : "Shortest First"
          : sortOrder === "desc"
            ? "Recently Uploaded"
            : "Oldest Uploaded";

  // Build Card Highlights strip (only when >= 3 battles exist)
  const highlightTiles = useMemo(() => {
    if (battles.length < 3) return [];
    const tiles: Array<{
      key: string;
      label: string;
      battle: EventBattleItem;
      metric: string;
      accentClass?: string;
    }> = [];

    if (stats.highlights.mostViewed) {
      tiles.push({
        key: "most-viewed",
        label: "Most Viewed",
        battle: stats.highlights.mostViewed,
        metric: `${formatViews(stats.highlights.mostViewed.viewCount)} views`,
      });
    }

    if (
      showResults &&
      stats.highlights.closestDecision &&
      stats.highlights.closestDecision.scoreLabel
    ) {
      tiles.push({
        key: "closest-decision",
        label:
          stats.highlights.closestDecision.decisionKind === "draw"
            ? "Draw Decision"
            : "Closest Decision",
        battle: stats.highlights.closestDecision,
        metric: stats.highlights.closestDecision.scoreLabel,
        accentClass:
          stats.highlights.closestDecision.decisionKind === "close-1-vote"
            ? "text-amber-400"
            : "text-emerald-400",
      });
    } else if (stats.highlights.featuredTournamentMatch?.tournament) {
      const t = stats.highlights.featuredTournamentMatch.tournament;
      tiles.push({
        key: "tournament-headliner",
        label: isTournamentFinalsStage(t.stage)
          ? "Tournament Finals"
          : "Tournament Match",
        battle: stats.highlights.featuredTournamentMatch,
        metric: [t.name, t.stage].filter(Boolean).join(" · "),
        accentClass: isTournamentFinalsStage(t.stage)
          ? "text-amber-400"
          : "text-purple-300",
      });
    }

    if (
      stats.highlights.longestBattle &&
      stats.highlights.longestBattle.durationSeconds > 0
    ) {
      tiles.push({
        key: "longest-battle",
        label: "Longest Battle",
        battle: stats.highlights.longestBattle,
        metric: formatDurationShort(
          stats.highlights.longestBattle.durationSeconds
        ),
      });
    }

    return tiles.length >= 2 ? tiles : [];
  }, [battles.length, stats.highlights, showResults]);

  const selectedDayObj =
    selectedDayId !== "all"
      ? event.childDays.find((d) => d.id === selectedDayId) || null
      : null;

  // Group battles by day when viewing a multi-day parent in Card Order and All Days
  const dayGroups = useMemo(() => {
    if (
      !event.isMultiDayParent ||
      event.childDays.length === 0 ||
      selectedDayId !== "all" ||
      sortBy !== "card"
    ) {
      return null;
    }

    const groups: Array<{
      id: string;
      heading: string;
      dateLabel: string | null;
      daySlug: string | null;
      items: EventBattleItem[];
    }> = [];

    const directItems = filteredBattles.filter((b) => b.eventId === event.id);
    if (directItems.length > 0) {
      groups.push({
        id: event.id,
        heading: "Main Card",
        dateLabel: event.date ? formatDate(event.date) : null,
        daySlug: null,
        items: directItems,
      });
    }

    for (const day of event.childDays) {
      const items = filteredBattles.filter((b) => b.eventId === day.id);
      if (items.length === 0) continue;
      groups.push({
        id: day.id,
        heading: day.shortLabel,
        dateLabel: day.date ? formatDate(day.date) : null,
        daySlug: day.slug,
        items,
      });
    }

    return groups.length > 0 ? groups : null;
  }, [event, filteredBattles, selectedDayId, sortBy]);

  const viewSwitcher = (
    <ArchiveViewSwitcher<EventBattleViewMode>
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

  const renderItems = (
    items: EventBattleItem[],
    groupHeader?: {
      heading: string;
      dateLabel: string | null;
      daySlug: string | null;
    }
  ) => {
    if (items.length === 0) return null;

    const headerEl = groupHeader && (
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-baseline gap-2.5">
          <h3 className="text-[11px] font-black uppercase tracking-[0.25em] text-muted-foreground">
            {groupHeader.heading}
          </h3>
          {groupHeader.dateLabel && (
            <span className="text-[11px] font-mono text-muted-foreground/70 tabular-nums">
              {groupHeader.dateLabel}
            </span>
          )}
          <span className="text-[10px] font-mono text-muted-foreground/50 tabular-nums">
            · {items.length} {items.length === 1 ? "battle" : "battles"}
          </span>
        </div>
        {groupHeader.daySlug && (
          <Link
            href={`/event/${groupHeader.daySlug}`}
            className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors shrink-0"
          >
            Day Page <ArrowRight aria-hidden="true" className="w-3 h-3" />
          </Link>
        )}
      </div>
    );

    if (viewMode === "list") {
      return (
        <div className="mb-8 last:mb-0">
          {headerEl}
          <div
            data-testid="event-battles-list"
            className="flex flex-col border border-border/50 divide-y divide-border/40 bg-card/30 rounded-none"
          >
            {items.map((battle) => {
              const isUnreleased = !battle.isUploaded && !battle.isUpcoming;
              const fadeClass =
                fadeUnreleased && isUnreleased
                  ? "opacity-35 grayscale-[0.5] hover:opacity-100 transition-opacity duration-300"
                  : "";
              const isFinals =
                Boolean(battle.tournament) &&
                isTournamentFinalsStage(battle.tournament?.stage);
              const isTournamentRow = Boolean(battle.tournament) && !isFinals;
              const rowAccent = isFinals
                ? "finals"
                : isTournamentRow
                  ? "tournament"
                  : "default";

              const metaParts: string[] = [];
              if (battle.dayLabel && !groupHeader) {
                metaParts.push(battle.dayLabel);
              }
              if (battle.matchFormat) {
                metaParts.push(formatMatchFormat(battle.matchFormat));
              }
              if (battle.vocalFormat) {
                metaParts.push(formatMatchFormat(battle.vocalFormat));
              }
              if (battle.primaryLanguage) {
                metaParts.push(battle.primaryLanguage);
              }

              return (
                <Link
                  key={battle.id}
                  href={`/battle/${battle.slug}`}
                  data-row-accent={rowAccent}
                  className={cn(
                    "group flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 px-3.5 py-3 border-l-2 transition-colors",
                    isFinals
                      ? "border-l-amber-400/80 bg-amber-500/[0.045] hover:bg-amber-500/[0.08]"
                      : isTournamentRow
                        ? "border-l-purple-400/60 bg-purple-500/[0.03] hover:bg-purple-500/[0.06]"
                        : "border-l-transparent hover:bg-card/80",
                    fadeClass
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-[68px] shrink-0 flex items-center">
                      <BattleDecisionPill
                        battle={battle}
                        showResults={showResults}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm text-foreground group-hover:text-neutral-200 truncate">
                          <EventBattleMatchup
                            battle={battle}
                            showResults={showResults}
                          />
                        </span>
                        {battle.tournament && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 text-[10px] font-semibold shrink-0",
                              isFinals
                                ? "text-amber-400/95"
                                : "text-purple-400/85"
                            )}
                          >
                            <Trophy
                              solid
                              aria-hidden="true"
                              className="w-2.5 h-2.5"
                            />
                            <span className="hidden sm:inline truncate max-w-[170px]">
                              {battle.tournament.stage
                                ? `${battle.tournament.name} · ${battle.tournament.stage}`
                                : battle.tournament.name}
                            </span>
                          </span>
                        )}
                      </div>

                      {metaParts.length > 0 && (
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5 truncate">
                          {metaParts.map((part, idx) => (
                            <Fragment key={`${battle.id}-m-${idx}`}>
                              {idx > 0 && (
                                <span
                                  aria-hidden="true"
                                  className="w-1 h-1 rounded-none bg-neutral-700 shrink-0"
                                />
                              )}
                              <span className="truncate">{part}</span>
                            </Fragment>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 pl-[80px] sm:pl-0 shrink-0 text-[11px] text-muted-foreground">
                    {battle.durationSeconds > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground/80 tabular-nums">
                        <Clock
                          aria-hidden="true"
                          className="w-3 h-3 text-muted-foreground/50"
                        />
                        {formatDurationShort(battle.durationSeconds)}
                      </span>
                    )}
                    {battle.viewCount > 0 ? (
                      <span className="font-mono font-semibold text-neutral-300 tabular-nums w-14 sm:text-right">
                        {formatViews(battle.viewCount)}
                      </span>
                    ) : isUnreleased ? (
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-bold">
                        Unreleased
                      </span>
                    ) : null}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      );
    }

    const cards = items.map((battle) => {
      const compat = toBattleCardItem(battle, event);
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
      <div className="mb-8 last:mb-0">
        {headerEl}
        {viewMode === "poster" || viewMode === "poster-grid" ? (
          <ArchivePosterTooltipProvider>
            <div
              data-testid="event-battles-grid"
              data-view-mode={viewMode}
              className={gridClass}
            >
              {cards}
            </div>
          </ArchivePosterTooltipProvider>
        ) : (
          <div
            data-testid="event-battles-grid"
            data-view-mode={viewMode}
            className={gridClass}
          >
            {cards}
          </div>
        )}
      </div>
    );
  };

  if (battles.length === 0) {
    return (
      <div className="px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
        <div
          data-testid="event-empty-card"
          className="flex flex-col items-center justify-center p-12 border border-border/50 bg-card/40 rounded-none text-center"
        >
          <Swords className="w-7 h-7 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-bold uppercase tracking-wider text-foreground">
            {event.isUpcoming
              ? "Battle Card Coming Soon"
              : "No Battles Archived Yet"}
          </p>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            {event.isUpcoming
              ? `Matchups for ${event.eventName} will appear here once announced.`
              : `No published battles have been linked to ${event.eventName} yet.`}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      {/* Multi-Day Filter Pills (for multi-day parent events) */}
      {event.isMultiDayParent && event.childDays.length > 0 && (
        <div
          data-testid="event-day-filter-pills"
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <div
            role="group"
            aria-label="Filter battle card by event day"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => setSelectedDayId("all")}
              aria-pressed={selectedDayId === "all"}
              className={cn(
                "px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest border rounded-none transition-colors",
                selectedDayId === "all"
                  ? "bg-foreground text-background border-foreground"
                  : "bg-card/40 text-muted-foreground border-border/50 hover:text-foreground hover:border-foreground/40"
              )}
            >
              All Days ({battles.length})
            </button>
            {event.childDays.map((day) => {
              const isSelected = selectedDayId === day.id;
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => setSelectedDayId(day.id)}
                  aria-pressed={isSelected}
                  className={cn(
                    "px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest border rounded-none transition-colors inline-flex items-center gap-1.5",
                    isSelected
                      ? "bg-foreground text-background border-foreground"
                      : "bg-card/40 text-muted-foreground border-border/50 hover:text-foreground hover:border-foreground/40"
                  )}
                >
                  <span>{day.shortLabel}</span>
                  {day.date && (
                    <span className="font-mono text-[9px] opacity-75">
                      {formatDate(day.date, { month: "short" }).replace(
                        /,\s*\d{4}$/,
                        ""
                      )}
                    </span>
                  )}
                  <span className="font-mono opacity-75">
                    ({day.battlesCount})
                  </span>
                </button>
              );
            })}
          </div>

          {selectedDayObj && (
            <Link
              href={`/event/${selectedDayObj.slug}`}
              className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors shrink-0"
            >
              Open {selectedDayObj.shortLabel} Page{" "}
              <ArrowRight aria-hidden="true" className="w-3 h-3" />
            </Link>
          )}
        </div>
      )}

      {/* Tournaments Featured Strip */}
      {stats.tournaments.length > 0 && (
        <div
          data-testid="event-tournaments-banner"
          className="border border-border/40 bg-card/30 px-3.5 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-none"
        >
          <span className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground shrink-0">
            Tournaments Featured
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {stats.tournaments.map((t) => (
              <Link
                key={t.id}
                href={`/tournament/${t.slug}`}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2 py-1 border rounded-none text-[11px] font-bold transition-colors",
                  t.hasFinals
                    ? "border-amber-500/35 bg-amber-500/[0.06] text-amber-300 hover:bg-amber-500/15"
                    : "border-purple-500/30 bg-purple-500/[0.05] text-purple-300 hover:bg-purple-500/15"
                )}
              >
                {t.logoUrl ? (
                  <span className="relative w-3.5 h-3.5 shrink-0 overflow-hidden">
                    <Image
                      src={t.logoUrl}
                      alt={t.name}
                      fill
                      sizes="14px"
                      className="object-contain"
                    />
                  </span>
                ) : (
                  <Trophy
                    solid
                    aria-hidden="true"
                    className="w-3 h-3 shrink-0"
                  />
                )}
                <span>{t.name}</span>
                {t.stages.length > 0 && (
                  <span className="text-[10px] font-normal opacity-80">
                    · {t.stages.slice(0, 2).join(", ")}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Card Highlights Strip */}
      {highlightTiles.length > 0 && (
        <section
          data-testid="event-card-highlights"
          aria-label="Card highlights"
          className={cn(
            "grid grid-cols-1 gap-px bg-border/40 border border-border/40 rounded-none overflow-hidden",
            highlightTiles.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"
          )}
        >
          {highlightTiles.map((tile) => (
            <Link
              key={tile.key}
              href={`/battle/${tile.battle.slug}`}
              className="group bg-card/50 hover:bg-card px-3.5 py-3 flex flex-col gap-1 transition-colors min-w-0"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  {tile.label}
                </span>
                <span
                  className={cn(
                    "text-[10px] font-mono font-bold tabular-nums shrink-0",
                    tile.accentClass || "text-foreground/90"
                  )}
                >
                  {tile.metric}
                </span>
              </div>
              <p className="text-xs font-bold text-foreground group-hover:text-white truncate">
                <MatchupText text={tile.battle.matchupLabel} />
              </p>
            </Link>
          ))}
        </section>
      )}

      {/* Embedded Archive Toolbar */}
      <div className="py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border">
        <div className="flex items-center justify-between w-full sm:w-auto">
          <h2 className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground tabular-nums">
            {filteredBattles.length.toLocaleString()} OF{" "}
            {battles.length.toLocaleString()} BATTLES
          </h2>

          <div className="flex items-center gap-2 sm:hidden">
            {viewSwitcher}
            <div className="h-3.5 w-px bg-border" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
              aria-label="Toggle battle card filters"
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
          <div className="w-full sm:w-40 shrink-0 mb-3 sm:mb-0 sm:mr-2">
            <div className="relative flex items-center">
              <Search className="absolute left-2.5 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search matchup..."
                aria-label="Search event battles"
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

          {facets.formats.length > 1 && (
            <ArchiveFilterDropdown
              label="Format"
              value={format}
              displayValue={
                format === "any" ? "Format" : formatMatchFormat(format)
              }
              widthClass="sm:w-44"
              emptyText="No formats found"
              onClear={() => setFormat("any")}
              options={facets.formats.map((f) => ({
                value: f,
                label: formatMatchFormat(f),
                onSelect: () => setFormat(f),
              }))}
            />
          )}

          {facets.vocalTypes.length > 1 && (
            <ArchiveFilterDropdown
              label="Style"
              value={vocalType}
              displayValue={
                vocalType === "any" ? "Style" : formatMatchFormat(vocalType)
              }
              widthClass="sm:w-44"
              emptyText="No styles found"
              onClear={() => setVocalType("any")}
              options={facets.vocalTypes.map((t) => ({
                value: t,
                label: formatMatchFormat(t),
                onSelect: () => setVocalType(t),
              }))}
            />
          )}

          {facets.classes.length > 1 && (
            <ArchiveFilterDropdown
              label="Class"
              value={battleClass}
              displayValue={
                battleClass === "any" ? "Class" : CLASS_LABELS[battleClass]
              }
              widthClass="sm:w-44"
              onClear={() => setBattleClass("any")}
              options={facets.classes.map((c) => ({
                value: c,
                label: CLASS_LABELS[c],
                onSelect: () => setBattleClass(c),
              }))}
            />
          )}

          {facets.statuses.length > 1 && (
            <ArchiveFilterDropdown
              label="Status"
              value={statusFilter}
              displayValue={
                statusFilter === "any" ? "Status" : STATUS_LABELS[statusFilter]
              }
              widthClass="sm:w-44"
              onClear={() => setStatusFilter("any")}
              options={facets.statuses.map((s) => ({
                value: s,
                label: STATUS_LABELS[s],
                onSelect: () => setStatusFilter(s),
              }))}
            />
          )}

          <ArchiveSortDropdown
            activeLabel={activeSortLabel}
            maxHeightClass="max-h-[300px]"
            sections={[
              {
                label: "Event Card",
                options: [
                  {
                    label: "Card Order",
                    active: sortBy === "card" && sortOrder === "asc",
                    onSelect: () => {
                      setSortBy("card");
                      setSortOrder("asc");
                    },
                  },
                  {
                    label: "Reverse Order",
                    active: sortBy === "card" && sortOrder === "desc",
                    onSelect: () => {
                      setSortBy("card");
                      setSortOrder("desc");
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
              {
                label: "Runtime",
                options: [
                  {
                    label: "Longest First",
                    active: sortBy === "duration" && sortOrder === "desc",
                    onSelect: () => {
                      setSortBy("duration");
                      setSortOrder("desc");
                    },
                  },
                  {
                    label: "Shortest First",
                    active: sortBy === "duration" && sortOrder === "asc",
                    onSelect: () => {
                      setSortBy("duration");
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
            ]}
          />

          {/* Spoiler Toggle Button */}
          <button
            type="button"
            data-testid="toggle-spoilers-btn"
            onClick={onToggleResults}
            aria-pressed={!showResults}
            className={cn(
              "inline-flex items-center justify-between sm:justify-center gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest transition-colors outline-none border-b border-border sm:border-none",
              showResults
                ? "text-muted-foreground hover:text-foreground"
                : "text-amber-400 hover:text-amber-300"
            )}
          >
            {showResults ? (
              <>
                <EyeOff aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                <span>Hide Spoilers</span>
              </>
            ) : (
              <>
                <Eye aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                <span>Show Results</span>
              </>
            )}
          </button>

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
                id: "tournament",
                label:
                  tournamentOnly === "show"
                    ? "Hide tournament battles"
                    : "Show tournament battles",
                onSelect: () =>
                  setTournamentOnly((prev) =>
                    prev === "show" ? "hide" : "show"
                  ),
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
      ) : dayGroups ? (
        dayGroups.map((group) => (
          <Fragment key={group.id}>
            {renderItems(group.items, {
              heading: group.heading,
              dateLabel: group.dateLabel,
              daySlug: group.daySlug,
            })}
          </Fragment>
        ))
      ) : (
        renderItems(filteredBattles)
      )}
    </div>
  );
}
