"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, X, ExternalLink, AppStarIcon } from "@/components/ui/icons";
import { cn, getStorageUrl } from "@/lib/utils";

export interface LightboxItem {
  src?: string | null;
  public_url?: string | null;
  storage_path?: string | null;
  alt?: string | null;
  alt_text?: string | null;
  title?: string | null;
  caption?: string | null;
  credit?: string | null;
  sourceUrl?: string | null;
  source_url?: string | null;
  isMain?: boolean | null;
  is_main?: boolean | null;
}

export interface ImageLightboxProps {
  images: (string | LightboxItem)[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  initialIndex?: number;
  showThumbnails?: boolean;
  className?: string;
}

export function normalizeLightboxItem(item: string | LightboxItem | any): {
  url: string;
  alt: string;
  caption?: string;
  credit?: string;
  sourceUrl?: string;
  isMain?: boolean;
} {
  if (typeof item === "string") {
    return {
      url: item,
      alt: "Image",
    };
  }

  const url = item?.storage_path
    ? getStorageUrl(item.storage_path)
    : (item?.src || item?.public_url || "");

  const alt = item?.alt || item?.alt_text || item?.caption || item?.title || "Image";
  const caption = item?.caption || item?.title;
  const credit = item?.credit;
  const sourceUrl = item?.sourceUrl || item?.source_url;
  const isMain = Boolean(item?.isMain ?? item?.is_main);

  return { url, alt, caption, credit, sourceUrl, isMain };
}

export function useLightbox(initialIndex = 0) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  const openLightbox = useCallback((index = 0) => {
    setCurrentIndex(index);
    setIsOpen(true);
  }, []);

  const closeLightbox = useCallback(() => {
    setIsOpen(false);
  }, []);

  return {
    isOpen,
    setIsOpen,
    currentIndex,
    setCurrentIndex,
    openLightbox,
    closeLightbox,
  };
}

