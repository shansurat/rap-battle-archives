"use client";

import { useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Trash2, RefreshCw } from "lucide-react";
import Compressor from "compressorjs";
import { toast } from "sonner";
import DatepickerField from "@/components/admin/fields/datepicker-field";
import LeagueDropdown from "@/components/admin/fields/organization-dropdown";
import EventSeriesDropdown from "@/components/admin/fields/event-series-dropdown";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import { AdminImageDropzone } from "@/components/admin/forms/admin-image-dropzone";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { StagedDayEvent, StagedMatchup, slugify } from "./types";

interface PosterDayDetailsFormProps {
  dayIndex: number;
  days: StagedDayEvent[];
  setDays: React.Dispatch<React.SetStateAction<StagedDayEvent[]>>;
  eventName: string;
  parentSlug: string;
  parentOrgId: string;
  parentSeriesId: string;
  parentYear: number | "";
  parentVenueName: string;
  parentAddress: string;
  parentCity: string;
  parentCountry: string;
  parentGoogleMapsUrl: string;
  parentDescription: string;
  parentLogoPreviewUrl: string | null;
  parentPosterPreviewUrl: string | null;
  parentStatus: "published" | "draft" | "unlisted";
  matchups: StagedMatchup[];
  onRemoveDay: (dayIndex: number) => void;
  onViewInFightCard: (dayLabel: string) => void;
  setParentYear: (val: number | "") => void;
}

