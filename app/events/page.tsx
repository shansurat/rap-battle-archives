import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import { fetchEventsPage } from "./actions";
import { EventsListClient } from "./events-list-client";

export const metadata: Metadata = {
  title: "Events",
  description: "Explore the live events, regional cards, and landmark battle nights.",
  openGraph: {
    title: "Events ▪ RBA",
    description: "Explore the live events, regional cards, and landmark battle nights.",
  },
  twitter: {
    title: "Events ▪ RBA",
    description: "Explore the live events, regional cards, and landmark battle nights.",
  }
};

async function EventsGrid() {
  const { events, count } = await fetchEventsPage(1, 12);

  return <EventsListClient initialEvents={events} initialCount={count || 0} />;
}

export default function EventsPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-black font-sans text-neutral-100 selection:bg-neutral-800 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="mb-10 md:mb-14 text-center mt-2 md:mt-4">
          <h1 className="text-xl md:text-[26px] font-normal text-neutral-300 tracking-wide font-sans">
            The Events — <span className="text-neutral-400">from regional showcases to stadium-sized landmark cards.</span>
          </h1>
        </div>

        <Suspense fallback={<LoadingState message="Loading events..." />}>
          <EventsGrid />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
