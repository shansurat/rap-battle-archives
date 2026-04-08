"use client";

import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import LeagueDropdown from "@/components/global/league-dropdown";
import EmceeDropdown from "@/components/global/emcee-dropdown";
import PublishedStatusDropdown from "@/components/global/published-status-dropdown";
import TournamentSeriesDropdown from "@/components/global/tournament-series-dropdown";

export type TournamentFormMode = "add" | "edit";

export interface TournamentFormInitialValues {
  id?: string;
  name?: string | null;
  slug?: string | null;
  league_id?: string | null;
  series_id?: string | null;
  year?: number | null;
  champion_id?: string | null;
  runner_up_id?: string | null;
  poster_id?: string | null;
  status?: string;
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
    league_id: string;
    series_id: string;
    year: string;
    champion_id: string;
    runner_up_id: string;
    poster_id: string;
    status: string;
  }>({
    mode: "onChange",
    defaultValues: {
      name: initialValues.name || "",
      slug: initialValues.slug || "",
      league_id: initialValues.league_id || "",
      series_id: initialValues.series_id || "",
      year: initialValues.year ? String(initialValues.year) : "",
      champion_id: initialValues.champion_id || "",
      runner_up_id: initialValues.runner_up_id || "",
      poster_id: initialValues.poster_id || "",
      status: initialValues.status || "published",
    },
  });

  const [yearCheckLoading, setYearCheckLoading] = useState(false);
  const [yearExists, setYearExists] = useState(false);
  const [isSeriesDropdownDisabled, setIsSeriesDropdownDisabled] = useState(true);
  const yearCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const previousLeagueIdRef = useRef(initialValues.league_id || "");

  const watchedName = watch("name");
  const selectedLeagueId = watch("league_id");
  const selectedSeriesId = watch("series_id");
  const watchedYear = watch("year");
  const selectedChampionId = watch("champion_id");
  const selectedRunnerUpId = watch("runner_up_id");

  useEffect(() => {
    if (onNameChange) {
      onNameChange(watchedName || "");
    }
  }, [watchedName, onNameChange]);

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

  return (
    <form
      onSubmit={handleSubmit(async (data, event) => {
        const formElement = event?.target as HTMLFormElement;
        const formData = new FormData(formElement);

        formData.set("name", data.name || "");
        formData.set("slug", data.slug || "");
        formData.set("league_id", data.league_id || "");
        formData.set("series_id", data.series_id || "");
        formData.set("champion_id", data.champion_id || "");
        formData.set("runner_up_id", data.runner_up_id || "");
        formData.set("poster_id", data.poster_id || "");
        formData.set("status", data.status || "published");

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
              <Label htmlFor="name">
                Tournament Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g. Isabuhay Semifinals"
                className="h-11"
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
              <Label htmlFor="league_id">
                League <span className="text-red-500">*</span>
              </Label>
              <input
                type="hidden"
                {...register("league_id", { required: "League is required" })}
              />
              <LeagueDropdown
                id="league_id"
                value={selectedLeagueId || ""}
                ariaInvalid={!!errors.league_id}
                onValueChange={(leagueId) => {
                  setValue("league_id", leagueId, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                }}
              />
              {errors.league_id && (
                <p className="text-xs text-red-500">
                  {errors.league_id.message as string}
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Select the league this tournament belongs to.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="series_id"
                className={isSeriesDropdownDisabled ? "text-zinc-600" : ""}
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
              <Label htmlFor="year">
                Year <span className="text-red-500">*</span>
              </Label>
              <Input
                id="year"
                type="number"
                placeholder="e.g. 2025"
                className="h-11 pr-10"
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
              <Label htmlFor="champion_id">Champion</Label>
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
              <Label htmlFor="runner_up_id">Runner-up</Label>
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
            <h2 className="text-base font-semibold text-zinc-100">Poster</h2>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="poster_id">Poster ID</Label>
            <Input
              id="poster_id"
              placeholder="Optional image UUID"
              className="h-11"
              {...register("poster_id")}
            />
            <p className="text-xs text-zinc-500">
              Optional. Set an existing image record ID to link a poster.
            </p>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Publishing Details</h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label>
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
              <Label htmlFor="slug">
                Slug <span className="text-red-500">*</span>
              </Label>
              <Input
                id="slug"
                placeholder="e.g. isabuhay-semifinals-2025"
                className="h-11"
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
            className="border-zinc-700 text-zinc-300 hover:bg-zinc-800"
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || !isValid || !isDirty || yearExists || !!errors.runner_up_id}
            className="bg-red-600 text-white hover:bg-red-500"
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
