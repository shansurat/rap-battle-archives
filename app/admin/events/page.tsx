"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import EventForm from "@/components/admin/event-form";
import { createEventAction, updateEventAction } from "./actions";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  Pencil,
} from "lucide-react";

type EventRow = {
  id: string;
  event_name: string | null;
  slug: string | null;
  status: string;
  league_id: string | null;
  series_id: string | null;
  division_id: string | null;
  parent_event_id: string | null;
  venue_name: string | null;
  address: string | null;
  google_maps_url: string | null;
  city: string | null;
  country: string | null;
  start_date: string | null;
  end_date: string | null;
  edition_number: number | null;
  logo_id: string | null;
  poster_id: string | null;
  created_at?: string;
  updated_at?: string;
  league?: {
    name: string | null;
    logo?: {
      id: string;
      public_url: string;
      alt_text?: string;
      caption?: string;
      credit?: string;
      source_url?: string;
    } | null;
  } | null;
  series?: { name: string | null } | null;
  division?: { name: string | null } | null;
  logo?: {
    id: string;
    public_url: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
  poster?: {
    id: string;
    public_url: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
};

type FetchError = {
  message: string;
};

type SortKey = keyof EventRow | "league_name";

export default function AdminEventsPage() {
  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [editName, setEditName] = useState("");
  const [editEvent, setEditEvent] = useState<EventRow | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [error, setError] = useState<FetchError | null>(null);
  const [filter, setFilter] = useState("");

  const sortColumns: Array<{ label: string; value: SortKey }> = [
    { label: "ID", value: "id" },
    { label: "Event Name", value: "event_name" },
    { label: "Slug", value: "slug" },
    { label: "League", value: "league_name" },
    { label: "Venue", value: "venue_name" },
    { label: "City", value: "city" },
    { label: "Start Date", value: "start_date" },
    { label: "End Date", value: "end_date" },
    { label: "Status", value: "status" },
    { label: "Updated At", value: "updated_at" },
  ];
  const [sortBy, setSortBy] = useState<SortKey>(sortColumns[0].value);
  const [sortAsc, setSortAsc] = useState(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);

  const fetchEvents = async () => {
    setIsLoading(true);

    try {
      const supabase = createClient();
      const { data, error: fetchError } = await supabase
        .from("events")
        .select(
          `
            id,
            event_name,
            slug,
            status,
            league_id,
            series_id,
            division_id,
            parent_event_id,
            venue_name,
            address,
            google_maps_url,
            city,
            country,
            start_date,
            end_date,
            edition_number,
            logo_id,
            poster_id,
            created_at,
            updated_at,
            league:leagues!events_league_id_fkey(
              name,
              logo_image:logo_id(id, public_url, alt_text, caption, credit, source_url)
            ),
            series:event_series!events_series_id_fkey(name),
            division:divisions!events_division_id_fkey(name),
            logo_image:images!events_logo_id_fkey(id, public_url, alt_text, caption, credit, source_url),
            poster_image:images!events_poster_id_fkey(id, public_url, alt_text, caption, credit, source_url)
          `,
        )
        .order("created_at", { ascending: false });

      if (fetchError) {
        setError({ message: fetchError.message });
        return;
      }

      const mapped = (data || []).map((row: any) => ({
        ...row,
        league: (() => {
          const leagueRow = Array.isArray(row.league) ? row.league[0] : row.league;
          if (!leagueRow) return null;

          return {
            name: leagueRow.name,
            logo: leagueRow.logo_image
              ? {
                  id: leagueRow.logo_image.id,
                  public_url: leagueRow.logo_image.public_url,
                  alt_text: leagueRow.logo_image.alt_text || undefined,
                  caption: leagueRow.logo_image.caption || undefined,
                  credit: leagueRow.logo_image.credit || undefined,
                  source_url: leagueRow.logo_image.source_url || undefined,
                }
              : null,
          };
        })(),
        series: Array.isArray(row.series) ? row.series[0] : row.series,
        division: Array.isArray(row.division) ? row.division[0] : row.division,
        logo: row.logo_image
          ? {
              id: row.logo_image.id,
              public_url: row.logo_image.public_url,
              alt_text: row.logo_image.alt_text || undefined,
              caption: row.logo_image.caption || undefined,
              credit: row.logo_image.credit || undefined,
              source_url: row.logo_image.source_url || undefined,
            }
          : null,
        poster: row.poster_image
          ? {
              id: row.poster_image.id,
              public_url: row.poster_image.public_url,
              alt_text: row.poster_image.alt_text || undefined,
              caption: row.poster_image.caption || undefined,
              credit: row.poster_image.credit || undefined,
              source_url: row.poster_image.source_url || undefined,
            }
          : null,
      })) as EventRow[];

      setEvents(mapped);
      setError(null);
    } finally {
      setIsLoading(false);
    }
  };

  const createEvent = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const result = await createEventAction(formData);
      if (!result.ok) {
        setCreateError(result.error || "Unable to create event.");
        return;
      }

      await fetchEvents();
      setAddSheetOpen(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Unable to create event.");
    } finally {
      setIsCreating(false);
    }
  };

  const updateEvent = async (formData: FormData) => {
    setIsEditing(true);
    setEditError(null);

    try {
      const eventId = editEvent?.id || "";
      formData.set("event_id", eventId);

      const result = await updateEventAction(formData);
      if (!result.ok) {
        setEditError(result.error || "Unable to update event.");
        return;
      }

      await fetchEvents();
      setEditSheetOpen(false);
      setEditEvent(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Unable to update event.");
    } finally {
      setIsEditing(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  useEffect(() => {
    if (addSheetOpen) {
      setCreateError(null);
    }
  }, [addSheetOpen]);

  useEffect(() => {
    setHeaderActionsRoot(document.getElementById("admin-header-actions"));
  }, []);

  const openEditSheet = (eventRow: EventRow) => {
    setEditEvent(eventRow);
    setEditSheetOpen(true);
    setEditError(null);
  };

  const renderSortIndicator = (column: SortKey) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={12} className="text-zinc-500 shrink-0" />;
    }

    return sortAsc ? (
      <ArrowUp size={12} className="text-red-400 shrink-0" />
    ) : (
      <ArrowDown size={12} className="text-red-400 shrink-0" />
    );
  };

  const filtered = events.filter((eventRow) => {
    if (!filter.trim()) {
      return true;
    }

    const q = filter.toLowerCase();
    return (
      eventRow.event_name?.toLowerCase().includes(q) ||
      eventRow.slug?.toLowerCase().includes(q) ||
      eventRow.city?.toLowerCase().includes(q) ||
      eventRow.country?.toLowerCase().includes(q) ||
      eventRow.address?.toLowerCase().includes(q) ||
      eventRow.venue_name?.toLowerCase().includes(q) ||
      eventRow.league?.name?.toLowerCase().includes(q)
    );
  });

  const handleSortClick = (column: SortKey) => {
    setSortBy((prev) => {
      if (prev === column) {
        setSortAsc((prevAsc) => !prevAsc);
        return prev;
      }

      setSortAsc(true);
      return column;
    });
  };

  const getSortValue = (row: EventRow, key: SortKey): string | number => {
    if (key === "league_name") {
      return row.league?.name?.toLowerCase() || "";
    }

    const value = row[key];
    if (value === null || value === undefined) {
      return "";
    }

    if (typeof value === "string") {
      return value.toLowerCase();
    }

    if (typeof value === "number") {
      return value;
    }

    if (typeof value === "boolean") {
      return value ? 1 : 0;
    }

    return String(value).toLowerCase();
  };

  const sorted = [...filtered].sort((a, b) => {
    const aVal = getSortValue(a, sortBy);
    const bVal = getSortValue(b, sortBy);
    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-red-400">Error loading events: {error.message}</p>
      </div>
    );
  }

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap justify-end">
      <div className="relative">
        <button
          type="button"
          className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-3 py-1.5 flex items-center justify-between min-w-[220px] hover:bg-zinc-800"
          onClick={() => setSortDropdownOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={sortDropdownOpen}
        >
          <span className="truncate">
            {sortColumns.find((opt) => opt.value === sortBy)?.label}
          </span>
          <span className="ml-4 flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded text-xs border ${
                sortAsc
                  ? "bg-zinc-800 text-zinc-200 border-zinc-700"
                  : "bg-zinc-900 text-zinc-400 border-zinc-700"
              }`}
            >
              {sortAsc ? "Asc" : "Desc"}
            </span>
            <ChevronDown size={16} />
          </span>
        </button>
        {sortDropdownOpen && (
          <div className="absolute right-0 mt-1 w-full bg-zinc-900 border border-zinc-700 rounded shadow-lg z-50">
            {sortColumns.map((opt) => (
              <button
                key={opt.value}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-zinc-800 ${
                  sortBy === opt.value
                    ? "bg-zinc-800 text-red-500 font-semibold"
                    : "text-zinc-200"
                }`}
                onClick={() => {
                  setSortBy(opt.value);
                  setSortDropdownOpen(false);
                }}
                type="button"
              >
                {opt.label}
              </button>
            ))}
            <div className="border-t border-zinc-800 mt-1 flex items-center justify-between px-3 py-2">
              <span className="text-xs text-zinc-400">Sort direction</span>
              <button
                className={`rounded border border-zinc-700 px-2 py-0.5 text-xs ml-2 ${
                  sortAsc
                    ? "bg-zinc-800 text-zinc-200"
                    : "bg-zinc-900 text-zinc-400"
                }`}
                onClick={() => setSortAsc((prev) => !prev)}
                aria-label="Toggle sort direction"
                type="button"
              >
                {sortAsc ? "Asc" : "Desc"}
              </button>
            </div>
          </div>
        )}
      </div>

      <input
        type="text"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter events..."
        className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-600 min-w-[180px]"
        aria-label="Filter events"
      />

      <button
        type="button"
        onClick={() => setAddSheetOpen(true)}
        className="bg-red-600 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-red-500 transition-colors"
      >
        Add New Event
      </button>
    </div>
  );

  return (
    <div className="w-full flex h-full flex-col">
      {headerActionsRoot ? createPortal(headerActions, headerActionsRoot) : null}

      <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
        <table className="w-full min-w-[1750px] text-left text-xs table-fixed">
          <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
            <tr>
              <th className="sticky top-0 left-0 z-50 bg-zinc-800 px-3 py-2 border-r border-zinc-700 min-w-[120px] w-[120px] text-zinc-200 font-mono">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-left hover:text-zinc-100 transition-colors"
                  onClick={() => handleSortClick("id")}
                  aria-label="Sort by ID"
                >
                  <span>ID</span>
                  {renderSortIndicator("id")}
                </button>
              </th>
              <th className="sticky top-0 left-[113px] z-50 bg-zinc-800 px-3 py-2 border-r border-zinc-700 min-w-[220px] w-[220px] text-zinc-200 font-mono">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-left hover:text-zinc-100 transition-colors"
                  onClick={() => handleSortClick("event_name")}
                  aria-label="Sort by event name"
                >
                  <span>Event Name</span>
                  {renderSortIndicator("event_name")}
                </button>
              </th>
              <th className="sticky top-0 left-[333px] z-50 bg-zinc-800 px-3 py-2 border-r border-zinc-700 min-w-[180px] w-[180px]">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-left hover:text-zinc-100 transition-colors"
                  onClick={() => handleSortClick("slug")}
                  aria-label="Sort by slug"
                >
                  <span>Slug</span>
                  {renderSortIndicator("slug")}
                </button>
              </th>
              <th className="sticky top-0 z-40 bg-zinc-800 px-3 py-2 min-w-[200px] w-[200px]">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-left hover:text-zinc-100 transition-colors"
                  onClick={() => handleSortClick("league_name")}
                  aria-label="Sort by league"
                >
                  <span>League</span>
                  {renderSortIndicator("league_name")}
                </button>
              </th>
              <th className="sticky top-0 z-40 bg-zinc-800 px-3 py-2 min-w-[180px] w-[180px]">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-left hover:text-zinc-100 transition-colors"
                  onClick={() => handleSortClick("venue_name")}
                  aria-label="Sort by venue"
                >
                  <span>Venue</span>
                  {renderSortIndicator("venue_name")}
                </button>
              </th>
              <th className="sticky top-0 z-40 bg-zinc-800 px-3 py-2 min-w-[130px] w-[130px]">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-left hover:text-zinc-100 transition-colors"
                  onClick={() => handleSortClick("city")}
                  aria-label="Sort by city"
                >
                  <span>City</span>
                  {renderSortIndicator("city")}
                </button>
              </th>
              <th className="sticky top-0 z-40 bg-zinc-800 px-3 py-2 min-w-[140px] w-[140px]">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-left hover:text-zinc-100 transition-colors"
                  onClick={() => handleSortClick("start_date")}
                  aria-label="Sort by start date"
                >
                  <span>Start Date</span>
                  {renderSortIndicator("start_date")}
                </button>
              </th>
              <th className="sticky top-0 z-40 bg-zinc-800 px-3 py-2 min-w-[140px] w-[140px]">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-left hover:text-zinc-100 transition-colors"
                  onClick={() => handleSortClick("end_date")}
                  aria-label="Sort by end date"
                >
                  <span>End Date</span>
                  {renderSortIndicator("end_date")}
                </button>
              </th>
              <th className="sticky top-0 right-[90px] z-50 bg-zinc-800 px-3 py-2 border-l border-zinc-700 min-w-[120px] w-[120px]">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-left hover:text-zinc-100 transition-colors"
                  onClick={() => handleSortClick("status")}
                  aria-label="Sort by status"
                >
                  <span>Status</span>
                  {renderSortIndicator("status")}
                </button>
              </th>
              <th className="sticky top-0 right-0 z-50 bg-zinc-800 px-3 py-2 border-l border-zinc-700 min-w-[90px] w-[90px]">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {isLoading
              ? Array.from({ length: 10 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="group odd:bg-zinc-900/30 even:bg-zinc-900/10">
                    <td className="sticky left-0 z-30 border-r border-zinc-800 px-3 py-2 min-w-[120px] w-[120px] group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-4 w-24 bg-zinc-800" /></td>
                    <td className="sticky left-[113px] z-30 border-r border-zinc-800 px-3 py-2 min-w-[220px] w-[220px] group-odd:bg-zinc-900 group-even:bg-zinc-950"><div className="flex items-center gap-2"><Skeleton className="h-8 w-8 rounded-full bg-zinc-800" /><Skeleton className="h-4 w-32 bg-zinc-800" /></div></td>
                    <td className="sticky left-[333px] z-30 border-r border-zinc-800 px-3 py-2 min-w-[180px] w-[180px] group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-4 w-24 bg-zinc-800" /></td>
                    <td className="px-3 py-2 min-w-[200px] w-[200px] group-odd:bg-zinc-900 group-even:bg-zinc-950"><div className="flex items-center gap-2"><Skeleton className="h-8 w-8 rounded-full bg-zinc-800" /><Skeleton className="h-4 w-24 bg-zinc-800" /></div></td>
                    <td className="px-3 py-2 min-w-[180px] w-[180px] group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-4 w-28 bg-zinc-800" /></td>
                    <td className="px-3 py-2 min-w-[130px] w-[130px] group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-4 w-20 bg-zinc-800" /></td>
                    <td className="px-3 py-2 min-w-[140px] w-[140px] group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-4 w-24 bg-zinc-800" /></td>
                    <td className="px-3 py-2 min-w-[140px] w-[140px] group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-4 w-24 bg-zinc-800" /></td>
                    <td className="sticky right-[90px] z-30 border-l border-zinc-800 px-3 py-2 min-w-[120px] w-[120px] group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-5 w-16 bg-zinc-800" /></td>
                    <td className="sticky right-0 z-30 border-l border-zinc-800 px-3 py-2 min-w-[90px] w-[90px] group-odd:bg-zinc-900 group-even:bg-zinc-950"><Skeleton className="h-8 w-8 rounded-full bg-zinc-800" /></td>
                  </tr>
                ))
              : sorted.map((eventRow) => (
                  <tr key={eventRow.id} className="group odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50">
                    <td className="sticky left-0 z-30 border-r border-zinc-800 px-3 py-2 text-xs font-mono text-zinc-300 min-w-[120px] w-[120px] group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">{eventRow.id}</td>
                    <td className="sticky left-[113px] z-30 border-r border-zinc-800 px-3 py-2 text-zinc-200 min-w-[220px] w-[220px] group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <div className="flex items-center gap-2">
                        {eventRow.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image
                              src={eventRow.logo.public_url}
                              alt={eventRow.logo.alt_text || eventRow.event_name || "Event logo"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
                            <span className="text-[10px] font-semibold text-zinc-500">E</span>
                          </div>
                        )}
                        <span className="truncate">{eventRow.event_name || "-"}</span>
                      </div>
                    </td>
                    <td className="sticky left-[333px] z-30 border-r border-zinc-800 px-3 py-2 text-zinc-300 font-semibold min-w-[180px] w-[180px] group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">{eventRow.slug || "-"}</td>
                    <td className="px-3 py-2 text-zinc-300 min-w-[200px] w-[200px] group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <div className="flex items-center gap-2">
                        {eventRow.league?.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image
                              src={eventRow.league.logo.public_url}
                              alt={eventRow.league.logo.alt_text || eventRow.league.name || "League logo"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
                            <span className="text-[10px] font-semibold text-zinc-500">L</span>
                          </div>
                        )}
                        <span className="truncate">{eventRow.league?.name || "-"}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-zinc-300 min-w-[180px] w-[180px] group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">{eventRow.venue_name || "-"}</td>
                    <td className="px-3 py-2 text-zinc-300 min-w-[130px] w-[130px] group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">{eventRow.city || "-"}</td>
                    <td className="px-3 py-2 text-zinc-300 min-w-[140px] w-[140px] group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">{eventRow.start_date || "-"}</td>
                    <td className="px-3 py-2 text-zinc-300 min-w-[140px] w-[140px] group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">{eventRow.end_date || "-"}</td>
                    <td className="sticky right-[90px] z-30 border-l border-zinc-800 px-3 py-2 min-w-[120px] w-[120px] group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                          eventRow.status === "published"
                            ? "bg-green-500/20 text-green-400 border border-green-500/30"
                            : eventRow.status === "unlisted"
                              ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30"
                              : "bg-zinc-700/30 text-zinc-400 border border-zinc-600/30"
                        }`}
                      >
                        {eventRow.status}
                      </span>
                    </td>
                    <td className="sticky right-0 z-30 border-l border-zinc-800 px-3 py-2 min-w-[90px] w-[90px] group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <button
                        type="button"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
                        aria-label={`Edit ${eventRow.event_name || "event"}`}
                        title="Edit"
                        onClick={() => openEditSheet(eventRow)}
                      >
                        <Pencil size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      <Sheet open={addSheetOpen} onOpenChange={setAddSheetOpen}>
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 gap-0"
        >
          <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
            <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
              <span className="text-zinc-500 text-xl">E</span>
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                Add {addName ? <span className="text-red-500">{addName}</span> : "New Event"}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                Create an event without leaving the roster table.
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="overflow-y-auto">
            {createError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                {createError}
              </p>
            ) : null}
            <EventForm
              action={createEvent}
              onNameChange={setAddName}
              onClose={() => setAddSheetOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={editSheetOpen} onOpenChange={setEditSheetOpen}>
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 gap-0"
        >
          <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
            <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
              <span className="text-zinc-500 text-xl">E</span>
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                Edit {editName ? <span className="text-red-500">{editName}</span> : "Event"}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">{editEvent?.id}</SheetDescription>
            </div>
          </SheetHeader>
          <div className="overflow-y-auto">
            {editError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                {editError}
              </p>
            ) : null}
            {editEvent && (
              <EventForm
                key={editEvent.id}
                action={updateEvent}
                mode="edit"
                onNameChange={setEditName}
                onClose={() => setEditSheetOpen(false)}
                initialValues={{
                  id: editEvent.id,
                  event_name: editEvent.event_name || "",
                  slug: editEvent.slug || "",
                  league_id: editEvent.league_id || "",
                  series_id: editEvent.series_id || "",
                  division_id: editEvent.division_id || "",
                  parent_event_id: editEvent.parent_event_id || "",
                  venue_name: editEvent.venue_name || "",
                  address: editEvent.address || "",
                  google_maps_url: editEvent.google_maps_url || "",
                  city: editEvent.city || "",
                  country: editEvent.country || "Philippines",
                  start_date: editEvent.start_date || "",
                  end_date: editEvent.end_date || "",
                  edition_number: editEvent.edition_number || "",
                  status: editEvent.status,
                  logo: editEvent.logo,
                  poster: editEvent.poster,
                }}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
