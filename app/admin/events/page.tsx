"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import useSWR, { useSWRConfig } from "swr";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import { LoadingState } from "@/components/ui/loading-state";
import { CornerDownRight, EyeOff, Eye } from "lucide-react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ExternalLink,
  Layers,
  Sparkles,
} from "@/components/ui/icons";
import { PosterEventGeneratorModal } from "@/components/admin/modals/poster-event-generator-modal";

type EventOrganizerSummary = {
  id: string;
  name: string | null;
  slug: string | null;
  is_primary?: boolean;
  sort_order?: number;
  logo?: {
    id: string;
    public_url: string;
    alt_text?: string;
  } | null;
};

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
  year: number | null;

  parent_event_id: string | null;
  logo_id: string | null;
  poster_id: string | null;
  created_at?: string;
  updated_at?: string;
  organization?: EventOrganizerSummary | null;
  organizers?: EventOrganizerSummary[];
  series?: {
    id: string;
    name: string | null;
    logo?: { public_url: string } | null;
  } | null;
  parent_event?: {
    id: string;
    name: string | null;
    logo?: { public_url: string } | null;
  } | null;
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
  is_series_root?: boolean;
};

type SortKey =
  keyof EventRow | "league_name" | "series_name" | "parent_event_name" | "year";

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

const EVENT_ROW_SELECT = `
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
  year,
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
  event_organizations(
    organization_id,
    is_primary,
    sort_order,
    organization:organizations(
      id,
      name,
      slug,
      logo_image:logo_id(id, public_url, alt_text)
    )
  ),
  series:series_id(
    id,
    event_name,
    logo_image:images!events_logo_id_fkey(public_url)
  ),
  parent_event:parent_event_id(
    id,
    event_name,
    logo_image:images!events_logo_id_fkey(public_url)
  ),
  logo_image:images!events_logo_id_fkey(id, public_url, alt_text),
  poster_image:images!events_poster_id_fkey(id, public_url, alt_text),
  child_series_events:events!series_id(count)
`;

function mapOrgSummary(
  leagueRow: any,
  meta?: { is_primary?: boolean; sort_order?: number }
): EventOrganizerSummary | null {
  const row = Array.isArray(leagueRow) ? leagueRow[0] : leagueRow;
  if (!row) return null;
  const logoImg = Array.isArray(row.logo_image) ? row.logo_image[0] : row.logo_image;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    ...(meta ? { is_primary: Boolean(meta.is_primary), sort_order: meta.sort_order ?? 0 } : {}),
    logo: logoImg
      ? {
          id: logoImg.id,
          public_url: logoImg.public_url,
          alt_text: logoImg.alt_text || undefined,
        }
      : null,
  };
}

