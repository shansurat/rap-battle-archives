"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import Image from "next/image";
import EventForm from "@/components/admin/forms/event-form";
import AdminTableFooter from "@/components/admin/admin-table-footer";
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
  organization_id: string | null;
  series_id: string | null;
  venue_name: string | null;
  address: string | null;
  google_maps_url: string | null;
  city: string | null;
  country: string | null;
  date: string | null;
  edition_number: number | null;
  parent_event_id: string | null;
  logo_id: string | null;
  poster_id: string | null;
  created_at?: string;
  updated_at?: string;
  organization?: {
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

type SortKey = keyof EventRow | "league_name";

const formatHumanReadableDate = (value: string | null | undefined) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

export default function AdminEventsPage() {
  const addLogoSectionId = "event-form-logo-section-add";
  const editLogoSectionId = "event-form-logo-section-edit";
  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [addLogoPreview, setAddLogoPreview] = useState<string | null>(null);
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);
  const [addName, setAddName] = useState("");
  const [editName, setEditName] = useState("");
  const [editEvent, setEditEvent] = useState<EventRow | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [filter, setFilter] = useState("");
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const sortColumns: Array<{ label: string; value: SortKey }> = [
    { label: "ID", value: "id" },
    { label: "Event Name", value: "event_name" },
    { label: "Slug", value: "slug" },
    { label: "Organization", value: "league_name" },
    { label: "Venue", value: "venue_name" },
    { label: "City", value: "city" },
    { label: "Date", value: "date" },
    { label: "Status", value: "status" },
    { label: "Updated At", value: "updated_at" },
  ];
  const [sortBy, setSortBy] = useState<SortKey>(sortColumns[0].value);
  const [sortAsc, setSortAsc] = useState(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);

  const fetchEvents = async (): Promise<EventRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("events")
      .select(
        `
          id,
          event_name,
          slug,
          status,
          organization_id,
          series_id,
          venue_name,
          address,
          google_maps_url,
          city,
          country,
          date,
          edition_number,
          parent_event_id,
          logo_id,
          poster_id,
          created_at,
          updated_at,
          organization:organizations!events_organization_id_fkey(
            name,
            logo_image:logo_id(id, public_url, alt_text, caption, credit, source_url)
          ),
          series:event_series!events_series_id_fkey(name),
          logo_image:images!events_logo_id_fkey(id, public_url, alt_text, caption, credit, source_url),
          poster_image:images!events_poster_id_fkey(id, public_url, alt_text, caption, credit, source_url)
        `,
      )
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message || "Unable to fetch events.");
    }

    return (data || []).map((row: any) => ({
      ...row,
      organization: (() => {
        const leagueRow = Array.isArray(row.organization) ? row.organization[0] : row.organization;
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
  };

  const {
    data: events = [],
    error,
    isLoading,
    mutate,
  } = useSWR<EventRow[]>("admin-events", fetchEvents, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  const createEvent = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const result = await createEventAction(formData);
      if (!result.ok) {
        setCreateError(result.error || "Unable to create event.");
        return;
      }

      await mutate();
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

      await mutate();
      setEditSheetOpen(false);
      setEditEvent(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Unable to update event.");
    } finally {
      setIsEditing(false);
    }
  };

  useEffect(() => {
    if (addSheetOpen) {
      setCreateError(null);
      setAddLogoPreview(null);
    }
  }, [addSheetOpen]);

  useEffect(() => {
    setHeaderActionsRoot(document.getElementById("admin-header-actions"));
  }, []);

  useEffect(() => {
    if (!sortDropdownOpen) {
      return;
    }

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        sortDropdownRef.current &&
        !sortDropdownRef.current.contains(event.target as Node)
      ) {
        setSortDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [sortDropdownOpen]);

  const openEditSheet = (eventRow: EventRow) => {
    setEditEvent(eventRow);
    setEditLogoPreview(eventRow.logo?.public_url || null);
    setEditSheetOpen(true);
    setEditError(null);
  };

  const scrollToLogoSection = (sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (!target) {
      return;
    }

    target.scrollIntoView({ behavior: "smooth", block: "start" });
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
      eventRow.organization?.name?.toLowerCase().includes(q)
    );
  });

  const handleHeaderSort = (column: SortKey) => {
    if (sortBy === column) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(column);
      setSortAsc(true);
    }
    setSortDropdownOpen(false);
  };

  const handleHeaderSortKeyDown = (
    event: React.KeyboardEvent<HTMLTableCellElement>,
    column: SortKey,
  ) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleHeaderSort(column);
    }
  };

  const getSortValue = (row: EventRow, key: SortKey): string | number => {
    if (key === "league_name") {
      return row.organization?.name?.toLowerCase() || "";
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

  const totalPages = sorted.length ? Math.ceil(sorted.length / pageSize) : 1;
  const currentPage = Math.min(page, totalPages);
  const paginatedEvents = sorted.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-red-400">Error loading events: {error.message}</p>
      </div>
    );
  }

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap justify-end">
      <div className="relative" ref={sortDropdownRef}>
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
                  setPage(1);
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
                onClick={() => {
                  setSortAsc((prev) => !prev);
                  setPage(1);
                }}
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
        onChange={(e) => {
          setFilter(e.target.value);
          setPage(1);
        }}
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
      {headerActionsRoot
        ? createPortal(headerActions, headerActionsRoot)
        : null}

      <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
        <table className="w-full min-w-[1750px] border-separate border-spacing-0 text-left text-xs table-fixed">
          <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
            <tr>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 border-r border-zinc-600/50 min-w-[100px] w-[100px] text-zinc-200 text-xs cursor-pointer hover:text-white"
                onClick={() => handleHeaderSort("id")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "id")}
                role="button"
                tabIndex={0}
                aria-label="Sort by ID"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>ID</span>
                  {renderSortIndicator("id")}
                </div>
              </th>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 left-[117px] z-50 bg-zinc-800 border-r border-zinc-600/50 min-w-[220px] w-[220px] text-zinc-200 text-xs cursor-pointer hover:text-white"
                onClick={() => handleHeaderSort("event_name")}
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "event_name")
                }
                role="button"
                tabIndex={0}
                aria-label="Sort by Event Name"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Event Name</span>
                  {renderSortIndicator("event_name")}
                </div>
              </th>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 border-r border-zinc-600/50 min-w-[180px] w-[180px] cursor-pointer hover:text-white"
                onClick={() => handleHeaderSort("slug")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "slug")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Slug"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Slug</span>
                  {renderSortIndicator("slug")}
                </div>
              </th>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[200px] w-[200px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                onClick={() => handleHeaderSort("league_name")}
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "league_name")
                }
                role="button"
                tabIndex={0}
                aria-label="Sort by Organization"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Organization</span>
                  {renderSortIndicator("league_name")}
                </div>
              </th>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                onClick={() => handleHeaderSort("venue_name")}
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "venue_name")
                }
                role="button"
                tabIndex={0}
                aria-label="Sort by Venue"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Venue</span>
                  {renderSortIndicator("venue_name")}
                </div>
              </th>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[130px] w-[130px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                onClick={() => handleHeaderSort("city")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "city")}
                role="button"
                tabIndex={0}
                aria-label="Sort by City"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>City</span>
                  {renderSortIndicator("city")}
                </div>
              </th>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[140px] w-[140px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                onClick={() => handleHeaderSort("date")}
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "date")
                }
                role="button"
                tabIndex={0}
                aria-label="Sort by Date"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Date</span>
                  {renderSortIndicator("date")}
                </div>
              </th>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 right-[106px] z-50 bg-zinc-800 border-l border-zinc-600/50 min-w-[120px] w-[120px] cursor-pointer hover:text-white"
                onClick={() => handleHeaderSort("status")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "status")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Status"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Status</span>
                  {renderSortIndicator("status")}
                </div>
              </th>
              <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-600/50 min-w-[90px] w-[90px]">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {isLoading
              ? Array.from({ length: 10 }).map((_, idx) => (
                  <tr
                    key={`skeleton-${idx}`}
                    className="group h-10 odd:bg-zinc-900/30 even:bg-zinc-900/10"
                  >
                    <td className="sticky left-0 z-30 min-w-[100px] w-[100px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky left-[117px] z-30 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-8 w-8 rounded-full bg-zinc-800" />
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[200px] w-[200px]">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-8 w-8 rounded-full bg-zinc-800" />
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[130px] w-[130px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-20 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[140px] w-[140px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[140px] w-[140px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky right-[106px] z-30 min-w-[120px] w-[120px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-600/50">
                        <Skeleton className="h-5 w-16 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[90px] w-[90px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-600/50">
                        <Skeleton className="h-8 w-8 rounded-full bg-zinc-800" />
                      </div>
                    </td>
                  </tr>
                ))
              : paginatedEvents.map((eventRow) => (
                  <tr
                    key={eventRow.id}
                    className="group h-10 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[100px] w-[100px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {eventRow.id}
                      </div>
                    </td>
                    <td className="sticky left-[117px] z-30 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {eventRow.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image
                              src={eventRow.logo.public_url}
                              alt={
                                eventRow.logo.alt_text ||
                                eventRow.event_name ||
                                "Event logo"
                              }
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
                            <span className="text-[10px] font-semibold text-zinc-500">
                              E
                            </span>
                          </div>
                        )}
                        <span className="truncate">
                          {eventRow.event_name || "-"}
                        </span>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-zinc-300 font-semibold group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {eventRow.slug || "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[200px] w-[200px]">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {eventRow.organization?.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image
                              src={eventRow.organization.logo.public_url}
                              alt={
                                eventRow.organization.logo.alt_text ||
                                eventRow.organization.name ||
                                "Organization logo"
                              }
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
                            <span className="text-[10px] font-semibold text-zinc-500">
                              L
                            </span>
                          </div>
                        )}
                        <span className="truncate">
                          {eventRow.organization?.name || "-"}
                        </span>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {eventRow.venue_name || "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[130px] w-[130px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {eventRow.city || "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[140px] w-[140px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {formatHumanReadableDate(eventRow.date)}
                      </div>
                    </td>
                    <td className="sticky right-[106px] z-30 min-w-[120px] w-[120px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-l border-zinc-600/50">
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
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[90px] w-[90px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-l border-zinc-600/50">
                        <button
                          type="button"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
                          aria-label={`Edit ${eventRow.event_name || "event"}`}
                          title="Edit"
                          onClick={() => openEditSheet(eventRow)}
                        >
                          <Pencil size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      <AdminTableFooter
        page={currentPage}
        totalPages={totalPages}
        pageSize={pageSize}
        pageSizeOptions={pageSizeOptions}
        totalItems={sorted.length}
        onPageChange={setPage}
        onPageSizeChange={(nextSize) => {
          setPageSize(nextSize);
          setPage(1);
        }}
      />

      <Sheet open={addSheetOpen} onOpenChange={setAddSheetOpen}>
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 gap-0"
        >
          <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
            <button
              type="button"
              onClick={() => scrollToLogoSection(addLogoSectionId)}
              className={`relative h-12 w-12 shrink-0 rounded-md bg-transparent flex items-center justify-center ${
                addLogoPreview
                  ? "border-0"
                  : "border border-dashed border-zinc-700 hover:border-zinc-500"
              }`}
              aria-label="Jump to logo section"
              title="Jump to logo section"
            >
              {addLogoPreview ? (
                <Image
                  src={addLogoPreview}
                  alt="Preview"
                  fill
                  unoptimized
                  className="object-contain"
                />
              ) : (
                <span className="text-zinc-500 text-xl">
                  {(addName || "").trim().charAt(0).toUpperCase() || "?"}
                </span>
              )}
            </button>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                Add{" "}
                {addName ? (
                  <span className="text-red-500">{addName}</span>
                ) : (
                  "New Event"
                )}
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
              onLogoChange={setAddLogoPreview}
              logoSectionId={addLogoSectionId}
              onNameChange={setAddName}
              onClose={() => setAddSheetOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet
        open={editSheetOpen}
        onOpenChange={(open) => {
          setEditSheetOpen(open);
          if (!open) {
            setEditLogoPreview(null);
          }
        }}
      >
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 gap-0"
        >
          <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
            <button
              type="button"
              onClick={() => scrollToLogoSection(editLogoSectionId)}
              className={`relative h-12 w-12 shrink-0 rounded-md bg-transparent flex items-center justify-center ${
                editLogoPreview
                  ? "border-0"
                  : "border border-dashed border-zinc-700 hover:border-zinc-500"
              }`}
              aria-label="Jump to logo section"
              title="Jump to logo section"
            >
              {editLogoPreview ? (
                <Image
                  src={editLogoPreview}
                  alt="Preview"
                  fill
                  unoptimized
                  className="object-contain"
                />
              ) : (
                <span className="text-zinc-500 text-xl">
                  {(editName || editEvent?.event_name || "")
                    .trim()
                    .charAt(0)
                    .toUpperCase() || "?"}
                </span>
              )}
            </button>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                Edit{" "}
                {editName ? (
                  <span className="text-red-500">{editName}</span>
                ) : (
                  "Event"
                )}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                {editEvent?.id}
              </SheetDescription>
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
                onLogoChange={setEditLogoPreview}
                logoSectionId={editLogoSectionId}
                onNameChange={setEditName}
                onClose={() => setEditSheetOpen(false)}
                initialValues={{
                  id: editEvent.id,
                  event_name: editEvent.event_name || "",
                  slug: editEvent.slug || "",
                  organization_id: editEvent.organization_id || "",
                  series_id: editEvent.series_id || "",
                  venue_name: editEvent.venue_name || "",
                  address: editEvent.address || "",
                  google_maps_url: editEvent.google_maps_url || "",
                  city: editEvent.city || "",
                  country: editEvent.country || "Philippines",
                  date: editEvent.date || "",
                  edition_number: editEvent.edition_number || "",
                  parent_event_id: editEvent.parent_event_id || "",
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
