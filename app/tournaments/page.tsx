import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Trophy, Calendar, Shield, ArrowRight, Users, LayoutGrid } from "lucide-react";

export const metadata: Metadata = {
  title: "Tournaments | Rap Battle Archives",
  description: "Browse the historic tournaments and league series in the archive.",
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
      <div className="flex h-64 items-center justify-center rounded-lg border border-red-900 bg-red-950/20 text-red-500">
        <p>Database Error: {error.message}</p>
      </div>
    );
  }

  if (!tournaments || tournaments.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950/20 text-zinc-400">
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
            <article className="relative h-full bg-zinc-950 border border-zinc-900 rounded-xl overflow-hidden transition-all duration-500 hover:border-red-900/50 hover:shadow-[0_20px_50px_-20px_rgba(220,38,38,0.15)] flex flex-col">
              <div className="p-8 flex flex-col gap-6 flex-1">
                <div className="flex justify-between items-start">
                  <div className="size-14 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center shadow-inner overflow-hidden relative">
                    {logo?.public_url ? (
                      <img src={logo.public_url} alt={org.name} className="size-full object-cover grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-500" />
                    ) : (
                      <Trophy className="size-6 text-zinc-700 group-hover:text-red-500 transition-colors" />
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-[10px] font-black font-mono text-zinc-600 uppercase tracking-widest leading-none">Established</span>
                    <span className="text-xl font-black text-white leading-none tabular-nums">{tournament.year}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className="text-2xl font-black tracking-tighter text-white group-hover:text-red-500 transition-colors leading-tight">
                    {tournament.name}
                  </h2>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">
                    <Shield className="size-3 text-zinc-700" />
                    <span className="truncate">{org?.name || "Independent"}</span>
                  </div>
                </div>

                {series && (
                  <div className="pt-4 border-t border-zinc-900 mt-auto">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-600">
                      <LayoutGrid className="size-3" />
                      <span>Series: {series.name}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="px-8 py-4 bg-zinc-900/30 border-t border-zinc-900 flex items-center justify-between group-hover:bg-red-950/10 transition-colors">
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 group-hover:text-red-500 transition-colors">View Tournament</span>
                <ArrowRight className="size-4 text-zinc-700 group-hover:text-red-500 group-hover:translate-x-1 transition-all" />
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
    <div className="min-h-[100dvh] flex flex-col bg-zinc-950 font-sans text-zinc-100 selection:bg-red-900 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-16 md:py-24">
        <header className="mb-20 flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-950/30 border border-red-900/30 text-red-500 text-[10px] font-black uppercase tracking-[0.2em] mb-6">
            <Trophy className="size-3" />
            Hall of Fame
          </div>
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-black uppercase tracking-tighter text-white mb-6">
            The <span className="text-red-600">Tournaments</span>
          </h1>
          <p className="max-w-2xl text-lg text-zinc-400">
            Historic brackets, grand prix series, and the legendary climb to the top of the league.
          </p>
        </header>

        <Suspense fallback={<div className="py-20 text-center text-zinc-600 font-mono text-[10px] uppercase tracking-[0.2em]">Loading Tournaments Archive...</div>}>
          <TournamentsGrid />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
