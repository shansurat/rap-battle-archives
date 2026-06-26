"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useForm, FormProvider } from "react-hook-form";
import { Loader2 } from "@/components/ui/icons";
import Compressor from "compressorjs";
import { toast } from "@/components/ui/sonner";
import { cn, showErrorToast } from "@/lib/utils";
import { Button } from "@/components/ui/button";

import { BattleFormMode, BattleFormInitialValues, BattleFormProps, BattleActionResult } from "@/types/admin/battle-form";

import { BattleParticipantsFields } from "@/components/admin/forms/battle/battle-participants-fields";
import { BattleBasicInfoFields } from "@/components/admin/forms/battle/battle-basic-info-fields";
import { BattlePosterFields } from "@/components/admin/forms/battle/battle-poster-fields";
import { BattleCoverImageFields } from "@/components/admin/forms/battle/battle-cover-image-fields";
import { BattleVideosFields } from "@/components/admin/forms/battle/battle-videos-fields";
import { BattleJudgementsFields } from "@/components/admin/forms/battle/battle-judgements-fields";
import { BattlePublishingFields } from "@/components/admin/forms/battle/battle-publishing-fields";

export default function BattleForm({
  action,
  mode = "add",
  initialValues = {},
  onSlugChange,
  showParticipantsSection = true,
  activeTab,
}: BattleFormProps) {
  const [emceeNames, setEmceeNames] = useState<Record<string, string>>({});
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const names: Record<string, string> = {};
    if (initialValues.host_id && initialValues.host?.stage_name) {
      names[initialValues.host_id] = initialValues.host.stage_name;
    }
    if (initialValues.participants) {
      initialValues.participants.forEach((p) => {
        if (p.emcee_id && p.emcee_name) {
          names[p.emcee_id] = p.emcee_name;
        }
      });
    }
    if (initialValues.battle_judgments) {
      initialValues.battle_judgments.forEach((j) => {
        if (j.emcee_id && j.emcee_name) {
          names[j.emcee_id] = j.emcee_name;
        }
      });
    }
    setEmceeNames(names);
  }, [initialValues]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const methods = useForm<BattleFormInitialValues>({
    mode: "onChange",
    defaultValues: {
      slug: initialValues.slug || "",
      name: initialValues.name || "",
      event_id: initialValues.event_id || "",
      tournament_id: initialValues.tournament_id || "",
      division_id: initialValues.division_id || "",
      tournament_stage: initialValues.tournament_stage || "",
      match_format: initialValues.match_format || "1v1",
      vocal_format: initialValues.vocal_format || "a_cappella",
      primary_language: initialValues.primary_language || "Tagalog",
      is_promo: initialValues.is_promo || false,
      is_tryout: initialValues.is_tryout || false,
      host_id: initialValues.host_id || "",
      guest_host_name: initialValues.guest_host_name || "",
      status: initialValues.status || "draft",
      winner: initialValues.winner || null,
      poster: initialValues.poster || { alt_text: "", caption: "", credit: "", source_url: "", public_url: "" },
      cover_image: initialValues.cover_image || { alt_text: "", caption: "", credit: "", source_url: "", public_url: "" },
      participants: initialValues.participants || [],
      youtube_parts: [...(initialValues.youtube_parts || [])].sort((a, b) => (a.part_index || 0) - (b.part_index || 0)),
      battle_judgments: initialValues.battle_judgments || [],
    },
  });

  const {
    handleSubmit,
    formState: { isValid, isDirty, isSubmitting },
    setValue,
    watch,
    reset,
  } = methods;

  const posterInputRef = useRef<HTMLInputElement | null>(null);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(
    initialValues.poster?.public_url || null,
  );
  const hasPosterRef = useRef(!!initialValues.poster?.public_url);
  const [posterRemoved, setPosterRemoved] = useState(false);
  const [isPosterDragging, setIsPosterDragging] = useState(false);
  const [posterChanged, setPosterChanged] = useState(false);

  const coverImageInputRef = useRef<HTMLInputElement | null>(null);
  const [coverImagePreviewUrl, setCoverImagePreviewUrl] = useState<string | null>(
    initialValues.cover_image?.public_url || null,
  );
  const hasCoverImageRef = useRef(!!initialValues.cover_image?.public_url);
  const [coverImageRemoved, setCoverImageRemoved] = useState(false);
  const [isCoverImageDragging, setIsCoverImageDragging] = useState(false);
  const [coverImageChanged, setCoverImageChanged] = useState(false);

  const [hasManuallyEditedSlug, setHasManuallyEditedSlug] = useState(false);

  const watchedSlug = watch("slug");

  useEffect(() => {
    if (onSlugChange && watchedSlug) {
      onSlugChange(watchedSlug);
    }
  }, [watchedSlug, onSlugChange]);

  const updatedAtLabel = useMemo(() => {
    if (!initialValues.updated_at) return null;
    return new Date(initialValues.updated_at).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  }, [initialValues.updated_at]);

  const watchedParticipantsForSides = watch("participants");
  const sideNames = useMemo(() => {
    const participantsList = watchedParticipantsForSides || [];
    const sides = Array.from(new Set(participantsList.map((p) => p.team_side))).filter(Boolean).sort();
    
    if (sides.length === 0) {
      return [
        { value: "a", label: "Side A" },
        { value: "b", label: "Side B" },
      ];
    }

    return sides.map((side) => {
      const names = participantsList
        .filter((p) => p.team_side === side)
        .map((p) => {
          if (p.billed_as) return p.billed_as;
          if (p.emcee_id) {
            return emceeNames[p.emcee_id] || "Unknown Emcee";
          }
          return "Unknown Emcee";
        })
        .filter(Boolean)
        .join(" / ");
      
      return {
        value: side,
        label: `Side ${side.toUpperCase()} (${names || "Empty"})`,
      };
    });
  }, [watchedParticipantsForSides, emceeNames]);

  const visualTitle = useMemo(() => {
    const battleName = watch("name");
    if (battleName) return battleName;
    
    const participantsList = watchedParticipantsForSides || [];
    const sides = Array.from(new Set(participantsList.map((p) => p.team_side))).filter(Boolean).sort();
    
    if (sides.length === 0) return "";
    
    const sideStrings = sides.map(side =>
      participantsList
        .filter((p) => p.team_side === side)
        .map((p) => p.billed_as || (p.emcee_id ? emceeNames[p.emcee_id] : null) || "")
        .filter(Boolean)
        .join(" / ")
    );

    if (sideStrings.length > 1) {
      return sideStrings.join(" vs ");
    } else if (sideStrings.length === 1 && sideStrings[0]) {
      return `${sideStrings[0]} Exhibition`;
    }
    return "";
  }, [watch, watchedParticipantsForSides, emceeNames]);

  useEffect(() => {
    if (mode === "add" && visualTitle && !hasManuallyEditedSlug) {
      const generatedSlug = visualTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      if (generatedSlug && generatedSlug !== watchedSlug) {
        setValue("slug", generatedSlug, { shouldValidate: true, shouldDirty: true });
      }
    }
  }, [visualTitle, mode, hasManuallyEditedSlug, setValue, watchedSlug]);

  const posterMetadataComplete =
    !posterPreviewUrl ||
    (!!watch("poster.alt_text")?.trim() &&
      !!watch("poster.caption")?.trim() &&
      !!watch("poster.credit")?.trim() &&
      !!watch("poster.source_url")?.trim());

  const coverImageMetadataComplete =
    !coverImagePreviewUrl ||
    (!!watch("cover_image.alt_text")?.trim() &&
      !!watch("cover_image.caption")?.trim() &&
      !!watch("cover_image.credit")?.trim() &&
      !!watch("cover_image.source_url")?.trim());

  function removePoster() {
    if (posterPreviewUrl && !initialValues.poster?.public_url) {
      URL.revokeObjectURL(posterPreviewUrl);
    }

    hasPosterRef.current = false;
    setPosterPreviewUrl(null);
    if (initialValues.poster?.public_url) {
      setPosterRemoved(true);
    } else {
      setPosterRemoved(false);
    }

    if (posterInputRef.current) {
      posterInputRef.current.value = "";
    }

    setValue("poster.alt_text", "");
    setValue("poster.caption", "");
    setValue("poster.credit", "");
    setValue("poster.source_url", "");
    setPosterChanged(false);
  }

  function updatePosterPreview(file: File) {
    if (!file.type.startsWith("image/")) return;

    new Compressor(file, {
      quality: 0.84,
      width: 1800,
      height: 2400,
      resize: "contain",
      mimeType: "image/webp",
      success(result) {
        if (posterPreviewUrl && posterPreviewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(posterPreviewUrl);
        }

        const url = URL.createObjectURL(result);
        setPosterPreviewUrl(url);
        hasPosterRef.current = true;
        setPosterRemoved(false);

        const dataTransfer = new DataTransfer();
        const compressedFile = new File([result], file.name.replace(/\.[^/.]+$/, ".webp"), {
          type: "image/webp",
          lastModified: Date.now(),
        });
        dataTransfer.items.add(compressedFile);

        if (posterInputRef.current) {
          posterInputRef.current.files = dataTransfer.files;
          setPosterChanged(true);
        }
      },
      error(err) {
        console.error("Poster compression error:", err.message);
      },
    });
  }

  function removeCoverImage() {
    if (coverImagePreviewUrl && !initialValues.cover_image?.public_url) {
      URL.revokeObjectURL(coverImagePreviewUrl);
    }

    hasCoverImageRef.current = false;
    setCoverImagePreviewUrl(null);
    if (initialValues.cover_image?.public_url) {
      setCoverImageRemoved(true);
    } else {
      setCoverImageRemoved(false);
    }

    if (coverImageInputRef.current) {
      coverImageInputRef.current.value = "";
    }

    setValue("cover_image.alt_text", "");
    setValue("cover_image.caption", "");
    setValue("cover_image.credit", "");
    setValue("cover_image.source_url", "");
    setCoverImageChanged(false);
  }

  function updateCoverImagePreview(file: File) {
    if (!file.type.startsWith("image/")) return;

    new Compressor(file, {
      quality: 0.84,
      width: 1920,
      height: 1080,
      resize: "contain",
      mimeType: "image/webp",
      success(result) {
        if (coverImagePreviewUrl && coverImagePreviewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(coverImagePreviewUrl);
        }

        const url = URL.createObjectURL(result);
        setCoverImagePreviewUrl(url);
        hasCoverImageRef.current = true;
        setCoverImageRemoved(false);

        const dataTransfer = new DataTransfer();
        const compressedFile = new File([result], file.name.replace(/\.[^/.]+$/, ".webp"), {
          type: "image/webp",
          lastModified: Date.now(),
        });
        dataTransfer.items.add(compressedFile);

        if (coverImageInputRef.current) {
          coverImageInputRef.current.files = dataTransfer.files;
          setCoverImageChanged(true);
        }
      },
      error(err) {
        console.error("Cover image compression error:", err.message);
      },
    });
  }

  const finalCanSubmit = isValid && posterMetadataComplete && coverImageMetadataComplete && (mode === "add" || isDirty || posterChanged || posterRemoved || coverImageChanged || coverImageRemoved);
  const isSubmitDisabled = !finalCanSubmit || isSubmitting;

  const handleResetForm = () => {
    reset();
    if (initialValues.poster?.public_url) {
      setPosterPreviewUrl(initialValues.poster.public_url);
      hasPosterRef.current = true;
    } else {
      setPosterPreviewUrl(null);
      hasPosterRef.current = false;
    }
    setPosterChanged(false);
    setPosterRemoved(false);

    if (initialValues.cover_image?.public_url) {
      setCoverImagePreviewUrl(initialValues.cover_image.public_url);
      hasCoverImageRef.current = true;
    } else {
      setCoverImagePreviewUrl(null);
      hasCoverImageRef.current = false;
    }
    setCoverImageChanged(false);
    setCoverImageRemoved(false);
  };

  return (
    <FormProvider {...methods}>
      <form
        id="battle-form"
        onSubmit={handleSubmit(async (data, event) => {
          const formElement = event?.target as HTMLFormElement;
          const formData = new FormData(formElement);

          formData.set("slug", data.slug || "");
          formData.set("name", data.name || "");
          formData.set("event_id", data.event_id || "");
          formData.set("tournament_id", data.tournament_id || "");
          formData.set("division_id", data.division_id || "");
          formData.set("tournament_stage", data.tournament_stage || "");
          formData.set("match_format", data.match_format || "1v1");
          formData.set("vocal_format", data.vocal_format || "a_cappella");
          formData.set("primary_language", data.primary_language || "Tagalog");
          formData.set("is_promo", String(data.is_promo || false));
          formData.set("is_tryout", String(data.is_tryout || false));
          formData.set("host_id", data.host_id || "");
          formData.set("guest_host_name", data.guest_host_name || "");
          formData.set("status", data.status || "draft");
          formData.set("winner_json", JSON.stringify(data.winner || []));
          formData.set("participants_json", JSON.stringify(data.participants || []));
          formData.set("youtube_parts_json", JSON.stringify(data.youtube_parts || []));
          formData.set("battle_judgments_json", JSON.stringify(data.battle_judgments || []));
          formData.set("poster_alt_text", data.poster?.alt_text || "");
          formData.set("poster_caption", data.poster?.caption || "");
          formData.set("poster_credit", data.poster?.credit || "");
          formData.set("poster_source_url", data.poster?.source_url || "");
          
          if (posterRemoved) {
            formData.set("remove_poster", "true");
          }

          formData.set("cover_image_alt_text", data.cover_image?.alt_text || "");
          formData.set("cover_image_caption", data.cover_image?.caption || "");
          formData.set("cover_image_credit", data.cover_image?.credit || "");
          formData.set("cover_image_source_url", data.cover_image?.source_url || "");
          
          if (coverImageRemoved) {
            formData.set("remove_cover_image", "true");
          }
          
          if (mode === "edit" && initialValues.id) {
            formData.set("battle_id", initialValues.id);
          }

          const result = await action(formData) as BattleActionResult;

          if (result?.ok) {
            toast.success(
              mode === "edit"
                ? "Battle updated successfully."
                : "Battle created successfully.",
            );
            reset(data);
            return;
          }

          const errorMessage = result?.error || (mode === "edit" ? "Unable to update battle." : "Unable to create battle.");
          showErrorToast(errorMessage);
        })}
        className="flex flex-col h-full w-full overflow-hidden"
        noValidate
      >
        <div className="flex-1 overflow-y-auto space-y-10 px-6 py-5">
          {(activeTab === "participants" || (!activeTab && showParticipantsSection) || (mode === "add" && showParticipantsSection)) && (
            <BattleParticipantsFields emceeNames={emceeNames} setEmceeNames={setEmceeNames} />
          )}

          {(!activeTab || activeTab === "details") && (
            <>
              <BattleBasicInfoFields setEmceeNames={setEmceeNames} />
              
              <BattlePosterFields 
                posterInputRef={posterInputRef}
                posterPreviewUrl={posterPreviewUrl}
                isPosterDragging={isPosterDragging}
                setIsPosterDragging={setIsPosterDragging}
                updatePosterPreview={updatePosterPreview}
                removePoster={removePoster}
                posterRemoved={posterRemoved}
              />

              <BattleCoverImageFields 
                coverImageInputRef={coverImageInputRef}
                coverImagePreviewUrl={coverImagePreviewUrl}
                isCoverImageDragging={isCoverImageDragging}
                setIsCoverImageDragging={setIsCoverImageDragging}
                updateCoverImagePreview={updateCoverImagePreview}
                removeCoverImage={removeCoverImage}
                coverImageRemoved={coverImageRemoved}
              />
            </>
          )}

          {activeTab === "videos" && (
            <BattleVideosFields />
          )}

          {activeTab === "judgements" && (
            <BattleJudgementsFields sideNames={sideNames} setEmceeNames={setEmceeNames} />
          )}

          {(!activeTab || activeTab === "details") && (
            <BattlePublishingFields 
              mode={mode} 
              originalSlug={initialValues.slug || ""}
              setHasManuallyEditedSlug={setHasManuallyEditedSlug}
            />
          )}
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
            <div className="min-w-0 text-neutral-500">
              {mounted && mode === "edit" && updatedAtLabel ? (
                <span>
                  Last updated at:{" "}
                  <span className="text-neutral-400">{updatedAtLabel}</span>
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleResetForm}
                className="h-8 border-neutral-700 bg-neutral-900 px-3 text-xs text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
              >
                Reset
              </Button>

              <Button
                type="submit"
                className="h-8 bg-white text-black px-3 text-xs font-semibold hover:bg-white -purple-900/20"
                disabled={isSubmitDisabled}
              >
                {isSubmitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {mode === "edit" ? "Update" : "Create"}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </FormProvider>
  );
}
