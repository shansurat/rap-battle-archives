"use client";

import { useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { RefreshCw, Plus, Link2, ExternalLink } from "lucide-react";
import OrganizationMultiDropdown, { type EventOrganizerValue } from "@/components/admin/fields/organization-multi-dropdown";
import EventSeriesDropdown from "@/components/admin/fields/event-series-dropdown";
import EventDropdown from "@/components/admin/fields/event-dropdown";
import DatepickerField from "@/components/admin/fields/datepicker-field";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import { AdminImageDropzone } from "@/components/admin/forms/admin-image-dropzone";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { cn, formatDate } from "@/lib/utils";
import { EventActionMode, ExistingEventCandidate, slugify } from "./types";

interface PosterEventDetailsFormProps {
  eventMode: EventActionMode;
  onSwitchEventMode: (mode: EventActionMode) => void;
  existingEventId: string;
  onSelectExistingEvent: (eventId: string) => void;
  existingEventMatches: ExistingEventCandidate[];
  selectedExistingEvent: ExistingEventCandidate | null;
  replaceEventPoster: boolean;
  setReplaceEventPoster: (val: boolean) => void;
  eventName: string;
  setEventName: (val: string) => void;
  organizers: EventOrganizerValue[];
  setOrganizers: (val: EventOrganizerValue[]) => void;
  seriesId: string;
  setSeriesId: (val: string) => void;
  parentEventId: string;
  setParentEventId: (val: string) => void;
  singleDate: string;
  setSingleDate: (val: string) => void;
  year: number | "";
  setYear: (val: number | "") => void;
  venueName: string;
  setVenueName: (val: string) => void;
  address: string;
  setAddress: (val: string) => void;
  city: string;
  setCity: (val: string) => void;
  country: string;
  setCountry: (val: string) => void;
  googleMapsUrl: string;
  setGoogleMapsUrl: (val: string) => void;
  description: string;
  setDescription: (val: string) => void;
  logoPreviewUrl: string | null;
  onLogoSelect: (file: File) => void;
  onRemoveLogo: () => void;
  logoAlt: string;
  setLogoAlt: (val: string) => void;
  logoCaption: string;
  setLogoCaption: (val: string) => void;
  logoCredit: string;
  setLogoCredit: (val: string) => void;
  logoSourceUrl: string;
  setLogoSourceUrl: (val: string) => void;
  posterPreviewUrl: string | null;
  onPosterSelect: (file: File) => void;
  onRemovePoster: () => void;
  posterAlt: string;
  setPosterAlt: (val: string) => void;
  posterCaption: string;
  setPosterCaption: (val: string) => void;
  posterCredit: string;
  setPosterCredit: (val: string) => void;
  posterSourceUrl: string;
  setPosterSourceUrl: (val: string) => void;
  slug: string;
  setSlug: (val: string) => void;
  setIsCustomSlug: (val: boolean) => void;
  eventStatus: "published" | "draft" | "unlisted";
  setEventStatus: (val: "published" | "draft" | "unlisted") => void;
  isSplit: boolean;
  daysCount: number;
  onSplitIntoMultiDay: () => void;
  onConvertToSingleDay: () => void;
}

export function PosterEventDetailsForm({
  eventMode,
  onSwitchEventMode,
  existingEventId,
  onSelectExistingEvent,
  existingEventMatches,
  selectedExistingEvent,
  replaceEventPoster,
  setReplaceEventPoster,
  eventName,
  setEventName,
  organizers,
  setOrganizers,
  seriesId,
  setSeriesId,
  parentEventId,
  setParentEventId,
  singleDate,
  setSingleDate,
  year,
  setYear,
  venueName,
  setVenueName,
  address,
  setAddress,
  city,
  setCity,
  country,
  setCountry,
  googleMapsUrl,
  setGoogleMapsUrl,
  description,
  setDescription,
  logoPreviewUrl,
  onLogoSelect,
  onRemoveLogo,
  logoAlt,
  setLogoAlt,
  logoCaption,
  setLogoCaption,
  logoCredit,
  setLogoCredit,
  logoSourceUrl,
  setLogoSourceUrl,
  posterPreviewUrl,
  onPosterSelect,
  onRemovePoster,
  posterAlt,
  setPosterAlt,
  posterCaption,
  setPosterCaption,
  posterCredit,
  setPosterCredit,
  posterSourceUrl,
  setPosterSourceUrl,
  slug,
  setSlug,
  setIsCustomSlug,
  eventStatus,
  setEventStatus,
  isSplit,
  daysCount,
  onSplitIntoMultiDay,
  onConvertToSingleDay,
}: PosterEventDetailsFormProps) {
  const [isLogoDragging, setIsLogoDragging] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [isPosterDragging, setIsPosterDragging] = useState(false);
  const posterInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className=" mx-auto w-full px-6 py-5 space-y-10">
      {/* Existing Event Reconciliation Strip */}
      {existingEventMatches.length > 0 || eventMode === "link" ? (
        <div
          className={cn(
            "border rounded-none p-4 space-y-3 transition-colors",
            eventMode === "link"
              ? "border-cyan-500/35 bg-cyan-950/15"
              : "border-neutral-800 bg-neutral-900/50"
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Link2
                size={14}
                className={eventMode === "link" ? "text-cyan-400 shrink-0" : "text-neutral-400 shrink-0"}
              />
              <span
                className={cn(
                  "text-[10px] font-mono uppercase tracking-widest font-bold shrink-0",
                  eventMode === "link" ? "text-cyan-300" : "text-neutral-300"
                )}
              >
                {existingEventMatches.length > 0 ? "Existing Event Match" : "Link Existing Event"}
              </span>
              {selectedExistingEvent && eventMode === "link" && (
                <a
                  href={`/events/${selectedExistingEvent.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-mono text-neutral-400 hover:text-white flex items-center gap-1 truncate"
                >
                  <span>/events/{selectedExistingEvent.slug}</span>
                  <ExternalLink size={10} />
                </a>
              )}
            </div>

            <div className="flex items-center border border-neutral-800 bg-black p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onSwitchEventMode("create")}
                className={cn(
                  "px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition-colors",
                  eventMode === "create"
                    ? "bg-neutral-800 text-white font-semibold"
                    : "text-neutral-500 hover:text-neutral-300"
                )}
              >
                Create New
              </button>
              <button
                type="button"
                onClick={() => onSwitchEventMode("link")}
                className={cn(
                  "px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition-colors",
                  eventMode === "link"
                    ? "bg-cyan-500/20 text-cyan-300 font-semibold"
                    : "text-neutral-500 hover:text-neutral-300"
                )}
              >
                Use Existing
              </button>
            </div>
          </div>

          {eventMode === "link" ? (
            <div className="space-y-3 pt-1">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                  Target Event Record
                </Label>
                <EventDropdown
                  value={existingEventId}
                  onValueChange={onSelectExistingEvent}
                  placeholder="Select an existing event..."
                />
              </div>

              {existingEventMatches.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider mr-1">
                    Suggestions:
                  </span>
                  {existingEventMatches.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => onSelectExistingEvent(cand.id)}
                      className={cn(
                        "px-2 py-0.5 text-[10px] font-mono border rounded-none transition-colors",
                        existingEventId === cand.id
                          ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-300"
                          : "border-neutral-800 bg-neutral-900 text-neutral-400 hover:text-white hover:border-neutral-700"
                      )}
                    >
                      {cand.event_name}
                      {cand.date ? ` (${formatDate(cand.date)})` : cand.year ? ` (${cand.year})` : ""}
                    </button>
                  ))}
                </div>
              )}

              {selectedExistingEvent?.has_poster ? (
                <div className="flex items-center justify-between gap-3 pt-1 border-t border-neutral-800/70">
                  <div className="space-y-0.5">
                    <Label htmlFor="replace_event_poster" className="text-xs text-neutral-300">
                      Replace existing event poster
                    </Label>
                    <p className="text-[11px] text-neutral-500">
                      This event already has a poster. Leave off to keep the current event poster (battles still receive this poster).
                    </p>
                  </div>
                  <Switch
                    id="replace_event_poster"
                    checked={replaceEventPoster}
                    onCheckedChange={setReplaceEventPoster}
                    className="data-[state=checked]:bg-cyan-500"
                  />
                </div>
              ) : (
                <p className="text-[11px] text-neutral-400 font-mono">
                  Non-destructive merge: attaches this poster &amp; fills only blank event fields. Existing data stays intact.
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
              <span>
                Similar event found:{" "}
                <strong className="text-neutral-200">{existingEventMatches[0].event_name}</strong>
                {existingEventMatches[0].date
                  ? ` (${formatDate(existingEventMatches[0].date)})`
                  : existingEventMatches[0].year
                    ? ` (${existingEventMatches[0].year})`
                    : ""}
              </span>
              <button
                type="button"
                onClick={() => onSwitchEventMode("link")}
                className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 hover:underline"
              >
                Use existing instead
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-between text-xs py-2 px-3 bg-neutral-900/40 border border-neutral-800/80 rounded-none -mb-5">
          <span className="text-neutral-500 font-mono text-[11px]">
            Creating a new event record
          </span>
          <button
            type="button"
            onClick={() => onSwitchEventMode("link")}
            className="text-neutral-400 hover:text-white font-mono text-[11px] flex items-center gap-1.5 transition-colors"
          >
            <Link2 size={11} /> Link to existing event
          </button>
        </div>
      )}

      {/* Top Grid (NO HEADING, starts immediately matching EventForm) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Event Name */}
        <div className="space-y-1.5">
          <Label htmlFor="event_name" className="text-neutral-300 text-sm">
            Event Name <span className="text-neutral-300">*</span>
          </Label>
          <Input
            id="event_name"
            value={eventName}
            onChange={(e) => setEventName(e.target.value)}
            placeholder="e.g. Isabuhay 2025 Finals"
            className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
          />
        </div>

        {/* Organizer(s) */}
        <div className="space-y-1.5">
          <Label htmlFor="organization_id" className="text-neutral-300 text-sm">
            Organizer(s) <span className="text-neutral-300">*</span>
          </Label>
          {(() => {
            const hasLockedExistingOrgs =
              eventMode === "link" &&
              Boolean(
                (selectedExistingEvent?.organizers && selectedExistingEvent.organizers.length > 0) ||
                  selectedExistingEvent?.organization_id
              );
            return (
              <>
                <div className={cn(hasLockedExistingOrgs && "pointer-events-none opacity-80")}>
                  <OrganizationMultiDropdown
                    id="organization_id"
                    value={organizers}
                    onValueChange={setOrganizers}
                    placeholder="Select organizer(s)"
                  />
                </div>
                {hasLockedExistingOrgs && (
                  <p className="text-[11px] text-neutral-500">
                    Existing organizers are preserved during non-destructive linking.
                  </p>
                )}
              </>
            );
          })()}
        </div>

        {/* Date */}
        <div className="space-y-1.5">
          <Label htmlFor="date" className="text-neutral-300 text-sm">
            Date
          </Label>
          <DatepickerField
            id="date"
            value={singleDate}
            onChange={(d) => {
              setSingleDate(d);
              if (d) {
                const yr = new Date(d).getFullYear();
                if (!Number.isNaN(yr)) setYear(yr);
              }
            }}
            placeholder="March 17, 2026"
          />
        </div>

        {/* Year */}
        <div className="space-y-1.5">
          <Label htmlFor="year" className="text-neutral-300 text-sm">
            Year
          </Label>
          <Input
            id="year"
            type="number"
            value={year}
            onChange={(e) => setYear(e.target.value ? Number(e.target.value) : "")}
            placeholder="e.g. 2024"
            className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
          />
        </div>

        {/* Schedule Mode Banner & Quick Toggle */}
        <div className="md:col-span-2 -my-1">
          {!isSplit ? (
            <div className="flex items-center justify-between text-xs py-2 px-3 bg-neutral-900/60 border border-neutral-800 rounded-none">
              <span className="text-neutral-400 font-mono text-[11px]">
                Schedule: Single-day event
              </span>
              <button
                type="button"
                onClick={onSplitIntoMultiDay}
                className="text-purple-400 hover:text-purple-300 font-mono text-[11px] flex items-center gap-1 hover:underline font-semibold"
              >
                <Plus size={12} /> Split into Multi-Day / Add Sub-Event
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between text-xs py-2 px-3 bg-purple-950/20 border border-purple-800/40 rounded-none">
              <span className="text-purple-300 font-mono text-[11px] flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-purple-400" />
                Multi-day event ({daysCount} days configured in tabs above)
              </span>
              <button
                type="button"
                onClick={onConvertToSingleDay}
                className="text-neutral-400 hover:text-neutral-200 font-mono text-[11px] hover:underline"
              >
                Convert back to single-day
              </button>
            </div>
          )}
        </div>

        {/* Series */}
        <div className="space-y-1.5">
          <Label htmlFor="series_id" className="text-neutral-300 text-sm">
            Series
          </Label>
          <EventSeriesDropdown
            id="series_id"
            value={seriesId}
            leagueId={organizers[0]?.organization_id || ""}
            leagueIds={organizers.map((o) => o.organization_id)}
            disabled={!!parentEventId}
            onValueChange={(val: string) => setSeriesId(val)}
          />
        </div>

        {/* Parent Event */}
        <div className="space-y-1.5">
          <Label htmlFor="parent_event_id" className="text-neutral-300 text-sm">
            Parent Event
          </Label>
          <EventDropdown
            id="parent_event_id"
            value={parentEventId}
            onValueChange={(val: string) => setParentEventId(val)}
          />
        </div>
      </div>

      {/* Section 2: Venue (NO ICON, pure typography matching EventForm) */}
      <section className="space-y-6">
        <div className="border-b border-neutral-800 pb-2">
          <h2 className="text-base font-semibold text-neutral-100">Venue</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <Label htmlFor="venue_name" className="text-neutral-300 text-sm">
              Venue Name
            </Label>
            <Input
              id="venue_name"
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              placeholder="e.g. B-Side"
              className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="address" className="text-neutral-300 text-sm">
              Address
            </Label>
            <Input
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 123 Tomas Morato Ave"
              className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="city" className="text-neutral-300 text-sm">
              City
            </Label>
            <Input
              id="city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Quezon City"
              className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="country" className="text-neutral-300 text-sm">
              Country
            </Label>
            <Input
              id="country"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="Philippines"
              className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="google_maps_url" className="text-neutral-300 text-sm">
              Google Maps URL
            </Label>
            <Input
              id="google_maps_url"
              type="url"
              value={googleMapsUrl}
              onChange={(e) => setGoogleMapsUrl(e.target.value)}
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
          <Label htmlFor="description" className="text-neutral-300 text-sm">
            Event Description
          </Label>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add event context, format, and notable details..."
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
            previewUrl={logoPreviewUrl}
            inputRef={logoInputRef}
            isDragging={isLogoDragging}
            setIsDragging={setIsLogoDragging}
            onFileSelect={onLogoSelect}
            onRemove={onRemoveLogo}
            aspectRatio="aspect-square"
            helperText="Drag and drop logo here, or click to browse."
            description="Use a clean square logo for best table and sheet presentation."
            inputId="event_logo_input"
          />

          <div className="space-y-5">
            <div className="space-y-1.5">
              <Label
                htmlFor="logo_alt"
                className={`text-sm ${!logoPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
              >
                Alt Text
              </Label>
              <Input
                id="logo_alt"
                value={logoAlt}
                onChange={(e) => setLogoAlt(e.target.value)}
                placeholder="Description of the logo"
                disabled={!logoPreviewUrl}
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm disabled:opacity-40"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="logo_caption"
                className={`text-sm ${!logoPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
              >
                Caption
              </Label>
              <Input
                id="logo_caption"
                value={logoCaption}
                onChange={(e) => setLogoCaption(e.target.value)}
                placeholder="e.g. Event official logo"
                disabled={!logoPreviewUrl}
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm disabled:opacity-40"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="logo_credit"
                className={`text-sm ${!logoPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
              >
                Credit {logoPreviewUrl && <span className="text-neutral-300">*</span>}
              </Label>
              <Input
                id="logo_credit"
                value={logoCredit}
                onChange={(e) => setLogoCredit(e.target.value)}
                placeholder="Designer or source credit"
                disabled={!logoPreviewUrl}
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm disabled:opacity-40"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="logo_source_url"
                className={`text-sm ${!logoPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
              >
                Source URL {logoPreviewUrl && <span className="text-neutral-300">*</span>}
              </Label>
              <Input
                id="logo_source_url"
                type="url"
                value={logoSourceUrl}
                onChange={(e) => setLogoSourceUrl(e.target.value)}
                placeholder="https://..."
                disabled={!logoPreviewUrl}
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm disabled:opacity-40"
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
            previewUrl={posterPreviewUrl}
            inputRef={posterInputRef}
            isDragging={isPosterDragging}
            setIsDragging={setIsPosterDragging}
            onFileSelect={onPosterSelect}
            onRemove={onRemovePoster}
            aspectRatio="aspect-[4/5]"
            helperText="Drag and drop poster here, or click to browse."
            description="Recommended ratio: 4:5 for poster and social previews."
            inputId="event_poster_input"
          />

          <div className="space-y-5">
            <div className="space-y-1.5">
              <Label
                htmlFor="poster_alt"
                className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
              >
                Alt Text
              </Label>
              <Input
                id="poster_alt"
                value={posterAlt}
                onChange={(e) => setPosterAlt(e.target.value)}
                placeholder="Description of the poster"
                disabled={!posterPreviewUrl}
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm disabled:opacity-40"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="poster_caption"
                className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
              >
                Caption
              </Label>
              <Input
                id="poster_caption"
                value={posterCaption}
                onChange={(e) => setPosterCaption(e.target.value)}
                placeholder="e.g. Official event poster"
                disabled={!posterPreviewUrl}
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm disabled:opacity-40"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="poster_credit"
                className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
              >
                Credit {posterPreviewUrl && <span className="text-neutral-300">*</span>}
              </Label>
              <Input
                id="poster_credit"
                value={posterCredit}
                onChange={(e) => setPosterCredit(e.target.value)}
                placeholder="Designer or source credit"
                disabled={!posterPreviewUrl}
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm disabled:opacity-40"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="poster_source_url"
                className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
              >
                Source URL {posterPreviewUrl && <span className="text-neutral-300">*</span>}
              </Label>
              <Input
                id="poster_source_url"
                type="url"
                value={posterSourceUrl}
                onChange={(e) => setPosterSourceUrl(e.target.value)}
                placeholder="https://..."
                disabled={!posterPreviewUrl}
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm disabled:opacity-40"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: Publishing Details (Only shown when creating a new event) */}
      {eventMode === "create" && (
        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Publishing Details</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Slug Field */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="event_slug" className="text-neutral-300 text-sm">
                  Slug <span className="text-neutral-300">*</span>
                </Label>
                <button
                  type="button"
                  onClick={() => {
                    setIsCustomSlug(false);
                    setSlug(slugify(eventName));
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
                  id="event_slug"
                  value={slug}
                  onChange={(e) => {
                    setIsCustomSlug(true);
                    setSlug(slugify(e.target.value));
                  }}
                  placeholder="isabuhay-2025-finals"
                  className="pl-0 pr-3 text-white placeholder:text-neutral-500 font-mono text-sm"
                />
              </InputGroup>
              <p className="text-xs text-neutral-500">Unique URL slug for this event.</p>
            </div>

            {/* Status Dropdown */}
            <div className="space-y-1.5">
              <Label htmlFor="event_status" className="text-neutral-300 text-sm">
                Status
              </Label>
              <PublishedStatusDropdown
                id="event_status"
                value={eventStatus}
                onValueChange={(val) =>
                  setEventStatus(val as "published" | "draft" | "unlisted")
                }
              />
              <p className="text-xs text-neutral-500">Public visibility of the event.</p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
