import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { BattleSearch } from "./battle-search";
import { BattleViewProvider } from "./battle-view-context";
import { RealtimeBattles } from "./realtime-battles";
import { InfiniteBattlesGrid } from "./infinite-battles-grid";
import { getCachedBattles } from "./data";

export const metadata: Metadata = {
  title: "Battles | Rap Battle Archives",
  description: "Explore the archive of battle rap matchups and recordings.",
};

async function BattlesGrid({ page = 1, searchQuery = "", sortBy = "date", sortOrder = "desc" }: { page?: number, searchQuery?: string, sortBy?: string, sortOrder?: "asc" | "desc" }) {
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

  // Filter based on search query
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

  const dir = sortOrder === "asc" ? 1 : -1;
  if (sortBy === "views") {
    filtered.sort((a, b) => dir * ((a.viewCount || 0) - (b.viewCount || 0)));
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

  // Build query string helper
  const buildQuery = (params: Record<string, string | number>) => {
    const parts = Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`);
    return parts.length ? `?${parts.join("&")}` : "";
  };
  const sortParams = {
    ...(sortBy !== "date" ? { sort: sortBy } : {}),
    ...(sortOrder !== "desc" ? { order: sortOrder } : {}),
  };

  const count = filtered.length;
  const battles = filtered.slice(from, to + 1);

  const tournamentCount = filtered.filter(b => b.battleClass === "tournament").length;
  const promoCount = filtered.filter(b => b.battleClass === "promo").length;

  return (
    <div className="flex flex-col gap-8">
      <BattleViewProvider>
        <InfiniteBattlesGrid 
          initialBattles={battles} 
          totalCount={count} 
          tournamentCount={tournamentCount}
          promoCount={promoCount}
          searchQuery={searchQuery} 
          sortBy={sortBy} 
          sortOrder={sortOrder} 
        />
      </BattleViewProvider>
    </div>
  );
}

async function BattlesSection({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; sort?: string; order?: string }>;
}) {
  const { page, q, sort, order } = await searchParams;
  const currentPage = Number(page) || 1;
  const searchQuery = q || "";
  const sortBy = sort === "views" ? "views" : "date";
  const sortOrder = order === "asc" ? "asc" : "desc";

  return (
    <div className="flex flex-col gap-12">
      <RealtimeBattles />
      <BattleSearch defaultValue={searchQuery} />
      <BattlesGrid page={currentPage} searchQuery={searchQuery} sortBy={sortBy} sortOrder={sortOrder} />
    </div>
  );
}

export default async function BattlesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; sort?: string; order?: string }>;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-zinc-950 font-sans text-zinc-100 selection:bg-red-900 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-16 md:py-24">
        <header className="mb-16 md:mb-24 flex flex-col items-center text-center">
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-black uppercase tracking-tighter text-white mb-6">
            The <span className="text-red-600 block sm:inline">Battles</span>
          </h1>
          <p className="max-w-2xl text-lg md:text-xl text-zinc-400">
            The archive of matchups, classics, and landmark moments.
          </p>
        </header>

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
          <BattlesSection searchParams={searchParams} />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
