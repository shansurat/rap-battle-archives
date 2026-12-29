import { Suspense } from "react";
import { cookies } from "next/headers";
import type { Metadata } from "next";

import {
  TOURNAMENTS_VIEW_COOKIE,
  parseTournamentViewMode,
} from "@/lib/utils/archive-view-cookie";
import {
  extractTournamentFacets,
  getCachedTournaments,
  type MappedTournament,
} from "../data";
import {
  filterAndSortTournaments,
  normalizeTournamentSortBy,
} from "../filter-tournaments";
import { ArchiveBrowserSkeletonVariants } from "@/components/archive";
import { InfiniteTournamentsGrid } from "../infinite-tournaments-grid";

export const metadata: Metadata = {
  title: "All Tournaments",
  description:
    "Explore all battle rap tournaments, championship brackets, and title runs on Bersus.",
  openGraph: {
    title: "All Tournaments · Bersus",
    description:
      "Explore all battle rap tournaments, championship brackets, and title runs on Bersus.",
  },
  twitter: {
    title: "All Tournaments · Bersus",
    description:
      "Explore all battle rap tournaments, championship brackets, and title runs on Bersus.",
  },
};

interface AllTournamentsSearchParams {
  page?: string;
  q?: string;
  sort?: string;
  order?: string;
  year?: string;
  league?: string;
  series?: string;
  ongoing?: string;
  completed?: string;
  empty?: string;
  posterless?: string;
  fadeOngoing?: string;
  useTournamentLogo?: string;
}

async function AllTournamentsGrid({
  searchParams,
}: {
  searchParams: Promise<AllTournamentsSearchParams>;
}) {
  const [resolvedParams, cookieStore] = await Promise.all([
    searchParams,
    cookies(),
  ]);
  const initialViewMode = parseTournamentViewMode(
    cookieStore.get(TOURNAMENTS_VIEW_COOKIE)?.value
  );
  const {
    page: pageParam,
    q,
    sort,
    order,
    year: yearParam,
    league: leagueParam,
    series: seriesParam,
    ongoing: ongoingParam,
    completed: completedParam,
    empty: emptyParam,
    posterless: posterlessParam,
    fadeOngoing: fadeOngoingParam,
    useTournamentLogo: useTournamentLogoParam,
  } = resolvedParams;

  const page = Number(pageParam) || 1;
  const searchQuery = q || "";
  const sortBy = normalizeTournamentSortBy(sort);
  const sortOrder: "asc" | "desc" =
    order === "asc"
      ? "asc"
      : order === "desc"
        ? "desc"
        : sortBy === "name"
          ? "asc"
          : "desc";
  const year = yearParam || "any";
  const league = leagueParam || "any";
  const series = seriesParam || "any";
  const ongoing = ongoingParam || "show";
  const completed = completedParam || "show";
  const empty = emptyParam || "show";
  const posterless = posterlessParam || "show";
  const fadeOngoing = fadeOngoingParam === "true";
  const useTournamentLogo = useTournamentLogoParam === "true";

  const PAGE_SIZE = 15;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedTournaments: MappedTournament[] = [];
  try {
    mappedTournaments = await getCachedTournaments();
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load tournaments.";
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-neutral-800 bg-neutral-900 text-neutral-300">
        <p>Database Error: {message}</p>
      </div>
    );
  }

  const { availableYears, availableLeagues, availableSeries } =
    extractTournamentFacets(mappedTournaments);

  const filtered = filterAndSortTournaments(mappedTournaments, {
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

  const count = filtered.length;
  const tournaments = filtered.slice(from, to + 1);

  return (
    <div className="flex flex-col gap-10">
      <InfiniteTournamentsGrid
        initialTournaments={tournaments}
        totalCount={count}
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
        fadeOngoing={fadeOngoing}
        useTournamentLogo={useTournamentLogo}
        initialViewMode={initialViewMode}
      />
    </div>
  );
}

export default function AllTournamentsPage({
  searchParams,
}: {
  searchParams: Promise<AllTournamentsSearchParams>;
}) {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full">
        <Suspense
          fallback={
            <ArchiveBrowserSkeletonVariants
              modes={["tournament-compact", "tournament-grid"]}
              loadingLabel="Loading tournaments..."
              testId="tournaments-archive-skeleton"
              cardTestId="tournament-skeleton-card"
            />
          }
        >
          <AllTournamentsGrid searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
