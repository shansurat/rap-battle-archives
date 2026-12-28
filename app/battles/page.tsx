import { Suspense } from "react";
import type { Metadata } from "next";

import { ArchiveFeaturedSection, ArchiveLandingSkeleton } from "@/components/archive";
import { RealtimeBattles } from "./realtime-battles";
import { getBattlesMetadata, getFeaturedBattles } from "./data";
import { BattleCardCompact } from "./battle-card-compact";
import { BrowseDropdowns } from "./browse-dropdowns";

export const metadata: Metadata = {
  title: "Battles",
  description: "Explore battle rap matchups, records, and recordings on Bersus.",
  openGraph: {
    title: "Battles ▪ Bersus",
    description: "Explore battle rap matchups, records, and recordings on Bersus.",
  },
  twitter: {
    title: "Battles ▪ Bersus",
    description: "Explore battle rap matchups, records, and recordings on Bersus.",
  },
};

async function BattlesGrid() {
  let metadataObj: any = {};
  let featured: any[] = [];

  try {
    [metadataObj, featured] = await Promise.all([
      getBattlesMetadata(),
      getFeaturedBattles(),
    ]);
  } catch (error: any) {
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-border bg-card text-muted-foreground">
        <p>Database Error: {error.message || "Failed to load battles."}</p>
      </div>
    );
  }

  const { availableYears, availableFormats, availableTypes, availableLeagues } = metadataObj;

  return (
    <div className="flex flex-col gap-10">
      <RealtimeBattles />

      <BrowseDropdowns
        availableYears={availableYears}
        availableFormats={availableFormats}
        availableTypes={availableTypes}
        availableLeagues={availableLeagues}
      />

      <ArchiveFeaturedSection
        title="Recently Uploaded"
        actionHref="/battles/all?sort=published"
        actionLabel="More"
      >
        <div className="block sm:hidden">
          <div className="grid grid-cols-2 gap-3 items-start">
            {featured.map((battle) => {
              const participantsWithLabels = battle.participants.map(
                (p: any, idx: number) => ({
                  ...p,
                  label: String.fromCharCode(97 + idx),
                })
              );
              return (
                <BattleCardCompact
                  key={battle.id}
                  battle={battle}
                  participantsWithLabels={participantsWithLabels}
                  dense
                  dateContext="published"
                />
              );
            })}
          </div>
        </div>
        <div className="hidden sm:block">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-start">
            {featured.map((battle) => {
              const participantsWithLabels = battle.participants.map(
                (p: any, idx: number) => ({
                  ...p,
                  label: String.fromCharCode(97 + idx),
                })
              );
              return (
                <BattleCardCompact
                  key={battle.id}
                  battle={battle}
                  participantsWithLabels={participantsWithLabels}
                  dateContext="published"
                />
              );
            })}
          </div>
        </div>
      </ArchiveFeaturedSection>
    </div>
  );
}

export default function BattlesPage() {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <Suspense
          fallback={
            <ArchiveLandingSkeleton
              variant="landscape"
              browseCount={4}
              cardCount={6}
              loadingLabel="Loading battles..."
            />
          }
        >
          <BattlesGrid />
        </Suspense>
      </main>
    </div>
  );
}
