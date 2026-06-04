import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { getCachedEmcees } from "./data";
import { BrowseDropdowns } from "./browse-dropdowns";
import { EmceeSearch } from "./emcee-search";
import { EmceeCard } from "./emcee-card";

export const metadata: Metadata = {
  title: "Roster | Rap Battle Archives",
  description: "A comprehensive archive of battle rappers — the roster.",
};

async function EmceeGrid() {
  let mappedEmcees: any[] = [];
  try {
    mappedEmcees = await getCachedEmcees();
  } catch (error: any) {
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-neutral-800 bg-neutral-900 text-neutral-300">
        <p>Database Error: {error.message || "Failed to load the roster."}</p>
      </div>
    );
  }

  // Extract unique crews for dropdowns
  const availableCrews = Array.from(
    new Set(mappedEmcees.flatMap((e: any) => (e.crews || []).map((c: any) => c.name)))
  )
    .filter(Boolean)
    .sort() as string[];

  // Featured: Newest 4 additions to the roster
  const featured = [...mappedEmcees]
    .sort((a, b) => b.id - a.id) // Assuming higher ID is newer
    .slice(0, 4);

  return (
    <div className="flex flex-col gap-10">
      {/* Filter / Search Bar */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mt-2">
        <BrowseDropdowns 
          availableCrews={availableCrews}
        />
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4 w-full lg:w-auto mt-2 lg:mt-0">
          <span className="text-[11px] font-bold uppercase tracking-widest text-neutral-400 whitespace-nowrap px-1">Find an emcee</span>
          <div className="w-full sm:w-80 shrink-0">
            <EmceeSearch defaultValue="" redirectPath="/emcees/all" searchOnChange={false} size="large" />
          </div>
        </div>
      </div>

      {/* Featured Section */}
      <section>
        <div className="flex items-end justify-between border-b border-neutral-800 pb-2 mb-4">
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
            Recently Added
          </h2>
          <Link href="/emcees/all" className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 hover:text-neutral-300 transition-colors">
            Full Roster
          </Link>
        </div>
        <div className="w-full">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 items-start">
            {featured.map(emcee => (
              <EmceeCard key={emcee.id} emcee={emcee} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default function EmceesRosterPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-black font-sans text-neutral-100 selection:bg-neutral-800 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="mb-10 md:mb-14 text-center mt-2 md:mt-4">
          <h1 className="text-xl md:text-[26px] font-normal text-neutral-300 tracking-wide font-sans">
            The heavyweight legends — <span className="text-neutral-400">and the next generation of emcees.</span>
          </h1>
        </div>

        <Suspense fallback={<LoadingState message="Loading..." />}>
          <EmceeGrid />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
