"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArchivePosterTooltip } from "@/components/archive";
import { cn } from "@/lib/utils";
import type { MappedLeague } from "./data";
import {
  formatOperatingStatusLabel,
  isInactiveLeague,
} from "./filter-leagues";

function buildGridTooltipMeta(league: MappedLeague): string | null {
  const parts: string[] = [];

  if (league.yearEstablished) {
    parts.push(`Est. ${league.yearEstablished}`);
  } else if (league.battlesCount > 0) {
    parts.push(
      `${league.battlesCount.toLocaleString("en-US")} ${league.battlesCount === 1 ? "battle" : "battles"}`
    );
  }
  if (isInactiveLeague(league)) {
    parts.push(formatOperatingStatusLabel(league.operatingStatus));
  }

  return parts.length > 0 ? parts.join(" · ") : null;
}

export function LeagueCardGrid({ league }: { league: MappedLeague }) {
  const [logoFit, setLogoFit] = useState<"cover" | "contain">("cover");
  const initial = (league.name || "?").charAt(0).toUpperCase();
  const tooltipMeta = buildGridTooltipMeta(league);
  const logoSizes =
    "(max-width: 640px) 33vw, (max-width: 1024px) 25vw, (max-width: 1280px) 20vw, 17vw";

  const handleLogoLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (!naturalWidth || !naturalHeight) return;
    const ratio = naturalWidth / naturalHeight;
    setLogoFit(ratio >= 0.85 && ratio <= 1.18 ? "cover" : "contain");
  };

  return (
    <article
      data-testid="league-grid-card"
      className="relative w-full aspect-square bg-neutral-950 rounded-none overflow-hidden transform-gpu"
    >
      <ArchivePosterTooltip label={league.name} meta={tooltipMeta}>
        {league.logoUrl ? (
          <Link
            href={`/league/${league.slug}`}
            aria-label={league.name}
            data-testid="league-grid-frame"
            data-fit-mode={logoFit}
            className="group relative block w-full h-full border border-neutral-900 hover:border-neutral-500 rounded-none overflow-hidden transition-colors duration-300 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70"
          >
            {logoFit === "contain" && (
              <>
                <Image
                  src={league.logoUrl}
                  alt=""
                  aria-hidden="true"
                  data-testid="league-grid-backdrop"
                  fill
                  sizes={logoSizes}
                  className="object-cover scale-125 blur-2xl saturate-150 brightness-[0.3] pointer-events-none select-none"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-black/45 pointer-events-none"
                />
              </>
            )}

            <Image
              src={league.logoUrl}
              alt={league.logoAlt || league.name}
              fill
              sizes={logoSizes}
              onLoad={handleLogoLoad}
              className={cn(
                "relative z-10 transition-all duration-300 ease-out group-hover:brightness-110",
                logoFit === "contain"
                  ? "object-contain p-3"
                  : "object-cover group-hover:scale-[1.03]"
              )}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 z-20 pointer-events-none ring-1 ring-inset ring-white/5 group-hover:ring-white/20 transition-all duration-300"
            />
          </Link>
        ) : (
          <Link
            href={`/league/${league.slug}`}
            aria-label={league.name}
            data-testid="league-grid-fallback"
            className="group relative w-full h-full flex flex-col items-center justify-center gap-1.5 px-3 py-3 text-center bg-black border border-neutral-900 hover:border-neutral-500 rounded-none transition-colors duration-300 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70"
          >
            <span className="font-black text-3xl sm:text-4xl tracking-tighter text-neutral-700 group-hover:text-neutral-400 transition-colors select-none leading-none">
              {initial}
            </span>
            <h2 className="font-bold text-[11px] sm:text-xs text-neutral-200 line-clamp-2 leading-tight">
              {league.name}
            </h2>
            {(league.yearEstablished || league.country) && (
              <span className="text-[9px] font-bold uppercase tracking-widest text-neutral-500 truncate max-w-full">
                {league.yearEstablished
                  ? `Est. ${league.yearEstablished}`
                  : league.country}
              </span>
            )}
          </Link>
        )}
      </ArchivePosterTooltip>
    </article>
  );
}
