import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";

import { CrewsListClient } from "./crews-list-client";
import { fetchCrewsPage } from "./actions";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rap Battle Crews, Camps, & Collectives",
  description: "Explore the legendary teams, camps, and collectives that built their names in the rap battle ecosystem on Bersus.",
  openGraph: {
    title: "Crews · Bersus",
    description: "Explore the legendary teams, camps, and collectives that built their names in the rap battle ecosystem on Bersus.",
  },
  twitter: {
    title: "Crews · Bersus",
    description: "Explore the legendary teams, camps, and collectives that built their names in the rap battle ecosystem on Bersus.",
  },
};

async function CrewsGrid() {
  const { crews, count } = await fetchCrewsPage(1, 12);

  return <CrewsListClient initialCrews={crews} initialCount={count || 0} />;
}

export default function CrewsPage() {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="mb-10 md:mb-14 text-center mt-2 md:mt-4">
          <h1 className="text-xl md:text-[26px] font-normal text-foreground tracking-wide font-sans">
            Crews
          </h1>
        </div>

        <Suspense fallback={<LoadingState message="Loading crews..." />}>
          <CrewsGrid />
        </Suspense>
      </main>
    </div>
  );
}
