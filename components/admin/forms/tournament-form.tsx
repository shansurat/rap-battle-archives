"use client";

import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import Image from "next/image";
import Compressor from "compressorjs";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import LeagueDropdown from "@/components/admin/fields/organization-dropdown";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import TournamentSeriesDropdown from "@/components/admin/fields/tournament-series-dropdown";

export type TournamentFormMode = "add" | "edit";

export interface TournamentFormInitialValues {
  id?: string;
  name?: string | null;
  slug?: string | null;
  organization_id?: string | null;
  series_id?: string | null;
  year?: number | null;
  champion_id?: string | null;
  runner_up_id?: string | null;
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
}

interface TournamentFormProps {
  action: (formData: FormData) => void | Promise<void>;
  mode?: TournamentFormMode;
  initialValues?: TournamentFormInitialValues;
  onNameChange?: (name: string) => void;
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
  onNameChange,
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
  } = useForm<{
    name: string;
    slug: string;
    organization_id: string;
    series_id: string;
    year: string;
    champion_id: string;
    runner_up_id: string;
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
      year: initialValues.year ? String(initialValues.year) : "",
      champion_id: initialValues.champion_id || "",
      runner_up_id: initialValues.runner_up_id || "",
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

  const [yearCheckLoading, setYearCheckLoading] = useState(false);
  const [yearExists, setYearExists] = useState(false);
  const [isSeriesDropdownDisabled, setIsSeriesDropdownDisabled] = useState(true);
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
  const yearCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const previousLeagueIdRef = useRef(initialValues.organization_id || "");

  const watchedName = watch("name");
  const selectedLeagueId = watch("organization_id");
  const selectedSeriesId = watch("series_id");
  const watchedYear = watch("year");
  const selectedChampionId = watch("champion_id");
  const selectedRunnerUpId = watch("runner_up_id");
  const watchedLogoAltText = watch("logo.alt_text");
  const watchedLogoCaption = watch("logo.caption");
  const watchedLogoCredit = watch("logo.credit");
  const watchedLogoSourceUrl = watch("logo.source_url");
  const watchedPosterAltText = watch("poster.alt_text");
  const watchedPosterCaption = watch("poster.caption");
  const watchedPosterCredit = watch("poster.credit");
  const watchedPosterSourceUrl = watch("poster.source_url");
  const logoMetadataComplete =
    !logoPreviewUrl ||
    (!!watchedLogoAltText?.trim() &&
      !!watchedLogoCaption?.trim() &&
      !!watchedLogoCredit?.trim() &&
      !!watchedLogoSourceUrl?.trim());
  const posterMetadataComplete =
    !posterPreviewUrl ||
    (!!watchedPosterAltText?.trim() &&
      !!watchedPosterCaption?.trim() &&
      !!watchedPosterCredit?.trim() &&
      !!watchedPosterSourceUrl?.trim());

  useEffect(() => {
    if (onNameChange) {
      onNameChange(watchedName || "");
    }
  }, [watchedName, onNameChange]);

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

  useEffect(() => {
    if (previousLeagueIdRef.current === selectedLeagueId) {
      return;
    }

    previousLeagueIdRef.current = selectedLeagueId || "";

    setValue("series_id", "", {
      shouldDirty: true,
      shouldValidate: true,
    });
  }, [selectedLeagueId, setValue]);

  useEffect(() => {
    if (!selectedLeagueId && selectedSeriesId) {
      setValue("series_id", "", {
        shouldDirty: true,
        shouldValidate: true,
      });
    }
  }, [selectedLeagueId, selectedSeriesId, setValue]);

  const checkTournamentExists = useCallback(
    async (seriesId: string, yearValue: string) => {
      const parsedYear = Number(yearValue);
      if (!seriesId || !yearValue || !Number.isInteger(parsedYear) || parsedYear < 1) {
        setYearExists(false);
        setYearCheckLoading(false);
        return;
      }

      setYearCheckLoading(true);

      const supabase = createClient();
      let query = supabase
        .from("tournaments")
        .select("id")
        .eq("series_id", seriesId)
        .eq("year", parsedYear)
        .limit(1);

      if (mode === "edit" && initialValues.id) {
        query = query.neq("id", initialValues.id);
      }

      const { data, error } = await query;

      setYearCheckLoading(false);

      if (error) {
        setYearExists(false);
        return;
      }

      setYearExists((data?.length || 0) > 0);
    },
    [mode, initialValues.id],
  );

  useEffect(() => {
    if (yearCheckTimeoutRef.current) {
      clearTimeout(yearCheckTimeoutRef.current);
    }

    const trimmedYear = (watchedYear || "").trim();
    if (!selectedSeriesId || !trimmedYear) {
      setYearExists(false);
      setYearCheckLoading(false);
      clearErrors("year");
      return;
    }

    yearCheckTimeoutRef.current = setTimeout(() => {
      checkTournamentExists(selectedSeriesId, trimmedYear);
    }, 400);

    return () => {
      if (yearCheckTimeoutRef.current) {
        clearTimeout(yearCheckTimeoutRef.current);
      }
    };
  }, [selectedSeriesId, watchedYear, checkTournamentExists, clearErrors]);

  useEffect(() => {
    if (yearExists) {
      setError("year", {
        type: "validate",
        message: "This tournament series already has an entry for that year.",
      });
      return;
    }

    if (errors.year?.type === "validate") {
      clearErrors("year");
    }
  }, [yearExists, setError, clearErrors, errors.year?.type]);

  useEffect(() => {
    if (
      selectedChampionId &&
      selectedRunnerUpId &&
      selectedChampionId === selectedRunnerUpId
    ) {
      setError("runner_up_id", {
        type: "validate",
        message: "Champion and runner-up must be different emcees.",
      });
      return;
    }

    if (errors.runner_up_id?.type === "validate") {
      clearErrors("runner_up_id");
    }
  }, [
    selectedChampionId,
    selectedRunnerUpId,
    setError,
    clearErrors,
    errors.runner_up_id?.type,
  ]);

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
      resize: "contain",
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

        formData.set("name", data.name || "");
        formData.set("slug", data.slug || "");
        formData.set("organization_id", data.organization_id || "");
        formData.set("series_id", data.series_id || "");
        formData.set("champion_id", data.champion_id || "");
        formData.set("runner_up_id", data.runner_up_id || "");
        formData.set("status", data.status || "published");
        formData.set("alt_text", data.logo?.alt_text || "");
        formData.set("caption", data.logo?.caption || "");
        formData.set("credit", data.logo?.credit || "");
        formData.set("source_url", data.logo?.source_url || "");
        formData.set("poster_alt_text", data.poster?.alt_text || "");
        formData.set("poster_caption", data.poster?.caption || "");
        formData.set("poster_credit", data.poster?.credit || "");
        formData.set("poster_source_url", data.poster?.source_url || "");
        formData.set("remove_logo", logoRemoved ? "true" : "false");
        formData.set("remove_poster", posterRemoved ? "true" : "false");

        await action(formData);
      })}
      className="flex h-full w-full flex-col overflow-hidden"
      noValidate
    >
      <div className="flex-1 space-y-10 overflow-y-auto px-6 py-5">
        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Tournament Details</h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-zinc-300 text-sm">
                Tournament Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g. Isabuhay Semifinals"
                className="h-11 border-zinc-800 bg-zinc-900 text-white"
                aria-invalid={!!errors.name}
                {...register("name", {
                  required: "Tournament name is required",
                })}
              />
              {errors.name && (
                <p className="text-xs text-red-500">{errors.name.message as string}</p>
              )}
              <p className="text-xs text-zinc-500">
                Public-facing tournament title for this specific entry.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="organization_id" className="text-zinc-300 text-sm">
                Organization <span className="text-red-500">*</span>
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
                <p className="text-xs text-red-500">
                  {errors.organization_id.message as string}
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Select the organization this tournament belongs to.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="series_id"
                className={`text-sm ${isSeriesDropdownDisabled ? "text-zinc-600" : "text-zinc-300"}`}
              >
                Tournament Series
              </Label>
              <input
                type="hidden"
                {...register("series_id")}
              />
              <TournamentSeriesDropdown
                id="series_id"
                value={selectedSeriesId || ""}
                leagueId={selectedLeagueId || ""}
                disabled={!selectedLeagueId}
                onDisabledStateChange={setIsSeriesDropdownDisabled}
                ariaInvalid={!!errors.series_id}
                onValueChange={(seriesId) => {
                  setValue("series_id", seriesId, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                }}
              />
              {errors.series_id && (
                <p className="text-xs text-red-500">
                  {errors.series_id.message as string}
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Optional. Select the tournament series this entry belongs to.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="year" className="text-zinc-300 text-sm">
                Year <span className="text-red-500">*</span>
              </Label>
              <Input
                id="year"
                type="number"
                placeholder="e.g. 2025"
                className="h-11 border-zinc-800 bg-zinc-900 text-white pr-10"
                aria-invalid={!!errors.year}
                {...register("year", {
                  required: "Year is required",
                  validate: (value) => {
                    if (!value?.trim()) {
                      return true;
                    }

                    const parsed = Number(value);
                    if (!Number.isInteger(parsed)) {
                      return "Year must be a whole number.";
                    }

                    if (parsed < 1) {
                      return "Year must be a positive whole number.";
                    }

                    return true;
                  },
                })}
              />
              {yearCheckLoading ? (
                <p className="flex items-center gap-2 text-xs text-zinc-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Checking year availability...
                </p>
              ) : null}
              {errors.year && (
                <p className="text-xs text-red-500">{errors.year.message as string}</p>
              )}
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Placement</h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="champion_id" className="text-zinc-300 text-sm">Champion</Label>
              <input type="hidden" {...register("champion_id")} />
              <EmceeDropdown
                id="champion_id"
                value={selectedChampionId || ""}
                ariaInvalid={!!errors.champion_id}
                placeholder="Select champion"
                onValueChange={(emceeId) => {
                  setValue("champion_id", emceeId, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                }}
              />
              {errors.champion_id && (
                <p className="text-xs text-red-500">
                  {errors.champion_id.message as string}
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Optional. Leave empty if the tournament has no recorded champion.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="runner_up_id" className="text-zinc-300 text-sm">Runner-up</Label>
              <input type="hidden" {...register("runner_up_id")} />
              <EmceeDropdown
                id="runner_up_id"
                value={selectedRunnerUpId || ""}
                ariaInvalid={!!errors.runner_up_id}
                placeholder="Select runner-up"
                onValueChange={(emceeId) => {
                  setValue("runner_up_id", emceeId, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                }}
              />
              {errors.runner_up_id && (
                <p className="text-xs text-red-500">
                  {errors.runner_up_id.message as string}
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Optional. Leave empty if the runner-up is not set.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Logo</h2>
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
                className={`relative w-full aspect-square border border-dashed rounded-md cursor-pointer transition-colors overflow-hidden ${
                  isLogoDragging
                    ? "border-red-500 bg-zinc-800"
                    : "border-zinc-700 bg-zinc-900 hover:border-zinc-500"
                }`}
              >
                {logoPreviewUrl ? (
                  <>
                    <Image
                      src={logoPreviewUrl}
                      alt="Tournament logo preview"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-black/70 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center text-sm text-white">
                      Drag and drop logo here, or click to browse.
                    </div>
                  </>
                ) : (
                  <div className="h-full w-full p-4 flex flex-col items-center justify-center text-center gap-3">
                    <p className="text-sm text-zinc-400">
                      Drag and drop logo here, or click to browse.
                    </p>
                  </div>
                )}
              </div>
              <p className="text-xs text-zinc-500">
                Use a clean square logo for best table and sheet presentation.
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

              {logoPreviewUrl ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={removeLogo}
                  className="border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-300 text-xs"
                >
                  Remove Logo
                </Button>
              ) : null}
            </div>

            <div className="space-y-5">
              <div className="space-y-1.5">
                <Label
                  htmlFor="alt_text"
                  className={`text-sm ${!logoPreviewUrl ? "text-zinc-600" : "text-zinc-300"}`}
                >
                  Alt Text {logoPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="alt_text"
                  placeholder="Description of the logo"
                  className="h-11 border-zinc-800 bg-zinc-900 text-white"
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
                  <p className="text-xs text-red-500">
                    {errors.logo.alt_text.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="caption"
                  className={`text-sm ${!logoPreviewUrl ? "text-zinc-600" : "text-zinc-300"}`}
                >
                  Caption {logoPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="caption"
                  placeholder="e.g. Tournament official logo"
                  className="h-11 border-zinc-800 bg-zinc-900 text-white"
                  disabled={!logoPreviewUrl}
                  aria-required={!!logoPreviewUrl}
                  aria-invalid={!!errors.logo?.caption}
                  {...register("logo.caption", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) return "Caption is required when logo is set";
                      return true;
                    },
                  })}
                />
                {errors.logo?.caption && (
                  <p className="text-xs text-red-500">
                    {errors.logo.caption.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="credit"
                  className={`text-sm ${!logoPreviewUrl ? "text-zinc-600" : "text-zinc-300"}`}
                >
                  Credit {logoPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="credit"
                  placeholder="Designer or source credit"
                  className="h-11 border-zinc-800 bg-zinc-900 text-white"
                  disabled={!logoPreviewUrl}
                  aria-required={!!logoPreviewUrl}
                  aria-invalid={!!errors.logo?.credit}
                  {...register("logo.credit", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) return "Credit is required when logo is set";
                      return true;
                    },
                  })}
                />
                {errors.logo?.credit && (
                  <p className="text-xs text-red-500">
                    {errors.logo.credit.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="source_url"
                  className={`text-sm ${!logoPreviewUrl ? "text-zinc-600" : "text-zinc-300"}`}
                >
                  Source URL {logoPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="source_url"
                  type="url"
                  placeholder="https://..."
                  className="h-11 border-zinc-800 bg-zinc-900 text-white"
                  disabled={!logoPreviewUrl}
                  aria-required={!!logoPreviewUrl}
                  aria-invalid={!!errors.logo?.source_url}
                  {...register("logo.source_url", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) return "Source URL is required when logo is set";
                      return true;
                    },
                  })}
                />
                {errors.logo?.source_url && (
                  <p className="text-xs text-red-500">
                    {errors.logo.source_url.message}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Poster</h2>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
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
                className={`relative w-full aspect-[2/3] border border-dashed rounded-md cursor-pointer transition-colors overflow-hidden ${
                  isPosterDragging
                    ? "border-red-500 bg-zinc-800"
                    : "border-zinc-700 bg-zinc-900 hover:border-zinc-500"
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
                    <div className="absolute inset-0 bg-black/70 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center text-sm text-white">
                      Drag and drop poster here, or click to browse.
                    </div>
                  </>
                ) : (
                  <div className="h-full w-full p-4 flex flex-col items-center justify-center text-center gap-3">
                    <p className="text-sm text-zinc-400">
                      Drag and drop poster here, or click to browse.
                    </p>
                  </div>
                )}
              </div>
              <p className="text-xs text-zinc-500">
                Recommended ratio: 2:3 for poster and social previews.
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

              {posterPreviewUrl ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={removePoster}
                  className="border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-300 text-xs"
                >
                  Remove Poster
                </Button>
              ) : null}
            </div>

            <div className="space-y-5">
              <div className="space-y-1.5">
                <Label
                  htmlFor="poster_alt_text"
                  className={`text-sm ${!posterPreviewUrl ? "text-zinc-600" : "text-zinc-300"}`}
                >
                  Alt Text {posterPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="poster_alt_text"
                  placeholder="Description of the poster"
                  className="h-11 border-zinc-800 bg-zinc-900 text-white"
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  aria-invalid={!!errors.poster?.alt_text}
                  {...register("poster.alt_text", {
                    validate: (value) => {
                      if (hasPosterRef.current && !value?.trim()) return "Alt text is required when poster is set";
                      return true;
                    },
                  })}
                />
                {errors.poster?.alt_text && (
                  <p className="text-xs text-red-500">
                    {errors.poster.alt_text.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="poster_caption"
                  className={`text-sm ${!posterPreviewUrl ? "text-zinc-600" : "text-zinc-300"}`}
                >
                  Caption {posterPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="poster_caption"
                  placeholder="e.g. Official tournament poster"
                  className="h-11 border-zinc-800 bg-zinc-900 text-white"
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  aria-invalid={!!errors.poster?.caption}
                  {...register("poster.caption", {
                    validate: (value) => {
                      if (hasPosterRef.current && !value?.trim()) return "Caption is required when poster is set";
                      return true;
                    },
                  })}
                />
                {errors.poster?.caption && (
                  <p className="text-xs text-red-500">
                    {errors.poster.caption.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="poster_credit"
                  className={`text-sm ${!posterPreviewUrl ? "text-zinc-600" : "text-zinc-300"}`}
                >
                  Credit {posterPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="poster_credit"
                  placeholder="Designer or source credit"
                  className="h-11 border-zinc-800 bg-zinc-900 text-white"
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  aria-invalid={!!errors.poster?.credit}
                  {...register("poster.credit", {
                    validate: (value) => {
                      if (hasPosterRef.current && !value?.trim()) return "Credit is required when poster is set";
                      return true;
                    },
                  })}
                />
                {errors.poster?.credit && (
                  <p className="text-xs text-red-500">
                    {errors.poster.credit.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="poster_source_url"
                  className={`text-sm ${!posterPreviewUrl ? "text-zinc-600" : "text-zinc-300"}`}
                >
                  Source URL {posterPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="poster_source_url"
                  type="url"
                  placeholder="https://..."
                  className="h-11 border-zinc-800 bg-zinc-900 text-white"
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  aria-invalid={!!errors.poster?.source_url}
                  {...register("poster.source_url", {
                    validate: (value) => {
                      if (hasPosterRef.current && !value?.trim()) return "Source URL is required when poster is set";
                      return true;
                    },
                  })}
                />
                {errors.poster?.source_url && (
                  <p className="text-xs text-red-500">
                    {errors.poster.source_url.message}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Publishing Details</h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-zinc-300 text-sm">
                Published Status <span className="text-red-500">*</span>
              </Label>
              <input type="hidden" {...register("status", { required: true })} />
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
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="slug" className="text-zinc-300 text-sm">
                Slug <span className="text-red-500">*</span>
              </Label>
              <Input
                id="slug"
                placeholder="e.g. isabuhay-semifinals-2025"
                className="h-11 border-zinc-800 bg-zinc-900 text-white"
                aria-invalid={!!errors.slug}
                {...register("slug", {
                  required: "Slug is required",
                  pattern: {
                    value: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                    message:
                      "Slug must contain only lowercase letters, numbers, and hyphens (no hyphens at start or end)",
                  },
                })}
              />
              {errors.slug && (
                <p className="text-xs text-red-500">{errors.slug.message as string}</p>
              )}
              <p className="text-xs text-zinc-500">
                Unique URL slug for this tournament.
              </p>
            </div>
          </div>
        </section>
      </div>

      <div className="sticky bottom-0 z-20 mt-auto border-t border-zinc-800 bg-zinc-950/95 px-6 py-4">
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-11 border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700 px-6"
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              isSubmitting ||
              !isValid ||
              !isDirty ||
              yearExists ||
              !!errors.runner_up_id ||
              !logoMetadataComplete ||
              !posterMetadataComplete
            }
            className="bg-red-600 text-white font-bold h-11 px-8 hover:bg-red-500 shadow-lg shadow-red-900/20"
          >
            {isSubmitting
              ? mode === "edit"
                ? "Saving..."
                : "Creating..."
              : mode === "edit"
                ? "Save Changes"
                : "Create Tournament"}
          </Button>
        </div>
      </div>
    </form>
  );
}
