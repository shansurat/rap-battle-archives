"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { useInView } from "react-intersection-observer";
import { fetchCrewsPage } from "./actions";
import { Loader2 } from "lucide-react";

interface CrewItem {
  id: string;
  name: string;
  slug: string | null;
  region: string | null;
  country: string | null;
  description: string | null;
  logoUrl: string | null;
  logoAlt: string;
}

export function CrewsListClient({ initialCrews, initialCount }: { initialCrews: CrewItem[], initialCount: number }) {
  const [crews, setCrews] = useState<CrewItem[]>(initialCrews);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(initialCrews.length < initialCount);
  const [isLoading, setIsLoading] = useState(false);

  const { ref, inView } = useInView({
    threshold: 0,
    rootMargin: '100px',
  });

  const loadMore = useCallback(async () => {
    if (isLoading || !hasMore) return;
    
    setIsLoading(true);
    try {
      const nextPage = page + 1;
      const { crews: newCrews } = await fetchCrewsPage(nextPage, 12);
      
      if (newCrews.length === 0) {
        setHasMore(false);
      } else {
        setCrews(prev => [...prev, ...newCrews]);
        setPage(nextPage);
        if (newCrews.length < 12) {
          setHasMore(false);
        }
      }
    } catch (error) {
      console.error("Failed to load more crews:", error);
    } finally {
      setIsLoading(false);
    }
  }, [page, hasMore, isLoading]);

  useEffect(() => {
    if (inView) {
      loadMore();
    }
  }, [inView, loadMore]);

  if (crews.length === 0) {
    return (
      <div className="flex h-64 w-full flex-col items-center justify-center rounded-none border border-neutral-800 bg-neutral-900/40 text-neutral-500">
        <p className="text-xl font-bold uppercase tracking-wider text-neutral-400">No crews yet</p>
        <p className="mt-2 text-sm">No crews have been published yet.</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {crews.map((crew) => {
          const wrapperClass = "group flex h-full flex-col overflow-hidden rounded-none border border-neutral-800 bg-black transition-all duration-300 hover:border-neutral-700";
          const innerContent = (
            <>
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
            </>
          );

          if (crew.slug) {
            return (
              <Link href={`/crew/${crew.slug}`} key={crew.id} className={wrapperClass}>
                {innerContent}
              </Link>
            );
          }

          return (
            <article key={crew.id} className={wrapperClass}>
              {innerContent}
            </article>
          );
        })}
      </div>
      
      {hasMore && (
        <div ref={ref} className="w-full flex justify-center py-12">
          {isLoading && <Loader2 className="w-6 h-6 text-neutral-500 animate-spin" />}
        </div>
      )}
    </>
  );
}
