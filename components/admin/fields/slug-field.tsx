"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2, X } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";

interface SlugFieldProps {
  id: string;
  label?: string;
  placeholder?: string;
  register?: any;
  errors?: any;
  watchValue?: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  table: string; // e.g. "emcees", "crews", "battles"
  pathname: string; // e.g. "/emcee", "/crew", "/battle"
  mode?: "add" | "edit";
  originalSlug?: string;
  description?: string;
  required?: boolean;
  className?: string;
}

export function SlugField({
  id,
  label = "Slug",
  placeholder = "loonie",
  register,
  errors,
  watchValue = "",
  value,
  onChange,
  table,
  pathname,
  mode = "add",
  originalSlug = "",
  description,
  required = true,
  className,
}: SlugFieldProps) {
  const [slugCheckLoading, setSlugCheckLoading] = useState(false);
  const [slugExists, setSlugExists] = useState(false);
  const slugCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const effectiveWatchValue = watchValue || value || "";
  const isSlugPendingOrTaken = !!effectiveWatchValue && (slugCheckLoading || slugExists);

  const checkSlugExists = useCallback(
    async (slug: string) => {
      if (!slug.trim()) {
        setSlugExists(false);
        return;
      }

      setSlugCheckLoading(true);

      const supabase = createClient();
      let query = supabase
        .from(table)
        .select("id")
        .eq("slug", slug.toLowerCase());

      // In edit mode, exclude the current emcee from the check
      if (mode === "edit" && originalSlug) {
        query = query.neq("slug", originalSlug);
      }

      const { data, error } = await query;

      setSlugCheckLoading(false);

      if (error) {
        console.error("Slug check error:", error);
        setSlugExists(false);
        return;
      }

      setSlugExists(data && data.length > 0 ? true : false);
    },
    [table, mode, originalSlug],
  );

  useEffect(() => {
    if (slugCheckTimeoutRef.current) {
      clearTimeout(slugCheckTimeoutRef.current);
    }

    if (!effectiveWatchValue) {
      setSlugExists(false);
      return;
    }

    if (mode === "edit" && effectiveWatchValue === originalSlug) {
      setSlugExists(false);
      setSlugCheckLoading(false);
      return;
    }

    // Only check if the slug is valid format
    const isValidFormat = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(effectiveWatchValue);
    if (!isValidFormat) {
      setSlugExists(false);
      return;
    }

    // Debounce the slug check
    slugCheckTimeoutRef.current = setTimeout(() => {
      checkSlugExists(effectiveWatchValue);
    }, 500);

    return () => {
      if (slugCheckTimeoutRef.current) {
        clearTimeout(slugCheckTimeoutRef.current);
      }
    };
  }, [effectiveWatchValue, checkSlugExists, mode, originalSlug]);

  return (
    <Field className="space-y-1.5 gap-0">
      <FieldLabel htmlFor={id} className={className}>
        {label}
        {required && <span className="text-neutral-300">*</span>}
      </FieldLabel>
      <FieldContent className="gap-1.5">
        <div className="relative">
          <InputGroup className="h-11 overflow-hidden border-neutral-800 bg-neutral-900">
            <InputGroupAddon
              align="inline-start"
              className="pl-3 pr-0 font-normal text-sm text-neutral-600"
            >
              {pathname}/
            </InputGroupAddon>
            <InputGroupInput
              id={id}
              placeholder={placeholder}
              aria-invalid={errors ? true : undefined}
              aria-busy={slugCheckLoading}
              className="pl-0 pr-10 text-white placeholder:text-neutral-500 font-mono text-xs"
              {...(value !== undefined ? { value } : {})}
              {...(onChange ? { onChange } : {})}
              {...(register
                ? register(id, {
                  required: required ? `${label} is required` : false,
                  pattern: {
                    value: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                    message:
                      "Slug must contain only lowercase letters, numbers, and hyphens (no hyphens at start or end)",
                  },
                })
                : {})}
            />
          </InputGroup>
          {effectiveWatchValue && (
            <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center gap-1">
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
        <FieldError errors={errors ? [errors] : []}>
          {effectiveWatchValue && !errors && slugCheckLoading
            ? "Checking availability..."
            : effectiveWatchValue && !errors && slugExists
              ? "Already taken. Please choose another."
              : null}
        </FieldError>
        <p className="text-xs text-neutral-500">
          {description ||
            `Unique URL slug.`}
        </p>
      </FieldContent>
    </Field>
  );
}
