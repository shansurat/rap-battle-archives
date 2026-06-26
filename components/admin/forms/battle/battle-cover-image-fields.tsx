import { useFormContext } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { BattleFormInitialValues } from "@/types/admin/battle-form";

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
  const { register, watch } = useFormContext<BattleFormInitialValues>();

  return (
    <section className="space-y-6">
      <div className="border-b border-neutral-800 pb-2">
        <h2 className="text-base font-semibold text-neutral-100">CoverImage</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-1.5">
          <div
            onClick={() => coverImageInputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setIsCoverImageDragging(true);
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              setIsCoverImageDragging(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setIsCoverImageDragging(false);
              const file = event.dataTransfer.files?.[0];
              if (file) {
                updateCoverImagePreview(file);
              }
            }}
            className={`relative w-full aspect-video border border-dashed rounded-none cursor-pointer transition-colors overflow-hidden ${
              isCoverImageDragging
                ? "border-purple-500 bg-neutral-800"
                : "border-neutral-700 bg-neutral-900 hover:border-neutral-500"
            }`}
          >
            {coverImagePreviewUrl ? (
              <>
                <Image
                  src={coverImagePreviewUrl}
                  alt="CoverImage preview"
                  fill
                  unoptimized
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-black/70 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center text-sm text-white text-center p-4">
                  Drag and drop cover image here, or click to browse.
                </div>
              </>
            ) : (
              <div className="h-full w-full p-4 flex flex-col items-center justify-center text-center gap-3">
                <p className="text-sm text-neutral-400">
                  Drag and drop cover image here, or click to browse.
                </p>
              </div>
            )}
          </div>
          <p className="text-xs text-neutral-500">
            Use a 16:9 ratio cover image for best presentation.
          </p>

          <input
            id="cover_image_image"
            name="cover_image_image"
            type="file"
            accept="image/*"
            className="hidden"
            ref={coverImageInputRef}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                updateCoverImagePreview(file);
              }
            }}
          />
          <input
            type="hidden"
            name="remove_cover_image"
            value={coverImageRemoved ? "true" : "false"}
          />

          {coverImagePreviewUrl ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={removeCoverImage}
              className="border-purple-500/30 text-neutral-400 hover:bg-white text-black/10 hover:text-purple-300 text-xs"
            >
              Remove CoverImage
            </Button>
          ) : null}
        </div>

        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label
              htmlFor="cover_image.alt_text"
              className={`text-sm ${!coverImagePreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
            >
              Alt Text {coverImagePreviewUrl && <span className="text-neutral-300">*</span>}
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
              Caption {coverImagePreviewUrl && <span className="text-neutral-300">*</span>}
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
              aria-required={!!coverImagePreviewUrl}
              {...register("cover_image.credit")}
            />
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
              aria-required={!!coverImagePreviewUrl}
              {...register("cover_image.source_url")}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
