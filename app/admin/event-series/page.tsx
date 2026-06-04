"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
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
} from "lucide-react";

type EventSeriesRow = {
  id: string;
  organization_id: string | null;
  name: string;
  slug: string | null;
  status: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  organization?: {
    id: string;
    name: string | null;
    slug: string | null;
    logo?: {
        public_url: string;
        alt_text?: string;
    } | null;
  } | null;
  logo?: {
    public_url: string;
    alt_text?: string;
  } | null;
  events_count?: number;
};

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

export default function AdminEventSeriesPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [headerActionsRoot, setHeaderActionsRoot] = useState<HTMLElement | null>(null);
  const [filter, setFilter] = useState("");
  const [sortBy, setSortBy] = useState<keyof EventSeriesRow | "league_name">("name");
  const [sortAsc, setSortAsc] = useState(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const skeletonRowCount = 20;

  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  const pageSizeOptions = [25, 50, 100, 200];

  const fetchEventSeries = async (): Promise<EventSeriesRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("event_series")
      .select(`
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
          ),
          events:events(count)
        `)
      .order("name", { ascending: true });

    if (error) throw new Error(error.message || "Unable to fetch event series.");

    return (data || []).map((row: any) => {
      const leagueRow = Array.isArray(row.organization) ? row.organization[0] : row.organization;
      const organization = leagueRow ? {
        id: leagueRow.id,
        name: leagueRow.name,
        slug: leagueRow.slug,
        logo: leagueRow.logo_image ? { public_url: leagueRow.logo_image.public_url, alt_text: leagueRow.logo_image.alt_text || undefined } : null,
      } : null;

      const eventsCount = row.events?.[0]?.count ?? 0;

      return {
        ...row,
        organization,
        logo: organization?.logo || null,
        events_count: eventsCount,
      };
    });
  };

  const { data: eventSeries = [], error, isLoading } = useSWR<EventSeriesRow[]>("admin-event-series", fetchEventSeries, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  useEffect(() => {
    setMounted(true);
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

  const openAddSheet = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("add-event-series", "true");
    params.delete("view");
    params.delete("edit-series");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const openEditSheet = (series: EventSeriesRow) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", series.id);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const sortColumns: Array<{ label: string; value: keyof EventSeriesRow | "league_name" }> = [
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
    { label: "Name", value: "name" },
    { label: "Organization", value: "league_name" },
    { label: "Events", value: "events_count" },
    { label: "Status", value: "status" },
    { label: "Slug", value: "slug" },
  ];

  const handleHeaderSort = (column: keyof EventSeriesRow | "league_name") => {
    if (sortBy === column) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(column);
      setSortAsc(true);
    }
  };

  const getSortValue = (row: EventSeriesRow, key: keyof EventSeriesRow | "league_name"): string | number => {
    if (key === "league_name") return row.organization?.name?.toLowerCase() || "";
    const value = row[key as keyof EventSeriesRow];
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return value.toLowerCase();
    if (typeof value === "number") return value;
    return String(value).toLowerCase();
  };

  const filtered = eventSeries.filter((s) => {
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.organization?.name?.toLowerCase().includes(q) ||
      s.slug?.toLowerCase().includes(q) ||
      s.id.toLowerCase().includes(q)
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
  const paginatedEventSeries = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const headerActions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <div className="relative" ref={sortDropdownRef}>
        <button
          type="button"
          className="flex min-w-[220px] items-center justify-between rounded-none border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm text-neutral-200 hover:bg-neutral-800"
          onClick={() => setSortDropdownOpen((open) => !open)}
        >
          <span className="truncate">{sortColumns.find((opt) => opt.value === sortBy)?.label}</span>
          <span className="ml-4 flex items-center gap-2">
             <span className={`rounded-none border px-2 py-0.5 text-xs ${sortAsc ? "border-neutral-700 bg-neutral-800 text-neutral-200" : "border-neutral-700 bg-neutral-900 text-neutral-400"}`}>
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
        placeholder="Filter series..."
        className="min-w-[180px] rounded-none border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm text-neutral-200 focus:outline-none"
      />
      <button
        type="button"
        onClick={openAddSheet}
        className="rounded-none bg-white text-black px-3 py-1.5 text-sm font-semibold text-white hover:bg-white"
      >
        Add Event Series
      </button>
    </div>
  );

  const renderSortIndicator = (column: keyof EventSeriesRow | "league_name") => {
    if (sortBy !== column) return <ArrowUpDown size={14} />;
    return sortAsc ? (
      <ArrowUp size={14} className="text-neutral-300" />
    ) : (
      <ArrowDown size={14} className="text-neutral-300" />
    );
  };

  const renderColumnLabelColor = (column: keyof EventSeriesRow | "league_name") => {
    if (sortBy === column) return "text-neutral-400";
    return "";
  };

  if (!mounted) return null;

  return (
    <div className="flex h-full w-full flex-col">
      {headerActionsRoot ? createPortal(headerActions, headerActionsRoot) : null}

      <div className="relative min-h-0 flex-1 overflow-auto border border-neutral-800 bg-neutral-900">
        <table className="w-full min-w-[1200px] table-fixed border-separate border-spacing-0 text-left text-xs">
          <thead className="bg-neutral-800 text-xs font-bold uppercase text-neutral-400">
            <tr>
              <th className="sticky left-0 top-0 z-50 min-w-[320px] w-[320px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 text-xs hover:text-white transition-colors" onClick={() => handleHeaderSort("name")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("name")}>Event Series</span>
                  {renderSortIndicator("name")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("slug")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("slug")}>Slug</span>
                  {renderSortIndicator("slug")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[280px] w-[280px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 text-xs font-bold uppercase text-neutral-400 hover:text-white transition-colors" onClick={() => handleHeaderSort("league_name")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("league_name")}>Organization</span>
                  {renderSortIndicator("league_name")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[120px] w-[120px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("events_count")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("events_count")}>Events</span>
                  {renderSortIndicator("events_count")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("created_at")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("created_at")}>Created</span>
                  {renderSortIndicator("created_at")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("updated_at")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("updated_at")}>Updated</span>
                  {renderSortIndicator("updated_at")}
                </div>
              </th>
              <th className="sticky right-0 top-0 z-50 min-w-[120px] w-[120px] cursor-pointer border-l border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("status")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("status")}>Status</span>
                  {renderSortIndicator("status")}
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800">
            {isLoading
              ? Array.from({ length: skeletonRowCount }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10">
                    <td className="sticky left-0 z-30 p-0"><div className="absolute inset-0 border-r border-neutral-600/50 bg-neutral-900 px-3 py-2 flex items-center gap-2 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800"><Skeleton className="h-8 w-8 rounded-none bg-neutral-800" /><Skeleton className="h-4 w-40 bg-neutral-800" /></div></td>
                    <td colSpan={6} className="group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800"><Skeleton className="h-4 w-full bg-neutral-800/30" /></td>
                  </tr>
                ))
              : paginatedEventSeries.map((s) => (
                  <tr key={s.id} className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10 hover:bg-neutral-800/50">
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-neutral-600/50 px-3 py-2 text-xs text-neutral-200 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        {s.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-none border border-neutral-700 bg-neutral-800">
                            <Image src={s.logo.public_url} alt="" fill className="object-cover" />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-none border border-neutral-700 bg-neutral-900">
                            <span className="text-[10px] font-semibold text-neutral-500 uppercase">{(s.name || "S").charAt(0)}</span>
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                            onClick={() => openEditSheet(s)}
                            title={s.name || "Event Series"}
                          >
                            {s.name || "—"}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light text-neutral-500">
                            {s.id}
                          </div>
                        </div>
                        {s.slug && (
                          <Link
                            href={`/events/series/${s.slug}`}
                            target="_blank"
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100"
                            aria-label={`Open public page for ${s.name || "series"}`}
                            title="Open public series page in new tab"
                          >
                            <ExternalLink size={13} />
                          </Link>
                        )}
                      </div>
                    </td>
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 font-mono text-[10px] border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">{s.slug || <span className="text-neutral-500 font-sans">—</span>}</td>
                    <td className="relative z-0 p-0 min-w-[280px] w-[280px]">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        {s.organization?.logo?.public_url ? (
                          <div className="relative w-8 h-8 rounded-none overflow-hidden border border-neutral-700 bg-neutral-800 shrink-0">
                            <Image
                              src={s.organization.logo.public_url}
                              alt={s.organization.name || "Logo"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative w-8 h-8 rounded-none overflow-hidden border border-neutral-700 bg-neutral-900 flex items-center justify-center shrink-0 uppercase text-[10px] font-semibold text-neutral-500">
                            {(s.organization?.name || "O").charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          {s.organization ? (
                            <>
                              <Link 
                                href={`?edit-organization=${s.organization.id}&name=${encodeURIComponent(s.organization.name || "")}`}
                                className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                                title={s.organization.name || "Organization"}
                              >
                                {s.organization.name}
                              </Link>
                              <div className="truncate text-[9px] font-mono font-light text-neutral-500">
                                {s.organization.id}
                              </div>
                            </>
                          ) : (
                            <span className="text-neutral-500">—</span>
                          )}
                        </div>
                        {s.organization ? (
                          s.organization.slug ? (
                            <Link
                              href={`/leagues/${s.organization.slug}`}
                              target="_blank"
                              className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100"
                              aria-label={`Open public page for ${s.organization.name || "organization"}`}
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
                    </td>
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 font-mono border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">{s.events_count || 0}</td>
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">{formatHumanReadableDate(s.created_at)}</td>
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">{formatHumanReadableDate(s.updated_at)}</td>
                    <td className="sticky right-0 z-30 p-0 px-3 border-l border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-widest ${s.status === "published" ? "bg-green-950/30 text-green-500 border border-green-900/50 -[0_0_10px_rgba(34,197,94,0.1)]" : s.status === "unlisted" ? "bg-amber-950/30 text-amber-500 border border-amber-900/50" : "bg-neutral-900 text-neutral-500 border border-neutral-800"}`}>
                          {s.status}
                        </span>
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
