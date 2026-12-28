"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AlertTriangle, Loader2, Search, SquarePlay, Play, Clock, Eye, Calendar, ExternalLink } from "@/components/ui/icons";
import { fetchYoutubeVideoDetailsAction } from "@/app/admin/youtube-videos/actions";
import { NativeYoutubePlayer } from "@/components/global/native-youtube-player";
import { Textarea } from "@/components/ui/textarea";

export type YoutubeVideoFormMode = "add" | "edit";

export interface YoutubeVideoFormInitialValues {
  id?: string;
  youtube_id?: string;
  youtube_title?: string;
  youtube_description?: string | null;
  duration_seconds?: number | null;
  view_count?: number;
  published_at?: string | null;
}

interface YoutubeVideoFormProps {
  action: (formData: FormData) => void | Promise<void>;
  mode?: YoutubeVideoFormMode;
  initialValues?: YoutubeVideoFormInitialValues;
  onClose?: () => void;
  onDetailsLoaded?: (details: { title: string; youtube_id: string; exists_in_db?: boolean; existing_id?: string } | null) => void;
  onOpenExisting?: (existingId: string) => void;
}

const formatDuration = (sec: number) => {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
  return `${m}:${s.toString().padStart(2, "0")}`;
};

const extractYoutubeId = (urlOrId: string): string => {
  const clean = urlOrId.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(clean)) {
    return clean;
  }
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = clean.match(regExp);
  if (match && match[2].length === 11) {
    return match[2];
  }
  return clean;
};

