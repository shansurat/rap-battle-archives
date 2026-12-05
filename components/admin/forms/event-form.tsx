"use client";

import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { AdminImageDropzone } from "./admin-image-dropzone";
import Image from "next/image";
import Compressor from "compressorjs";
import { Check, Loader2, X } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import DatepickerField from "@/components/admin/fields/datepicker-field";
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import OrganizationMultiDropdown, {
  type EventOrganizerValue,
} from "@/components/admin/fields/organization-multi-dropdown";
import EventSeriesDropdown from "@/components/admin/fields/event-series-dropdown";
import EventDropdown from "@/components/admin/fields/event-dropdown";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import { SlugField } from "@/components/admin/fields/slug-field";
import {
  Field,
  FieldContent,
  FieldLabel,
} from "@/components/ui/field";
import { toast } from "@/components/ui/sonner";
import { cn, showErrorToast } from "@/lib/utils";

export type EventFormMode = "add" | "edit";

type EventActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

export interface EventFormInitialValues {
  id?: string;
  event_name?: string;
  slug?: string;
  organization_id?: string;
  organizers?: EventOrganizerValue[];
  series_id?: string;
  venue_name?: string;
  address?: string;
  google_maps_url?: string;
  city?: string;
  country?: string;
  description?: string;
  date?: string;
  year?: number | string | null;

  status?: string;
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
  parent_event_id?: string | null;
  updated_at?: string;
  is_series_root?: boolean;
}

const publishingStatusOptions = [
  { value: "published", label: "Published" },
  { value: "unlisted", label: "Unlisted" },
  { value: "draft", label: "Draft" },
];

interface EventFormProps {
  action: (formData: FormData) => EventActionResult | Promise<EventActionResult>;
  mode?: EventFormMode;
  initialValues?: EventFormInitialValues;
  onLogoChange?: (url: string | null) => void;
  logoSectionId?: string;
  onNameChange?: (name: string) => void;
  onSlugChange?: (slug: string) => void;
  onClose?: () => void;
}