export function ImageLightbox({
  images = [],
  isOpen,
  onOpenChange,
  initialIndex = 0,
  showThumbnails = true,
  className,
}: ImageLightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(initialIndex);
    }
  }, [isOpen, initialIndex]);

  const items = images.map(normalizeLightboxItem).filter((item) => !!item.url);
  const total = items.length;

  const nextImage = useCallback(() => {
    if (total <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % total);
  }, [total]);

  const prevImage = useCallback(() => {
    if (total <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen || total <= 1) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        nextImage();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prevImage();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, total, nextImage, prevImage]);

  if (!isOpen || total === 0) return null;

  const currentItem = items[currentIndex] || items[0];
  const hasMetadata = Boolean(
    currentItem?.caption || currentItem?.credit || currentItem?.sourceUrl || currentItem?.isMain
  );
  const hasSidebar = hasMetadata || (showThumbnails && total > 1);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "sm:max-w-[95vw] md:max-w-[92vw] lg:max-w-[88vw] xl:max-w-[1360px] w-[95vw] h-[88vh] md:h-[90vh] max-h-[92vh] p-0 overflow-hidden bg-neutral-950/95 border border-neutral-800 text-white shadow-2xl backdrop-blur-2xl rounded-none outline-none flex flex-col md:flex-row",
          className
        )}
      >
        {/* Hidden Accessibility Title */}
        <DialogTitle className="sr-only">
          {currentItem?.caption || currentItem?.alt || "Image Lightbox"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Full screen image viewer and metadata details.
        </DialogDescription>

        {/* Main Stage Image Area */}
        <div className="relative flex-1 h-full bg-black/90 flex items-center justify-center p-4 md:p-8 select-none min-h-[300px] overflow-hidden rounded-none">
          {/* Top-Left Image Counter */}
          {total > 1 && (
            <div className="absolute top-4 left-4 z-20 text-[11px] font-mono tracking-widest text-neutral-400/70 font-medium select-none pointer-events-none drop-shadow-sm">
              {currentIndex + 1} / {total}
            </div>
          )}

          {/* Standalone Minimalist Close Button when No Sidebar is rendered */}
          {!hasSidebar && (
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="absolute top-4 right-4 z-30 rounded-none h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white shrink-0 border border-neutral-800 bg-neutral-900/80 backdrop-blur-md"
              aria-label="Close"
            >
              <X className="size-5" />
            </button>
          )}

          <img
            src={currentItem.url}
            alt={currentItem.alt}
            className="max-h-[75vh] md:max-h-[84vh] w-auto max-w-full object-contain transition-all duration-200 drop-shadow-2xl rounded-none"
          />

          {/* Left / Right Navigation Arrows with Minimalist Ghost Style */}
          {total > 1 && (
            <>
              <button
                type="button"
                onClick={prevImage}
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-none h-11 w-11 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800/80 text-neutral-400 hover:text-white shrink-0"
                aria-label="Previous image"
              >
                <ChevronLeft className="size-6" />
              </button>
              <button
                type="button"
                onClick={nextImage}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-none h-11 w-11 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800/80 text-neutral-400 hover:text-white shrink-0"
                aria-label="Next image"
              >
                <ChevronRight className="size-6" />
              </button>
            </>
          )}
        </div>

        {/* Sidebar for Metadata & Thumbnails */}
        {hasSidebar && (
          <div className="w-full md:w-72 lg:w-80 shrink-0 p-3 md:p-4 flex flex-col justify-between border-t md:border-t-0 md:border-l border-neutral-800/80 bg-neutral-950/90 backdrop-blur-xl overflow-y-auto max-h-[35vh] md:max-h-full rounded-none">
            <div className="space-y-4">
              {/* Header with Main Badge (if applicable) on Left and Close Button on Right */}
              <div className="flex items-center justify-between gap-3 min-h-[36px]">
                <div>
                  {currentItem?.isMain && (
                    <span className="text-[10px] font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-none border border-amber-400/20 flex items-center gap-1">
                      <AppStarIcon className="w-2.5 h-2.5 fill-current" />
                      Main
                    </span>
                  )}
                </div>

                {/* Close Button matching Admin Battle Sheet */}
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="rounded-none h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white shrink-0 -mr-1"
                  aria-label="Close"
                >
                  <X className="size-5" />
                </button>
              </div>

              {/* Caption / Title */}
              {currentItem?.caption && (
                <h3 className="text-sm md:text-base font-bold text-white leading-snug">
                  {currentItem.caption}
                </h3>
              )}

              {/* Metadata Fields */}
              {(currentItem?.credit || currentItem?.sourceUrl) && (
                <div className="space-y-3 text-xs text-neutral-300 pt-1">
                  {currentItem?.credit && (
                    <div>
                      <span className="text-[9px] uppercase font-bold tracking-wider text-neutral-500 block">
                        Credit
                      </span>
                      <span className="font-medium text-neutral-200">{currentItem.credit}</span>
                    </div>
                  )}

                  {currentItem?.sourceUrl && (
                    <div>
                      <span className="text-[9px] uppercase font-bold tracking-wider text-neutral-500 block">
                        Source
                      </span>
                      <a
                        href={currentItem.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:text-blue-300 font-medium inline-flex items-center gap-1 mt-0.5 truncate max-w-full text-xs"
                      >
                        <span className="truncate">{currentItem.sourceUrl.replace(/^https?:\/\//, "")}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Thumbnails Strip */}
            {showThumbnails && total > 1 && (
              <div className="pt-4 mt-4 md:mt-6">
                <span className="text-[9px] uppercase font-bold tracking-wider text-neutral-500 block mb-2">
                  All Images ({total})
                </span>
                <div className="flex gap-2 overflow-x-auto pb-1 items-center [scrollbar-width:none]">
                  {items.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={cn(
                        "relative h-14 w-auto max-w-[80px] rounded-none overflow-hidden shrink-0 border transition-all bg-black/60 flex items-center justify-center p-0.5",
                        idx === currentIndex
                          ? "border-amber-400 shadow-md shadow-amber-500/20 opacity-100"
                          : "border-neutral-800 opacity-50 hover:opacity-100"
                      )}
                    >
                      <img
                        src={item.url}
                        alt=""
                        className="h-full w-auto max-w-full object-contain rounded-none"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
