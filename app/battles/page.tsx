import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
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
  description: "Explore the archive of battle rap matchups and recordings.",
  openGraph: {
    title: "Battles ▪ RBA",
    description: "Explore the archive of battle rap matchups and recordings.",
  },
  twitter: {
    title: "Battles ▪ RBA",
    description: "Explore the archive of battle rap matchups and recordings.",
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
      <div className="flex h-64 items-center justify-center rounded-none border border-neutral-800 bg-neutral-900 text-neutral-300">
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
          <span className="text-[11px] font-bold uppercase tracking-widest text-neutral-400 whitespace-nowrap px-1">Find a battle</span>
          <div className="w-full sm:w-80 shrink-0">
            <BattleSearch defaultValue="" redirectPath="/battles/all" searchOnChange={false} size="large" />
          </div>
        </div>
      </div>

      {/* Featured Section */}
      <section>
        <div className="flex items-end justify-between border-b border-neutral-800 pb-2 mb-4">
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
            Recently Uploaded
          </h2>
          <Link href="/battles/all" className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 hover:text-neutral-300 transition-colors">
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

async function BattlesSection() {
  return (
    <BattlesGrid />
  );
}

export default function BattlesPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-black font-sans text-neutral-100 selection:bg-neutral-800 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="mb-10 md:mb-14 text-center mt-2 md:mt-4">
          <h1 className="text-xl md:text-[26px] font-normal text-neutral-300 tracking-wide font-sans">
            Until the end of time — <span className="text-neutral-400">the Philippine battle rap archive.</span>
          </h1>
        </div>

        <Suspense fallback={<LoadingState message="Loading..." />}>
          <BattlesSection />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
