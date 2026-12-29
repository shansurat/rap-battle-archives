"use client";

import { Image as ImageIcon, Maximize } from "@/components/ui/icons";
import {
  ImageLightbox,
  useLightbox,
  type LightboxItem,
} from "@/components/ui/image-lightbox";
import { cn } from "@/lib/utils";
import type { BattlePosterAsset } from "../types";

interface PostersTabProps {
  posters: BattlePosterAsset[];
  matchupLabel: string;
}

export function PostersTab({ posters, matchupLabel }: PostersTabProps) {
  const { isOpen, openLightbox, setIsOpen, currentIndex } = useLightbox(0);

  const lightboxItems: LightboxItem[] = posters.map((p) => ({
    src: p.url,
    alt: p.alt || matchupLabel,
    caption: p.caption || matchupLabel,
    credit: p.credit,
    sourceUrl: p.sourceUrl,
    isMain: p.isMain,
  }));

  if (posters.length === 0) {
    return (
      <div className="px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
        <div className="flex flex-col items-center justify-center p-12 text-center bg-card/40 rounded-none border border-border/50">
          <ImageIcon className="w-8 h-8 text-muted-foreground/30 mb-3" />
          <span className="text-sm font-bold uppercase tracking-wider text-foreground">
            No Posters Available
          </span>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            No official flyers or promotional posters have been archived for
            this battle yet.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="battle-posters-tab"
      className="flex flex-col gap-4 px-4 sm:px-8 md:px-0 pt-6 md:pt-0 pb-8"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
          Official Posters
        </h2>
        <span className="text-[10px] font-mono tabular-nums text-muted-foreground/75">
          {posters.length} {posters.length === 1 ? "poster" : "posters"}
        </span>
      </div>

      {/* Natural-aspect-ratio poster gallery — zero cropping */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
        {posters.map((poster, idx) => (
          <div key={poster.id} className="flex flex-col gap-2 min-w-0">
            <button
              type="button"
              onClick={() => openLightbox(idx)}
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
                alt={poster.alt || `Poster ${idx + 1}`}
                className="w-full h-auto block transition-transform duration-300 group-hover:scale-[1.02]"
              />
              {poster.isMain && (
                <span className="pointer-events-none absolute top-2 left-2 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-black/80 text-amber-400 border border-amber-500/30 rounded-none">
                  Main
                </span>
              )}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 right-2 w-6 h-6 bg-black/75 border border-white/15 text-white/85 flex items-center justify-center rounded-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
              >
                <Maximize className="w-3 h-3" />
              </span>
            </button>

            {(poster.caption || poster.credit) && (
              <div className="flex flex-col gap-0.5 min-w-0">
                {poster.caption && (
                  <p className="text-xs font-bold text-foreground truncate">
                    {poster.caption}
                  </p>
                )}
                {poster.credit && (
                  <p className="text-[10px] text-muted-foreground truncate">
                    Credit: {poster.credit}
                  </p>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <ImageLightbox
        images={lightboxItems}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        initialIndex={currentIndex}
      />
    </div>
  );
}
