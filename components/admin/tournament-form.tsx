"use client";

import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Check, Loader2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import LeagueDropdown from "@/components/global/league-dropdown";
import PublishedStatusDropdown from "@/components/global/published-status-dropdown";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type TournamentFormMode = "add" | "edit";

export interface TournamentFormInitialValues {
  id?: string;
  league_id?: string | null;
  name?: string;
  year?: number | null;
  champion_id?: string | null;
  runner_up_id?: string | null;
  slug?: string;
  description?: string | null;
  status?: string;
}

interface TournamentFormProps {
  action: (formData: FormData) => void | Promise<void>;
  mode?: TournamentFormMode;
  initialValues?: TournamentFormInitialValues;
  onNameChange?: (name: string) => void;
  onClose?: () => void;
}

type EmceeOption = {
  id: string;
  stage_name: string | null;
  real_name: string | null;
};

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
    league_id: string;
    name: string;
    year: string;
    champion_id: string;
    runner_up_id: string;
    slug: string;
    description: string;
    status: string;
  }>({
    mode: "onChange",
    defaultValues: {
      league_id: initialValues.league_id || "",
      name: initialValues.name || "",
      year: initialValues.year ? String(initialValues.year) : "",
      champion_id: initialValues.champion_id || "",
      runner_up_id: initialValues.runner_up_id || "",
      slug: initialValues.slug || "",
      description: initialValues.description || "",
      status: initialValues.status || "published",
    },
  });

  const [emceeOptions, setEmceeOptions] = useState<EmceeOption[]>([]);
  const [slugCheckLoading, setSlugCheckLoading] = useState(false);
  const [slugExists, setSlugExists] = useState(false);
  const slugCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const originalSlugRef = useRef(initialValues.slug || "");

  const watchedName = watch("name");
  const watchedSlug = watch("slug");
  const selectedLeagueId = watch("league_id");
  const selectedChampionId = watch("champion_id");
  const selectedRunnerUpId = watch("runner_up_id");

  useEffect(() => {
    if (onNameChange) {
      onNameChange(watchedName || "");
    }
  }, [watchedName, onNameChange]);

  useEffect(() => {
    const supabase = createClient();

    async function loadEmcees() {
      const { data, error } = await supabase
        .from("emcees")
        .select("id, stage_name, real_name")
        .order("stage_name", { ascending: true })
        .limit(1000);

      if (!error && data) {
        setEmceeOptions(data as EmceeOption[]);
      }
    }

    loadEmcees();
  }, []);

  const checkSlugExists = useCallback(
    async (slug: string) => {
      const normalized = slug.trim().toLowerCase();
      if (!normalized) {
        setSlugExists(false);
        return;
      }

      setSlugCheckLoading(true);

      const supabase = createClient();
      let query = supabase.from("tournaments").select("id").eq("slug", normalized);

      if (mode === "edit" && initialValues.id) {
        query = query.neq("id", initialValues.id);
      }

      const { data, error } = await query;

      setSlugCheckLoading(false);

      if (!error) {
        setSlugExists((data && data.length > 0) ? true : false);
      }
    },
    [mode, initialValues.id],
  );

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
      checkSlugExists(watchedSlug || "");
    }, 500);

    return () => {
      if (slugCheckTimeoutRef.current) {
        clearTimeout(slugCheckTimeoutRef.current);
      }
    };
  }, [watchedSlug, checkSlugExists, mode]);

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

  const emceeLabel = (emcee: EmceeOption) => {
    if (emcee.stage_name && emcee.real_name) {
      return `${emcee.stage_name} (${emcee.real_name})`;
    }

    return emcee.stage_name || emcee.real_name || emcee.id;
  };

  return (
    <form
      onSubmit={handleSubmit(async (data, event) => {
        const formElement = event?.target as HTMLFormElement;
        const formData = new FormData(formElement);

        formData.set("league_id", data.league_id || "");
        formData.set("champion_id", data.champion_id || "");
        formData.set("runner_up_id", data.runner_up_id || "");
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
                placeholder="e.g. Isabuhay Tournament"
                className="h-11"
                aria-invalid={!!errors.name}
                {...register("name", {
                  required: "Tournament name is required",
                })}
              />
              {errors.name && (
                <p className="text-xs text-red-500">{errors.name.message as string}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="league_id">League</Label>
              <input type="hidden" {...register("league_id")} />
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
              <p className="text-xs text-zinc-500">
                Optional. Assign this tournament to a specific league.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="year">Year</Label>
              <Input
                id="year"
                type="number"
                placeholder="e.g. 2025"
                className="h-11"
                aria-invalid={!!errors.year}
                {...register("year", {
                  validate: (value) => {
                    if (!value?.trim()) {
                      return true;
                    }

                    const parsed = Number(value);
                    if (!Number.isInteger(parsed)) {
                      return "Year must be a whole number.";
                    }

                    if (parsed < 1970 || parsed > 2100) {
                      return "Year must be between 1970 and 2100.";
                    }

                    return true;
                  },
                })}
              />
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
              <Select
                value={selectedChampionId || ""}
                onValueChange={(nextValue) =>
                  setValue("champion_id", nextValue === "none" ? "" : nextValue, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
              >
                <SelectTrigger id="champion_id" className="h-11 w-full border-zinc-800 bg-zinc-900 text-white">
                  <SelectValue placeholder="Select champion" />
                </SelectTrigger>
                <SelectContent className="z-[130]">
                  <SelectItem value="none">No champion</SelectItem>
                  {emceeOptions.map((emcee) => (
                    <SelectItem key={emcee.id} value={emcee.id}>
                      {emceeLabel(emcee)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="runner_up_id">Runner-up</Label>
              <input type="hidden" {...register("runner_up_id")} />
              <Select
                value={selectedRunnerUpId || ""}
                onValueChange={(nextValue) =>
                  setValue("runner_up_id", nextValue === "none" ? "" : nextValue, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
              >
                <SelectTrigger
                  id="runner_up_id"
                  aria-invalid={!!errors.runner_up_id}
                  className="h-11 w-full border-zinc-800 bg-zinc-900 text-white"
                >
                  <SelectValue placeholder="Select runner-up" />
                </SelectTrigger>
                <SelectContent className="z-[130]">
                  <SelectItem value="none">No runner-up</SelectItem>
                  {emceeOptions.map((emcee) => (
                    <SelectItem key={emcee.id} value={emcee.id}>
                      {emceeLabel(emcee)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.runner_up_id && (
                <p className="text-xs text-red-500">{errors.runner_up_id.message as string}</p>
              )}
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Description</h2>
          </div>

          <div className="space-y-3">
            <Textarea
              rows={8}
              placeholder="Optional notes about format, rounds, participating emcees, and outcomes."
              className="w-full min-h-[220px] border-zinc-800 bg-zinc-900 text-sm leading-6 text-zinc-100"
              {...register("description")}
            />
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Publishing Details</h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="slug">
                Slug <span className="text-red-500">*</span>
              </Label>
              <div className="relative">
                <Input
                  id="slug"
                  placeholder="e.g. isabuhay-2025"
                  className="h-11 pr-10"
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
                  <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1">
                    {slugCheckLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                    ) : slugExists ? (
                      <X className="h-4 w-4 text-red-500" />
                    ) : (
                      <Check className="h-4 w-4 text-green-500" />
                    )}
                  </div>
                )}
              </div>
              {errors.slug && (
                <p className="text-xs text-red-500">{errors.slug.message as string}</p>
              )}
              {watchedSlug && !errors.slug && slugExists && (
                <p className="text-xs text-red-500">
                  This slug already exists. Please choose a different one.
                </p>
              )}
            </div>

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
            disabled={
              isSubmitting ||
              !isValid ||
              !isDirty ||
              slugExists ||
              !!errors.runner_up_id
            }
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