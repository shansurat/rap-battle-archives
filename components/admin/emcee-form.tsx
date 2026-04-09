"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState, useCallback } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { Check, CalendarIcon, ChevronDown, User, Loader2, X } from "lucide-react";
import { format } from "date-fns";
import Image from "next/image";
import Compressor from "compressorjs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { DatepickerCalendar } from "../ui/datepicker-calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import PublishedStatusDropdown from "@/components/global/published-status-dropdown";

export type EmceeFormMode = "add" | "edit";

type EmceeActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

export interface EmceeFormInitialValues {
  id?: string;
  stage_name?: string;
  full_name?: string;
  aliases?: string;
  hometown?: string;
  birthdate?: Date | string | null;
  death_date?: Date | string | null;
  sex?: string;
  debut_year?: number | string;
  bio?: string;
  slug?: string;
  status?: string;
  avatar?: {
    id: string;
    public_url?: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
  crews?: { crew_id: string; is_active_member: boolean }[];
  socials?: { platform_name: string; url: string }[];
  updated_at?: string;
}

interface EmceeFormProps {
  action: (formData: FormData) => unknown | Promise<unknown>;
  mode?: EmceeFormMode;
  initialValues?: EmceeFormInitialValues;
  onAvatarChange?: (url: string | null) => void;
  onStageNameChange?: (name: string) => void;
  onClose?: () => void;
}

const publishingStatusOptions = [
  { value: "published", label: "Published" },
  { value: "unlisted", label: "Unlisted" },
  { value: "draft", label: "Draft" },
];

type CrewOption = {
  id: string;
  name: string;
  logo_url?: string | null;
  founded_year?: number | null;
  is_active?: boolean;
  member_count?: number;
};

function formatDateInput(date: Date | undefined) {
  if (!date) {
    return "";
  }

  return date.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function isValidDate(date: Date | undefined) {
  if (!date) {
    return false;
  }
  return !isNaN(date.getTime());
}

export default function EmceeForm({
  action,
  mode = "add",
  initialValues = {},
  onAvatarChange,
  onStageNameChange,
  onClose,
}: EmceeFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid, isDirty, isSubmitting },
    setValue,
    watch,
    trigger,
    clearErrors,
    reset,
  } = useForm<{
    stage_name: string;
    full_name: string;
    aliases: string;
    hometown: string;
    birthdate: string;
    death_date: string;
    sex: string;
    debut_year: string;
    bio: string;
    slug: string;
    status: string;
    avatar: {
      image: FileList | null;
      alt_text: string;
      caption: string;
      credit: string;
      source_url: string;
    };
    crews: { crew_id: string; is_active_member: boolean }[];
    socials: { platform_name: string; url: string }[];
  }>({
    mode: "onChange",
    defaultValues: {
      stage_name: initialValues.stage_name || "",
      full_name: initialValues.full_name || "",
      aliases: initialValues.aliases || "",
      hometown: initialValues.hometown || "",
      birthdate: initialValues.birthdate
        ? typeof initialValues.birthdate === "string"
          ? initialValues.birthdate
          : initialValues.birthdate
            ? new Date(initialValues.birthdate).toISOString().slice(0, 10)
            : ""
        : "",
      death_date: initialValues.death_date
        ? typeof initialValues.death_date === "string"
          ? initialValues.death_date
          : initialValues.death_date
            ? new Date(initialValues.death_date).toISOString().slice(0, 10)
            : ""
        : "",
      sex: initialValues.sex || "male",
      debut_year: initialValues.debut_year
        ? String(initialValues.debut_year)
        : "",
      bio: initialValues.bio || "",
      slug: initialValues.slug || "",
      status: initialValues.status || "draft",
      avatar: {
        image: null,
        alt_text: initialValues.avatar?.alt_text || "",
        caption: initialValues.avatar?.caption || "",
        credit: initialValues.avatar?.credit || "",
        source_url: initialValues.avatar?.source_url || "",
      },
      crews: initialValues.crews || [],
      socials: initialValues.socials || [],
    },
  });

  const {
    fields: crewFields,
    append: appendCrew,
    remove: removeCrew,
    update: updateCrew
  } = useFieldArray({
    control,
    name: "crews",
  });

  const {
    fields: socialFields,
    append: appendSocial,
    remove: removeSocial
  } = useFieldArray({
    control,
    name: "socials",
  });

