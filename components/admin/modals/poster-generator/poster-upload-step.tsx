"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  Sparkles,
  Upload,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useImageZoomPan } from "./use-image-zoom-pan";

interface PosterUploadStepProps {
  posterPreviewUrl: string | null;
  isAnalyzing: boolean;
  onFileSelect: (file: File) => void;
  onClearPreview: () => void;
  onAnalyze: () => void;
  onCancel?: () => void;
  canReturnToReview?: boolean;
  onReturnToReview?: () => void;
  emptyTitle?: string;
  analyzingLabel?: string;
  analyzeButtonLabel?: string;
}

const isFileDragEvent = (e: React.DragEvent<HTMLDivElement>) =>
  Array.from(e.dataTransfer?.types || []).includes("Files");

export function PosterUploadStep({
  posterPreviewUrl,
  isAnalyzing,
  onFileSelect,
  onClearPreview,
  onAnalyze,
  onCancel,
  canReturnToReview,
  onReturnToReview,
  emptyTitle = "Drop Poster or Flyer Here",
  analyzingLabel = "Extracting Card & Battles...",
  analyzeButtonLabel = "Analyze Poster with AI",
}: PosterUploadStepProps) {
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canInteractWithImage = Boolean(posterPreviewUrl) && !isAnalyzing;
  const {
    viewportRef,
    zoom,
    pan,
    isPanning,
    minZoom,
    maxZoom,
    zoomIn,
    zoomOut,
    resetView,
    handlePointerDown,
    handleDoubleClick,
  } = useImageZoomPan({
    imageUrl: posterPreviewUrl,
    enabled: canInteractWithImage,
  });

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!isFileDragEvent(e)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!isFileDragEvent(e)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!isFileDragEvent(e)) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelect(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelect(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const isModifiedView = zoom !== 1 || pan.x !== 0 || pan.y !== 0;

  return (
    <div className="relative h-full flex flex-col justify-between overflow-hidden bg-[#050505] select-none">
      {/* Radial Dotted Grid Display Area (Dropzone + Interactive Zoom/Pan Canvas) */}
      <div
        ref={viewportRef}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => {
          // Only allow clicking the empty dropzone to browse; once a poster is loaded,
          // clicking/dragging is reserved for zoom & pan (use toolbar button or drop a file to replace).
          if (!posterPreviewUrl && !isAnalyzing) {
            fileInputRef.current?.click();
          }
        }}
        onPointerDown={canInteractWithImage ? handlePointerDown : undefined}
        onDoubleClick={canInteractWithImage ? handleDoubleClick : undefined}
        className={cn(
          "relative flex-1 min-h-0 flex flex-col items-center justify-center overflow-hidden transition-colors duration-200 bg-[#050505] touch-none",
          !posterPreviewUrl
            ? "p-6 md:p-8 hover:bg-[#0a0a0a] cursor-pointer group"
            : isAnalyzing
              ? "p-4 cursor-wait"
              : isPanning
                ? "p-4 pb-16 cursor-grabbing"
                : "p-4 pb-16 cursor-grab"
        )}
        style={{
          backgroundImage: "radial-gradient(#262626 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        {/* Full-Screen OS File Drag-and-Drop Overlay */}
        <div
          className={cn(
            "absolute inset-0 z-30 flex items-center justify-center pointer-events-none transition-all duration-200",
            isDraggingFile
              ? "bg-black/90 opacity-100 ring-1 ring-inset ring-neutral-600"
              : "bg-transparent opacity-0"
          )}
        >
          <span
            className={cn(
              "text-xs md:text-sm font-mono uppercase tracking-widest text-neutral-300 transition-opacity duration-200",
              isDraggingFile ? "opacity-100" : "opacity-0"
            )}
          >
            {posterPreviewUrl ? "Drop new poster to replace" : "Drop poster / flyer here"}
          </span>
        </div>

        {/* Full-Canvas Interactive Image Preview OR Empty State */}
        {posterPreviewUrl ? (
          <>
            <div className="relative z-10 w-full h-full flex items-center justify-center pointer-events-none">
              <div
                style={{
                  transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                  transformOrigin: "center center",
                  transition: isPanning
                    ? "none"
                    : "transform 0.12s cubic-bezier(0.2, 0, 0, 1)",
                }}
                className="relative max-w-full max-h-full flex items-center justify-center will-change-transform"
              >
                <img
                  src={posterPreviewUrl}
                  alt="Event poster preview"
                  draggable={false}
                  className={cn(
                    "max-h-[calc(100dvh-230px)] max-w-full w-auto h-auto object-contain select-none border shadow-2xl bg-neutral-950",
                    isDraggingFile ? "border-neutral-500" : "border-neutral-800"
                  )}
                />
              </div>
            </div>

            {/* Analysis in Progress Mask (Fixed across viewport, unaffected by zoom/pan) */}
            {isAnalyzing && (
              <div className="absolute inset-0 bg-black/80 backdrop-blur-xs flex flex-col items-center justify-center text-neutral-300 p-4 z-20">
                <Loader2 className="w-7 h-7 animate-spin text-purple-400 mb-2.5" />
                <span className="text-[10px] font-mono uppercase tracking-widest text-neutral-200 font-semibold">
                  {analyzingLabel}
                </span>
                <span className="text-[9px] font-mono text-neutral-500 mt-1">
                  Analyzing layout with AI
                </span>
              </div>
            )}

            {/* Floating Monochrome Zoom & Pan HUD */}
            {!isAnalyzing && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3"
              >
                <div className="flex items-center gap-1 px-2.5 py-1 bg-neutral-950/90 border border-neutral-800 shadow-2xl backdrop-blur-md text-neutral-300 rounded-none">
                  <button
                    type="button"
                    onClick={zoomOut}
                    disabled={zoom <= minZoom}
                    className="p-1.5 hover:bg-neutral-800 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent transition-colors rounded-none"
                    title="Zoom Out"
                    aria-label="Zoom Out"
                  >
                    <ZoomOut size={14} />
                  </button>

                  <button
                    type="button"
                    onClick={resetView}
                    className="font-mono text-[11px] font-semibold px-1.5 py-0.5 hover:bg-neutral-800 text-neutral-200 transition-colors w-12 text-center rounded-none"
                    title="Reset to 100% Fit"
                  >
                    {Math.round(zoom * 100)}%
                  </button>

                  <button
                    type="button"
                    onClick={zoomIn}
                    disabled={zoom >= maxZoom}
                    className="p-1.5 hover:bg-neutral-800 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent transition-colors rounded-none"
                    title="Zoom In"
                    aria-label="Zoom In"
                  >
                    <ZoomIn size={14} />
                  </button>

                  <div className="h-3.5 w-px bg-neutral-800 mx-1" />

                  <button
                    type="button"
                    onClick={resetView}
                    disabled={!isModifiedView}
                    className="px-1.5 py-1 hover:bg-neutral-800 hover:text-white disabled:opacity-35 disabled:hover:bg-transparent transition-colors rounded-none flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-neutral-400"
                    title="Reset View to Fit"
                  >
                    <RotateCcw size={12} />
                    <span>Fit</span>
                  </button>
                </div>

                <span className="hidden md:inline-block px-2 py-1 bg-neutral-950/80 border border-neutral-900 text-[9px] font-mono uppercase tracking-wider text-neutral-500 whitespace-nowrap">
                  Scroll to zoom • Drag to pan • Drop file to replace
                </span>
              </div>
            )}
          </>
        ) : (
          /* Floating Neutral Empty State (Zero Aspect Ratio Bias) */
          <div
            className={cn(
              "pointer-events-none relative z-10 flex flex-col items-center justify-center text-center p-8 transition-transform duration-300",
              isDraggingFile ? "scale-105" : ""
            )}
          >
            <div className="w-14 h-14 border border-dashed border-neutral-700/80 bg-neutral-900/40 flex items-center justify-center text-neutral-400 group-hover:text-white group-hover:border-neutral-500 transition-colors mb-4 shadow-sm">
              <Upload className="w-6 h-6" />
            </div>
            <div className="flex flex-col items-center space-y-1.5">
              <span className="text-xs font-mono uppercase tracking-widest text-neutral-300 group-hover:text-white transition-colors">
                {emptyTitle}
              </span>
              <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">
                Portrait • Square • Landscape • Up to 20MB
              </span>
              <span className="text-[10px] font-mono uppercase tracking-widest text-neutral-600 pt-2 group-hover:text-neutral-400 transition-colors">
                or click anywhere to browse
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Toolbar */}
      <div className="bg-[#050505] border-t border-neutral-800 px-6 py-3.5 flex items-center justify-between shrink-0 z-10">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isAnalyzing}
            className="rounded-none font-semibold bg-white text-black hover:bg-neutral-200 text-xs px-4 h-9"
          >
            {posterPreviewUrl ? "Select Another Image" : "Select Poster"}
          </Button>

          {posterPreviewUrl && (
            <Button
              type="button"
              onClick={onAnalyze}
              disabled={isAnalyzing}
              className="rounded-none font-semibold bg-purple-600 text-white hover:bg-purple-500 text-xs px-5 h-9"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 mr-2 text-amber-300" />
                  {analyzeButtonLabel}
                </>
              )}
            </Button>
          )}
        </div>

        <div className="flex items-center gap-4">
          {canReturnToReview && onReturnToReview && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onReturnToReview}
              disabled={isAnalyzing}
              className="rounded-none border-neutral-700 text-xs text-neutral-300 hover:bg-neutral-800 hover:text-white h-9"
            >
              Return to Review
            </Button>
          )}

          {posterPreviewUrl ? (
            <button
              type="button"
              onClick={onClearPreview}
              disabled={isAnalyzing}
              className="text-[11px] font-mono uppercase tracking-widest text-neutral-500 hover:text-red-400 transition-colors disabled:opacity-50"
            >
              Clear
            </button>
          ) : (
            <span className="text-[10px] font-mono tracking-wider text-neutral-500 hidden sm:inline-block">
              PNG, JPG, WEBP • ALL RATIOS
            </span>
          )}

          {onCancel && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onCancel}
              disabled={isAnalyzing}
              className="rounded-none text-xs text-neutral-400 hover:text-white hover:bg-neutral-800 h-9"
            >
              Cancel
            </Button>
          )}
        </div>
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg, image/png, image/webp"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}
