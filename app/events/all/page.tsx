import { Suspense } from "react";
import { cookies } from "next/headers";
import type { Metadata } from "next";

import {
  EVENTS_VIEW_COOKIE,
  parseEventViewMode,
} from "@/lib/utils/archive-view-cookie";
import { ArchiveBrowserSkeletonVariants } from "@/components/archive";
import { extractEventFacets, getCachedEvents, type MappedEvent } from "../data";
import { filterAndSortEvents, normalizeEventSortBy } from "../filter-events";
import { InfiniteEventsGrid } from "../infinite-events-grid";

export const metadata: Metadata = {
  title: "All Events",
  description:
    "Explore all battle rap live events, regional cards, and landmark nights on Bersus.",
  openGraph: {
    title: "All Events · Bersus",
    description:
      "Explore all battle rap live events, regional cards, and landmark nights on Bersus.",
  },
  twitter: {
    title: "All Events · Bersus",
    description:
      "Explore all battle rap live events, regional cards, and landmark nights on Bersus.",
  },
};

interface AllEventsSearchParams {
  page?: string;
  q?: string;
  sort?: string;
  order?: string;
  year?: string;
  league?: string;
  city?: string;
  series?: string;
  upcoming?: string;
  empty?: string;
  posterless?: string;
  subEvents?: string;
  fadeUpcoming?: string;
  useEventLogo?: string;
}

async function AllEventsGrid({
  searchParams,
}: {
  searchParams: Promise<AllEventsSearchParams>;
}) {
  const [resolvedParams, cookieStore] = await Promise.all([
    searchParams,
    cookies(),
  ]);
  const initialViewMode = parseEventViewMode(
    cookieStore.get(EVENTS_VIEW_COOKIE)?.value
  );
  const {
    page: pageParam,
    q,
    sort,
    order,
    year: yearParam,
    league: leagueParam,
    city: cityParam,
    series: seriesParam,
    upcoming: upcomingParam,
    empty: emptyParam,
    posterless: posterlessParam,
    subEvents: subEventsParam,
    fadeUpcoming: fadeUpcomingParam,
    useEventLogo: useEventLogoParam,
  } = resolvedParams;

  const page = Number(pageParam) || 1;
  const searchQuery = q || "";
  const sortBy = normalizeEventSortBy(sort);
  const sortOrder: "asc" | "desc" =
    order === "asc" ? "asc" : order === "desc" ? "desc" : sortBy === "name" ? "asc" : "desc";
  const year = yearParam || "any";
  const league = leagueParam || "any";
  const city = cityParam || "any";
  const series = seriesParam || "any";
  const upcoming = upcomingParam || "show";
  const empty = emptyParam || "show";
  const posterless = posterlessParam || "show";
  const subEvents = subEventsParam || "hide";
  const fadeUpcoming = fadeUpcomingParam === "true";
  const useEventLogo = useEventLogoParam === "true";

  const PAGE_SIZE = 15;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedEvents: MappedEvent[] = [];
  try {
    mappedEvents = await getCachedEvents();
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load events.";
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-neutral-800 bg-neutral-900 text-neutral-300">
        <p>Database Error: {message}</p>
      </div>
    );
  }

  const { availableYears, availableLeagues, availableCities, availableSeries } =
    extractEventFacets(mappedEvents);

  const filtered = filterAndSortEvents(mappedEvents, {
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

  const count = filtered.length;
  const events = filtered.slice(from, to + 1);

  return (
    <div className="flex flex-col gap-10">
      <InfiniteEventsGrid
        initialEvents={events}
        totalCount={count}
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
        fadeUpcoming={fadeUpcoming}
        useEventLogo={useEventLogo}
        initialViewMode={initialViewMode}
      />
    </div>
  );
}

export default function AllEventsPage({
  searchParams,
}: {
  searchParams: Promise<AllEventsSearchParams>;
}) {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full">
        <Suspense
          fallback={
            <ArchiveBrowserSkeletonVariants
              modes={["event-compact", "event-poster", "event-poster-grid"]}
              loadingLabel="Loading events..."
              testId="events-archive-skeleton"
              cardTestId="event-skeleton-card"
            />
          }
        >
          <AllEventsGrid searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