export function PosterDayDetailsForm({
  dayIndex,
  days,
  setDays,
  eventName,
  parentSlug,
  parentOrgId,
  parentSeriesId,
  parentYear,
  parentVenueName,
  parentAddress,
  parentCity,
  parentCountry,
  parentGoogleMapsUrl,
  parentDescription,
  parentLogoPreviewUrl,
  parentPosterPreviewUrl,
  parentStatus,
  matchups,
  onRemoveDay,
  onViewInFightCard,
  setParentYear,
}: PosterDayDetailsFormProps) {
  const currentDay = days[dayIndex];

  // Dropzone refs & drag states
  const [isLogoDragging, setIsLogoDragging] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [isPosterDragging, setIsPosterDragging] = useState(false);
  const posterInputRef = useRef<HTMLInputElement | null>(null);

  if (!currentDay) {
    return (
      <div className="max-w-3xl mx-auto w-full px-6 py-12 text-center text-neutral-500 text-sm">
        Selected day not found.
      </div>
    );
  }

  // Resolved day values with inheritance fallbacks
  const defaultDayName = `${eventName || "Event"} (${currentDay.day_label})`;
  const childName = currentDay.custom_name ?? defaultDayName;
  const childSlug = currentDay.slug ?? slugify(childName);
  const childDate = currentDay.date ?? "";
  const childYear =
    currentDay.year !== undefined && currentDay.year !== ""
      ? currentDay.year
      : currentDay.date
        ? new Date(currentDay.date).getFullYear()
        : parentYear;
  const childVenue = currentDay.venue_name ?? parentVenueName;
  const childAddress = currentDay.address ?? parentAddress;
  const childCity = currentDay.city ?? parentCity;
  const childCountry = currentDay.country ?? parentCountry ?? "Philippines";
  const childMapsUrl = currentDay.google_maps_url ?? parentGoogleMapsUrl;
  const childDescription = currentDay.description ?? parentDescription ?? "";
  const childLogoPreview = currentDay.logo_preview_url ?? parentLogoPreviewUrl;
  const childPosterPreview = currentDay.poster_preview_url ?? parentPosterPreviewUrl;
  const childStatus = currentDay.status ?? parentStatus ?? "published";

  const assignedBattlesCount = matchups.filter(
    (m) => (m.day_label || "").toLowerCase() === currentDay.day_label.toLowerCase()
  ).length;

  // Helper to update a field on currentDay
  const updateCurrentDay = (patch: Partial<StagedDayEvent>) => {
    setDays((prev) => {
      const updated = [...prev];
      updated[dayIndex] = { ...updated[dayIndex], ...patch };
      return updated;
    });
  };

  // Day Logo compression handler
  const handleDayLogoSelect = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload a valid image file.");
      return;
    }
    new Compressor(file, {
      quality: 0.9,
      maxWidth: 800,
      maxHeight: 800,
      mimeType: "image/webp",
      success(compressedBlob) {
        const compressedFile = new File(
          [compressedBlob],
          file.name.replace(/\.[^/.]+$/, ".webp"),
          { type: "image/webp" }
        );
        updateCurrentDay({
          logo_file: compressedFile,
          logo_preview_url: URL.createObjectURL(compressedFile),
        });
      },
      error(err) {
        console.error("Day logo compression error:", err);
        updateCurrentDay({
          logo_file: file,
          logo_preview_url: URL.createObjectURL(file),
        });
      },
    });
  };

  // Day Poster compression handler
  const handleDayPosterSelect = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file (PNG, JPG, WEBP).");
      return;
    }
    new Compressor(file, {
      quality: 0.88,
      maxWidth: 2600,
      maxHeight: 3000,
      mimeType: "image/webp",
      success(compressedBlob) {
        const compressedFile = new File(
          [compressedBlob],
          file.name.replace(/\.[^/.]+$/, ".webp"),
          { type: "image/webp" }
        );
        updateCurrentDay({
          poster_file: compressedFile,
          poster_preview_url: URL.createObjectURL(compressedFile),
        });
      },
      error(err) {
        console.error("Day poster compression error:", err);
        updateCurrentDay({
          poster_file: file,
          poster_preview_url: URL.createObjectURL(file),
        });
      },
    });
  };

  return (
    <div className="mx-auto w-full px-6 py-5 space-y-10">
      {/* Day Strip Header & Action Bar */}
      <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
        <div className="flex items-center gap-3">
          <div className="space-y-0.5">
            <span className="text-xs font-mono uppercase tracking-wider text-purple-400 font-bold">
              Configuring Sub-Event
            </span>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">{childName}</span>
              <span className="text-[10px] text-neutral-500 font-mono">
                ({childDate || "Date unset"})
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Label className="text-neutral-400 text-xs font-mono">Day Label:</Label>
            <Input
              value={currentDay.day_label}
              onChange={(e) => {
                const nextLabel = e.target.value;
                const nextName = `${eventName || "Event"} (${nextLabel})`;
                updateCurrentDay({
                  day_label: nextLabel,
                  custom_name: currentDay.custom_name ? currentDay.custom_name : nextName,
                  slug: currentDay.is_custom_slug
                    ? currentDay.slug
                    : slugify(currentDay.custom_name ? currentDay.custom_name : nextName),
                });
              }}
              placeholder="e.g. Day 1"
              className="h-8 w-28 bg-neutral-900 border-neutral-800 text-white text-xs rounded-none font-semibold"
            />
          </div>

          {days.length > 1 && (
            <button
              type="button"
              onClick={() => onRemoveDay(dayIndex)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-red-900/50 bg-red-950/20 text-red-400 hover:bg-red-900/40 hover:text-red-200 hover:border-red-700 transition-colors text-xs font-mono"
            >
              <Trash2 size={13} />
              <span>Remove Day</span>
            </button>
          )}
        </div>
      </div>

      {/* Top Grid (Exact 3 Rows matching EventForm) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Event Name */}
        <div className="space-y-1.5">
          <Label htmlFor="sub_event_name" className="text-neutral-300 text-sm">
            Event Name <span className="text-neutral-300">*</span>
          </Label>
          <Input
            id="sub_event_name"
            value={childName}
            onChange={(e) => {
              const val = e.target.value;
              updateCurrentDay({
                custom_name: val,
                slug: currentDay.is_custom_slug ? currentDay.slug : slugify(val),
              });
            }}
            placeholder="e.g. Ahon (Day 1)"
            className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
          />
        </div>

        {/* Organization */}
        <div className="space-y-1.5">
          <Label htmlFor="sub_org_id" className="text-neutral-300 text-sm">
            Organization <span className="text-neutral-300">*</span>
          </Label>
          <div className="pointer-events-none opacity-70">
            <LeagueDropdown
              id="sub_org_id"
              value={parentOrgId}
              onValueChange={() => {}}
              placeholder="Inherited from parent event"
            />
          </div>
          <p className="text-[11px] text-neutral-500">Inherited from parent event.</p>
        </div>

        {/* Date */}
        <div className="space-y-1.5">
          <Label htmlFor="sub_date" className="text-neutral-300 text-sm">
            Date
          </Label>
          <DatepickerField
            id="sub_date"
            value={childDate}
            onChange={(d) => {
              const parsedYear = d ? new Date(d).getFullYear() : "";
              updateCurrentDay({
                date: d,
                year: !Number.isNaN(parsedYear) ? parsedYear : childYear,
              });
              if (d && dayIndex === 0 && !Number.isNaN(parsedYear)) {
                setParentYear(parsedYear);
              }
            }}
            placeholder="Select sub-event date..."
          />
        </div>

        {/* Year */}
        <div className="space-y-1.5">
          <Label htmlFor="sub_year" className="text-neutral-300 text-sm">
            Year
          </Label>
          <Input
            id="sub_year"
            type="number"
            value={childYear}
            onChange={(e) =>
              updateCurrentDay({
                year: e.target.value ? Number(e.target.value) : "",
              })
            }
            placeholder="e.g. 2026"
            className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
          />
        </div>

        {/* Series */}
        <div className="space-y-1.5">
          <Label htmlFor="sub_series_id" className="text-neutral-300 text-sm">
            Series
          </Label>
          <EventSeriesDropdown
            id="sub_series_id"
            value={parentSeriesId}
            leagueId={parentOrgId}
            disabled
            onValueChange={() => {}}
          />
          <p className="text-[11px] text-neutral-500">Inherited from parent event.</p>
        </div>

        {/* Parent Event */}
        <div className="space-y-1.5">
          <Label htmlFor="sub_parent_event" className="text-neutral-300 text-sm">
            Parent Event
          </Label>
          <Input
            id="sub_parent_event"
            value={`Parent: ${eventName || "Parent Event"}`}
            disabled
            className="h-11 border-neutral-800 bg-neutral-950 text-neutral-400 rounded-none text-sm disabled:opacity-80"
          />
          <p className="text-[11px] text-neutral-500">Locked to this parent event record.</p>
        </div>
      </div>

      {/* Section 2: Venue (NO ICON, pure typography matching EventForm) */}
      <section className="space-y-6">
        <div className="border-b border-neutral-800 pb-2">
          <h2 className="text-base font-semibold text-neutral-100">Venue</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <Label htmlFor="sub_venue_name" className="text-neutral-300 text-sm">
              Venue Name
            </Label>
            <Input
              id="sub_venue_name"
              value={childVenue}
              onChange={(e) => updateCurrentDay({ venue_name: e.target.value })}
              placeholder="e.g. B-Side"
              className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sub_address" className="text-neutral-300 text-sm">
              Address
            </Label>
            <Input
              id="sub_address"
              value={childAddress}
              onChange={(e) => updateCurrentDay({ address: e.target.value })}
              placeholder="e.g. 123 Tomas Morato Ave"
              className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sub_city" className="text-neutral-300 text-sm">
              City
            </Label>
            <Input
              id="sub_city"
              value={childCity}
              onChange={(e) => updateCurrentDay({ city: e.target.value })}
              placeholder="e.g. Quezon City"
              className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sub_country" className="text-neutral-300 text-sm">
              Country
            </Label>
            <Input
              id="sub_country"
              value={childCountry}
              onChange={(e) => updateCurrentDay({ country: e.target.value })}
              placeholder="Philippines"
              className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="sub_google_maps_url" className="text-neutral-300 text-sm">
              Google Maps URL
            </Label>
            <Input
              id="sub_google_maps_url"
              type="url"
              value={childMapsUrl}
              onChange={(e) => updateCurrentDay({ google_maps_url: e.target.value })}
              placeholder="https://maps.google.com/..."
              className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
            />
          </div>
        </div>
      </section>

      {/* Section 3: Description (NO ICON, pure typography matching EventForm) */}
      <section className="space-y-6">
        <div className="border-b border-neutral-800 pb-2">
          <h2 className="text-base font-semibold text-neutral-100">Description</h2>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sub_description" className="text-neutral-300 text-sm">
            Event Description
          </Label>
          <Textarea
            id="sub_description"
            value={childDescription}
            onChange={(e) => updateCurrentDay({ description: e.target.value })}
            placeholder="Add context or notable details specific to this day..."
            className="min-h-[120px] border-neutral-800 bg-neutral-900 text-neutral-100 rounded-none text-sm"
          />
        </div>
      </section>

      {/* Section 4: Logo (NO ICON, pure typography matching EventForm) */}
      <section className="space-y-6">
        <div className="border-b border-neutral-800 pb-2">
          <h2 className="text-base font-semibold text-neutral-100">Logo</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <AdminImageDropzone
            previewUrl={childLogoPreview}
            inputRef={logoInputRef}
            isDragging={isLogoDragging}
            setIsDragging={setIsLogoDragging}
            onFileSelect={handleDayLogoSelect}
            onRemove={() =>
              updateCurrentDay({
                logo_file: null,
                logo_preview_url: null,
              })
            }
            aspectRatio="aspect-square"
            helperText={
              currentDay.logo_preview_url
                ? "Custom logo for this day."
                : "Inheriting parent logo. Drop or click to override."
            }
            description="Use a clean square logo for best table and sheet presentation."
            inputId={`sub_event_logo_input_${dayIndex}`}
          />

          <div className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="sub_logo_alt" className="text-sm text-neutral-300">
                Alt Text
              </Label>
              <Input
                id="sub_logo_alt"
                value={currentDay.logo_alt ?? `${childName} Logo`}
                onChange={(e) => updateCurrentDay({ logo_alt: e.target.value })}
                placeholder="Description of the logo"
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sub_logo_caption" className="text-sm text-neutral-300">
                Caption
              </Label>
              <Input
                id="sub_logo_caption"
                value={currentDay.logo_caption ?? ""}
                onChange={(e) => updateCurrentDay({ logo_caption: e.target.value })}
                placeholder="e.g. Day official logo"
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sub_logo_credit" className="text-sm text-neutral-300">
                Credit
              </Label>
              <Input
                id="sub_logo_credit"
                value={currentDay.logo_credit ?? "Official League Promotion"}
                onChange={(e) => updateCurrentDay({ logo_credit: e.target.value })}
                placeholder="Designer or source credit"
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sub_logo_source_url" className="text-sm text-neutral-300">
                Source URL
              </Label>
              <Input
                id="sub_logo_source_url"
                type="url"
                value={currentDay.logo_source_url ?? "https://facebook.com"}
                onChange={(e) => updateCurrentDay({ logo_source_url: e.target.value })}
                placeholder="https://..."
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Poster (NO ICON, pure typography matching EventForm) */}
      <section className="space-y-6">
        <div className="border-b border-neutral-800 pb-2">
          <h2 className="text-base font-semibold text-neutral-100">Poster</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <AdminImageDropzone
            previewUrl={childPosterPreview}
            inputRef={posterInputRef}
            isDragging={isPosterDragging}
            setIsDragging={setIsPosterDragging}
            onFileSelect={handleDayPosterSelect}
            onRemove={() =>
              updateCurrentDay({
                poster_file: null,
                poster_preview_url: null,
              })
            }
            aspectRatio="aspect-[4/5]"
            helperText={
              currentDay.poster_preview_url
                ? "Custom poster for this day."
                : "Inheriting parent poster. Drop or click to override."
            }
            description="Recommended ratio: 4:5 for poster and social previews."
            inputId={`sub_event_poster_input_${dayIndex}`}
          />

          <div className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="sub_poster_alt" className="text-sm text-neutral-300">
                Alt Text
              </Label>
              <Input
                id="sub_poster_alt"
                value={currentDay.poster_alt ?? `${childName} Poster`}
                onChange={(e) => updateCurrentDay({ poster_alt: e.target.value })}
                placeholder="Description of the poster"
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sub_poster_caption" className="text-sm text-neutral-300">
                Caption
              </Label>
              <Input
                id="sub_poster_caption"
                value={currentDay.poster_caption ?? "Official day poster"}
                onChange={(e) => updateCurrentDay({ poster_caption: e.target.value })}
                placeholder="e.g. Official day poster"
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sub_poster_credit" className="text-sm text-neutral-300">
                Credit
              </Label>
              <Input
                id="sub_poster_credit"
                value={currentDay.poster_credit ?? "Official League Promotion"}
                onChange={(e) => updateCurrentDay({ poster_credit: e.target.value })}
                placeholder="Designer or source credit"
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sub_poster_source_url" className="text-sm text-neutral-300">
                Source URL
              </Label>
              <Input
                id="sub_poster_source_url"
                type="url"
                value={currentDay.poster_source_url ?? "https://facebook.com"}
                onChange={(e) => updateCurrentDay({ poster_source_url: e.target.value })}
                placeholder="https://..."
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: Publishing Details (AT THE VERY END, matches EventForm) */}
      <section className="space-y-6">
        <div className="border-b border-neutral-800 pb-2">
          <h2 className="text-base font-semibold text-neutral-100">Publishing Details</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Slug Field */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="sub_event_slug" className="text-neutral-300 text-sm">
                Slug <span className="text-neutral-300">*</span>
              </Label>
              <button
                type="button"
                onClick={() => {
                  const autoSlug = slugify(childName);
                  updateCurrentDay({
                    slug: autoSlug,
                    is_custom_slug: false,
                  });
                }}
                className="text-[10px] text-neutral-500 hover:text-neutral-300 font-mono flex items-center gap-1"
                title="Reset auto-generated slug"
              >
                <RefreshCw size={10} /> Auto-generate
              </button>
            </div>
            <InputGroup className="h-11 overflow-hidden border-neutral-800 bg-neutral-900 rounded-none">
              <InputGroupAddon
                align="inline-start"
                className="pl-3 pr-0 font-normal text-sm text-neutral-600"
              >
                /events/
              </InputGroupAddon>
              <InputGroupInput
                id="sub_event_slug"
                value={childSlug}
                onChange={(e) =>
                  updateCurrentDay({
                    slug: slugify(e.target.value),
                    is_custom_slug: true,
                  })
                }
                placeholder="ahon-day-1"
                className="pl-0 pr-3 text-white placeholder:text-neutral-500 font-mono text-sm"
              />
            </InputGroup>
            <p className="text-xs text-neutral-500">Unique URL slug for this child event.</p>
          </div>

          {/* Status Dropdown */}
          <div className="space-y-1.5">
            <Label htmlFor="sub_event_status" className="text-neutral-300 text-sm">
              Status
            </Label>
            <PublishedStatusDropdown
              id="sub_event_status"
              value={childStatus}
              onValueChange={(val) =>
                updateCurrentDay({
                  status: val as "published" | "draft" | "unlisted",
                })
              }
            />
            <p className="text-xs text-neutral-500">Public visibility of the child event.</p>
          </div>
        </div>
      </section>

      {/* Battles Assigned Summary Bar */}
      <div className="pt-4 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400 bg-neutral-900/30 p-3 rounded-none">
        <span>
          Battles scheduled on {currentDay.day_label}:{" "}
          <strong className="text-white font-mono">{assignedBattlesCount}</strong>
        </span>

        <button
          type="button"
          onClick={() => onViewInFightCard(currentDay.day_label)}
          className="text-purple-400 hover:text-purple-300 underline font-mono text-[11px]"
        >
          View in Fight Card &rarr;
        </button>
      </div>
    </div>
  );
}
