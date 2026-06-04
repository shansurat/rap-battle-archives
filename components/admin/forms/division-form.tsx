"use client";

import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Check, ChevronDown, Loader2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import LeagueDropdown from "@/components/admin/fields/organization-dropdown";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";

export type DivisionFormMode = "add" | "edit";

export interface DivisionFormInitialValues {
  id?: string;
  organization_id?: string | null;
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

const divisionStatusOptions = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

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
    organization_id: string;
    name: string;
    slug: string;
    status: string;
    description: string;
  }>({
    mode: "onChange",
    defaultValues: {
      organization_id: initialValues.organization_id || "",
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
  const selectedLeagueId = watch("organization_id");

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

        formData.set("organization_id", data.organization_id || "");
        formData.set("status", data.status || "active");

        await action(formData);
      })}
      className="flex h-full w-full flex-col overflow-hidden"
      noValidate
    >
      <div className="flex-1 space-y-10 overflow-y-auto px-6 py-5">
        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Division Details</h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-neutral-300 text-sm">
                Division Name <span className="text-neutral-300">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g. Pro Division"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                aria-invalid={!!errors.name}
                {...register("name", {
                  required: "Division name is required",
                })}
              />
              {errors.name && (
                <p className="text-xs text-neutral-300">{errors.name.message as string}</p>
              )}
              <p className="text-xs text-neutral-500">
                The public name used in event listings and records.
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
                <p className="text-xs text-neutral-300">{errors.organization_id.message as string}</p>
              )}
              <p className="text-xs text-neutral-500">
                Select which organization this division belongs to.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Description</h2>
          </div>

          <div className="space-y-3">
            <Textarea
              rows={8}
              placeholder="Optional notes about this division's rules, format, or scope."
              className="w-full min-h-[220px] border-neutral-800 bg-neutral-900 text-sm leading-6 text-neutral-100"
              {...register("description")}
            />
            <p className="text-sm text-neutral-400">
              This appears in admin context and can be used for future public detail pages.
            </p>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Publishing Details</h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="slug" className="text-neutral-300 text-sm">Slug</Label>
              <div className="relative">
                <Input
                  id="slug"
                  placeholder="e.g. pro-division"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white pr-10"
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
                      <X className="h-4 w-4 text-neutral-300" />
                    ) : (
                      <Check className="h-4 w-4 text-green-500" />
                    )}
                  </div>
                )}
              </div>
              {errors.slug && (
                <p className="text-xs text-neutral-300">{errors.slug.message as string}</p>
              )}
              {watchedSlug && !errors.slug && slugExists && (
                <p className="text-xs text-neutral-300">
                  This slug already exists. Please choose a different one.
                </p>
              )}
              <p className="text-xs text-neutral-500">
                Optional unique URL slug for cleaner links.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">
                Published Status <span className="text-neutral-300">*</span>
              </Label>
              <input type="hidden" {...register("status", { required: true })} />
              <PublishedStatusDropdown
                id="status"
                value={watch("status") || "active"}
                options={divisionStatusOptions}
                onValueChange={(value) =>
                  setValue("status", value, {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
              />
              <p className="text-xs text-neutral-500">
                Controls visibility state for this division.
              </p>
            </div>
          </div>
        </section>
      </div>

      <div className="sticky bottom-0 z-20 mt-auto border-t border-neutral-800 bg-black/95 px-6 py-4">
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-11 border-neutral-700 bg-neutral-800 text-neutral-300 hover:bg-neutral-700 px-6"
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || !isValid || !isDirty || slugExists}
            className="bg-white text-black text-white font-bold h-11 px-8 hover:bg-white -purple-900/20"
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
