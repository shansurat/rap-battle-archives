"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  X,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PosterLightboxProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string | null;
  title?: string;
}

export function PosterLightbox({
  isOpen,
  onClose,
  imageUrl,
  title,
}: PosterLightboxProps) {
  const [mounted, setMounted] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Reset view to initial centered fit
  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Reset whenever lightbox is opened with a new image
  useEffect(() => {
    if (isOpen) {
      resetView();
    }
  }, [isOpen, imageUrl, resetView]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        setZoom((z) => Math.min(5, +(z + 0.25).toFixed(2)));
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)));
      } else if (e.key === "0" || e.key.toLowerCase() === "r") {
        e.preventDefault();
        resetView();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, resetView]);

  // Wheel zoom handler with smooth delta
  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const zoomStep = e.deltaY < 0 ? 0.2 : -0.2;
    setZoom((prevZoom) => {
      const nextZoom = Math.min(5, Math.max(0.5, +(prevZoom + zoomStep).toFixed(2)));
      return nextZoom;
    });
  }, []);

  // Dedicated Image Drag-to-Pan Handler (Window-based pointer tracking)
  const handleImagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only primary mouse button or touch
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.stopPropagation();

    const startX = e.clientX;
    const startY = e.clientY;
    const initialPanX = pan.x;
    const initialPanY = pan.y;

    setIsDragging(true);

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;
      setPan({
        x: initialPanX + deltaX,
        y: initialPanY + deltaY,
      });
    };

    const onPointerUp = () => {
      setIsDragging(false);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  };

  // Double click on image toggles between 1x and 2.5x zoom
  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (zoom <= 1.25) {
      setZoom(2.5);
    } else {
      resetView();
    }
  };

  if (!isOpen || !mounted || !imageUrl) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || "Event Poster Lightbox"}
      onWheel={handleWheel}
      className="fixed inset-0 z-[99999] pointer-events-auto overflow-hidden select-none touch-none"
    >
      {/* 1. Translucent Backdrop Overlay (Clicking anywhere outside image closes the lightbox) */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-md cursor-pointer pointer-events-auto transition-opacity"
        title="Click to close"
        aria-label="Close Lightbox"
      />

      {/* 2. Floating Top-Right Close Button (Minimalist, High Z-Index) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="absolute top-5 right-5 z-50 pointer-events-auto h-10 w-10 flex items-center justify-center bg-neutral-900/90 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-700/60 backdrop-blur-xl transition-all rounded-none shadow-2xl cursor-pointer"
        title="Close Lightbox (Esc)"
        aria-label="Close Lightbox"
      >
        <X size={18} />
      </button>

      {/* 3. Center Stage (Pointer-events none on wrapper so outside clicks pass to backdrop) */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-6 md:p-10">
        {/* Pannable / Scalable Image Container (Pointer-events auto only on image) */}
        <div
          onPointerDown={handleImagePointerDown}
          onDoubleClick={handleDoubleClick}
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: "center center",
            transition: isDragging ? "none" : "transform 0.12s cubic-bezier(0.2, 0, 0, 1)",
          }}
          className={cn(
            "pointer-events-auto relative max-w-full max-h-full flex items-center justify-center select-none will-change-transform",
            isDragging ? "cursor-grabbing" : "cursor-grab"
          )}
        >
          <img
            src={imageUrl}
            alt={title || "Event Poster"}
            draggable={false}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[72vh] max-w-[65vw] w-auto h-auto object-contain shadow-2xl select-none rounded-none border border-neutral-700/50 pointer-events-auto"
          />
        </div>
      </div>

      {/* 4. Floating Bottom HUD Toolbar (Minimalist Pill) */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-auto">
        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-900/80 border border-neutral-700/60 shadow-2xl backdrop-blur-xl text-neutral-300 rounded-none">
          {/* Zoom Out Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)));
            }}
            disabled={zoom <= 0.5}
            className="p-1.5 hover:bg-neutral-800 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent transition-colors rounded-none"
            title="Zoom Out (-)"
          >
            <ZoomOut size={15} />
          </button>

          {/* Zoom Percentage / Reset Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              resetView();
            }}
            className="font-mono text-xs font-semibold px-2 py-0.5 hover:bg-neutral-800 text-neutral-200 transition-colors w-14 text-center rounded-none"
            title="Click to Reset 100%"
          >
            {Math.round(zoom * 100)}%
          </button>

          {/* Zoom In Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoom((z) => Math.min(5, +(z + 0.25).toFixed(2)));
            }}
            disabled={zoom >= 5}
            className="p-1.5 hover:bg-neutral-800 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent transition-colors rounded-none"
            title="Zoom In (+)"
          >
            <ZoomIn size={15} />
          </button>

          <div className="h-4 w-px bg-neutral-700 mx-1" />

          {/* Reset to Fit Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              resetView();
            }}
            className="p-1.5 hover:bg-neutral-800 hover:text-white transition-colors rounded-none flex items-center gap-1 text-xs text-neutral-400"
            title="Reset View (R or 0)"
          >
            <RotateCcw size={14} />
            <span className="hidden sm:inline font-mono text-[10px]">Fit</span>
          </button>

          {/* Open in New Window/Tab */}
          {imageUrl && (
            <>
              <div className="h-4 w-px bg-neutral-700 mx-1" />
              <a
                href={imageUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="p-1.5 hover:bg-neutral-800 hover:text-white transition-colors rounded-none text-neutral-400"
                title="Open original image in new tab"
              >
                <ExternalLink size={14} />
              </a>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