function mapEventRow(row: any): EventRow {
  const fallbackOrg = mapOrgSummary(row.organization, { is_primary: true, sort_order: 0 });
  const junctionOrgs: EventOrganizerSummary[] = Array.isArray(row.event_organizations)
    ? [...row.event_organizations]
        .sort((a: any, b: any) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0) || (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((eo: any) =>
          mapOrgSummary(eo.organization, {
            is_primary: eo.is_primary,
            sort_order: eo.sort_order,
          })
        )
        .filter((item): item is EventOrganizerSummary => Boolean(item))
    : [];

  const organizers = junctionOrgs.length > 0 ? junctionOrgs : (fallbackOrg ? [fallbackOrg] : []);

  return {
    ...row,
    is_series_root:
      Array.isArray(row.child_series_events) && row.child_series_events.length > 0
        ? row.child_series_events[0].count > 0
        : false,
    organization: fallbackOrg || organizers[0] || null,
    organizers,
    series: (() => {
      const seriesRow = Array.isArray(row.series) ? row.series[0] : row.series;
      if (!seriesRow) return null;
      const seriesLogo = seriesRow.logo_image
        ? Array.isArray(seriesRow.logo_image)
          ? seriesRow.logo_image[0]
          : seriesRow.logo_image
        : null;
      return {
        id: seriesRow.id,
        name: seriesRow.event_name,
        logo: seriesLogo ? { public_url: seriesLogo.public_url } : null,
      };
    })(),
    parent_event: (() => {
      const parentEventRow = Array.isArray(row.parent_event)
        ? row.parent_event[0]
        : row.parent_event;
      if (!parentEventRow) return null;
      const parentEventLogo = parentEventRow.logo_image
        ? Array.isArray(parentEventRow.logo_image)
          ? parentEventRow.logo_image[0]
          : parentEventRow.logo_image
        : null;
      return {
        id: parentEventRow.id,
        name: parentEventRow.event_name,
        logo: parentEventLogo ? { public_url: parentEventLogo.public_url } : null,
      };
    })(),
    logo: row.logo_image
      ? {
          id: row.logo_image.id,
          public_url: row.logo_image.public_url,
          alt_text: row.logo_image.alt_text || undefined,
        }
      : null,
    poster: row.poster_image
      ? {
          id: row.poster_image.id,
          public_url: row.poster_image.public_url,
          alt_text: row.poster_image.alt_text || undefined,
        }
      : null,
  };
}

export default function AdminEventsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const leagueFromUrl = searchParams.get("league") || "all";
  const [leagueFilter, setLeagueFilter] = useState<string>(leagueFromUrl);
  const [leagueDropdownOpen, setLeagueDropdownOpen] = useState(false);
  const [leagueSearch, setLeagueSearch] = useState("");
  const leagueDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("date");
  const [sortAsc, setSortAsc] = useState(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  const [hideChildEvents, setHideChildEvents] = useState(false);
  const [isPosterModalOpen, setIsPosterModalOpen] = useState(false);
  const pageSizeOptions = [50, 100, 200];

  const fetchEvents = async (): Promise<EventRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("events")
      .select(EVENT_ROW_SELECT)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message || "Unable to fetch events.");

    return (data || []).map(mapEventRow);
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

  const { mutate: globalMutate } = useSWRConfig();

  const fetchSingleEvent = async (
    eventId: string,
  ): Promise<EventRow | null> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("events")
      .select(EVENT_ROW_SELECT)
      .eq("id", eventId)
      .single();

    if (error || !data) return null;

    return mapEventRow(data);
  };

  useEffect(() => {
    const supabase = createClient();
    console.log("Realtime: Initializing events subscription...");

    const handleRealtimeChange = async (eventId: string, isDelete: boolean) => {
      console.log(
        `Realtime: Processing update for event ${eventId} (isDelete: ${isDelete})`,
      );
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
      .channel(`admin-events-realtime-${Math.random()}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "events" },
        (payload) => {
          console.log("Realtime: Change received on events table:", payload);
          const eventId =
            payload.eventType === "DELETE" ? payload.old?.id : payload.new?.id;
          if (eventId) {
            handleRealtimeChange(eventId, payload.eventType === "DELETE");
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "event_organizations" },
        (payload) => {
          const eventId =
            payload.eventType === "DELETE"
              ? payload.old?.event_id
              : payload.new?.event_id;
          if (eventId) {
            handleRealtimeChange(eventId, false);
          }
        },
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
    const l = searchParams.get("league") || "all";
    setLeagueFilter(l);
  }, [searchParams]);

  useEffect(() => {
    if (!sortDropdownOpen && !leagueDropdownOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        sortDropdownRef.current &&
        !sortDropdownRef.current.contains(event.target as Node)
      ) {
        setSortDropdownOpen(false);
      }
      if (
        leagueDropdownRef.current &&
        !leagueDropdownRef.current.contains(event.target as Node)
      ) {
        setLeagueDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [sortDropdownOpen, leagueDropdownOpen]);

  const handleLeagueSelect = (leagueId: string) => {
    setLeagueFilter(leagueId);
    setLeagueDropdownOpen(false);
    setPage(1);
    const params = new URLSearchParams(searchParams.toString());
    if (leagueId !== "all") {
      params.set("league", leagueId);
    } else {
      params.delete("league");
    }
    router.replace(`${pathname}${params.toString() ? `?${params.toString()}` : ""}`, { scroll: false });
  };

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
    { label: "Parent Event", value: "parent_event_name" },
    { label: "Venue", value: "venue_name" },
    { label: "City", value: "city" },
    { label: "Date", value: "date" },
    { label: "Year", value: "year" },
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
    if (key === "league_name") {
      if (row.organizers && row.organizers.length > 0) {
        return row.organizers
          .map((o) => o.name || "")
          .filter(Boolean)
          .join(" × ")
          .toLowerCase();
      }
      return row.organization?.name?.toLowerCase() || "";
    }
    if (key === "series_name") return row.series?.name?.toLowerCase() || "";
    if (key === "parent_event_name")
      return row.parent_event?.name?.toLowerCase() || "";
    const value = row[key as keyof EventRow];
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return value.toLowerCase();
    if (typeof value === "number") return value;
    return String(value).toLowerCase();
  };

  const eventOrgMap = useMemo(() => {
    const map = new Map<string, EventOrganizerSummary[]>();
    events.forEach((e) => {
      if (e.organizers && e.organizers.length > 0) {
        map.set(e.id, e.organizers);
      } else if (e.organization?.id) {
        map.set(e.id, [e.organization]);
      }
    });
    return map;
  }, [events]);

  const getEventOrgs = useCallback(
    (e: EventRow): EventOrganizerSummary[] => {
      if (e.organizers && e.organizers.length > 0) {
        return e.organizers;
      }
      if (e.organization?.id) {
        return [e.organization];
      }
      if (e.organization_id) {
        return [
          {
            id: e.organization_id,
            name: "Unnamed League",
            slug: null,
            logo: null,
          },
        ];
      }
      if (e.parent_event_id && eventOrgMap.has(e.parent_event_id)) {
        return eventOrgMap.get(e.parent_event_id)!;
      }
      return [];
    },
    [eventOrgMap],
  );

  const { leagueOptions, unassignedCount } = useMemo(() => {
    const leagues = new Map<
      string,
      { id: string; name: string; logoUrl: string | null; count: number }
    >();
    let unassigned = 0;

    events.forEach((e) => {
      const orgs = getEventOrgs(e);
      if (orgs.length === 0) {
        unassigned++;
        return;
      }
      for (const org of orgs) {
        const existing = leagues.get(org.id);
        if (existing) {
          existing.count += 1;
        } else {
          leagues.set(org.id, {
            id: org.id,
            name: org.name || "Unnamed League",
            logoUrl: org.logo?.public_url || null,
            count: 1,
          });
        }
      }
    });

    const sorted = Array.from(leagues.values()).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name),
    );

    return { leagueOptions: sorted, unassignedCount: unassigned };
  }, [events, getEventOrgs]);

  const filteredLeagueOptions = useMemo(() => {
    if (!leagueSearch.trim()) return leagueOptions;
    const q = leagueSearch.toLowerCase();
    return leagueOptions.filter((l) => l.name.toLowerCase().includes(q));
  }, [leagueOptions, leagueSearch]);

  const selectedLeagueLabel = useMemo(() => {
    if (leagueFilter === "all") return "All Leagues";
    if (leagueFilter === "unassigned") return "No League";
    const found = leagueOptions.find((l) => l.id === leagueFilter);
    return found ? found.name : "League Filter";
  }, [leagueFilter, leagueOptions]);

  const filtered = events.filter((e) => {
    const orgs = getEventOrgs(e);
    if (leagueFilter === "unassigned") {
      if (orgs.length > 0) return false;
    } else if (leagueFilter !== "all") {
      if (!orgs.some((o) => o.id === leagueFilter)) return false;
    }

    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return (
      e.id.toLowerCase().includes(q) ||
      e.event_name?.toLowerCase().includes(q) ||
      e.slug?.toLowerCase().includes(q) ||
      orgs.some(
        (o) =>
          o.name?.toLowerCase().includes(q) || o.id.toLowerCase().includes(q),
      ) ||
      e.series?.name?.toLowerCase().includes(q) ||
      e.parent_event?.name?.toLowerCase().includes(q) ||
      e.city?.toLowerCase().includes(q)
    );
  });

  const groupedAndSorted = useMemo(() => {
    // 1. Group events
    const groups: Record<string, EventRow[]> = {};
    filtered.forEach((e) => {
      const groupId = e.parent_event_id || e.id;
      if (!groups[groupId]) groups[groupId] = [];
      groups[groupId].push(e);
    });

    // 2. Calculate group sort values
    const groupSortValues: Record<string, string | number> = {};
    for (const [groupId, groupEvents] of Object.entries(groups)) {
      if (sortBy === "date") {
        let earliest = "9999-12-31";
        let hasDate = false;
        for (const ge of groupEvents) {
          if (ge.date) {
            hasDate = true;
            if (ge.date < earliest) earliest = ge.date;
          }
        }
        if (!hasDate) earliest = sortAsc ? "9999-12-31" : "";
        groupSortValues[groupId] = earliest;
      } else {
        const parentEvent =
          groupEvents.find((ge) => ge.id === groupId) || groupEvents[0];
        groupSortValues[groupId] = getSortValue(parentEvent, sortBy);
      }
    }

    // 3. Sort groups
    const sortedGroupIds = Object.keys(groups).sort((a, b) => {
      const aVal = groupSortValues[a];
      const bVal = groupSortValues[b];
      if (aVal < bVal) return sortAsc ? -1 : 1;
      if (aVal > bVal) return sortAsc ? 1 : -1;
      return 0;
    });

    return { groups, sortedGroupIds };
  }, [filtered, sortBy, sortAsc]);

  const totalPages = groupedAndSorted.sortedGroupIds.length
    ? Math.ceil(groupedAndSorted.sortedGroupIds.length / pageSize)
    : 1;
  const currentPage = Math.min(page, totalPages);

  const paginatedEvents = useMemo(() => {
    const { groups, sortedGroupIds } = groupedAndSorted;
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const pageGroupIds = sortedGroupIds.slice(startIndex, endIndex);

    const pageEvents: EventRow[] = [];
    for (const groupId of pageGroupIds) {
      const groupEvents = [...groups[groupId]];

      // Intra-group sort: Parent first, then children sorted
      groupEvents.sort((a, b) => {
        if (a.id === groupId) return -1;
        if (b.id === groupId) return 1;

        const aVal = getSortValue(a, sortBy);
        const bVal = getSortValue(b, sortBy);
        if (aVal < bVal) return sortAsc ? -1 : 1;
        if (aVal > bVal) return sortAsc ? 1 : -1;
        return 0;
      });

      pageEvents.push(
        ...groupEvents.filter((e) => !(hideChildEvents && e.parent_event_id)),
      );
    }
    return pageEvents;
  }, [
    groupedAndSorted,
    currentPage,
    pageSize,
    sortBy,
    sortAsc,
    hideChildEvents,
  ]);

  const totalRecords = filtered.length;
  const totalEvents = groupedAndSorted.sortedGroupIds.length;
  const totalSeries = useMemo(() => {
    const seriesSet = new Set<string>();
    filtered.forEach((e) => {
      if (e.is_series_root) seriesSet.add(e.id);
      if (e.series_id) seriesSet.add(e.series_id);
    });
    return seriesSet.size;
  }, [filtered]);

  if (error) {
    return (
      <div className="w-full p-4 text-neutral-400">
        Error loading events: {error.message}
      </div>
    );
  }

  const headerActions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <div className="relative" ref={leagueDropdownRef}>
        <button
          type="button"
          className={`flex min-w-[170px] max-w-[240px] items-center justify-between rounded-none border text-sm px-3 py-1.5 hover:bg-neutral-800 transition-colors ${
            leagueFilter !== "all"
              ? "border-purple-700/70 bg-purple-950/30 text-purple-200"
              : "border-neutral-700 bg-neutral-900 text-neutral-200"
          }`}
          onClick={() => {
            setLeagueDropdownOpen((open) => !open);
            setSortDropdownOpen(false);
          }}
        >
          <span className="truncate">{selectedLeagueLabel}</span>
          <ChevronDown size={16} className="ml-2 shrink-0 text-neutral-400" />
        </button>

        {leagueDropdownOpen && (
          <div className="absolute right-0 z-50 mt-1 w-64 max-h-80 overflow-y-auto rounded-none border border-neutral-700 bg-neutral-900 shadow-2xl">
            <div className="sticky top-0 z-10 border-b border-neutral-800 bg-neutral-900 p-1.5">
              <input
                type="text"
                value={leagueSearch}
                onChange={(e) => setLeagueSearch(e.target.value)}
                placeholder="Search leagues..."
                className="w-full rounded-none border border-neutral-800 bg-black px-2.5 py-1 text-xs text-neutral-200 placeholder:text-neutral-500 focus:border-neutral-600 focus:outline-none"
                autoFocus
              />
            </div>

            <button
              type="button"
              className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-neutral-800 ${
                leagueFilter === "all"
                  ? "bg-neutral-800 font-semibold text-white"
                  : "text-neutral-200"
              }`}
              onClick={() => handleLeagueSelect("all")}
            >
              <span className="truncate">All Leagues</span>
              <span className="text-[11px] font-mono text-neutral-500 shrink-0">
                {events.length}
              </span>
            </button>

            {filteredLeagueOptions.map((league) => (
              <button
                key={league.id}
                type="button"
                className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-neutral-800 ${
                  leagueFilter === league.id
                    ? "bg-neutral-800 font-semibold text-white"
                    : "text-neutral-300"
                }`}
                onClick={() => handleLeagueSelect(league.id)}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {league.logoUrl ? (
                    <span className="relative h-4 w-4 shrink-0 overflow-hidden border border-neutral-700 bg-neutral-950">
                      <Image
                        src={league.logoUrl}
                        alt=""
                        fill
                        className="object-cover"
                      />
                    </span>
                  ) : (
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center border border-neutral-700 bg-neutral-950 text-[9px] font-mono uppercase text-neutral-500">
                      {league.name.charAt(0)}
                    </span>
                  )}
                  <span className="truncate">{league.name}</span>
                </span>
                <span className="text-[11px] font-mono text-neutral-500 shrink-0">
                  {league.count}
                </span>
              </button>
            ))}

            {unassignedCount > 0 && (
              <button
                type="button"
                className={`flex w-full items-center justify-between gap-2 border-t border-neutral-800 px-3 py-2 text-left text-sm hover:bg-neutral-800 ${
                  leagueFilter === "unassigned"
                    ? "bg-neutral-800 font-semibold text-white"
                    : "text-neutral-400"
                }`}
                onClick={() => handleLeagueSelect("unassigned")}
              >
                <span className="truncate">No League</span>
                <span className="text-[11px] font-mono text-neutral-500 shrink-0">
                  {unassignedCount}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="relative" ref={sortDropdownRef}>
        <button
          type="button"
          className="flex min-w-[220px] items-center justify-between rounded-none border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm text-neutral-200 hover:bg-neutral-800"
          onClick={() => setSortDropdownOpen((open) => !open)}
        >
          <span className="truncate">
            {sortColumns.find((opt) => opt.value === sortBy)?.label}
          </span>
          <span className="ml-4 flex items-center gap-2">
            <span
              className={`rounded-none border px-2 py-0.5 text-xs ${sortAsc ? "border-neutral-700 bg-neutral-800 text-neutral-200" : "border-neutral-700 bg-neutral-900 text-neutral-400"}`}
            >
              {sortAsc ? "Asc" : "Desc"}
            </span>
            <ChevronDown size={16} />
          </span>
        </button>
        {sortDropdownOpen && (
          <div className="absolute right-0 z-50 mt-1 w-full rounded-none border border-neutral-700 bg-neutral-900">
            {sortColumns.map((opt) => (
              <button
                key={opt.value}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-neutral-800 ${sortBy === opt.value ? "bg-neutral-800 font-semibold text-neutral-300" : "text-neutral-200"}`}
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
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={() => {
          setHideChildEvents(!hideChildEvents);
          setPage(1);
        }}
        className={`flex h-8 w-8 items-center justify-center rounded-none border transition-colors ${
          hideChildEvents
            ? "border-neutral-500 bg-neutral-800 text-white"
            : "border-neutral-700 bg-neutral-900 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
        }`}
        title={hideChildEvents ? "Show child events" : "Hide child events"}
      >
        {hideChildEvents ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
      <input
        type="text"
        value={filter}
        onChange={(e) => {
          setFilter(e.target.value);
          setPage(1);
        }}
        placeholder="Filter events..."
        className="min-w-[180px] rounded-none border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm text-neutral-200 focus:outline-none"
      />
      <button
        type="button"
        onClick={() => setIsPosterModalOpen(true)}
        className="flex items-center gap-1.5 rounded-none border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm font-medium text-neutral-200 hover:bg-neutral-800 hover:border-neutral-500 transition-colors"
      >
        Generate from Poster
      </button>
      <button
        type="button"
        onClick={openAddSheet}
        className="rounded-none bg-white text-black px-3 py-1.5 text-sm font-semibold  hover:bg-neutral-200"
      >
        Add Event
      </button>
    </div>
  );

  const renderSortIndicator = (column: SortKey) => {
    if (sortBy !== column) return <ArrowUpDown size={14} />;
    return sortAsc ? (
      <ArrowUp size={14} className="text-neutral-300" />
    ) : (
      <ArrowDown size={14} className="text-neutral-300" />
    );
  };

  const renderColumnLabelColor = (column: SortKey) => {
    if (sortBy === column) return "text-neutral-400";
    return "";
  };

  return (
    <div className="flex h-full w-full flex-col">
      {headerActionsRoot
        ? createPortal(headerActions, headerActionsRoot)
        : null}

      {isLoading ? (
        <div className="flex flex-1 items-center justify-center bg-neutral-900 border border-neutral-800 min-h-[300px]">
          <LoadingState message="Loading Data..." />
        </div>
      ) : (
        <>
          <div className="relative min-h-0 flex-1 overflow-auto border border-neutral-800 bg-neutral-900">
            <table className="w-full min-w-[1600px] table-fixed border-separate border-spacing-0 text-left text-xs">
              <thead className="bg-neutral-800 text-xs font-bold uppercase text-neutral-400">
                <tr>
                  <th
                    className="sticky left-0 top-0 z-50 min-w-[320px] w-[320px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 text-xs hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("event_name")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("event_name")}>
                        Event
                      </span>
                      {renderSortIndicator("event_name")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 text-xs hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("slug")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("slug")}>
                        Slug
                      </span>
                      {renderSortIndicator("slug")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[280px] w-[280px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("league_name")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("league_name")}>
                        Organization
                      </span>
                      {renderSortIndicator("league_name")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[280px] w-[280px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("series_name")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("series_name")}>
                        Event Series
                      </span>
                      {renderSortIndicator("series_name")}
                    </div>
                  </th>

                  <th
                    className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("venue_name")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("venue_name")}>
                        Venue
                      </span>
                      {renderSortIndicator("venue_name")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[130px] w-[130px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("city")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("city")}>
                        City
                      </span>
                      {renderSortIndicator("city")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[140px] w-[140px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("date")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("date")}>
                        Date
                      </span>
                      {renderSortIndicator("date")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[100px] w-[100px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("year")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("year")}>
                        Year
                      </span>
                      {renderSortIndicator("year")}
                    </div>
                  </th>
                  <th
                    className="sticky right-0 top-0 z-50 min-w-[120px] w-[120px] cursor-pointer border-l border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("status")}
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
              <tbody className="divide-y divide-neutral-800">
                {paginatedEvents.map((e) => (
                  <tr
                    key={e.id}
                    className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10 hover:bg-neutral-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div
                        className={`absolute inset-0 flex items-center gap-2 border-r border-neutral-600/50 px-3 py-2 text-xs text-neutral-200 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 ${e.parent_event_id ? "pl-8" : ""}`}
                      >
                        {e.parent_event_id && (
                          <div className="text-neutral-500 mr-1 flex items-center justify-center shrink-0 w-3">
                            <CornerDownRight size={14} />
                          </div>
                        )}
                        {e.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-none border border-neutral-700 bg-neutral-800">
                            <Image
                              src={e.logo.public_url}
                              alt=""
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-none border border-neutral-700 bg-neutral-900">
                            <span className="text-[10px] font-semibold text-neutral-500 uppercase">
                              {(e.event_name || "E").charAt(0)}
                            </span>
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                            onClick={() => openEditSheet(e)}
                            title={e.event_name || "Event"}
                          >
                            {e.event_name || (
                              <span className="text-neutral-500">—</span>
                            )}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light text-neutral-500">
                            {e.id}
                          </div>
                        </div>
                        {e.slug && (
                          <Link
                            href={`/events/${e.slug}`}
                            target="_blank"
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100"
                            aria-label={`Open public page for ${e.event_name || "event"}`}
                            title="Open public event page in new tab"
                          >
                            <ExternalLink size={13} />
                          </Link>
                        )}
                      </div>
                    </td>
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 font-mono text-[10px] border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {e.slug || (
                        <span className="text-neutral-500 font-sans">—</span>
                      )}
                    </td>
                    <td className="relative z-0 p-0 min-w-[280px] w-[280px]">
                      {(() => {
                        const cellOrgs = e.organizers && e.organizers.length > 0
                          ? e.organizers
                          : e.organization
                            ? [e.organization]
                            : [];
                        const leadOrg = cellOrgs[0] || null;
                        const isCollab = cellOrgs.length > 1;
                        const hasExplicitLead = isCollab && cellOrgs.some((o) => o.is_primary);
                        return (
                          <div className="absolute inset-0 flex items-center gap-2 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                            {isCollab ? (
                              <div className="flex -space-x-2 shrink-0 items-center">
                                {cellOrgs.slice(0, 2).map((orgItem) => (
                                  <div
                                    key={orgItem.id}
                                    className="relative h-7 w-7 rounded-none overflow-hidden shrink-0 border border-neutral-700 bg-neutral-900 flex items-center justify-center text-[10px] font-semibold text-neutral-400 uppercase"
                                  >
                                    {orgItem.logo?.public_url ? (
                                      <Image
                                        src={orgItem.logo.public_url}
                                        alt=""
                                        fill
                                        className="object-cover"
                                      />
                                    ) : (
                                      (orgItem.name || "O").charAt(0)
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : leadOrg?.logo?.public_url ? (
                              <div className="relative h-8 w-8 rounded-none overflow-hidden shrink-0 border border-neutral-700 bg-neutral-800">
                                <Image
                                  src={leadOrg.logo.public_url}
                                  alt=""
                                  fill
                                  className="object-cover"
                                />
                              </div>
                            ) : (
                              <div className="relative h-8 w-8 rounded-none overflow-hidden shrink-0 border border-neutral-700 bg-neutral-900 flex items-center justify-center text-[10px] font-semibold text-neutral-500 uppercase">
                                {(leadOrg?.name || "O").charAt(0)}
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              {cellOrgs.length > 0 ? (
                                <div className="flex items-center gap-1 truncate text-sm font-medium">
                                  {cellOrgs.map((orgItem, idx) => (
                                    <span key={orgItem.id} className="inline-flex items-center min-w-0">
                                      {idx > 0 && (
                                        <span className="mx-1 text-[10px] font-mono text-neutral-500 shrink-0">
                                          ×
                                        </span>
                                      )}
                                      <Link
                                        href={`?edit-organization=${orgItem.id}&name=${encodeURIComponent(orgItem.name || "")}`}
                                        className="truncate underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                                        title={orgItem.name || "Organization"}
                                      >
                                        {orgItem.name || orgItem.id}
                                      </Link>
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-neutral-500">—</span>
                              )}

                              {cellOrgs.length > 0 && (
                                <div className="flex items-center gap-1.5 truncate text-[9px] font-mono font-light text-neutral-500">
                                  <span className="truncate">
                                    {cellOrgs.map((o) => o.id).join(" · ")}
                                  </span>
                                  {isCollab && (
                                    <span className="shrink-0 border border-neutral-800 bg-neutral-950 px-1 py-0 text-[8px] uppercase text-neutral-400">
                                      {hasExplicitLead ? "Lead" : "Equal"}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            {leadOrg ? (
                              leadOrg.slug ? (
                                <Link
                                  href={`/leagues/${leadOrg.slug}`}
                                  target="_blank"
                                  className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100"
                                  aria-label={`Open public page for ${leadOrg.name || "organization"}`}
                                  title="Open public organization page in new tab"
                                >
                                  <ExternalLink size={13} />
                                </Link>
                              ) : (
                                <span
                                  className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-700/50 opacity-0 group-hover:opacity-100 transition-all"
                                  aria-hidden="true"
                                >
                                  <ExternalLink size={13} />
                                </span>
                              )
                            ) : null}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {e.series ? (
                        <div className="flex items-center gap-2 group/series">
                          {e.series.logo?.public_url ? (
                            <div className="relative h-8 w-8 rounded-none overflow-hidden shrink-0 border border-neutral-700 bg-neutral-800">
                              <Image
                                src={e.series.logo.public_url}
                                alt=""
                                fill
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="relative h-8 w-8 rounded-none overflow-hidden shrink-0 border border-neutral-700 bg-neutral-900 flex items-center justify-center text-[10px] font-semibold text-neutral-500 uppercase">
                              {(e.series.name || "S").charAt(0)}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`?edit-event=${e.series.id}`}
                              className="block truncate text-sm font-medium underline-offset-2 hover:underline hover:text-neutral-300 transition-colors"
                            >
                              {e.series.name}
                            </Link>
                            <div className="truncate text-[9px] font-mono font-light text-neutral-500">
                              {e.series.id}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <span className="text-neutral-500">—</span>
                      )}
                    </td>

                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 truncate group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {e.venue_name || (
                        <span className="text-neutral-500">—</span>
                      )}
                    </td>
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {e.city || <span className="text-neutral-500">—</span>}
                    </td>
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {e.date ? (
                        formatHumanReadableDate(e.date)
                      ) : (
                        <span className="text-neutral-500">—</span>
                      )}
                    </td>
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {e.year || <span className="text-neutral-500">—</span>}
                    </td>
                    <td className="sticky right-0 z-30 min-w-[120px] w-[120px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 border-l border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-widest ${
                            e.status === "published"
                              ? "bg-green-950/30 text-green-500 border border-green-900/50 -[0_0_10px_rgba(34,197,94,0.1)]"
                              : e.status === "draft"
                                ? "bg-neutral-900 text-neutral-500 border border-neutral-800"
                                : "bg-amber-950/30 text-amber-500 border border-amber-900/50"
                          }`}
                        >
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
            totalItems={groupedAndSorted.sortedGroupIds.length}
            customDetails={
              <>
                <span>{totalRecords} records</span>
                <span className="mx-1.5">·</span>
                <span>{totalEvents} events</span>
                <span className="mx-1.5">·</span>
                <span>{totalSeries} series</span>
              </>
            }
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </>
      )}

      <PosterEventGeneratorModal
        isOpen={isPosterModalOpen}
        onClose={() => setIsPosterModalOpen(false)}
        onSuccess={() => {
          mutate();
        }}
      />
    </div>
  );
}
