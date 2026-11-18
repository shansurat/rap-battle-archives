import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import Image from "next/image";

import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Rap Battle Leagues & Organizations",
  description: "Explore the leagues and organizations shaping the global battle rap ecosystem on Bersus.",
  openGraph: {
    title: "Leagues ▪ Bersus",
    description: "Explore the leagues and organizations shaping the global battle rap ecosystem on Bersus.",
  },
  twitter: {
    title: "Leagues ▪ Bersus",
    description: "Explore the leagues and organizations shaping the global battle rap ecosystem on Bersus.",
  },
};

async function LeaguesGrid() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select(`
      id,
      name,
      slug,
      country,
      founder,
      year_established,
      logo_image:logo_id(public_url, alt_text),
      status
    `)
    .eq("status", "published")
    .order("name", { ascending: true });

  if (error) {
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-neutral-800 bg-neutral-900 text-neutral-300">
        <p>Database Error: {error.message}</p>
      </div>
    );
  }

  const leagues = (data || []).map((row: any) => {
    const logo = Array.isArray(row.logo_image) ? row.logo_image[0] : row.logo_image;
    return {
      id: row.id,
      name: row.name || "Unnamed league",
      slug: row.slug || null,
      country: row.country || null,
      founder: row.founder || null,
      yearEstablished: row.year_established || null,
      logoUrl: logo?.public_url || null,
      logoAlt: logo?.alt_text || row.name || "League logo",
    };
  });

  if (leagues.length === 0) {
    return (
      <div className="flex h-64 w-full flex-col items-center justify-center rounded-none border border-border bg-card text-muted-foreground">
        <p className="text-xl font-bold uppercase tracking-wider text-foreground">No leagues yet</p>
        <p className="mt-2 text-sm text-muted-foreground">No leagues have been published yet.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {leagues.map((league) => (
        <Link key={league.id} href={`/leagues/${league.slug}`}>
          <article
            className="group flex h-full flex-col overflow-hidden rounded-none border border-border bg-card transition-all duration-300 hover:border-foreground/30"
          >
            <figure className="relative aspect-square w-full overflow-hidden bg-muted m-0">
              {league.logoUrl ? (
                <Image
                  src={league.logoUrl}
                  alt={league.logoAlt}
                  fill
                  className="object-cover transition-all duration-300 ease-in-out group-hover:opacity-90 grayscale group-hover:grayscale-0"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-muted">
                  <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">No Logo</span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-card via-card/40 to-transparent" />
            </figure>

            <div className="relative z-10 -mt-20 flex flex-1 flex-col p-6 pt-0">
              <h2 className="mb-1 line-clamp-2 text-3xl font-black tracking-tighter text-foreground transition-colors group-hover:text-muted-foreground">
                {league.name}
              </h2>

              <p className="mb-5 text-xs font-bold uppercase tracking-widest text-muted-foreground line-clamp-1">
                {league.country || "Unknown country"}
                {league.yearEstablished ? ` • est. ${league.yearEstablished}` : ""}
              </p>

              <div className="mt-auto flex flex-col gap-1.5 opacity-80 transition-opacity group-hover:opacity-100">
                {league.founder ? (
                  <p className="text-sm text-foreground/80">
                    <span className="mr-2 text-xs font-bold tracking-wider text-muted-foreground">FOUNDER</span>
                    {league.founder}
                  </p>
                ) : null}
                {league.slug ? (
                  <p className="line-clamp-1 text-sm text-muted-foreground font-mono">
                    <span className="mr-2 text-xs font-bold tracking-wider text-muted-foreground/70">PATH</span>
                    /leagues/{league.slug}
                  </p>
                ) : null}
              </div>
            </div>
          </article>
        </Link>
      ))}
    </div>
  );
}

export default function LeaguesPage() {
  return (
    <div className="relative min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="mb-10 md:mb-14 text-center mt-2 md:mt-4">
          <h1 className="text-xl md:text-[26px] font-normal text-foreground tracking-wide font-sans">
            Leagues
          </h1>
        </div>

        <Suspense fallback={<LoadingState message="Loading..." />}>
          <LeaguesGrid />
        </Suspense>
      </main>
    </div>
  );
}
