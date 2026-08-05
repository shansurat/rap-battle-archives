import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import type { Metadata } from "next";

import { fetchEventsPage } from "./actions";
import { EventsListClient } from "./events-list-client";

export const metadata: Metadata = {
  title: "Events",
  description: "Explore the live events, regional cards, and landmark battle nights.",
  openGraph: {
    title: "Events ▪ Bersus",
    description: "Explore the live events, regional cards, and landmark battle nights.",
  },
  twitter: {
    title: "Events ▪ Bersus",
    description: "Explore the live events, regional cards, and landmark battle nights.",
  }
};

async function EventsGrid() {
  const { events, count } = await fetchEventsPage(1, 12);

  return <EventsListClient initialEvents={events} initialCount={count || 0} />;
}

export default function EventsPage() {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-neutral-100 selection:bg-neutral-800 selection:text-white">
      <div className="fixed inset-0 -z-10 bg-gradient-to-b from-neutral-950 via-black to-black pointer-events-none" />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="mb-10 md:mb-14 text-center mt-2 md:mt-4">
          <h1 className="text-xl md:text-[26px] font-normal text-neutral-300 tracking-wide font-sans">
            Events
          </h1>
        </div>

        <Suspense fallback={<LoadingState message="Loading events..." />}>
          <EventsGrid />
        </Suspense>
      </main>
    </div>
  );
}
