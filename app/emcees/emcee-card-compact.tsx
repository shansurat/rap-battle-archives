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

export function EmceeCardCompact({ emcee, showWinLoss = false }: { emcee: any; showWinLoss?: boolean }) {
  const crewNames = emcee.crews ? emcee.crews.map((c: any) => c.name) : [];

  return (
    <Link
      href={emcee.slug ? `/emcee/${emcee.slug}` : `#`}
      className="group block h-full outline-none"
    >
      <article className="relative aspect-square overflow-hidden rounded-none border border-border bg-card transition-all duration-200 ease-in-out hover:border-primary group- transform-gpu">
        <figure className="absolute inset-0 m-0 bg-muted">
          {emcee.avatarUrl ? (
            <Image
              src={emcee.avatarUrl}
              alt={emcee.avatarAlt || emcee.stageName}
              fill
              className="object-cover grayscale transition-all duration-200 ease-in-out group-hover:grayscale-0"
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1536px) 20vw, 16vw"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-muted">
              <span className="font-mono text-[8px] uppercase tracking-widest text-muted-foreground">No IMG</span>
            </div>
          )}
        </figure>
        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/55 to-transparent" />

        <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col gap-1 p-2.5">
          <h2 className="text-sm font-bold tracking-tight text-foreground transition-colors group-hover:text-primary/80 line-clamp-2 leading-tight">
            {emcee.stageName}
          </h2>

          {crewNames.length > 0 && (
            <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground line-clamp-1">
              {crewNames.join(" • ")}
            </p>
          )}

          <div className="flex items-center gap-2 text-muted-foreground">
            {showWinLoss ? (
              <>
                {(emcee.wins || 0) > 0 && (
                  <div className="flex items-center gap-1 text-foreground" title="Wins">
                    <WinIcon variant="lineal" className="h-3 w-3" />
                    <span className="text-[10px] font-bold font-mono">{emcee.wins}</span>
                  </div>
                )}
                {(emcee.losses || 0) > 0 && (
                  <div className="flex items-center gap-1" title="Losses">
                    <LossIcon variant="lineal" className="h-3 w-3" />
                    <span className="text-[10px] font-bold font-mono">{emcee.losses}</span>
                  </div>
                )}
                {(emcee.draws || 0) > 0 && (
                  <div className="flex items-center gap-1 text-neutral-400" title="Draws">
                    <Scale className="h-3 w-3" />
                    <span className="text-[10px] font-bold font-mono">{emcee.draws}</span>
                  </div>
                )}
                {(emcee.tournamentsWon || 0) > 0 && (
                  <div className="flex items-center gap-1 text-foreground" title="Tournaments won">
                    <Trophy solid={false} className="h-3 w-3 text-amber-500" />
                    <span className="text-[10px] font-bold font-mono">{emcee.tournamentsWon}</span>
                  </div>
                )}
              </>
            ) : (
              <>
                {(emcee.battlesCount || 0) > 0 && (
                  <div className="flex items-center gap-1" title="Battles">
                    <Swords solid={false} className="h-3 w-3" />
                    <span className="text-[10px] font-bold font-mono">{emcee.battlesCount}</span>
                  </div>
                )}
                {(emcee.tournamentsCount || 0) > 0 && (
                  <div className="flex items-center gap-1" title="Tournaments joined">
                    <Trophy solid={false} className="h-3 w-3" />
                    <span className="text-[10px] font-bold font-mono">{emcee.tournamentsCount}</span>
                  </div>
                )}
                {(emcee.tournamentsWon || 0) > 0 && (
                  <div className="flex items-center gap-1 text-foreground" title="Tournaments won">
                    <Trophy solid={false} className="h-3 w-3 text-amber-500" />
                    <span className="text-[10px] font-bold font-mono">{emcee.tournamentsWon}</span>
                  </div>
                )}
              </>
            )}
            {(emcee.totalViews || 0) > 0 && (
              <div className="flex items-center gap-1" title="Total Views">
                <PlayIcon variant="lineal" className="h-3 w-3" />
                <span className="text-[10px] font-bold font-mono">{formatViews(emcee.totalViews)}</span>
              </div>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
