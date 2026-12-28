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
  TOURNAMENTS_VIEW_COOKIE,
  parseTournamentViewMode,
  writeViewModeCookie,
} from "@/lib/utils/archive-view-cookie";
import type { MappedTournament } from "./data";
import { isOngoingTournament } from "./filter-tournaments";
import { TournamentCardCompact } from "./tournament-card-compact";
import { TournamentCardPoster } from "./tournament-card-poster";
import { loadMoreTournaments } from "./actions";
import {
  TournamentFilterToolbar,
  type TournamentViewMode,
} from "./tournament-filter-toolbar";

export function InfiniteTournamentsGrid({
  initialTournaments,
  totalCount,
  searchQuery = "",
  sortBy = "year",
  sortOrder = "desc",
  year = "any",
  availableYears = [],
  league = "any",
  series = "any",
  availableLeagues = [],
  availableSeries = [],
  ongoing = "show",
  completed = "show",
  empty = "show",
  posterless = "show",
  fadeOngoing = false,
  useTournamentLogo = false,
  initialViewMode,
}: {
  initialTournaments: MappedTournament[];
  totalCount: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  year?: string;
  availableYears?: string[];
  league?: string;
  series?: string;
  availableLeagues?: string[];
  availableSeries?: string[];
  ongoing?: string;
  completed?: string;
  empty?: string;
  posterless?: string;
  fadeOngoing?: boolean;
  useTournamentLogo?: boolean;
  initialViewMode?: TournamentViewMode;
}) {
  const router = useRouter();
  const [tournaments, setTournaments] =
    useState<MappedTournament[]>(initialTournaments);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialTournaments.length < totalCount);
  const [viewMode, setViewMode] = useState<TournamentViewMode>(
    initialViewMode ?? "compact"
  );
  const [localFadeOngoing, setLocalFadeOngoing] =
    useState<boolean>(fadeOngoing);
  const [localUseTournamentLogo, setLocalUseTournamentLogo] =
    useState<boolean>(useTournamentLogo);
  const [isPending, startTransition] = useTransition();

  // Restore view mode & display switches from localStorage and sync cookie for SSR skeletons
  useEffect(() => {
    try {
      if (initialViewMode) {
        window.localStorage.setItem("tournaments.viewMode", initialViewMode);
      } else {
        const saved = window.localStorage.getItem("tournaments.viewMode");
        const parsed = parseTournamentViewMode(saved);
        if (parsed) {
          setViewMode(parsed);
          if (saved !== parsed) {
            window.localStorage.setItem("tournaments.viewMode", parsed);
          }
          writeViewModeCookie(TOURNAMENTS_VIEW_COOKIE, parsed);
        }
      }

      if (!fadeOngoing) {
        const savedFade = window.localStorage.getItem("tournaments.fadeOngoing");
        if (savedFade === "true") {
          setLocalFadeOngoing(true);
        }
      }

      if (!useTournamentLogo) {
        const savedLogo = window.localStorage.getItem(
          "tournaments.useTournamentLogo"
        );
        if (savedLogo === "true") {
          setLocalUseTournamentLogo(true);
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, [initialViewMode, fadeOngoing, useTournamentLogo]);

  const handleViewModeChange = (mode: TournamentViewMode) => {
    setViewMode(mode);
    writeViewModeCookie(TOURNAMENTS_VIEW_COOKIE, mode);
    try {
      window.localStorage.setItem("tournaments.viewMode", mode);
    } catch {
      // Ignore storage access errors
    }
  };

  useEffect(() => {
    setTournaments(initialTournaments);
    setPage(1);
    setHasMore(initialTournaments.length < totalCount);
  }, [
    initialTournaments,
    totalCount,
    searchQuery,
    sortBy,
    sortOrder,
    year,
    league,
    series,
    ongoing,
    completed,
    empty,
    posterless,
  ]);

  const observerTarget = useRef<HTMLDivElement>(null);

  const fetchMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const nextPage = page + 1;
      const res = await loadMoreTournaments({
        page: nextPage,
        searchQuery,
        sortBy,
        sortOrder,
        year,
        league,
        series,
        ongoing,
        completed,
        empty,
        posterless,
      });
      if (res.tournaments.length === 0) {
        setHasMore(false);
      } else {
        setTournaments((prev) => [...prev, ...res.tournaments]);
        setPage(nextPage);
        setHasMore(tournaments.length + res.tournaments.length < totalCount);
      }
    } catch (error) {
      console.error("Failed to load more tournaments:", error);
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
    year,
    league,
    series,
    ongoing,
    completed,
    empty,
    posterless,
    tournaments.length,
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
      const sBy = String("sort" in params ? (params.sort ?? "year") : sortBy);
      const sOrder = String(
        "order" in params ? (params.order ?? "desc") : sortOrder
      );

      if (q) search.set("q", q);
      if (sBy && sBy !== "year") search.set("sort", sBy);
      if (sOrder && sOrder !== "desc") search.set("order", sOrder);

      const y = String("year" in params ? (params.year ?? "any") : year);
      const l = String("league" in params ? (params.league ?? "any") : league);
      const s = String("series" in params ? (params.series ?? "any") : series);
      const og = String(
        "ongoing" in params ? (params.ongoing ?? "show") : ongoing
      );
      const cp = String(
        "completed" in params ? (params.completed ?? "show") : completed
      );
      const em = String("empty" in params ? (params.empty ?? "show") : empty);
      const pl = String(
        "posterless" in params ? (params.posterless ?? "show") : posterless
      );
      const fo = Boolean(
        "fadeOngoing" in params ? params.fadeOngoing : localFadeOngoing
      );
      const utl = Boolean(
        "useTournamentLogo" in params
          ? params.useTournamentLogo
          : localUseTournamentLogo
      );

      if (y && y !== "any") search.set("year", y);
      if (l && l !== "any") search.set("league", l);
      if (s && s !== "any") search.set("series", s);
      if (og && og !== "show") search.set("ongoing", og);
      if (cp && cp !== "show") search.set("completed", cp);
      if (em && em !== "show") search.set("empty", em);
      if (pl && pl !== "show") search.set("posterless", pl);
      if (fo) search.set("fadeOngoing", "true");
      if (utl) search.set("useTournamentLogo", "true");

      const qs = search.toString();
      return qs ? `?${qs}` : "";
    },
    [
      searchQuery,
      sortBy,
      sortOrder,
      year,
      league,
      series,
      ongoing,
      completed,
      empty,
      posterless,
      localFadeOngoing,
      localUseTournamentLogo,
    ]
  );

  const handleFadeOngoingChange = useCallback(
    (checked: boolean) => {
      setLocalFadeOngoing(checked);
      try {
        window.localStorage.setItem("tournaments.fadeOngoing", String(checked));
      } catch {
        // Ignore storage access errors
      }
      try {
        const nextUrl = `/tournaments/all${buildQuery({ fadeOngoing: checked })}`;
        window.history.replaceState(null, "", nextUrl);
      } catch {
        // Ignore history errors
      }
    },
    [buildQuery]
  );

  const handleUseTournamentLogoChange = useCallback(
    (checked: boolean) => {
      setLocalUseTournamentLogo(checked);
      try {
        window.localStorage.setItem(
          "tournaments.useTournamentLogo",
          String(checked)
        );
      } catch {
        // Ignore storage access errors
      }
      try {
        const nextUrl = `/tournaments/all${buildQuery({ useTournamentLogo: checked })}`;
        window.history.replaceState(null, "", nextUrl);
      } catch {
        // Ignore history errors
      }
    },
    [buildQuery]
  );

  const currentYear = new Date().getFullYear();

  const renderTournamentGrid = (
    itemsToRender: MappedTournament[],
    title?: string
  ) => {
    if (itemsToRender.length === 0) return null;

    const cards = itemsToRender.map((tournament) => {
      const isOngoing = isOngoingTournament(tournament, currentYear);
      const fadeClass =
        localFadeOngoing && isOngoing
          ? "opacity-30 grayscale-[0.5] hover:opacity-100 transition-opacity duration-300"
          : "";

      if (viewMode === "grid") {
        return (
          <div key={tournament.id} className={fadeClass}>
            <TournamentCardPoster
              tournament={tournament}
              currentYear={currentYear}
            />
          </div>
        );
      }

      return (
        <div key={tournament.id} className={fadeClass}>
          <TournamentCardCompact
            tournament={tournament}
            useTournamentLogo={localUseTournamentLogo}
            metric={
              sortBy === "views"
                ? "views"
                : sortBy === "battles"
                  ? "battles"
                  : "year"
            }
            currentYear={currentYear}
          />
        </div>
      );
    });

    return (
      <div className="mb-12 last:mb-0">
        {title && (
          <h3 className="text-xl text-foreground font-sans tracking-[0.2em] mb-6">
            {title}
          </h3>
        )}
        {viewMode === "grid" ? (
          <ArchivePosterTooltipProvider>
            <div
              data-testid="tournaments-grid-container"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5 items-start"
            >
              {cards}
            </div>
          </ArchivePosterTooltipProvider>
        ) : (
          <div
            data-testid="tournaments-grid-container"
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5 items-stretch"
          >
            {cards}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col w-full">
      <TournamentFilterToolbar
        displayedCount={tournaments.length}
        totalCount={totalCount}
        isPending={isPending}
        searchQuery={searchQuery}
        sortBy={sortBy}
        sortOrder={sortOrder}
        year={year}
        availableYears={availableYears}
        league={league}
        series={series}
        availableLeagues={availableLeagues}
        availableSeries={availableSeries}
        ongoing={ongoing}
        completed={completed}
        empty={empty}
        posterless={posterless}
        fadeOngoing={localFadeOngoing}
        useTournamentLogo={localUseTournamentLogo}
        onFadeOngoingChange={handleFadeOngoingChange}
        onUseTournamentLogoChange={handleUseTournamentLogoChange}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        buildQuery={buildQuery}
        startTransition={startTransition}
      />

      <ArchiveResultsRegion
        isPending={isPending}
        testId="tournaments-results-region"
      >
        {!tournaments.length ? (
          <ArchiveEmptyState
            entityPlural="tournaments"
            onReset={
              searchQuery ||
              year !== "any" ||
              league !== "any" ||
              series !== "any" ||
              ongoing !== "show" ||
              completed !== "show" ||
              empty !== "show" ||
              posterless !== "show"
                ? () =>
                    startTransition(() => {
                      router.push("/tournaments/all", { scroll: false });
                    })
                : undefined
            }
          />
        ) : (
          (() => {
            const shouldSplit =
              sortBy === "year" && sortOrder === "desc" && year !== "ongoing";
            if (shouldSplit) {
              const ongoingList = tournaments.filter((t) =>
                isOngoingTournament(t, currentYear)
              );
              const pastList = tournaments.filter(
                (t) => !isOngoingTournament(t, currentYear)
              );

              if (ongoingList.length > 0) {
                return (
                  <>
                    {renderTournamentGrid(ongoingList, "Ongoing Tournaments")}
                    {renderTournamentGrid(pastList, "Past Tournaments")}
                  </>
                );
              }
            }

            return renderTournamentGrid(tournaments);
          })()
        )}

        <ArchiveScrollFooter
          observerRef={observerTarget}
          hasMore={hasMore}
          loading={loading}
          itemCount={tournaments.length}
          entityPlural="tournaments"
        />
      </ArchiveResultsRegion>
    </div>
  );
}
