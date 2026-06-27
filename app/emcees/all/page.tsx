import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import { getCachedEmcees } from "../data";
import { getWinLossAccuracy } from "@/app/battles/data";
import { InfiniteEmceesGrid } from "../infinite-emcees-grid";
import { EmceeViewProvider } from "../emcee-view-context";
import { BrowseDropdowns } from "../browse-dropdowns";

export const metadata: Metadata = {
  title: "All Emcees",
  description: "Browse the full roster of battle rappers.",
  openGraph: {
    title: "All Emcees ▪ RBA",
    description: "Browse the full roster of battle rappers.",
  },
  twitter: {
    title: "All Emcees ▪ RBA",
    description: "Browse the full roster of battle rappers.",
  }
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
  const avatarless = (resolvedParams.avatarless as string) || "show";
  const zeroBattles = (resolvedParams.zeroBattles as string) || "show";
  const nonTournament = (resolvedParams.nonTournament as string) || "show";
  const nonWinners = (resolvedParams.nonWinners as string) || "show";
  const showWinLoss = resolvedParams.showWinLoss === "true";
  const soloWinLoss = resolvedParams.soloWinLoss === "true";
  const winLossAccuracyData = await getWinLossAccuracy();
  const winLossAccuracy = winLossAccuracyData.percentage;

  let allEmcees: any[] = [];
  try {
    allEmcees = await getCachedEmcees();
  } catch (error) {
    console.error("Failed to fetch emcees:", error);
  }

  if (soloWinLoss) {
    allEmcees = allEmcees.map(e => ({
      ...e,
      wins: e.wins1v1 || 0,
      losses: e.losses1v1 || 0,
      draws: e.draws1v1 || 0
    }));
  }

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

  if (avatarless === "hide") {
    filtered = filtered.filter((e: any) => e.avatarUrl);
  }

  if (zeroBattles === "hide") {
    filtered = filtered.filter((e: any) => (e.battlesCount || 0) > 0);
  }

  if (nonTournament === "hide") {
    filtered = filtered.filter((e: any) => (e.tournamentsCount || 0) > 0);
  }

  if (nonWinners === "hide") {
    filtered = filtered.filter((e: any) => (e.tournamentsWon || 0) > 0);
  }

  if (["win-loss", "wins", "losses", "win-rate"].includes(sortBy)) {
    filtered = filtered.filter((e: any) => (e.wins || 0) > 0 || (e.losses || 0) > 0);
  }

  const dir = sortOrder === "asc" ? 1 : -1;
  if (sortBy === "name") {
    filtered.sort((a: any, b: any) => dir * a.stageName.localeCompare(b.stageName));
  } else if (sortBy === "battles") {
    filtered.sort((a: any, b: any) => dir * ((a.battlesCount || 0) - (b.battlesCount || 0)));
  } else if (sortBy === "tournaments") {
    filtered.sort((a: any, b: any) => dir * ((a.tournamentsCount || 0) - (b.tournamentsCount || 0)));
  } else if (sortBy === "tournaments-won") {
    filtered.sort((a: any, b: any) => dir * ((a.tournamentsWon || 0) - (b.tournamentsWon || 0)));
  } else if (sortBy === "views") {
    filtered.sort((a: any, b: any) => dir * ((a.totalViews || 0) - (b.totalViews || 0)));
  } else if (sortBy === "published") {
    filtered.sort((a: any, b: any) => {
      const aTs = a.latestBattlePublishedMs ?? null;
      const bTs = b.latestBattlePublishedMs ?? null;

      if (aTs === null && bTs === null) return 0;
      if (aTs === null) return 1;
      if (bTs === null) return -1;

      return dir * (aTs - bTs);
    });
  } else if (sortBy === "win-loss") {
    filtered.sort((a: any, b: any) => {
      const aDiff = (a.wins || 0) - (a.losses || 0);
      const bDiff = (b.wins || 0) - (b.losses || 0);
      if (aDiff !== bDiff) return dir * (aDiff - bDiff);
      return dir * ((a.wins || 0) - (b.wins || 0));
    });
  } else if (sortBy === "win-rate") {
    filtered.sort((a: any, b: any) => {
      const aWins = a.wins || 0;
      const aLosses = a.losses || 0;
      const aTotal = aWins + aLosses;
      const aRate = aTotal > 0 ? aWins / aTotal : 0;

      const bWins = b.wins || 0;
      const bLosses = b.losses || 0;
      const bTotal = bWins + bLosses;
      const bRate = bTotal > 0 ? bWins / bTotal : 0;

      if (aRate !== bRate) return dir * (aRate - bRate);
      return dir * (aWins - bWins);
    });
  } else if (sortBy === "wins") {
    filtered.sort((a: any, b: any) => {
      const aWins = a.wins || 0;
      const bWins = b.wins || 0;
      if (aWins !== bWins) return dir * (aWins - bWins);
      return -dir * ((a.losses || 0) - (b.losses || 0));
    });
  } else if (sortBy === "losses") {
    filtered.sort((a: any, b: any) => {
      const aLosses = a.losses || 0;
      const bLosses = b.losses || 0;
      if (aLosses !== bLosses) return dir * (aLosses - bLosses);
      return -dir * ((a.wins || 0) - (b.wins || 0));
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
        avatarless={avatarless}
        zeroBattles={zeroBattles}
        nonTournament={nonTournament}
        showWinLoss={showWinLoss}
        soloWinLoss={soloWinLoss}
        winLossAccuracy={soloWinLoss ? winLossAccuracyData.percentage1v1 : winLossAccuracyData.percentage}
        missingRecords={soloWinLoss ? winLossAccuracyData.missingRecords1v1 : winLossAccuracyData.missingRecords}
        missingBattles={soloWinLoss ? winLossAccuracyData.missingBattles1v1 : winLossAccuracyData.missingBattles}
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
    <div className="min-h-[100dvh] flex flex-col bg-background font-sans text-foreground selection:bg-muted selection:text-foreground">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-4 sm:p-6">
        <EmceeViewProvider>
          <Suspense fallback={
            <div className="flex items-center justify-center h-64">
              <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-none animate-spin" />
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
