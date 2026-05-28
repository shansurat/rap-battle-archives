import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import Image from "next/image";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";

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
      <div className="flex h-64 items-center justify-center rounded-md border border-red-900 bg-red-950/20 text-red-500">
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
      <div className="flex h-64 w-full flex-col items-center justify-center rounded-md border border-zinc-800 bg-zinc-900/40 text-zinc-500">
        <p className="text-xl font-bold uppercase tracking-wider text-zinc-400">No leagues yet</p>
        <p className="mt-2 text-sm">No leagues have been published yet.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {leagues.map((league) => (
        <article
          key={league.id}
          className="group flex h-full flex-col overflow-hidden rounded-md border border-zinc-800 bg-zinc-950 transition-all duration-300 hover:-translate-y-1 hover:border-red-900 hover:shadow-[0_10px_40px_-15px_rgba(220,38,38,0.5)]"
        >
          <figure className="relative aspect-square w-full overflow-hidden bg-zinc-900 m-0">
            {league.logoUrl ? (
              <Image
                src={league.logoUrl}
                alt={league.logoAlt}
                fill
                className="object-cover transition-all duration-700 ease-in-out group-hover:scale-105 group-hover:opacity-90 grayscale group-hover:grayscale-0"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-zinc-900">
                <span className="font-mono text-xs uppercase tracking-widest text-zinc-700">No Logo</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent" />
          </figure>

          <div className="relative z-10 -mt-20 flex flex-1 flex-col p-6 pt-0">
            <h2 className="mb-1 line-clamp-2 text-3xl font-black tracking-tighter text-white drop-shadow-md transition-colors group-hover:text-red-500">
              {league.name}
            </h2>

            <p className="mb-5 text-xs font-bold uppercase tracking-widest text-red-500 line-clamp-1">
              {league.country || "Unknown country"}
              {league.yearEstablished ? ` • est. ${league.yearEstablished}` : ""}
            </p>

            <div className="mt-auto flex flex-col gap-1.5 opacity-80 transition-opacity group-hover:opacity-100">
              {league.founder ? (
                <p className="text-sm text-zinc-300">
                  <span className="mr-2 text-xs font-bold tracking-wider text-zinc-600">FOUNDER</span>
                  {league.founder}
                </p>
              ) : null}
              {league.slug ? (
                <p className="line-clamp-1 text-sm text-zinc-300 font-mono">
                  <span className="mr-2 text-xs font-bold tracking-wider text-zinc-600">PATH</span>
                  /leagues/{league.slug}
                </p>
              ) : null}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export default function LeaguesPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-zinc-950 font-sans text-zinc-100 selection:bg-red-900 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-16 md:py-24">
        <header className="mb-16 md:mb-24 flex flex-col items-center text-center">
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-black uppercase tracking-tighter text-white mb-6">
            The <span className="text-red-600 block sm:inline">Leagues</span>
          </h1>
          <p className="max-w-2xl text-lg md:text-xl text-zinc-400">
            Explore the organizations and leagues shaping the battle rap ecosystem.
          </p>
        </header>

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
          <LeaguesGrid />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
