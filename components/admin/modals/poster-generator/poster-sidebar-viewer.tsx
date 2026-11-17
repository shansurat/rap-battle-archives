"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ZoomIn, ZoomOut, RotateCcw, X } from "lucide-react";

interface PosterSidebarViewerProps {
  previewUrl: string | null;
  zoomLevel: number;
  setZoomLevel: React.Dispatch<React.SetStateAction<number>>;
  onFileSelect: (file: File) => void;
  onClose?: () => void;
}

export function PosterSidebarViewer({
  previewUrl,
  zoomLevel,
  setZoomLevel,
  onFileSelect,
  onClose,
}: PosterSidebarViewerProps) {
  const [isSidebarDragging, setIsSidebarDragging] = useState(false);
  const changeImageInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="w-full h-full flex flex-col bg-black shrink-0 transition-all">
      <div className="px-4 py-2.5 border-b border-neutral-800 bg-neutral-950 flex items-center justify-between text-xs text-neutral-400">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-neutral-300 font-semibold">
            Poster Reference
          </span>
          <button
            type="button"
            onClick={() => changeImageInputRef.current?.click()}
            className="text-[10px] text-neutral-500 hover:text-neutral-200 underline font-mono ml-1"
            title="Replace poster image"
          >
            Change
          </button>
          <input
            ref={changeImageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onFileSelect(file);
            }}
          />
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.max(50, z - 25))}
            className="p-1 border border-neutral-800 bg-neutral-900 hover:bg-neutral-800 hover:text-white text-neutral-300"
            title="Zoom Out"
          >
            <ZoomOut size={12} />
          </button>
          <span className="font-mono text-[10px] w-9 text-center text-neutral-400">
            {zoomLevel}%
          </span>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.min(250, z + 25))}
            className="p-1 border border-neutral-800 bg-neutral-900 hover:bg-neutral-800 hover:text-white text-neutral-300"
            title="Zoom In"
          >
            <ZoomIn size={12} />
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel(100)}
            className="p-1 border border-neutral-800 bg-neutral-900 hover:bg-neutral-800 hover:text-white text-neutral-400"
            title="Reset Zoom"
          >
            <RotateCcw size={12} />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 border border-neutral-800 bg-neutral-900 hover:bg-neutral-800 hover:text-white text-neutral-400 ml-1"
              title="Close Reference Dock"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsSidebarDragging(true);
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsSidebarDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsSidebarDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsSidebarDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) onFileSelect(file);
        }}
        className={`flex-1 overflow-auto bg-neutral-950/80 p-3 relative flex items-start justify-center transition-colors ${
          isSidebarDragging ? "ring-2 ring-inset ring-purple-500 bg-purple-950/20" : ""
        }`}
      >
        {previewUrl ? (
          <div
            className="relative transition-transform duration-100 ease-out origin-top shadow-2xl"
            style={{
              transform: `scale(${zoomLevel / 100})`,
              transformOrigin: "top center",
              width: "100%",
              aspectRatio: "3/4",
            }}
          >
            <Image
              src={previewUrl}
              alt="Pinned Poster"
              fill
              className="object-contain select-none"
              priority
              unoptimized
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center p-6 text-neutral-500">
            <p className="text-xs">No poster uploaded</p>
            <button
              type="button"
              onClick={() => changeImageInputRef.current?.click()}
              className="mt-2 text-xs text-neutral-300 underline font-mono"
            >
              Upload Poster
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
