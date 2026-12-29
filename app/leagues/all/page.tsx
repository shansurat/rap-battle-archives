import { Suspense } from "react";
import { cookies } from "next/headers";
import type { Metadata } from "next";

import {
  LEAGUES_VIEW_COOKIE,
  parseLeagueViewMode,
} from "@/lib/utils/archive-view-cookie";
import {
  extractLeagueFacets,
  getCachedLeagues,
  type MappedLeague,
} from "../data";
import {
  filterAndSortLeagues,
  normalizeLeagueSortBy,
} from "../filter-leagues";
import { ArchiveBrowserSkeletonVariants } from "@/components/archive";
import { InfiniteLeaguesGrid } from "../infinite-leagues-grid";

export const metadata: Metadata = {
  title: "All Leagues",
  description:
    "Explore all battle rap leagues and organizations on Bersus, filterable by country, status, type, and era.",
  openGraph: {
    title: "All Leagues · Bersus",
    description:
      "Explore all battle rap leagues and organizations on Bersus, filterable by country, status, type, and era.",
  },
  twitter: {
    title: "All Leagues · Bersus",
    description:
      "Explore all battle rap leagues and organizations on Bersus, filterable by country, status, type, and era.",
  },
};

interface AllLeaguesSearchParams {
  page?: string;
  q?: string;
  sort?: string;
  order?: string;
  country?: string;
  status?: string;
  type?: string;
  era?: string;
  inactive?: string;
  nonLeague?: string;
  empty?: string;
  logoless?: string;
  fadeInactive?: string;
}

async function AllLeaguesGrid({
  searchParams,
}: {
  searchParams: Promise<AllLeaguesSearchParams>;
}) {
  const [resolvedParams, cookieStore] = await Promise.all([
    searchParams,
    cookies(),
  ]);
  const initialViewMode = parseLeagueViewMode(
    cookieStore.get(LEAGUES_VIEW_COOKIE)?.value
  );
  const {
    page: pageParam,
    q,
    sort,
    order,
    country: countryParam,
    status: statusParam,
    type: typeParam,
    era: eraParam,
    inactive: inactiveParam,
    nonLeague: nonLeagueParam,
    empty: emptyParam,
    logoless: logolessParam,
    fadeInactive: fadeInactiveParam,
  } = resolvedParams;

  const page = Number(pageParam) || 1;
  const searchQuery = q || "";
  const sortBy = normalizeLeagueSortBy(sort);
  const sortOrder: "asc" | "desc" =
    order === "asc"
      ? "asc"
      : order === "desc"
        ? "desc"
        : sortBy === "name" || sortBy === "established"
          ? "asc"
          : "desc";
  const country = countryParam || "any";
  const status = statusParam || "any";
  const type = typeParam || "any";
  const era = eraParam || "any";
  const inactive = inactiveParam || "show";
  const nonLeague = nonLeagueParam || "show";
  const empty = emptyParam || "show";
  const logoless = logolessParam || "show";
  const fadeInactive = fadeInactiveParam === "true";

  const PAGE_SIZE = 24;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedLeagues: MappedLeague[] = [];
  try {
    mappedLeagues = await getCachedLeagues();
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load leagues.";
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-neutral-800 bg-neutral-900 text-neutral-300">
        <p>Database Error: {message}</p>
      </div>
    );
  }

  const {
    availableCountries,
    availableStatuses,
    availableTypes,
    availableEras,
  } = extractLeagueFacets(mappedLeagues);

  const filtered = filterAndSortLeagues(mappedLeagues, {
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

  const count = filtered.length;
  const leagues = filtered.slice(from, to + 1);

  return (
    <div className="flex flex-col gap-10">
      <InfiniteLeaguesGrid
        initialLeagues={leagues}
        totalCount={count}
        searchQuery={searchQuery}
        sortBy={sortBy}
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
        fadeInactive={fadeInactive}
        initialViewMode={initialViewMode}
      />
    </div>
  );
}

export default function AllLeaguesPage({
  searchParams,
}: {
  searchParams: Promise<AllLeaguesSearchParams>;
}) {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full">
        <Suspense
          fallback={
            <ArchiveBrowserSkeletonVariants
              modes={["league-compact", "league-grid"]}
              loadingLabel="Loading leagues..."
              testId="leagues-archive-skeleton"
              cardTestId="league-skeleton-card"
            />
          }
        >
          <AllLeaguesGrid searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
