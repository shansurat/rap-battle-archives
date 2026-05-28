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

async function AllBattlesGrid({ searchParams }: { searchParams: Promise<{ page?: string; q?: string; sort?: string; order?: string; year?: string; format?: string; type?: string; league?: string }> }) {
  const { page: pageParam, q, sort, order, year: yearParam, format: formatParam, type: typeParam, league: leagueParam } = await searchParams;
  const page = Number(pageParam) || 1;
  const searchQuery = q || "";
  const sortBy = sort === "views" ? "views" : sort === "published" ? "published" : "date";
  const sortOrder = order === "asc" ? "asc" : "desc";
  const year = yearParam || "any";
  const format = formatParam || "any";
  const type = typeParam || "any";
  const league = leagueParam || "any";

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
    const y = b.eventYear || (b.eventDate ? new Date(b.eventDate).getFullYear() : null);
    if (y && !isNaN(y) && y > 1980 && y <= new Date().getFullYear() + 5) {
      if (y < minYear) minYear = y;
      if (y > maxYear) maxYear = y;
    }
  });
  const availableYears = Array.from({ length: maxYear - minYear + 1 }, (_, i) => String(maxYear - i));

  let filtered = mappedBattles;
  if (searchQuery) {
    const q = searchQuery.toLowerCase().trim();
    filtered = mappedBattles.filter(b => {
      const nameMatch = b.title?.toLowerCase().includes(q) || b.slug?.toLowerCase().includes(q);
      const eventMatch = b.eventName?.toLowerCase().includes(q);
      const tournamentMatch = b.tournamentName?.toLowerCase().includes(q);
      const hostMatch = b.hostName?.toLowerCase().includes(q);
      const guestHostMatch = b.guestHostName?.toLowerCase().includes(q);
      const organizationMatch = b.organizationName?.toLowerCase().includes(q);
      const participantMatch = b.participants?.some((p: any) =>
        p.emceeName?.toLowerCase().includes(q) ||
        p.billedAs?.toLowerCase().includes(q) ||
        p.organizationName?.toLowerCase().includes(q)
      );
      return nameMatch || eventMatch || tournamentMatch || hostMatch || guestHostMatch || organizationMatch || participantMatch;
    });
  }

  if (year && year !== "any") {
    if (year === "upcoming") {
      const now = new Date();
      filtered = filtered.filter(b => {
        if (!b.eventDate) return false;
        return new Date(b.eventDate) > now;
      });
    } else {
      const targetYear = parseInt(year);
      if (!isNaN(targetYear)) {
        filtered = filtered.filter(b => {
          const y = b.eventYear || (b.eventDate ? new Date(b.eventDate).getFullYear() : null);
          return y === targetYear;
        });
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

  if (sortBy === "views" || sortBy === "published") {
    filtered = filtered.filter(b => !!b.youtubeId);
  }

  const dir = sortOrder === "asc" ? 1 : -1;
  if (sortBy === "views") {
    filtered.sort((a, b) => dir * ((a.viewCount || 0) - (b.viewCount || 0)));
  } else if (sortBy === "published") {
    filtered.sort((a, b) => {
      const pubA = a.youtubePublishedAt ? new Date(a.youtubePublishedAt).getTime() : 0;
      const pubB = b.youtubePublishedAt ? new Date(b.youtubePublishedAt).getTime() : 0;
      
      if (pubA === pubB) {
        const safeA = a.eventDate && typeof a.eventDate === "string" ? a.eventDate.replace(" ", "T") : a.eventDate;
        const safeB = b.eventDate && typeof b.eventDate === "string" ? b.eventDate.replace(" ", "T") : b.eventDate;
        const dateA = safeA ? new Date(safeA).getTime() : 0;
        const dateB = safeB ? new Date(safeB).getTime() : 0;
        return dir * (dateA - dateB);
      }
      
      return dir * (pubA - pubB);
    });
  } else {
    filtered.sort((a, b) => {
      if (!a.eventDate && b.eventDate) return 1;
      if (a.eventDate && !b.eventDate) return -1;
      if (!a.eventDate && !b.eventDate) return 0;
      
      const safeA = typeof a.eventDate === 'string' ? a.eventDate.replace(" ", "T") : a.eventDate;
      const safeB = typeof b.eventDate === 'string' ? b.eventDate.replace(" ", "T") : b.eventDate;
      const dateA = new Date(safeA).getTime();
      const dateB = new Date(safeB).getTime();
      
      if (dateA === dateB) {
        const pubA = a.youtubePublishedAt ? new Date(a.youtubePublishedAt).getTime() : 0;
        const pubB = b.youtubePublishedAt ? new Date(b.youtubePublishedAt).getTime() : 0;
        return dir * (pubA - pubB);
      }
      
      return dir * (dateA - dateB);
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
    <div className="flex flex-col gap-10 mt-8">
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
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        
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
