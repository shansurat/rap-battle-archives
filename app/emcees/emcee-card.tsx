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
      <article className="flex h-full flex-col overflow-hidden rounded-none border border-border bg-card transition-all duration-200 ease-in-out group-hover:border-primary group- transform-gpu">
        <figure className="relative aspect-[2/3] w-full overflow-hidden rounded-none bg-muted m-0 transform-gpu">
          {emcee.avatarUrl ? (
            <Image
              src={emcee.avatarUrl}
              alt={emcee.avatarAlt || emcee.stageName}
              fill
              className="object-cover transition-all duration-200 ease-in-out group-hover:opacity-90 grayscale group-hover:grayscale-0"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-muted">
              <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">No Image</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-card via-card/40 to-transparent" />
        </figure>

        <div className="relative z-10 -mt-24 flex flex-1 flex-col p-6 pt-0">
          <div className="mt-auto flex flex-col gap-2 opacity-80 transition-opacity group-hover:opacity-100">
            <div className="space-y-0.5">
              <h2 className="text-xl sm:text-3xl font-black tracking-tighter text-foreground transition-colors group-hover:text-primary/80 line-clamp-2">
                {emcee.stageName}
              </h2>

              {crewNames.length > 0 && (
                <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-muted-foreground line-clamp-1">
                  {crewNames.join(" • ")}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-muted-foreground">
              {showWinLoss ? (
                <>
                  {(emcee.wins || 0) > 0 && (
                    <div className="flex items-center gap-1.5 text-foreground" title="Wins">
                      <WinIcon variant="lineal" className="h-4 w-4" />
                      <span className="text-xs sm:text-sm font-bold font-mono">{emcee.wins}</span>
                    </div>
                  )}
                  {(emcee.losses || 0) > 0 && (
                    <div className="flex items-center gap-1.5" title="Losses">
                      <LossIcon variant="lineal" className="h-4 w-4" />
                      <span className="text-xs sm:text-sm font-bold font-mono">{emcee.losses}</span>
                    </div>
                  )}
                  {(emcee.draws || 0) > 0 && (
                    <div className="flex items-center gap-1.5 text-neutral-400" title="Draws">
                      <Scale className="h-4 w-4" />
                      <span className="text-xs sm:text-sm font-bold font-mono">{emcee.draws}</span>
                    </div>
                  )}
                  {(emcee.tournamentsWon || 0) > 0 && (
                    <div className="flex items-center gap-1.5 text-foreground" title="Tournaments won">
                      <Trophy solid={false} className="h-4 w-4 text-amber-500" />
                      <span className="text-xs sm:text-sm font-bold font-mono">{emcee.tournamentsWon}</span>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {(emcee.battlesCount || 0) > 0 && (
                    <div className="flex items-center gap-1.5" title="Battles">
                      <Swords solid={false} className="h-4 w-4" />
                      <span className="text-xs sm:text-sm font-bold font-mono">{emcee.battlesCount}</span>
                    </div>
                  )}

                  {(emcee.tournamentsCount || 0) > 0 && (
                    <div className="flex items-center gap-1.5" title="Tournaments joined">
                      <Trophy solid={false} className="h-4 w-4" />
                      <span className="text-xs sm:text-sm font-bold font-mono">{emcee.tournamentsCount}</span>
                    </div>
                  )}

                  {(emcee.tournamentsWon || 0) > 0 && (
                    <div className="flex items-center gap-1.5 text-foreground" title="Tournaments won">
                      <Trophy solid={false} className="h-4 w-4 text-amber-500" />
                      <span className="text-xs sm:text-sm font-bold font-mono">{emcee.tournamentsWon}</span>
                    </div>
                  )}
                </>
              )}

              {(emcee.totalViews || 0) > 0 && (
                <div className="flex items-center gap-1.5" title="Total Views">
                  <PlayIcon variant="lineal" className="h-4 w-4" />
                  <span className="text-xs sm:text-sm font-bold font-mono">{formatViews(emcee.totalViews)}</span>
                </div>
              )}

              {emcee.aliases && emcee.aliases.length > 0 && (
                <p className="line-clamp-1 text-sm text-muted-foreground">
                  <span className="font-bold text-muted-foreground/60 mr-2 text-xs tracking-wider">AKA</span>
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
