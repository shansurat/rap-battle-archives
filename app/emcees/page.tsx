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
      <div className="flex h-64 items-center justify-center rounded-lg border border-red-900 bg-red-950/20 text-red-500">
        <p>Database Error: {error.message || "Failed to load the roster."}</p>
      </div>
    );
  }

  // Extract unique crews and regions for dropdowns
  const availableCrews = Array.from(
    new Set(mappedEmcees.flatMap((e: any) => (e.crews || []).map((c: any) => c.name)))
  )
    .filter(Boolean)
    .sort() as string[];

  const availableRegions = Array.from(
    new Set(mappedEmcees.map((e: any) => e.hometown).filter(Boolean))
  ).sort() as string[];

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
          availableRegions={availableRegions}
        />
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4 w-full lg:w-auto mt-2 lg:mt-0">
          <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 whitespace-nowrap px-1">Find an emcee</span>
          <div className="w-full sm:w-80 shrink-0">
            <EmceeSearch defaultValue="" redirectPath="/emcees/all" searchOnChange={false} size="large" />
          </div>
        </div>
      </div>

      {/* Featured Section */}
      <section>
        <div className="flex items-end justify-between border-b border-zinc-800 pb-2 mb-4">
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
            Recently Added
          </h2>
          <Link href="/emcees/all" className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-zinc-300 transition-colors">
            Full Roster
          </Link>
        </div>
        <div className="w-full">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-start">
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
    <div className="min-h-[100dvh] flex flex-col bg-zinc-950 font-sans text-zinc-100 selection:bg-red-900 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="mb-10 md:mb-14 text-center mt-2 md:mt-4">
          <h1 className="text-xl md:text-[26px] font-normal text-zinc-300 tracking-wide font-sans">
            The heavyweight legends — <span className="text-zinc-400">and the next generation of emcees.</span>
          </h1>
        </div>

        <Suspense
          fallback={
            <div className="flex flex-col items-center justify-center py-32 opacity-50">
              <div className="h-1 w-64 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full w-1/2 animate-[loading-bar_1.5s_infinite_linear] bg-red-600 origin-left" />
              </div>
              <style>{`
                @keyframes loading-bar {
                  0% { transform: translateX(-100%); }
                  100% { transform: translateX(200%); }
                }
              `}</style>
              <p className="mt-6 text-xs font-bold uppercase tracking-widest text-zinc-600">Connecting to Database...</p>
            </div>
          }
        >
          <EmceeGrid />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
