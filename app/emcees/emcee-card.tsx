import Link from "next/link";
import Image from "next/image";
import { Swords, Calendar, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmceeCard({ emcee }: { emcee: any }) {
  const crewNames = emcee.crews ? emcee.crews.map((c: any) => c.name) : [];
  
  return (
    <Link
      href={emcee.slug ? `/emcee/${emcee.slug}` : `#`}
      className="group block h-full outline-none"
    >
      <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-800 bg-zinc-950 transition-all duration-300 group-hover:-translate-y-1 group-hover:border-red-900 group-hover:shadow-[0_10px_40px_-15px_rgba(220,38,38,0.5)] group-focus-visible:ring-2 group-focus-visible:ring-red-500 transform-gpu">
        <figure className="relative aspect-square w-full overflow-hidden rounded-t-md bg-zinc-900 m-0 transform-gpu">
          {emcee.avatarUrl ? (
            <Image
              src={emcee.avatarUrl}
              alt={emcee.avatarAlt || emcee.stageName}
              fill
              className="object-cover transition-all duration-700 ease-in-out group-hover:scale-105 group-hover:opacity-90 grayscale group-hover:grayscale-0"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-zinc-900">
              <span className="font-mono text-xs uppercase tracking-widest text-zinc-700">No Image</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent" />
        </figure>

        <div className="relative z-10 -mt-20 flex flex-1 flex-col p-6 pt-0">
          <h2 className="mb-1 text-3xl font-black tracking-tighter text-white drop-shadow-md transition-colors group-hover:text-red-500 line-clamp-2">
            {emcee.stageName}
          </h2>

          {crewNames.length > 0 && (
            <p className="mb-4 text-xs font-bold uppercase tracking-widest text-red-500 line-clamp-1">
              {crewNames.join(" • ")}
            </p>
          )}

          <div className="mt-auto flex flex-col gap-4 opacity-80 transition-opacity group-hover:opacity-100">
            <div className="flex flex-wrap items-center gap-4 text-zinc-400">
              <div className="flex items-center gap-1.5" title="Battles">
                <Swords className="h-4 w-4" />
                <span className="text-sm font-bold font-mono">{emcee.battlesCount || 0}</span>
              </div>
              <div className="flex items-center gap-1.5" title="Events">
                <Calendar className="h-4 w-4" />
                <span className="text-sm font-bold font-mono">{emcee.eventsCount || 0}</span>
              </div>
              <div className="flex items-center gap-1.5" title="Tournaments">
                <Trophy className="h-4 w-4" />
                <span className="text-sm font-bold font-mono">{emcee.tournamentsCount || 0}</span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              {emcee.hometown && (
                <p className="text-sm text-zinc-300">
                  <span className="font-bold text-zinc-600 mr-2 text-xs tracking-wider">FROM</span>
                  {emcee.hometown}
                </p>
              )}
              {emcee.aliases && emcee.aliases.length > 0 && (
                <p className="line-clamp-1 text-sm text-zinc-300">
                  <span className="font-bold text-zinc-600 mr-2 text-xs tracking-wider">AKA</span>
                  {emcee.aliases.join(", ")}
                </p>
              )}
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}
