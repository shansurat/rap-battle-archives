import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Trophy, Calendar, Shield, ArrowRight, Users, LayoutGrid } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "Tournaments",
  description: "Explore the different tournaments organized by leagues across the years.",
  openGraph: {
    title: "Tournaments ▪ RBA",
    description: "Explore the different tournaments organized by leagues across the years.",
  },
  twitter: {
    title: "Tournaments ▪ RBA",
    description: "Explore the different tournaments organized by leagues across the years.",
  }
};

async function TournamentsGrid() {
  const supabase = await createClient();
  
  const { data: tournaments, error } = await supabase
    .from("tournaments")
    .select(`
      id,
      name,
      slug,
      year,
      organization:organization_id(id, name, slug, logo:logo_id(public_url)),
      series:series_id(id, name, slug)
    `)
    .order("year", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-neutral-800 bg-neutral-900 text-neutral-300">
        <p>Database Error: {error.message}</p>
      </div>
    );
  }

  if (!tournaments || tournaments.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-neutral-800 bg-black/20 text-neutral-400">
        <p>No tournaments found.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
      {tournaments.map((tournament) => {
        const org = Array.isArray(tournament.organization) ? tournament.organization[0] : tournament.organization;
        const logo = org?.logo && (Array.isArray(org.logo) ? org.logo[0] : org.logo);
        const series = Array.isArray(tournament.series) ? tournament.series[0] : tournament.series;

        return (
          <Link key={tournament.id} href={`/tournament/${tournament.slug}`} className="block h-full group">
            <article className="relative h-full bg-black border border-neutral-900 rounded-none overflow-hidden transition-all duration-300 hover:border-neutral-700/50 flex flex-col">
              <div className="p-8 flex flex-col gap-6 flex-1">
                <div className="flex justify-between items-start">
                  <div className="size-14 rounded-none bg-neutral-900 border border-neutral-800 flex items-center justify-center overflow-hidden relative">
                    {logo?.public_url ? (
                      <img src={logo.public_url} alt={org.name} className="size-full object-cover grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-300" />
                    ) : (
                      <Trophy className="size-6 text-neutral-700 group-hover:text-neutral-300 transition-colors" />
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-[10px] font-black font-mono text-neutral-600 uppercase tracking-widest leading-none">Established</span>
                    <span className="text-xl font-black text-white leading-none tabular-nums">{tournament.year}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className="text-2xl font-black tracking-tighter text-white group-hover:text-neutral-300 transition-colors leading-tight">
                    {tournament.name}
                  </h2>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-500">
                    <Shield className="size-3 text-neutral-700" />
                    <span className="truncate">{org?.name || "Independent"}</span>
                  </div>
                </div>

                {series && (
                  <div className="pt-4 border-t border-neutral-900 mt-auto">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-600">
                      <LayoutGrid className="size-3" />
                      <span>Series: {series.name}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="px-8 py-4 bg-neutral-900/30 border-t border-neutral-900 flex items-center justify-between group-hover:bg-neutral-900/50 transition-colors">
                <span className="text-[10px] font-black uppercase tracking-widest text-neutral-500 group-hover:text-neutral-300 transition-colors">View Tournament</span>
                <ArrowRight className="size-4 text-neutral-700 group-hover:text-neutral-300 transition-all" />
              </div>
            </article>
          </Link>
        );
      })}
    </div>
  );
}

export default function TournamentsPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-black font-sans text-neutral-100 selection:bg-neutral-800 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="mb-10 md:mb-14 text-center mt-2 md:mt-4">
          <h1 className="text-xl md:text-[26px] font-normal text-neutral-300 tracking-wide font-sans">
            The Tournaments — <span className="text-neutral-400">historic brackets, grand prix series, and the legendary climb to the top.</span>
          </h1>
        </div>

        <Suspense fallback={<LoadingState message="Loading..." />}>
          <TournamentsGrid />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
