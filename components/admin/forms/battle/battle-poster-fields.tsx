import { useFormContext } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { BattleFormInitialValues } from "@/types/admin/battle-form";
import { AdminImageDropzone } from "./../admin-image-dropzone";

interface BattlePosterFieldsProps {
  posterInputRef: React.MutableRefObject<HTMLInputElement | null>;
  posterPreviewUrl: string | null;
  isPosterDragging: boolean;
  setIsPosterDragging: React.Dispatch<React.SetStateAction<boolean>>;
  updatePosterPreview: (file: File) => void;
  removePoster: () => void;
  posterRemoved: boolean;
}

export function BattlePosterFields({
  posterInputRef,
  posterPreviewUrl,
  isPosterDragging,
  setIsPosterDragging,
  updatePosterPreview,
  removePoster,
  posterRemoved,
}: BattlePosterFieldsProps) {
  const { register, watch, formState: { errors } } = useFormContext<BattleFormInitialValues>();

  return (
    <section className="space-y-6">
      <div className="border-b border-neutral-800 pb-2">
        <h2 className="text-base font-semibold text-neutral-100">Poster</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <AdminImageDropzone
          previewUrl={posterPreviewUrl}
          inputRef={posterInputRef}
          isDragging={isPosterDragging}
          setIsDragging={setIsPosterDragging}
          onFileSelect={updatePosterPreview}
          onRemove={removePoster}
          aspectRatio="aspect-[4/5]"
          helperText="Drag and drop poster here, or click to browse."
          description="Use a 3:4 ratio poster for best presentation."
          inputId="poster_image"
        />

        <input
          type="hidden"
          name="remove_poster"
          value={posterRemoved ? "true" : "false"}
        />

        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label
              htmlFor="poster.alt_text"
              className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
            >
              Alt Text
            </Label>
            <Input
              id="poster.alt_text"
              placeholder="Description of the poster"
              className="h-11 border-neutral-800 bg-neutral-900 text-white"
              disabled={!posterPreviewUrl}
              aria-required={!!posterPreviewUrl}
              {...register("poster.alt_text")}
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="poster.caption"
              className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
            >
              Caption
            </Label>
            <Input
              id="poster.caption"
              placeholder="e.g. Official poster"
              className="h-11 border-neutral-800 bg-neutral-900 text-white"
              disabled={!posterPreviewUrl}
              aria-required={!!posterPreviewUrl}
              {...register("poster.caption")}
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="poster.credit"
              className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
            >
              Credit {posterPreviewUrl && <span className="text-neutral-300">*</span>}
            </Label>
            <Input
              id="poster.credit"
              placeholder="Designer or source credit"
              className="h-11 border-neutral-800 bg-neutral-900 text-white"
              disabled={!posterPreviewUrl}
              aria-invalid={!!errors.poster?.credit}
              {...register("poster.credit", {
                validate: (value) => {
                  if (posterPreviewUrl && !value?.trim()) {
                    return "Credit is required when poster is set";
                  }
                  return true;
                },
              })}
            />
            {errors.poster?.credit && (
              <p className="text-xs text-neutral-300">
                {errors.poster.credit.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="poster.source_url"
              className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
            >
              Source URL {posterPreviewUrl && <span className="text-neutral-300">*</span>}
            </Label>
            <Input
              id="poster.source_url"
              type="url"
              placeholder="https://..."
              className="h-11 border-neutral-800 bg-neutral-900 text-white"
              disabled={!posterPreviewUrl}
              aria-invalid={!!errors.poster?.source_url}
              {...register("poster.source_url", {
                validate: (value) => {
                  if (posterPreviewUrl && !value?.trim()) {
                    return "Source URL is required when poster is set";
                  }
                  return true;
                },
              })}
            />
            {errors.poster?.source_url && (
              <p className="text-xs text-neutral-300">
                {errors.poster.source_url.message}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
