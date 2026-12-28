import { Suspense } from "react";
import type { Metadata } from "next";

import { ArchiveFeaturedSection, ArchiveLandingSkeleton } from "@/components/archive";
import { getEmceesMetadata, getFeaturedEmcees } from "./data";
import { BrowseDropdowns } from "./browse-dropdowns";
import { EmceeCard } from "./emcee-card";

export const metadata: Metadata = {
  title: "Roster",
  description: "The official battle rap roster and emcee profiles on Bersus.",
  openGraph: {
    title: "Roster ▪ Bersus",
    description: "The official battle rap roster and emcee profiles on Bersus.",
  },
  twitter: {
    title: "Roster ▪ Bersus",
    description: "The official battle rap roster and emcee profiles on Bersus.",
  },
};

async function EmceeGrid() {
  let metadataObj: any = {};
  let featured: any[] = [];

  try {
    [metadataObj, featured] = await Promise.all([
      getEmceesMetadata(),
      getFeaturedEmcees(),
    ]);
  } catch (error: any) {
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-border bg-card text-muted-foreground">
        <p>Database Error: {error.message || "Failed to load the roster."}</p>
      </div>
    );
  }

  const { availableCrews } = metadataObj;

  return (
    <div className="flex flex-col gap-10">
      <BrowseDropdowns availableCrews={availableCrews} />

      <ArchiveFeaturedSection
        title="Recently Uploaded"
        actionHref="/emcees/all"
        actionLabel="Full Roster"
      >
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-6 items-start">
          {featured.map((emcee) => (
            <EmceeCard key={emcee.id} emcee={emcee} />
          ))}
        </div>
      </ArchiveFeaturedSection>
    </div>
  );
}

export default function EmceesRosterPage() {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <Suspense
          fallback={
            <ArchiveLandingSkeleton
              variant="portrait"
              browseCount={2}
              cardCount={5}
              loadingLabel="Loading emcees..."
            />
          }
        >
          <EmceeGrid />
        </Suspense>
      </main>
    </div>
  );
}
