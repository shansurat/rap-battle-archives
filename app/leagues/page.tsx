import { Suspense } from "react";
import type { Metadata } from "next";

import {
  ArchiveBrowseBar,
  ArchiveBrowseDropdown,
  ArchiveFeaturedSection,
  LeaguesFeaturedCardsSkeleton,
} from "@/components/archive";
import {
  getFeaturedLeagues,
  getLeaguesMetadata,
  type MappedLeague,
} from "./data";
import { BrowseDropdowns } from "./browse-dropdowns";
import { LeagueCardCompact } from "./league-card-compact";

export const metadata: Metadata = {
  title: "Rap Battle Leagues & Organizations",
  description:
    "Explore the leagues and organizations shaping the global battle rap ecosystem on Bersus.",
  openGraph: {
    title: "Leagues · Bersus",
    description:
      "Explore the leagues and organizations shaping the global battle rap ecosystem on Bersus.",
  },
  twitter: {
    title: "Leagues · Bersus",
    description:
      "Explore the leagues and organizations shaping the global battle rap ecosystem on Bersus.",
  },
};

function LeaguesBrowseBarShell() {
  return (
    <ArchiveBrowseBar
      searchLabel="Find a league"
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
      <ArchiveBrowseDropdown
        label="Country"
        emptyText="Loading countries..."
      />
      <ArchiveBrowseDropdown label="Status" emptyText="Loading statuses..." />
      <ArchiveBrowseDropdown label="Type" emptyText="Loading types..." />
      <ArchiveBrowseDropdown label="Era" emptyText="Loading eras..." />
    </ArchiveBrowseBar>
  );
}

async function LeaguesBrowseSection() {
  try {
    const metadataObj = await getLeaguesMetadata();
    return (
      <BrowseDropdowns
        availableCountries={metadataObj.availableCountries}
        availableStatuses={metadataObj.availableStatuses}
        availableTypes={metadataObj.availableTypes}
        availableEras={metadataObj.availableEras}
      />
    );
  } catch {
    return <LeaguesBrowseBarShell />;
  }
}

async function FeaturedLeaguesCards() {
  let featured: MappedLeague[] = [];
  try {
    featured = await getFeaturedLeagues(6);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load leagues.";
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-border bg-card text-muted-foreground">
        <p>Database Error: {message}</p>
      </div>
    );
  }

  if (featured.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-border bg-card/40 text-muted-foreground">
        <p>No leagues found.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-5 items-stretch">
      {featured.map((league) => (
        <LeagueCardCompact key={league.id} league={league} sortBy="battles" />
      ))}
    </div>
  );
}

export default function LeaguesPage() {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="flex flex-col gap-10">
          <Suspense fallback={<LeaguesBrowseBarShell />}>
            <LeaguesBrowseSection />
          </Suspense>

          <ArchiveFeaturedSection
            title="Top Leagues"
            actionHref="/leagues/all"
            actionLabel="More"
          >
            <Suspense fallback={<LeaguesFeaturedCardsSkeleton count={6} />}>
              <FeaturedLeaguesCards />
            </Suspense>
          </ArchiveFeaturedSection>
        </div>
      </main>
    </div>
  );
}
