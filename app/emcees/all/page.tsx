import { Suspense } from "react";
import { cookies } from "next/headers";
import type { Metadata } from "next";

import { ArchiveBrowserSkeleton } from "@/components/archive";
import {
  EMCEES_VIEW_COOKIE,
  parseEmceeViewMode,
  type EmceeViewModeValue,
} from "@/lib/utils/archive-view-cookie";
import { getWinLossAccuracy } from "@/app/battles/data";
import { getCachedEmcees } from "../data";
import { filterAndSortEmcees } from "../filter-emcees";
import { InfiniteEmceesGrid } from "../infinite-emcees-grid";

export const metadata: Metadata = {
  title: "All Emcees",
  description: "Browse the full roster of battle rappers.",
  openGraph: {
    title: "All Emcees · Bersus",
    description: "Browse the full roster of battle rappers.",
  },
  twitter: {
    title: "All Emcees · Bersus",
    description: "Browse the full roster of battle rappers.",
  },
};

async function EmceeBrowser({
  searchParams,
  initialViewMode,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
  initialViewMode?: EmceeViewModeValue;
}) {
  const resolvedParams = await searchParams;
  const q = (resolvedParams.q as string) || "";
  const sortBy = (resolvedParams.sortBy as string) || "name";
  const sortOrder = (resolvedParams.sortOrder as "asc" | "desc") || "asc";
  const crew = (resolvedParams.crew as string) || "any";
  const region = (resolvedParams.region as string) || "any";
  const battleRange = (resolvedParams.battleRange as string) || "any";
  const avatarless = (resolvedParams.avatarless as string) || "show";
  const zeroBattles = (resolvedParams.zeroBattles as string) || "show";
  const nonTournament = (resolvedParams.nonTournament as string) || "show";
  const nonWinners = (resolvedParams.nonWinners as string) || "show";
  const showWinLoss = resolvedParams.showWinLoss === "true";
  const soloWinLoss = resolvedParams.soloWinLoss === "true";

  const [winLossAccuracyData, allEmcees] = await Promise.all([
    getWinLossAccuracy(),
    getCachedEmcees().catch((error) => {
      console.error("Failed to fetch emcees:", error);
      return [] as any[];
    }),
  ]);

  const availableCrews = Array.from(
    new Set(
      allEmcees.flatMap((e: any) => (e.crews || []).map((c: any) => c.name))
    )
  )
    .filter(Boolean)
    .sort() as string[];

  const availableRegions = Array.from(
    new Set(allEmcees.map((e: any) => e.hometown).filter(Boolean))
  ).sort() as string[];

  const filtered = filterAndSortEmcees(allEmcees, {
    searchQuery: q,
    sortBy,
    sortOrder,
    crew,
    region,
    battleRange,
    avatarless,
    zeroBattles,
    nonTournament,
    nonWinners,
    soloWinLoss,
  });

  const PAGE_SIZE = 15;
  const initialEmcees = filtered.slice(0, PAGE_SIZE);

  return (
    <div className="flex flex-col gap-10">
      <InfiniteEmceesGrid
        initialEmcees={initialEmcees}
        totalCount={filtered.length}
        searchQuery={q}
        sortBy={sortBy}
        sortOrder={sortOrder}
        crew={crew}
        region={region}
        battleRange={battleRange}
        avatarless={avatarless}
        zeroBattles={zeroBattles}
        nonTournament={nonTournament}
        nonWinners={nonWinners}
        showWinLoss={showWinLoss}
        soloWinLoss={soloWinLoss}
        winLossAccuracyAll={{
          percentage: winLossAccuracyData.percentage,
          missingRecords: winLossAccuracyData.missingRecords,
          missingBattles: winLossAccuracyData.missingBattles,
        }}
        winLossAccuracy1v1={{
          percentage: winLossAccuracyData.percentage1v1,
          missingRecords: winLossAccuracyData.missingRecords1v1,
          missingBattles: winLossAccuracyData.missingBattles1v1,
        }}
        availableCrews={availableCrews}
        availableRegions={availableRegions}
        initialViewMode={initialViewMode}
      />
    </div>
  );
}

export default async function AllEmceesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const cookieStore = await cookies();
  const initialViewMode = parseEmceeViewMode(
    cookieStore.get(EMCEES_VIEW_COOKIE)?.value
  );

  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full">
        <Suspense
          fallback={
            <ArchiveBrowserSkeleton
              mode={
                initialViewMode === "compact"
                  ? "emcee-compact"
                  : "emcee-standard"
              }
              loadingLabel="Loading emcees..."
              testId="emcees-archive-skeleton"
              cardTestId="emcee-skeleton-card"
            />
          }
        >
          <EmceeBrowser
            searchParams={searchParams}
            initialViewMode={initialViewMode}
          />
        </Suspense>
      </main>
    </div>
  );
}
