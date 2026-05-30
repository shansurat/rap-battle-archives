import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import { getCachedEmcees } from "../data";
import { InfiniteEmceesGrid } from "../infinite-emcees-grid";
import { EmceeViewProvider } from "../emcee-view-context";
import { BrowseDropdowns } from "../browse-dropdowns";

export const metadata: Metadata = {
  title: "All Emcees | Rap Battle Archives",
  description: "Browse the full roster of battle rappers.",
};

async function EmceeBrowser({
  searchParams,
}: {
  searchParams: any;
}) {
  const q = searchParams.q || "";
  const sortBy = searchParams.sortBy || "name";
  const sortOrder = (searchParams.sortOrder as "asc" | "desc") || "asc";
  const crew = searchParams.crew || "any";
  const region = searchParams.region || "any";

  const allEmcees = await getCachedEmcees();

  // Extract unique crews and regions for dropdowns
  const availableCrews = Array.from(
    new Set(allEmcees.flatMap((e: any) => (e.crews || []).map((c: any) => c.name)))
  )
    .filter(Boolean)
    .sort() as string[];

  const availableRegions = Array.from(
    new Set(allEmcees.map((e: any) => e.hometown).filter(Boolean))
  ).sort() as string[];

  // Initial server-side filtering
  let filtered = allEmcees;
  if (q) {
    const query = q.toLowerCase().trim();
    filtered = filtered.filter((e: any) => e.searchIndex?.includes(query));
  }

  if (crew !== "any") {
    filtered = filtered.filter((e: any) => 
      e.crews?.some((c: any) => c.name === crew || c.slug === crew)
    );
  }

  if (region !== "any") {
    filtered = filtered.filter((e: any) => e.hometown === region);
  }

  const dir = sortOrder === "asc" ? 1 : -1;
  if (sortBy === "name") {
    filtered.sort((a, b) => dir * a.stageName.localeCompare(b.stageName));
  } else if (sortBy === "battles") {
    filtered.sort((a, b) => dir * ((a.battlesCount || 0) - (b.battlesCount || 0)));
  }

  const PAGE_SIZE = 12;
  const initialEmcees = filtered.slice(0, PAGE_SIZE);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
            The <span className="text-red-600">Roster</span>
            <span className="text-xs font-mono font-bold bg-zinc-900 px-2 py-1 rounded text-zinc-500 uppercase tracking-widest border border-zinc-800">
              {filtered.length} Total
            </span>
          </h1>
        </div>
        
        <BrowseDropdowns 
          availableCrews={availableCrews}
          availableRegions={availableRegions}
        />
      </div>

      <InfiniteEmceesGrid
        initialEmcees={initialEmcees}
        totalCount={filtered.length}
        searchQuery={q}
        sortBy={sortBy}
        sortOrder={sortOrder}
        crew={crew}
        region={region}
        availableCrews={availableCrews}
        availableRegions={availableRegions}
      />
    </div>
  );
}

export default async function AllEmceesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await searchParams;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-zinc-950 font-sans text-zinc-100 selection:bg-red-900 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-12">
        <EmceeViewProvider>
          <Suspense fallback={
            <div className="flex items-center justify-center h-64">
              <div className="w-8 h-8 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
            </div>
          }>
            <EmceeBrowser searchParams={resolvedParams} />
          </Suspense>
        </EmceeViewProvider>
      </main>

      <SiteFooter />
    </div>
  );
}