export default function YoutubeVideoForm({
  action,
  mode = "add",
  initialValues = {},
  onClose,
  onDetailsLoaded,
  onOpenExisting,
}: YoutubeVideoFormProps) {
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [hasLoadedDetails, setHasLoadedDetails] = useState(mode === "edit");
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [loadedData, setLoadedData] = useState<{ title: string; description: string; durationSeconds: number; viewCount: number; publishedAt: string; youtube_id: string; exists_in_db?: boolean; existing_id?: string } | null>(null);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);

  React.useEffect(() => {
    if (onDetailsLoaded) {
      if (loadedData) {
        onDetailsLoaded({ 
          title: loadedData.title, 
          youtube_id: loadedData.youtube_id,
          exists_in_db: loadedData.exists_in_db,
          existing_id: loadedData.existing_id
        });
      } else {
        onDetailsLoaded(null);
      }
    }
  }, [loadedData, onDetailsLoaded]);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isValid, isDirty, isSubmitting },
  } = useForm<{
    youtube_id: string;
    youtube_title: string;
    youtube_description: string;
    duration_seconds: number;
    view_count: number;
    published_at: string;
  }>({
    mode: "onChange",
    defaultValues: {
      youtube_id: initialValues.youtube_id || "",
      youtube_title: initialValues.youtube_title || "",
      youtube_description: initialValues.youtube_description || "",
      duration_seconds: initialValues.duration_seconds || 0,
      view_count: initialValues.view_count || 0,
      published_at: initialValues.published_at ? initialValues.published_at.split('T')[0] : "",
    },
  });

  const youtubeIdValue = watch("youtube_id");

  React.useEffect(() => {
    if (mode === "add" && loadedData && youtubeIdValue !== loadedData.youtube_id) {
      setHasLoadedDetails(false);
      setLoadedData(null);
    }
  }, [youtubeIdValue, loadedData, mode]);

  const handleLoadDetails = async () => {
    if (!youtubeIdValue) {
      setDetailsError("Please enter a YouTube Video ID or URL first.");
      return;
    }

    setIsLoadingDetails(true);
    setDetailsError(null);

    try {
      const res = await fetchYoutubeVideoDetailsAction(youtubeIdValue);
      if (res.ok) {
        setValue("youtube_id", res.data.youtube_id, { shouldValidate: true, shouldDirty: true });
        setValue("youtube_title", res.data.title, { shouldValidate: true, shouldDirty: true });
        setValue("youtube_description", res.data.description, { shouldValidate: true, shouldDirty: true });
        setValue("duration_seconds", res.data.durationSeconds, { shouldValidate: true, shouldDirty: true });
        setValue("view_count", res.data.viewCount, { shouldValidate: true, shouldDirty: true });
        setValue("published_at", res.data.publishedAt, { shouldValidate: true, shouldDirty: true });

        setLoadedData(res.data);
        setHasLoadedDetails(true);
      } else {
        setDetailsError(res.error);
        setHasLoadedDetails(false);
      }
    } catch (err: any) {
      setDetailsError(err.message || "An unexpected error occurred while loading details.");
      setHasLoadedDetails(false);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const finalCanSubmit = isValid && hasLoadedDetails && (mode === "add" || isDirty);
  const isSubmitDisabled = !finalCanSubmit || isSubmitting || (mode === "add" && !!loadedData?.exists_in_db);

  const handleResetForm = () => {
    reset();
    if (mode === "add") {
      setHasLoadedDetails(false);
      setLoadedData(null);
      setDetailsError(null);
    }
  };

  return (
    <form
      onSubmit={handleSubmit(async (data, event) => {
        const formElement = event?.target as HTMLFormElement;
        const formData = new FormData(formElement);
        if (initialValues.id) {
          formData.set("id", initialValues.id);
        }
        await action(formData);
      })}
      className="flex h-full w-full flex-col overflow-hidden"
    >
      {mode === "add" && (
        <div className="w-full bg-black border-b border-neutral-800/80 px-6 py-2 flex flex-col gap-0 shrink-0">
          <div className="flex items-center gap-3">
            <SquarePlay className="h-5 w-5 text-neutral-300 shrink-0" />
            <div className="relative flex-1 flex items-center">
              <span className="text-neutral-600 text-sm select-none shrink-0 font-medium font-mono">youtube.com/watch?v=</span>
              <input
                id="youtube_id"
                type="text"
                autoComplete="off"
                placeholder="dQw4w9WgXcQ"
                className="h-9 w-full bg-transparent border-0 p-0 text-sm text-neutral-100 placeholder-neutral-600 focus:outline-none focus:bg-transparent focus-visible:bg-transparent active:bg-transparent font-mono"
                aria-invalid={!!errors.youtube_id}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleLoadDetails();
                  }
                }}
                {...register("youtube_id", {
                  required: "YouTube ID or Link is required",
                  onChange: (e) => {
                    const parsedId = extractYoutubeId(e.target.value);
                    setValue("youtube_id", parsedId, { shouldValidate: true, shouldDirty: true });
                  }
                })}
              />
            </div>
            {loadedData && (
              <>
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 hover:text-neutral-300 transition-all flex items-center shrink-0 bg-transparent border-0 p-0 duration-200"
                >
                  Clear
                </button>
                <span className="text-neutral-800 text-[10px] font-bold select-none shrink-0">•</span>
              </>
            )}
            <button
              type="button"
              onClick={handleLoadDetails}
              disabled={isLoadingDetails || !youtubeIdValue}
              className="text-[10px] font-bold uppercase tracking-widest text-neutral-300 hover:text-neutral-400 disabled:text-neutral-700 disabled:cursor-not-allowed transition-all flex items-center gap-1.5 shrink-0 bg-transparent border-0 p-0 duration-200"
            >
              {isLoadingDetails && (
                <Loader2 className="h-3 w-3 animate-spin text-neutral-500" />
              )}
              <span>load youtube details</span>
            </button>
          </div>

          {errors.youtube_id && (
            <p className="text-xs text-neutral-300 mt-1">{errors.youtube_id.message}</p>
          )}
          {detailsError && (
            <div className="text-xs text-neutral-400 font-medium flex items-center gap-1.5 mt-1 bg-neutral-900 border border-neutral-800 rounded-none p-2">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>{detailsError}</span>
            </div>
          )}
        </div>
      )}
      {loadedData && mode === "add" && (
        <div className="w-full bg-black border-b border-neutral-950 aspect-video relative overflow-hidden shrink-0">
          <NativeYoutubePlayer
            youtubeId={loadedData.youtube_id}
            className="w-full h-full aspect-video bg-black"
          />
        </div>
      )}

      <div className="flex-1 space-y-8 overflow-y-auto px-6 py-5">
        <section className="space-y-6">

          {loadedData && mode === "add" && (
            <>
              <div className="grid grid-cols-3 gap-6 pt-2">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Duration</span>
                  <div className="text-neutral-100 font-bold text-sm">
                    {formatDuration(loadedData.durationSeconds)}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Views</span>
                  <div className="text-neutral-100 font-bold text-sm font-mono">
                    {loadedData.viewCount.toLocaleString()}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Published Date</span>
                  <div className="text-neutral-100 font-bold text-sm">
                    {new Date(loadedData.publishedAt).toLocaleDateString("en-US", {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </div>
                </div>

                {loadedData.description && (
                  <div className="col-span-3 space-y-1.5 pt-4 border-t border-neutral-800/40">
                    <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">YouTube Description</span>
                    <div className="relative">
                      <div
                        className={cn(
                          "text-xs text-neutral-400 leading-relaxed transition-all duration-300 whitespace-pre-wrap",
                          !isDescriptionExpanded && "line-clamp-3"
                        )}
                      >
                        {loadedData.description}
                      </div>
                      {(loadedData.description.split('\n').length > 3 || loadedData.description.length > 150) && (
                        <button
                          type="button"
                          onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                          className="mt-2 text-[10px] font-bold uppercase tracking-widest text-neutral-300 hover:text-neutral-400 transition-colors"
                        >
                          {isDescriptionExpanded ? "Show Less" : "Read More"}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {hasLoadedDetails && mode === "add" && (
            <>
              <input type="hidden" {...register("youtube_title")} />
              <input type="hidden" {...register("youtube_description")} />
              <input type="hidden" {...register("duration_seconds", { valueAsNumber: true })} />
              <input type="hidden" {...register("view_count", { valueAsNumber: true })} />
              <input type="hidden" {...register("published_at")} />
            </>
          )}

          {hasLoadedDetails && mode === "edit" && (
            <div className="space-y-6 pt-4 border-t border-neutral-800/80 animate-in fade-in duration-300">
              <div className="space-y-1.5">
                <Label htmlFor="youtube_title" className="text-neutral-300 text-sm font-medium">
                  Video Title <span className="text-neutral-300">*</span>
                </Label>
                <Input
                  id="youtube_title"
                  placeholder="e.g. Rick Astley - Never Gonna Give You Up"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white placeholder-neutral-500 focus:border-purple-500"
                  aria-invalid={!!errors.youtube_title}
                  {...register("youtube_title", {
                    required: "Title is required",
                  })}
                />
                {errors.youtube_title && (
                  <p className="text-xs text-neutral-300">{errors.youtube_title.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="youtube_description" className="text-neutral-300 text-sm font-medium">
                  YouTube Description
                </Label>
                <Textarea
                  id="youtube_description"
                  placeholder="Video description..."
                  className="min-h-32 border-neutral-800 bg-neutral-900 text-white placeholder-neutral-500 focus:border-purple-500"
                  {...register("youtube_description")}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="duration_seconds" className="text-neutral-300 text-sm font-medium">
                    Duration (Seconds)
                  </Label>
                  <Input
                    id="duration_seconds"
                    type="number"
                    className="h-11 border-neutral-800 bg-neutral-900 text-white placeholder-neutral-500 focus:border-purple-500"
                    {...register("duration_seconds", { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="view_count" className="text-neutral-300 text-sm font-medium">
                    View Count
                  </Label>
                  <Input
                    id="view_count"
                    type="number"
                    className="h-11 border-neutral-800 bg-neutral-900 text-white placeholder-neutral-500 focus:border-purple-500"
                    {...register("view_count", { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="published_at" className="text-neutral-300 text-sm font-medium">
                    Published At
                  </Label>
                  <Input
                    id="published_at"
                    type="date"
                    className="h-11 border-neutral-800 bg-neutral-900 text-white placeholder-neutral-500 focus:border-purple-500"
                    {...register("published_at")}
                  />
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      <div
        className={cn(
          "flex-shrink-0 overflow-hidden border-t bg-black px-6 transition-[max-height,opacity,padding,border-color,transform] duration-300 ease-out",
          finalCanSubmit
            ? "max-h-16 border-neutral-800 py-2.5 opacity-100 translate-y-0"
            : "max-h-0 border-transparent py-0 opacity-0 translate-y-2 pointer-events-none"
        )}
        aria-hidden={!finalCanSubmit}
      >
        <div className="flex items-center justify-between gap-4 text-xs">
          {mode === "add" && loadedData?.exists_in_db ? (
            <div className="flex items-center gap-1.5 text-neutral-400 font-semibold min-w-0 flex-1 truncate pr-2">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span className="truncate">Already exists in the archive</span>
            </div>
          ) : (
            <div className="min-w-0 text-neutral-500 flex-1" />
          )}
          <div className="flex items-center gap-2">
            {!(mode === "add" && loadedData?.exists_in_db) && (
              <Button
                type="button"
                variant="outline"
                onClick={handleResetForm}
                className="h-8 border-neutral-700 bg-neutral-900 px-3 text-xs text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
              >
                Reset
              </Button>
            )}

            {mode === "add" && loadedData?.exists_in_db && (
              <Button
                type="button"
                onClick={() => onOpenExisting?.(loadedData.existing_id!)}
                className="h-8 bg-neutral-800 border border-neutral-700 px-3 text-xs font-semibold text-neutral-100 hover:bg-neutral-700 flex items-center gap-1.5 duration-200"
              >
                <ExternalLink size={13} className="text-neutral-400" />
                <span>Open Video</span>
              </Button>
            )}

            {!(mode === "add" && loadedData?.exists_in_db) && (
              <Button
                type="submit"
                className="h-8 bg-white text-black px-3 text-xs font-semibold  hover:bg-neutral-200"
                disabled={isSubmitDisabled}
              >
                {isSubmitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {mode === "edit" ? "Update" : "Add Video"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
