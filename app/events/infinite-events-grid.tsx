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
  EVENTS_VIEW_COOKIE,
  parseEventViewMode,
  writeViewModeCookie,
} from "@/lib/utils/archive-view-cookie";
import type { MappedEvent } from "./data";
import { EventCardCompact } from "./event-card-compact";
import { EventCardPoster } from "./event-card-poster";
import { loadMoreEvents } from "./actions";
import { EventFilterToolbar, type EventViewMode } from "./event-filter-toolbar";

export function InfiniteEventsGrid({
  initialEvents,
  totalCount,
  searchQuery = "",
  sortBy = "date",
  sortOrder = "desc",
  year = "any",
  availableYears = [],
  league = "any",
  city = "any",
  series = "any",
  availableLeagues = [],
  availableCities = [],
  availableSeries = [],
  upcoming = "show",
  empty = "show",
  posterless = "show",
  subEvents = "hide",
  fadeUpcoming = false,
  useEventLogo = false,
  initialViewMode,
}: {
  initialEvents: MappedEvent[];
  totalCount: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  year?: string;
  availableYears?: string[];
  league?: string;
  city?: string;
  series?: string;
  availableLeagues?: string[];
  availableCities?: string[];
  availableSeries?: string[];
  upcoming?: string;
  empty?: string;
  posterless?: string;
  subEvents?: string;
  fadeUpcoming?: boolean;
  useEventLogo?: boolean;
  initialViewMode?: EventViewMode;
}) {
  const router = useRouter();
  const [events, setEvents] = useState<MappedEvent[]>(initialEvents);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialEvents.length < totalCount);
  const [viewMode, setViewMode] = useState<EventViewMode>(
    initialViewMode ?? "compact"
  );
  const [localFadeUpcoming, setLocalFadeUpcoming] =
    useState<boolean>(fadeUpcoming);
  const [localUseEventLogo, setLocalUseEventLogo] =
    useState<boolean>(useEventLogo);
  const [isPending, startTransition] = useTransition();

  // Restore view mode & display switches from localStorage and sync cookie for SSR skeletons
  useEffect(() => {
    try {
      if (initialViewMode) {
        window.localStorage.setItem("events.viewMode", initialViewMode);
      } else {
        const saved = window.localStorage.getItem("events.viewMode");
        const parsed = parseEventViewMode(saved);
        if (parsed) {
          setViewMode(parsed);
          if (saved !== parsed) {
            window.localStorage.setItem("events.viewMode", parsed);
          }
          writeViewModeCookie(EVENTS_VIEW_COOKIE, parsed);
        }
      }

      if (!fadeUpcoming) {
        const savedFade = window.localStorage.getItem("events.fadeUpcoming");
        if (savedFade === "true") {
          setLocalFadeUpcoming(true);
        }
      }

      if (!useEventLogo) {
        const savedLogo = window.localStorage.getItem("events.useEventLogo");
        if (savedLogo === "true") {
          setLocalUseEventLogo(true);
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, [initialViewMode, fadeUpcoming, useEventLogo]);

  const handleViewModeChange = (mode: EventViewMode) => {
    setViewMode(mode);
    writeViewModeCookie(EVENTS_VIEW_COOKIE, mode);
    try {
      window.localStorage.setItem("events.viewMode", mode);
    } catch {
      // Ignore storage access errors
    }
  };

  useEffect(() => {
    setEvents(initialEvents);
    setPage(1);
    setHasMore(initialEvents.length < totalCount);
  }, [
    initialEvents,
    totalCount,
    searchQuery,
    sortBy,
    sortOrder,
    year,
    league,
    city,
    series,
    upcoming,
    empty,
    posterless,
    subEvents,
  ]);

  const observerTarget = useRef<HTMLDivElement>(null);

  const fetchMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const nextPage = page + 1;
      const res = await loadMoreEvents({
        page: nextPage,
        searchQuery,
        sortBy,
        sortOrder,
        year,
        league,
        city,
        series,
        upcoming,
        empty,
        posterless,
        subEvents,
      });
      if (res.events.length === 0) {
        setHasMore(false);
      } else {
        setEvents((prev) => [...prev, ...res.events]);
        setPage(nextPage);
        setHasMore(events.length + res.events.length < totalCount);
      }
    } catch (error) {
      console.error("Failed to load more events:", error);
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
    city,
    series,
    upcoming,
    empty,
    posterless,
    subEvents,
    events.length,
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
      const sBy = String("sort" in params ? (params.sort ?? "date") : sortBy);
      const sOrder = String("order" in params ? (params.order ?? "desc") : sortOrder);

      if (q) search.set("q", q);
      if (sBy && sBy !== "date") search.set("sort", sBy);
      if (sOrder && sOrder !== "desc") search.set("order", sOrder);

      const y = String("year" in params ? (params.year ?? "any") : year);
      const l = String("league" in params ? (params.league ?? "any") : league);
      const c = String("city" in params ? (params.city ?? "any") : city);
      const s = String("series" in params ? (params.series ?? "any") : series);
      const uc = String("upcoming" in params ? (params.upcoming ?? "show") : upcoming);
      const em = String("empty" in params ? (params.empty ?? "show") : empty);
      const pl = String("posterless" in params ? (params.posterless ?? "show") : posterless);
      const se = String("subEvents" in params ? (params.subEvents ?? "hide") : subEvents);
      const fu = Boolean(
        "fadeUpcoming" in params ? params.fadeUpcoming : localFadeUpcoming
      );
      const uel = Boolean(
        "useEventLogo" in params ? params.useEventLogo : localUseEventLogo
      );

      if (y && y !== "any") search.set("year", y);
      if (l && l !== "any") search.set("league", l);
      if (c && c !== "any") search.set("city", c);
      if (s && s !== "any") search.set("series", s);
      if (uc && uc !== "show") search.set("upcoming", uc);
      if (em && em !== "show") search.set("empty", em);
      if (pl && pl !== "show") search.set("posterless", pl);
      if (se && se !== "hide") search.set("subEvents", se);
      if (fu) search.set("fadeUpcoming", "true");
      if (uel) search.set("useEventLogo", "true");

      const qs = search.toString();
      return qs ? `?${qs}` : "";
    },
    [
      searchQuery,
      sortBy,
      sortOrder,
      year,
      league,
      city,
      series,
      upcoming,
      empty,
      posterless,
      subEvents,
      localFadeUpcoming,
      localUseEventLogo,
    ]
  );

  const handleFadeUpcomingChange = useCallback(
    (checked: boolean) => {
      setLocalFadeUpcoming(checked);
      try {
        window.localStorage.setItem("events.fadeUpcoming", String(checked));
      } catch {
        // Ignore storage access errors
      }
      try {
        const nextUrl = `/events/all${buildQuery({ fadeUpcoming: checked })}`;
        window.history.replaceState(null, "", nextUrl);
      } catch {
        // Ignore history errors
      }
    },
    [buildQuery]
  );

  const handleUseEventLogoChange = useCallback(
    (checked: boolean) => {
      setLocalUseEventLogo(checked);
      try {
        window.localStorage.setItem("events.useEventLogo", String(checked));
      } catch {
        // Ignore storage access errors
      }
      try {
        const nextUrl = `/events/all${buildQuery({ useEventLogo: checked })}`;
        window.history.replaceState(null, "", nextUrl);
      } catch {
        // Ignore history errors
      }
    },
    [buildQuery]
  );

  const renderEventGrid = (eventsToRender: MappedEvent[], title?: string) => {
    if (eventsToRender.length === 0) return null;

    const nowMs = Date.now();

    const cards = eventsToRender.map((event) => {
      const isUpcoming = Boolean((event.endDateMs || event.dateMs) > nowMs);
      const fadeClass =
        localFadeUpcoming && isUpcoming
          ? "opacity-30 grayscale-[0.5] hover:opacity-100 transition-opacity duration-300"
          : "";

      if (viewMode === "poster" || viewMode === "poster-grid") {
        return (
          <div key={event.id} className={fadeClass}>
            <EventCardPoster
              event={event}
              dense={viewMode === "poster-grid"}
              nowMs={nowMs}
            />
          </div>
        );
      }

      return (
        <div key={event.id} className={fadeClass}>
          <EventCardCompact
            event={event}
            useEventLogo={localUseEventLogo}
            metric={
              sortBy === "views"
                ? "views"
                : sortBy === "battles"
                  ? "battles"
                  : "date"
            }
            nowMs={nowMs}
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
        {viewMode === "poster" ? (
          <ArchivePosterTooltipProvider>
            <div
              data-testid="events-grid-container"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6 items-start"
            >
              {cards}
            </div>
          </ArchivePosterTooltipProvider>
        ) : viewMode === "poster-grid" ? (
          <ArchivePosterTooltipProvider>
            <div
              data-testid="events-grid-container"
              className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-3 items-start"
            >
              {cards}
            </div>
          </ArchivePosterTooltipProvider>
        ) : (
          <div
            data-testid="events-grid-container"
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-5 items-stretch"
          >
            {cards}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col w-full">
      <EventFilterToolbar
        displayedCount={events.length}
        totalCount={totalCount}
        isPending={isPending}
        searchQuery={searchQuery}
        sortBy={sortBy}
        sortOrder={sortOrder}
        year={year}
        availableYears={availableYears}
        league={league}
        city={city}
        series={series}
        availableLeagues={availableLeagues}
        availableCities={availableCities}
        availableSeries={availableSeries}
        upcoming={upcoming}
        empty={empty}
        posterless={posterless}
        subEvents={subEvents}
        fadeUpcoming={localFadeUpcoming}
        useEventLogo={localUseEventLogo}
        onFadeUpcomingChange={handleFadeUpcomingChange}
        onUseEventLogoChange={handleUseEventLogoChange}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        buildQuery={buildQuery}
        startTransition={startTransition}
      />

      <ArchiveResultsRegion isPending={isPending} testId="events-results-region">
        {!events.length ? (
          <ArchiveEmptyState
            entityPlural="events"
            onReset={
              searchQuery ||
              year !== "any" ||
              league !== "any" ||
              city !== "any" ||
              series !== "any" ||
              upcoming !== "show" ||
              empty !== "show" ||
              posterless !== "show" ||
              subEvents !== "hide"
                ? () =>
                    startTransition(() => {
                      router.push("/events/all", { scroll: false });
                    })
                : undefined
            }
          />
        ) : (
          (() => {
            const shouldSplit =
              sortBy === "date" && sortOrder === "desc" && year !== "upcoming";
            if (shouldSplit) {
              const nowMs = Date.now();
              const upcomingEvents = events.filter(
                (e) => (e.endDateMs || e.dateMs) > nowMs
              );
              const recentEvents = events.filter(
                (e) => !((e.endDateMs || e.dateMs) > nowMs)
              );

              if (upcomingEvents.length > 0) {
                return (
                  <>
                    {renderEventGrid(upcomingEvents, "Upcoming Events")}
                    {renderEventGrid(recentEvents, "Recent Events")}
                  </>
                );
              }
            }

            return renderEventGrid(events);
          })()
        )}

        <ArchiveScrollFooter
          observerRef={observerTarget}
          hasMore={hasMore}
          loading={loading}
          itemCount={events.length}
          entityPlural="events"
        />
      </ArchiveResultsRegion>
    </div>
  );
}
