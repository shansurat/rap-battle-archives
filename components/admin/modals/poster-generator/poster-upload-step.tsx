"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Loader2, Sparkles, Upload } from "lucide-react";

interface PosterUploadStepProps {
  posterPreviewUrl: string | null;
  isAnalyzing: boolean;
  onFileSelect: (file: File) => void;
  onClearPreview: () => void;
  onAnalyze: () => void;
}

export function PosterUploadStep({
  posterPreviewUrl,
  isAnalyzing,
  onFileSelect,
  onClearPreview,
  onAnalyze,
}: PosterUploadStepProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onDragEnter={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const file = e.dataTransfer.files?.[0];
        if (file) onFileSelect(file);
      }}
      className="h-full flex flex-col items-center justify-center p-8 text-center max-w-xl mx-auto"
    >
      {!posterPreviewUrl ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) onFileSelect(file);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`w-full flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-none transition-all cursor-pointer group ${
            isDragging
              ? "border-purple-500 bg-purple-950/30 scale-[1.01]"
              : "border-neutral-700 hover:border-neutral-500 bg-neutral-900/40 hover:bg-neutral-900/80"
          }`}
        >
          <div
            className={`h-14 w-14 rounded-none border flex items-center justify-center transition-colors mb-4 ${
              isDragging
                ? "border-purple-500 bg-purple-900/40 text-purple-300"
                : "border-neutral-700 bg-neutral-800 text-neutral-400 group-hover:text-neutral-200"
            }`}
          >
            <Upload size={24} />
          </div>
          <span className="text-sm font-medium text-neutral-200 mb-1">
            {isDragging
              ? "Drop your poster image here"
              : "Drag and drop your event poster here"}
          </span>
          <span className="text-xs text-neutral-500 mb-4">
            Supports high-resolution PNG, JPG, or WEBP (up to 20MB)
          </span>
          <span className="px-4 py-2 text-xs font-semibold uppercase tracking-wider rounded-none border border-neutral-700 bg-neutral-800 text-neutral-300 group-hover:bg-neutral-700">
            Browse File
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onFileSelect(file);
            }}
          />
        </div>
      ) : (
        <div className="w-full flex flex-col items-center">
          <div className="relative w-80 h-[460px] border border-neutral-700 bg-neutral-900 shadow-2xl overflow-hidden mb-6">
            <Image
              src={posterPreviewUrl}
              alt="Event poster preview"
              fill
              className="object-contain"
            />
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={onClearPreview}
              className="rounded-none border-neutral-700 hover:bg-neutral-800 hover:text-white text-xs"
              disabled={isAnalyzing}
            >
              Change Image
            </Button>

            <Button
              size="sm"
              onClick={onAnalyze}
              disabled={isAnalyzing}
              className="rounded-none bg-white text-black hover:bg-neutral-200 text-xs font-semibold px-6 h-9"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 size={14} className="mr-2 animate-spin" />
                  Extracting Card & Battles...
                </>
              ) : (
                <>
                  <Sparkles size={14} className="mr-2 text-amber-500" />
                  Analyze Poster with AI
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
