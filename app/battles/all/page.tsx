import { Suspense } from "react";
import { cookies } from "next/headers";
import type { Metadata } from "next";

import {
  BATTLES_VIEW_COOKIE,
  parseBattleViewMode,
} from "@/lib/utils/archive-view-cookie";
import { ArchiveBrowserSkeletonVariants } from "@/components/archive";
import { InfiniteBattlesGrid } from "../infinite-battles-grid";
import { getCachedBattles } from "../data";

export const metadata: Metadata = {
  title: "All Battles",
  description: "Explore all battle rap matchups and recordings on Bersus.",
  openGraph: {
    title: "All Battles · Bersus",
    description: "Explore all battle rap matchups and recordings on Bersus.",
  },
  twitter: {
    title: "All Battles · Bersus",
    description: "Explore all battle rap matchups and recordings on Bersus.",
  }
};

async function AllBattlesGrid({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; sort?: string; order?: string; year?: string; format?: string; type?: string; league?: string; promo?: string; judged?: string; tournament?: string; unreleased?: string; upcoming?: string; fadeUnreleased?: string; useCoverImage?: string }>;
}) {
  const [resolvedParams, cookieStore] = await Promise.all([
    searchParams,
    cookies(),
  ]);
  const initialViewMode = parseBattleViewMode(
    cookieStore.get(BATTLES_VIEW_COOKIE)?.value
  );
  const { page: pageParam, q, sort, order, year: yearParam, format: formatParam, type: typeParam, league: leagueParam, promo: promoParam, judged: judgedParam, tournament: tournamentParam, unreleased: unreleasedParam, upcoming: upcomingParam, fadeUnreleased: fadeUnreleasedParam, useCoverImage: useCoverImageParam } = resolvedParams;
  const page = Number(pageParam) || 1;
  const searchQuery = q || "";
  const sortBy = sort === "views" ? "views" : sort === "published" ? "published" : "date";
  const sortOrder = order === "asc" ? "asc" : "desc";
  const year = yearParam || "any";
  const format = formatParam || "any";
  const type = typeParam || "any";
  const league = leagueParam || "any";
  const promo = promoParam || "show";
  const judged = judgedParam || "show";
  const tournament = tournamentParam || "show";
  const unreleased = unreleasedParam || "show";
  const upcoming = upcomingParam || "show";
  const fadeUnreleased = fadeUnreleasedParam === "true";
  const useCoverImage = useCoverImageParam === "true";

  const PAGE_SIZE = 15;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedBattles: any[] = [];
  try {
    mappedBattles = await getCachedBattles();
  } catch (error: any) {
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-neutral-800 bg-neutral-900 text-neutral-300">
        <p>Database Error: {error.message || "Failed to load battles."}</p>
      </div>
    );
  }

  let minYear = new Date().getFullYear();
  let maxYear = minYear;
  mappedBattles.forEach(b => {
    const y = b.yearInt;
    if (y && !isNaN(y) && y > 1980 && y <= new Date().getFullYear() + 5) {
      if (y < minYear) minYear = y;
      if (y > maxYear) maxYear = y;
    }
  });
  const availableYears = Array.from({ length: maxYear - minYear + 1 }, (_, i) => String(maxYear - i));

  let filtered = [...mappedBattles];
  if (searchQuery) {
    const q = searchQuery.toLowerCase().trim();
    filtered = mappedBattles.filter(b => b.searchIndex?.includes(q));
  }

  if (year && year !== "any") {
    if (year === "upcoming") {
      const nowMs = Date.now();
      filtered = filtered.filter(b => b.dateMs && b.dateMs > nowMs);
    } else {
      const targetYear = parseInt(year);
      if (!isNaN(targetYear)) {
        filtered = filtered.filter(b => b.yearInt === targetYear);
      }
    }
  }

  if (format && format !== "any") {
    filtered = filtered.filter(b => b.battleFormat === format);
  }

  if (type && type !== "any") {
    filtered = filtered.filter(b => b.battleClass === type);
  }

  if (league && league !== "any") {
    filtered = filtered.filter((b: any) =>
      Array.isArray(b.organizationNames) && b.organizationNames.length > 0
        ? b.organizationNames.includes(league)
        : b.organizationName === league
    );
  }

  if (promo === "hide") {
    filtered = filtered.filter(b => !b.isPromo);
  }

  if (judged === "hide") {
    filtered = filtered.filter(b => !b.judgeCount || b.judgeCount === 0);
  }

  if (tournament === "hide") {
    filtered = filtered.filter(b => !b.tournamentName && !b.tournamentStage);
  }

  if (unreleased === "hide") {
    filtered = filtered.filter(b => !!b.youtubeId);
  }

  if (upcoming === "hide") {
    const nowMs = Date.now();
    filtered = filtered.filter(b => !(b.dateMs && b.dateMs > nowMs));
  }

  if (sortBy === "views" || sortBy === "published") {
    filtered = filtered.filter(b => !!b.youtubeId);
  }

  const dir = sortOrder === "asc" ? 1 : -1;
  if (sortBy === "views") {
    filtered.sort((a, b) => dir * ((a.viewCount || 0) - (b.viewCount || 0)));
  } else if (sortBy === "published") {
    filtered.sort((a, b) => {
      if (a.publishedMs === b.publishedMs) {
        return dir * (a.dateMs - b.dateMs);
      }
      return dir * (a.publishedMs - b.publishedMs);
    });
  } else {
    filtered.sort((a, b) => {
      if (!a.dateMs && b.dateMs) return 1;
      if (a.dateMs && !b.dateMs) return -1;
      if (!a.dateMs && !b.dateMs) return 0;

      if (a.dateMs === b.dateMs) {
        return dir * (a.publishedMs - b.publishedMs);
      }
      return dir * (a.dateMs - b.dateMs);
    });
  }

  const count = filtered.length;
  const battles = filtered.slice(from, to + 1);

  const availableFormats = Array.from(new Set(mappedBattles.map(b => b.battleFormat).filter(Boolean))) as string[];
  const availableTypes = Array.from(new Set(mappedBattles.map(b => b.battleClass).filter(Boolean))) as string[];
  const availableLeagues = Array.from(
    new Set(
      mappedBattles.flatMap((b: any) =>
        Array.isArray(b.organizationNames) && b.organizationNames.length > 0
          ? b.organizationNames
          : b.organizationName
            ? [b.organizationName]
            : []
      )
    )
  ) as string[];
  // Sort them
  availableFormats.sort();
  availableTypes.sort();
  availableLeagues.sort();

  return (
    <div className="flex flex-col gap-10">
      <InfiniteBattlesGrid
        initialBattles={battles}
        totalCount={count}
        searchQuery={searchQuery}
        sortBy={sortBy}
        sortOrder={sortOrder}
        year={year}
        availableYears={availableYears}
        format={format}
        type={type}
        league={league}
        availableFormats={availableFormats}
        availableTypes={availableTypes}
        availableLeagues={availableLeagues}
        promo={promo}
        judged={judged}
        tournament={tournament}
        unreleased={unreleased}
        upcoming={upcoming}
        fadeUnreleased={fadeUnreleased}
        useCoverImage={useCoverImage}
        initialViewMode={initialViewMode}
      />
    </div>
  );
}

export default function AllBattlesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; sort?: string; order?: string; year?: string; format?: string; type?: string; league?: string; promo?: string; judged?: string; tournament?: string; unreleased?: string; upcoming?: string; fadeUnreleased?: string; useCoverImage?: string }>;
}) {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full">
        <Suspense
          fallback={
            <ArchiveBrowserSkeletonVariants
              modes={[
                "battle-compact",
                "battle-grid",
                "battle-poster",
                "battle-poster-grid",
              ]}
              loadingLabel="Loading battles..."
              testId="battles-archive-skeleton"
              cardTestId="battle-skeleton-card"
            />
          }
        >
          <AllBattlesGrid searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
