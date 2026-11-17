"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, Sparkles, Upload } from "lucide-react";
import { cn } from "@/lib/utils";

interface PosterUploadStepProps {
  posterPreviewUrl: string | null;
  isAnalyzing: boolean;
  onFileSelect: (file: File) => void;
  onClearPreview: () => void;
  onAnalyze: () => void;
  onCancel?: () => void;
  canReturnToReview?: boolean;
  onReturnToReview?: () => void;
}

export function PosterUploadStep({
  posterPreviewUrl,
  isAnalyzing,
  onFileSelect,
  onClearPreview,
  onAnalyze,
  onCancel,
  canReturnToReview,
  onReturnToReview,
}: PosterUploadStepProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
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

  return (
    <div className="relative h-full flex flex-col justify-between overflow-hidden bg-[#050505] select-none">
      {/* Radial Dotted Grid Display Area (Dropzone Canvas) */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className="relative flex-1 flex flex-col items-center justify-center p-6 md:p-8 transition-colors duration-200 bg-[#050505] hover:bg-[#0a0a0a] cursor-pointer group"
        style={{
          backgroundImage: "radial-gradient(#262626 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        {/* Full-Screen Drag-and-Drop Overlay */}
        <div
          className={cn(
            "absolute inset-0 z-20 flex items-center justify-center pointer-events-none transition-all duration-200",
            isDragging
              ? "bg-black/90 opacity-100 ring-1 ring-inset ring-neutral-600"
              : "bg-transparent opacity-0"
          )}
        >
          <span
            className={cn(
              "text-xs md:text-sm font-mono uppercase tracking-widest text-neutral-300 transition-opacity duration-200",
              isDragging ? "opacity-100" : "opacity-0"
            )}
          >
            Drop poster / flyer here
          </span>
        </div>

        {/* Central Display: Adaptive Image Preview OR Aspect-Agnostic Floating Empty State */}
        {posterPreviewUrl ? (
          <div
            className={cn(
              "pointer-events-none relative z-10 max-h-[420px] max-w-[88%] sm:max-w-2xl border overflow-hidden shadow-2xl bg-neutral-950 flex items-center justify-center transition-all duration-300 group-hover:border-neutral-600",
              isDragging ? "border-neutral-500 scale-105" : "border-neutral-800"
            )}
          >
            {/* Natural Aspect Ratio Image (Shrink-wraps portrait, landscape, or square) */}
            <img
              src={posterPreviewUrl}
              alt="Event poster preview"
              className="max-h-[400px] max-w-full w-auto h-auto object-contain select-none"
            />

            {/* Analysis in Progress Loading Mask */}
            {isAnalyzing && (
              <div className="absolute inset-0 bg-black/85 backdrop-blur-xs flex flex-col items-center justify-center text-neutral-300 p-4 z-20">
                <Loader2 className="w-7 h-7 animate-spin text-purple-400 mb-2.5" />
                <span className="text-[10px] font-mono uppercase tracking-widest text-neutral-200 font-semibold">
                  Extracting Card & Battles...
                </span>
                <span className="text-[9px] font-mono text-neutral-500 mt-1">
                  Analyzing layout with AI
                </span>
              </div>
            )}
          </div>
        ) : (
          /* Floating Neutral Empty State (Zero Aspect Ratio Bias) */
          <div
            className={cn(
              "pointer-events-none relative z-10 flex flex-col items-center justify-center text-center p-8 transition-transform duration-300",
              isDragging ? "scale-105" : ""
            )}
          >
            <div className="w-14 h-14 border border-dashed border-neutral-700/80 bg-neutral-900/40 flex items-center justify-center text-neutral-400 group-hover:text-white group-hover:border-neutral-500 transition-colors mb-4 shadow-sm">
              <Upload className="w-6 h-6" />
            </div>
            <div className="flex flex-col items-center space-y-1.5">
              <span className="text-xs font-mono uppercase tracking-widest text-neutral-300 group-hover:text-white transition-colors">
                Drop Poster or Flyer Here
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
                  Analyze Poster with AI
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
