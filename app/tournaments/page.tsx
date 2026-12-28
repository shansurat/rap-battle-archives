import { Suspense } from "react";
import type { Metadata } from "next";

import {
  ArchiveBrowseBar,
  ArchiveBrowseDropdown,
  ArchiveFeaturedSection,
  TournamentsFeaturedCardsSkeleton,
} from "@/components/archive";
import {
  getFeaturedTournaments,
  getTournamentsMetadata,
  type MappedTournament,
} from "./data";
import { BrowseDropdowns } from "./browse-dropdowns";
import { TournamentCardCompact } from "./tournament-card-compact";

export const metadata: Metadata = {
  title: "Tournaments",
  description:
    "Explore the battle rap tournaments, championship brackets, and title runs organized by leagues across the years on Bersus.",
  openGraph: {
    title: "Tournaments · Bersus",
    description:
      "Explore the battle rap tournaments, championship brackets, and title runs organized by leagues across the years on Bersus.",
  },
  twitter: {
    title: "Tournaments · Bersus",
    description:
      "Explore the battle rap tournaments, championship brackets, and title runs organized by leagues across the years on Bersus.",
  },
};

function TournamentsBrowseBarShell() {
  return (
    <ArchiveBrowseBar
      searchLabel="Find a tournament"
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
        label="Year"
        widthClass="w-64"
        emptyText="Loading years..."
      />
      <ArchiveBrowseDropdown label="League" emptyText="Loading leagues..." />
      <ArchiveBrowseDropdown label="Series" emptyText="Loading series..." />
    </ArchiveBrowseBar>
  );
}

async function TournamentsBrowseSection() {
  try {
    const metadataObj = await getTournamentsMetadata();
    return (
      <BrowseDropdowns
        availableYears={metadataObj.availableYears || []}
        availableLeagues={metadataObj.availableLeagues || []}
        availableSeries={metadataObj.availableSeries || []}
      />
    );
  } catch {
    return <TournamentsBrowseBarShell />;
  }
}

async function FeaturedTournamentsCards() {
  let featured: MappedTournament[] = [];
  try {
    featured = await getFeaturedTournaments();
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load tournaments.";
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-border bg-card text-muted-foreground">
        <p>Database Error: {message}</p>
      </div>
    );
  }

  if (featured.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-border bg-card/40 text-muted-foreground">
        <p>No tournaments found.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5 items-stretch">
      {featured.map((tournament) => (
        <TournamentCardCompact key={tournament.id} tournament={tournament} />
      ))}
    </div>
  );
}

export default function TournamentsPage() {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="flex flex-col gap-10">
          <Suspense fallback={<TournamentsBrowseBarShell />}>
            <TournamentsBrowseSection />
          </Suspense>

          <ArchiveFeaturedSection
            title="Recent Tournaments"
            actionHref="/tournaments/all"
            actionLabel="More"
          >
            <Suspense fallback={<TournamentsFeaturedCardsSkeleton count={6} />}>
              <FeaturedTournamentsCards />
            </Suspense>
          </ArchiveFeaturedSection>
        </div>
      </main>
    </div>
  );
}
