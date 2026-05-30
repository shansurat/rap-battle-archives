import Link from "next/link";
import Image from "next/image";
import { Swords, MapPin, Users } from "lucide-react";

export function EmceeCardCompact({ emcee }: { emcee: any }) {
  const crewNames = emcee.crews ? emcee.crews.map((c: any) => c.name) : [];

  return (
    <Link
      href={emcee.slug ? `/emcee/${emcee.slug}` : `#`}
      className="group block h-full outline-none"
    >
      <article className="flex h-full items-center gap-4 overflow-hidden rounded-md border border-zinc-900 bg-zinc-950 p-3 transition-all duration-300 hover:border-red-900/50 hover:bg-zinc-900/50 group-focus-visible:ring-2 group-focus-visible:ring-red-500 transform-gpu">
        <figure className="relative aspect-square w-16 shrink-0 overflow-hidden rounded-md bg-zinc-900 m-0 transform-gpu">
          {emcee.avatarUrl ? (
            <Image
              src={emcee.avatarUrl}
              alt={emcee.avatarAlt || emcee.stageName}
              fill
              className="object-cover grayscale transition-all duration-500 group-hover:grayscale-0 group-hover:scale-110"
              sizes="64px"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-zinc-900">
              <span className="font-mono text-[8px] uppercase tracking-widest text-zinc-700">No IMG</span>
            </div>
          )}
        </figure>

        <div className="flex flex-1 flex-col min-w-0 justify-center gap-0.5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-base font-bold tracking-tight text-white transition-colors group-hover:text-red-500 line-clamp-2 leading-tight">
              {emcee.stageName}
            </h2>
            <div className="flex shrink-0 items-center gap-1 text-zinc-500 pt-0.5" title="Battles">
              <Swords className="h-3 w-3" />
              <span className="text-[10px] font-bold font-mono">{emcee.battlesCount || 0}</span>
            </div>
          </div>

          <div className="flex flex-col gap-0.5 -mt-0.5">
            {crewNames.length > 0 && (
              <div className="flex items-center gap-1.5 min-w-0">
                <Users className="h-3 w-3 text-red-900 shrink-0" />
                <p className="text-[10px] font-bold uppercase tracking-wider text-red-600 truncate">
                  {crewNames.join(" • ")}
                </p>
              </div>
            )}
            
            {emcee.hometown && (
              <div className="flex max-h-0 items-center gap-1.5 min-w-0 overflow-hidden opacity-0 translate-y-1 transition-all duration-300 ease-out group-hover:max-h-6 group-hover:opacity-100 group-hover:translate-y-0">
                <MapPin className="h-3 w-3 text-zinc-700 shrink-0" />
                <p className="text-[10px] font-medium text-zinc-400 truncate">
                  {emcee.hometown}
                </p>
              </div>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
