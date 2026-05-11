"use client";

import { useForm } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

export type YoutubeVideoFormMode = "add" | "edit";

export interface YoutubeVideoFormInitialValues {
  id?: string;
  youtube_id?: string;
  youtube_title?: string;
  duration_seconds?: number | null;
  view_count?: number;
  published_at?: string | null;
}

interface YoutubeVideoFormProps {
  action: (formData: FormData) => void | Promise<void>;
  mode?: YoutubeVideoFormMode;
  initialValues?: YoutubeVideoFormInitialValues;
  onClose?: () => void;
}

export default function YoutubeVideoForm({
  action,
  mode = "add",
  initialValues = {},
  onClose,
}: YoutubeVideoFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isValid, isDirty, isSubmitting },
  } = useForm<{
    youtube_id: string;
    youtube_title: string;
    duration_seconds: number;
    view_count: number;
    published_at: string;
  }>({
    mode: "onChange",
    defaultValues: {
      youtube_id: initialValues.youtube_id || "",
      youtube_title: initialValues.youtube_title || "",
      duration_seconds: initialValues.duration_seconds || 0,
      view_count: initialValues.view_count || 0,
      published_at: initialValues.published_at ? initialValues.published_at.split('T')[0] : "",
    },
  });

  const finalCanSubmit = isValid && (mode === "add" || isDirty);
  const isSubmitDisabled = !finalCanSubmit || isSubmitting;

  const handleResetForm = () => {
    reset();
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
      <div className="flex-1 space-y-10 overflow-y-auto px-6 py-5">
        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Video Details</h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="youtube_id" className="text-zinc-300 text-sm">
                YouTube Video ID <span className="text-red-500">*</span>
              </Label>
              <Input
                id="youtube_id"
                placeholder="e.g. dQw4w9WgXcQ"
                className="h-11 border-zinc-800 bg-zinc-900 text-white"
                aria-invalid={!!errors.youtube_id}
                {...register("youtube_id", {
                  required: "YouTube ID is required",
                })}
              />
              {errors.youtube_id && (
                <p className="text-xs text-red-500">{errors.youtube_id.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="youtube_title" className="text-zinc-300 text-sm">
                Video Title <span className="text-red-500">*</span>
              </Label>
              <Input
                id="youtube_title"
                placeholder="e.g. Rick Astley - Never Gonna Give You Up"
                className="h-11 border-zinc-800 bg-zinc-900 text-white"
                aria-invalid={!!errors.youtube_title}
                {...register("youtube_title", {
                  required: "Title is required",
                })}
              />
              {errors.youtube_title && (
                <p className="text-xs text-red-500">{errors.youtube_title.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="duration_seconds" className="text-zinc-300 text-sm">
                Duration (Seconds)
              </Label>
              <Input
                id="duration_seconds"
                type="number"
                className="h-11 border-zinc-800 bg-zinc-900 text-white"
                {...register("duration_seconds", { valueAsNumber: true })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="view_count" className="text-zinc-300 text-sm">
                View Count
              </Label>
              <Input
                id="view_count"
                type="number"
                className="h-11 border-zinc-800 bg-zinc-900 text-white"
                {...register("view_count", { valueAsNumber: true })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="published_at" className="text-zinc-300 text-sm">
                Published At
              </Label>
              <Input
                id="published_at"
                type="date"
                className="h-11 border-zinc-800 bg-zinc-900 text-white"
                {...register("published_at")}
              />
            </div>
          </div>
        </section>
      </div>


      <div
        className={cn(
          "flex-shrink-0 overflow-hidden border-t bg-zinc-950 px-6 transition-[max-height,opacity,padding,border-color,transform] duration-300 ease-out",
          finalCanSubmit
            ? "max-h-16 border-zinc-800 py-2.5 opacity-100 translate-y-0"
            : "max-h-0 border-transparent py-0 opacity-0 translate-y-2 pointer-events-none"
        )}
        aria-hidden={!finalCanSubmit}
      >
        <div className="flex items-center justify-between gap-4 text-xs">
          <div className="min-w-0 text-zinc-500" />
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleResetForm}
              className="h-8 border-zinc-700 bg-zinc-900 px-3 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            >
              Reset
            </Button>

            <Button
              type="submit"
              className="h-8 bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-500"
              disabled={isSubmitDisabled}
            >
              {isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {mode === "edit" ? "Update" : "Add Video"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
