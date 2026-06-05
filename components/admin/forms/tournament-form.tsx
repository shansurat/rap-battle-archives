"use client";

import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import Image from "next/image";
import Compressor from "compressorjs";
import { Check, Loader2, X, Plus, Trash2 } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import LeagueDropdown from "@/components/admin/fields/organization-dropdown";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";
import EmceeChiplist from "@/components/admin/fields/emcee-chiplist";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import TournamentSeriesDropdown from "@/components/admin/fields/tournament-series-dropdown";
import { SlugField } from "@/components/admin/fields/slug-field";
import { toast } from "@/components/ui/sonner";
import { cn, showErrorToast } from "@/lib/utils";

export type TournamentFormMode = "add" | "edit";

export interface TournamentFormInitialValues {
  id?: string;
  name?: string | null;
  slug?: string | null;
  organization_id?: string | null;
  series_id?: string | null;
  year?: number | null;
  placements?: {
    placement: number;
    emcee_ids: string[];
  }[];
  status?: string;
  updated_at?: string | null;
  logo?: {
    id: string;
    public_url?: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
  poster?: {
    id: string;
    public_url?: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
}

type TournamentActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

interface TournamentFormProps {
  action: (formData: FormData) => TournamentActionResult | Promise<TournamentActionResult>;
  mode?: TournamentFormMode;
  initialValues?: TournamentFormInitialValues;
  onLogoChange?: (url: string | null) => void;
  onNameChange?: (name: string) => void;
  onSlugChange?: (slug: string) => void;
  onClose?: () => void;
}

const publishingStatusOptions = [
  { value: "published", label: "Published" },
  { value: "unlisted", label: "Unlisted" },
  { value: "draft", label: "Draft" },
];

export default function TournamentForm({
  action,
  mode = "add",
  initialValues = {},
  onLogoChange,
  onNameChange,
  onSlugChange,
  onClose,
}: TournamentFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isValid, isDirty, isSubmitting },
    watch,
    setValue,
    setError,
    clearErrors,
    reset,
    control,
  } = useForm<{
    name: string;
    slug: string;
    organization_id: string;
    series_id: string;
    year: number;
    placements: {
      placement: number;
      emcee_ids: string[];
    }[];
    status: string;
    logo: {
      alt_text: string;
      caption: string;
      credit: string;
      source_url: string;
    };
    poster: {
      alt_text: string;
      caption: string;
      credit: string;
      source_url: string;
    };
  }>({
    mode: "onChange",
    defaultValues: {
      name: initialValues.name || "",
      slug: initialValues.slug || "",
      organization_id: initialValues.organization_id || "",
      series_id: initialValues.series_id || "",
      year: initialValues.year ?? undefined,
      placements: initialValues.placements || [],
      status: initialValues.status || "published",
      logo: {
        alt_text: initialValues.logo?.alt_text || "",
        caption: initialValues.logo?.caption || "",
        credit: initialValues.logo?.credit || "",
        source_url: initialValues.logo?.source_url || "",
      },
      poster: {
        alt_text: initialValues.poster?.alt_text || "",
        caption: initialValues.poster?.caption || "",
        credit: initialValues.poster?.credit || "",
        source_url: initialValues.poster?.source_url || "",
      },
    },
  });

  const { fields: placementsFields, append: appendPlacement, remove: removePlacement } = useFieldArray({
    control,
    name: "placements",
  });

  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(initialValues.logo?.public_url || null);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(initialValues.poster?.public_url || null);
  const [logoRemoved, setLogoRemoved] = useState(false);
  const [posterRemoved, setPosterRemoved] = useState(false);
  const [logoChanged, setLogoChanged] = useState(false);
  const [posterChanged, setPosterChanged] = useState(false);
  const [isLogoDragging, setIsLogoDragging] = useState(false);
  const [isPosterDragging, setIsPosterDragging] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const posterInputRef = useRef<HTMLInputElement | null>(null);
  const hasLogoRef = useRef(!!initialValues.logo?.public_url);
  const hasPosterRef = useRef(!!initialValues.poster?.public_url);

  const watchedName = watch("name");
  const watchedSlug = watch("slug");
  const selectedLeagueId = watch("organization_id");
  const selectedSeriesId = watch("series_id");
  const watchedStatus = watch("status");

