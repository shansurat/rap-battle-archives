"use client";

import Image from "next/image";
import Link from "next/link";
import { Layers } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import type { EventSeriesEdition } from "../types";

interface EventSeriesTabProps {
  seriesName: string | null;
  editions: EventSeriesEdition[];
}

export function EventSeriesTab({ seriesName, editions }: EventSeriesTabProps) {
  if (editions.length < 2) {
    return null;
  }

  const totalSeriesBattles = editions.reduce(
    (sum, e) => sum + e.battlesCount,
    0
  );
  const years = editions
    .map((e) => e.year)
    .filter((y): y is number => typeof y === "number" && y > 0);
  const minYear = years.length > 0 ? Math.min(...years) : null;
  const maxYear = years.length > 0 ? Math.max(...years) : null;
  const spanLabel =
    minYear && maxYear
      ? minYear === maxYear
        ? String(minYear)
        : `${minYear}–${maxYear}`
      : null;

  return (
    <div
      data-testid="event-series-tab"
      className="flex flex-col gap-4 px-4 sm:px-8 md:px-0 pt-6 md:pt-0 pb-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers
            aria-hidden="true"
            className="w-3.5 h-3.5 text-muted-foreground"
          />
          <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
            {seriesName ? `${seriesName} Series` : "Event Series"}
          </h2>
        </div>

        <div className="flex items-center gap-2 text-[10px] font-mono text-muted-foreground/75 tabular-nums">
          <span>{editions.length} editions</span>
          {spanLabel && (
            <>
              <span className="text-muted-foreground/40">·</span>
              <span>{spanLabel}</span>
            </>
          )}
          {totalSeriesBattles > 0 && (
            <>
              <span className="text-muted-foreground/40">·</span>
              <span>{totalSeriesBattles.toLocaleString()} battles</span>
            </>
          )}
        </div>
      </div>

      <div
        data-testid="event-series-list"
        className="flex flex-col border border-border/50 divide-y divide-border/40 bg-card/30 rounded-none"
      >
        {editions.map((edition) => {
          const locationText = [edition.venueName, edition.city]
            .filter(Boolean)
            .join(", ");

          return (
            <Link
              key={edition.id}
              href={`/event/${edition.slug}`}
              aria-current={edition.isCurrent ? "page" : undefined}
              data-current-edition={edition.isCurrent ? "true" : undefined}
              className={cn(
                "group flex items-center justify-between gap-3 sm:gap-4 px-3.5 py-3 border-l-2 transition-colors",
                edition.isCurrent
                  ? "border-l-amber-400/80 bg-amber-500/[0.045] hover:bg-amber-500/[0.08]"
                  : "border-l-transparent hover:bg-card/80"
              )}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="w-7 text-[11px] font-mono font-bold text-muted-foreground/70 tabular-nums shrink-0">
                  #{edition.editionNumber}
                </span>

                {edition.posterUrl && (
                  <div className="relative w-7 h-9 rounded-none overflow-hidden shrink-0 border border-border/50 bg-neutral-950">
                    <Image
                      src={edition.posterUrl}
                      alt={edition.eventName}
                      fill
                      sizes="28px"
                      className="object-cover"
                    />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        "text-sm font-bold truncate",
                        edition.isCurrent
                          ? "text-foreground"
                          : "text-foreground/90 group-hover:text-white"
                      )}
                    >
                      {edition.eventName}
                    </span>
                    {edition.isCurrent && (
                      <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.12em] text-amber-400 leading-none shrink-0">
                        <span
                          aria-hidden="true"
                          className="inline-block w-1.5 h-1.5 rounded-none bg-amber-400 shrink-0"
                        />
                        <span>Current</span>
                      </span>
                    )}
                    {edition.childDaysCount > 1 && (
                      <span className="hidden sm:inline px-1.5 py-0.5 text-[9px] font-mono text-muted-foreground bg-muted/40 border border-border/40 rounded-none shrink-0">
                        {edition.childDaysCount} days
                      </span>
                    )}
                  </div>

                  {locationText && (
                    <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                      {locationText}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0 text-[11px] text-muted-foreground tabular-nums">
                {edition.battlesCount > 0 && (
                  <span className="font-mono text-neutral-300 font-semibold">
                    {edition.battlesCount}{" "}
                    <span className="hidden sm:inline font-normal text-muted-foreground">
                      {edition.battlesCount === 1 ? "battle" : "battles"}
                    </span>
                  </span>
                )}
                <span className="font-mono text-[11px] text-right min-w-[78px]">
                  {edition.formattedDate || edition.year || "—"}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
