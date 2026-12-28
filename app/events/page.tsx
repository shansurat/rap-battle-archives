import { Suspense } from "react";
import type { Metadata } from "next";

import {
  ArchiveBrowseBar,
  ArchiveBrowseDropdown,
  ArchiveFeaturedSection,
  EventsFeaturedCardsSkeleton,
} from "@/components/archive";
import { getEventsMetadata, getFeaturedEvents, type MappedEvent } from "./data";
import { BrowseDropdowns } from "./browse-dropdowns";
import { EventCardCompact } from "./event-card-compact";

export const metadata: Metadata = {
  title: "Events",
  description:
    "Explore the live events, regional cards, and landmark battle nights on Bersus.",
  openGraph: {
    title: "Events · Bersus",
    description:
      "Explore the live events, regional cards, and landmark battle nights on Bersus.",
  },
  twitter: {
    title: "Events · Bersus",
    description:
      "Explore the live events, regional cards, and landmark battle nights on Bersus.",
  },
};

function EventsBrowseBarShell() {
  return (
    <ArchiveBrowseBar
      searchLabel="Find an event"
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
      <ArchiveBrowseDropdown label="City" emptyText="Loading cities..." />
      <ArchiveBrowseDropdown label="Series" emptyText="Loading series..." />
    </ArchiveBrowseBar>
  );
}

async function EventsBrowseSection() {
  try {
    const metadataObj = await getEventsMetadata();
    return (
      <BrowseDropdowns
        availableYears={metadataObj.availableYears || []}
        availableLeagues={metadataObj.availableLeagues || []}
        availableCities={metadataObj.availableCities || []}
        availableSeries={metadataObj.availableSeries || []}
      />
    );
  } catch {
    return <EventsBrowseBarShell />;
  }
}

async function FeaturedEventsCards() {
  let featured: MappedEvent[] = [];
  try {
    featured = await getFeaturedEvents();
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load events.";
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-border bg-card text-muted-foreground">
        <p>Database Error: {message}</p>
      </div>
    );
  }

  return (
    <>
      <div className="block sm:hidden">
        <div className="grid grid-cols-2 gap-3 items-start">
          {featured.map((event) => (
            <EventCardCompact key={event.id} event={event} dense />
          ))}
        </div>
      </div>
      <div className="hidden sm:block">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-start">
          {featured.map((event) => (
            <EventCardCompact key={event.id} event={event} />
          ))}
        </div>
      </div>
    </>
  );
}

export default function EventsPage() {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="flex flex-col gap-10">
          <Suspense fallback={<EventsBrowseBarShell />}>
            <EventsBrowseSection />
          </Suspense>

          <ArchiveFeaturedSection
            title="Recent Events"
            actionHref="/events/all"
            actionLabel="More"
          >
            <Suspense fallback={<EventsFeaturedCardsSkeleton count={6} />}>
              <FeaturedEventsCards />
            </Suspense>
          </ArchiveFeaturedSection>
        </div>
      </main>
    </div>
  );
}
