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
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await searchParams;
  const q = (resolvedParams.q as string) || "";
  const sortBy = (resolvedParams.sortBy as string) || "name";
  const sortOrder = (resolvedParams.sortOrder as "asc" | "desc") || "asc";
  const crew = (resolvedParams.crew as string) || "any";
  const region = (resolvedParams.region as string) || "any";
  const battleRange = (resolvedParams.battleRange as string) || "any";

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

  if (battleRange && battleRange !== "any") {
    const [minStr, maxStr] = String(battleRange).split("-");
    const min = Number.parseInt(minStr, 10);
    const max = Number.parseInt(maxStr, 10);

    if (!Number.isNaN(min) && !Number.isNaN(max)) {
      filtered = filtered.filter((e: any) => {
        const count = e.battlesCount || 0;
        const lowerBound = min === 0 ? count >= min : count > min;
        return lowerBound && count <= max;
      });
    }
  }

  const dir = sortOrder === "asc" ? 1 : -1;
  if (sortBy === "name") {
    filtered.sort((a, b) => dir * a.stageName.localeCompare(b.stageName));
  } else if (sortBy === "battles") {
    filtered.sort((a, b) => dir * ((a.battlesCount || 0) - (b.battlesCount || 0)));
  } else if (sortBy === "views") {
    filtered.sort((a, b) => dir * ((a.totalViews || 0) - (b.totalViews || 0)));
  } else if (sortBy === "published") {
    filtered.sort((a, b) => {
      const aTs = a.latestBattlePublishedMs ?? null;
      const bTs = b.latestBattlePublishedMs ?? null;

      if (aTs === null && bTs === null) return 0;
      if (aTs === null) return 1;
      if (bTs === null) return -1;

      return dir * (aTs - bTs);
    });
  }

  const PAGE_SIZE = 12;
  const initialEmcees = filtered.slice(0, PAGE_SIZE);

  return (
    <div className="flex flex-col gap-8">
      <InfiniteEmceesGrid
        initialEmcees={initialEmcees}
        totalCount={filtered.length}
        searchQuery={q}
        sortBy={sortBy}
        sortOrder={sortOrder}
        crew={crew}
        region={region}
        battleRange={battleRange}
        availableCrews={availableCrews}
        availableRegions={availableRegions}
      />
    </div>
  );
}

export default function AllEmceesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-zinc-950 font-sans text-zinc-100 selection:bg-red-900 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto p-6">
        <EmceeViewProvider>
          <Suspense fallback={
            <div className="flex items-center justify-center h-64">
              <div className="w-8 h-8 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
            </div>
          }>
            <EmceeBrowser searchParams={searchParams} />
          </Suspense>
        </EmceeViewProvider>
      </main>

      <SiteFooter />
    </div>
  );
}
