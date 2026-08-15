"use client";

import { BattleData } from "./types";
import { getStorageUrl } from "@/lib/utils";
import { Image as ImageIcon } from "@/components/ui/icons";
import { ImageLightbox, useLightbox, LightboxItem } from "@/components/ui/image-lightbox";

interface PostersTabProps {
  battle: BattleData;
}

export function PostersTab({ battle }: PostersTabProps) {
  const { isOpen, openLightbox, setIsOpen, currentIndex } = useLightbox(0);

  const posters = (battle.posters && battle.posters.length > 0)
    ? battle.posters
    : battle.poster
    ? [{
        public_url: battle.poster.public_url,
        storage_path: battle.poster.storage_path,
        alt_text: battle.poster.alt_text,
        caption: battle.poster.caption,
        credit: battle.poster.credit,
        source_url: battle.poster.source_url,
        is_main: true,
        sort_order: 0,
      }]
    : [];

  const lightboxItems: LightboxItem[] = posters.map((p) => ({
    src: p.storage_path ? getStorageUrl(p.storage_path) : p.public_url,
    alt: p.alt_text || p.caption || "Battle Poster",
    caption: p.caption,
    credit: p.credit,
    sourceUrl: p.source_url,
    isMain: p.is_main,
  }));

  if (posters.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center bg-card/40 rounded-none border border-border/40 my-6">
        <ImageIcon className="w-10 h-10 text-muted-foreground/30 mb-3" />
        <span className="text-sm font-bold text-foreground">No Posters Available</span>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm">
          No official flyers or promotional posters have been archived for this battle yet.
        </p>
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      {/* Minimalist Poster Gallery with Uniform Height */}
      <div className="flex flex-wrap gap-4 sm:gap-6 items-start">
        {posters.map((poster, idx) => {
          const url = poster.storage_path ? getStorageUrl(poster.storage_path) : poster.public_url;
          return (
            <div
              key={idx}
              onClick={() => openLightbox(idx)}
              className="group relative h-[280px] sm:h-[360px] md:h-[420px] w-auto max-w-full shrink-0 cursor-pointer select-none overflow-hidden rounded-none shadow-xl border border-border/40 transition-all duration-300 hover:scale-[1.02] hover:border-neutral-500 hover:shadow-2xl active:scale-[0.99] flex items-center justify-center bg-black/40"
            >
              {url ? (
                <img
                  src={url}
                  alt={poster.alt_text || poster.caption || `Poster ${idx + 1}`}
                  className="h-full w-auto max-w-full object-contain block"
                />
              ) : (
                <div className="w-48 h-full bg-card flex items-center justify-center text-muted-foreground/40">
                  <ImageIcon className="w-8 h-8" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Standardized Image Lightbox */}
      <ImageLightbox
        images={lightboxItems}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        initialIndex={currentIndex}
      />
    </div>
  );
}
