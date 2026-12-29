"use client";

import { useRef, useState } from "react";
import { useFormContext } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import Compressor from "compressorjs";
import { IMAGE_UPLOAD_PRESETS } from "@/lib/images/upload-presets";
import { BattleFormInitialValues, BattlePosterFormItem } from "@/types/admin/battle-form";
import { Trash2, AppStarIcon, ArrowUp, ArrowDown, Cloud, Plus, Check } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

interface BattlePosterFieldsProps {
  onPostersChanged?: () => void;
}

export function BattlePosterFields({ onPostersChanged }: BattlePosterFieldsProps) {
  const { register, watch, setValue, formState: { errors } } = useFormContext<BattleFormInitialValues>();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const posters = watch("posters") || [];
  const activePosters = posters.filter((p) => !p.is_removed);

  const handleFiles = (files: FileList | File[]) => {
    const fileArray = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (fileArray.length === 0) return;

    fileArray.forEach((file) => {
      new Compressor(file, {
        ...IMAGE_UPLOAD_PRESETS.poster,
        success(result) {
          const previewUrl = URL.createObjectURL(result);
          const compressedFile = new File([result], file.name.replace(/\.[^/.]+$/, ".webp"), {
            type: "image/webp",
            lastModified: Date.now(),
          });

          const currentPosters = [...(watch("posters") || [])];
          const hasMain = currentPosters.some((p) => !p.is_removed && p.is_main);

          const newPoster: BattlePosterFormItem = {
            file: compressedFile,
            preview_url: previewUrl,
            is_main: !hasMain && currentPosters.filter(p => !p.is_removed).length === 0,
            sort_order: currentPosters.length,
            alt_text: "",
            caption: "",
            credit: "",
            source_url: "",
          };

          setValue("posters", [...currentPosters, newPoster], { shouldDirty: true, shouldValidate: true });
          if (onPostersChanged) onPostersChanged();
        },
        error(err) {
          console.error("Poster compression error:", err.message);
        },
      });
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSetMain = (index: number) => {
    const currentPosters = [...(watch("posters") || [])];
    const updated = currentPosters.map((p, i) => ({
      ...p,
      is_main: i === index,
    }));
    setValue("posters", updated, { shouldDirty: true, shouldValidate: true });
    if (onPostersChanged) onPostersChanged();
  };

  const handleMove = (index: number, direction: "up" | "down") => {
    const currentPosters = [...(watch("posters") || [])];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= currentPosters.length) return;

    const temp = currentPosters[index];
    currentPosters[index] = currentPosters[targetIndex];
    currentPosters[targetIndex] = temp;

    // Update sort_order properties
    const reordered = currentPosters.map((p, i) => ({
      ...p,
      sort_order: i,
    }));

    setValue("posters", reordered, { shouldDirty: true, shouldValidate: true });
    if (onPostersChanged) onPostersChanged();
  };

  const handleRemove = (index: number) => {
    const currentPosters = [...(watch("posters") || [])];
    const item = currentPosters[index];

    if (item.preview_url) {
      URL.revokeObjectURL(item.preview_url);
    }

    if (item.image_id) {
      // Existing in DB: mark as removed
      currentPosters[index] = { ...item, is_removed: true };
    } else {
      // Newly added client file: remove from array
      currentPosters.splice(index, 1);
    }

    // If removed poster was main, pick another active poster as main
    const remainingActive = currentPosters.filter((p) => !p.is_removed);
    if (item.is_main && remainingActive.length > 0) {
      const firstActiveIndex = currentPosters.findIndex((p) => !p.is_removed);
      if (firstActiveIndex !== -1) {
        currentPosters[firstActiveIndex].is_main = true;
      }
    }

    setValue("posters", currentPosters, { shouldDirty: true, shouldValidate: true });
    if (onPostersChanged) onPostersChanged();
  };

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
        <div>
          <h2 className="text-base font-semibold text-neutral-100 flex items-center gap-2">
            Posters
            {activePosters.length > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-300 font-mono">
                {activePosters.length}
              </span>
            )}
          </h2>
          <p className="text-xs text-neutral-400 mt-0.5">
            Upload multiple battle posters and select the <strong className="text-amber-400 font-medium">Main Poster</strong> displayed on cards and search results.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          className="h-8 border-neutral-700 bg-neutral-900 text-xs text-neutral-200 hover:bg-neutral-800 hover:text-white"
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

      {/* Empty State / Dropzone */}
      {activePosters.length === 0 ? (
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
            "border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3",
            isDragging
              ? "border-amber-500 bg-amber-500/5 text-amber-200"
              : "border-neutral-800 hover:border-neutral-700 bg-neutral-950/40 text-neutral-400 hover:text-neutral-300"
          )}
        >
          <div className="w-12 h-12 rounded-full bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-400">
            <Cloud className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-neutral-200">
              Drag & drop posters here, or <span className="text-blue-400 underline">browse</span>
            </p>
            <p className="text-xs text-neutral-500 mt-1">
              Supports multiple images. Recommended aspect ratio is 4:5.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {posters.map((poster, index) => {
            if (poster.is_removed) return null;
            const preview = poster.preview_url || poster.public_url;

            return (
              <div
                key={poster.id || poster.image_id || poster.preview_url || index}
                className={cn(
                  "relative rounded-lg border bg-neutral-950/60 p-4 transition-all duration-200",
                  poster.is_main
                    ? "border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.08)] ring-1 ring-amber-500/30"
                    : "border-neutral-800 hover:border-neutral-700"
                )}
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                  {/* Left: Thumbnail Preview + Badges */}
                  <div className="md:col-span-4 flex flex-col gap-2.5">
                    <div className="relative w-full min-h-[160px] max-h-[260px] rounded-md overflow-hidden bg-neutral-900 border border-neutral-800 flex items-center justify-center p-2">
                      {preview ? (
                        <img
                          src={preview}
                          alt={poster.alt_text || "Poster preview"}
                          className="max-h-[240px] w-auto max-w-full object-contain rounded shadow"
                        />
                      ) : (
                        <div className="w-full h-28 flex items-center justify-center text-neutral-600 text-xs">
                          No Preview
                        </div>
                      )}

                      {/* Main Badge Overlay */}
                      {poster.is_main && (
                        <div className="absolute top-2 left-2 bg-amber-500/90 text-black text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded shadow flex items-center gap-1">
                          <AppStarIcon className="w-3 h-3 fill-current" />
                          Main Poster
                        </div>
                      )}
                    </div>

                    {/* Actions Row */}
                    <div className="flex items-center justify-between gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={poster.is_main ? "default" : "outline"}
                        onClick={() => handleSetMain(index)}
                        className={cn(
                          "h-7 text-xs flex-1 font-medium",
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
                          className="h-7 w-7 text-neutral-400 hover:text-white hover:bg-neutral-800 disabled:opacity-30"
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
                          className="h-7 w-7 text-neutral-400 hover:text-white hover:bg-neutral-800 disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemove(index)}
                          className="h-7 w-7 text-neutral-500 hover:text-red-400 hover:bg-red-950/30"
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
                      <Label htmlFor={`posters.${index}.caption`} className="text-xs text-neutral-300">
                        Caption
                      </Label>
                      <Input
                        id={`posters.${index}.caption`}
                        placeholder="e.g. Official Tournament Flyer"
                        className="h-9 border-neutral-800 bg-neutral-900 text-xs text-white"
                        {...register(`posters.${index}.caption` as any)}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor={`posters.${index}.credit`} className="text-xs text-neutral-300">
                          Credit <span className="text-amber-400">*</span>
                        </Label>
                        <Input
                          id={`posters.${index}.credit`}
                          placeholder="Designer or source credit"
                          className="h-9 border-neutral-800 bg-neutral-900 text-xs text-white"
                          {...register(`posters.${index}.credit` as any, {
                            validate: (value) => {
                              if (!poster.is_removed && !value?.trim()) {
                                return "Credit is required";
                              }
                              return true;
                            },
                          })}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor={`posters.${index}.source_url`} className="text-xs text-neutral-300">
                          Source URL <span className="text-amber-400">*</span>
                        </Label>
                        <Input
                          id={`posters.${index}.source_url`}
                          type="url"
                          placeholder="https://facebook.com/..."
                          className="h-9 border-neutral-800 bg-neutral-900 text-xs text-white"
                          {...register(`posters.${index}.source_url` as any, {
                            validate: (value) => {
                              if (!poster.is_removed && !value?.trim()) {
                                return "Source URL is required";
                              }
                              return true;
                            },
                          })}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor={`posters.${index}.alt_text`} className="text-xs text-neutral-400">
                        Alt Text (Optional)
                      </Label>
                      <Input
                        id={`posters.${index}.alt_text`}
                        placeholder="Description for accessibility"
                        className="h-9 border-neutral-800 bg-neutral-900 text-xs text-white"
                        {...register(`posters.${index}.alt_text` as any)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Add more button dropzone mini */}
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
              "border border-dashed rounded-lg p-3 text-center cursor-pointer transition-all flex items-center justify-center gap-2",
              isDragging
                ? "border-amber-500 bg-amber-500/5 text-amber-200"
                : "border-neutral-800 hover:border-neutral-700 bg-neutral-950/20 text-neutral-400 hover:text-neutral-300"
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
