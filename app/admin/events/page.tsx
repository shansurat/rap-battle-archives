"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useSWR, { useSWRConfig } from "swr";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ExternalLink,
  Layers,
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
    } | null;
  } | null;
  series?: { id: string; name: string | null; logo?: { public_url: string } | null } | null;
  logo?: {
    id: string;
    public_url: string;
    alt_text?: string;
  } | null;
  poster?: {
    id: string;
    public_url: string;
    alt_text?: string;
  } | null;
};

type SortKey = keyof EventRow | "league_name" | "series_name";

const formatHumanReadableDate = (value: string | null | undefined) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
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

  const [headerActionsRoot, setHeaderActionsRoot] = useState<HTMLElement | null>(null);
  const [filter, setFilter] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("date");
  const [sortAsc, setSortAsc] = useState(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  const pageSizeOptions = [50, 100, 200];

  const fetchEvents = async (): Promise<EventRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("events")
      .select(`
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
            logo_image:logo_id(id, public_url, alt_text)
          ),
          series:event_series!events_series_id_fkey(
            id, 
            name,
            organization:organizations!event_series_organization_id_fkey(
              logo_image:logo_id(public_url)
            )
          ),
          logo_image:images!events_logo_id_fkey(id, public_url, alt_text),
          poster_image:images!events_poster_id_fkey(id, public_url, alt_text)
        `)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message || "Unable to fetch events.");

    return (data || []).map((row: any) => ({
      ...row,
      organization: (() => {
        const leagueRow = Array.isArray(row.organization) ? row.organization[0] : row.organization;
        if (!leagueRow) return null;
        return {
          id: leagueRow.id,
          name: leagueRow.name,
          slug: leagueRow.slug,
          logo: leagueRow.logo_image ? { id: leagueRow.logo_image.id, public_url: leagueRow.logo_image.public_url, alt_text: leagueRow.logo_image.alt_text || undefined } : null,
        };
      })(),
      series: (() => {
        const seriesRow = Array.isArray(row.series) ? row.series[0] : row.series;
        if (!seriesRow) return null;
        const seriesOrg = Array.isArray(seriesRow.organization) ? seriesRow.organization[0] : seriesRow.organization;
        const seriesLogo = seriesOrg?.logo_image ? (Array.isArray(seriesOrg.logo_image) ? seriesOrg.logo_image[0] : seriesOrg.logo_image) : null;
        return {
          id: seriesRow.id,
          name: seriesRow.name,
          logo: seriesLogo ? { public_url: seriesLogo.public_url } : null,
        };
      })(),
      logo: row.logo_image ? { id: row.logo_image.id, public_url: row.logo_image.public_url, alt_text: row.logo_image.alt_text || undefined } : null,
      poster: row.poster_image ? { id: row.poster_image.id, public_url: row.poster_image.public_url, alt_text: row.poster_image.alt_text || undefined } : null,
    }));
  };

  const { data: events = [], error, isLoading, mutate } = useSWR<EventRow[]>("admin-events", fetchEvents, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  const { mutate: globalMutate } = useSWRConfig();

  const fetchSingleEvent = async (eventId: string): Promise<EventRow | null> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("events")
      .select(`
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
            logo_image:logo_id(id, public_url, alt_text)
          ),
          series:event_series!events_series_id_fkey(
            id, 
            name,
            organization:organizations!event_series_organization_id_fkey(
              logo_image:logo_id(public_url)
            )
          ),
          logo_image:images!events_logo_id_fkey(id, public_url, alt_text),
          poster_image:images!events_poster_id_fkey(id, public_url, alt_text)
        `)
      .eq("id", eventId)
      .single();

    if (error || !data) return null;

    const row = data as any;
    return {
      ...row,
      organization: (() => {
        const leagueRow = Array.isArray(row.organization) ? row.organization[0] : row.organization;
        if (!leagueRow) return null;
        return {
          id: leagueRow.id,
          name: leagueRow.name,
          slug: leagueRow.slug,
          logo: leagueRow.logo_image ? { id: leagueRow.logo_image.id, public_url: leagueRow.logo_image.public_url, alt_text: leagueRow.logo_image.alt_text || undefined } : null,
        };
      })(),
      series: (() => {
        const seriesRow = Array.isArray(row.series) ? row.series[0] : row.series;
        if (!seriesRow) return null;
        const seriesOrg = Array.isArray(seriesRow.organization) ? seriesRow.organization[0] : seriesRow.organization;
        const seriesLogo = seriesOrg?.logo_image ? (Array.isArray(seriesOrg.logo_image) ? seriesOrg.logo_image[0] : seriesOrg.logo_image) : null;
        return {
          id: seriesRow.id,
          name: seriesRow.name,
          logo: seriesLogo ? { public_url: seriesLogo.public_url } : null,
        };
      })(),
      logo: row.logo_image ? { id: row.logo_image.id, public_url: row.logo_image.public_url, alt_text: row.logo_image.alt_text || undefined } : null,
      poster: row.poster_image ? { id: row.poster_image.id, public_url: row.poster_image.public_url, alt_text: row.poster_image.alt_text || undefined } : null,
    };
  };

  useEffect(() => {
    const supabase = createClient();
    console.log("Realtime: Initializing events subscription...");

    const handleRealtimeChange = async (eventId: string, isDelete: boolean) => {
      console.log(`Realtime: Processing update for event ${eventId} (isDelete: ${isDelete})`);
      if (isDelete) {
        mutate((current) => {
          if (!current) return [];
          return current.filter((e) => e.id !== eventId);
        }, false);
      } else {
        const updatedEvent = await fetchSingleEvent(eventId);
        if (updatedEvent) {
          mutate((current) => {
            if (!current) return [updatedEvent];
            const exists = current.some((e) => e.id === eventId);
            if (exists) {
              return current.map((e) => (e.id === eventId ? updatedEvent : e));
            } else {
              return [updatedEvent, ...current];
            }
          }, false);
        } else {
          mutate((current) => {
            if (!current) return [];
            return current.filter((e) => e.id !== eventId);
          }, false);
        }
      }
      
      // Also invalidate dropdowns so they re-fetch fresh options
      globalMutate("dropdown-event-options");
    };

    const channel = supabase
      .channel("admin-events-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "events" },
        (payload) => {
          console.log("Realtime: Change received on events table:", payload);
          const eventId = payload.eventType === "DELETE" ? payload.old?.id : payload.new?.id;
          if (eventId) {
            handleRealtimeChange(eventId, payload.eventType === "DELETE");
          }
        }
      )
      .subscribe((status, err) => {
        console.log(`Realtime: Subscription status is ${status}`, err || "");
      });

    return () => {
      console.log("Realtime: Cleaning up events subscription...");
      supabase.removeChannel(channel);
    };
  }, [mutate, globalMutate]);

  useEffect(() => {
    setHeaderActionsRoot(document.getElementById("admin-header-actions"));
  }, []);

  useEffect(() => {
    if (!sortDropdownOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(event.target as Node)) {
        setSortDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [sortDropdownOpen]);

  const openEditSheet = (eventRow: EventRow) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", eventRow.id);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const openAddSheet = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("add-event", "true");
    params.delete("view");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const sortColumns: Array<{ label: string; value: SortKey }> = [
    { label: "ID", value: "id" },
    { label: "Event Name", value: "event_name" },
    { label: "Slug", value: "slug" },
    { label: "Organization", value: "league_name" },
    { label: "Event Series", value: "series_name" },
    { label: "Venue", value: "venue_name" },
    { label: "City", value: "city" },
    { label: "Date", value: "date" },
    { label: "Status", value: "status" },
    { label: "Updated At", value: "updated_at" },
  ];

  const handleHeaderSort = (column: SortKey) => {
    if (sortBy === column) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(column);
      setSortAsc(true);
    }
    setSortDropdownOpen(false);
  };

  const getSortValue = (row: EventRow, key: SortKey): string | number => {
    if (key === "league_name") return row.organization?.name?.toLowerCase() || "";
    if (key === "series_name") return row.series?.name?.toLowerCase() || "";
    const value = row[key as keyof EventRow];
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return value.toLowerCase();
    if (typeof value === "number") return value;
    return String(value).toLowerCase();
  };

  const filtered = events.filter((e) => {
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return (
      e.id.toLowerCase().includes(q) ||
      e.event_name?.toLowerCase().includes(q) ||
      e.slug?.toLowerCase().includes(q) ||
      e.organization?.name?.toLowerCase().includes(q) ||
      e.series?.name?.toLowerCase().includes(q) ||
      e.city?.toLowerCase().includes(q)
    );
  });

  const sorted = [...filtered].sort((a, b) => {
    const aVal = getSortValue(a, sortBy);
    const bVal = getSortValue(b, sortBy);
    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });

  const totalPages = sorted.length ? Math.ceil(sorted.length / pageSize) : 1;
  const currentPage = Math.min(page, totalPages);
  const paginatedEvents = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  if (error) {
    return (
      <div className="w-full p-4 text-red-400">
        Error loading events: {error.message}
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
        >
          <span className="truncate">{sortColumns.find((opt) => opt.value === sortBy)?.label}</span>
          <span className="ml-4 flex items-center gap-2">
             <span className={`rounded border px-2 py-0.5 text-xs ${sortAsc ? "border-zinc-700 bg-zinc-800 text-zinc-200" : "border-zinc-700 bg-zinc-900 text-zinc-400"}`}>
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
                className={`w-full px-3 py-2 text-left text-sm hover:bg-zinc-800 ${sortBy === opt.value ? "bg-zinc-800 font-semibold text-red-500" : "text-zinc-200"}`}
                onClick={() => { setSortBy(opt.value); setSortDropdownOpen(false); setPage(1); }}
                type="button"
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <input
        type="text"
        value={filter}
        onChange={(e) => { setFilter(e.target.value); setPage(1); }}
        placeholder="Filter events..."
        className="min-w-[180px] rounded border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 focus:ring-red-600"
      />
      <button
        type="button"
        onClick={openAddSheet}
        className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-500"
      >
        Add Event
      </button>
    </div>
  );

  const renderSortIndicator = (column: SortKey) => {
    if (sortBy !== column) return <ArrowUpDown size={14} />;
    return sortAsc ? (
      <ArrowUp size={14} className="text-red-500" />
    ) : (
      <ArrowDown size={14} className="text-red-500" />
    );
  };

  const renderColumnLabelColor = (column: SortKey) => {
    if (sortBy === column) return "text-red-400";
    return "";
  };

  return (
    <div className="flex h-full w-full flex-col">
      {headerActionsRoot ? createPortal(headerActions, headerActionsRoot) : null}

      <div className="relative min-h-0 flex-1 overflow-auto border border-zinc-800 bg-zinc-900">
        <table className="w-full min-w-[1600px] table-fixed border-separate border-spacing-0 text-left text-xs">
          <thead className="bg-zinc-800 text-xs font-bold uppercase text-zinc-400">
            <tr>
              <th className="sticky left-0 top-0 z-50 min-w-[320px] w-[320px] cursor-pointer border-r border-zinc-600/50 bg-zinc-800 p-2.5 text-xs hover:text-white transition-colors" onClick={() => handleHeaderSort("event_name")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("event_name")}>Event</span>
                  {renderSortIndicator("event_name")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer border-r border-zinc-600/50 bg-zinc-800 p-2.5 text-xs hover:text-white transition-colors" onClick={() => handleHeaderSort("slug")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("slug")}>Slug</span>
                  {renderSortIndicator("slug")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[280px] w-[280px] cursor-pointer border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("league_name")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("league_name")}>Organization</span>
                  {renderSortIndicator("league_name")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[280px] w-[280px] cursor-pointer border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("series_name")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("series_name")}>Event Series</span>
                  {renderSortIndicator("series_name")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("venue_name")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("venue_name")}>Venue</span>
                  {renderSortIndicator("venue_name")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[130px] w-[130px] cursor-pointer border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("city")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("city")}>City</span>
                  {renderSortIndicator("city")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[140px] w-[140px] cursor-pointer border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("date")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("date")}>Date</span>
                  {renderSortIndicator("date")}
                </div>
              </th>
              <th className="sticky right-0 top-0 z-50 min-w-[120px] w-[120px] cursor-pointer border-l border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("status")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("status")}>Status</span>
                  {renderSortIndicator("status")}
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {isLoading
              ? Array.from({ length: 20 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10">
                    <td className="sticky left-0 z-30 p-0"><div className="absolute inset-0 border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 flex items-center gap-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800"><Skeleton className="h-8 w-8 rounded-full bg-zinc-800" /><Skeleton className="h-4 w-40 bg-zinc-800" /></div></td>
                    <td colSpan={7} className="group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800"><Skeleton className="h-4 w-full bg-zinc-800/30" /></td>
                  </tr>
                ))
              : paginatedEvents.map((e) => (
                  <tr key={e.id} className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50">
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-zinc-600/50 px-3 py-2 text-xs text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {e.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image src={e.logo.public_url} alt="" fill className="object-cover" />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
                            <span className="text-[10px] font-semibold text-zinc-500 uppercase">{(e.event_name || "E").charAt(0)}</span>
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-red-500 focus-visible:text-red-500"
                            onClick={() => openEditSheet(e)}
                            title={e.event_name || "Event"}
                          >
                            {e.event_name || <span className="text-zinc-500">—</span>}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light text-zinc-500">
                            {e.id}
                          </div>
                        </div>
                        {e.slug && (
                          <Link
                            href={`/events/${e.slug}`}
                            target="_blank"
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 opacity-0 group-hover:opacity-100 hover:bg-zinc-700 hover:text-zinc-300 transition-all focus:opacity-100"
                            aria-label={`Open public page for ${e.event_name || "event"}`}
                            title="Open public event page in new tab"
                          >
                            <ExternalLink size={13} />
                          </Link>
                        )}
                      </div>
                    </td>
                    <td className="relative z-0 p-0 px-3 text-xs text-zinc-300 font-mono text-[10px] border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">{e.slug || <span className="text-zinc-500 font-sans">—</span>}</td>
                    <td className="relative z-0 p-0 min-w-[280px] w-[280px]">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 text-xs text-zinc-300 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {e.organization?.logo?.public_url ? (
                          <div className="relative h-8 w-8 rounded-full overflow-hidden shrink-0 border border-zinc-700 bg-zinc-800">
                            <Image src={e.organization.logo.public_url} alt="" fill className="object-cover" />
                          </div>
                        ) : (
                          <div className="relative h-8 w-8 rounded-full overflow-hidden shrink-0 border border-zinc-700 bg-zinc-900 flex items-center justify-center text-[10px] font-semibold text-zinc-500 uppercase">
                            {(e.organization?.name || "O").charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          {e.organization ? (
                              <Link 
                                href={`?edit-organization=${e.organization.id}&name=${encodeURIComponent(e.organization.name || "")}`}
                                className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-red-500 focus-visible:text-red-500"
                                title={e.organization.name || "Organization"}
                              >
                                {e.organization.name}
                              </Link>
                          ) : (
                            <span className="text-zinc-500">—</span>
                          )}
                          {e.organization && (
                            <div className="truncate text-[9px] font-mono font-light text-zinc-500">
                              {e.organization.id}
                            </div>
                          )}
                        </div>
                        {e.organization ? (
                          e.organization.slug ? (
                            <Link
                              href={`/leagues/${e.organization.slug}`}
                              target="_blank"
                              className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 opacity-0 group-hover:opacity-100 hover:bg-zinc-700 hover:text-zinc-300 transition-all focus:opacity-100"
                              aria-label={`Open public page for ${e.organization.name || "organization"}`}
                              title="Open public organization page in new tab"
                            >
                              <ExternalLink size={13} />
                            </Link>
                          ) : (
                            <span
                              className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-700/50 opacity-0 group-hover:opacity-100 transition-all"
                              aria-hidden="true"
                            >
                              <ExternalLink size={13} />
                            </span>
                          )
                        ) : null}
                      </div>
                    </td>
                    <td className="relative z-0 p-0 px-3 text-xs text-zinc-300 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {e.series ? (
                         <div className="flex items-center gap-2 group/series">
                           {e.series.logo?.public_url ? (
                             <div className="relative h-8 w-8 rounded-full overflow-hidden shrink-0 border border-zinc-700 bg-zinc-800">
                               <Image src={e.series.logo.public_url} alt="" fill className="object-cover" />
                             </div>
                           ) : (
                             <div className="relative h-8 w-8 rounded-full overflow-hidden shrink-0 border border-zinc-700 bg-zinc-900 flex items-center justify-center text-[10px] font-semibold text-zinc-500 uppercase">
                               {(e.series.name || "S").charAt(0)}
                             </div>
                           )}
                           <div className="min-w-0 flex-1">
                             <Link 
                               href={`?edit-series=${e.series.id}`} 
                               className="block truncate text-sm font-medium underline-offset-2 hover:underline hover:text-red-500 transition-colors"
                             >
                               {e.series.name}
                             </Link>
                             <div className="truncate text-[9px] font-mono font-light text-zinc-500">
                               {e.series.id}
                             </div>
                           </div>
                         </div>
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </td>
                    <td className="relative z-0 p-0 px-3 text-xs text-zinc-300 border-r border-zinc-600/50 truncate group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">{e.venue_name || <span className="text-zinc-500">—</span>}</td>
                    <td className="relative z-0 p-0 px-3 text-xs text-zinc-300 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">{e.city || <span className="text-zinc-500">—</span>}</td>
                    <td className="relative z-0 p-0 px-3 text-xs text-zinc-300 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {e.date ? formatHumanReadableDate(e.date) : <span className="text-zinc-500">—</span>}
                    </td>
                    <td className="sticky right-0 z-30 min-w-[120px] w-[120px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 border-l border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        <span className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                          e.status === "published" ? "bg-green-500/20 text-green-400 border border-green-500/30" :
                          e.status === "draft" ? "bg-zinc-700/30 text-zinc-400 border border-zinc-600/30" :
                          "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                        }`}>
                          {e.status}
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
        onPageSizeChange={(nextSize) => { setPageSize(nextSize); setPage(1); }}
      />
    </div>
  );
}
