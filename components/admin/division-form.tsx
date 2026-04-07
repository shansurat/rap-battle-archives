"use client";

import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Check, ChevronDown, Loader2, X } from "lucide-react";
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
import LeagueDropdown from "@/components/global/league-dropdown";

export type DivisionFormMode = "add" | "edit";

export interface DivisionFormInitialValues {
  id?: string;
  league_id?: string | null;
  name?: string;
  slug?: string | null;
  status?: string;
  description?: string | null;
}

interface DivisionFormProps {
  action: (formData: FormData) => void | Promise<void>;
  mode?: DivisionFormMode;
  initialValues?: DivisionFormInitialValues;
  onNameChange?: (name: string) => void;
  onClose?: () => void;
}

export default function DivisionForm({
  action,
  mode = "add",
  initialValues = {},
  onNameChange,
  onClose,
}: DivisionFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isValid, isDirty, isSubmitting },
    watch,
    setValue,
  } = useForm<{
    league_id: string;
    name: string;
    slug: string;
    status: string;
    description: string;
  }>({
    mode: "onChange",
    defaultValues: {
      league_id: initialValues.league_id || "",
      name: initialValues.name || "",
      slug: initialValues.slug || "",
      status: initialValues.status || "active",
      description: initialValues.description || "",
    },
  });

  const [slugCheckLoading, setSlugCheckLoading] = useState(false);
  const [slugExists, setSlugExists] = useState(false);
  const slugCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const originalSlugRef = useRef(initialValues.slug || "");

  const watchedName = watch("name");
  const watchedSlug = watch("slug");
  const selectedLeagueId = watch("league_id");

  useEffect(() => {
    if (onNameChange) {
      onNameChange(watchedName || "");
    }
  }, [watchedName, onNameChange]);

  const checkSlugExists = useCallback(
    async (slug: string) => {
      const normalized = slug.trim().toLowerCase();
      if (!normalized) {
        setSlugExists(false);
        return;
      }

      setSlugCheckLoading(true);

      const supabase = createClient();
      let query = supabase.from("divisions").select("id").eq("slug", normalized);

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

  return (
    <form
      onSubmit={handleSubmit(async (data, event) => {
        const formElement = event?.target as HTMLFormElement;
        const formData = new FormData(formElement);

        formData.set("league_id", data.league_id || "");
        formData.set("status", data.status || "active");

        await action(formData);
      })}
      className="flex h-full w-full flex-col overflow-hidden"
      noValidate
    >
      <div className="flex-1 space-y-10 overflow-y-auto px-6 py-5">
        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Division Details</h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name">
                Division Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g. Pro Division"
                className="h-11"
                aria-invalid={!!errors.name}
                {...register("name", {
                  required: "Division name is required",
                })}
              />
              {errors.name && (
                <p className="text-xs text-red-500">{errors.name.message as string}</p>
              )}
              <p className="text-xs text-zinc-500">
                The public name used in event listings and records.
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
                <p className="text-xs text-red-500">{errors.league_id.message as string}</p>
              )}
              <p className="text-xs text-zinc-500">
                Select which league this division belongs to.
              </p>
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
              placeholder="Optional notes about this division's rules, format, or scope."
              className="w-full min-h-[220px] border-zinc-800 bg-zinc-900 text-sm leading-6 text-zinc-100"
              {...register("description")}
            />
            <p className="text-sm text-zinc-400">
              This appears in admin context and can be used for future public detail pages.
            </p>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Publishing Details</h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="slug">Slug</Label>
              <div className="relative">
                <Input
                  id="slug"
                  placeholder="e.g. pro-division"
                  className="h-11 pr-10"
                  aria-invalid={errors.slug || (watchedSlug && slugExists) ? true : undefined}
                  {...register("slug", {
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
              <p className="text-xs text-zinc-500">
                Optional unique URL slug for cleaner links.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>
                Published Status <span className="text-red-500">*</span>
              </Label>
              <input type="hidden" {...register("status", { required: true })} />
              <Select
                value={watch("status") || "active"}
                onValueChange={(value) =>
                  setValue("status", value, {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
              >
                <SelectTrigger className="!h-11 min-h-11 w-full border-zinc-800 bg-zinc-900 text-white">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent className="z-[130]">
                  <SelectItem value="active">Published</SelectItem>
                  <SelectItem value="inactive">Unlisted</SelectItem>
                  <SelectItem value="archived">Draft</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-zinc-500">
                Controls visibility state for this division.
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
            disabled={isSubmitting || !isValid || !isDirty || slugExists}
            className="bg-red-600 text-white hover:bg-red-500"
          >
            {isSubmitting
              ? mode === "edit"
                ? "Saving..."
                : "Creating..."
              : mode === "edit"
                ? "Save Changes"
                : "Create Division"}
          </Button>
        </div>
      </div>
    </form>
  );
}
