import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { Trophy, Calendar, Shield, ArrowRight, Users, LayoutGrid } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "Tournaments",
  description: "Explore the different tournaments organized by leagues across the years.",
  openGraph: {
    title: "Tournaments · Bersus",
    description: "Explore the different tournaments organized by leagues across the years.",
  },
  twitter: {
    title: "Tournaments · Bersus",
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
            <article className="relative h-full bg-card border border-border rounded-none overflow-hidden transition-all duration-300 hover:border-foreground/30 flex flex-col">
              <div className="p-8 flex flex-col gap-6 flex-1">
                <div className="flex justify-between items-start">
                  <div className="size-14 rounded-none bg-muted border border-border flex items-center justify-center overflow-hidden relative">
                    {logo?.public_url ? (
                      <img src={logo.public_url} alt={org.name} className="size-full object-cover grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-300" />
                    ) : (
                      <Trophy className="size-6 text-muted-foreground group-hover:text-foreground transition-colors" />
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-[10px] font-black font-mono text-muted-foreground uppercase tracking-widest leading-none">Established</span>
                    <span className="text-xl font-black text-foreground leading-none tabular-nums">{tournament.year}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className="text-2xl font-black tracking-tighter text-foreground group-hover:text-muted-foreground transition-colors leading-tight">
                    {tournament.name}
                  </h2>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                    <Shield className="size-3 text-muted-foreground" />
                    <span className="truncate">{org?.name || "Independent"}</span>
                  </div>
                </div>

                {series && (
                  <div className="pt-4 border-t border-border mt-auto">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                      <LayoutGrid className="size-3" />
                      <span>Series: {series.name}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="px-8 py-4 bg-muted/40 border-t border-border flex items-center justify-between group-hover:bg-accent transition-colors">
                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground group-hover:text-foreground transition-colors">View Tournament</span>
                <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground transition-all" />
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
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="mb-10 md:mb-14 text-center mt-2 md:mt-4">
          <h1 className="text-xl md:text-[26px] font-normal text-foreground tracking-wide font-sans">
            Tournaments
          </h1>
        </div>

        <Suspense fallback={<LoadingState message="Loading..." />}>
          <TournamentsGrid />
        </Suspense>
      </main>
    </div>
  );
}
