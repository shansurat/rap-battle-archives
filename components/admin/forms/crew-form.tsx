"use client";

import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import Image from "next/image";
import Compressor from "compressorjs";
import { Check, Loader2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";

export type CrewFormMode = "add" | "edit";

export interface CrewFormInitialValues {
  id?: string;
  name?: string;
  slug?: string;
  status?: string;
  aliases?: string;
  region?: string;
  country?: string;
  founded_year?: number | string;
  is_active?: boolean;
  description?: string;
  logo?: {
    id: string;
    public_url?: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
  socials?: { platform: string; url: string }[];
}

interface CrewFormProps {
  action: (formData: FormData) => void | Promise<void>;
  mode?: CrewFormMode;
  initialValues?: CrewFormInitialValues;
  onLogoChange?: (url: string | null) => void;
  onNameChange?: (name: string) => void;
  onClose?: () => void;
}

const publishingStatusOptions = [
  { value: "published", label: "Published" },
  { value: "unlisted", label: "Unlisted" },
  { value: "draft", label: "Draft" },
];

export default function CrewForm({
  action,
  mode = "add",
  initialValues = {},
  onLogoChange,
  onNameChange,
  onClose,
}: CrewFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid, isDirty, isSubmitting },
    watch,
    setValue,
    clearErrors,
    reset,
  } = useForm<{
    name: string;
    slug: string;
    status: string;
    aliases: string;
    region: string;
    country: string;
    founded_year: string;
    is_active: boolean;
    description: string;
    logo: {
      alt_text: string;
      caption: string;
      credit: string;
      source_url: string;
    };
    socials: { platform: string; url: string }[];
  }>({
    mode: "onChange",
    defaultValues: {
      name: initialValues.name || "",
      slug: initialValues.slug || "",
      status: initialValues.status || "published",
      aliases: initialValues.aliases || "",
      region: initialValues.region || "",
      country: initialValues.country || "Philippines",
      founded_year: initialValues.founded_year
        ? String(initialValues.founded_year)
        : "",
      is_active:
        initialValues.is_active !== undefined ? initialValues.is_active : true,
      description: initialValues.description || "",
      logo: {
        alt_text: initialValues.logo?.alt_text || "",
        caption: initialValues.logo?.caption || "",
        credit: initialValues.logo?.credit || "",
        source_url: initialValues.logo?.source_url || "",
      },
      socials: initialValues.socials || [],
    },
  });

  const {
    fields: socialFields,
    append: appendSocial,
    remove: removeSocial,
  } = useFieldArray({
    control,
    name: "socials",
  });

  const inputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    initialValues.logo?.public_url || null,
  );
  const hasLogoRef = useRef(!!initialValues.logo?.public_url);
  const [slugCheckLoading, setSlugCheckLoading] = useState(false);
  const [slugExists, setSlugExists] = useState(false);
  const slugCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const originalSlugRef = useRef(initialValues.slug || "");
  const [isDragging, setIsDragging] = useState(false);
  const [logoChanged, setLogoChanged] = useState(false);
  const [logoRemoved, setLogoRemoved] = useState(false);

  function removeLogo() {
    if (previewUrl && !initialValues.logo?.public_url) {
      URL.revokeObjectURL(previewUrl);
    }
    hasLogoRef.current = false;
    setPreviewUrl(null);
    if (initialValues.logo?.public_url) {
      setLogoRemoved(true);
      setLogoChanged(false);
    } else {
      setLogoRemoved(false);
      setLogoChanged(false);
    }
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    setValue("logo.alt_text", "");
    setValue("logo.caption", "");
    setValue("logo.credit", "");
    setValue("logo.source_url", "");
    clearErrors(["logo.alt_text", "logo.caption", "logo.credit", "logo.source_url"]);
  }

  const watchedName = watch("name");
  const watchedSlug = watch("slug");
  const watchedAltText = watch("logo.alt_text");
  const watchedCaption = watch("logo.caption");
  const watchedCredit = watch("logo.credit");
  const watchedSourceUrl = watch("logo.source_url");
  const logoMetadataComplete =
    !previewUrl ||
    !!watchedAltText?.trim() &&
    !!watchedCaption?.trim() &&
    !!watchedCredit?.trim() &&
    !!watchedSourceUrl?.trim();

  useEffect(() => {
    if (onNameChange) {
      onNameChange(watchedName || "");
    }
  }, [watchedName, onNameChange]);

  useEffect(() => {
    if (onLogoChange) {
      onLogoChange(previewUrl);
    }
  }, [previewUrl, onLogoChange]);

  const checkSlugExists = useCallback(async (slug: string) => {
    if (!slug.trim()) {
      setSlugExists(false);
      return;
    }

    setSlugCheckLoading(true);

    const supabase = createClient();
    let query = supabase.from("crews").select("id").eq("slug", slug.toLowerCase());

    if (mode === "edit" && initialValues.id) {
      query = query.neq("id", initialValues.id);
    }

    const { data, error } = await query;

    setSlugCheckLoading(false);

    if (!error) {
      setSlugExists((data && data.length > 0) ? true : false);
    }
  }, [mode, initialValues.id]);

  useEffect(() => {
    if (slugCheckTimeoutRef.current) {
      clearTimeout(slugCheckTimeoutRef.current);
    }

    const slugChanged = watchedSlug !== originalSlugRef.current;
    if (!slugChanged && mode === "edit") {
      setSlugExists(false);
      return;
    }

    slugCheckTimeoutRef.current = setTimeout(() => {
      checkSlugExists(watchedSlug);
    }, 500);

    return () => {
      if (slugCheckTimeoutRef.current) {
        clearTimeout(slugCheckTimeoutRef.current);
      }
    };
  }, [watchedSlug, checkSlugExists, mode]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function updatePreview(file: File) {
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
        if (previewUrl && previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(previewUrl);
        }

        const url = URL.createObjectURL(result);
        setPreviewUrl(url);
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

        if (inputRef.current) {
          inputRef.current.files = dataTransfer.files;
          setLogoChanged(true);
          clearErrors(["logo.alt_text", "logo.caption", "logo.credit", "logo.source_url"]);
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

        formData.set("alt_text", data.logo?.alt_text || "");
        formData.set("caption", data.logo?.caption || "");
        formData.set("credit", data.logo?.credit || "");
        formData.set("source_url", data.logo?.source_url || "");

        if (logoRemoved) {
          formData.set("remove_logo", "true");
        } else {
          formData.set("remove_logo", "false");
        }

        // Inject the strictly validated react-hook-form JSON structures
        formData.set("socials_json", JSON.stringify(data.socials || []));
        formData.set("is_active", data.is_active ? "true" : "false");

        await action(formData);
      })}
      className="flex flex-col h-full w-full overflow-hidden"
      noValidate
    >
      <div className="flex-1 overflow-y-auto space-y-10 px-6 py-5">
        {/* Crew Profile Section */}
        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">
              Crew Profile
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2 space-y-1.5">
              <Label htmlFor="name" className="text-neutral-300 text-sm">
                Crew Name <span className="text-neutral-300">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g. Uprising Fam"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                aria-invalid={!!errors.name}
                {...register("name", {
                  required: "Crew name is required",
                })}
              />
              {errors.name && (
                <p className="text-xs text-neutral-300">
                  {errors.name.message as string}
                </p>
              )}
              <p className="text-xs text-neutral-500">
                Official crew name used across roster and battle records.
              </p>
            </div>



            <div className="md:col-span-2 space-y-1.5">
              <Label htmlFor="aliases" className="text-neutral-300 text-sm">Aliases</Label>
              <Input
                id="aliases"
                placeholder="e.g. Uprising, UPR"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                aria-invalid={!!errors.aliases}
                {...register("aliases")}
              />
              {errors.aliases && (
                <p className="text-xs text-neutral-300">
                  {errors.aliases.message as string}
                </p>
              )}
              <p className="text-xs text-neutral-500">
                Comma-separated list of other names the crew is known by.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="region" className="text-neutral-300 text-sm">Region</Label>
              <Input
                id="region"
                placeholder="e.g. Metro Manila"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                {...register("region")}
              />
              <p className="text-xs text-neutral-500">
                Primary location or region associated with this crew.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="country" className="text-neutral-300 text-sm">Country</Label>
              <Input
                id="country"
                placeholder="e.g. Philippines"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                {...register("country")}
              />
              <p className="text-xs text-neutral-500">
                Country where the crew is based.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="founded_year" className="text-neutral-300 text-sm">Founded Year</Label>
              <Input
                id="founded_year"
                type="number"
                inputMode="numeric"
                min={1900}
                max={2100}
                placeholder="e.g. 2014"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                {...register("founded_year")}
              />
              <p className="text-xs text-neutral-500">
                Year the crew was formed (optional).
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Status</Label>
              <label className="flex items-center gap-3 text-sm text-neutral-300 select-none">
                <span className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    {...register("is_active")}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-6 bg-neutral-700 rounded-none peer peer-checked:bg-green-500 transition-colors"></div>
                  <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-none transition-transform peer-checked:translate-x-4"></div>
                </span>
                <span>Is Active</span>
              </label>
              <p className="text-xs text-neutral-500">
                Inactive crews remain in records but are flagged as inactive.
              </p>
            </div>
          </div>
        </section>

        {/* Logo Section */}
        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2 flex items-center justify-between">
            <h2 className="text-base font-semibold text-neutral-100">Logo</h2>
            {previewUrl && (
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <div
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  setIsDragging(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setIsDragging(false);
                  const file = event.dataTransfer.files?.[0];
                  if (file) {
                    updatePreview(file);
                  }
                }}
                className={`relative w-full aspect-square border border-dashed rounded-none cursor-pointer transition-colors overflow-hidden ${isDragging
                  ? "border-purple-500 bg-neutral-800"
                  : "border-neutral-700 bg-neutral-900 hover:border-neutral-500"
                  }`}
              >
                {previewUrl ? (
                  <>
                    <Image
                      src={previewUrl}
                      alt="Crew logo preview"
                      fill
                      unoptimized
                      className="object-contain p-4"
                    />
                    <div className="absolute inset-0 bg-black/80 opacity-0 hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                      <p className="text-sm text-white font-medium">
                        Drag and drop logo here, or click to browse.
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="h-full w-full p-4 flex items-center justify-center text-center">
                    <p className="text-sm text-neutral-400">
                      Drag and drop logo here, or click to browse.
                    </p>
                  </div>
                )}
              </div>
              <p className="text-xs text-neutral-500">
                Square image works best for consistent crew thumbnails.
              </p>
              <input
                id="image"
                name="image"
                type="file"
                accept="image/*"
                className="hidden"
                ref={inputRef}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    setLogoRemoved(false);
                    updatePreview(file);
                  }
                }}
              />
            </div>
            <div className="space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="alt_text" className={`text-sm ${!previewUrl ? "text-neutral-600" : "text-neutral-300"}`}>
                  Alt Text {previewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="alt_text"
                  placeholder="Description of the image"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!previewUrl}
                  aria-required={!!previewUrl}
                  aria-invalid={!!errors.logo?.alt_text}
                  {...register("logo.alt_text", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) return "Alt text is required when logo is set";
                      return true;
                    },
                  })}
                />
                {errors.logo?.alt_text && (
                  <p className="text-xs text-neutral-300">{errors.logo.alt_text.message}</p>
                )}
                <p className="text-xs text-neutral-500">
                  Descriptive text for accessibility.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="caption" className={`text-sm ${!previewUrl ? "text-neutral-600" : "text-neutral-300"}`}>
                  Caption {previewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="caption"
                  placeholder="e.g. Uprising Fam crew logo"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!previewUrl}
                  aria-required={!!previewUrl}
                  aria-invalid={!!errors.logo?.caption}
                  {...register("logo.caption", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) return "Caption is required when logo is set";
                      return true;
                    },
                  })}
                />
                {errors.logo?.caption && (
                  <p className="text-xs text-neutral-300">{errors.logo.caption.message}</p>
                )}
                <p className="text-xs text-neutral-500">
                  Caption to display with the image.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="credit" className={`text-sm ${!previewUrl ? "text-neutral-600" : "text-neutral-300"}`}>
                  Credit {previewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="credit"
                  placeholder="Designer or source credit"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!previewUrl}
                  aria-required={!!previewUrl}
                  aria-invalid={!!errors.logo?.credit}
                  {...register("logo.credit", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) return "Credit is required when logo is set";
                      return true;
                    },
                  })}
                />
                {errors.logo?.credit && (
                  <p className="text-xs text-neutral-300">{errors.logo.credit.message}</p>
                )}
                <p className="text-xs text-neutral-500">
                  Design credit or source name.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="source_url" className={`text-sm ${!previewUrl ? "text-neutral-600" : "text-neutral-300"}`}>
                  Source URL {previewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="source_url"
                  type="url"
                  placeholder="https://..."
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!previewUrl}
                  aria-required={!!previewUrl}
                  aria-invalid={!!errors.logo?.source_url}
                  {...register("logo.source_url", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) return "Source URL is required when logo is set";
                      return true;
                    },
                  })}
                />
                {errors.logo?.source_url && (
                  <p className="text-xs text-neutral-300">{errors.logo.source_url.message}</p>
                )}
                <p className="text-xs text-neutral-500">
                  Original source link to the image.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Description Section */}
        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">
              Description
            </h2>
          </div>
          <div className="space-y-3">
            <Textarea
              rows={12}
              placeholder={"# Crew Background\n\n- Origin story\n- Members and style\n\n**Notable battles:** ..."}
              className="w-full min-h-[300px] border-neutral-800 bg-neutral-900 font-mono text-sm leading-6 text-neutral-100"
              {...register("description")}
            />
            <p className="text-sm text-neutral-400">
              Write the profile in Markdown. You can use headings, lists, links,
              emphasis, and line breaks.
            </p>
          </div>
        </section>

        {/* Socials Section */}
        <section className="space-y-4">
          <div className="border-b border-neutral-800 pb-2 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-neutral-100">
              Social Links
            </h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => appendSocial({ platform: "", url: "" })}
              className="h-8 border-neutral-700 bg-neutral-800 text-neutral-200 hover:bg-neutral-700"
            >
              Add Social
            </Button>
          </div>

          <p className="text-sm text-neutral-400">
            Add social profiles for this crew (e.g. YouTube, Facebook,
            Instagram).
          </p>

          <div className="space-y-3">
            {socialFields.map((field, index) => (
              <div
                key={field.id}
                className="grid grid-cols-1 md:grid-cols-[160px_minmax(0,1fr)_90px] gap-2 items-start"
              >
                <div className="space-y-1">
                  <Input
                    {...register(`socials.${index}.platform`, {
                      required: "Platform required",
                    })}
                    placeholder="Platform"
                    className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  />
                  {errors.socials?.[index]?.platform && (
                    <p className="text-xs text-neutral-300">
                      {errors.socials[index]?.platform?.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Input
                    {...register(`socials.${index}.url`, {
                      required: "URL required",
                    })}
                    type="url"
                    placeholder="https://..."
                    className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  />
                  {errors.socials?.[index]?.url && (
                    <p className="text-xs text-neutral-300">
                      {errors.socials[index]?.url?.message}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => removeSocial(index)}
                  className="h-11 border-neutral-700 bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">
              Publishing Details
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="slug" className="text-neutral-300 text-sm">
                Slug <span className="text-neutral-300">*</span>
              </Label>
              <div className="relative">
                <Input
                  id="slug"
                  placeholder="e.g. uprising-fam"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white pr-10"
                  aria-invalid={errors.slug || (watchedSlug && slugExists) ? true : undefined}
                  {...register("slug", {
                    required: "Slug is required",
                    pattern: {
                      value: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                      message:
                        "Slug must contain only lowercase letters, numbers, and hyphens (no hyphens at start or end)",
                    },
                  })}
                />
                {watchedSlug && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {slugCheckLoading ? (
                      <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
                    ) : slugExists ? (
                      <X className="w-4 h-4 text-neutral-300" />
                    ) : (
                      <Check className="w-4 h-4 text-green-500" />
                    )}
                  </div>
                )}
              </div>
              {errors.slug && (
                <p className="text-xs text-neutral-300">
                  {errors.slug.message as string}
                </p>
              )}
              {watchedSlug && !errors.slug && slugExists && (
                <p className="text-xs text-neutral-300">
                  This slug already exists. Please choose a different one.
                </p>
              )}
              <p className="text-xs text-neutral-500">
                Unique URL slug for this crew (e.g. uprising-fam).
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">
                Publishing Status <span className="text-neutral-300">*</span>
              </Label>
              <PublishedStatusDropdown
                id="status"
                value={watch("status")}
                options={publishingStatusOptions}
                ariaInvalid={!!errors.status}
                onValueChange={(value) =>
                  setValue("status", value, { shouldValidate: true, shouldDirty: true })
                }
              />
              <input
                type="hidden"
                {...register("status", { required: "Status is required" })}
              />
              {errors.status && (
                <p className="text-xs text-neutral-300">
                  {errors.status.message as string}
                </p>
              )}
              <p className="text-xs text-neutral-500">
                Controls content visibility: published, unlisted, or draft.
              </p>
            </div>
          </div>
        </section>
      </div>

      <div className="flex-shrink-0 border-t border-neutral-800 bg-black px-6 py-4 flex justify-between">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            reset();
            if (onClose) onClose();
          }}
          className="mr-2 h-11 border-neutral-700 bg-neutral-800 text-neutral-300 hover:bg-neutral-700 px-6"
        >
          Cancel
        </Button>

        <Button
          type="submit"
          className="bg-white text-black text-white font-bold h-11 px-8 hover:bg-white -purple-900/20"
          disabled={
            !isValid ||
            !logoMetadataComplete ||
            (mode === "edit" && !isDirty && !logoChanged && !logoRemoved) ||
            isSubmitting ||
            slugCheckLoading ||
            slugExists
          }
        >
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {mode === "edit" ? "Update Crew" : "Create Crew"}
        </Button>
      </div>
    </form>
  );
}
