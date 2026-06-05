import { toast } from "@/components/ui/sonner";
import { cn, showErrorToast } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import Image from "next/image";
import Compressor from "compressorjs";
import { Check, Loader2, X } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { SlugField } from "@/components/admin/fields/slug-field";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import OrganizationTypeDropdown from "@/components/admin/fields/organization-type-dropdown";
import OperatingStatusDropdown from "@/components/admin/fields/operating-status-dropdown";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

export type LeagueFormMode = "add" | "edit";

type LeagueActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

export interface LeagueFormInitialValues {
  id?: string;
  name?: string;
  aliases?: string;
  slug?: string;
  description?: string;
  status?: string;
  founder?: string;
  country?: string;
  year_established?: number | string;
  organization_type?: string;
  operating_status?: string;
  socials?: { platform: string; url: string }[];
  logo?: {
    id: string;
    public_url?: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
  updated_at?: string;
}

interface LeagueFormProps {
  action: (formData: FormData) => LeagueActionResult | Promise<LeagueActionResult>;
  mode?: LeagueFormMode;
  initialValues?: LeagueFormInitialValues;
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

export default function LeagueForm({
  action,
  mode = "add",
  initialValues = {},
  onLogoChange,
  onNameChange,
  onSlugChange,
  onClose,
}: LeagueFormProps) {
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
    aliases: string;
    slug: string;
    description: string;
    status: string;
    founder: string;
    country: string;
    year_established: string;
    organization_type: string;
    operating_status: string;
    socials: { platform: string; url: string }[];
    logo: {
      alt_text: string;
      caption: string;
      credit: string;
      source_url: string;
    };
  }>({
    mode: "onChange",
    defaultValues: {
      name: initialValues.name || "",
      aliases: initialValues.aliases || "",
      slug: initialValues.slug || "",
      description: initialValues.description || "",
      status: initialValues.status || "published",
      founder: initialValues.founder || "",
      country: initialValues.country || "",
      year_established: initialValues.year_established
        ? String(initialValues.year_established)
        : "",
      organization_type: initialValues.organization_type || "league",
      operating_status: initialValues.operating_status || "unknown",
      socials: initialValues.socials || [],
      logo: {
        alt_text: initialValues.logo?.alt_text || "",
        caption: initialValues.logo?.caption || "",
        credit: initialValues.logo?.credit || "",
        source_url: initialValues.logo?.source_url || "",
      },
    },
  });

  const inputRef = useRef<HTMLInputElement | null>(null);
  const {
    fields: socialFields,
    append: appendSocial,
    remove: removeSocial,
  } = useFieldArray({
    control,
    name: "socials",
  });
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    initialValues.logo?.public_url || null,
  );
  const hasLogoRef = useRef(!!initialValues.logo?.public_url);
  const [isDragging, setIsDragging] = useState(false);
  const [logoChanged, setLogoChanged] = useState(false);
  const [logoRemoved, setLogoRemoved] = useState(false);
  const originalSlug = initialValues.slug || "";

  const watchedName = watch("name");
  const watchedSlug = watch("slug");
  const watchedStatus = watch("status");
  const watchedType = watch("organization_type");
  const watchedOperatingStatus = watch("operating_status");
  const watchedAltText = watch("logo.alt_text");
  const watchedCaption = watch("logo.caption");
  const watchedCredit = watch("logo.credit");
  const watchedSourceUrl = watch("logo.source_url");
  const logoMetadataComplete =
    !previewUrl ||
    (!!watchedAltText?.trim() &&
      !!watchedCaption?.trim() &&
      !!watchedCredit?.trim() &&
      !!watchedSourceUrl?.trim());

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

  const canSubmit =
    isValid &&
    watchedName?.trim() &&
    watchedSlug?.trim() &&
    watchedStatus?.trim() &&
    logoMetadataComplete &&
    !(mode === "edit" && !isDirty && !logoChanged && !logoRemoved);

  const isSubmitDisabled = !canSubmit || isSubmitting;

