import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { BattleSearch } from "./battle-search";
import { RealtimeBattles } from "./realtime-battles";
import { getBattlesMetadata, getFeaturedBattles } from "./data";
import { BattleCard } from "./battle-card";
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
  }
};

async function BattlesGrid() {
  let metadataObj: any = {};
  let featured: any[] = [];

  try {
    [metadataObj, featured] = await Promise.all([
      getBattlesMetadata(),
      getFeaturedBattles()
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

      {/* Filter / Search Bar */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mt-2">
        <BrowseDropdowns
          availableYears={availableYears}
          availableFormats={availableFormats}
          availableTypes={availableTypes}
          availableLeagues={availableLeagues}
        />
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4 w-full lg:w-auto mt-2 lg:mt-0">
          <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground whitespace-nowrap px-1">Find a battle</span>
          <div className="w-full sm:w-80 shrink-0">
            <BattleSearch defaultValue="" redirectPath="/battles/all" searchOnChange={false} size="large" />
          </div>
        </div>
      </div>

      {/* Featured Section */}
      <section>
        <div className="flex items-end justify-between border-b border-border pb-2 mb-4">
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
            Recently Uploaded
          </h2>
          <Link href="/battles/all?sort=published" className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors">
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
                return <BattleCardCompact key={battle.id} battle={battle} participantsWithLabels={participantsWithLabels} dense />
              })}
            </div>
          </div>
          <div className="hidden sm:block">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 items-start">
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

async function BattlesSection() {
  return (
    <BattlesGrid />
  );
}

export default function BattlesPage() {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <Suspense fallback={<LoadingState message="Loading..." />}>
          <BattlesSection />
        </Suspense>
      </main>
    </div>
  );
}
