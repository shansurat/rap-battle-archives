"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArchivePosterTooltip } from "@/components/archive";
import { cn } from "@/lib/utils";
import { formatOrganizersLabel } from "@/lib/utils/event-organizers";
import type { MappedEvent } from "./data";
import { formatEventDates } from "./event-card-compact";

type PosterFitMode = "wide" | "tall" | "cover";

export function EventCardPoster({
  event,
  dense = false,
  nowMs,
}: {
  event: MappedEvent;
  dense?: boolean;
  nowMs?: number;
}) {
  const [fitMode, setFitMode] = useState<PosterFitMode>("wide");
  const referenceNow = nowMs ?? Date.now();
  const hasPoster = Boolean(event.posterUrl);
  const isUpcoming = Boolean((event.endDateMs || event.dateMs) > referenceNow);
  const isTournament = Boolean(event.hasTournament);

  const posterSizes = dense
    ? "(max-width: 640px) 33vw, (max-width: 1024px) 25vw, (max-width: 1280px) 17vw, 13vw"
    : "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw";

  const orgLabel =
    event.organizations.length > 0
      ? formatOrganizersLabel(event.organizations)
      : event.organizationName || "";

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (!naturalWidth || !naturalHeight) return;
    const ratio = naturalWidth / naturalHeight;
    if (ratio >= 0.68 && ratio <= 0.92) {
      setFitMode("cover");
    } else if (ratio < 0.68) {
      setFitMode("tall");
    } else {
      setFitMode("wide");
    }
  };

  const posterBorderClass = isUpcoming
    ? "border-amber-500/40 group-hover:border-amber-400/80"
    : isTournament
      ? "border-purple-500/40 group-hover:border-purple-400/80"
      : "border-neutral-800 group-hover:border-neutral-500";

  const posterRingClass = isUpcoming
    ? "ring-amber-500/15 group-hover:ring-amber-400/30"
    : isTournament
      ? "ring-purple-500/15 group-hover:ring-purple-400/30"
      : "ring-white/5 group-hover:ring-white/20";

  const dateLabel = formatEventDates(
    event.eventDates,
    event.date,
    event.endDate,
    event.yearInt
  );

  return (
    <article className="relative w-full aspect-[4/5] flex flex-col bg-background rounded-none overflow-hidden transform-gpu">
      {hasPoster && event.posterUrl ? (
        <>
          {/* Ambient saturated poster backdrop + edge vignette (hidden once near-4:5 snaps to full cover) */}
          {fitMode !== "cover" && (
            <>
              <Image
                src={event.posterUrl}
                alt=""
                aria-hidden="true"
                data-testid="event-poster-backdrop"
                fill
                sizes={posterSizes}
                className="object-cover scale-125 blur-2xl saturate-150 brightness-[0.3] pointer-events-none select-none"
              />
              <div
                aria-hidden="true"
                data-testid="event-poster-vignette"
                className={cn(
                  "absolute inset-0 pointer-events-none",
                  fitMode === "tall"
                    ? "bg-gradient-to-r from-background via-background/15 to-background"
                    : "bg-gradient-to-b from-background via-background/15 to-background"
                )}
              />
            </>
          )}

          {/* Main poster link + Pulso tooltip anchored strictly to the actual poster bounds */}
          {fitMode === "cover" ? (
            <ArchivePosterTooltip label={event.eventName} meta={dateLabel}>
              <Link
                href={`/event/${event.slug}`}
                aria-label={event.eventName}
                data-testid="event-poster-frame"
                data-fit-mode="cover"
                className={cn(
                  "group relative z-10 block w-full h-full border rounded-none overflow-hidden transition-colors duration-300 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70",
                  posterBorderClass
                )}
              >
                <Image
                  src={event.posterUrl}
                  alt={event.posterAlt || event.eventName}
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
              <ArchivePosterTooltip label={event.eventName} meta={dateLabel}>
                <Link
                  href={`/event/${event.slug}`}
                  aria-label={event.eventName}
                  data-testid="event-poster-frame"
                  data-fit-mode={fitMode}
                  className={cn(
                    "group relative block border rounded-none overflow-hidden transition-colors duration-300 shadow-[0_10px_24px_rgba(0,0,0,0.85)] focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70",
                    fitMode === "tall" ? "h-full" : "w-full",
                    posterBorderClass
                  )}
                >
                  <Image
                    src={event.posterUrl}
                    alt={event.posterAlt || event.eventName}
                    width={800}
                    height={1000}
                    sizes={posterSizes}
                    onLoad={handleImageLoad}
                    className={cn(
                      "block transition-[filter] duration-300 ease-out group-hover:brightness-110",
                      fitMode === "tall" ? "h-full w-auto" : "w-full h-auto"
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
        <ArchivePosterTooltip label={event.eventName} meta={dateLabel}>
          <Link
            href={`/event/${event.slug}`}
            aria-label={event.eventName}
            data-testid="event-poster-fallback"
            className={cn(
              "group relative w-full h-full flex flex-col items-center justify-center text-center bg-black border rounded-none transition-colors duration-300 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70",
              posterBorderClass,
              dense ? "p-2" : "p-3"
            )}
          >
            {event.logoUrl && (
              <div
                className={cn(
                  "relative shrink-0 opacity-75 group-hover:opacity-100 transition-opacity",
                  dense ? "w-10 h-10 mb-2" : "w-14 h-14 mb-3"
                )}
              >
                <Image
                  src={event.logoUrl}
                  alt={event.logoAlt || event.eventName}
                  fill
                  sizes={dense ? "40px" : "56px"}
                  className="object-contain"
                />
              </div>
            )}
            <h2
              className={cn(
                "font-bold text-neutral-300 break-words overflow-hidden line-clamp-3 leading-tight",
                dense ? "text-[10px] sm:text-xs" : "text-xs sm:text-sm"
              )}
            >
              {event.eventName}
            </h2>
            {!dense && orgLabel && (
              <span className="mt-1.5 text-[9px] font-bold uppercase tracking-widest text-neutral-500 truncate max-w-full">
                {orgLabel}
              </span>
            )}
            {event.yearInt && (
              <span
                className={cn(
                  "font-bold text-neutral-600",
                  dense ? "mt-1.5 text-[9px]" : "mt-2 text-[10px]"
                )}
              >
                {event.yearInt}
              </span>
            )}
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
