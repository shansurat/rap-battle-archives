"use client";

import { useForm } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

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

      <div className="sticky bottom-0 z-20 mt-auto border-t border-zinc-800 bg-zinc-950/95 px-6 py-4">
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-11 border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700 px-6"
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || !isValid || !isDirty}
            className="bg-red-600 text-white font-bold h-11 px-8 hover:bg-red-500 shadow-lg shadow-red-900/20"
          >
            {isSubmitting
              ? mode === "edit"
                ? "Saving..."
                : "Creating..."
              : mode === "edit"
                ? "Save Changes"
                : "Add Video"}
          </Button>
        </div>
      </div>
    </form>
  );
}
