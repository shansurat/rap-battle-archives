"use client";

import { useState } from "react";
import Link from "next/link";
import { Image as ImageIcon, Maximize } from "@/components/ui/icons";
import {
  ImageLightbox,
  type LightboxItem,
} from "@/components/ui/image-lightbox";
import { cn } from "@/lib/utils";
import type { EventPosterGalleryItem } from "../types";

interface EventPostersTabProps {
  posters: EventPosterGalleryItem[];
  eventName: string;
}

export function EventPostersTab({ posters, eventName }: EventPostersTabProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  if (posters.length === 0) {
    return (
      <div className="px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
        <div className="flex flex-col items-center justify-center p-12 border border-border/50 bg-card/40 rounded-none text-center">
          <ImageIcon className="w-7 h-7 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-bold uppercase tracking-wider text-foreground">
            No Posters Archived Yet
          </p>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            Event and matchup posters for {eventName} will appear here once
            uploaded.
          </p>
        </div>
      </div>
    );
  }

  const lightboxItems: LightboxItem[] = posters.map((p) => ({
    src: p.url,
    alt: p.alt,
    caption: p.caption || eventName,
    credit: p.credit,
    sourceUrl: p.sourceUrl,
    isMain: Boolean(p.isMain),
  }));

  const openAt = (index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  return (
    <div
      data-testid="event-posters-tab"
      className="flex flex-col gap-4 px-4 sm:px-8 md:px-0 pt-6 md:pt-0 pb-8"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
          Poster Gallery
        </h2>
        <span className="text-[10px] font-mono tabular-nums text-muted-foreground/75">
          {posters.length} {posters.length === 1 ? "poster" : "posters"}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 items-start">
        {posters.map((poster, idx) => (
          <div
            key={poster.id}
            data-testid="event-poster-card"
            className="flex flex-col gap-2 min-w-0"
          >
            <button
              type="button"
              onClick={() => openAt(idx)}
              aria-label={`Inspect ${poster.caption || poster.alt}`}
              className={cn(
                "relative block w-full bg-neutral-950 border rounded-none overflow-hidden group cursor-zoom-in text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground",
                poster.isMain
                  ? "border-amber-500/45 hover:border-amber-400/80"
                  : "border-border/60 hover:border-foreground/50"
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={poster.url}
                alt={poster.alt}
                className="w-full h-auto block transition-transform duration-300 group-hover:scale-[1.02]"
              />
              <span className="pointer-events-none absolute top-2 left-2 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-black/80 text-neutral-200 border border-white/10 rounded-none">
                {poster.badgeLabel}
              </span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 right-2 w-6 h-6 bg-black/75 border border-white/15 text-white/85 flex items-center justify-center rounded-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
              >
                <Maximize className="w-3 h-3" />
              </span>
            </button>

            <div className="flex flex-col gap-0.5 min-w-0">
              {poster.battleSlug ? (
                <Link
                  href={`/battle/${poster.battleSlug}`}
                  className="text-xs font-bold text-foreground hover:text-muted-foreground transition-colors truncate"
                >
                  {poster.caption || poster.alt}
                </Link>
              ) : poster.daySlug ? (
                <Link
                  href={`/event/${poster.daySlug}`}
                  className="text-xs font-bold text-foreground hover:text-muted-foreground transition-colors truncate"
                >
                  {poster.caption || poster.alt}
                </Link>
              ) : (
                <p className="text-xs font-bold text-foreground truncate">
                  {poster.caption || poster.alt}
                </p>
              )}
              {poster.credit && (
                <p className="text-[10px] text-muted-foreground truncate">
                  Credit: {poster.credit}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      <ImageLightbox
        images={lightboxItems}
        isOpen={lightboxOpen}
        onOpenChange={setLightboxOpen}
        initialIndex={lightboxIndex}
      />
    </div>
  );
}
