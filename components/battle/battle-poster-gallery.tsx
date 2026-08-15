"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { BattlePosterItem } from "@/app/battle/[slug]/components/types";
import { ChevronLeft, ChevronRight, Maximize, X, ExternalLink, Image as ImageIcon } from "@/components/ui/icons";
import { cn, getStorageUrl } from "@/lib/utils";
import { Dialog, DialogContent } from "@/components/ui/dialog";

interface BattlePosterLightboxProps {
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
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(initialIndex);
    }
  }, [isOpen, initialIndex]);

  if (!posters || posters.length === 0) return null;

  const currentPoster = posters[currentIndex] || posters[0];
  const posterUrl = currentPoster?.storage_path
    ? getStorageUrl(currentPoster.storage_path)
    : currentPoster?.public_url;

  const nextPoster = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev + 1) % posters.length);
  };

  const prevPoster = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev - 1 + posters.length) % posters.length);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden bg-neutral-950/95 border-neutral-800 text-white shadow-2xl backdrop-blur-xl">
        <div className="flex flex-col md:flex-row max-h-[85vh]">
          {/* Left: Interactive Image View */}
          <div className="relative flex-1 bg-black/80 flex items-center justify-center p-4 min-h-[360px] md:min-h-[500px]">
            {posterUrl && (
              <img
                src={posterUrl}
                alt={currentPoster?.alt_text || currentPoster?.caption || "Battle Poster"}
                className="max-h-[75vh] w-auto max-w-full object-contain rounded"
              />
            )}

            {posters.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevPoster}
                  className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center border border-white/10 backdrop-blur-sm transition-transform active:scale-95"
                  aria-label="Previous poster"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={nextPoster}
                  className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center border border-white/10 backdrop-blur-sm transition-transform active:scale-95"
                  aria-label="Next poster"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}
          </div>

          {/* Right: Metadata & Thumbnails List */}
          <div className="w-full md:w-80 p-6 flex flex-col justify-between border-t md:border-t-0 md:border-l border-neutral-800 bg-neutral-900/60 overflow-y-auto">
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-widest text-neutral-400">
                    Poster {currentIndex + 1} of {posters.length}
                  </span>
                  {currentPoster?.is_main && (
                    <span className="text-[10px] font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20">
                      Main Poster
                    </span>
                  )}
                </div>

                {currentPoster?.caption && (
                  <h3 className="text-base font-bold text-white mt-1.5 leading-snug">
                    {currentPoster.caption}
                  </h3>
                )}
              </div>

              {/* Metadata Details */}
              <div className="space-y-3 text-xs text-neutral-300 border-t border-neutral-800 pt-4">
                {currentPoster?.credit && (
                  <div>
                    <span className="text-[10px] uppercase font-bold text-neutral-500 block">Credit</span>
                    <span className="font-medium text-neutral-200">{currentPoster.credit}</span>
                  </div>
                )}

                {currentPoster?.source_url && (
                  <div>
                    <span className="text-[10px] uppercase font-bold text-neutral-500 block">Source</span>
                    <a
                      href={currentPoster.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-400 hover:text-blue-300 font-medium inline-flex items-center gap-1 mt-0.5 truncate max-w-full"
                    >
                      <span className="truncate">{currentPoster.source_url.replace(/^https?:\/\//, '')}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>
                )}

                {currentPoster?.alt_text && (
                  <div>
                    <span className="text-[10px] uppercase font-bold text-neutral-500 block">Alt Text</span>
                    <span className="text-neutral-400 italic text-[11px]">{currentPoster.alt_text}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Thumbnails grid in correct aspect ratio */}
            {posters.length > 1 && (
              <div className="border-t border-neutral-800 pt-4 mt-6">
                <span className="text-[10px] uppercase font-bold text-neutral-500 block mb-2">All Posters</span>
                <div className="flex gap-2 overflow-x-auto pb-1 items-center">
                  {posters.map((p, idx) => {
                    const thumbUrl = p.storage_path ? getStorageUrl(p.storage_path) : p.public_url;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        className={cn(
                          "relative h-16 w-auto max-w-[90px] rounded overflow-hidden shrink-0 border-2 transition-all bg-black/60 flex items-center justify-center p-0.5",
                          idx === currentIndex
                            ? "border-amber-400 scale-105"
                            : "border-transparent opacity-60 hover:opacity-100"
                        )}
                      >
                        <img src={thumbUrl} alt="" className="h-full w-auto max-w-full object-contain rounded-sm" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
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

        {/* Multi-Poster Navigation Controls (Only shown if > 1 poster) */}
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
