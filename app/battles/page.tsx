import { Suspense } from "react";
import type { Metadata } from "next";

import {
  ArchiveBrowseBar,
  ArchiveBrowseDropdown,
  ArchiveFeaturedSection,
  BattlesFeaturedCardsSkeleton,
} from "@/components/archive";
import { RealtimeBattles } from "./realtime-battles";
import { getBattlesMetadata, getFeaturedBattles } from "./data";
import { BattleCardCompact } from "./battle-card-compact";
import { BrowseDropdowns } from "./browse-dropdowns";

export const metadata: Metadata = {
  title: "Battles",
  description: "Explore battle rap matchups, records, and recordings on Bersus.",
  openGraph: {
    title: "Battles · Bersus",
    description: "Explore battle rap matchups, records, and recordings on Bersus.",
  },
  twitter: {
    title: "Battles · Bersus",
    description: "Explore battle rap matchups, records, and recordings on Bersus.",
  },
};

function BattlesBrowseBarShell() {
  return (
    <ArchiveBrowseBar
      searchLabel="Find a battle"
      search={
        <input
          type="text"
          readOnly
          tabIndex={-1}
          placeholder=""
          className="w-full border border-transparent bg-muted/50 pl-3 pr-8 py-[9px] text-xs rounded-none text-foreground focus:outline-none pointer-events-none"
        />
      }
    >
      <ArchiveBrowseDropdown label="Year" widthClass="w-64" emptyText="Loading years..." />
      <ArchiveBrowseDropdown label="League" emptyText="Loading leagues..." />
      <ArchiveBrowseDropdown label="Format" emptyText="Loading formats..." />
      <ArchiveBrowseDropdown label="Type" emptyText="Loading types..." />
    </ArchiveBrowseBar>
  );
}

async function BattlesBrowseSection() {
  try {
    const metadataObj = await getBattlesMetadata();
    return (
      <BrowseDropdowns
        availableYears={metadataObj.availableYears || []}
        availableFormats={metadataObj.availableFormats || []}
        availableTypes={metadataObj.availableTypes || []}
        availableLeagues={metadataObj.availableLeagues || []}
      />
    );
  } catch {
    return <BattlesBrowseBarShell />;
  }
}

async function FeaturedBattlesCards() {
  let featured: any[] = [];
  try {
    featured = await getFeaturedBattles();
  } catch (error: any) {
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-border bg-card text-muted-foreground">
        <p>Database Error: {error.message || "Failed to load battles."}</p>
      </div>
    );
  }

  return (
    <>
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
    </>
  );
}

export default function BattlesPage() {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="flex flex-col gap-10">
          <RealtimeBattles />

          <Suspense fallback={<BattlesBrowseBarShell />}>
            <BattlesBrowseSection />
          </Suspense>

          <ArchiveFeaturedSection
            title="Recently Uploaded"
            actionHref="/battles/all?sort=published"
            actionLabel="More"
          >
            <Suspense fallback={<BattlesFeaturedCardsSkeleton count={6} />}>
              <FeaturedBattlesCards />
            </Suspense>
          </ArchiveFeaturedSection>
        </div>
      </main>
    </div>
  );
}
