"use client";

import { useState } from "react";
import { BattlePosterItem } from "@/app/battle/[slug]/components/types";
import { ChevronLeft, ChevronRight, Maximize, Image as ImageIcon } from "@/components/ui/icons";
import { cn, getStorageUrl } from "@/lib/utils";
import { ImageLightbox, LightboxItem } from "@/components/ui/image-lightbox";

export interface BattlePosterLightboxProps {
  posters: BattlePosterItem[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  initialIndex?: number;
}

export function BattlePosterLightbox({
  posters = [],
  isOpen,
  onOpenChange,
  initialIndex = 0,
}: BattlePosterLightboxProps) {
  const images: LightboxItem[] = posters.map((p) => ({
    src: p.storage_path ? getStorageUrl(p.storage_path) : p.public_url,
    alt: p.alt_text || p.caption || "Battle Poster",
    caption: p.caption,
    credit: p.credit,
    sourceUrl: p.source_url,
    isMain: p.is_main,
  }));

  return (
    <ImageLightbox
      images={images}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      initialIndex={initialIndex}
    />
  );
}

interface BattlePosterGalleryProps {
  posters: BattlePosterItem[];
  fallbackThumbnail?: string | null;
  className?: string;
}

export function BattlePosterGallery({
  posters = [],
  fallbackThumbnail,
  className,
}: BattlePosterGalleryProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  if (!posters || posters.length === 0) {
    if (!fallbackThumbnail) {
      return (
        <div className={cn("relative w-full aspect-[4/5] bg-card border rounded-none flex items-center justify-center text-muted-foreground", className)}>
          <ImageIcon className="size-10 opacity-30" />
        </div>
      );
    }

    return (
      <div className={cn("relative w-full bg-card border rounded-none overflow-hidden shadow-2xl z-20", className)}>
        <img src={fallbackThumbnail} alt="Battle Thumbnail" className="w-full h-auto block" />
      </div>
    );
  }

  const currentPoster = posters[currentIndex] || posters[0];
  const posterUrl = currentPoster?.storage_path
    ? getStorageUrl(currentPoster.storage_path)
    : (currentPoster?.public_url || fallbackThumbnail);

  const nextPoster = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev + 1) % posters.length);
  };

  const prevPoster = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev - 1 + posters.length) % posters.length);
  };

  return (
    <>
      <div
        className={cn(
          "group relative w-full bg-card border rounded-none overflow-hidden shadow-2xl z-20 cursor-pointer select-none",
          className
        )}
        onClick={() => setIsLightboxOpen(true)}
      >
        {/* Main Poster Image */}
        {posterUrl ? (
          <img
            src={posterUrl}
            alt={currentPoster?.alt_text || currentPoster?.caption || "Battle Poster"}
            className="w-full h-auto block transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full aspect-[4/5] flex items-center justify-center text-muted-foreground">
            <ImageIcon className="size-10 opacity-30" />
          </div>
        )}

        {/* Multi-Poster Navigation Controls */}
        {posters.length > 1 && (
          <>
            {/* Prev / Next Click Buttons */}
            <div className="absolute inset-y-0 left-0 flex items-center p-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={prevPoster}
                className="w-7 h-7 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center backdrop-blur-sm transition-transform active:scale-95 shadow-md"
                aria-label="Previous poster"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
            <div className="absolute inset-y-0 right-0 flex items-center p-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={nextPoster}
                className="w-7 h-7 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center backdrop-blur-sm transition-transform active:scale-95 shadow-md"
                aria-label="Next poster"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Pagination Pill */}
            <div className="absolute bottom-2 right-2 bg-black/75 backdrop-blur-md text-[10px] font-mono text-white/90 font-semibold px-2 py-0.5 rounded-full border border-white/10 shadow-lg">
              {currentIndex + 1} / {posters.length}
            </div>

            {/* Thumbnail dots */}
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-black/60 backdrop-blur-sm px-2 py-1 rounded-full border border-white/10">
              {posters.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentIndex(idx);
                  }}
                  className={cn(
                    "w-1.5 h-1.5 rounded-full transition-all",
                    idx === currentIndex
                      ? "bg-amber-400 w-3.5"
                      : "bg-white/40 hover:bg-white/70"
                  )}
                />
              ))}
            </div>
          </>
        )}

        {/* Hover overlay hint */}
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/70 text-white/80 p-1 rounded backdrop-blur-sm">
          <Maximize className="w-3.5 h-3.5" />
        </div>
      </div>

      <BattlePosterLightbox
        posters={posters}
        isOpen={isLightboxOpen}
        onOpenChange={setIsLightboxOpen}
        initialIndex={currentIndex}
      />
    </>
  );
}
