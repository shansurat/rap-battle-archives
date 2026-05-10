"use client";

import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ExternalLink,
  Mic2,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

type LeagueRow = {
  id: string;
  name: string | null;
  aliases: string | null;
  slug: string | null;
  description: string | null;
  status: string;
  founder: string | null;
  country: string | null;
  year_established: number | null;
  organization_type: string;
  operating_status: string;
  socials?: { platform: string; url: string }[];
  logo: {
    id: string;
    public_url: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
  created_at?: string;
  updated_at?: string;
};

export default function AdminLeaguesPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);

  const sortColumns: Array<{ label: string; value: keyof LeagueRow }> = [
    { label: "Name", value: "name" },
    { label: "Aliases", value: "aliases" },
    { label: "Slug", value: "slug" },
    { label: "Published Status", value: "status" },
    { label: "Operating Status", value: "operating_status" },
    { label: "Founder", value: "founder" },
    { label: "Country", value: "country" },
    { label: "Year Established", value: "year_established" },
    { label: "Type", value: "organization_type" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];
  const [sortBy, setSortBy] = useState<keyof LeagueRow>(sortColumns[0].value);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const openEditSheet = (organization: LeagueRow) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("edit-organization", organization.id);
    params.set("name", organization.name || "");
    params.delete("view");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const openAddSheet = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("add-organization", "true");
    params.delete("view");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const fetchLeagues = async (): Promise<LeagueRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("organizations")
      .select(
        `
      id, name, aliases, slug, description, status, founder, country, year_established, organization_type, operating_status, logo_id, created_at, updated_at,
      organization_socials (platform_name, url),
      logo_image:logo_id (id, public_url, alt_text, caption, credit, source_url)
    `,
      )
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message || "Unable to fetch organizations.");
    }

    return (data as any[]).map((row) => ({
      ...row,
      aliases: Array.isArray(row.aliases) ? row.aliases.join(", ") : row.aliases || "",
      socials: (row.organization_socials || []).map((social: any) => ({
        platform: social.platform_name,
        url: social.url,
      })),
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
    }));
  };

  const {
    data: organizations = [],
    error,
    isLoading,
    mutate,
  } = useSWR<LeagueRow[]>("admin-organizations", fetchLeagues, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  const handleHeaderSort = (column: keyof LeagueRow) => {
    if (sortBy === column) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(column);
      setSortAsc(true);
    }
    setSortDropdownOpen(false);
    setPage(1);
  };

  const renderSortIndicator = (column: keyof LeagueRow) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={14} />;
    }
    return sortAsc ? (
      <ArrowUp size={14} className="text-red-500" />
    ) : (
      <ArrowDown size={14} className="text-red-500" />
    );
  };

  const renderColumnLabelColor = (column: keyof LeagueRow) => {
    if (sortBy === column) return "text-red-400";
    return "";
  };

  useEffect(() => {
    setHeaderActionsRoot(document.getElementById("admin-header-actions"));
  }, []);

  useEffect(() => {
    if (!sortDropdownOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        sortDropdownRef.current &&
        !sortDropdownRef.current.contains(event.target as Node)
      ) {
        setSortDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [sortDropdownOpen]);

  let filteredLeagues =
    filter.trim() === ""
      ? organizations
      : organizations.filter(
        (league) =>
          (league.name && league.name.toLowerCase().includes(filter.toLowerCase())) ||
          (league.slug && league.slug.toLowerCase().includes(filter.toLowerCase())) ||
          (league.founder &&
            league.founder.toLowerCase().includes(filter.toLowerCase())),
      );

  filteredLeagues = [...filteredLeagues].sort((a, b) => {
    const aVal = a[sortBy] ?? "";
    const bVal = b[sortBy] ?? "";

    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });

  const totalPages = filteredLeagues.length
    ? Math.ceil(filteredLeagues.length / pageSize)
    : 1;
  const currentPage = Math.min(page, totalPages);
  const paginatedLeagues = filteredLeagues.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const skeletonRowCount = Math.max(pageSize, 16);

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-red-400">Error loading organizations: {error.message}</p>
      </div>
    );
  }

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap justify-end">
      <div className="relative" ref={sortDropdownRef}>
        <button
          type="button"
          className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-3 py-1.5 flex items-center justify-between min-w-[220px] hover:bg-zinc-800 transition-colors"
          onClick={() => setSortDropdownOpen((o) => !o)}
        >
          <span className="truncate">
            {sortColumns.find((opt) => opt.value === sortBy)?.label}
          </span>
          <span className="ml-4 flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded text-xs border ${sortAsc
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
          <div className="absolute right-0 mt-1 w-full bg-zinc-900 border border-zinc-700 rounded shadow-lg z-50 py-1">
            {sortColumns.map((opt) => (
              <button
                key={opt.value}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-zinc-800 transition-colors ${sortBy === opt.value
                  ? "bg-zinc-800 text-red-500 font-semibold"
                  : "text-zinc-200"
                  }`}
                onClick={() => handleHeaderSort(opt.value)}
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
        onChange={(e) => {
          setFilter(e.target.value);
          setPage(1);
        }}
        placeholder="Filter organizations..."
        className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-600 min-w-[180px]"
      />
      <button
        type="button"
        onClick={openAddSheet}
        className="bg-red-600 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-red-500 transition-colors"
      >
        Add New Organization
      </button>
    </div>
  );

  return (
    <div className="w-full flex h-full flex-col">
      {headerActionsRoot ? createPortal(headerActions, headerActionsRoot) : null}

      {isLoading ? (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[1680px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="sticky top-0 left-0 z-50 min-w-[320px] w-[320px] bg-zinc-800 p-2.5 border-r border-zinc-600/50 text-xs uppercase font-bold">
                    Organization
                  </th>
                  <th className="sticky top-0 z-40 min-w-[200px] w-[200px] bg-zinc-800 p-2.5 border-r border-zinc-600/50">
                    Slug
                  </th>
                  <th className="sticky top-0 z-40 min-w-[150px] w-[150px] bg-zinc-800 p-2.5 border-r border-zinc-600/50">
                    Status
                  </th>
                  <th className="sticky top-0 z-40 min-w-[180px] w-[180px] bg-zinc-800 p-2.5 border-r border-zinc-600/50">
                    Founder
                  </th>
                  <th className="sticky top-0 z-40 min-w-[120px] w-[120px] bg-zinc-800 p-2.5 border-r border-zinc-600/50">
                    Country
                  </th>
                  <th className="sticky top-0 z-40 min-w-[120px] w-[120px] bg-zinc-800 p-2.5 border-r border-zinc-600/50 text-left">
                    Established
                  </th>
                  <th className="sticky top-0 z-40 min-w-[150px] w-[150px] bg-zinc-800 p-2.5 border-r border-zinc-600/50 text-left">
                    Type
                  </th>
                  <th className="sticky top-0 right-0 z-50 min-w-[140px] w-[140px] bg-zinc-800 p-2.5 border-l border-zinc-600/50 text-left">
                    Operating
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {Array.from({ length: skeletonRowCount }).map((_, idx) => (
                  <tr
                    key={`skeleton-${idx}`}
                    className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10"
                  >
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-8 w-8 rounded-full bg-zinc-800" />
                        <div className="flex flex-col gap-1 min-w-0 flex-1">
                          <Skeleton className="h-4 w-32 bg-zinc-800" />
                          <Skeleton className="h-3 w-20 bg-zinc-800" />
                        </div>
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[200px] w-[200px] px-3 py-2 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-32 bg-zinc-800" />
                    </td>
                    <td className="relative z-0 min-w-[180px] w-[180px] px-3 py-2 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-24 bg-zinc-800" />
                    </td>
                    <td className="relative z-0 min-w-[120px] w-[120px] px-3 py-2 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-12 bg-zinc-800" />
                    </td>
                    <td className="relative z-0 min-w-[120px] w-[120px] px-3 py-2 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950 text-left">
                      <Skeleton className="h-4 w-12 bg-zinc-800" />
                    </td>
                    <td className="relative z-0 min-w-[150px] w-[150px] px-3 py-2 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950 text-left">
                      <Skeleton className="h-4 w-20 bg-zinc-800" />
                    </td>
                    <td className="sticky right-0 z-30 min-w-[220px] w-[220px] px-3 py-2 border-l border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950 text-left">
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-5 w-16 rounded bg-zinc-800" />
                        <Skeleton className="h-5 w-20 rounded bg-zinc-800" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : organizations.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 p-6 text-zinc-400">
          No organizations found.
        </div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[1680px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 border-r border-zinc-600/50 min-w-[320px] w-[320px] text-xs cursor-pointer hover:text-white transition-colors uppercase font-bold text-zinc-400"
                    onClick={() => handleHeaderSort("name")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("name")}>Organization</span>
                      {renderSortIndicator("name")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[200px] w-[200px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("slug")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("slug")}>Slug</span>
                      {renderSortIndicator("slug")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("founder")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("founder")}>Founder</span>
                      {renderSortIndicator("founder")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[120px] w-[120px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("country")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("country")}>Country</span>
                      {renderSortIndicator("country")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[120px] w-[120px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white text-left transition-colors"
                    onClick={() => handleHeaderSort("year_established")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase text-left">
                      <span className={renderColumnLabelColor("year_established")}>Established</span>
                      {renderSortIndicator("year_established")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white text-left transition-colors"
                    onClick={() => handleHeaderSort("organization_type")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase text-left">
                      <span className={renderColumnLabelColor("organization_type")}>Type</span>
                      {renderSortIndicator("organization_type")}
                    </div>
                  </th>
                  <th
                    className="sticky right-0 top-0 z-50 min-w-[220px] w-[220px] bg-zinc-800 p-2.5 border-l border-zinc-600/50 text-left"
                  >
                    <div className="flex w-full items-center gap-3 uppercase text-left">
                      <div
                        className="flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors"
                        onClick={() => handleHeaderSort("operating_status")}
                      >
                        <span className={renderColumnLabelColor("operating_status")}>Operating</span>
                        {renderSortIndicator("operating_status")}
                      </div>
                      <div className="text-zinc-600">•</div>
                      <div
                        className="flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors"
                        onClick={() => handleHeaderSort("status")}
                      >
                        <span className={renderColumnLabelColor("status")}>Status</span>
                        {renderSortIndicator("status")}
                      </div>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {paginatedLeagues.map((league) => (
                  <tr
                    key={league.id}
                    className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 text-xs whitespace-nowrap text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {league.logo?.public_url ? (
                          <div className="relative w-8 h-8 rounded-full overflow-hidden border border-zinc-700 bg-zinc-800 shrink-0">
                            <Image
                              src={league.logo.public_url}
                              alt={league.name || "Logo"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative w-8 h-8 rounded-full overflow-hidden border border-zinc-700 bg-zinc-900 flex items-center justify-center shrink-0 uppercase text-[10px] font-semibold text-zinc-500">
                            {(league.name || "L").charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-red-500 focus-visible:text-red-500"
                            onClick={() => openEditSheet(league)}
                            title={league.name || "Organization"}
                          >
                            {league.name || <span className="text-zinc-500">—</span>}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light normal-case text-zinc-500">
                            {league.id}
                          </div>
                        </div>
                        {league.slug && league.status !== "draft" ? (
                          <Link
                            href={`/leagues/${league.slug}`}
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 opacity-0 group-hover:opacity-100 hover:bg-zinc-700 hover:text-zinc-300 transition-all focus:opacity-100"
                            aria-label={`Open public page for ${league.name || "organization"}`}
                            title="Open public organization page in new tab"
                            target="_blank"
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
                        )}
                      </div>
                    </td>
                    <td className="min-w-[200px] w-[200px] px-3 border-r border-zinc-600/50 text-xs text-zinc-300 font-mono text-[10px] group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {league.slug || <span className="text-zinc-500 font-sans">—</span>}
                    </td>
                    <td className="min-w-[180px] w-[180px] px-3 py-2 border-r border-zinc-600/50 text-xs text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <div className="truncate">{league.founder || <span className="text-zinc-500">—</span>}</div>
                    </td>
                    <td className="min-w-[120px] w-[120px] px-3 py-2 border-r border-zinc-600/50 text-xs text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <div className="truncate">{league.country || <span className="text-zinc-500">—</span>}</div>
                    </td>
                    <td className="min-w-[120px] w-[120px] px-3 py-2 border-r border-zinc-600/50 text-xs text-zinc-300 text-left group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <div>{league.year_established || <span className="text-zinc-500">—</span>}</div>
                    </td>
                    <td className="min-w-[150px] w-[150px] px-3 py-2 border-r border-zinc-600/50 text-xs text-zinc-300 text-left group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <div className="truncate uppercase text-[10px] font-bold tracking-wider text-zinc-400">
                        {league.organization_type.replace("_", " ")}
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[220px] w-[220px] px-3 py-2 border-l border-zinc-600/50 text-left group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-widest border ${league.operating_status === "active"
                            ? "bg-blue-950/20 text-blue-400 border-blue-900/50 shadow-[0_0_10px_rgba(59,130,246,0.1)]"
                            : league.operating_status === "hiatus"
                              ? "bg-amber-950/20 text-amber-400 border-amber-900/50"
                              : league.operating_status === "defunct"
                                ? "bg-red-950/20 text-red-400 border-red-900/50"
                                : "bg-zinc-900 text-zinc-500 border-zinc-800"
                            }`}
                        >
                          {league.operating_status}
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest ${league.status === "published"
                            ? "bg-green-950/30 text-green-500 border border-green-900/50 shadow-[0_0_10px_rgba(34,197,94,0.1)]"
                            : league.status === "unlisted"
                              ? "bg-amber-950/30 text-amber-500 border border-amber-900/50"
                              : "bg-zinc-900 text-zinc-500 border border-zinc-800"
                            }`}
                        >
                          {league.status}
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
            totalItems={filteredLeagues.length}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </div>
      )}
    </div>
  );
}
