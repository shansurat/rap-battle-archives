import Link from "next/link";
import Image from "next/image";
import { Swords, Trophy } from "lucide-react";

export function EmceeCardCompact({ emcee }: { emcee: any }) {
  const crewNames = emcee.crews ? emcee.crews.map((c: any) => c.name) : [];

  return (
    <Link
      href={emcee.slug ? `/emcee/${emcee.slug}` : `#`}
      className="group block h-full outline-none"
    >
      <article className="relative aspect-square overflow-hidden rounded-md border border-zinc-900 bg-zinc-950 transition-all duration-300 hover:border-red-900/50 group-hover:-translate-y-0.5 group-focus-visible:ring-2 group-focus-visible:ring-red-500 transform-gpu">
        <figure className="absolute inset-0 m-0 bg-zinc-900">
          {emcee.avatarUrl ? (
            <Image
              src={emcee.avatarUrl}
              alt={emcee.avatarAlt || emcee.stageName}
              fill
              className="object-cover grayscale transition-all duration-500 group-hover:grayscale-0 group-hover:scale-105"
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1536px) 20vw, 16vw"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-zinc-900">
              <span className="font-mono text-[8px] uppercase tracking-widest text-zinc-700">No IMG</span>
            </div>
          )}
        </figure>
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/55 to-transparent" />

        <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col gap-1 p-2.5">
          <h2 className="text-sm font-bold tracking-tight text-white transition-colors group-hover:text-red-500 line-clamp-2 leading-tight">
            {emcee.stageName}
          </h2>

          {crewNames.length > 0 && (
            <p className="text-[9px] font-bold uppercase tracking-wider text-red-500 line-clamp-1">
              {crewNames.join(" • ")}
            </p>
          )}

          <div className="flex items-center gap-2 text-zinc-300">
            {(emcee.battlesCount || 0) > 0 && (
              <div className="flex items-center gap-1" title="Battles">
                <Swords className="h-3 w-3" />
                <span className="text-[10px] font-bold font-mono">{emcee.battlesCount}</span>
              </div>
            )}
            {(emcee.tournamentsCount || 0) > 0 && (
              <div className="flex items-center gap-1" title="Tournaments joined">
                <Trophy className="h-3 w-3" />
                <span className="text-[10px] font-bold font-mono">{emcee.tournamentsCount}</span>
              </div>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
