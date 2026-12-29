"use client";

import { useRef, useState } from "react";
import Compressor from "compressorjs";
import { IMAGE_UPLOAD_PRESETS } from "@/lib/images/upload-presets";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Trash2,
  AppStarIcon,
  ArrowUp,
  ArrowDown,
  Cloud,
  Plus,
  Check,
  Copy,
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import type { StagedBattlePoster } from "./types";

interface PosterBattlePostersProps {
  battleId: string;
  posters: StagedBattlePoster[];
  onUpdatePosters: (updater: (prev: StagedBattlePoster[]) => StagedBattlePoster[]) => void;
  title?: string;
  description?: string;
  eventPosterCredit?: string;
  eventPosterSourceUrl?: string;
}

export function PosterBattlePosters({
  battleId,
  posters,
  onUpdatePosters,
  title = "Posters",
  description,
  eventPosterCredit,
  eventPosterSourceUrl,
}: PosterBattlePostersProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const hasEventCreditOrSource = Boolean(
    eventPosterCredit?.trim() || eventPosterSourceUrl?.trim()
  );

  const handleFiles = (files: FileList | File[]) => {
    const fileArray = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (fileArray.length === 0) return;

    fileArray.forEach((file) => {
      new Compressor(file, {
        ...IMAGE_UPLOAD_PRESETS.poster,
        success(result) {
          const previewUrl = URL.createObjectURL(result);
          const compressedFile = new File(
            [result],
            file.name.replace(/\.[^/.]+$/, ".webp"),
            {
              type: "image/webp",
              lastModified: Date.now(),
            }
          );

          onUpdatePosters((prev) => {
            const hasMain = prev.some((p) => p.is_main);
            const newPoster: StagedBattlePoster = {
              local_id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              file: compressedFile,
              preview_url: previewUrl,
              is_main: !hasMain && prev.length === 0,
              sort_order: prev.length,
              alt_text: "",
              caption: "",
              credit: "",
              source_url: "",
            };
            return [...prev, newPoster];
          });
        },
        error(err) {
          console.error("Battle poster compression error:", err.message);
        },
      });
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSetMain = (index: number) => {
    onUpdatePosters((prev) =>
      prev.map((p, i) => ({
        ...p,
        is_main: i === index,
      }))
    );
  };

  const handleMove = (index: number, direction: "up" | "down") => {
    onUpdatePosters((prev) => {
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next.map((p, i) => ({ ...p, sort_order: i }));
    });
  };

  const handleRemove = (index: number) => {
    onUpdatePosters((prev) => {
      const item = prev[index];
      if (!item) return prev;
      if (item.preview_url && item.preview_url.startsWith("blob:")) {
        URL.revokeObjectURL(item.preview_url);
      }
      const next = prev.filter((_, i) => i !== index).map((p, i) => ({ ...p, sort_order: i }));
      if (item.is_main && next.length > 0 && !next.some((p) => p.is_main)) {
        next[0] = { ...next[0], is_main: true };
      }
      return next;
    });
  };

  const handleFieldChange = (
    index: number,
    field: "caption" | "credit" | "source_url" | "alt_text",
    value: string
  ) => {
    onUpdatePosters((prev) =>
      prev.map((p, i) => (i === index ? { ...p, [field]: value } : p))
    );
  };

  const handleCopyFromEvent = (index: number) => {
    onUpdatePosters((prev) =>
      prev.map((p, i) =>
        i === index
          ? {
              ...p,
              credit: eventPosterCredit?.trim() || p.credit,
              source_url: eventPosterSourceUrl?.trim() || p.source_url,
            }
          : p
      )
    );
  };

  return (
    <section id={`battle-posters-section-${battleId}`} className="space-y-5">
      <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5 gap-3">
        <div>
          <h2 className="text-base font-semibold text-neutral-100 flex items-center gap-2">
            {title}
            {posters.length > 0 && (
              <span className="text-[11px] px-2 py-0.5 rounded-none bg-neutral-800 text-neutral-300 font-mono">
                {posters.length}
              </span>
            )}
          </h2>
          <p className="text-xs text-neutral-400 mt-0.5">
            {description || (
              <>
                Upload matchup-specific battle posters and select the{" "}
                <strong className="text-amber-400 font-medium">Main Poster</strong> displayed on
                cards and search results.
              </>
            )}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          className="h-8 rounded-none border-neutral-700 bg-neutral-900 text-xs text-neutral-200 hover:bg-neutral-800 hover:text-white shrink-0"
        >
          <Plus className="w-3.5 h-3.5 mr-1" />
          Add Poster
        </Button>
      </div>

      {/* Hidden Multi-file Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFiles(e.target.files);
        }}
      />

      {posters.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "border border-dashed rounded-none p-7 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2.5",
            isDragging
              ? "border-amber-500 bg-amber-500/5 text-amber-200"
              : "border-neutral-800 hover:border-neutral-600 bg-neutral-950/40 text-neutral-400 hover:text-neutral-300"
          )}
        >
          <div className="w-11 h-11 rounded-none bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-400">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-medium text-neutral-200">
              Drag &amp; drop battle posters here, or{" "}
              <span className="text-purple-400 underline">browse</span>
            </p>
            <p className="text-xs text-neutral-500 mt-1">
              Supports multiple images. Recommended aspect ratio is 4:5.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {posters.map((poster, index) => (
            <div
              key={poster.local_id}
              className={cn(
                "relative rounded-none border bg-neutral-950/60 p-4 transition-all duration-200",
                poster.is_main
                  ? "border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.08)] ring-1 ring-amber-500/30"
                  : "border-neutral-800 hover:border-neutral-700"
              )}
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                {/* Left: Thumbnail Preview + Actions */}
                <div className="md:col-span-4 flex flex-col gap-2.5">
                  <div className="relative w-full min-h-[160px] max-h-[260px] rounded-none overflow-hidden bg-neutral-900 border border-neutral-800 flex items-center justify-center p-2">
                    <img
                      src={poster.preview_url}
                      alt={poster.alt_text || "Battle poster preview"}
                      className="max-h-[240px] w-auto max-w-full object-contain shadow"
                    />

                    {poster.is_main && (
                      <div className="absolute top-2 left-2 bg-amber-500/95 text-black text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-none shadow flex items-center gap-1">
                        <AppStarIcon className="w-3 h-3 fill-current" />
                        Main Poster
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={poster.is_main ? "default" : "outline"}
                      onClick={() => handleSetMain(index)}
                      className={cn(
                        "h-7 text-xs flex-1 font-medium rounded-none",
                        poster.is_main
                          ? "bg-amber-500 text-black hover:bg-amber-400"
                          : "border-neutral-700 bg-neutral-900 text-neutral-300 hover:bg-neutral-800 hover:text-white"
                      )}
                    >
                      {poster.is_main ? (
                        <>
                          <Check className="w-3.5 h-3.5 mr-1" />
                          Active Main
                        </>
                      ) : (
                        <>
                          <AppStarIcon className="w-3 h-3 mr-1 text-neutral-400" />
                          Set as Main
                        </>
                      )}
                    </Button>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={index === 0}
                        onClick={() => handleMove(index, "up")}
                        className="h-7 w-7 rounded-none text-neutral-400 hover:text-white hover:bg-neutral-800 disabled:opacity-30"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={index === posters.length - 1}
                        onClick={() => handleMove(index, "down")}
                        className="h-7 w-7 rounded-none text-neutral-400 hover:text-white hover:bg-neutral-800 disabled:opacity-30"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemove(index)}
                        className="h-7 w-7 rounded-none text-neutral-500 hover:text-red-400 hover:bg-red-950/30"
                        title="Remove poster"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Right: Metadata Inputs */}
                <div className="md:col-span-8 space-y-3.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Label
                        htmlFor={`battle-${battleId}-poster-${index}-caption`}
                        className="text-xs text-neutral-300"
                      >
                        Caption
                      </Label>
                      {hasEventCreditOrSource && (
                        <button
                          type="button"
                          onClick={() => handleCopyFromEvent(index)}
                          className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-neutral-400 hover:text-white transition-colors"
                          title="Copy Credit and Source URL from Event Poster"
                        >
                          <Copy className="w-3 h-3" />
                          Copy Credit &amp; Source from Event
                        </button>
                      )}
                    </div>
                    <Input
                      id={`battle-${battleId}-poster-${index}-caption`}
                      value={poster.caption}
                      onChange={(e) => handleFieldChange(index, "caption", e.target.value)}
                      placeholder="e.g. Official Matchup Poster"
                      className="h-9 rounded-none border-neutral-800 bg-neutral-900 text-xs text-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label
                        htmlFor={`battle-${battleId}-poster-${index}-credit`}
                        className="text-xs text-neutral-300"
                      >
                        Credit <span className="text-amber-400">*</span>
                      </Label>
                      <Input
                        id={`battle-${battleId}-poster-${index}-credit`}
                        value={poster.credit}
                        onChange={(e) => handleFieldChange(index, "credit", e.target.value)}
                        placeholder="Designer or source credit"
                        className={cn(
                          "h-9 rounded-none bg-neutral-900 text-xs text-white",
                          !poster.credit.trim()
                            ? "border-amber-500/40 focus:border-amber-500"
                            : "border-neutral-800"
                        )}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label
                        htmlFor={`battle-${battleId}-poster-${index}-source`}
                        className="text-xs text-neutral-300"
                      >
                        Source URL <span className="text-amber-400">*</span>
                      </Label>
                      <Input
                        id={`battle-${battleId}-poster-${index}-source`}
                        type="url"
                        value={poster.source_url}
                        onChange={(e) => handleFieldChange(index, "source_url", e.target.value)}
                        placeholder="https://facebook.com/..."
                        className={cn(
                          "h-9 rounded-none bg-neutral-900 text-xs text-white",
                          !poster.source_url.trim()
                            ? "border-amber-500/40 focus:border-amber-500"
                            : "border-neutral-800"
                        )}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor={`battle-${battleId}-poster-${index}-alt`}
                      className="text-xs text-neutral-400"
                    >
                      Alt Text (Optional)
                    </Label>
                    <Input
                      id={`battle-${battleId}-poster-${index}-alt`}
                      value={poster.alt_text}
                      onChange={(e) => handleFieldChange(index, "alt_text", e.target.value)}
                      placeholder="Description for accessibility"
                      className="h-9 rounded-none border-neutral-800 bg-neutral-900 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Add more dropzone mini */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "border border-dashed rounded-none p-3 text-center cursor-pointer transition-all flex items-center justify-center gap-2",
              isDragging
                ? "border-amber-500 bg-amber-500/5 text-amber-200"
                : "border-neutral-800 hover:border-neutral-600 bg-neutral-950/20 text-neutral-400 hover:text-neutral-300"
            )}
          >
            <Cloud className="w-4 h-4" />
            <span className="text-xs">Drag and drop more posters or click to add</span>
          </div>
        </div>
      )}
    </section>
  );
}
