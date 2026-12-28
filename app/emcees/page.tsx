import { Suspense } from "react";
import type { Metadata } from "next";

import {
  ArchiveBrowseBar,
  ArchiveBrowseDropdown,
  ArchiveFeaturedSection,
  EmceesFeaturedCardsSkeleton,
} from "@/components/archive";
import { getEmceesMetadata, getFeaturedEmcees } from "./data";
import { EMCEE_BATTLE_RANGE_OPTIONS } from "./filter-emcees";
import { BrowseDropdowns } from "./browse-dropdowns";
import { EmceeCard } from "./emcee-card";

export const metadata: Metadata = {
  title: "Roster",
  description: "The official battle rap roster and emcee profiles on Bersus.",
  openGraph: {
    title: "Roster · Bersus",
    description: "The official battle rap roster and emcee profiles on Bersus.",
  },
  twitter: {
    title: "Roster · Bersus",
    description: "The official battle rap roster and emcee profiles on Bersus.",
  },
};

function EmceesBrowseBarShell() {
  return (
    <ArchiveBrowseBar
      searchLabel="Find an emcee"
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
      <ArchiveBrowseDropdown label="Crew" emptyText="Loading crews..." />
      <ArchiveBrowseDropdown
        label="Battles"
        items={EMCEE_BATTLE_RANGE_OPTIONS.map((opt) => ({
          label: opt.label,
          href: `/emcees/all?battleRange=${encodeURIComponent(opt.value)}`,
        }))}
      />
    </ArchiveBrowseBar>
  );
}

async function EmceesBrowseSection() {
  try {
    const metadataObj = await getEmceesMetadata();
    return <BrowseDropdowns availableCrews={metadataObj.availableCrews || []} />;
  } catch {
    return <EmceesBrowseBarShell />;
  }
}

async function FeaturedEmceesCards() {
  let featured: any[] = [];
  try {
    featured = await getFeaturedEmcees();
  } catch (error: any) {
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-border bg-card text-muted-foreground">
        <p>Database Error: {error.message || "Failed to load the roster."}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-6 items-start">
      {featured.map((emcee) => (
        <EmceeCard key={emcee.id} emcee={emcee} />
      ))}
    </div>
  );
}

export default function EmceesRosterPage() {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="flex flex-col gap-10">
          <Suspense fallback={<EmceesBrowseBarShell />}>
            <EmceesBrowseSection />
          </Suspense>

          <ArchiveFeaturedSection
            title="Recently Uploaded"
            actionHref="/emcees/all"
            actionLabel="Full Roster"
          >
            <Suspense fallback={<EmceesFeaturedCardsSkeleton count={5} />}>
              <FeaturedEmceesCards />
            </Suspense>
          </ArchiveFeaturedSection>
        </div>
      </main>
    </div>
  );
}
