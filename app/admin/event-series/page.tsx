"use client";

import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ExternalLink,
  Loader2,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
  FileText,
  Calendar as CalendarIcon,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  createEventSeriesAction,
  updateEventSeriesAction,
} from "@/app/admin/event-series/actions";
import EventSeriesForm from "@/components/admin/forms/event-series-form";
import useSWR from "swr";
import { createPortal } from "react-dom";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import EventSeriesEventsTab from "@/components/admin/sections/event-series-events-tab";

type EventSeriesRow = {
  id: string;
  organization_id: string | null;
  name: string;
  slug: string | null;
  status: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  league_name?: string;
  organization?: {
    id: string;
    name: string;
    slug: string;
    logo?: {
      public_url: string;
      alt_text?: string;
    } | null;
  } | null;
  logo?: {
    public_url: string;
    alt_text?: string;
  } | null;
};

type SortKey = keyof EventSeriesRow | "league_name";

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

export default function AdminEventSeriesPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [editName, setEditName] = useState("");
  const [editEventSeries, setEditEventSeries] = useState<EventSeriesRow | null>(
    null,
  );
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [filter, setFilter] = useState("");
  const [activeTab, setActiveTab] = useState<"details" | "events">("details");

  const sortColumns: Array<{ label: string; value: SortKey }> = [
    { label: "ID", value: "id" },
    { label: "Event Series", value: "name" },
    { label: "Slug", value: "slug" },
    { label: "Organization", value: "league_name" },
    { label: "Published Status", value: "status" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];
  const [sortBy, setSortBy] = useState<SortKey>(sortColumns[0].value);
  const [sortAsc, setSortAsc] = useState(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const pageSizeOptions = [25, 50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const fetchEventSeries = async (): Promise<EventSeriesRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("event_series")
      .select(
        `
          id,
          organization_id,
          name,
          slug,
          status,
          description,
          created_at,
          updated_at,
          organization:organizations!event_series_organization_id_fkey(
            id,
            name,
            slug,
            logo_image:logo_id(public_url, alt_text)
          )
        `,
      )
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message || "Unable to fetch event series.");
    }

    return (data || []).map((row: any) => {
      const leagueRow = Array.isArray(row.organization)
        ? row.organization[0]
        : row.organization;

      const organization = leagueRow
        ? {
            id: leagueRow.id,
            name: leagueRow.name,
            slug: leagueRow.slug,
            logo: leagueRow.logo_image
              ? {
                  public_url: leagueRow.logo_image.public_url,
                  alt_text: leagueRow.logo_image.alt_text || undefined,
                }
              : null,
          }
        : null;

      return {
        ...row,
        organization,
        logo: organization?.logo || null,
      };
    });
  };

  const {
    data: eventSeries = [],
    error,
    isLoading,
    mutate,
  } = useSWR<EventSeriesRow[]>("admin-event-series", fetchEventSeries, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  const createEventSeries = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const result = await createEventSeriesAction(formData);
      if (!result.ok) {
        setCreateError(result.error || "Unable to create event series.");
        return;
      }

      await mutate();
      setAddSheetOpen(false);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Unable to create event series.",
      );
    } finally {
      setIsCreating(false);
    }
  };

  const updateEventSeries = async (formData: FormData) => {
    setIsEditing(true);
    setEditError(null);

    try {
      const eventSeriesId = editEventSeries?.id || "";
      formData.set("event_series_id", eventSeriesId);

      const result = await updateEventSeriesAction(formData);
      if (!result.ok) {
        setEditError(result.error || "Unable to update event series.");
        return;
      }

      await mutate();
      setEditSheetOpen(false);
      setEditEventSeries(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Unable to update event series.",
      );
    } finally {
      setIsEditing(false);
    }
  };

  useEffect(() => {
    if (addSheetOpen) {
      setCreateError(null);
      setAddName("");
      setActiveTab("details");
    }
  }, [addSheetOpen]);

  useEffect(() => {
    if (editSheetOpen) {
      setEditError(null);
      setEditName(editEventSeries?.name || "");
      setActiveTab("details");
    }
  }, [editSheetOpen, editEventSeries]);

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

  const openEditSheet = (series: EventSeriesRow) => {
    setEditEventSeries(series);
    setEditSheetOpen(true);
    setEditError(null);
  };

  const renderSortIndicator = (column: SortKey) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={12} className="shrink-0 text-zinc-500" />;
    }

    return sortAsc ? (
      <ArrowUp size={12} className="shrink-0 text-red-400" />
    ) : (
      <ArrowDown size={12} className="shrink-0 text-red-400" />
    );
  };

  const filtered = eventSeries.filter((series) => {
    if (!filter.trim()) {
      return true;
    }

    const q = filter.toLowerCase();
    return (
      series.id.toLowerCase().includes(q) ||
      series.name?.toLowerCase().includes(q) ||
      series.slug?.toLowerCase().includes(q) ||
      series.status?.toLowerCase().includes(q) ||
      series.organization?.name?.toLowerCase().includes(q)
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

  const getSortValue = (row: EventSeriesRow, key: SortKey): string | number => {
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
  const paginatedEventSeries = sorted.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const skeletonRowCount = Math.max(Math.min(pageSize, 20), 10);

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-red-400">
          Error loading event series: {error.message}
        </p>
      </div>
    );
  }

  const headerActions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <div className="relative" ref={sortDropdownRef}>
        <button
          type="button"
          className="flex min-w-[220px] items-center justify-between rounded border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800"
          onClick={() => setSortDropdownOpen((open) => !open)}
          aria-haspopup="listbox"
          aria-expanded={sortDropdownOpen}
        >
          <span className="truncate">
            {sortColumns.find((opt) => opt.value === sortBy)?.label}
          </span>
          <span className="ml-4 flex items-center gap-2">
            <span
              className={`rounded border px-2 py-0.5 text-xs ${
                sortAsc
                  ? "border-zinc-700 bg-zinc-800 text-zinc-200"
                  : "border-zinc-700 bg-zinc-900 text-zinc-400"
              }`}
            >
              {sortAsc ? "Asc" : "Desc"}
            </span>
            <ChevronDown size={16} />
          </span>
        </button>
        {sortDropdownOpen && (
          <div className="absolute right-0 z-50 mt-1 w-full rounded border border-zinc-700 bg-zinc-900 shadow-lg">
            {sortColumns.map((opt) => (
              <button
                key={opt.value}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-zinc-800 ${
                  sortBy === opt.value
                    ? "bg-zinc-800 font-semibold text-red-500"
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
            <div className="mt-1 flex items-center justify-between border-t border-zinc-800 px-3 py-2">
              <span className="text-xs text-zinc-400">Sort direction</span>
              <button
                className={`ml-2 rounded border border-zinc-700 px-2 py-0.5 text-xs ${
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
        onChange={(event) => {
          setFilter(event.target.value);
          setPage(1);
        }}
        placeholder="Filter event series..."
        className="min-w-[180px] rounded border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 focus:ring-red-600"
        aria-label="Filter event series"
      />

      <button
        type="button"
        onClick={() => setAddSheetOpen(true)}
        className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-red-500"
      >
        Add New Event Series
      </button>
    </div>
  );

  return (
    <div className="flex h-full w-full flex-col">
      {headerActionsRoot
        ? createPortal(headerActions, headerActionsRoot)
        : null}

      <div className="relative min-h-0 flex-1 overflow-auto border border-zinc-800 bg-zinc-900">
        <table className="w-full min-w-[1360px] table-fixed border-separate border-spacing-0 text-left text-xs">
          <thead className="bg-zinc-800 text-xs font-bold uppercase text-zinc-400">
            <tr>
              <th
                className="sticky left-0 top-0 z-50 min-w-[300px] w-[300px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 text-xs text-zinc-200 hover:text-white"
                onClick={() => handleHeaderSort("name")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "name")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Event Series"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Event Series</span>
                  {renderSortIndicator("name")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[220px] w-[220px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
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
                className="sticky top-0 z-40 min-w-[220px] w-[220px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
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
                className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("created_at")}
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "created_at")
                }
                role="button"
                tabIndex={0}
                aria-label="Sort by Created At"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Created At</span>
                  {renderSortIndicator("created_at")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("updated_at")}
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "updated_at")
                }
                role="button"
                tabIndex={0}
                aria-label="Sort by Updated At"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Updated At</span>
                  {renderSortIndicator("updated_at")}
                </div>
              </th>
              <th
                className="sticky right-0 top-0 z-50 min-w-[140px] w-[140px] cursor-pointer whitespace-nowrap border-l border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("status")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "status")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Published Status"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Status</span>
                  {renderSortIndicator("status")}
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {isLoading
              ? Array.from({ length: skeletonRowCount }).map((_, idx) => (
                  <tr
                    key={`skeleton-${idx}`}
                    className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10"
                  >
                    <td className="sticky left-0 z-30 min-w-[300px] w-[300px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 gap-2">
                        <Skeleton className="h-8 w-8 shrink-0 rounded-full bg-zinc-800" />
                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                          <Skeleton className="h-4 w-40 bg-zinc-800" />
                          <Skeleton className="h-3 w-20 bg-zinc-800" />
                        </div>
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center  bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[140px] w-[140px] p-0">
                      <div className="absolute inset-0 flex items-center border-l border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-20 bg-zinc-800" />
                      </div>
                    </td>
                  </tr>
                ))
              : paginatedEventSeries.map((series) => (
                  <tr
                    key={series.id}
                    className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[300px] w-[300px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-zinc-600/50 px-3 py-2 text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {series.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image
                              src={series.logo.public_url}
                              alt={series.logo.alt_text || series.name || "Event series logo"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
                            <span className="text-[10px] font-semibold text-zinc-500">S</span>
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-red-500 focus-visible:text-red-500"
                            onClick={() => openEditSheet(series)}
                            aria-label={`Edit ${series.name || "event series"}`}
                            title="Edit event series"
                          >
                            {series.name || "-"}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light normal-case text-zinc-500">
                            {series.id}
                          </div>
                        </div>
                        {series.slug && series.status !== "draft" ? (
                          <Link
                            href={`/event-series/${series.slug}`}
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-300 opacity-0 pointer-events-none transition-all group-hover:opacity-100 group-hover:pointer-events-auto hover:bg-zinc-700 hover:text-white"
                            aria-label={`Open public page for ${series.name || "event series"}`}
                            title="Open public event series page in new tab"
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
                    <td className="relative z-0 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 px-3 py-2 font-mono font-light text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {series.slug || "-"}
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-zinc-600/50 px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {series.organization?.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image
                              src={series.organization.logo.public_url}
                              alt={
                                series.organization.logo.alt_text ||
                                series.organization.name ||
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
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (series.organization?.id) {
                                const params = new URLSearchParams(searchParams.toString());
                                params.set("edit-organization", series.organization.id);
                                router.push(`${pathname}?${params.toString()}`, { scroll: false });
                              }
                            }}
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-red-500 focus-visible:text-red-500"
                            title={series.organization?.name || "Organization"}
                          >
                            {series.organization?.name || "Global"}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light normal-case text-zinc-500">
                            {series.organization?.id || ""}
                          </div>
                        </div>
                        {series.organization?.slug ? (
                          <Link
                            href={`/leagues/${series.organization.slug}`}
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-300 opacity-0 pointer-events-none transition-all group-hover:opacity-100 group-hover:pointer-events-auto hover:bg-zinc-700 hover:text-white"
                            aria-label={`Open public page for ${series.organization.name || "organization"}`}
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
                    <td className="relative z-0 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {formatHumanReadableDate(series.created_at)}
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center  px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {formatHumanReadableDate(series.updated_at)}
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[140px] w-[140px] p-0">
                      <div className="absolute inset-0 flex items-center border-l border-zinc-600/50 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        <span
                          className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                            series.status === "published"
                              ? "border border-green-500/30 bg-green-500/20 text-green-400"
                              : series.status === "unlisted"
                                ? "border border-yellow-500/30 bg-yellow-500/20 text-yellow-400"
                                : "border border-zinc-600/30 bg-zinc-700/30 text-zinc-400"
                          }`}
                        >
                          {series.status}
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

      <Sheet open={addSheetOpen} onOpenChange={setAddSheetOpen}>
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 sm:!max-w-none"
        >
          <SheetHeader className="flex flex-row items-center gap-4 border-b border-zinc-800 px-6 py-4">
            <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
              <div
                className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase text-white"
                style={{
                  backgroundColor: `hsl(${Math.abs((addName || "Series").split("").reduce((a, b) => a + b.charCodeAt(0), 0)) % 360}, 70%, 50%)`,
                }}
              >
                {(addName || "New Series").trim().charAt(0).toUpperCase() || "?"}
              </div>
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                {addName || "New Event Series"}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                Create an event series without leaving the table.
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col">
            {createError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                {createError}
              </p>
            ) : null}
            <EventSeriesForm
              action={createEventSeries}
              onNameChange={setAddName}
              onClose={() => setAddSheetOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={editSheetOpen} onOpenChange={setEditSheetOpen}>
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 sm:!max-w-none"
        >
          <SheetHeader
            className="flex flex-row items-center gap-4 border-b border-zinc-800 px-6 py-4"
            right={
              editEventSeries?.slug ? (
                <Link
                  href={`/event-series/${editEventSeries.slug}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="rounded-full h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white shrink-0"
                  title="Open public event series page"
                >
                  <ExternalLink size={16} />
                </Link>
              ) : null
            }
          >
            <div className="relative w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
              <div
                className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase text-white"
                style={{
                  backgroundColor: `hsl(${Math.abs((editName || editEventSeries?.name || "Series").split("").reduce((a, b) => a + b.charCodeAt(0), 0)) % 360}, 70%, 50%)`,
                }}
              >
                {(editName || editEventSeries?.name || "Series")
                  .trim()
                  .charAt(0)
                  .toUpperCase() || "?"}
              </div>
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                {editName || editEventSeries?.name || "Event Series"}
              </SheetTitle>
              <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600">
                {editEventSeries?.id || "—"}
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
                onClick={() => setActiveTab("events")}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none transition-colors ${activeTab === "events" ? "bg-zinc-800 text-red-500" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
              >
                <CalendarIcon size={14} />
                Events
              </button>
            </div>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {editError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                {editError}
              </p>
            ) : null}
            {editEventSeries && (
              activeTab === "details" ? (
                <EventSeriesForm
                  key={editEventSeries.id}
                  action={updateEventSeries}
                  mode="edit"
                  onNameChange={setEditName}
                  onClose={() => setEditSheetOpen(false)}
                  initialValues={{
                    id: editEventSeries.id,
                    organization_id: editEventSeries.organization_id || "",
                    name: editEventSeries.name || "",
                    slug: editEventSeries.slug || "",
                    status: editEventSeries.status,
                    description: editEventSeries.description || "",
                    updated_at: editEventSeries.updated_at,
                  }}
                />
              ) : (
                <EventSeriesEventsTab seriesId={editEventSeries.id} />
              )
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
