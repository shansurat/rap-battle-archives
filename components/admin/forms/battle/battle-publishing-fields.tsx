import { useFormContext } from "react-hook-form";
import { Field, FieldContent, FieldLabel } from "@/components/ui/field";
import { SlugField } from "@/components/admin/fields/slug-field";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import { BattleFormInitialValues } from "@/types/admin/battle-form";

interface BattlePublishingFieldsProps {
  mode: "add" | "edit";
  originalSlug: string;
  setHasManuallyEditedSlug: React.Dispatch<React.SetStateAction<boolean>>;
}

export function BattlePublishingFields({ mode, originalSlug, setHasManuallyEditedSlug }: BattlePublishingFieldsProps) {
  const { register, watch, formState: { errors }, setValue } = useFormContext<BattleFormInitialValues>();

  const watchedSlug = watch("slug");

  return (
    <section id="battle-form-status-section" className="space-y-4">
      <div className="border-b border-neutral-800 pb-2">
        <h2 className="text-base font-semibold text-neutral-100">
          Publishing Details
        </h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <SlugField
          id="slug"
          label="Slug"
          register={(name: any, options?: any) => {
            const registered = register(name, options);
            return {
              ...registered,
              onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                setHasManuallyEditedSlug(true);
                registered.onChange(e);
              }
            };
          }}
          errors={errors.slug}
          watchValue={watchedSlug || undefined}
          table="battles"
          pathname="/battles"
          mode={mode}
          originalSlug={originalSlug}
          description="Unique URL slug for this battle."
          required
          className="text-neutral-300 text-sm"
        />
        <Field className="space-y-1.5 gap-0">
          <FieldLabel className="text-neutral-300 text-sm">
            Publishing Status <span className="text-neutral-300">*</span>
          </FieldLabel>
          <FieldContent className="gap-1.5">
            <PublishedStatusDropdown
              value={watch("status") || "draft"}
              onValueChange={(val) => {
                setValue("status", val, { shouldDirty: true, shouldValidate: true });
              }}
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
  );
}