  // Independent state solely for the custom dropdown UI toggle.
  const [crewDropdownState, setCrewDropdownState] = useState<boolean[]>(
    initialValues.crews ? initialValues.crews.map(() => false) : []
  );
  const [crewFilterState, setCrewFilterState] = useState<string[]>(
    initialValues.crews ? initialValues.crews.map(() => "") : []
  );
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    initialValues.avatar?.public_url || null
  );
  const hasAvatarRef = useRef(!!initialValues.avatar?.public_url);

  // Slug validation state
  const [slugCheckLoading, setSlugCheckLoading] = useState(false);
  const [slugExists, setSlugExists] = useState(false);
  const slugCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const originalSlugRef = useRef(initialValues.slug || "");

  const watchedStageName = watch("stage_name");
  const watchedCrews = watch("crews");
  const watchedSlug = watch("slug");

  useEffect(() => {
    if (onStageNameChange) {
      onStageNameChange(watchedStageName || "");
    }
  }, [watchedStageName, onStageNameChange]);

  useEffect(() => {
    if (onAvatarChange) {
      onAvatarChange(previewUrl);
    }
  }, [previewUrl, onAvatarChange]);
  const [isDragging, setIsDragging] = useState(false);
  const [birthdate, setBirthdate] = useState<Date | undefined>(undefined);
  const [deathDate, setDeathDate] = useState<Date | undefined>(undefined);
  const [birthMonth, setBirthMonth] = useState<Date | undefined>(undefined);
  const [deathMonth, setDeathMonth] = useState<Date | undefined>(undefined);
  const [birthdateValue, setBirthdateValue] = useState("");
  const [deathDateValue, setDeathDateValue] = useState("");
  const [birthdateOpen, setBirthdateOpen] = useState(false);
  const [deathDateOpen, setDeathDateOpen] = useState(false);
  // Close crew dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (crewDropdownState.some(isOpen => isOpen)) {
        const dropdowns = document.querySelectorAll(".crew-dropdown");
        let inside = false;
        dropdowns.forEach((el) => {
          if (el.contains(e.target as Node)) inside = true;
        });
        if (!inside) {
          setCrewDropdownState(prev => prev.map(() => false));
        }
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [crewDropdownState]);
  const [crews, setCrews] = useState<CrewOption[]>([]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    const supabase = createClient();

    async function loadCrews() {
      const { data, error } = await supabase
        .from("crews")
        .select(`
          id, name, founded_year, status, is_active,
          logo_image:logo_id (public_url),
          emcee_crews (emcee_id)
        `)
        .order("name", { ascending: true });

      if (!error && data) {
        setCrews(
          (data as any[]).map((c) => ({
            id: c.id,
            name: c.name,
            logo_url: c.logo_image?.public_url || null,
            founded_year: c.founded_year,
            status: c.status,
            is_active: c.is_active,
            member_count: c.emcee_crews?.length || 0,
          }))
        );
        return;
      }

      if (error) {
        console.error("Failed to load crews for emcee form", error.message);
        setCrews([]);
      }
    }

    loadCrews();
  }, []);

  // Debounced slug existence checker
  const checkSlugExists = useCallback(async (slug: string) => {
    if (!slug.trim()) {
      setSlugExists(false);
      return;
    }

    setSlugCheckLoading(true);
    
    const supabase = createClient();
    let query = supabase
      .from("emcees")
      .select("id")
      .eq("slug", slug.toLowerCase());

    // In edit mode, exclude the current emcee from the duplicate check
    if (mode === "edit" && initialValues.id) {
      query = query.neq("id", initialValues.id);
    }

    const { data, error } = await query;

    setSlugCheckLoading(false);
    
    if (!error) {
      setSlugExists((data && data.length > 0) ? true : false);
    }
  }, [mode, initialValues.id]);

  // Debounce the slug check
  useEffect(() => {
    // Clear previous timeout
    if (slugCheckTimeoutRef.current) {
      clearTimeout(slugCheckTimeoutRef.current);
    }

    // Only check if slug has changed from original (for edit mode) or in add mode
    const slugChanged = watchedSlug !== originalSlugRef.current;
    if (!slugChanged && mode === "edit") {
      setSlugExists(false);
      return;
    }

    // Set new timeout for debounced check
    slugCheckTimeoutRef.current = setTimeout(() => {
      checkSlugExists(watchedSlug);
    }, 500); // 500ms debounce

    return () => {
      if (slugCheckTimeoutRef.current) {
        clearTimeout(slugCheckTimeoutRef.current);
      }
    };
  }, [watchedSlug, checkSlugExists, mode]);

  const [avatarChanged, setAvatarChanged] = useState(false);
  const [avatarRemoved, setAvatarRemoved] = useState(false);

  const updatedAtLabel = initialValues.updated_at
    ? new Date(initialValues.updated_at).toLocaleString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

  function removeAvatar() {
    if (previewUrl && !initialValues.avatar?.public_url) {
      URL.revokeObjectURL(previewUrl);
    }
    hasAvatarRef.current = false;
    setPreviewUrl(null);
    if (initialValues.avatar?.public_url) {
      setAvatarRemoved(true);
      setAvatarChanged(false);
    } else {
      setAvatarRemoved(false);
      setAvatarChanged(false);
    }
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    // Clear metadata fields and re-validate (ref is already false so validation passes)
    setValue("avatar.alt_text", "");
    setValue("avatar.caption", "");
    setValue("avatar.credit", "");
    setValue("avatar.source_url", "");
    trigger(["avatar.alt_text", "avatar.caption", "avatar.credit", "avatar.source_url"]);
  }

  function updatePreview(file: File) {
    if (!file.type.startsWith("image/")) {
      return;
    }

    new Compressor(file, {
      quality: 0.8,
      width: 1080,
      height: 1080,
      resize: "cover",
      mimeType: "image/jpeg",
      success(result) {
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
        }
        const url = URL.createObjectURL(result);
        setPreviewUrl(url);
        hasAvatarRef.current = true;

        const dataTransfer = new DataTransfer();
        const compressedFile = new File([result], file.name.replace(/\.[^/.]+$/, ".jpg"), {
          type: "image/jpeg",
          lastModified: Date.now(),
        });

        dataTransfer.items.add(compressedFile);

        if (inputRef.current) {
          inputRef.current.files = dataTransfer.files;
          setAvatarChanged(true);
          clearErrors([
            "avatar.alt_text",
            "avatar.caption",
            "avatar.credit",
            "avatar.source_url",
          ]);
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

        formData.set("alt_text", data.avatar?.alt_text || "");
        formData.set("caption", data.avatar?.caption || "");
        formData.set("credit", data.avatar?.credit || "");
        formData.set("source_url", data.avatar?.source_url || "");
        if (avatarRemoved) {
          formData.set("remove_avatar", "true");
        }

        // Inject the strictly validated react-hook-form JSON structures
        formData.set("crews_json", JSON.stringify(data.crews || []));
        formData.set("socials_json", JSON.stringify(data.socials || []));

          const result = await action(formData);

          if (result && typeof result === "object" && "ok" in result && result.ok) {
            reset(data);
            setAvatarChanged(false);
            setAvatarRemoved(false);
          }
      })}
      className="flex flex-col h-full w-full overflow-hidden"
      noValidate
    >
      <div className="flex-1 overflow-y-auto space-y-10 px-6 py-5">
        {/* Profile Section */}
        <section id="emcee-form-details-section" className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Profile</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Main identity fields */}
            <div className="space-y-1.5">
              <Label htmlFor="stage_name">
                Stage Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="stage_name"
                placeholder="e.g. Loonie"
                aria-invalid={!!errors.stage_name}
                {...register("stage_name", {
                  required: "Stage name is required",
                })}
              />
              {errors.stage_name && (
                <p className="text-xs text-red-500">
                  {errors.stage_name.message as string}
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Primary display name used in rosters and battle cards.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="full_name">Full Name</Label>
              <Input
                id="full_name"
                placeholder="Full Name"
                aria-invalid={!!errors.full_name}
                {...register("full_name")}
              />
              {errors.full_name && (
                <p className="text-xs text-red-500">
                  {errors.full_name.message as string}
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Legal or real name (optional).
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="aliases">Aliases</Label>
              <Input
                id="aliases"
                placeholder="e.g. King Loon, L"
                className="h-11 border-zinc-800 bg-zinc-900 text-white"
                aria-invalid={!!errors.aliases}
                {...register("aliases")}
              />
              {errors.aliases && (
                <p className="text-xs text-red-500">
                  {errors.aliases.message as string}
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Alternate names or nicknames, comma-separated.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hometown">Hometown</Label>
              <Input
                id="hometown"
                placeholder="Hometown"
                className="h-11 border-zinc-800 bg-zinc-900 text-white"
                aria-invalid={!!errors.hometown}
                {...register("hometown")}
              />
              {errors.hometown && (
                <p className="text-xs text-red-500">
                  {errors.hometown.message as string}
                </p>
              )}
              <p className="text-xs text-zinc-500">
                City or location associated with the emcee.
              </p>
            </div>
            {/* Demographic and status fields */}
            <Field className="space-y-1.5 gap-0">
              <FieldLabel htmlFor="birthdate">Birthdate</FieldLabel>
              <input
                type="hidden"
                {...register("birthdate")}
              />
              <InputGroup className="h-11 border-zinc-800 bg-zinc-900 text-zinc-100">
                <InputGroupInput
                  id="birthdate"
                  value={
                    birthdateValue ||
                    (initialValues.birthdate
                      ? formatDateInput(new Date(initialValues.birthdate))
                      : "")
                  }
                  placeholder="March 17, 2026"
                  className="text-white"
                  onChange={(e) => {
                    const nextValue = e.target.value;
                    const nextDate = new Date(nextValue);
                    setBirthdateValue(nextValue);
                    if (isValidDate(nextDate)) {
                      setBirthdate(nextDate);
                      setBirthMonth(nextDate);
                      setValue("birthdate", format(nextDate, "yyyy-MM-dd"), { shouldDirty: true, shouldValidate: true });
                    } else if (!nextValue) {
                      setBirthdate(undefined);
                      setValue("birthdate", "", { shouldDirty: true, shouldValidate: true });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setBirthdateOpen(true);
                    }
                  }}
                />
                <InputGroupAddon align="inline-end">
                  <Popover open={birthdateOpen} onOpenChange={setBirthdateOpen}>
                    <PopoverTrigger asChild>
                      <InputGroupButton
                        id="birthdate-picker"
                        variant="ghost"
                        size="icon-xs"
                        aria-label="Select birthdate"
                        className="text-zinc-300 hover:text-zinc-100"
                      >
                        <CalendarIcon />
                        <span className="sr-only">Select birthdate</span>
                      </InputGroupButton>
                    </PopoverTrigger>
                    <PopoverContent
                      className="z-[130] w-[var(--radix-popover-trigger-width)] min-w-[340px] overflow-hidden p-0"
                      align="end"
                      alignOffset={-8}
                      sideOffset={10}
                    >
                      <DatepickerCalendar
                        selected={birthdate}
                        month={birthMonth}
                        onMonthChange={setBirthMonth}
                        className="w-full"
                        onSelect={(date: Date | undefined) => {
                          setBirthdate(date);
                          setBirthMonth(date);
                          setBirthdateValue(formatDateInput(date));
                          setValue("birthdate", date ? format(date, "yyyy-MM-dd") : "", { shouldDirty: true, shouldValidate: true });
                          setBirthdateOpen(false);
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                </InputGroupAddon>
              </InputGroup>
              <p className="text-xs text-zinc-500">Date of birth (optional).</p>
            </Field>
            <Field className="space-y-1.5 gap-0">
              <FieldLabel htmlFor="death_date">Death Date</FieldLabel>
              <input
                type="hidden"
                {...register("death_date")}
              />
              <InputGroup className="h-11 border-zinc-800 bg-zinc-900 text-zinc-100">
                <InputGroupInput
                  id="death_date"
                  value={
                    deathDateValue ||
                    (initialValues.death_date
                      ? formatDateInput(new Date(initialValues.death_date))
                      : "")
                  }
                  placeholder="March 17, 2026"
                  className="text-white"
                  onChange={(e) => {
                    const nextValue = e.target.value;
                    const nextDate = new Date(nextValue);
                    setDeathDateValue(nextValue);
                    if (isValidDate(nextDate)) {
                      setDeathDate(nextDate);
                      setDeathMonth(nextDate);
                      setValue("death_date", format(nextDate, "yyyy-MM-dd"), { shouldDirty: true, shouldValidate: true });
                    } else if (!nextValue) {
                      setDeathDate(undefined);
                      setValue("death_date", "", { shouldDirty: true, shouldValidate: true });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setDeathDateOpen(true);
                    }
                  }}
                />
                <InputGroupAddon align="inline-end">
                  <Popover open={deathDateOpen} onOpenChange={setDeathDateOpen}>
                    <PopoverTrigger asChild>
                      <InputGroupButton
                        id="death-date-picker"
                        variant="ghost"
                        size="icon-xs"
                        aria-label="Select death date"
                        className="text-zinc-300 hover:text-zinc-100"
                      >
                        <CalendarIcon />
                        <span className="sr-only">Select death date</span>
                      </InputGroupButton>
                    </PopoverTrigger>
                    <PopoverContent
                      className="z-[130] w-[var(--radix-popover-trigger-width)] min-w-[340px] overflow-hidden p-0"
                      align="end"
                      alignOffset={-8}
                      sideOffset={10}
                    >
                      <DatepickerCalendar
                        selected={deathDate}
                        month={deathMonth}
                        onMonthChange={setDeathMonth}
                        className="w-full"
                        onSelect={(date: Date | undefined) => {
                          setDeathDate(date);
                          setDeathMonth(date);
                          setDeathDateValue(formatDateInput(date));
                          setValue("death_date", date ? format(date, "yyyy-MM-dd") : "", { shouldDirty: true, shouldValidate: true });
                          setDeathDateOpen(false);
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                </InputGroupAddon>
              </InputGroup>
              <p className="text-xs text-zinc-500">
                Date of death (if applicable).
              </p>
            </Field>
            <div className="space-y-1.5">
              <Label>Sex</Label>
              <Select
                value={watch("sex")}
                onValueChange={(value) =>
                  setValue("sex", value, { shouldValidate: true, shouldDirty: true })
                }
              >
                <SelectTrigger className="h-11 w-full border-zinc-800 bg-zinc-900 text-white">
                  <SelectValue placeholder="Select sex" />
                </SelectTrigger>
                <SelectContent className="z-[130]">
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="non-binary">Non-binary</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                  <SelectItem value="prefer_not_to_say">
                    Prefer not to say
                  </SelectItem>
                </SelectContent>
              </Select>
              <input
                type="hidden"
                {...register("sex", { required: "Sex is required" })}
              />
              {errors.sex && (
                <p className="text-xs text-red-500">
                  {errors.sex.message as string}
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Demographic field for archive metadata.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="debut_year">Debut Year</Label>
              <Input
                id="debut_year"
                type="number"
                inputMode="numeric"
                min={1900}
                max={2100}
                placeholder="e.g. 2012"
                className="h-11 border-zinc-800 bg-zinc-900 text-white"
                aria-invalid={!!errors.debut_year}
                {...register("debut_year")}
              />
              {errors.debut_year && (
                <p className="text-xs text-red-500">
                  {errors.debut_year.message as string}
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Year they first appeared in notable battles.
              </p>
            </div>
          </div>
        </section>

        {/* Avatar Section */}
        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2 flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-100">Avatar</h2>
            {previewUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={removeAvatar}
                className="border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-300 text-xs"
              >
                Remove Avatar
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                className={`relative w-full aspect-square border border-dashed rounded-md cursor-pointer transition-colors overflow-hidden ${isDragging
                  ? "border-red-500 bg-zinc-800"
                  : "border-zinc-700 bg-zinc-900 hover:border-zinc-500"
                  }`}
              >
                {previewUrl ? (
                  <>
                    <Image
                      src={previewUrl}
                      alt="Avatar preview"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-black/80 opacity-0 hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                      <p className="text-sm text-white font-medium">
                        Drag and drop avatar here, or click to browse.
                      </p>
                    </div>
                  </>

                ) : (
                  <div className="h-full w-full p-4 flex flex-col items-center justify-center text-center gap-3">
                    <p className="text-sm text-zinc-400">
                      Drag and drop avatar here, or click to browse.
                    </p>
                  </div>
                )}
              </div>
              <p className="text-xs text-zinc-500">
                Square image works best for consistent roster thumbnails.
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
                    setAvatarRemoved(false);
                    updatePreview(file);
                  }
                }}
              />
              <input type="hidden" name="remove_avatar" value={avatarRemoved ? "true" : "false"} />
            </div>
            <div className="space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="alt_text" className={!previewUrl ? "text-zinc-600" : ""}>Alt Text {previewUrl && <span className="text-red-500">*</span>}</Label>
                <Input
                  id="alt_text"
                  placeholder="Description of the image"
                  disabled={!previewUrl}
                  aria-required={!!previewUrl}
                  aria-invalid={!!errors.avatar?.alt_text}
                  {...register("avatar.alt_text", {
                    validate: (value) => {
                      if (hasAvatarRef.current && !value?.trim()) return "Alt text is required when avatar is set";
                      return true;
                    },
                  })}
                />
                <p className="text-xs text-zinc-500">
                  Descriptive text for accessibility.
                </p>
                {errors.avatar?.alt_text && (
                  <p className="text-xs text-red-500">{errors.avatar.alt_text.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="caption" className={!previewUrl ? "text-zinc-600" : ""}>Caption {previewUrl && <span className="text-red-500">*</span>}</Label>
                <Input
                  id="caption"
                  placeholder="e.g. Loonie at the 2020 Championship"
                  disabled={!previewUrl}
                  aria-required={!!previewUrl}
                  aria-invalid={!!errors.avatar?.caption}
                  {...register("avatar.caption", {
                    validate: (value) => {
                      if (hasAvatarRef.current && !value?.trim()) return "Caption is required when avatar is set";
                      return true;
                    },
                  })}
                />
                <p className="text-xs text-zinc-500">
                  Caption to display with the image.
                </p>
                {errors.avatar?.caption && (
                  <p className="text-xs text-red-500">{errors.avatar.caption.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="credit" className={!previewUrl ? "text-zinc-600" : ""}>Credit {previewUrl && <span className="text-red-500">*</span>}</Label>
                <Input
                  id="credit"
                  placeholder="Photographer or source credit"
                  disabled={!previewUrl}
                  aria-required={!!previewUrl}
                  aria-invalid={!!errors.avatar?.credit}
                  {...register("avatar.credit", {
                    validate: (value) => {
                      if (hasAvatarRef.current && !value?.trim()) return "Credit is required when avatar is set";
                      return true;
                    },
                  })}
                />
                <p className="text-xs text-zinc-500">
                  Photo credit or photographer name.
                </p>
                {errors.avatar?.credit && (
                  <p className="text-xs text-red-500">{errors.avatar.credit.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="source_url" className={!previewUrl ? "text-zinc-600" : ""}>Source URL {previewUrl && <span className="text-red-500">*</span>}</Label>
                <Input
                  id="source_url"
                  type="url"
                  placeholder="https://..."
                  disabled={!previewUrl}
                  aria-required={!!previewUrl}
                  aria-invalid={!!errors.avatar?.source_url}
                  {...register("avatar.source_url", {
                    validate: (value) => {
                      if (hasAvatarRef.current && !value?.trim()) return "Source URL is required when avatar is set";
                      return true;
                    },
                  })}
                />
                <p className="text-xs text-zinc-500">
                  Original source link to the image.
                </p>
                {errors.avatar?.source_url && (
                  <p className="text-xs text-red-500">{errors.avatar.source_url.message}</p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Bio Section */}
        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Bio</h2>
          </div>
          <div className="space-y-3">
            <Textarea
              placeholder="# Early Years\n\n- Battle rap origins\n- Major milestones\n\n**Notable style:** ..."
              rows={12}
              className="w-full min-h-[300px] border-zinc-800 bg-zinc-900 font-mono text-sm leading-6 text-zinc-100"
              {...register("bio")}
            />
            <p className="text-sm text-zinc-400">
              Write the profile in Markdown. You can use headings, lists, links,
              emphasis, and line breaks.
            </p>
          </div>
        </section>
        {/* Crew Section */}
        <section id="emcee-form-crews-section" className="space-y-4">
          <div className="border-b border-zinc-800 pb-2 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-zinc-100">Crews</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                appendCrew({ crew_id: "", is_active_member: false });
                setCrewDropdownState((prev) => [...prev, false]);
                setCrewFilterState((prev) => [...prev, ""]);
              }}
              className="h-8 border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
            >
              Add Crew
            </Button>
          </div>
          <p className="text-sm text-zinc-400">
            Add one or more crews this emcee is or was a member of.
          </p>
          {crews.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No crews found. Create crews first.
            </p>
          ) : (
            <div className="space-y-2">
              {crewFields.map((field, index) => (
                <div key={field.id} className="space-y-1.5">
                  <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/50 px-3 py-2.5 transition-colors hover:border-zinc-700">
                  <input
                    type="hidden"
                    {...register(`crews.${index}.crew_id`, {
                      required: "Select crew is required",
                    })}
                  />
                  {/* Crew selector */}
                  <div className="relative crew-dropdown flex-1 min-w-0 max-w-[340px]">
                    <button
                      type="button"
                      className={`h-9 px-3 bg-zinc-800 border rounded-md text-white text-sm w-full flex items-center justify-between gap-2 transition-colors ${
                        errors.crews?.[index]?.crew_id
                          ? "border-red-500/60"
                          : "border-zinc-700 hover:border-zinc-600"
                      }`}
                      onClick={() => {
                        setCrewDropdownState(prev => {
                          const newState = [...prev];
                          newState[index] = !newState[index];
                          return newState;
                        });
                      }}
                    >
                      <span className="flex items-center gap-2 truncate">
                        {(() => {
                          const selected = field.crew_id
                            ? crews.find((c) => c.id === field.crew_id)
                            : null;
                          if (!selected) return <span className="text-zinc-500">Select crew</span>;
                          return (
                            <>
                              {selected.logo_url ? (
                                <Image
                                  src={selected.logo_url}
                                  alt={selected.name}
                                  width={20}
                                  height={20}
                                  className="rounded-full object-cover"
                                  unoptimized
                                />
                              ) : (
                                <span className="w-5 h-5 rounded-full bg-zinc-700 flex items-center justify-center text-[10px] text-zinc-400">
                                  {selected.name.charAt(0).toUpperCase()}
                                </span>
                              )}
                              <span className="truncate">{selected.name}</span>
                            </>
                          );
                        })()}
                      </span>
                      <ChevronDown size={14} className="text-zinc-500 flex-shrink-0" />
                    </button>
                    {crewDropdownState[index] && (
                      <div
                        className="absolute left-0 mt-1 w-full bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl z-50 overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Input
                          type="text"
                          className="h-9 rounded-none border-x-0 border-t-0 border-b border-zinc-700 bg-zinc-800 text-zinc-100 text-sm"
                          placeholder="Search crews..."
                          value={crewFilterState[index] || ""}
                          onChange={(e) => {
                            const value = e.target.value;
                            setCrewFilterState(prev => {
                              const next = [...prev];
                              next[index] = value;
                              return next;
                            });
                          }}
                          autoFocus
                        />
                        <div className="max-h-[240px] overflow-y-auto">
                          {crews
                            .filter((c) => {
                              const isSelectedElsewhere = watchedCrews?.some(
                                (wc, i) => i !== index && wc.crew_id === c.id
                              );
                              if (isSelectedElsewhere) return false;

                              return crewFilterState[index]
                                ? c.name.toLowerCase().includes(crewFilterState[index].toLowerCase())
                                : true;
                            })
                            .slice(0, 5)
                            .map((crew) => {
                              const years = crew.founded_year
                                ? new Date().getFullYear() - crew.founded_year
                                : null;
                              return (
                                <button
                                  key={crew.id}
                                  type="button"
                                  className={`w-full text-left px-3 py-2.5 text-sm hover:bg-zinc-800 flex items-center gap-3 transition-colors ${field.crew_id === crew.id ? "bg-zinc-800" : ""}`}
                                  onClick={() => {
                                    updateCrew(index, { ...field, crew_id: crew.id });
                                    clearErrors(`crews.${index}.crew_id`);
                                    setCrewDropdownState(prev => {
                                      const newState = [...prev];
                                      newState[index] = false;
                                      return newState;
                                    });
                                    setCrewFilterState(prev => {
                                      const next = [...prev];
                                      next[index] = "";
                                      return next;
                                    });
                                  }}
                                >
                                  {crew.logo_url ? (
                                    <Image
                                      src={crew.logo_url}
                                      alt={crew.name}
                                      width={28}
                                      height={28}
                                      className="rounded-full object-cover flex-shrink-0"
                                      unoptimized
                                    />
                                  ) : (
                                    <span className="w-7 h-7 rounded-full bg-zinc-700 flex items-center justify-center text-xs text-zinc-400 flex-shrink-0">
                                      {crew.name.charAt(0).toUpperCase()}
                                    </span>
                                  )}
                                  <div className="flex-1 min-w-0">
                                    <div className={`font-medium truncate ${field.crew_id === crew.id ? "text-red-500" : "text-zinc-100"}`}>
                                      {crew.name}
                                      {field.crew_id === crew.id && (
                                        <Check size={14} className="inline ml-1" />
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                                      {years !== null && (
                                        <span>{years}yr{years !== 1 ? "s" : ""}</span>
                                      )}
                                      <span className={crew.is_active ? "text-green-500" : "text-zinc-500"}>
                                        {crew.is_active ? "Active" : "Inactive"}
                                      </span>
                                      <span>{crew.member_count} member{crew.member_count !== 1 ? "s" : ""}</span>
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                  {/* Active member toggle */}
                  <label className="flex items-center gap-2 text-sm text-zinc-300 select-none whitespace-nowrap cursor-pointer">
                    <span className="relative inline-flex items-center">
                      <input
                        type="checkbox"
                        {...register(`crews.${index}.is_active_member`)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-zinc-700 rounded-full peer peer-checked:bg-green-500 transition-colors"></div>
                      <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow-md transition-transform peer-checked:translate-x-4"></div>
                    </span>
                    <span className="text-xs">Active</span>
                  </label>
                  {/* Remove button */}
                  <button
                    type="button"
                    onClick={() => {
                      removeCrew(index);
                      setCrewDropdownState(prev => [...prev.slice(0, index), ...prev.slice(index + 1)]);
                      setCrewFilterState(prev => [...prev.slice(0, index), ...prev.slice(index + 1)]);
                    }}
                    className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-md text-zinc-500 hover:text-red-400 hover:bg-zinc-800 transition-colors ml-auto"
                    aria-label="Remove crew"
                    title="Remove"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /><line x1="10" x2="10" y1="11" y2="17" /><line x1="14" x2="14" y1="11" y2="17" /></svg>
                  </button>
                </div>
                {errors.crews?.[index]?.crew_id && (
                  <p className="text-xs text-red-500">
                    {errors.crews[index]?.crew_id?.message as string}
                  </p>
                )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div className="border-b border-zinc-800 pb-2 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-zinc-100">Socials</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => appendSocial({ platform_name: "", url: "" })}
              className="h-8 border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
            >
              Add Social
            </Button>
          </div>

          <p className="text-sm text-zinc-400">
            Add one or more social profile links for this emcee.
          </p>

          <div className="space-y-3">
            {socialFields.map((field, index) => (
              <div
                key={field.id}
                className="grid grid-cols-1 md:grid-cols-[160px_minmax(0,1fr)_90px] gap-2 items-start"
              >
                <div className="space-y-1">
                  <Input
                    {...register(`socials.${index}.platform_name`, { required: "Platform required" })}
                    placeholder="Platform"
                    className="h-11 border-zinc-800 bg-zinc-900 text-white"
                  />
                  {errors.socials?.[index]?.platform_name && (
                    <p className="text-xs text-red-500">
                      {errors.socials[index]?.platform_name?.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Input
                    {...register(`socials.${index}.url`, { required: "URL required" })}
                    type="url"
                    placeholder="https://..."
                    className="h-11 border-zinc-800 bg-zinc-900 text-white"
                  />
                  {errors.socials?.[index]?.url && (
                    <p className="text-xs text-red-500">
                      {errors.socials[index]?.url?.message}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => removeSocial(index)}
                  className="h-10 border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">
              Publishing Details
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="slug">
                Slug <span className="text-red-500">*</span>
              </Label>
              <div className="relative">
                <Input
                  id="slug"
                  placeholder="e.g. loonie"
                  className="h-11 border-zinc-800 bg-zinc-900 text-white pr-10"
                  aria-invalid={errors.slug || (watchedSlug && slugExists) ? true : undefined}
                  {...register("slug", {
                    required: "Slug is required",
                    pattern: {
                      value: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                      message: "Slug must contain only lowercase letters, numbers, and hyphens (no hyphens at start or end)"
                    }
                  })}
                />
                {watchedSlug && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {slugCheckLoading ? (
                      <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
                    ) : slugExists ? (
                      <X className="w-4 h-4 text-red-500" />
                    ) : (
                      <Check className="w-4 h-4 text-green-500" />
                    )}
                  </div>
                )}
              </div>
              {errors.slug && (
                <p className="text-xs text-red-500">
                  {errors.slug.message as string}
                </p>
              )}
              {watchedSlug && !errors.slug && slugExists && (
                <p className="text-xs text-red-500">
                  This slug already exists. Please choose a different one.
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Unique URL slug for this emcee (e.g. loonie, any-alias, etc).
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>
                Publishing Status <span className="text-red-500">*</span>
              </Label>
              <PublishedStatusDropdown
                id="status"
                value={watch("status")}
                options={publishingStatusOptions}
                ariaInvalid={!!errors.status}
                onValueChange={(value) =>
                  setValue("status", value, { shouldValidate: true, shouldDirty: true })
                }
              />
              <input
                type="hidden"
                {...register("status", { required: "Status is required" })}
              />
              {errors.status && (
                <p className="text-xs text-red-500">
                  {errors.status.message as string}
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Controls content visibility: published, unlisted, or draft.
              </p>
            </div>
          </div>
        </section>

        {/* Removed duplicate Bio field. */}
      </div>

      <div className="flex-shrink-0 border-t border-zinc-800 bg-zinc-950 px-6 py-4 flex items-center justify-between gap-4">
        <div className="min-w-0 text-xs text-zinc-500">
          {mode === "edit" && updatedAtLabel ? (
            <span>
              Last updated at <span className="text-zinc-300">{updatedAtLabel}</span>
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              reset();
              if (onClose) onClose();
            }}
            className="h-10 border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
          >
            Cancel
          </Button>

          <Button
            type="submit"
            className="bg-red-600 text-white font-bold px-5 py-2 hover:bg-red-500"
            disabled={!isValid || (mode === "edit" && !isDirty && !avatarChanged && !avatarRemoved) || isSubmitting || slugCheckLoading || slugExists}
          >
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {mode === "edit" ? "Update Emcee" : "Create Emcee"}
          </Button>
        </div>
      </div>
    </form>
  );
}
