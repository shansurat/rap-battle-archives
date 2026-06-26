import { useFormContext } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { BattleFormInitialValues } from "@/types/admin/battle-form";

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
  const { register, watch } = useFormContext<BattleFormInitialValues>();

  return (
    <section className="space-y-6">
      <div className="border-b border-neutral-800 pb-2">
        <h2 className="text-base font-semibold text-neutral-100">Poster</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-1.5">
          <div
            onClick={() => posterInputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setIsPosterDragging(true);
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              setIsPosterDragging(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setIsPosterDragging(false);
              const file = event.dataTransfer.files?.[0];
              if (file) {
                updatePosterPreview(file);
              }
            }}
            className={`relative w-full aspect-[4/5] border border-dashed rounded-none cursor-pointer transition-colors overflow-hidden ${
              isPosterDragging
                ? "border-purple-500 bg-neutral-800"
                : "border-neutral-700 bg-neutral-900 hover:border-neutral-500"
            }`}
          >
            {posterPreviewUrl ? (
              <>
                <Image
                  src={posterPreviewUrl}
                  alt="Poster preview"
                  fill
                  unoptimized
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-black/70 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center text-sm text-white text-center p-4">
                  Drag and drop poster here, or click to browse.
                </div>
              </>
            ) : (
              <div className="h-full w-full p-4 flex flex-col items-center justify-center text-center gap-3">
                <p className="text-sm text-neutral-400">
                  Drag and drop poster here, or click to browse.
                </p>
              </div>
            )}
          </div>
          <p className="text-xs text-neutral-500">
            Use a 3:4 ratio poster for best presentation.
          </p>

          <input
            id="poster_image"
            name="poster_image"
            type="file"
            accept="image/*"
            className="hidden"
            ref={posterInputRef}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                updatePosterPreview(file);
              }
            }}
          />
          <input
            type="hidden"
            name="remove_poster"
            value={posterRemoved ? "true" : "false"}
          />

          {posterPreviewUrl ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={removePoster}
              className="border-purple-500/30 text-neutral-400 hover:bg-white text-black/10 hover:text-purple-300 text-xs"
            >
              Remove Poster
            </Button>
          ) : null}
        </div>

        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label
              htmlFor="poster.alt_text"
              className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
            >
              Alt Text {posterPreviewUrl && <span className="text-neutral-300">*</span>}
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
              Caption {posterPreviewUrl && <span className="text-neutral-300">*</span>}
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
              aria-required={!!posterPreviewUrl}
              {...register("poster.credit")}
            />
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
              aria-required={!!posterPreviewUrl}
              {...register("poster.source_url")}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
