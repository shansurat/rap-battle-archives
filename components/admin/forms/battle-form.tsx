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
      posters: initialValues.posters && initialValues.posters.length > 0
        ? initialValues.posters.map((p, idx) => ({
            id: p.id,
            image_id: p.image_id,
            public_url: p.public_url,
            is_main: p.is_main ?? (idx === 0),
            sort_order: p.sort_order ?? idx,
            alt_text: p.alt_text || "",
            caption: p.caption || "",
            credit: p.credit || "",
            source_url: p.source_url || "",
          }))
        : initialValues.poster?.public_url
        ? [{
            public_url: initialValues.poster.public_url,
            is_main: true,
            sort_order: 0,
            alt_text: initialValues.poster.alt_text || "",
            caption: initialValues.poster.caption || "",
            credit: initialValues.poster.credit || "",
            source_url: initialValues.poster.source_url || "",
          }]
        : [],
      cover_image: initialValues.cover_image || { alt_text: "", caption: "", credit: "", source_url: "", public_url: "" },
      participants: (initialValues.participants || []).map((p) => ({
        ...p,
        emcee_id: p.emcee_id || "",
        guest_name: p.guest_name ?? null,
      })),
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

  const [postersChanged, setPostersChanged] = useState(false);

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
          if (p.guest_name) return p.guest_name;
          return "Unknown Emcee";
        })
        .filter(Boolean)
        .join(" / ");
      
      return {
        value: side,
        label: names || `Side ${side.toUpperCase()}`,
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
        .map((p) => p.billed_as || (p.emcee_id ? emceeNames[p.emcee_id] : null) || p.guest_name || "")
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

  const watchedPosters = watch("posters") || [];
  const activePosters = watchedPosters.filter((p) => !p.is_removed);
  const posterMetadataComplete = activePosters.every(
    (p) => !!p.credit?.trim() && !!p.source_url?.trim()
  );

  const coverImageMetadataComplete =
    !coverImagePreviewUrl ||
    (!!watch("cover_image.credit")?.trim() &&
      !!watch("cover_image.source_url")?.trim());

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
      resize: "cover",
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

  const finalCanSubmit = isValid && posterMetadataComplete && coverImageMetadataComplete && (mode === "add" || isDirty || postersChanged || coverImageChanged || coverImageRemoved);
  const isSubmitDisabled = !finalCanSubmit || isSubmitting;

  const handleResetForm = () => {
    reset();
    setPostersChanged(false);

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

          // Multi-poster serialization
          const currentPosters = data.posters || [];
          const activePostersList = currentPosters.filter((p) => !p.is_removed);
          const postersPayload = activePostersList.map((p, idx) => ({
            id: p.id,
            image_id: p.image_id,
            file_key: p.file ? `poster_file_${idx}` : undefined,
            is_main: p.is_main,
            sort_order: typeof p.sort_order === "number" ? p.sort_order : idx,
            alt_text: p.alt_text || "",
            caption: p.caption || "",
            credit: p.credit || "",
            source_url: p.source_url || "",
          }));

          const removedPostersPayload = currentPosters
            .filter((p) => p.is_removed && p.image_id)
            .map((p) => ({
              id: p.id,
              image_id: p.image_id,
              is_removed: true,
            }));

          formData.set("posters_json", JSON.stringify([...postersPayload, ...removedPostersPayload]));

          activePostersList.forEach((p, idx) => {
            if (p.file) {
              formData.append(`poster_file_${idx}`, p.file);
            }
          });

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
            setPostersChanged(false);
            setCoverImageChanged(false);
            setCoverImageRemoved(false);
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
              
              <BattlePosterFields onPostersChanged={() => setPostersChanged(true)} />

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

          {(activeTab === "videos" || (mode === "add" && (watch("youtube_parts")?.length ?? 0) > 0)) && (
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
