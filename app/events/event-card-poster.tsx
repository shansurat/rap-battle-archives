"use client";

import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { formatOrganizersLabel } from "@/lib/utils/event-organizers";
import type { MappedEvent } from "./data";

export function EventCardPoster({
  event,
  dense = false,
  nowMs,
}: {
  event: MappedEvent;
  dense?: boolean;
  nowMs?: number;
}) {
  const referenceNow = nowMs ?? Date.now();
  const hasPoster = Boolean(event.posterUrl);
  const isUpcoming = Boolean(event.dateMs && event.dateMs > referenceNow);

  const posterSizes = dense
    ? "(max-width: 640px) 33vw, (max-width: 1024px) 25vw, (max-width: 1280px) 17vw, 13vw"
    : "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw";

  const orgLabel =
    event.organizations.length > 0
      ? formatOrganizersLabel(event.organizations)
      : event.organizationName || "";

  return (
    <Link
      href={`/event/${event.slug}`}
      title={event.eventName}
      className="block group h-full"
    >
      <article
        className={cn(
          "group relative w-full aspect-[4/5] flex flex-col bg-neutral-900 border rounded-none overflow-hidden transition-all duration-300 transform-gpu",
          isUpcoming
            ? "border-amber-500/40 hover:border-amber-400/80"
            : "border-neutral-800 hover:border-neutral-500"
        )}
      >
        {hasPoster && event.posterUrl ? (
          <Image
            src={event.posterUrl}
            alt={event.posterAlt || event.eventName}
            fill
            sizes={posterSizes}
            className="absolute inset-0 w-full h-full object-cover transition-all duration-300 ease-out group-hover:brightness-110"
          />
        ) : (
          <div
            data-testid="event-poster-fallback"
            className={cn(
              "absolute inset-0 flex flex-col items-center justify-center text-center bg-black",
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
          </div>
        )}

        {/* Subtle inner ring overlay */}
        <div
          className={cn(
            "absolute inset-0 pointer-events-none ring-1 ring-inset transition-all duration-300",
            isUpcoming
              ? "ring-amber-500/15 group-hover:ring-amber-400/30"
              : "ring-white/5 group-hover:ring-white/20"
          )}
        />
      </article>
    </Link>
  );
}
