import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import { BattleViewProvider } from "../battle-view-context";
import { InfiniteBattlesGrid } from "../infinite-battles-grid";
import { getCachedBattles } from "../data";
import { BattleSearch } from "../battle-search";

export const metadata: Metadata = {
  title: "All Battles | Rap Battle Archives",
  description: "Explore the archive of all battle rap matchups.",
};

async function AllBattlesGrid({ searchParams }: { searchParams: Promise<{ page?: string; q?: string; sort?: string; order?: string; year?: string; format?: string; type?: string; league?: string; promo?: string; judged?: string; tournament?: string; unreleased?: string; upcoming?: string; fadeUnreleased?: string }> }) {
  const { page: pageParam, q, sort, order, year: yearParam, format: formatParam, type: typeParam, league: leagueParam, promo: promoParam, judged: judgedParam, tournament: tournamentParam, unreleased: unreleasedParam, upcoming: upcomingParam, fadeUnreleased: fadeUnreleasedParam } = await searchParams;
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

  const PAGE_SIZE = 12;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedBattles: any[] = [];
  try {
    mappedBattles = await getCachedBattles();
  } catch (error: any) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-red-900 bg-red-950/20 text-red-500">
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

  let filtered = mappedBattles;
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
    filtered = filtered.filter(b => b.organizationName === league);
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
  const availableLeagues = Array.from(new Set(mappedBattles.map(b => b.organizationName).filter(Boolean))) as string[];
  // Sort them
  availableFormats.sort();
  availableTypes.sort();
  availableLeagues.sort();

  return (
    <div className="flex flex-col gap-10">
      <BattleViewProvider>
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
        />
      </BattleViewProvider>
    </div>
  );
}

export default function AllBattlesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; sort?: string; order?: string; year?: string; format?: string; type?: string; league?: string }>;
}) {

  return (
    <div className="min-h-[100dvh] flex flex-col bg-zinc-950 font-sans text-zinc-100 selection:bg-red-900 selection:text-white">
      <SiteHeader />
      <main className="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-8">

        <Suspense
          fallback={
            <div className="flex flex-col items-center justify-center py-32 opacity-50">
              <div className="h-1 w-64 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full w-1/2 animate-[loading-bar_1.5s_infinite_linear] bg-red-600 origin-left" />
              </div>
              <style>{`
                @keyframes loading-bar {
                  0% { transform: translateX(-100%); }
                  100% { transform: translateX(200%); }
                }
              `}</style>
              <p className="mt-6 text-xs font-bold uppercase tracking-widest text-zinc-600">Connecting to Database...</p>
            </div>
          }
        >
          <AllBattlesGrid searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
