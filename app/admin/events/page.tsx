"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import EventForm from "@/components/admin/forms/event-form";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import { createEventAction, updateEventAction } from "./actions";
import { format } from "date-fns";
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
  ExternalLink,
  FileText,
  Swords,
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
    id: string;
    name: string | null;
    slug: string | null;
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
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const addLogoSectionId = "event-form-logo-section-add";
  const editLogoSectionId = "event-form-logo-section-edit";
  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<"add" | "edit">("add");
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
  const [activeTab, setActiveTab] = useState<"details" | "battles">("details");

  const { data: eventBattles, isLoading: loadingBattles } = useSWR(
    editEvent && activeTab === "battles"
      ? ["event_battles", editEvent.id]
      : null,
    async ([, id]) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("battles")
        .select(
          `
          id,
          slug,
          status,
          battle_format,
          battle_participants(
            billed_as,
            team_side,
            is_winner,
            emcee:emcees(stage_name, real_name)
          ),
          battle_tags(
            tag:tags(name)
          ),
          battle_youtube_parts(
            part_index,
            youtube_video:youtube_videos(youtube_id)
          )
        `,
        )
        .eq("event_id", id);

      if (error) throw error;

      return (data || []).map((battle: any) => {
        const videoParts = Array.isArray(battle.battle_youtube_parts)
          ? [...battle.battle_youtube_parts].sort(
              (a: any, b: any) => (a.part_index || 0) - (b.part_index || 0),
            )
          : [];
        const primaryPart = videoParts[0] || null;
        const primaryVideo = primaryPart?.youtube_video
          ? Array.isArray(primaryPart.youtube_video)
            ? primaryPart.youtube_video[0]
            : primaryPart.youtube_video
          : null;

        return {
          id: battle.id,
          title: battle.slug
            ? battle.slug
                .split("-")
                .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
                .join(" ")
            : "Untitled Battle",
          status: battle.status,
          youtube_id: primaryVideo?.youtube_id || null,
          battle_format: battle.battle_format,
          battle_tags: (battle.battle_tags || [])
            .map((bt: any) => bt.tag?.name)
            .filter(Boolean),
          is_winner: !!battle.battle_participants?.find((p: any) => p.is_winner),
          participants: (battle.battle_participants || []).map((p: any) => ({
            billedAs:
              p.billed_as ||
              p.emcee?.stage_name ||
              p.emcee?.real_name ||
              "Unknown",
            teamSide: p.team_side || null,
            isWinner: !!p.is_winner,
          })),
        };
      });
    },
  );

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
    let allData: any[] = [];
    const PAGE_SIZE = 1000;
    let from = 0;
    let to = PAGE_SIZE - 1;
    let hasMore = true;

    while (hasMore) {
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
            id,
            name,
            slug,
            logo_image:logo_id(id, public_url, alt_text, caption, credit, source_url)
          ),
          series:event_series!events_series_id_fkey(name),
          logo_image:images!events_logo_id_fkey(id, public_url, alt_text, caption, credit, source_url),
          poster_image:images!events_poster_id_fkey(id, public_url, alt_text, caption, credit, source_url)
        `,
        )
        .order("created_at", { ascending: false })
        .range(from, to);

      if (error) {
        throw new Error(error.message || "Unable to fetch events.");
      }

      if (data && data.length > 0) {
        allData = [...allData, ...data];
        if (data.length < PAGE_SIZE) {
          hasMore = false;
        } else {
          from += PAGE_SIZE;
          to += PAGE_SIZE;
        }
      } else {
        hasMore = false;
      }
    }

    const data = allData;

    return (data || []).map((row: any) => ({
      ...row,
      organization: (() => {
        const leagueRow = Array.isArray(row.organization)
          ? row.organization[0]
          : row.organization;
        if (!leagueRow) return null;

        return {
          id: leagueRow.id,
          name: leagueRow.name,
          slug: leagueRow.slug,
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
        return result;
      }

      await mutate();
      setSheetOpen(false);
      return result;
    } catch (err) {
      const error =
        err instanceof Error ? err.message : "Unable to create event.";
      setCreateError(error);
      return { ok: false, error };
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
        return result;
      }

      await mutate();
      setSheetOpen(false);
      setEditEvent(null);
      return result;
    } catch (err) {
      const error =
        err instanceof Error ? err.message : "Unable to update event.";
      setEditError(error);
      return { ok: false, error };
    } finally {
      setIsEditing(false);
    }
  };

  useEffect(() => {
    if (sheetOpen && sheetMode === "add") {
      setCreateError(null);
      setAddLogoPreview(null);
    }
  }, [sheetOpen, sheetMode]);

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
    setSheetMode("edit");
    setSheetOpen(true);
    setEditEvent(eventRow);
    setActiveTab("details");
    setEditError(null);
    setEditLogoPreview(eventRow.logo?.public_url || null);
  };

  const openAddSheet = () => {
    setSheetMode("add");
    setSheetOpen(true);
    setCreateError(null);
    setEditError(null);
    setEditEvent(null);
    setAddLogoPreview(null);
    setAddName("");
    setEditLogoPreview(null);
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
      return <ArrowUpDown size={12} className="shrink-0" />;
    }

    return sortAsc ? (
      <ArrowUp size={12} className="text-red-400 shrink-0" />
    ) : (
      <ArrowDown size={12} className="text-red-400 shrink-0" />
    );
  };

  const renderColumnLabelColor = (column: SortKey) => {
    if (sortBy === column) return "text-red-400";
    return "";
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
        onClick={openAddSheet}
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
                className="p-2.5 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 border-r border-zinc-600/50 min-w-[180px] w-[180px] text-xs cursor-pointer hover:text-white"
                onClick={() => handleHeaderSort("event_name")}
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "event_name")
                }
                role="button"
                tabIndex={0}
                aria-label="Sort by Event Name"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("event_name")}>
                    Event Name
                  </span>
                  {renderSortIndicator("event_name")}
                </div>
              </th>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 border-r border-zinc-600/50 min-w-[180px] w-[180px] text-xs cursor-pointer hover:text-white"
                onClick={() => handleHeaderSort("slug")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "slug")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Slug"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("slug")}>Slug</span>
                  {renderSortIndicator("slug")}
                </div>
              </th>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[200px] w-[200px] text-xs cursor-pointer hover:text-white border-r border-zinc-600/50"
                onClick={() => handleHeaderSort("league_name")}
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "league_name")
                }
                role="button"
                tabIndex={0}
                aria-label="Sort by Organization"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("league_name")}>
                    Organization
                  </span>
                  {renderSortIndicator("league_name")}
                </div>
              </th>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] text-xs cursor-pointer hover:text-white border-r border-zinc-600/50"
                onClick={() => handleHeaderSort("venue_name")}
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "venue_name")
                }
                role="button"
                tabIndex={0}
                aria-label="Sort by Venue"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("venue_name")}>
                    Venue
                  </span>
                  {renderSortIndicator("venue_name")}
                </div>
              </th>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[130px] w-[130px] text-xs cursor-pointer hover:text-white border-r border-zinc-600/50"
                onClick={() => handleHeaderSort("city")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "city")}
                role="button"
                tabIndex={0}
                aria-label="Sort by City"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("city")}>City</span>
                  {renderSortIndicator("city")}
                </div>
              </th>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[140px] w-[140px] text-xs cursor-pointer hover:text-white border-r border-zinc-600/50"
                onClick={() => handleHeaderSort("date")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "date")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Date"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("date")}>Date</span>
                  {renderSortIndicator("date")}
                </div>
              </th>
              <th
                className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 border-l border-zinc-600/50 min-w-[120px] w-[120px] text-xs cursor-pointer hover:text-white"
                onClick={() => handleHeaderSort("status")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "status")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Status"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("status")}>
                    Status
                  </span>
                  {renderSortIndicator("status")}
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {isLoading
              ? Array.from({ length: 10 }).map((_, idx) => (
                  <tr
                    key={`skeleton-${idx}`}
                    className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10"
                    style={{ opacity: Math.max(0.35, 1 - idx * 0.08) }}
                  >
                    <td className="sticky left-0 z-30 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-8 w-8 shrink-0 rounded-full bg-zinc-800" />
                        <div className="flex min-w-0 flex-col gap-1">
                          <Skeleton className="h-4 w-28 bg-zinc-800" />
                          <Skeleton className="h-3 w-20 bg-zinc-800" />
                        </div>
                      </div>
                    </td>
                    <td className="min-w-[180px] w-[180px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[200px] w-[200px]">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-8 w-8 shrink-0 rounded-full bg-zinc-800" />
                        <div className="flex min-w-0 flex-col gap-1">
                          <Skeleton className="h-4 w-32 bg-zinc-800" />
                          <Skeleton className="h-3 w-16 bg-zinc-800" />
                        </div>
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
                    <td className="sticky right-0 z-30 min-w-[120px] w-[120px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-600/50">
                        <Skeleton className="h-5 w-20 rounded bg-zinc-800" />
                      </div>
                    </td>
                  </tr>
                ))
              : paginatedEvents.map((eventRow) => (
                  <tr
                    key={eventRow.id}
                    className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[180px] w-[180px] p-0">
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
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900 text-[11px] font-semibold text-zinc-500 uppercase">
                            {(eventRow.event_name || "").trim().charAt(0) ||
                              "E"}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-red-500 focus-visible:text-red-500"
                            onClick={() => openEditSheet(eventRow)}
                            aria-label={`Edit ${eventRow.event_name || "event"}`}
                            title="Edit event"
                          >
                            {eventRow.event_name || "—"}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light normal-case text-zinc-500">
                            {eventRow.id}
                          </div>
                        </div>
                        {eventRow.slug && eventRow.status !== "draft" ? (
                          <Link
                            href={`/events/${eventRow.slug}`}
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-300 opacity-0 pointer-events-none transition-all group-hover:opacity-100 group-hover:pointer-events-auto hover:bg-zinc-700 hover:text-white"
                            aria-label={`Open public page for ${eventRow.event_name || "event"}`}
                            title="Open public event page in new tab"
                            target="_blank"
                          >
                            <ExternalLink size={13} />
                          </Link>
                        ) : (
                          <span
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-600 opacity-0 transition-opacity group-hover:opacity-100"
                            aria-hidden="true"
                          >
                            <ExternalLink size={13} />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 font-mono font-light">
                        {eventRow.slug || "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[200px] w-[200px]">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 text-xs whitespace-nowrap text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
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
                            <span className="text-[10px] font-semibold text-zinc-500 uppercase">
                              {(eventRow.organization?.name || "L").charAt(0)}
                            </span>
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (eventRow.organization?.id) {
                                const params = new URLSearchParams(searchParams.toString());
                                params.set("edit-organization", eventRow.organization.id);
                                params.delete("add-organization");
                                router.push(`${pathname}?${params.toString()}`, { scroll: false });
                              }
                            }}
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-red-500 focus-visible:text-red-500"
                            title={eventRow.organization?.name || "Organization"}
                          >
                            {eventRow.organization?.name || "—"}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light normal-case text-zinc-500">
                            {(eventRow.organization as any)?.id || ""}
                          </div>
                        </div>
                        {eventRow.organization?.slug ? (
                          <Link
                            href={`/leagues/${eventRow.organization.slug}`}
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-300 opacity-0 pointer-events-none transition-all group-hover:opacity-100 group-hover:pointer-events-auto hover:bg-zinc-700 hover:text-white"
                            aria-label={`Open public page for ${eventRow.organization.name || "organization"}`}
                            title="Open public organization page in new tab"
                            target="_blank"
                          >
                            <ExternalLink size={13} />
                          </Link>
                        ) : (
                          <span
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-600 opacity-0 transition-opacity group-hover:opacity-100"
                            aria-hidden="true"
                          >
                            <ExternalLink size={13} />
                          </span>
                        )}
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
                    <td className="sticky right-0 z-30 min-w-[120px] w-[120px] p-0">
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

      <Sheet
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open);
          if (!open) {
            setTimeout(() => {
              setSheetMode("add");
              setActiveTab("details");
              setEditEvent(null);
              setCreateError(null);
              setEditError(null);
              setAddLogoPreview(null);
              setEditLogoPreview(null);
              setAddName("");
              setEditName("");
            }, 300);
          }
        }}
      >
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 gap-0"
        >
          {sheetMode === "add" ? (
            <>
              <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
                <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
                  {addLogoPreview ? (
                    <Image
                      src={addLogoPreview}
                      alt="Preview"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase text-white"
                      style={{
                        backgroundColor: `hsl(${Math.abs((addName || "Event").split("").reduce((a, b) => a + b.charCodeAt(0), 0)) % 360}, 70%, 50%)`,
                      }}
                    >
                      {(addName || "New Event")
                        .trim()
                        .charAt(0)
                        .toUpperCase() || "?"}
                    </div>
                  )}
                </div>
                <div>
                  <SheetTitle className="text-zinc-100 mt-0">
                    {addName || "New Event"}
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
                  onClose={() => setSheetOpen(false)}
                />
              </div>
            </>
          ) : (
            <>
              <SheetHeader
                className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-2"
                right={
                  editEvent?.slug ? (
                    <a
                      href={`/events/${editEvent.slug}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="rounded-full h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white shrink-0"
                      title="Open public event page"
                    >
                      <ExternalLink size={16} />
                    </a>
                  ) : null
                }
              >
                <div className="relative w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
                  {editLogoPreview ? (
                    <Image
                      src={editLogoPreview}
                      alt="Preview"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase text-white"
                      style={{
                        backgroundColor:
                          "hsl(" +
                          Math.abs(
                            (editName || editEvent?.event_name || "Event")
                              .split("")
                              .reduce((a, b) => a + b.charCodeAt(0), 0) % 360,
                          ) +
                          ", 70%, 50%)",
                      }}
                    >
                      {(editName || editEvent?.event_name || "Event")
                        .trim()
                        .charAt(0)
                        .toUpperCase() || "?"}
                    </div>
                  )}
                </div>
                <div>
                  <SheetTitle className="text-zinc-100 mt-0">
                    {editName || editEvent?.event_name || "Event"}
                  </SheetTitle>
                  <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600">
                    {editEvent?.id || "—"}
                  </SheetDescription>
                </div>
                <div className="ml-auto z-50 flex overflow-hidden border border-zinc-700 bg-zinc-900 rounded-md shadow-sm">
                  <button
                    type="button"
                    onClick={() => setActiveTab("details")}
                    className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none transition-colors ${activeTab === "details" ? "bg-zinc-800 text-red-500" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
                  >
                    <FileText size={14} />
                    Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("battles")}
                    className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none transition-colors ${activeTab === "battles" ? "bg-zinc-800 text-red-500" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
                  >
                    <Swords size={14} />
                    Battles
                  </button>
                </div>
              </SheetHeader>
              <div className="overflow-y-auto">
                {editError ? (
                  <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                    {editError}
                  </p>
                ) : null}
                {activeTab === "details" ? (
                  editEvent && (
                    <EventForm
                      key={editEvent.id}
                      action={updateEvent}
                      mode="edit"
                      onLogoChange={setEditLogoPreview}
                      logoSectionId={editLogoSectionId}
                      onNameChange={setEditName}
                      onClose={() => setSheetOpen(false)}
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
                        updated_at: editEvent.updated_at,
                      }}
                    />
                  )
                ) : (
                  <div className="flex flex-col overflow-hidden">
                    <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-6 py-2 shrink-0">
                      <h3 className="text-lg font-semibold text-zinc-100">
                        {eventBattles
                          ? `${eventBattles.length} Battles`
                          : "Battles"}
                      </h3>
                      {eventBattles && eventBattles.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {Object.entries(
                            eventBattles.reduce((acc: any, b: any) => {
                              const f = b.battle_format || "Unknown";
                              acc[f] = (acc[f] || 0) + 1;
                              return acc;
                            }, {}),
                          ).map(([f, c]) => (
                            <div
                              key={f as string}
                              className="flex items-center gap-1.5 rounded-sm border border-zinc-800 bg-zinc-900/80 px-1.5 py-[2px] shadow-sm"
                            >
                              <span className="text-[10px] font-bold text-zinc-300">
                                {c as number}
                              </span>
                              <span className="text-[9px] font-mono tracking-widest uppercase text-zinc-500">
                                {f as string}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex-1 overflow-y-auto px-6 py-2 space-y-2">
                      {loadingBattles ? (
                        <div className="space-y-2">
                          <Skeleton className="h-20 w-full bg-zinc-800/50" />
                          <Skeleton className="h-20 w-full bg-zinc-800/50" />
                          <Skeleton className="h-20 w-full bg-zinc-800/50" />
                        </div>
                      ) : eventBattles && eventBattles.length > 0 ? (
                        eventBattles.map((battle: any) => (
                          <div
                            key={battle.id}
                            className="flex overflow-hidden p-2 rounded-md border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800/50 transition-colors"
                          >
                            {battle.youtube_id ? (
                              <div className="h-16 w-28 shrink-0 relative rounded overflow-hidden mr-3 bg-zinc-950">
                                <Image
                                  src={`https://img.youtube.com/vi/${battle.youtube_id}/mqdefault.jpg`}
                                  alt={battle.title}
                                  fill
                                  className="object-cover"
                                />
                              </div>
                            ) : (
                              <div className="h-16 w-28 shrink-0 relative rounded overflow-hidden mr-3 bg-zinc-800 flex items-center justify-center">
                                <Swords size={20} className="text-zinc-600" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0 flex flex-col justify-between">
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-zinc-200">
                                  {battle.participants?.length > 0 ? (
                                    (() => {
                                      const teams = battle.participants.reduce(
                                        (acc: any, p: any) => {
                                          const side = p.teamSide || "unknown";
                                          if (!acc[side]) acc[side] = [];
                                          acc[side].push(p);
                                          return acc;
                                        },
                                        {},
                                      );
                                      const teamArray = Object.entries(teams);
                                      return (
                                        <>
                                          {teamArray.map(
                                            (
                                              [_, players]: [string, any],
                                              teamIdx: number,
                                            ) => (
                                              <span
                                                key={teamIdx}
                                                className="flex items-center gap-1.5"
                                              >
                                                {teamIdx > 0 && (
                                                  <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">
                                                    vs
                                                  </span>
                                                )}
                                                {(players as any[]).map(
                                                  (p: any, playerIdx: number) => (
                                                    <span
                                                      key={`${teamIdx}-${playerIdx}`}
                                                      className="flex items-center gap-1.5"
                                                    >
                                                      {playerIdx > 0 && (
                                                        <span className="text-xs font-bold tracking-widest text-zinc-600">
                                                          /
                                                        </span>
                                                      )}
                                                      <span className="text-sm font-semibold text-zinc-200 hover:text-red-500 hover:underline cursor-pointer transition-colors">
                                                        {p.billedAs ||
                                                          "Unknown"}
                                                      </span>
                                                    </span>
                                                  ),
                                                )}
                                              </span>
                                            ),
                                          )}
                                        </>
                                      );
                                    })()
                                  ) : (
                                    <span className="text-sm font-semibold text-zinc-400">
                                      No participant labels
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-1.5 mt-2">
                                {battle.battle_format && (
                                  <span className="inline-flex items-center rounded border border-zinc-700 bg-zinc-800/50 px-2 py-0.5 text-[9px] font-semibold text-zinc-300">
                                    {battle.battle_format}
                                  </span>
                                )}
                                {battle.battle_tags &&
                                  Array.isArray(battle.battle_tags) &&
                                  battle.battle_tags.map((tag: string) => (
                                    <span
                                      key={tag}
                                      className="inline-flex items-center rounded border border-zinc-700 bg-zinc-800/50 px-2 py-0.5 text-[9px] font-semibold text-zinc-300"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                              </div>
                            </div>
                            <div className="flex flex-col items-end justify-between ml-2">
                              <span
                                className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${battle.status === "published" ? "bg-green-500/10 text-green-500" : "bg-zinc-800 text-zinc-400"}`}
                              >
                                {battle.status}
                              </span>
                              {battle.is_winner && (
                                <span className="text-[9px] text-yellow-500 font-bold uppercase tracking-widest flex items-center gap-1 bg-yellow-500/10 px-1.5 py-0.5 rounded">
                                  <Swords size={10} /> Winner
                                </span>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="rounded border border-zinc-800 bg-zinc-900/50 p-6 text-center text-sm text-zinc-500 mt-4">
                          No battles associated with this event yet.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
