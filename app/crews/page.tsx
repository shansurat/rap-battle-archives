import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import Image from "next/image";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";

async function CrewsGrid() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("crews")
    .select(`
      id,
      name,
      slug,
      region,
      country,
      description,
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

  const crews = (data || []).map((row: any) => {
    const logo = Array.isArray(row.logo_image) ? row.logo_image[0] : row.logo_image;
    return {
      id: row.id,
      name: row.name || "Unnamed crew",
      slug: row.slug || null,
      region: row.region || null,
      country: row.country || null,
      description: row.description || null,
      logoUrl: logo?.public_url || null,
      logoAlt: logo?.alt_text || row.name || "Crew logo",
    };
  });

  if (crews.length === 0) {
    return (
      <div className="flex h-64 w-full flex-col items-center justify-center rounded-none border border-neutral-800 bg-neutral-900/40 text-neutral-500">
        <p className="text-xl font-bold uppercase tracking-wider text-neutral-400">No crews yet</p>
        <p className="mt-2 text-sm">No crews have been published yet.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {crews.map((crew) => (
        <article
          key={crew.id}
          className="group flex h-full flex-col overflow-hidden rounded-none border border-neutral-800 bg-black transition-all duration-300 hover:border-neutral-700"
        >
          <figure className="relative aspect-square w-full overflow-hidden bg-neutral-900 m-0">
            {crew.logoUrl ? (
              <Image
                src={crew.logoUrl}
                alt={crew.logoAlt}
                fill
                className="object-cover transition-all duration-300 ease-in-out group-hover:opacity-90 grayscale group-hover:grayscale-0"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-neutral-900">
                <span className="font-mono text-xs uppercase tracking-widest text-neutral-700">No Logo</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/40 to-transparent" />
          </figure>

          <div className="relative z-10 -mt-20 flex flex-1 flex-col p-6 pt-0">
            <h2 className="mb-1 line-clamp-2 text-3xl font-black tracking-tighter text-white transition-colors group-hover:text-neutral-300">
              {crew.name}
            </h2>

            <p className="mb-5 text-xs font-bold uppercase tracking-widest text-neutral-300 line-clamp-1">
              {[crew.region, crew.country].filter(Boolean).join(" • ") || "Unknown location"}
            </p>

            <div className="mt-auto flex flex-col gap-1.5 opacity-80 transition-opacity group-hover:opacity-100">
              {crew.description ? (
                <p className="line-clamp-2 text-sm text-neutral-300">
                  <span className="mr-2 text-xs font-bold tracking-wider text-neutral-600">ABOUT</span>
                  {crew.description}
                </p>
              ) : null}
              {crew.slug ? (
                <p className="line-clamp-1 text-sm text-neutral-300 font-mono">
                  <span className="mr-2 text-xs font-bold tracking-wider text-neutral-600">PATH</span>
                  /crews/{crew.slug}
                </p>
              ) : null}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export default function CrewsPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-black font-sans text-neutral-100 selection:bg-neutral-800 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="mb-10 md:mb-14 text-center mt-2 md:mt-4">
          <h1 className="text-xl md:text-[26px] font-normal text-neutral-300 tracking-wide font-sans">
            The Crews — <span className="text-neutral-400">the teams, camps, and collectives that built their names in the pit.</span>
          </h1>
        </div>

        <Suspense fallback={<LoadingState message="Loading..." />}>
          <CrewsGrid />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
