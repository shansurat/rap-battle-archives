"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { ChevronDown, CalendarIcon } from "lucide-react";
import { format } from "date-fns";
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
import { Switch } from "@/components/ui/switch";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  SelectInPopover,
  SelectTrigger as SelectInPopoverTrigger,
  SelectValue as SelectInPopoverValue,
  SelectContent as SelectInPopoverContent,
  SelectItem as SelectInPopoverItem,
} from "@/components/ui/select-in-popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type EmceeFormMode = "add" | "edit";

export interface EmceeFormInitialValues {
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
}

interface EmceeFormProps {
  action: (formData: FormData) => void | Promise<void>;
  mode?: EmceeFormMode;
  initialValues?: EmceeFormInitialValues;
  initialId?: string | null;
}

type CrewOption = {
  id: string;
  name: string;
};

type CrewRow = {
  id: number;
  crewId: string | null;
  isActive: boolean;
  open: boolean;
  filter: string;
};

type SocialRow = {
  id: number;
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
  initialId,
}: EmceeFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
    setValue,
    watch,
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
    // Add avatar fields if needed
  }>({
    mode: "onChange",
    defaultValues: {
      stage_name: initialValues.stage_name || "",
      full_name: initialValues.full_name || "",
      aliases: initialValues.aliases || "",
      hometown: initialValues.hometown || "",
      birthdate: initialValues.birthdate ? (typeof initialValues.birthdate === "string" ? initialValues.birthdate : initialValues.birthdate ? new Date(initialValues.birthdate).toISOString().slice(0, 10) : "") : "",
      death_date: initialValues.death_date ? (typeof initialValues.death_date === "string" ? initialValues.death_date : initialValues.death_date ? new Date(initialValues.death_date).toISOString().slice(0, 10) : "") : "",
      sex: initialValues.sex || "male",
      debut_year: initialValues.debut_year ? String(initialValues.debut_year) : "",
      bio: initialValues.bio || "",
      slug: initialValues.slug || "",
      status: initialValues.status || "draft",
      // Add avatar fields if needed
    },
  });
  // Avatar fallback logic
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarMeta, setAvatarMeta] = useState<{
    public_url?: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  }>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [displayId, setDisplayId] = useState(initialId || "");
  const [isDragging, setIsDragging] = useState(false);
  const [birthdate, setBirthdate] = useState<Date | undefined>(undefined);
  const [deathDate, setDeathDate] = useState<Date | undefined>(undefined);
  const [birthMonth, setBirthMonth] = useState<Date | undefined>(undefined);
  const [deathMonth, setDeathMonth] = useState<Date | undefined>(undefined);
  const [birthdateValue, setBirthdateValue] = useState("");
  const [deathDateValue, setDeathDateValue] = useState("");
  const [birthdateOpen, setBirthdateOpen] = useState(false);
  const [deathDateOpen, setDeathDateOpen] = useState(false);
  // (removed local sex state, now using react-hook-form for sex)
  const [status, setStatus] = useState("draft");
  const [crewRows, setCrewRows] = useState<CrewRow[]>([]);
  const [socialRows, setSocialRows] = useState<SocialRow[]>([]);
  const [slug, setSlug] = useState(initialValues.slug || "");
  // Close crew dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      // Only close if click is outside any open dropdown
      const dropdowns = document.querySelectorAll(".crew-dropdown");
      let inside = false;
      dropdowns.forEach((el) => {
        if (el.contains(e.target as Node)) inside = true;
      });
      if (!inside) {
        setCrewRows((prev) =>
          prev.map((row) => (row.open ? { ...row, open: false } : row)),
        );
      }
    }
    if (crewRows.some((row) => row.open)) {
      document.addEventListener("mousedown", handleClick);
      return () => document.removeEventListener("mousedown", handleClick);
    }
  }, [crewRows]);
  const [crews, setCrews] = useState<CrewOption[]>([]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // If no image but avatarId exists, fetch the image from Supabase
  useEffect(() => {
    async function fetchAvatarById(avatarId: string) {
      setAvatarLoading(true);
      setAvatarError(null);
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("images")
          .select("public_url, alt_text, caption, credit, source_url")
          .eq("id", avatarId)
          .single();
        if (error) {
          setAvatarError("Could not load avatar image.");
        } else if (data) {
          console.log({ data });
          if (data.public_url) setPreviewUrl(data.public_url);
          setAvatarMeta(data);
        }
      } catch (err) {
        setAvatarError("Could not load avatar image.");
      } finally {
        setAvatarLoading(false);
      }
    }

    if (initialValues.avatar) {
      fetchAvatarById(initialValues.avatar?.id);
    }

    // if (!initialValues.image && initialValues.avatarId) {
    //   fetchAvatarById(initialValues.avatarId);
    // } else if (initialValues.image) {
    //   setPreviewUrl(
    //     typeof initialValues.image === "string" ? initialValues.image : null,
    //   );
    //   setAvatarMeta({
    //     alt_text: initialValues.alt_text || "",
    //     caption: initialValues.caption || "",
    //     credit: initialValues.credit || "",
    //     source_url: initialValues.source_url || "",
    //   });
    // }
    // Only run on mount or when avatarId/image changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialValues.avatar]);

  useEffect(() => {
    const supabase = createClient();

    async function loadCrews() {
      const { data, error } = await supabase
        .from("crews")
        .select("id, name")
        .order("name", { ascending: true });

      if (!error && data) {
        setCrews(data);
      }
    }

    loadCrews();
  }, []);

  useEffect(() => {
    if (initialId) {
      setDisplayId(initialId);
      return;
    }

    const shortId = crypto.randomUUID().replace(/-/g, "").substring(0, 6);
    setDisplayId(`emc-${shortId}`);
  }, [initialId]);

  function updatePreview(file: File) {
    if (!file.type.startsWith("image/")) {
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);

    if (inputRef.current) {
      inputRef.current.files = dataTransfer.files;
    }
  }

  return (
    <form
      onSubmit={handleSubmit((data) => {
        const formData = new FormData();
        // Convert aliases to array for DB
        const aliasesArray = data.aliases
          ? data.aliases.split(',').map((a) => a.trim()).filter(Boolean)
          : [];
        // Convert to PostgreSQL array literal
        const aliasesPgArray = `{${aliasesArray.map(a => `"${a.replace(/"/g, '\"')}"`).join(",")}}`;
        Object.entries(data).forEach(([key, value]) => {
          if (key === "aliases") {
            formData.append("aliases", aliasesPgArray);
          } else {
            formData.append(key, value as string);
          }
        });
        action(formData);
      })}
      className="w-full max-w-4xl"
      noValidate
    >
      <div className="space-y-10">
        {/* Profile Section */}
        <section className="space-y-6">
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
                {...register("stage_name", { required: "Stage name is required" })}
              />
              {errors.stage_name && (
                <p className="text-xs text-red-500">{errors.stage_name.message as string}</p>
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
                <p className="text-xs text-red-500">{errors.full_name.message as string}</p>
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
                className="h-10 border-zinc-800 bg-zinc-900 text-white"
                aria-invalid={!!errors.aliases}
                {...register("aliases")}
              />
              {errors.aliases && (
                <p className="text-xs text-red-500">{errors.aliases.message as string}</p>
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
                className="h-10 border-zinc-800 bg-zinc-900 text-white"
                aria-invalid={!!errors.hometown}
                {...register("hometown")}
              />
              {errors.hometown && (
                <p className="text-xs text-red-500">{errors.hometown.message as string}</p>
              )}
              <p className="text-xs text-zinc-500">
                City or location associated with the emcee.
              </p>
            </div>
            {/* Demographic and status fields */}
            <Field className="space-y-1.5 gap-0">
              <FieldLabel htmlFor="birthdate">Birthdate</FieldLabel>
              <input
                name="birthdate"
                type="hidden"
                value={
                  birthdate
                    ? format(birthdate, "yyyy-MM-dd")
                    : initialValues.birthdate
                      ? format(new Date(initialValues.birthdate), "yyyy-MM-dd")
                      : ""
                }
              />
              <InputGroup className="h-10 border-zinc-800 bg-zinc-900 text-zinc-100">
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
                name="death_date"
                type="hidden"
                value={
                  deathDate
                    ? format(deathDate, "yyyy-MM-dd")
                    : initialValues.death_date
                      ? format(new Date(initialValues.death_date), "yyyy-MM-dd")
                      : ""
                }
              />
              <InputGroup className="h-10 border-zinc-800 bg-zinc-900 text-zinc-100">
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
                onValueChange={value => setValue("sex", value, { shouldValidate: true })}
              >
                <SelectTrigger className="h-10 w-full border-zinc-800 bg-zinc-900 text-white">
                  <SelectValue placeholder="Select sex" />
                </SelectTrigger>
                <SelectContent className="z-[130]">
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="non-binary">Non-binary</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                  <SelectItem value="prefer_not_to_say">Prefer not to say</SelectItem>
                </SelectContent>
              </Select>
              <input type="hidden" {...register("sex", { required: "Sex is required" })} />
              {errors.sex && (
                <p className="text-xs text-red-500">{errors.sex.message as string}</p>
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
                className="h-10 border-zinc-800 bg-zinc-900 text-white"
                aria-invalid={!!errors.debut_year}
                {...register("debut_year")}
              />
              {errors.debut_year && (
                <p className="text-xs text-red-500">{errors.debut_year.message as string}</p>
              )}
              <p className="text-xs text-zinc-500">
                Year they first appeared in notable battles.
              </p>
            </div>
          </div>
        </section>

        {/* Avatar Section */}
        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Avatar</h2>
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
                className={`w-full aspect-square border border-dashed rounded-md cursor-pointer transition-colors overflow-hidden ${
                  isDragging
                    ? "border-red-500 bg-zinc-800"
                    : "border-zinc-700 bg-zinc-900 hover:border-zinc-500"
                }`}
              >
                {avatarLoading ? (
                  <div className="h-full w-full flex items-center justify-center text-zinc-400 text-sm">
                    Loading avatar...
                  </div>
                ) : previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Avatar preview"
                    className="h-full w-full object-cover"
                  />
                ) : avatarError ? (
                  <div className="h-full w-full flex items-center justify-center text-red-400 text-sm">
                    {avatarError}
                  </div>
                ) : (
                  <div className="h-full w-full p-4 flex items-center justify-center text-center">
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
                ref={inputRef}
                name="image"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    updatePreview(file);
                  }
                }}
              />
            </div>
            <div className="space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="alt_text">Alt Text</Label>
                <Input
                  id="alt_text"
                  name="alt_text"
                  placeholder="Description of the image"
                  value={avatarMeta.alt_text || ""}
                  onChange={(e) =>
                    setAvatarMeta({ ...avatarMeta, alt_text: e.target.value })
                  }
                />
                <p className="text-xs text-zinc-500">
                  Descriptive text for accessibility (optional).
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="caption">Caption</Label>
                <Input
                  id="caption"
                  name="caption"
                  placeholder="e.g. Loonie at the 2020 Championship"
                  value={avatarMeta.caption || ""}
                  onChange={(e) =>
                    setAvatarMeta({ ...avatarMeta, caption: e.target.value })
                  }
                />
                <p className="text-xs text-zinc-500">
                  Caption to display with the image (optional).
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="credit">Credit</Label>
                <Input
                  id="credit"
                  name="credit"
                  placeholder="Photographer or source credit"
                  value={avatarMeta.credit || ""}
                  onChange={(e) =>
                    setAvatarMeta({ ...avatarMeta, credit: e.target.value })
                  }
                />
                <p className="text-xs text-zinc-500">
                  Photo credit or photographer name (optional).
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="source_url">Source URL</Label>
                <Input
                  id="source_url"
                  name="source_url"
                  type="url"
                  placeholder="https://..."
                  value={avatarMeta.source_url || ""}
                  onChange={(e) =>
                    setAvatarMeta({ ...avatarMeta, source_url: e.target.value })
                  }
                />
                <p className="text-xs text-zinc-500">
                  Original source link if applicable (optional).
                </p>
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
              name="bio"
              placeholder="# Early Years\n\n- Battle rap origins\n- Major milestones\n\n**Notable style:** ..."
              rows={12}
              className="w-full min-h-[300px] border-zinc-800 bg-zinc-900 font-mono text-sm leading-6 text-zinc-100"
              defaultValue={initialValues.bio || ""}
            />
            <p className="text-sm text-zinc-400">
              Write the profile in Markdown. You can use headings, lists, links,
              emphasis, and line breaks.
            </p>
          </div>
        </section>
        {/* Crew Section */}
        <section className="space-y-4">
          <div className="border-b border-zinc-800 pb-2 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-zinc-100">Crews</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setCrewRows((prev) => [
                  ...prev,
                  {
                    id: Date.now(),
                    crewId: null,
                    isActive: false,
                    open: false,
                    filter: "",
                  },
                ]);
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
            <div className="space-y-3">
              {crewRows.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_160px_90px] gap-2 items-center"
                >
                  <input
                    type="hidden"
                    name="crew_id"
                    value={row.crewId || ""}
                  />
                  <input
                    type="hidden"
                    name="crew_is_active_member"
                    value={row.isActive ? "true" : "false"}
                  />
                  {/* Custom Crew Dropdown with filter */}
                  <div className="relative crew-dropdown">
                    <button
                      type="button"
                      className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full flex items-center justify-between"
                      onClick={() =>
                        setCrewRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id ? { ...r, open: !r.open } : r,
                          ),
                        )
                      }
                    >
                      <span>
                        {row.crewId
                          ? crews.find((c) => c.id === row.crewId)?.name ||
                            "Select crew"
                          : "Select crew"}
                      </span>
                      <ChevronDown size={16} />
                    </button>
                    {row.open && (
                      <div
                        className="absolute left-0 mt-1 w-full bg-zinc-900 border border-zinc-700 rounded shadow-lg z-50"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Input
                          type="text"
                          className="h-9 rounded-none border-x-0 border-t-0 border-b border-zinc-700 bg-zinc-800 text-zinc-100"
                          placeholder="Search crews..."
                          value={row.filter || ""}
                          onChange={(e) => {
                            const value = e.target.value;
                            setCrewRows((prev) =>
                              prev.map((r) =>
                                r.id === row.id ? { ...r, filter: value } : r,
                              ),
                            );
                          }}
                          autoFocus
                        />
                        <div className="max-h-48 overflow-y-auto">
                          {crews
                            .filter((c) =>
                              row.filter
                                ? c.name
                                    .toLowerCase()
                                    .includes(row.filter.toLowerCase())
                                : true,
                            )
                            .slice(0, 10)
                            .map((crew) => (
                              <button
                                key={crew.id}
                                type="button"
                                className={`w-full text-left px-3 py-2 text-sm hover:bg-zinc-800 ${row.crewId === crew.id ? "bg-zinc-800 text-red-500 font-semibold" : "text-zinc-100"}`}
                                onClick={() => {
                                  setCrewRows((prev) =>
                                    prev.map((r) =>
                                      r.id === row.id
                                        ? {
                                            ...r,
                                            crewId: crew.id,
                                            open: false,
                                            filter: "",
                                          }
                                        : r,
                                    ),
                                  );
                                }}
                              >
                                {crew.name}
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <label className="flex items-center gap-2 text-sm text-zinc-300 select-none">
                    <span className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        name="is_active_member"
                        checked={row.isActive}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setCrewRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, isActive: checked } : r,
                            ),
                          );
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-10 h-6 bg-zinc-700 rounded-full peer peer-checked:bg-green-500 transition-colors"></div>
                      <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full shadow-md transition-transform peer-checked:translate-x-4"></div>
                    </span>
                    <span>Active member</span>
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setCrewRows((prev) =>
                        prev.filter((r) => r.id !== row.id),
                      );
                    }}
                    className="h-10 border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                  >
                    Remove
                  </Button>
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
              onClick={() => {
                setSocialRows((prev) => [...prev, { id: Date.now() }]);
              }}
              className="h-8 border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
            >
              Add Social
            </Button>
          </div>

          <p className="text-sm text-zinc-400">
            Add one or more social profile links for this emcee.
          </p>

          <div className="space-y-3">
            {socialRows.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-1 md:grid-cols-[160px_minmax(0,1fr)_90px] gap-2 items-start"
              >
                <Input
                  name="social_platform"
                  placeholder="Platform"
                  className="h-10 border-zinc-800 bg-zinc-900 text-white"
                />
                <Input
                  name="social_url"
                  type="url"
                  placeholder="https://..."
                  className="h-10 border-zinc-800 bg-zinc-900 text-white"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSocialRows((prev) =>
                      prev.filter((item) => item.id !== row.id),
                    );
                  }}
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
              <Input
                id="slug"
                placeholder="e.g. loonie"
                className="h-10 border-zinc-800 bg-zinc-900 text-white"
                aria-invalid={!!errors.slug}
                {...register("slug", { required: "Slug is required" })}
              />
              {errors.slug && (
                <p className="text-xs text-red-500">{errors.slug.message as string}</p>
              )}
              <p className="text-xs text-zinc-500">
                Unique URL slug for this emcee (e.g. loonie, any-alias, etc).
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>
                Publishing Status <span className="text-red-500">*</span>
              </Label>
              <Select
                value={watch("status")}
                onValueChange={value => setValue('status', value, { shouldValidate: true })}
              >
                <SelectTrigger className="h-10 w-full border-zinc-800 bg-zinc-900 text-white">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent className="z-[130]">
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="unlisted">Unlisted</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                </SelectContent>
              </Select>
              <input type="hidden" {...register("status", { required: "Status is required" })} />
              {errors.status && (
                <p className="text-xs text-red-500">{errors.status.message as string}</p>
              )}
              <p className="text-xs text-zinc-500">
                Controls content visibility: published, unlisted, or draft.
              </p>
            </div>
          </div>
        </section>

        {/* Removed duplicate Bio field. */}
      </div>

      <div className="pt-5">
        <Button
          type="submit"
          className="bg-red-600 text-white font-bold px-5 py-2 hover:bg-red-500"
          disabled={!isValid}
        >
          {mode === "edit" ? "Update Emcee" : "Create Emcee"}
        </Button>
      </div>
    </form>
  );
}
