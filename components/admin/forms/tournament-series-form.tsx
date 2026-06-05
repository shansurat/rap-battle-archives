"use client";

import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import Image from "next/image";
import Compressor from "compressorjs";
import { Check, Loader2, X } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import LeagueDropdown from "@/components/admin/fields/organization-dropdown";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import { SlugField } from "@/components/admin/fields/slug-field";
import {
  FileText,
  Globe,
  Image as ImageIcon,
  Info,
  Link as LinkIcon,
  Layout,
  Tag,
  Shield,
} from "@/components/ui/icons";

export type TournamentSeriesFormMode = "add" | "edit";

export interface TournamentSeriesFormInitialValues {
  id?: string;
  organization_id?: string | null;
  name?: string;
  slug?: string;
  status?: string;
  description?: string | null;
  logo?: {
    id: string;
    public_url?: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
  updated_at?: string | null;
}

interface TournamentSeriesFormProps {
  action: (formData: FormData) => void | Promise<void> | Promise<any>;
  mode?: TournamentSeriesFormMode;
  initialValues?: TournamentSeriesFormInitialValues;
  onLogoChange?: (url: string | null) => void;
  logoSectionId?: string;
  onNameChange?: (name: string) => void;
  onSlugChange?: (slug: string) => void;
  onClose?: () => void;
}

const publishingStatusOptions = [
  { value: "published", label: "Published" },
  { value: "unlisted", label: "Unlisted" },
  { value: "draft", label: "Draft" },
];

export default function TournamentSeriesForm({
  action,
  mode = "add",
  initialValues = {},
  onLogoChange,
  logoSectionId,
  onNameChange,
  onSlugChange,
  onClose,
}: TournamentSeriesFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isValid, isDirty, isSubmitting },
    watch,
    setValue,
    clearErrors,
    reset,
  } = useForm<{
    organization_id: string;
    name: string;
    slug: string;
    status: string;
    description: string;
    logo: {
      alt_text: string;
      caption: string;
      credit: string;
      source_url: string;
    };
  }>({
    mode: "onChange",
    defaultValues: {
      organization_id: initialValues.organization_id || "",
      name: initialValues.name || "",
      slug: initialValues.slug || "",
      status: initialValues.status || "published",
      description: initialValues.description || "",
      logo: {
        alt_text: initialValues.logo?.alt_text || "",
        caption: initialValues.logo?.caption || "",
        credit: initialValues.logo?.credit || "",
        source_url: initialValues.logo?.source_url || "",
      },
    },
  });

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(
    initialValues.logo?.public_url || null,
  );
  const hasLogoRef = useRef(!!initialValues.logo?.public_url);
  const [isLogoDragging, setIsLogoDragging] = useState(false);
  const [logoChanged, setLogoChanged] = useState(false);
  const [logoRemoved, setLogoRemoved] = useState(false);

  const watchedName = watch("name");
  const watchedSlug = watch("slug");
  const selectedLeagueId = watch("organization_id");
  const watchedAltText = watch("logo.alt_text");
  const watchedCaption = watch("logo.caption");
  const watchedCredit = watch("logo.credit");
  const watchedSourceUrl = watch("logo.source_url");

  const logoMetadataComplete =
    !logoPreviewUrl ||
    (!!watchedAltText?.trim() &&
      !!watchedCaption?.trim() &&
      !!watchedCredit?.trim() &&
      !!watchedSourceUrl?.trim());

  const isFormEffectivelyDirty = isDirty || logoChanged || logoRemoved;
  const isSubmitDisabled = isSubmitting || !isValid || !logoMetadataComplete || (mode === "edit" && !isFormEffectivelyDirty);
  const finalCanSubmit = isValid && isFormEffectivelyDirty && logoMetadataComplete;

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

  useEffect(() => {
    return () => {
      if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(logoPreviewUrl);
      }
    };
  }, [logoPreviewUrl]);

  const handleResetForm = () => {
    reset();
    setLogoPreviewUrl(initialValues.logo?.public_url || null);
    setLogoChanged(false);
    setLogoRemoved(false);
  };
  function removeLogo() {
    if (logoPreviewUrl && !initialValues.logo?.public_url) {
      URL.revokeObjectURL(logoPreviewUrl);
    }

    hasLogoRef.current = false;
    setLogoPreviewUrl(null);
    if (initialValues.logo?.public_url) {
      setLogoRemoved(true);
      setLogoChanged(false);
    } else {
      setLogoRemoved(false);
      setLogoChanged(false);
    }

    if (logoInputRef.current) {
      logoInputRef.current.value = "";
    }

    setValue("logo.alt_text", "");
    setValue("logo.caption", "");
    setValue("logo.credit", "");
    setValue("logo.source_url", "");
    clearErrors([
      "logo.alt_text",
      "logo.caption",
      "logo.credit",
      "logo.source_url",
    ]);
  }

  function updateLogoPreview(file: File) {
    if (!file.type.startsWith("image/")) {
      return;
    }

    new Compressor(file, {
      quality: 0.8,
      width: 1080,
      height: 1080,
      resize: "contain",
      mimeType: "image/webp",
      success(result) {
        if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(logoPreviewUrl);
        }

        const url = URL.createObjectURL(result);
        setLogoPreviewUrl(url);
        hasLogoRef.current = true;
        setLogoChanged(true);
        setLogoRemoved(false);

        const dataTransfer = new DataTransfer();
        const compressedFile = new File(
          [result],
          file.name.replace(/\.[^/.]+$/, ".webp"),
          {
            type: "image/webp",
            lastModified: Date.now(),
          },
        );

        dataTransfer.items.add(compressedFile);

        if (logoInputRef.current) {
          logoInputRef.current.files = dataTransfer.files;
          clearErrors([
            "logo.alt_text",
            "logo.caption",
            "logo.credit",
            "logo.source_url",
          ]);
        }
      },
      error(err) {
        console.error("Image compression error:", err.message);
      },
    });
  }


  return (
    <form
      onSubmit={handleSubmit(async (data, event) => {
        const formElement = event?.target as HTMLFormElement;
        const formData = new FormData(formElement);

        formData.set("organization_id", data.organization_id || "");
        formData.set("status", data.status || "published");
        formData.set("alt_text", data.logo?.alt_text || "");
        formData.set("caption", data.logo?.caption || "");
        formData.set("credit", data.logo?.credit || "");
        formData.set("source_url", data.logo?.source_url || "");
        formData.set("remove_logo", logoRemoved ? "true" : "false");

        await action(formData);
      })}
      className="flex h-full w-full flex-col overflow-hidden"
      noValidate
    >
      <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-10 overflow-y-auto px-6 py-5">
        <section className="space-y-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-neutral-300 text-sm">
                Tournament Series Name <span className="text-neutral-300">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g. Isabuhay"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                aria-invalid={!!errors.name}
                {...register("name", {
                  required: "Tournament series name is required",
                })}
              />
              {errors.name && (
                <p className="text-xs text-neutral-300">
                  {errors.name.message as string}
                </p>
              )}
              <p className="text-xs text-neutral-500">
                The series label used across recurring tournaments.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="organization_id" className="text-neutral-300 text-sm">
                Organization <span className="text-neutral-300">*</span>
              </Label>
              <input
                type="hidden"
                {...register("organization_id", { required: "Organization is required" })}
              />
              <LeagueDropdown
                id="organization_id"
                value={selectedLeagueId || ""}
                ariaInvalid={!!errors.organization_id}
                onValueChange={(leagueId) => {
                  setValue("organization_id", leagueId, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                }}
              />
              {errors.organization_id && (
                <p className="text-xs text-neutral-300">
                  {errors.organization_id.message as string}
                </p>
              )}
              <p className="text-xs text-neutral-500">
                Required. Choose which organization this tournament series belongs to.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2 flex items-center gap-2">
            <h2 className="text-base font-semibold text-neutral-100">
              Description
            </h2>
          </div>

          <div className="space-y-3">
            <Textarea
              rows={8}
              placeholder="Optional notes about this tournament series format or history."
              className="w-full min-h-[220px] border-neutral-800 bg-neutral-900 text-sm leading-6 text-neutral-100"
              {...register("description")}
            />
            <p className="text-sm text-neutral-400">
              Useful for internal documentation and future public descriptions.
            </p>
          </div>
        </section>

        <section id={logoSectionId} className="space-y-6 scroll-mt-24">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-neutral-100">Logo</h2>
            </div>
            {logoPreviewUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={removeLogo}
                className="border-purple-500/30 text-neutral-400 hover:bg-white text-black/10 hover:text-purple-300 text-xs"
              >
                Remove Logo
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-1.5">
              <div
                onClick={() => logoInputRef.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsLogoDragging(true);
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  setIsLogoDragging(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setIsLogoDragging(false);
                  const file = event.dataTransfer.files?.[0];
                  if (file) {
                    updateLogoPreview(file);
                  }
                }}
                className={`relative aspect-square w-full cursor-pointer overflow-hidden rounded-none border border-dashed transition-colors ${isLogoDragging
                  ? "border-purple-500 bg-neutral-800"
                  : "border-neutral-700 bg-neutral-900 hover:border-neutral-500"
                  }`}
              >
                {logoPreviewUrl ? (
                  <>
                    <Image
                      src={logoPreviewUrl}
                      alt="Tournament series logo preview"
                      fill
                      unoptimized
                      className="object-contain p-4"
                    />
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 opacity-0 transition-opacity hover:opacity-100">
                      <p className="text-sm font-medium text-white">
                        Drag and drop logo here, or click to browse.
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-4 text-center">
                    <p className="text-sm text-neutral-400">
                      Drag and drop logo here, or click to browse.
                    </p>
                  </div>
                )}
              </div>
              <p className="text-xs text-neutral-500">
                Square artwork works best for tournament series thumbnails.
              </p>
              <input
                id="image"
                name="image"
                type="file"
                accept="image/*"
                className="hidden"
                ref={logoInputRef}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    updateLogoPreview(file);
                  }
                }}
              />
              <input
                type="hidden"
                name="remove_logo"
                value={logoRemoved ? "true" : "false"}
              />
            </div>

            <div className="space-y-5">
              <div className="space-y-1.5">
                <Label
                  htmlFor="alt_text"
                  className={`text-sm ${!logoPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
                >
                  Alt Text{" "}
                  {logoPreviewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="alt_text"
                  placeholder="Description of the logo"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!logoPreviewUrl}
                  aria-required={!!logoPreviewUrl}
                  aria-invalid={!!errors.logo?.alt_text}
                  {...register("logo.alt_text", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) {
                        return "Alt text is required when logo is set";
                      }
                      return true;
                    },
                  })}
                />
                {errors.logo?.alt_text && (
                  <p className="text-xs text-neutral-300">
                    {errors.logo.alt_text.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="caption"
                  className={`text-sm ${!logoPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
                >
                  Caption{" "}
                  {logoPreviewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="caption"
                  placeholder="e.g. Tournament series logo"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!logoPreviewUrl}
                  aria-required={!!logoPreviewUrl}
                  aria-invalid={!!errors.logo?.caption}
                  {...register("logo.caption", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) {
                        return "Caption is required when logo is set";
                      }
                      return true;
                    },
                  })}
                />
                {errors.logo?.caption && (
                  <p className="text-xs text-neutral-300">
                    {errors.logo.caption.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="credit"
                  className={`text-sm ${!logoPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
                >
                  Credit{" "}
                  {logoPreviewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="credit"
                  placeholder="Designer or source credit"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!logoPreviewUrl}
                  aria-required={!!logoPreviewUrl}
                  aria-invalid={!!errors.logo?.credit}
                  {...register("logo.credit", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) {
                        return "Credit is required when logo is set";
                      }
                      return true;
                    },
                  })}
                />
                {errors.logo?.credit && (
                  <p className="text-xs text-neutral-300">
                    {errors.logo.credit.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="source_url"
                  className={`text-sm ${!logoPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
                >
                  Source URL{" "}
                  {logoPreviewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="source_url"
                  type="url"
                  placeholder="https://..."
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!logoPreviewUrl}
                  aria-required={!!logoPreviewUrl}
                  aria-invalid={!!errors.logo?.source_url}
                  {...register("logo.source_url", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) {
                        return "Source URL is required when logo is set";
                      }
                      return true;
                    },
                  })}
                />
                {errors.logo?.source_url && (
                  <p className="text-xs text-neutral-300">
                    {errors.logo.source_url.message}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2 flex items-center gap-2">
            <h2 className="text-base font-semibold text-neutral-100">
              Publishing Details
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <SlugField
              id="slug"
              label="Slug"
              placeholder="isabuhay"
              register={register}
              errors={errors.slug}
              watchValue={watchedSlug}
              table="tournament_series"
              pathname="/tournament-series"
              mode={mode}
              originalSlug={initialValues.slug || ""}
              description="Unique URL identifier for this tournament series."
            />

            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">
                Published Status <span className="text-neutral-300">*</span>
              </Label>
              <input
                type="hidden"
                {...register("status", { required: true })}
              />
              <PublishedStatusDropdown
                id="status"
                options={publishingStatusOptions}
                value={watch("status") || "published"}
                onValueChange={(value) =>
                  setValue("status", value, {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
              />
              <p className="text-xs text-neutral-500">
                Controls whether this series is visible, hidden, or still in
                draft.
              </p>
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