export default function EventForm({
  action,
  mode = "add",
  initialValues = {},
  onLogoChange,
  logoSectionId,
  onNameChange,
  onSlugChange,
  onClose,
}: EventFormProps) {
  const initialOrganizers: EventOrganizerValue[] =
    initialValues.organizers && initialValues.organizers.length > 0
      ? [...initialValues.organizers].sort((a, b) => a.sort_order - b.sort_order)
      : initialValues.organization_id
        ? [
            {
              organization_id: initialValues.organization_id,
              is_primary: true,
              sort_order: 0,
            },
          ]
        : [];

  const initialFallbackOrgId =
    initialOrganizers.find((o) => o.is_primary)?.organization_id ||
    initialOrganizers[0]?.organization_id ||
    "";

  const {
    register,
    handleSubmit,
    formState: { errors, isValid, isDirty, isSubmitting },
    watch,
    setValue,
    clearErrors,
    reset,
  } = useForm<{
    event_name: string;
    slug: string;
    organization_id: string;
    organizers: EventOrganizerValue[];
    series_id: string;
    venue_name: string;
    address: string;
    google_maps_url: string;
    city: string;
    country: string;
    description: string;
    date: string;
    year: string;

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
    parent_event_id: string;
  }>({
    mode: "onChange",
    defaultValues: {
      event_name: initialValues.event_name || "",
      slug: initialValues.slug || "",
      organization_id: initialFallbackOrgId,
      organizers: initialOrganizers,
      series_id: initialValues.series_id || "",
      venue_name: initialValues.venue_name || "",
      address: initialValues.address || "",
      google_maps_url: initialValues.google_maps_url || "",
      city: initialValues.city || "",
      country: initialValues.country || "Philippines",
      description: initialValues.description || "",
      date: initialValues.date || "",
      year: initialValues.year ? String(initialValues.year) : "",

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
      parent_event_id: initialValues.parent_event_id || "",
    },
  });

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(
    initialValues.logo?.public_url || null,
  );
  const hasLogoRef = useRef(!!initialValues.logo?.public_url);
  const [logoRemoved, setLogoRemoved] = useState(false);
  const [isLogoDragging, setIsLogoDragging] = useState(false);

  const posterInputRef = useRef<HTMLInputElement | null>(null);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(
    initialValues.poster?.public_url || null,
  );
  const hasPosterRef = useRef(!!initialValues.poster?.public_url);
  const [posterRemoved, setPosterRemoved] = useState(false);
  const [isPosterDragging, setIsPosterDragging] = useState(false);

  const [logoChanged, setLogoChanged] = useState(false);
  const [posterChanged, setPosterChanged] = useState(false);



  const originalSlug = initialValues.slug || "";
  const watchedSlug = watch("slug");
  const watchedStatus = watch("status");
  const watchedLogoAlt = watch("logo.alt_text");
  const watchedLogoCaption = watch("logo.caption");
  const watchedLogoCredit = watch("logo.credit");
  const watchedLogoSource = watch("logo.source_url");
  const watchedPosterAlt = watch("poster.alt_text");
  const watchedPosterCaption = watch("poster.caption");
  const watchedPosterCredit = watch("poster.credit");
  const watchedPosterSource = watch("poster.source_url");
  const watchedName = watch("event_name");
  const selectedSeriesId = watch("series_id");
  const selectedLeagueId = watch("organization_id");
  const selectedOrganizers = watch("organizers") || [];
  const selectedLeagueIds = selectedOrganizers.map((o) => o.organization_id);

  const watchedParentEventId = watch("parent_event_id");

  const logoMetadataComplete =
    !logoPreviewUrl ||
    (!!watchedLogoCredit?.trim() &&
      !!watchedLogoSource?.trim());

  const posterMetadataComplete =
    !posterPreviewUrl ||
    (!!watchedPosterCredit?.trim() &&
      !!watchedPosterSource?.trim());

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

  const finalCanSubmit =
    isValid &&
    watchedName?.trim() &&
    watchedSlug?.trim() &&
    watchedStatus?.trim() &&
    logoMetadataComplete &&
    posterMetadataComplete &&

    !(mode === "edit" && !isDirty && !logoChanged && !posterChanged && !logoRemoved && !posterRemoved);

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

      if (posterPreviewUrl && posterPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(posterPreviewUrl);
      }
    };
  }, [logoPreviewUrl, posterPreviewUrl]);

  const [isParentDropdownDisabled, setIsParentDropdownDisabled] =
    useState(false);





  function removeLogo() {
    if (logoPreviewUrl && !initialValues.logo?.public_url) {
      URL.revokeObjectURL(logoPreviewUrl);
    }

    hasLogoRef.current = false;
    setLogoPreviewUrl(null);
    if (initialValues.logo?.public_url) {
      setLogoRemoved(true);
    } else {
      setLogoRemoved(false);
    }

    if (logoInputRef.current) {
      logoInputRef.current.value = "";
    }

    setValue("logo.alt_text", "");
    setValue("logo.caption", "");
    setValue("logo.credit", "");
    setValue("logo.source_url", "");
    setLogoChanged(false);
    clearErrors([
      "logo.alt_text",
      "logo.caption",
      "logo.credit",
      "logo.source_url",
    ]);
  }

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
    clearErrors([
      "poster.alt_text",
      "poster.caption",
      "poster.credit",
      "poster.source_url",
    ]);
  }

  function updateLogoPreview(file: File) {
    if (!file.type.startsWith("image/")) {
      return;
    }

    new Compressor(file, {
      quality: 0.8,
      width: 1440,
      height: 1440,
      resize: "cover",
      mimeType: "image/webp",
      success(result) {
        if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(logoPreviewUrl);
        }

        const url = URL.createObjectURL(result);
        setLogoPreviewUrl(url);
        hasLogoRef.current = true;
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
          setLogoChanged(true);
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

  function updatePosterPreview(file: File) {
    if (!file.type.startsWith("image/")) {
      return;
    }

    new Compressor(file, {
      quality: 0.84,
      maxWidth: 1800,
      maxHeight: 2400,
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
        const compressedFile = new File(
          [result],
          file.name.replace(/\.[^/.]+$/, ".webp"),
          {
            type: "image/webp",
            lastModified: Date.now(),
          },
        );

        dataTransfer.items.add(compressedFile);

        if (posterInputRef.current) {
          posterInputRef.current.files = dataTransfer.files;
          setPosterChanged(true);
          clearErrors([
            "poster.alt_text",
            "poster.caption",
            "poster.credit",
            "poster.source_url",
          ]);
        }
      },
      error(err) {
        console.error("Poster compression error:", err.message);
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

        formData.set("poster_alt_text", data.poster?.alt_text || "");
        formData.set("poster_caption", data.poster?.caption || "");
        formData.set("poster_credit", data.poster?.credit || "");
        formData.set("poster_source_url", data.poster?.source_url || "");

        if (logoRemoved) {
          formData.set("remove_logo", "true");
        }

        if (posterRemoved) {
          formData.set("remove_poster", "true");
        }



        const fallbackOrg =
          data.organizers.find((o) => o.is_primary)?.organization_id ||
          data.organizers[0]?.organization_id ||
          "";
        formData.set("organizers", JSON.stringify(data.organizers || []));
        formData.set("organization_id", fallbackOrg);
        formData.set("series_id", data.series_id || "");
        formData.set("date", data.date || "");
        formData.set("year", data.year ? String(data.year).trim() : "");
        formData.set("parent_event_id", data.parent_event_id || "");

        const result = await action(formData);

        if (
          result &&
          typeof result === "object" &&
          "ok" in result &&
          result.ok
        ) {
          toast.success(
            mode === "edit"
              ? "Event updated successfully."
              : "Event created successfully.",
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
              ? "Unable to update event."
              : "Unable to create event.";

        showErrorToast(errorMessage);
      })}
      className="flex flex-col h-full w-full overflow-hidden"
      noValidate
    >
      <div className="flex-1 overflow-y-auto space-y-10 px-6 py-5">
        <section className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="event_name" className="text-neutral-300 text-sm">
                Event Name <span className="text-neutral-300">*</span>
              </Label>
              <Input
                id="event_name"
                placeholder="e.g. Isabuhay 2025 Finals"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                aria-invalid={!!errors.event_name}
                {...register("event_name", {
                  required: "Event name is required",
                })}
              />
              {errors.event_name && (
                <p className="text-xs text-neutral-300">
                  {errors.event_name.message as string}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="organization_id" className="text-neutral-300 text-sm">
                Organizer(s) <span className="text-neutral-300">*</span>
              </Label>
              <input
                type="hidden"
                {...register("organizers", {
                  validate: (val) =>
                    (Array.isArray(val) && val.length > 0) ||
                    "At least one organizer is required",
                })}
              />
              <input type="hidden" {...register("organization_id")} />
              <OrganizationMultiDropdown
                id="organization_id"
                value={selectedOrganizers}
                ariaInvalid={!!errors.organizers}
                onValueChange={(nextOrganizers) => {
                  const primary = nextOrganizers.find((o) => o.is_primary);
                  const fallback =
                    primary?.organization_id ||
                    nextOrganizers[0]?.organization_id ||
                    "";
                  setValue("organizers", nextOrganizers, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                  setValue("organization_id", fallback, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                }}
              />
              {errors.organizers && (
                <p className="text-xs text-neutral-300">
                  {errors.organizers.message as string}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="date" className="text-neutral-300 text-sm">
                Date {watch("parent_event_id") && <span className="text-neutral-300">*</span>}
              </Label>
              <input
                type="hidden"
                {...register("date", {
                  validate: (value, formValues) => {
                    if (formValues.parent_event_id && !value) {
                      return "Date is required when a parent event is selected";
                    }
                    return true;
                  }
                })}
              />
              <DatepickerField
                id="date"
                value={watch("date")}
                onChange={(date) => {
                  setValue("date", date, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                  if (date && !watch("year")) {
                    const parsedYear = new Date(date).getFullYear();
                    if (!isNaN(parsedYear)) {
                      setValue("year", String(parsedYear), {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }
                  }
                }}
                ariaInvalid={!!errors.date}
              />
              {errors.date && (
                <p className="text-xs text-neutral-300">
                  {errors.date.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="year" className="text-neutral-300 text-sm">
                Year
              </Label>
              <Input
                id="year"
                type="number"
                placeholder="e.g. 2024"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                {...register("year")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="series_id" className="text-neutral-300 text-sm">
                Series
              </Label>
              <input type="hidden" {...register("series_id")} />
              <EventSeriesDropdown
                id="series_id"
                value={watch("series_id") || ""}
                disabled={!!watchedParentEventId || !!initialValues.is_series_root}
                leagueId={selectedLeagueId || ""}
                leagueIds={selectedLeagueIds}
                ariaInvalid={!!errors.series_id}
                onValueChange={(seriesId) => {
                  setValue("series_id", seriesId, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                }}
              />
              {!!initialValues.is_series_root && (
                <p className="text-[11px] text-neutral-500 mt-1">
                  This event is a series root and cannot be assigned to another series.
                </p>
              )}
              {errors.series_id && (
                <p className="text-xs text-neutral-300">
                  {errors.series_id.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="parent_event_id"
                className={cn("text-neutral-300 text-sm", isParentDropdownDisabled && "opacity-50")}
              >
                Parent Event
              </Label>
              <input type="hidden" {...register("parent_event_id")} />
              <EventDropdown
                id="parent_event_id"
                value={watch("parent_event_id") || ""}
                excludeEventId={initialValues.id}
                onDisabledChange={setIsParentDropdownDisabled}
                onValueChange={(eventId) => {
                  setValue("parent_event_id", eventId, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                  if (eventId) {
                    setValue("series_id", "", {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }
                }}
              />
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Venue</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="venue_name" className="text-neutral-300 text-sm">Venue Name</Label>
              <Input
                id="venue_name"
                placeholder="e.g. B-Side"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                {...register("venue_name")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="address" className="text-neutral-300 text-sm">Address</Label>
              <Input
                id="address"
                placeholder="e.g. 123 Tomas Morato Ave"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                {...register("address")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="city" className="text-neutral-300 text-sm">City</Label>
              <Input
                id="city"
                placeholder="e.g. Quezon City"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                {...register("city")}
              />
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

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="google_maps_url" className="text-neutral-300 text-sm">Google Maps URL</Label>
              <Input
                id="google_maps_url"
                type="url"
                placeholder="https://maps.google.com/..."
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                {...register("google_maps_url")}
              />
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">
              Description
            </h2>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description" className="text-neutral-300 text-sm">Event Description</Label>
            <Textarea
              id="description"
              placeholder="Add event context, format, and notable details..."
              className="min-h-[120px] border-neutral-800 bg-neutral-900 text-neutral-100"
              {...register("description")}
            />
          </div>
        </section>

        <section id={logoSectionId} className="space-y-6 scroll-mt-24">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Logo</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <AdminImageDropzone
              previewUrl={logoPreviewUrl}
              inputRef={logoInputRef}
              isDragging={isLogoDragging}
              setIsDragging={setIsLogoDragging}
              onFileSelect={(file) => {
                updateLogoPreview(file);
              }}
              onRemove={removeLogo}
              aspectRatio="aspect-square"
              helperText="Drag and drop logo here, or click to browse."
              description="Use a clean square logo for best table and sheet presentation."
              inputId="image"
            />
            <input
              type="hidden"
              name="remove_logo"
              value={logoRemoved ? "true" : "false"}
            />

            <div className="space-y-5">
              <div className="space-y-1.5">
                <Label
                  htmlFor="alt_text"
                  className={`text-sm ${!logoPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
                >
                  Alt Text
                </Label>
                <Input
                  id="alt_text"
                  placeholder="Description of the logo"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!logoPreviewUrl}
                  aria-invalid={!!errors.logo?.alt_text}
                  {...register("logo.alt_text")}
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
                  Caption
                </Label>
                <Input
                  id="caption"
                  placeholder="e.g. Event official logo"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!logoPreviewUrl}
                  aria-invalid={!!errors.logo?.caption}
                  {...register("logo.caption")}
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
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Poster</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <AdminImageDropzone
              previewUrl={posterPreviewUrl}
              inputRef={posterInputRef}
              isDragging={isPosterDragging}
              setIsDragging={setIsPosterDragging}
              onFileSelect={(file) => {
                updatePosterPreview(file);
              }}
              onRemove={removePoster}
              aspectRatio="aspect-[4/5]"
              helperText="Drag and drop poster here, or click to browse."
              description="Recommended ratio: 4:5 for poster and social previews."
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
                  htmlFor="poster_alt_text"
                  className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
                >
                  Alt Text
                </Label>
                <Input
                  id="poster_alt_text"
                  placeholder="Description of the poster"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!posterPreviewUrl}
                  aria-invalid={!!errors.poster?.alt_text}
                  {...register("poster.alt_text")}
                />
                {errors.poster?.alt_text && (
                  <p className="text-xs text-neutral-300">
                    {errors.poster.alt_text.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="poster_caption"
                  className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
                >
                  Caption
                </Label>
                <Input
                  id="poster_caption"
                  placeholder="e.g. Official event poster"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!posterPreviewUrl}
                  aria-invalid={!!errors.poster?.caption}
                  {...register("poster.caption")}
                />
                {errors.poster?.caption && (
                  <p className="text-xs text-neutral-300">
                    {errors.poster.caption.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="poster_credit"
                  className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
                >
                  Credit{" "}
                  {posterPreviewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="poster_credit"
                  placeholder="Designer or source credit"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  aria-invalid={!!errors.poster?.credit}
                  {...register("poster.credit", {
                    validate: (value) => {
                      if (hasPosterRef.current && !value?.trim()) {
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
                  htmlFor="poster_source_url"
                  className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
                >
                  Source URL{" "}
                  {posterPreviewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="poster_source_url"
                  type="url"
                  placeholder="https://..."
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  aria-invalid={!!errors.poster?.source_url}
                  {...register("poster.source_url", {
                    validate: (value) => {
                      if (hasPosterRef.current && !value?.trim()) {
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

        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">
              Publishing Details
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <SlugField
              id="slug"
              label="Slug"
              placeholder="isabuhay-2025-finals"
              register={register}
              errors={errors.slug}
              watchValue={watchedSlug}
              table="events"
              pathname="/events"
              mode={mode}
              originalSlug={originalSlug}
              description="Unique URL slug for this event."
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
                  value={watchedStatus}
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
              </FieldContent>
            </Field>
          </div>
        </section>
      </div>

      <div
        className={`flex-shrink-0 overflow-hidden border-t bg-black px-6 transition-[max-height,opacity,padding,border-color,transform] duration-300 ease-out ${finalCanSubmit
          ? "max-h-16 border-neutral-800 py-2.5 opacity-100 translate-y-0"
          : "max-h-0 border-transparent py-0 opacity-0 translate-y-2 pointer-events-none"
          }`}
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
