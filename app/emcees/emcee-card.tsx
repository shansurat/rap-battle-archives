import Link from "next/link";
import Image from "next/image";
import { Scale } from "lucide-react";
import { Swords, Trophy, PlayIcon, WinIcon, LossIcon } from "@/components/ui/icons";

function formatViews(count: number) {
  if (count >= 1000000) {
    return (count / 1000000).toFixed(1) + 'M';
  }
  if (count >= 1000) {
    return (count / 1000).toFixed(1) + 'K';
  }
  return count.toString();
}

export function EmceeCard({ emcee, showWinLoss = false }: { emcee: any; showWinLoss?: boolean }) {
  const crewNames = emcee.crews ? emcee.crews.map((c: any) => c.name) : [];

  return (
    <Link
      href={emcee.slug ? `/emcee/${emcee.slug}` : `#`}
      className="group block h-full outline-none"
    >
      <article className="relative aspect-[4/5] overflow-hidden rounded-none border border-border bg-card transition-all duration-300 ease-in-out hover:border-primary transform-gpu">
        <figure className="absolute inset-0 m-0 bg-muted">
          {emcee.avatarUrl ? (
            <Image
              src={emcee.avatarUrl}
              alt={emcee.avatarAlt || emcee.stageName}
              fill
              className="object-cover grayscale transition-all duration-500 ease-out group-hover:grayscale-0 group-hover:scale-105"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-muted">
              <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">No Image</span>
            </div>
          )}
        </figure>
        
        {/* Stronger gradient for text readability without solid blocks */}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-transparent opacity-90 transition-opacity duration-300 group-hover:opacity-100" />

        <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col p-4 sm:p-5">
          <div className="flex flex-col gap-1.5 transition-transform duration-300 ease-out transform-gpu group-hover:-translate-y-1">
            <div className="space-y-0.5">
              <h2 className="text-xl sm:text-2xl font-black tracking-tighter text-white line-clamp-2 leading-tight drop-shadow-md">
                {emcee.stageName}
              </h2>

              {crewNames.length > 0 && (
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-neutral-300 line-clamp-1 drop-shadow-sm">
                  {crewNames.join(" • ")}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-neutral-300 mt-0.5">
              {showWinLoss ? (
                <>
                  {(emcee.wins || 0) > 0 && (
                    <div className="flex items-center gap-1.5 text-white" title="Wins">
                      <WinIcon variant="lineal" className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      <span className="text-xs sm:text-sm font-bold font-mono">{emcee.wins}</span>
                    </div>
                  )}
                  {(emcee.losses || 0) > 0 && (
                    <div className="flex items-center gap-1.5" title="Losses">
                      <LossIcon variant="lineal" className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      <span className="text-xs sm:text-sm font-bold font-mono">{emcee.losses}</span>
                    </div>
                  )}
                  {(emcee.tournamentsWon || 0) > 0 && (
                    <div className="flex items-center gap-1.5 text-white" title="Tournaments won">
                      <Trophy solid={false} className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-500" />
                      <span className="text-xs sm:text-sm font-bold font-mono">{emcee.tournamentsWon}</span>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {(emcee.battlesCount || 0) > 0 && (
                    <div className="flex items-center gap-1.5 text-white" title="Battles">
                      <Swords solid={false} className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      <span className="text-xs sm:text-sm font-bold font-mono">{emcee.battlesCount}</span>
                    </div>
                  )}

                  {(emcee.tournamentsCount || 0) > 0 && (
                    <div className="flex items-center gap-1.5" title="Tournaments joined">
                      <Trophy solid={false} className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      <span className="text-xs sm:text-sm font-bold font-mono">{emcee.tournamentsCount}</span>
                    </div>
                  )}

                  {(emcee.tournamentsWon || 0) > 0 && (
                    <div className="flex items-center gap-1.5 text-white" title="Tournaments won">
                      <Trophy solid={false} className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-500" />
                      <span className="text-xs sm:text-sm font-bold font-mono">{emcee.tournamentsWon}</span>
                    </div>
                  )}
                </>
              )}

              {(emcee.totalViews || 0) > 0 && (
                <div className="flex items-center gap-1.5 text-white" title="Total Views">
                  <PlayIcon variant="lineal" className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span className="text-xs sm:text-sm font-bold font-mono">{formatViews(emcee.totalViews)}</span>
                </div>
              )}
            </div>

            {emcee.aliases && emcee.aliases.length > 0 && (
              <p className="line-clamp-1 text-[11px] text-neutral-400 mt-1">
                <span className="font-bold text-neutral-500 mr-1.5 text-[9px] tracking-wider">AKA</span>
                {emcee.aliases.join(", ")}
              </p>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
