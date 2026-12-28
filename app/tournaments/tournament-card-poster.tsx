"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArchivePosterTooltip } from "@/components/archive";
import { Trophy } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import type { MappedTournament } from "./data";
import { isOngoingTournament } from "./filter-tournaments";

type BannerFitMode = "cover" | "narrow" | "ultra-wide";

function buildPosterTooltipMeta(
  tournament: MappedTournament,
  isOngoing: boolean
): ReactNode {
  if (tournament.championNames) {
    return (
      <span className="inline-flex items-center gap-1">
        <Trophy
          solid
          aria-hidden="true"
          className="w-3 h-3 text-amber-400 shrink-0"
        />
        <span>{tournament.championNames}</span>
      </span>
    );
  }
  if (isOngoing) {
    return "Ongoing";
  }
  if (
    tournament.yearInt &&
    !tournament.name.includes(String(tournament.yearInt))
  ) {
    return String(tournament.yearInt);
  }
  return tournament.organizationName || null;
}

export function TournamentCardPoster({
  tournament,
  currentYear,
}: {
  tournament: MappedTournament;
  currentYear?: number;
}) {
  const [fitMode, setFitMode] = useState<BannerFitMode>("cover");
  const hasPoster = Boolean(tournament.posterUrl);
  const isOngoing = isOngoingTournament(tournament, currentYear);

  const posterSizes =
    "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw";

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (!naturalWidth || !naturalHeight) return;
    const ratio = naturalWidth / naturalHeight;
    if (ratio >= 1.82 && ratio <= 2.18) {
      setFitMode("cover");
    } else if (ratio < 1.82) {
      setFitMode("narrow");
    } else {
      setFitMode("ultra-wide");
    }
  };

  const posterBorderClass = isOngoing
    ? "border-amber-500/40 group-hover:border-amber-400/80"
    : "border-neutral-800 group-hover:border-neutral-500";

  const posterRingClass = isOngoing
    ? "ring-amber-500/15 group-hover:ring-amber-400/30"
    : "ring-white/5 group-hover:ring-white/20";

  const tooltipMeta = buildPosterTooltipMeta(tournament, isOngoing);

  return (
    <article className="relative w-full aspect-[2/1] flex flex-col bg-background rounded-none overflow-hidden transform-gpu">
      {hasPoster && tournament.posterUrl ? (
        <>
          {/* Ambient saturated backdrop + directional vignette for non-2:1 posters */}
          {fitMode !== "cover" && (
            <>
              <Image
                src={tournament.posterUrl}
                alt=""
                aria-hidden="true"
                data-testid="tournament-poster-backdrop"
                fill
                sizes={posterSizes}
                className="object-cover scale-125 blur-2xl saturate-150 brightness-[0.3] pointer-events-none select-none"
              />
              <div
                aria-hidden="true"
                data-testid="tournament-poster-vignette"
                className={cn(
                  "absolute inset-0 pointer-events-none",
                  fitMode === "narrow"
                    ? "bg-gradient-to-r from-background via-background/15 to-background"
                    : "bg-gradient-to-b from-background via-background/15 to-background"
                )}
              />
            </>
          )}

          {/* Main poster link + Pulso tooltip anchored strictly to the actual poster bounds */}
          {fitMode === "cover" ? (
            <ArchivePosterTooltip label={tournament.name} meta={tooltipMeta}>
              <Link
                href={`/tournament/${tournament.slug}`}
                aria-label={tournament.name}
                data-testid="tournament-poster-frame"
                data-fit-mode="cover"
                className={cn(
                  "group relative z-10 block w-full h-full border rounded-none overflow-hidden transition-colors duration-300 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70",
                  posterBorderClass
                )}
              >
                <Image
                  src={tournament.posterUrl}
                  alt={tournament.posterAlt || tournament.name}
                  fill
                  sizes={posterSizes}
                  onLoad={handleImageLoad}
                  className="object-cover transition-[filter] duration-300 ease-out group-hover:brightness-110"
                />
                <div
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-0 pointer-events-none ring-1 ring-inset transition-all duration-300",
                    posterRingClass
                  )}
                />
              </Link>
            </ArchivePosterTooltip>
          ) : (
            <div className="absolute inset-0 z-10 flex items-center justify-center">
              <ArchivePosterTooltip label={tournament.name} meta={tooltipMeta}>
                <Link
                  href={`/tournament/${tournament.slug}`}
                  aria-label={tournament.name}
                  data-testid="tournament-poster-frame"
                  data-fit-mode={fitMode}
                  className={cn(
                    "group relative block border rounded-none overflow-hidden transition-colors duration-300 shadow-[0_10px_24px_rgba(0,0,0,0.85)] focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70",
                    fitMode === "narrow" ? "h-full" : "w-full",
                    posterBorderClass
                  )}
                >
                  <Image
                    src={tournament.posterUrl}
                    alt={tournament.posterAlt || tournament.name}
                    width={1200}
                    height={600}
                    sizes={posterSizes}
                    onLoad={handleImageLoad}
                    className={cn(
                      "block transition-[filter] duration-300 ease-out group-hover:brightness-110",
                      fitMode === "narrow" ? "h-full w-auto" : "w-full h-auto"
                    )}
                  />
                  <div
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-0 pointer-events-none ring-1 ring-inset transition-all duration-300",
                      posterRingClass
                    )}
                  />
                </Link>
              </ArchivePosterTooltip>
            </div>
          )}
        </>
      ) : (
        <ArchivePosterTooltip label={tournament.name} meta={tooltipMeta}>
          <Link
            href={`/tournament/${tournament.slug}`}
            aria-label={tournament.name}
            data-testid="tournament-poster-fallback"
            className={cn(
              "group relative w-full h-full flex items-center justify-center gap-3 px-4 py-3 text-left bg-black border rounded-none transition-colors duration-300 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70",
              posterBorderClass
            )}
          >
            {tournament.logoUrl ? (
              <div className="relative w-12 h-12 sm:w-14 sm:h-14 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
                <Image
                  src={tournament.logoUrl}
                  alt={tournament.logoAlt || tournament.name}
                  fill
                  sizes="56px"
                  className="object-contain"
                />
              </div>
            ) : (
              <Trophy
                aria-hidden="true"
                className="w-7 h-7 shrink-0 text-neutral-700 group-hover:text-neutral-500 transition-colors"
              />
            )}
            <div className="min-w-0 flex flex-col gap-0.5">
              <h2 className="font-bold text-xs sm:text-sm text-neutral-200 line-clamp-2 leading-tight">
                {tournament.name}
              </h2>
              {tournament.organizationName && (
                <span className="text-[9px] font-bold uppercase tracking-widest text-neutral-500 truncate">
                  {tournament.organizationName}
                </span>
              )}
              {(tournament.championNames || tournament.yearInt) && (
                <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-neutral-400">
                  {tournament.championNames && (
                    <span className="inline-flex items-center gap-1 font-medium text-neutral-300 truncate">
                      <Trophy
                        solid
                        aria-hidden="true"
                        className="w-2.5 h-2.5 text-amber-400 shrink-0"
                      />
                      <span className="truncate">
                        {tournament.championNames}
                      </span>
                    </span>
                  )}
                  {tournament.championNames && tournament.yearInt && (
                    <span
                      aria-hidden="true"
                      className="w-1 h-1 rounded-none bg-neutral-700 shrink-0"
                    />
                  )}
                  {tournament.yearInt && (
                    <span className="font-bold text-neutral-500 tabular-nums shrink-0">
                      {tournament.yearInt}
                    </span>
                  )}
                </div>
              )}
            </div>
            <div
              aria-hidden="true"
              className={cn(
                "absolute inset-0 pointer-events-none ring-1 ring-inset transition-all duration-300",
                posterRingClass
              )}
            />
          </Link>
        </ArchivePosterTooltip>
      )}
    </article>
  );
}
