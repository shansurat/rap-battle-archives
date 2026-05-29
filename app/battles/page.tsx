import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { BattleSearch } from "./battle-search";
import { RealtimeBattles } from "./realtime-battles";
import { getCachedBattles } from "./data";
import { BattleCard } from "./battle-card";
import { BattleCardCompact } from "./battle-card-compact";
import { BrowseDropdowns } from "./browse-dropdowns";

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

  // Top 4 newest published for the featured section
  const featured = [...mappedBattles]
    .sort((a, b) => {
      const pubA = a.youtubePublishedAt ? new Date(a.youtubePublishedAt).getTime() : 0;
      const pubB = b.youtubePublishedAt ? new Date(b.youtubePublishedAt).getTime() : 0;
      return pubB - pubA;
    })
    .slice(0, 4);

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
  const availableFormats = Array.from(new Set(mappedBattles.map(b => b.battleFormat).filter(Boolean))) as string[];
  const availableTypes = Array.from(new Set(mappedBattles.map(b => b.battleClass).filter(Boolean))) as string[];
  const availableLeagues = Array.from(new Set(mappedBattles.map(b => b.organizationName).filter(Boolean))) as string[];

  availableFormats.sort();
  availableTypes.sort();
  availableLeagues.sort();

  return (
    <div className="flex flex-col gap-10">
      <RealtimeBattles />

      {/* Filter / Search Bar */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mt-2">
        <BrowseDropdowns 
          availableYears={availableYears}
          availableFormats={availableFormats}
          availableTypes={availableTypes}
          availableLeagues={availableLeagues}
        />
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4 w-full lg:w-auto mt-2 lg:mt-0">
          <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 whitespace-nowrap px-1">Find a battle</span>
          <div className="w-full sm:w-80 shrink-0">
            <BattleSearch defaultValue={searchQuery} redirectPath="/battles/all" searchOnChange={false} size="large" />
          </div>
        </div>
      </div>

      {/* Featured Section */}
      <section>
        <div className="flex items-end justify-between border-b border-zinc-800 pb-2 mb-4">
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
            Newest Battles
          </h2>
          <Link href="/battles/all" className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-zinc-300 transition-colors">
            More
          </Link>
        </div>
        <div className="w-full">
          <div className="block sm:hidden">
            <div className="grid grid-cols-2 gap-3 items-start">
              {featured.map(battle => {
                const participantsWithLabels = battle.participants.map((p: any, idx: number) => ({
                  ...p,
                  label: String.fromCharCode(97 + idx),
                }));
                return <BattleCardCompact key={battle.id} battle={battle} participantsWithLabels={participantsWithLabels} />
              })}
            </div>
          </div>
          <div className="hidden sm:block">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 items-start">
              {featured.map(battle => {
                const participantsWithLabels = battle.participants.map((p: any, idx: number) => ({
                  ...p,
                  label: String.fromCharCode(97 + idx),
                }));
                return <BattleCard key={battle.id} battle={battle} participantsWithLabels={participantsWithLabels} />
              })}
            </div>
          </div>
        </div>
      </section>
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
    <BattlesGrid page={currentPage} searchQuery={searchQuery} sortBy={sortBy} sortOrder={sortOrder} />
  );
}

export default async function BattlesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; sort?: string; order?: string }>;
}) {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-zinc-950 font-sans text-zinc-100 selection:bg-red-900 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="mb-10 md:mb-14 text-center mt-2 md:mt-4">
          <h1 className="text-xl md:text-[26px] font-normal text-zinc-300 tracking-wide font-sans">
            Until the end of time — <span className="text-zinc-400">the Philippine battle rap archive.</span>
          </h1>
        </div>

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
