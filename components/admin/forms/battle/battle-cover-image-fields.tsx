import { useFormContext } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { BattleFormInitialValues } from "@/types/admin/battle-form";
import { AdminImageDropzone } from "./../admin-image-dropzone";

interface BattleCoverImageFieldsProps {
  coverImageInputRef: React.MutableRefObject<HTMLInputElement | null>;
  coverImagePreviewUrl: string | null;
  isCoverImageDragging: boolean;
  setIsCoverImageDragging: React.Dispatch<React.SetStateAction<boolean>>;
  updateCoverImagePreview: (file: File) => void;
  removeCoverImage: () => void;
  coverImageRemoved: boolean;
}

export function BattleCoverImageFields({
  coverImageInputRef,
  coverImagePreviewUrl,
  isCoverImageDragging,
  setIsCoverImageDragging,
  updateCoverImagePreview,
  removeCoverImage,
  coverImageRemoved,
}: BattleCoverImageFieldsProps) {
  const { register, watch, formState: { errors } } = useFormContext<BattleFormInitialValues>();

  return (
    <section className="space-y-6">
      <div className="border-b border-neutral-800 pb-2">
        <h2 className="text-base font-semibold text-neutral-100">Cover Image</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <AdminImageDropzone
          previewUrl={coverImagePreviewUrl}
          inputRef={coverImageInputRef}
          isDragging={isCoverImageDragging}
          setIsDragging={setIsCoverImageDragging}
          onFileSelect={updateCoverImagePreview}
          onRemove={removeCoverImage}
          helperText="Drag and drop cover image here, or click to browse."
          description="Use a 16:9 ratio cover image for best presentation."
          inputId="cover_image_image"
        />
        <input
          type="hidden"
          name="remove_cover_image"
          value={coverImageRemoved ? "true" : "false"}
        />

        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label
              htmlFor="cover_image.alt_text"
              className={`text-sm ${!coverImagePreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
            >
              Alt Text
            </Label>
            <Input
              id="cover_image.alt_text"
              placeholder="Description of the cover image"
              className="h-11 border-neutral-800 bg-neutral-900 text-white"
              disabled={!coverImagePreviewUrl}
              aria-required={!!coverImagePreviewUrl}
              {...register("cover_image.alt_text")}
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="cover_image.caption"
              className={`text-sm ${!coverImagePreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
            >
              Caption
            </Label>
            <Input
              id="cover_image.caption"
              placeholder="e.g. Official cover image"
              className="h-11 border-neutral-800 bg-neutral-900 text-white"
              disabled={!coverImagePreviewUrl}
              aria-required={!!coverImagePreviewUrl}
              {...register("cover_image.caption")}
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="cover_image.credit"
              className={`text-sm ${!coverImagePreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
            >
              Credit {coverImagePreviewUrl && <span className="text-neutral-300">*</span>}
            </Label>
            <Input
              id="cover_image.credit"
              placeholder="Designer or source credit"
              className="h-11 border-neutral-800 bg-neutral-900 text-white"
              disabled={!coverImagePreviewUrl}
              aria-invalid={!!errors.cover_image?.credit}
              {...register("cover_image.credit", {
                validate: (value) => {
                  if (coverImagePreviewUrl && !value?.trim()) {
                    return "Credit is required when cover image is set";
                  }
                  return true;
                },
              })}
            />
            {errors.cover_image?.credit && (
              <p className="text-xs text-neutral-300">
                {errors.cover_image.credit.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="cover_image.source_url"
              className={`text-sm ${!coverImagePreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
            >
              Source URL {coverImagePreviewUrl && <span className="text-neutral-300">*</span>}
            </Label>
            <Input
              id="cover_image.source_url"
              type="url"
              placeholder="https://..."
              className="h-11 border-neutral-800 bg-neutral-900 text-white"
              disabled={!coverImagePreviewUrl}
              aria-invalid={!!errors.cover_image?.source_url}
              {...register("cover_image.source_url", {
                validate: (value) => {
                  if (coverImagePreviewUrl && !value?.trim()) {
                    return "Source URL is required when cover image is set";
                  }
                  return true;
                },
              })}
            />
            {errors.cover_image?.source_url && (
              <p className="text-xs text-neutral-300">
                {errors.cover_image.source_url.message}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