  const handleResetForm = () => {
    reset();

    if (initialValues.logo?.public_url) {
      setPreviewUrl(initialValues.logo.public_url);
      hasLogoRef.current = true;
    } else {
      setPreviewUrl(null);
      hasLogoRef.current = false;
    }

    setLogoChanged(false);
    setLogoRemoved(false);
  };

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
      onLogoChange(previewUrl);
    }
  }, [previewUrl, onLogoChange]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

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
        formData.set("organization_type", data.organization_type || "league");
        formData.set("operating_status", data.operating_status || "unknown");
        formData.set("socials_json", JSON.stringify(data.socials || []));
        if (logoRemoved) {
          formData.set("remove_logo", "true");
        }

        const result = await action(formData);

        if (
          result &&
          typeof result === "object" &&
          "ok" in result &&
          result.ok
        ) {
          toast.success(
            mode === "edit"
              ? "Organization updated successfully."
              : "Organization created successfully.",
          );
          reset(data);
          setLogoChanged(false);
          setLogoRemoved(false);
          return;
        }

        const errorMessage =
          result &&
            typeof result === "object" &&
            "error" in result &&
            result.error
            ? String(result.error)
            : mode === "edit"
              ? "Unable to update organization."
              : "Unable to create organization.";

        showErrorToast(errorMessage);
      })}
      className="flex flex-col h-full w-full overflow-hidden"
      noValidate
    >
      <div className="flex-1 overflow-y-auto space-y-10 px-6 py-5">
        <section className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-neutral-300 text-sm">
                Organization Name <span className="text-neutral-300">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g. FlipTop"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                aria-invalid={!!errors.name}
                {...register("name", { required: "Organization name is required" })}
              />
              {errors.name && (
                <p className="text-xs text-neutral-300">{errors.name.message as string}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="founder" className="text-neutral-300 text-sm">Founder</Label>
              <Input
                id="founder"
                placeholder="Founder"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                {...register("founder")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="aliases" className="text-neutral-300 text-sm">Aliases</Label>
              <Input
                id="aliases"
                placeholder="Comma-separated aliases"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                aria-invalid={!!errors.aliases}
                {...register("aliases")}
              />
              {errors.aliases && (
                <p className="text-xs text-neutral-300">{errors.aliases.message as string}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="country" className="text-neutral-300 text-sm">Country</Label>
              <Input
                id="country"
                placeholder="e.g. Philippines"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                {...register("country")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="year_established" className="text-neutral-300 text-sm">Year Established</Label>
              <Input
                id="year_established"
                type="number"
                min={1900}
                max={2100}
                placeholder="e.g. 2010"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                {...register("year_established")}
              />
            </div>
            
            <div className="space-y-1.5">
              <Label htmlFor="organization_type" className="text-neutral-300 text-sm">
                Organization Type <span className="text-neutral-300">*</span>
              </Label>
              <OrganizationTypeDropdown
                id="organization_type"
                value={watchedType}
                ariaInvalid={!!errors.organization_type}
                onValueChange={(value) =>
                  setValue("organization_type", value, {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
              />
              <input type="hidden" {...register("organization_type", { required: "Organization type is required" })} />
              {errors.organization_type && (
                <p className="text-xs text-neutral-300">{errors.organization_type.message as string}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="operating_status" className="text-neutral-300 text-sm">
                Operating Status <span className="text-neutral-300">*</span>
              </Label>
              <OperatingStatusDropdown
                id="operating_status"
                value={watchedOperatingStatus}
                ariaInvalid={!!errors.operating_status}
                onValueChange={(value) =>
                  setValue("operating_status", value, {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
              />
              <input type="hidden" {...register("operating_status", { required: "Operating status is required" })} />
              {errors.operating_status && (
                <p className="text-xs text-neutral-300">{errors.operating_status.message as string}</p>
              )}
              <p className="text-xs text-neutral-500">
                Operational status of the organization (Active, Hiatus, Defunct, or Unknown).
              </p>
            </div>
          </div>
        </section>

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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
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
                      alt="Organization logo preview"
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
                Square image works best for consistent organization thumbnails.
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
              <input
                type="hidden"
                name="remove_logo"
                value={logoRemoved ? "true" : "false"}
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
                      if (hasLogoRef.current && !value?.trim()) {
                        return "Alt text is required when logo is set";
                      }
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
                  placeholder="e.g. FlipTop official logo"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!previewUrl}
                  aria-required={!!previewUrl}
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
                      if (hasLogoRef.current && !value?.trim()) {
                        return "Credit is required when logo is set";
                      }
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
                      if (hasLogoRef.current && !value?.trim()) {
                        return "Source URL is required when logo is set";
                      }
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

        <section className="space-y-4">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Description</h2>
          </div>
          <Textarea
            id="description"
            rows={6}
            placeholder="Write a brief overview of the organization"
            className="border-neutral-800 bg-neutral-900 text-white min-h-[120px]"
            {...register("description")}
          />
        </section>

        <section className="space-y-4">
          <div className="border-b border-neutral-800 pb-2 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-neutral-100">Socials</h2>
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
            Add social profiles for this organization (e.g. YouTube, Facebook, Instagram).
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

        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Publishing Details</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <SlugField
              id="slug"
              label="Slug"
              placeholder="fliptop"
              register={register}
              errors={errors.slug}
              watchValue={watchedSlug}
              table="organizations"
              pathname="/leagues"
              mode={mode}
              originalSlug={originalSlug}
              description="Unique URL slug for this organization."
              required
              className="text-neutral-300 text-sm"
            />

            <Field className="space-y-1.5 gap-0">
              <FieldLabel className="text-neutral-300 text-sm">
                Publishing Status <span className="text-neutral-300">*</span>
              </FieldLabel>
              <FieldContent className="gap-1.5">
                <PublishedStatusDropdown
                  id="status"
                  value={watch("status")}
                  options={publishingStatusOptions}
                  ariaInvalid={!!errors.status}
                  onValueChange={(value) =>
                    setValue("status", value, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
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
              </FieldContent>
            </Field>
          </div>
        </section>
      </div>

      <div
        className={`flex-shrink-0 overflow-hidden border-t bg-black px-6 transition-[max-height,opacity,padding,border-color,transform] duration-300 ease-out ${canSubmit
          ? "max-h-16 border-neutral-800 py-2.5 opacity-100 translate-y-0"
          : "max-h-0 border-transparent py-0 opacity-0 translate-y-2 pointer-events-none"
          }`}
        aria-hidden={!canSubmit}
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
