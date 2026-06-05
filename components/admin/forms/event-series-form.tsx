"use client";

import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Check, Loader2, RotateCcw, X } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import LeagueDropdown from "@/components/admin/fields/organization-dropdown";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import { SlugField } from "@/components/admin/fields/slug-field";
import { Field, FieldContent, FieldLabel } from "@/components/ui/field";
import { toast } from "sonner";
import { cn, showErrorToast } from "@/lib/utils";

export type EventSeriesFormMode = "add" | "edit";

export interface EventSeriesFormInitialValues {
  id?: string;
  organization_id?: string | null;
  name?: string;
  slug?: string | null;
  status?: string;
  description?: string | null;
  updated_at?: string | null;
}

interface EventSeriesFormProps {
  action: (formData: FormData) => any | Promise<any>;
  mode?: EventSeriesFormMode;
  initialValues?: EventSeriesFormInitialValues;
  onNameChange?: (name: string) => void;
  onSlugChange?: (slug: string) => void;
  onClose?: () => void;
}

const publishingStatusOptions = [
  { value: "published", label: "Published" },
  { value: "unlisted", label: "Unlisted" },
  { value: "draft", label: "Draft" },
];

export default function EventSeriesForm({
  action,
  mode = "add",
  initialValues = {},
  onNameChange,
  onSlugChange,
  onClose,
}: EventSeriesFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isValid, isDirty, isSubmitting },
    watch,
    setValue,
    reset,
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
      status: initialValues.status || "published",
      description: initialValues.description || "",
    },
  });

  const watchedName = watch("name");
  const watchedSlug = watch("slug");
  const watchedStatus = watch("status");
  const selectedLeagueId = watch("organization_id");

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

  const handleResetForm = useCallback(() => {
    reset({
      organization_id: initialValues.organization_id || "",
      name: initialValues.name || "",
      slug: initialValues.slug || "",
      status: initialValues.status || "published",
      description: initialValues.description || "",
    });
    toast.info("Form reset to original values");
  }, [initialValues, reset]);

  const canSubmit = isDirty && isValid;
  const updatedAtLabel = useMemo(() => {
    if (!initialValues.updated_at) return null;
    try {
      return new Date(initialValues.updated_at).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
    } catch (e) {
      return null;
    }
  }, [initialValues.updated_at]);

  return (
    <form
      onSubmit={handleSubmit(async (data, event) => {
        const formElement = event?.target as HTMLFormElement;
        const formData = new FormData(formElement);

        formData.set("organization_id", data.organization_id || "");
        formData.set("status", data.status || "published");

        const result = await action(formData);

        if (result && typeof result === "object" && "ok" in result && result.ok) {
          toast.success(
            mode === "edit"
              ? "Series updated successfully."
              : "Series created successfully.",
          );
          reset(data);
          return;
        }

        const errorMessage =
          result && typeof result === "object" && "error" in result && result.error
            ? String(result.error)
            : mode === "edit"
              ? "Unable to update series."
              : "Unable to create series.";

        showErrorToast(errorMessage);
      })}
      className="flex h-full w-full flex-col overflow-hidden"
      noValidate
    >
      <div className="flex-1 space-y-10 overflow-y-auto px-6 py-5">
        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Series Details</h2>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-neutral-300 text-sm">
                Series Name <span className="text-neutral-300">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g. Isabuhay"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                aria-invalid={!!errors.name}
                {...register("name", {
                  required: "Event series name is required",
                })}
              />
              {errors.name && (
                <p className="text-xs text-neutral-300">{errors.name.message as string}</p>
              )}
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
              placeholder="Optional notes about this event series format or history."
              className="w-full min-h-[220px] border-neutral-800 bg-neutral-900 text-sm leading-6 text-neutral-100"
              {...register("description")}
            />
            <p className="text-sm text-neutral-400">
              Useful for internal documentation and future public descriptions.
            </p>
          </div>
        </section>

        <section className="space-y-6 pb-10">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Publishing Details</h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <SlugField
              id="slug"
              label="Slug"
              placeholder="isabuhay"
              register={register}
              errors={errors.slug}
              watchValue={watchedSlug}
              table="event_series"
              pathname="/event-series"
              mode={mode}
              originalSlug={initialValues.slug || ""}
              description="Unique URL identifier for this series."
              required
              className="text-neutral-300 text-sm"
            />

            <Field className="space-y-1.5 gap-0">
              <FieldLabel className="text-neutral-300 text-sm">
                Published Status <span className="text-neutral-300">*</span>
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
        className={cn(
          "flex-shrink-0 overflow-hidden border-t bg-black px-6 transition-[max-height,opacity,padding,border-color,transform] duration-300 ease-out",
          canSubmit
            ? "max-h-16 border-neutral-800 py-2.5 opacity-100 translate-y-0"
            : "max-h-0 border-transparent py-0 opacity-0 translate-y-2 pointer-events-none"
        )}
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
              disabled={isSubmitting || !canSubmit}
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