"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import Image from "next/image";
import Compressor from "compressorjs";
import { CalendarIcon, Check, ChevronsUpDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatepickerCalendar } from "@/components/ui/datepicker-calendar";

export type EventFormMode = "add" | "edit";

export interface EventFormInitialValues {
  id?: string;
  event_name?: string;
  slug?: string;
  league_id?: string;
  series_id?: string;
  division_id?: string;
  parent_event_id?: string;
  venue_name?: string;
  address?: string;
  google_maps_url?: string;
  city?: string;
  country?: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  edition_number?: number | string;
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

type Option = {
  id: string;
  label: string;
  logo_url?: string | null;
  league_id?: string | null;
  division_count?: number;
};

interface EventFormProps {
  action: (formData: FormData) => void | Promise<void>;
  mode?: EventFormMode;
  initialValues?: EventFormInitialValues;
  onNameChange?: (name: string) => void;
  onClose?: () => void;
}

export default function EventForm({
  action,
  mode = "add",
  initialValues = {},
  onNameChange,
  onClose,
}: EventFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isValid, isDirty, isSubmitting },
    watch,
    setValue,
    clearErrors,
  } = useForm<{
    event_name: string;
    slug: string;
    league_id: string;
    series_id: string;
    division_id: string;
    parent_event_id: string;
    venue_name: string;
    address: string;
    google_maps_url: string;
    city: string;
    country: string;
    description: string;
    start_date: string;
    end_date: string;
    edition_number: string;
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
      event_name: initialValues.event_name || "",
      slug: initialValues.slug || "",
      league_id: initialValues.league_id || "",
      series_id: initialValues.series_id || "",
      division_id: initialValues.division_id || "",
      parent_event_id: initialValues.parent_event_id || "",
      venue_name: initialValues.venue_name || "",
      address: initialValues.address || "",
      google_maps_url: initialValues.google_maps_url || "",
      city: initialValues.city || "",
      country: initialValues.country || "Philippines",
      description: initialValues.description || "",
      start_date: initialValues.start_date || "",
      end_date: initialValues.end_date || "",
      edition_number: initialValues.edition_number
        ? String(initialValues.edition_number)
        : "",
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

  const [leagueOptions, setLeagueOptions] = useState<Option[]>([]);
  const [leaguePopoverOpen, setLeaguePopoverOpen] = useState(false);
  const [startDatePopoverOpen, setStartDatePopoverOpen] = useState(false);
  const [endDatePopoverOpen, setEndDatePopoverOpen] = useState(false);
  const [seriesOptions, setSeriesOptions] = useState<Option[]>([]);
  const [divisionOptions, setDivisionOptions] = useState<Option[]>([]);
  const [parentEventOptions, setParentEventOptions] = useState<Option[]>([]);
  const selectedSeriesId = watch("series_id");
  const selectedLeagueId = watch("league_id");
  const selectedParentEventId = watch("parent_event_id");
  const selectedStartDate = watch("start_date");

  const watchedName = watch("event_name");

  useEffect(() => {
    if (onNameChange) {
      onNameChange(watchedName || "");
    }
  }, [watchedName, onNameChange]);

  useEffect(() => {
    const supabase = createClient();

    async function loadOptions() {
      const [leaguesRes, seriesRes, divisionsRes, parentEventsRes] =
        await Promise.all([
          supabase
            .from("leagues")
            .select("id, name, logo_image:logo_id(public_url)")
            .order("name", { ascending: true }),
          supabase
            .from("event_series")
            .select("id, name")
            .order("name", { ascending: true }),
          supabase
            .from("divisions")
            .select("id, name, league_id")
            .order("name", { ascending: true }),
          supabase
            .from("events")
            .select("id, event_name, league_id")
            .order("event_name", { ascending: true })
            .limit(500),
        ]);

      if (!leaguesRes.error && leaguesRes.data) {
        const divisionCounts = new Map<string, number>();

        if (!divisionsRes.error && divisionsRes.data) {
          for (const division of divisionsRes.data as Array<{ league_id?: string | null }>) {
            if (!division.league_id) {
              continue;
            }

            divisionCounts.set(
              division.league_id,
              (divisionCounts.get(division.league_id) || 0) + 1,
            );
          }
        }

        setLeagueOptions(
          leaguesRes.data.map((row: any) => ({
            id: row.id,
            label: row.name || row.id,
            logo_url: Array.isArray(row.logo_image)
              ? row.logo_image[0]?.public_url || null
              : row.logo_image?.public_url || null,
            division_count: divisionCounts.get(row.id) || 0,
          })),
        );
      }

      if (!seriesRes.error && seriesRes.data) {
        setSeriesOptions(
          seriesRes.data.map((row: any) => ({
            id: row.id,
            label: row.name || row.id,
          })),
        );
      }

      if (!divisionsRes.error && divisionsRes.data) {
        setDivisionOptions(
          divisionsRes.data.map((row: any) => ({
            id: row.id,
            label: row.name || row.id,
          })),
        );
      }

      if (!parentEventsRes.error && parentEventsRes.data) {
        setParentEventOptions(
          parentEventsRes.data
            .filter((row: any) => row.id !== initialValues.id)
            .map((row: any) => ({
              id: row.id,
              label: row.event_name || row.id,
              league_id: row.league_id || null,
            })),
        );
      }
    }

    loadOptions();
  }, [initialValues.id]);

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
    if (!selectedSeriesId) {
      setValue("edition_number", "");
      clearErrors("edition_number");
    }
  }, [selectedSeriesId, setValue, clearErrors]);

  const filteredParentEventOptions = parentEventOptions.filter(
    (opt) => !!selectedLeagueId && opt.league_id === selectedLeagueId,
  );

  useEffect(() => {
    if (!selectedLeagueId && selectedParentEventId) {
      setValue("parent_event_id", "", {
        shouldDirty: true,
        shouldValidate: true,
      });
      return;
    }

    if (
      selectedLeagueId &&
      selectedParentEventId &&
      !filteredParentEventOptions.some(
        (opt) => opt.id === selectedParentEventId,
      )
    ) {
      setValue("parent_event_id", "", {
        shouldDirty: true,
        shouldValidate: true,
      });
    }
  }, [
    selectedLeagueId,
    selectedParentEventId,
    filteredParentEventOptions,
    setValue,
  ]);

  const selectedLeague =
    leagueOptions.find((opt) => opt.id === selectedLeagueId) || null;

  const formatDivisionCount = (count: number) =>
    `${count} division${count === 1 ? "" : "s"}`;

  const toInputDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const fromInputDate = (value: string) => {
    if (!value) return undefined;
    const [year, month, day] = value.split("-").map(Number);
    if (!year || !month || !day) return undefined;
    return new Date(year, month - 1, day);
  };

  const formatDisplayDate = (value: string) => {
    const date = fromInputDate(value);
    if (!date) return "Pick a date";
    return date.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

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
      onSubmit={handleSubmit(async (_data, event) => {
        const formElement = event?.target as HTMLFormElement;
        const formData = new FormData(formElement);

        formData.set("alt_text", watch("logo.alt_text") || "");
        formData.set("caption", watch("logo.caption") || "");
        formData.set("credit", watch("logo.credit") || "");
        formData.set("source_url", watch("logo.source_url") || "");

        formData.set("poster_alt_text", watch("poster.alt_text") || "");
        formData.set("poster_caption", watch("poster.caption") || "");
        formData.set("poster_credit", watch("poster.credit") || "");
        formData.set("poster_source_url", watch("poster.source_url") || "");

        if (logoRemoved) {
          formData.set("remove_logo", "true");
        }

        if (posterRemoved) {
          formData.set("remove_poster", "true");
        }

        if (!watch("series_id")) {
          formData.set("edition_number", "");
        }

        await action(formData);
      })}
      className="flex flex-col h-full w-full overflow-hidden"
      noValidate
    >
      <div className="flex-1 overflow-y-auto space-y-10 px-6 py-5">
        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">
              Event Details
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="event_name">
                Event Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="event_name"
                placeholder="e.g. Isabuhay 2025 Finals"
                aria-invalid={!!errors.event_name}
                {...register("event_name", {
                  required: "Event name is required",
                })}
              />
              {errors.event_name && (
                <p className="text-xs text-red-500">
                  {errors.event_name.message as string}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="league_id">
                League <span className="text-red-500">*</span>
              </Label>
              <input
                type="hidden"
                {...register("league_id", { required: "League is required" })}
              />
              <Popover
                open={leaguePopoverOpen}
                onOpenChange={setLeaguePopoverOpen}
              >
                <PopoverTrigger asChild>
                  <Button
                    id="league_id"
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={leaguePopoverOpen}
                    aria-invalid={!!errors.league_id}
                    className="h-10 w-full justify-between border-zinc-800 bg-zinc-900 text-white hover:bg-zinc-900"
                  >
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      {selectedLeague?.logo_url ? (
                        <Image
                          src={selectedLeague.logo_url}
                          alt={selectedLeague.label}
                          width={18}
                          height={18}
                          className="rounded-full object-cover"
                          unoptimized
                        />
                      ) : null}
                      <span
                        className={
                          selectedLeague ? "truncate" : "truncate text-zinc-500"
                        }
                      >
                        {selectedLeague
                          ? `${selectedLeague.label} (${formatDivisionCount(selectedLeague.division_count || 0)})`
                          : "Select league"}
                      </span>
                    </span>
                    <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="z-[130] w-[var(--radix-popover-trigger-width)] p-0"
                  align="start"
                >
                  <Command>
                    <CommandInput
                      placeholder="Search leagues..."
                      className="focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
                    />
                    <CommandList>
                      <CommandEmpty>No league found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="none"
                          onSelect={() => {
                            setValue("league_id", "", {
                              shouldDirty: true,
                              shouldValidate: true,
                            });
                            setLeaguePopoverOpen(false);
                          }}
                        >
                          <span className="text-zinc-300">None</span>
                          <Check
                            className={`ml-auto size-4 ${!selectedLeagueId ? "opacity-100" : "opacity-0"}`}
                          />
                        </CommandItem>
                        {leagueOptions.map((opt) => (
                          <CommandItem
                            key={opt.id}
                            value={`${opt.label} ${formatDivisionCount(opt.division_count || 0)} ${opt.id}`}
                            onSelect={() => {
                              setValue("league_id", opt.id, {
                                shouldDirty: true,
                                shouldValidate: true,
                              });
                              setLeaguePopoverOpen(false);
                            }}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              {opt.logo_url ? (
                                <Image
                                  src={opt.logo_url}
                                  alt={opt.label}
                                  width={18}
                                  height={18}
                                  className="rounded-full object-cover"
                                  unoptimized
                                />
                              ) : (
                                <span className="flex size-[18px] items-center justify-center rounded-full bg-zinc-700 text-[10px] text-zinc-300">
                                  {opt.label.charAt(0).toUpperCase()}
                                </span>
                              )}
                              <span className="min-w-0 truncate">{opt.label}</span>
                            </span>
                            <span className="ml-3 shrink-0 text-xs text-zinc-500">
                              {formatDivisionCount(opt.division_count || 0)}
                            </span>
                            <Check
                              className={`ml-auto size-4 ${selectedLeagueId === opt.id ? "opacity-100" : "opacity-0"}`}
                            />
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              {errors.league_id && (
                <p className="text-xs text-red-500">
                  {errors.league_id.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="start_date">
                    Start Date <span className="text-red-500">*</span>
                  </Label>
                  <input
                    type="hidden"
                    {...register("start_date", {
                      required: "Start date is required",
                    })}
                  />
                  <Popover
                    open={startDatePopoverOpen}
                    onOpenChange={setStartDatePopoverOpen}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        id="start_date"
                        type="button"
                        variant="outline"
                        aria-invalid={!!errors.start_date}
                        className="h-10 w-full justify-between border-zinc-800 bg-zinc-900 text-white hover:bg-zinc-900"
                      >
                        <span
                          className={watch("start_date") ? "" : "text-zinc-500"}
                        >
                          {formatDisplayDate(watch("start_date"))}
                        </span>
                        <CalendarIcon className="size-4 opacity-60" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent
                      className="z-[130] w-auto p-0"
                      align="start"
                    >
                      <DatepickerCalendar
                        selected={fromInputDate(watch("start_date"))}
                        onSelect={(date) => {
                          setValue(
                            "start_date",
                            date ? toInputDate(date) : "",
                            {
                              shouldDirty: true,
                              shouldValidate: true,
                            },
                          );
                          setStartDatePopoverOpen(false);
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                  {errors.start_date && (
                    <p className="text-xs text-red-500">
                      {errors.start_date.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="end_date"
                    className={!selectedStartDate ? "text-zinc-600" : ""}
                  >
                    End Date
                  </Label>
                  <input type="hidden" {...register("end_date")} />
                  <Popover
                    open={endDatePopoverOpen}
                    onOpenChange={setEndDatePopoverOpen}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        id="end_date"
                        type="button"
                        variant="outline"
                        disabled={!selectedStartDate}
                        className="h-10 w-full justify-between border-zinc-800 bg-zinc-900 text-white hover:bg-zinc-900 disabled:opacity-60"
                      >
                        <span
                          className={watch("end_date") ? "" : "text-zinc-500"}
                        >
                          {formatDisplayDate(watch("end_date"))}
                        </span>
                        <CalendarIcon className="size-4 opacity-60" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent
                      className="z-[130] w-auto p-0"
                      align="start"
                    >
                      <DatepickerCalendar
                        selected={fromInputDate(watch("end_date"))}
                        onSelect={(date) => {
                          setValue("end_date", date ? toInputDate(date) : "", {
                            shouldDirty: true,
                            shouldValidate: true,
                          });
                          setEndDatePopoverOpen(false);
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="parent_event_id"
                className={!selectedLeagueId ? "text-zinc-600" : ""}
              >
                Parent Event
              </Label>
              <input type="hidden" {...register("parent_event_id")} />
              <Select
                value={watch("parent_event_id") || "__none__"}
                onValueChange={(value) => {
                  setValue(
                    "parent_event_id",
                    value === "__none__" ? "" : value,
                    {
                      shouldDirty: true,
                      shouldValidate: true,
                    },
                  );
                }}
                disabled={!selectedLeagueId}
              >
                <SelectTrigger
                  id="parent_event_id"
                  className="h-10 w-full border-zinc-800 bg-zinc-900 text-white"
                >
                  <SelectValue
                    placeholder={
                      selectedLeagueId
                        ? "Select parent event"
                        : "Select league first"
                    }
                  />
                </SelectTrigger>
                <SelectContent className="z-[130]">
                  <SelectItem value="__none__">None</SelectItem>
                  {filteredParentEventOptions.map((opt) => (
                    <SelectItem key={opt.id} value={opt.id}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="division_id">Division</Label>
              <input type="hidden" {...register("division_id")} />
              <Select
                value={watch("division_id") || "__none__"}
                onValueChange={(value) => {
                  setValue("division_id", value === "__none__" ? "" : value, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                }}
              >
                <SelectTrigger
                  id="division_id"
                  className="h-10 w-full border-zinc-800 bg-zinc-900 text-white"
                >
                  <SelectValue placeholder="Select division" />
                </SelectTrigger>
                <SelectContent className="z-[130]">
                  <SelectItem value="__none__">None</SelectItem>
                  {divisionOptions.map((opt) => (
                    <SelectItem key={opt.id} value={opt.id}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label htmlFor="series_id">Series</Label>
                  <input type="hidden" {...register("series_id")} />
                  <Select
                    value={watch("series_id") || "__none__"}
                    onValueChange={(value) => {
                      setValue("series_id", value === "__none__" ? "" : value, {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }}
                  >
                    <SelectTrigger
                      id="series_id"
                      className="h-10 w-full border-zinc-800 bg-zinc-900 text-white"
                    >
                      <SelectValue placeholder="Select series" />
                    </SelectTrigger>
                    <SelectContent className="z-[130]">
                      <SelectItem value="__none__">None</SelectItem>
                      {seriesOptions.map((opt) => (
                        <SelectItem key={opt.id} value={opt.id}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="edition_number"
                    className={!selectedSeriesId ? "text-zinc-600" : ""}
                  >
                    Edition Number
                  </Label>
                  <Input
                    id="edition_number"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    placeholder={
                      selectedSeriesId ? "e.g. 7" : "Select a series first"
                    }
                    disabled={!selectedSeriesId}
                    className={!selectedSeriesId ? "opacity-70" : ""}
                    {...register("edition_number")}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Venue</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="venue_name">Venue Name</Label>
              <Input
                id="venue_name"
                placeholder="e.g. B-Side"
                {...register("venue_name")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                placeholder="e.g. 123 Tomas Morato Ave"
                {...register("address")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="city">City</Label>
              <Input
                id="city"
                placeholder="e.g. Quezon City"
                {...register("city")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="country">Country</Label>
              <Input
                id="country"
                placeholder="e.g. Philippines"
                {...register("country")}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="google_maps_url">Google Maps URL</Label>
              <Input
                id="google_maps_url"
                type="url"
                placeholder="https://maps.google.com/..."
                {...register("google_maps_url")}
              />
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">
              Description
            </h2>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">Event Description</Label>
            <Textarea
              id="description"
              placeholder="Add event context, format, and notable details..."
              className="min-h-[120px] border-zinc-800 bg-zinc-900 text-zinc-100"
              {...register("description")}
            />
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Logo</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                      alt="Logo preview"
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
              <input
                type="hidden"
                name="remove_logo"
                value={logoRemoved ? "true" : "false"}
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
                  className={!logoPreviewUrl ? "text-zinc-600" : ""}
                >
                  Alt Text{" "}
                  {logoPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="alt_text"
                  placeholder="Description of the logo"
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
                  className={!logoPreviewUrl ? "text-zinc-600" : ""}
                >
                  Caption{" "}
                  {logoPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="caption"
                  placeholder="e.g. Event official logo"
                  disabled={!logoPreviewUrl}
                  aria-required={!!logoPreviewUrl}
                  aria-invalid={!!errors.logo?.caption}
                  {...register("logo.caption", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) {
                        return "Caption is required when logo is set";
                      }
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
                  className={!logoPreviewUrl ? "text-zinc-600" : ""}
                >
                  Credit{" "}
                  {logoPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="credit"
                  placeholder="Designer or source credit"
                  disabled={!logoPreviewUrl}
                  aria-required={!!logoPreviewUrl}
                  aria-invalid={!!errors.logo?.credit}
                  {...register("logo.credit", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) {
                        return "Credit is required when logo is set";
                      }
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
                  className={!logoPreviewUrl ? "text-zinc-600" : ""}
                >
                  Source URL{" "}
                  {logoPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="source_url"
                  type="url"
                  placeholder="https://..."
                  disabled={!logoPreviewUrl}
                  aria-required={!!logoPreviewUrl}
                  aria-invalid={!!errors.logo?.source_url}
                  {...register("logo.source_url", {
                    validate: (value) => {
                      if (hasLogoRef.current && !value?.trim()) {
                        return "Source URL is required when logo is set";
                      }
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
              <input
                type="hidden"
                name="remove_poster"
                value={posterRemoved ? "true" : "false"}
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
                  className={!posterPreviewUrl ? "text-zinc-600" : ""}
                >
                  Alt Text{" "}
                  {posterPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="poster_alt_text"
                  placeholder="Description of the poster"
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  aria-invalid={!!errors.poster?.alt_text}
                  {...register("poster.alt_text", {
                    validate: (value) => {
                      if (hasPosterRef.current && !value?.trim()) {
                        return "Alt text is required when poster is set";
                      }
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
                  className={!posterPreviewUrl ? "text-zinc-600" : ""}
                >
                  Caption{" "}
                  {posterPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="poster_caption"
                  placeholder="e.g. Official event poster"
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  aria-invalid={!!errors.poster?.caption}
                  {...register("poster.caption", {
                    validate: (value) => {
                      if (hasPosterRef.current && !value?.trim()) {
                        return "Caption is required when poster is set";
                      }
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
                  className={!posterPreviewUrl ? "text-zinc-600" : ""}
                >
                  Credit{" "}
                  {posterPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="poster_credit"
                  placeholder="Designer or source credit"
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  aria-invalid={!!errors.poster?.credit}
                  {...register("poster.credit", {
                    validate: (value) => {
                      if (hasPosterRef.current && !value?.trim()) {
                        return "Credit is required when poster is set";
                      }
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
                  className={!posterPreviewUrl ? "text-zinc-600" : ""}
                >
                  Source URL{" "}
                  {posterPreviewUrl && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="poster_source_url"
                  type="url"
                  placeholder="https://..."
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  aria-invalid={!!errors.poster?.source_url}
                  {...register("poster.source_url", {
                    validate: (value) => {
                      if (hasPosterRef.current && !value?.trim()) {
                        return "Source URL is required when poster is set";
                      }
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
                placeholder="isabuhay-2025-finals"
                aria-invalid={!!errors.slug}
                {...register("slug", { required: "Slug is required" })}
              />
              {errors.slug && (
                <p className="text-xs text-red-500">{errors.slug.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="status">
                Status <span className="text-red-500">*</span>
              </Label>
              <input
                type="hidden"
                {...register("status", { required: "Status is required" })}
              />
              <Select
                value={watch("status") || "published"}
                onValueChange={(value) => {
                  setValue("status", value, {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                }}
              >
                <SelectTrigger
                  id="status"
                  aria-invalid={!!errors.status}
                  className="h-10 w-full border-zinc-800 bg-zinc-900 text-white"
                >
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent className="z-[130]">
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="unlisted">Unlisted</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                </SelectContent>
              </Select>
              {errors.status && (
                <p className="text-xs text-red-500">{errors.status.message}</p>
              )}
            </div>
          </div>
        </section>
      </div>

      <div className="border-t border-zinc-800 bg-zinc-950 px-6 py-4 flex items-center justify-end gap-2">
        {onClose && (
          <Button
            type="button"
            variant="outline"
            className="border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800"
            onClick={onClose}
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          disabled={isSubmitting || !isValid || (mode === "edit" && !isDirty)}
          className="bg-red-600 text-white hover:bg-red-500"
        >
          {isSubmitting
            ? mode === "edit"
              ? "Saving..."
              : "Creating..."
            : mode === "edit"
              ? "Save Changes"
              : "Create Event"}
        </Button>
      </div>
    </form>
  );
}
