"use client";

import { useState, useEffect, useRef, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArchiveEmptyState,
  ArchivePosterTooltipProvider,
  ArchiveResultsRegion,
  ArchiveScrollFooter,
} from "@/components/archive";
import {
  LEAGUES_VIEW_COOKIE,
  parseLeagueViewMode,
  writeViewModeCookie,
} from "@/lib/utils/archive-view-cookie";
import type { MappedLeague } from "./data";
import {
  isInactiveLeague,
  normalizeLeagueSortBy,
  type LeagueEstablishedEra,
} from "./filter-leagues";
import { LeagueCardCompact } from "./league-card-compact";
import { LeagueCardGrid } from "./league-card-grid";
import { loadMoreLeagues } from "./actions";
import {
  LeagueFilterToolbar,
  type LeagueViewMode,
} from "./league-filter-toolbar";

export function InfiniteLeaguesGrid({
  initialLeagues,
  totalCount,
  searchQuery = "",
  sortBy = "battles",
  sortOrder = "desc",
  country = "any",
  status = "any",
  type = "any",
  era = "any",
  availableCountries = [],
  availableStatuses = [],
  availableTypes = [],
  availableEras = [],
  inactive = "show",
  nonLeague = "show",
  empty = "show",
  logoless = "show",
  fadeInactive = false,
  initialViewMode,
}: {
  initialLeagues: MappedLeague[];
  totalCount: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  country?: string;
  status?: string;
  type?: string;
  era?: string;
  availableCountries?: string[];
  availableStatuses?: string[];
  availableTypes?: string[];
  availableEras?: LeagueEstablishedEra[];
  inactive?: string;
  nonLeague?: string;
  empty?: string;
  logoless?: string;
  fadeInactive?: boolean;
  initialViewMode?: LeagueViewMode;
}) {
  const router = useRouter();
  const [leagues, setLeagues] = useState<MappedLeague[]>(initialLeagues);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialLeagues.length < totalCount);
  const [viewMode, setViewMode] = useState<LeagueViewMode>(
    initialViewMode ?? "compact"
  );
  const [localFadeInactive, setLocalFadeInactive] =
    useState<boolean>(fadeInactive);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    try {
      if (initialViewMode) {
        window.localStorage.setItem("leagues.viewMode", initialViewMode);
      } else {
        const saved = window.localStorage.getItem("leagues.viewMode");
        const parsed = parseLeagueViewMode(saved);
        if (parsed) {
          setViewMode(parsed);
          if (saved !== parsed) {
            window.localStorage.setItem("leagues.viewMode", parsed);
          }
          writeViewModeCookie(LEAGUES_VIEW_COOKIE, parsed);
        }
      }

      if (!fadeInactive) {
        const savedFade = window.localStorage.getItem("leagues.fadeInactive");
        if (savedFade === "true") {
          setLocalFadeInactive(true);
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, [initialViewMode, fadeInactive]);

  const handleViewModeChange = (mode: LeagueViewMode) => {
    setViewMode(mode);
    writeViewModeCookie(LEAGUES_VIEW_COOKIE, mode);
    try {
      window.localStorage.setItem("leagues.viewMode", mode);
    } catch {
      // Ignore storage access errors
    }
  };

  useEffect(() => {
    setLeagues(initialLeagues);
    setPage(1);
    setHasMore(initialLeagues.length < totalCount);
  }, [
    initialLeagues,
    totalCount,
    searchQuery,
    sortBy,
    sortOrder,
    country,
    status,
    type,
    era,
    inactive,
    nonLeague,
    empty,
    logoless,
  ]);

  const observerTarget = useRef<HTMLDivElement>(null);

  const fetchMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const nextPage = page + 1;
      const res = await loadMoreLeagues({
        page: nextPage,
        searchQuery,
        sortBy,
        sortOrder,
        country,
        status,
        type,
        era,
        inactive,
        nonLeague,
        empty,
        logoless,
      });
      if (res.leagues.length === 0) {
        setHasMore(false);
      } else {
        setLeagues((prev) => [...prev, ...res.leagues]);
        setPage(nextPage);
        setHasMore(leagues.length + res.leagues.length < totalCount);
      }
    } catch (error) {
      console.error("Failed to load more leagues:", error);
    } finally {
      setLoading(false);
    }
  }, [
    page,
    loading,
    hasMore,
    searchQuery,
    sortBy,
    sortOrder,
    country,
    status,
    type,
    era,
    inactive,
    nonLeague,
    empty,
    logoless,
    leagues.length,
    totalCount,
  ]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          fetchMore();
        }
      },
      { threshold: 0.1, rootMargin: "200px" }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [fetchMore]);

  const buildQuery = useCallback(
    (params: Record<string, string | number | boolean | null | undefined>) => {
      const search = new URLSearchParams();

      const q = String("q" in params ? (params.q ?? "") : searchQuery);
      const sBy = String(
        "sort" in params ? (params.sort ?? "battles") : sortBy
      );
      const defaultOrderForSort =
        sBy === "name" || sBy === "established" ? "asc" : "desc";
      const sOrder = String(
        "order" in params ? (params.order ?? defaultOrderForSort) : sortOrder
      );

      if (q) search.set("q", q);
      if (sBy && sBy !== "battles") search.set("sort", sBy);
      if (sOrder && sOrder !== defaultOrderForSort) search.set("order", sOrder);

      const c = String("country" in params ? (params.country ?? "any") : country);
      const st = String("status" in params ? (params.status ?? "any") : status);
      const t = String("type" in params ? (params.type ?? "any") : type);
      const er = String("era" in params ? (params.era ?? "any") : era);
      const inact = String(
        "inactive" in params ? (params.inactive ?? "show") : inactive
      );
      const nl = String(
        "nonLeague" in params ? (params.nonLeague ?? "show") : nonLeague
      );
      const em = String("empty" in params ? (params.empty ?? "show") : empty);
      const ll = String(
        "logoless" in params ? (params.logoless ?? "show") : logoless
      );
      const fi = Boolean(
        "fadeInactive" in params ? params.fadeInactive : localFadeInactive
      );

      if (c && c !== "any") search.set("country", c);
      if (st && st !== "any") search.set("status", st);
      if (t && t !== "any") search.set("type", t);
      if (er && er !== "any") search.set("era", er);
      if (inact && inact !== "show") search.set("inactive", inact);
      if (nl && nl !== "show") search.set("nonLeague", nl);
      if (em && em !== "show") search.set("empty", em);
      if (ll && ll !== "show") search.set("logoless", ll);
      if (fi) search.set("fadeInactive", "true");

      const qs = search.toString();
      return qs ? `?${qs}` : "";
    },
    [
      searchQuery,
      sortBy,
      sortOrder,
      country,
      status,
      type,
      era,
      inactive,
      nonLeague,
      empty,
      logoless,
      localFadeInactive,
    ]
  );

  const handleFadeInactiveChange = useCallback(
    (checked: boolean) => {
      setLocalFadeInactive(checked);
      try {
        window.localStorage.setItem("leagues.fadeInactive", String(checked));
      } catch {
        // Ignore storage access errors
      }
      try {
        const nextUrl = `/leagues/all${buildQuery({ fadeInactive: checked })}`;
        window.history.replaceState(null, "", nextUrl);
      } catch {
        // Ignore history errors
      }
    },
    [buildQuery]
  );

  const normalizedSort = normalizeLeagueSortBy(sortBy);
  const hasActiveFilters = Boolean(
    searchQuery ||
      country !== "any" ||
      status !== "any" ||
      type !== "any" ||
      era !== "any" ||
      inactive !== "show" ||
      nonLeague !== "show" ||
      empty !== "show" ||
      logoless !== "show"
  );

  const cards = leagues.map((league) => {
    const isInactive = isInactiveLeague(league);
    const fadeClass =
      localFadeInactive && isInactive
        ? "opacity-40 grayscale-[0.6] hover:opacity-100 transition-opacity duration-300"
        : "";

    if (viewMode === "grid") {
      return (
        <div
          key={league.id}
          data-faded={localFadeInactive && isInactive ? "true" : undefined}
          className={fadeClass}
        >
          <LeagueCardGrid league={league} />
        </div>
      );
    }

    return (
      <div
        key={league.id}
        data-faded={localFadeInactive && isInactive ? "true" : undefined}
        className={fadeClass}
      >
        <LeagueCardCompact league={league} sortBy={normalizedSort} />
      </div>
    );
  });

  return (
    <div className="flex flex-col w-full">
      <LeagueFilterToolbar
        displayedCount={leagues.length}
        totalCount={totalCount}
        isPending={isPending}
        searchQuery={searchQuery}
        sortBy={normalizedSort}
        sortOrder={sortOrder}
        country={country}
        status={status}
        type={type}
        era={era}
        availableCountries={availableCountries}
        availableStatuses={availableStatuses}
        availableTypes={availableTypes}
        availableEras={availableEras}
        inactive={inactive}
        nonLeague={nonLeague}
        empty={empty}
        logoless={logoless}
        fadeInactive={localFadeInactive}
        onFadeInactiveChange={handleFadeInactiveChange}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        buildQuery={buildQuery}
        startTransition={startTransition}
      />

      <ArchiveResultsRegion isPending={isPending} testId="leagues-results-region">
        {!leagues.length ? (
          <ArchiveEmptyState
            entityPlural="leagues"
            onReset={
              hasActiveFilters
                ? () =>
                    startTransition(() => {
                      router.push("/leagues/all", { scroll: false });
                    })
                : undefined
            }
          />
        ) : viewMode === "grid" ? (
          <ArchivePosterTooltipProvider>
            <div
              data-testid="leagues-grid-container"
              className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 items-start"
            >
              {cards}
            </div>
          </ArchivePosterTooltipProvider>
        ) : (
          <div
            data-testid="leagues-grid-container"
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-5 items-stretch"
          >
            {cards}
          </div>
        )}

        <ArchiveScrollFooter
          observerRef={observerTarget}
          hasMore={hasMore}
          loading={loading}
          itemCount={leagues.length}
          entityPlural="leagues"
        />
      </ArchiveResultsRegion>
    </div>
  );
}