  const watchedLogoAlt = watch("logo.alt_text");
  const watchedLogoCaption = watch("logo.caption");
  const watchedLogoCredit = watch("logo.credit");
  const watchedLogoSource = watch("logo.source_url");
  const watchedPosterAlt = watch("poster.alt_text");
  const watchedPosterCaption = watch("poster.caption");
  const watchedPosterCredit = watch("poster.credit");
  const watchedPosterSource = watch("poster.source_url");

  useEffect(() => {
    if (onNameChange) {
      onNameChange(watchedName || "");
    }
  }, [watchedName, onNameChange]);

  useEffect(() => {
    if (onSlugChange) {
      onSlugChange(watchedSlug || "");
    }
  }, [watchedSlug, onSlugChange]);

  useEffect(() => {
    if (onLogoChange) {
      onLogoChange(logoPreviewUrl);
    }
  }, [logoPreviewUrl, onLogoChange]);

  const updatedAtLabel = initialValues.updated_at
    ? new Date(initialValues.updated_at).toLocaleString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
    })
    : null;

  const logoMetadataComplete =
    !logoPreviewUrl ||
    (!!watchedLogoAlt?.trim() &&
      !!watchedLogoCaption?.trim() &&
      !!watchedLogoCredit?.trim() &&
      !!watchedLogoSource?.trim());
  const posterMetadataComplete =
    !posterPreviewUrl ||
    (!!watchedPosterAlt?.trim() &&
      !!watchedPosterCaption?.trim() &&
      !!watchedPosterCredit?.trim() &&
      !!watchedPosterSource?.trim());

  const finalCanSubmit =
    isValid &&
    watchedName?.trim() &&
    watchedSlug?.trim() &&
    watchedStatus?.trim() &&
    logoMetadataComplete &&
    posterMetadataComplete &&
    !(
      mode === "edit" &&
      !isDirty &&
      !logoChanged &&
      !posterChanged &&
      !logoRemoved &&
      !posterRemoved
    );

  const isSubmitDisabled = !finalCanSubmit || isSubmitting;

  const handleResetForm = () => {
    reset();

    if (initialValues.logo?.public_url) {
      setLogoPreviewUrl(initialValues.logo.public_url);
      hasLogoRef.current = true;
    } else {
      setLogoPreviewUrl(null);
      hasLogoRef.current = false;
    }

    if (initialValues.poster?.public_url) {
      setPosterPreviewUrl(initialValues.poster.public_url);
      hasPosterRef.current = true;
    } else {
      setPosterPreviewUrl(null);
      hasPosterRef.current = false;
    }

    setLogoChanged(false);
    setPosterChanged(false);
    setLogoRemoved(false);
    setPosterRemoved(false);
  };

  function removeLogo() {
    if (logoPreviewUrl && !initialValues.logo?.public_url) URL.revokeObjectURL(logoPreviewUrl);
    hasLogoRef.current = false;
    setLogoPreviewUrl(null);
    setLogoRemoved(!!initialValues.logo?.public_url);
    if (logoInputRef.current) logoInputRef.current.value = "";
    setValue("logo.alt_text", "");
    setValue("logo.caption", "");
    setValue("logo.credit", "");
    setValue("logo.source_url", "");
    setLogoChanged(false);
    clearErrors(["logo.alt_text", "logo.caption", "logo.credit", "logo.source_url"]);
  }

  function removePoster() {
    if (posterPreviewUrl && !initialValues.poster?.public_url) URL.revokeObjectURL(posterPreviewUrl);
    hasPosterRef.current = false;
    setPosterPreviewUrl(null);
    setPosterRemoved(!!initialValues.poster?.public_url);
    if (posterInputRef.current) posterInputRef.current.value = "";
    setValue("poster.alt_text", "");
    setValue("poster.caption", "");
    setValue("poster.credit", "");
    setValue("poster.source_url", "");
    setPosterChanged(false);
    clearErrors(["poster.alt_text", "poster.caption", "poster.credit", "poster.source_url"]);
  }

  function updateLogoPreview(file: File) {
    if (!file.type.startsWith("image/")) return;
    new Compressor(file, {
      quality: 0.8,
      width: 1440,
      height: 1440,
      resize: "contain",
      mimeType: "image/webp",
      success(result) {
        if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) URL.revokeObjectURL(logoPreviewUrl);
        const url = URL.createObjectURL(result);
        setLogoPreviewUrl(url);
        hasLogoRef.current = true;
        setLogoRemoved(false);
        const dataTransfer = new DataTransfer();
        const compressedFile = new File([result], file.name.replace(/\.[^/.]+$/, ".webp"), { type: "image/webp", lastModified: Date.now() });
        dataTransfer.items.add(compressedFile);
        if (logoInputRef.current) {
          logoInputRef.current.files = dataTransfer.files;
          setLogoChanged(true);
          clearErrors(["logo.alt_text", "logo.caption", "logo.credit", "logo.source_url"]);
        }
      },
    });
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
        if (posterPreviewUrl && posterPreviewUrl.startsWith("blob:")) URL.revokeObjectURL(posterPreviewUrl);
        const url = URL.createObjectURL(result);
        setPosterPreviewUrl(url);
        hasPosterRef.current = true;
        setPosterRemoved(false);
        const dataTransfer = new DataTransfer();
        const compressedFile = new File([result], file.name.replace(/\.[^/.]+$/, ".webp"), { type: "image/webp", lastModified: Date.now() });
        dataTransfer.items.add(compressedFile);
        if (posterInputRef.current) {
          posterInputRef.current.files = dataTransfer.files;
          setPosterChanged(true);
          clearErrors(["poster.alt_text", "poster.caption", "poster.credit", "poster.source_url"]);
        }
      },
    });
  }

  return (
    <form
      onSubmit={handleSubmit(async (data, event) => {
        const formElement = event?.target as HTMLFormElement;
        const formData = new FormData(formElement);

        // Explicitly set all managed fields to ensure they are captured from RHF state
        formData.set("name", data.name);
        formData.set("slug", data.slug);
        formData.set("organization_id", data.organization_id || "");
        formData.set("series_id", data.series_id || "");
        formData.set("year", String(data.year || ""));
        formData.set("status", data.status || "published");
        formData.set("placements", JSON.stringify(data.placements || []));

        // Logo metadata
        formData.set("alt_text", data.logo?.alt_text || "");
        formData.set("caption", data.logo?.caption || "");
        formData.set("credit", data.logo?.credit || "");
        formData.set("source_url", data.logo?.source_url || "");

        // Poster metadata
        formData.set("poster_alt_text", data.poster?.alt_text || "");
        formData.set("poster_caption", data.poster?.caption || "");
        formData.set("poster_credit", data.poster?.credit || "");
        formData.set("poster_source_url", data.poster?.source_url || "");

        // Removal flags
        formData.set("remove_logo", logoRemoved ? "true" : "false");
        formData.set("remove_poster", posterRemoved ? "true" : "false");

        const result = await action(formData);

        if (
          result &&
          typeof result === "object" &&
          "ok" in result &&
          result.ok
        ) {
          toast.success(
            mode === "edit"
              ? "Tournament updated successfully."
              : "Tournament created successfully.",
          );
          reset(data);
          setLogoChanged(false);
          setPosterChanged(false);
          setLogoRemoved(false);
          setPosterRemoved(false);
          return;
        }

        const errorMessage =
          result &&
            typeof result === "object" &&
            "error" in result &&
            result.error
            ? String(result.error)
            : mode === "edit"
              ? "Unable to update tournament."
              : "Unable to create tournament.";

        showErrorToast(errorMessage);
      })}
      className="flex h-full w-full flex-col overflow-hidden"
      noValidate
    >
      <div className="flex-1 overflow-y-auto px-6 py-6">
        {mode === "edit" && initialValues.id && (
          <input type="hidden" name="tournament_id" value={initialValues.id} />
        )}
        <div className="space-y-10">
          <section className="space-y-6">
            <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-sm font-medium text-neutral-300">
                  Tournament Name <span className="text-neutral-300">*</span>
                </Label>
                <Input
                  id="name"
                  placeholder="Isabuhay 2025"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  {...register("name", { required: "Name is required" })}
                />
                {errors.name && (
                  <p className="text-xs text-neutral-300">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="organization_id" className="text-sm font-medium text-neutral-300">
                  Organization <span className="text-neutral-300">*</span>
                </Label>
                <input type="hidden" {...register("organization_id", { required: "Organization is required" })} />
                <LeagueDropdown
                  id="organization_id"
                  value={selectedLeagueId || ""}
                  onValueChange={(val) => setValue("organization_id", val, { shouldDirty: true, shouldValidate: true })}
                />
                {errors.organization_id && (
                  <p className="text-xs text-neutral-300">{errors.organization_id.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="series_id" className="text-sm font-medium text-neutral-300">
                  Tournament Series
                </Label>
                <input type="hidden" {...register("series_id")} />
                <TournamentSeriesDropdown
                  id="series_id"
                  value={selectedSeriesId || ""}
                  leagueId={selectedLeagueId || ""}
                  onValueChange={(val) => setValue("series_id", val, { shouldDirty: true, shouldValidate: true })}
                />
                {errors.series_id && (
                  <p className="text-xs text-neutral-300">{errors.series_id.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="year" className="text-sm font-medium text-neutral-300">
                  Tournament Year <span className="text-neutral-300">*</span>
                </Label>
                <Input
                  id="year"
                  type="number"
                  placeholder="2025"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  {...register("year", {
                    required: "Year is required",
                    valueAsNumber: true,
                    min: { value: 2000, message: "Year must be after 2000" }
                  })}
                />
                {errors.year && (
                  <p className="text-xs text-neutral-300">{errors.year.message}</p>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
              <h2 className="text-base font-semibold text-neutral-100">Tournament Results</h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => appendPlacement({ placement: placementsFields.length + 1, emcee_ids: [] })}
                className="h-8 border-neutral-700 bg-neutral-900 px-3 text-xs text-neutral-300 hover:bg-neutral-800"
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Add Placement
              </Button>
            </div>

            <div className="">
              {placementsFields.length === 0 && (
                <div className="text-center py-6 text-sm text-neutral-500 border border-dashed border-neutral-800 rounded-none">
                  No placements added yet.
                </div>
              )}
              {placementsFields.map((field, index) => {
                const currentEmceeIds = watch(`placements.${index}.emcee_ids`) || [];
                return (
                  <div key={field.id} className="flex flex-row items-center gap-4 rounded-none border border-neutral-800 bg-black p-4">
                    <div className="w-16 shrink-0 space-y-1.5">
                      <Label className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Rank</Label>
                      <Input
                        type="number"
                        {...register(`placements.${index}.placement`, { valueAsNumber: true, required: true })}
                        className="h-11 border-neutral-800 bg-neutral-900 text-center text-white"
                        min={1}
                      />
                    </div>
                    <div className="flex-1 space-y-1.5 min-w-0">
                      <Label className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Emcees</Label>
                      <input type="hidden" {...register(`placements.${index}.emcee_ids`)} />
                      <EmceeChiplist
                        id={`placement-emcees-${index}`}
                        values={currentEmceeIds}
                        onValueChange={(ids) => setValue(`placements.${index}.emcee_ids`, ids, { shouldDirty: true, shouldValidate: true })}
                        placeholder="Search and add emcees..."
                      />
                    </div>
                    <div className="shrink-0 mt-[22px]">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removePlacement(index)}
                        className="h-11 w-11 text-neutral-500 hover:text-neutral-400 hover:bg-neutral-900"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="space-y-6">
            <div className="border-b border-neutral-800 pb-2">
              <h2 className="text-base font-semibold text-neutral-100">Tournament Logo</h2>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <div className="space-y-3">
                <div
                  onClick={() => logoInputRef.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setIsLogoDragging(true); }}
                  onDragLeave={(e) => { e.preventDefault(); setIsLogoDragging(false); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsLogoDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) updateLogoPreview(file);
                  }}
                  className={cn(
                    "relative aspect-square w-full cursor-pointer overflow-hidden rounded-none border border-dashed transition-colors",
                    isLogoDragging ? "border-purple-500 bg-neutral-800" : "border-neutral-700 bg-neutral-900 hover:border-neutral-500"
                  )}
                >
                  {logoPreviewUrl ? (
                    <>
                      <Image src={logoPreviewUrl} alt="Logo preview" fill className="object-cover" unoptimized />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-center text-sm text-white opacity-0 transition-opacity hover:opacity-100">
                        Drag and drop logo here, or click to browse.
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center p-4 text-center">
                      <p className="text-sm text-neutral-400">Drag and drop logo here, or click to browse.</p>
                    </div>
                  )}
                </div>
                <p className="text-xs text-neutral-500">
                  Use a clean square logo for best table and sheet presentation.
                </p>
                <input type="file" ref={logoInputRef} className="hidden" accept="image/*" name="image" onChange={(e) => { const file = e.target.files?.[0]; if (file) updateLogoPreview(file); }} />
                <input type="hidden" name="remove_logo" value={logoRemoved ? "true" : "false"} />

                {logoPreviewUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={removeLogo}
                    className="h-8 w-full border-purple-500/30 text-xs text-neutral-400 hover:bg-white text-black/10 hover:text-purple-300"
                  >
                    Remove Logo
                  </Button>
                )}
              </div>

              <div className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="logo_alt_text" className={`text-sm ${!logoPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}>
                    Alt Text {logoPreviewUrl && <span className="text-neutral-300">*</span>}
                  </Label>
                  <Input id="logo_alt_text" placeholder="Description of the logo" className="h-11 border-neutral-800 bg-neutral-900 text-white" disabled={!logoPreviewUrl} {...register("logo.alt_text", { required: logoPreviewUrl ? "Alt text is required" : false })} />
                  {errors.logo?.alt_text && <p className="text-xs text-neutral-300">{errors.logo.alt_text.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="logo_caption" className={`text-sm ${!logoPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}>
                    Caption {logoPreviewUrl && <span className="text-neutral-300">*</span>}
                  </Label>
                  <Input id="logo_caption" placeholder="e.g. Tournament official logo" className="h-11 border-neutral-800 bg-neutral-900 text-white" disabled={!logoPreviewUrl} {...register("logo.caption", { required: logoPreviewUrl ? "Caption is required" : false })} />
                  {errors.logo?.caption && <p className="text-xs text-neutral-300">{errors.logo.caption.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="logo_credit" className={`text-sm ${!logoPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}>
                    Credit {logoPreviewUrl && <span className="text-neutral-300">*</span>}
                  </Label>
                  <Input id="logo_credit" placeholder="Designer or source credit" className="h-11 border-neutral-800 bg-neutral-900 text-white" disabled={!logoPreviewUrl} {...register("logo.credit", { required: logoPreviewUrl ? "Credit is required" : false })} />
                  {errors.logo?.credit && <p className="text-xs text-neutral-300">{errors.logo.credit.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="logo_source_url" className={`text-sm ${!logoPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}>
                    Source URL {logoPreviewUrl && <span className="text-neutral-300">*</span>}
                  </Label>
                  <Input id="logo_source_url" type="url" placeholder="https://..." className="h-11 border-neutral-800 bg-neutral-900 text-white" disabled={!logoPreviewUrl} {...register("logo.source_url", { required: logoPreviewUrl ? "Source URL is required" : false })} />
                  {errors.logo?.source_url && <p className="text-xs text-neutral-300">{errors.logo.source_url.message}</p>}
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <div className="border-b border-neutral-800 pb-2">
              <h2 className="text-base font-semibold text-neutral-100">Tournament Poster</h2>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <div className="space-y-3">
                <div
                  onClick={() => posterInputRef.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setIsPosterDragging(true); }}
                  onDragLeave={(e) => { e.preventDefault(); setIsPosterDragging(false); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsPosterDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) updatePosterPreview(file);
                  }}
                  className={cn(
                    "relative aspect-[2/3] w-full cursor-pointer overflow-hidden rounded-none border border-dashed transition-colors",
                    isPosterDragging ? "border-purple-500 bg-neutral-800" : "border-neutral-700 bg-neutral-900 hover:border-neutral-500"
                  )}
                >
                  {posterPreviewUrl ? (
                    <>
                      <Image src={posterPreviewUrl} alt="Poster preview" fill className="object-cover" unoptimized />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-center text-sm text-white opacity-0 transition-opacity hover:opacity-100">
                        Drag and drop poster here, or click to browse.
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center p-4 text-center">
                      <p className="text-sm text-neutral-400">Drag and drop poster here, or click to browse.</p>
                    </div>
                  )}
                </div>
                <p className="text-xs text-neutral-500">
                  Recommended ratio: 2:3 for poster and social previews.
                </p>
                <input type="file" ref={posterInputRef} className="hidden" accept="image/*" name="poster_image" onChange={(e) => { const file = e.target.files?.[0]; if (file) updatePosterPreview(file); }} />
                <input type="hidden" name="remove_poster" value={posterRemoved ? "true" : "false"} />

                {posterPreviewUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={removePoster}
                    className="h-8 w-full border-purple-500/30 text-xs text-neutral-400 hover:bg-white text-black/10 hover:text-purple-300"
                  >
                    Remove Poster
                  </Button>
                )}
              </div>

              <div className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="poster_alt_text" className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}>
                    Alt Text {posterPreviewUrl && <span className="text-neutral-300">*</span>}
                  </Label>
                  <Input id="poster_alt_text" placeholder="Description of the poster" className="h-11 border-neutral-800 bg-neutral-900 text-white" disabled={!posterPreviewUrl} {...register("poster.alt_text", { required: posterPreviewUrl ? "Alt text is required" : false })} />
                  {errors.poster?.alt_text && <p className="text-xs text-neutral-300">{errors.poster.alt_text.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="poster_caption" className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}>
                    Caption {posterPreviewUrl && <span className="text-neutral-300">*</span>}
                  </Label>
                  <Input id="poster_caption" placeholder="e.g. Tournament official poster" className="h-11 border-neutral-800 bg-neutral-900 text-white" disabled={!posterPreviewUrl} {...register("poster.caption", { required: posterPreviewUrl ? "Caption is required" : false })} />
                  {errors.poster?.caption && <p className="text-xs text-neutral-300">{errors.poster.caption.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="poster_credit" className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}>
                    Credit {posterPreviewUrl && <span className="text-neutral-300">*</span>}
                  </Label>
                  <Input id="poster_credit" placeholder="Designer or source credit" className="h-11 border-neutral-800 bg-neutral-900 text-white" disabled={!posterPreviewUrl} {...register("poster.credit", { required: posterPreviewUrl ? "Credit is required" : false })} />
                  {errors.poster?.credit && <p className="text-xs text-neutral-300">{errors.poster.credit.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="poster_source_url" className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}>
                    Source URL {posterPreviewUrl && <span className="text-neutral-300">*</span>}
                  </Label>
                  <Input id="poster_source_url" type="url" placeholder="https://..." className="h-11 border-neutral-800 bg-neutral-900 text-white" disabled={!posterPreviewUrl} {...register("poster.source_url", { required: posterPreviewUrl ? "Source URL is required" : false })} />
                  {errors.poster?.source_url && <p className="text-xs text-neutral-300">{errors.poster.source_url.message}</p>}
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <div className="border-b border-neutral-800 pb-2">
              <h2 className="text-base font-semibold text-neutral-100">URL & Visibility</h2>
            </div>

            <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2">
              <SlugField id="slug" label="Slug" placeholder="isabuhay-2025" register={register} errors={errors.slug} watchValue={watchedSlug} table="tournaments" pathname="/tournaments" mode={mode} originalSlug={initialValues.slug || ""} description="Unique URL identifier for this tournament." />
              <div className="space-y-1.5">
                <Label htmlFor="status" className="text-sm font-medium text-neutral-300">
                  Publishing Status <span className="text-neutral-300">*</span>
                </Label>
                <input type="hidden" {...register("status")} />
                <PublishedStatusDropdown
                  value={watchedStatus}
                  options={publishingStatusOptions}
                  onValueChange={(val) => setValue("status", val, { shouldDirty: true })}
                />
                {errors.status && <p className="text-xs text-neutral-300">{errors.status.message}</p>}
              </div>
            </div>
          </section>
        </div>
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
            {mode === "edit" && updatedAtLabel ? (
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
              className="h-8 bg-white text-black px-3 text-xs font-semibold  hover:bg-neutral-200"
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
  );
}
