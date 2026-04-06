"use client";

import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { createLeagueAction, updateLeagueAction } from "./actions";
import LeagueForm from "@/components/admin/league-form";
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
  ChevronLeft,
  ChevronRight,
  Pencil,
  User,
} from "lucide-react";
import Image from "next/image";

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
  is_active: boolean;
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

type FetchError = {
  message: string;
};

export default function AdminLeaguesPage() {
  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [rowsDropdownOpen, setRowsDropdownOpen] = useState(false);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [addLogoPreview, setAddLogoPreview] = useState<string | null>(null);
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);
  const [addName, setAddName] = useState<string>("");
  const [editName, setEditName] = useState<string>("");
  const [editLeague, setEditLeague] = useState<LeagueRow | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const sortColumns: Array<{ label: string; value: keyof LeagueRow }> = [
    { label: "Name", value: "name" },
    { label: "Aliases", value: "aliases" },
    { label: "Slug", value: "slug" },
    { label: "Status", value: "status" },
    { label: "Founder", value: "founder" },
    { label: "Country", value: "country" },
    { label: "Year Established", value: "year_established" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];
  const [sortBy, setSortBy] = useState<keyof LeagueRow>(sortColumns[0].value);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const [leagues, setLeagues] = useState<LeagueRow[]>([]);
  const [error, setError] = useState<FetchError | null>(null);
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const openEditSheet = (league: LeagueRow) => {
    setEditLeague(league);
    setEditSheetOpen(true);
    setEditError(null);
  };

  const fetchLeagues = async () => {
    setIsLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("leagues")
        .select(
          `
        id, name, aliases, slug, description, status, founder, country, year_established, is_active, logo_id, created_at, updated_at,
        league_socials (platform_name, url),
        logo_image:logo_id (id, public_url, alt_text, caption, credit, source_url)
      `,
        )
        .order("created_at", { ascending: false });

      if (error) {
        setError(error);
        return;
      }

      const mapped = (data as any[]).map((row) => ({
        ...row,
        aliases: Array.isArray(row.aliases) ? row.aliases.join(", ") : row.aliases || "",
        socials: (row.league_socials || []).map((social: any) => ({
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
      setError(null);
      setLeagues(mapped);
    } finally {
      setIsLoading(false);
    }
  };

  const createLeague = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const result = await createLeagueAction(formData);
      if (!result.ok) {
        setCreateError(result.error || "Unable to create league.");
        return;
      }

      await fetchLeagues();
      setAddSheetOpen(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Unable to create league.");
    } finally {
      setIsCreating(false);
    }
  };

  const updateLeague = async (formData: FormData) => {
    setIsEditing(true);
    setEditError(null);
    try {
      const league_id = editLeague?.id || "";
      formData.set("league_id", league_id);

      const result = await updateLeagueAction(formData);
      if (!result.ok) {
        setEditError(result.error || "Unable to update league.");
        return;
      }

      await fetchLeagues();
      setEditSheetOpen(false);
      setEditLeague(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Unable to update league.");
    } finally {
      setIsEditing(false);
    }
  };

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

  const handleHeaderSortKeyDown = (
    event: React.KeyboardEvent<HTMLTableCellElement>,
    column: keyof LeagueRow,
  ) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleHeaderSort(column);
    }
  };

  const renderSortIndicator = (column: keyof LeagueRow) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={12} className="text-zinc-500 shrink-0" />;
    }

    return sortAsc ? (
      <ArrowUp size={12} className="text-red-400 shrink-0" />
    ) : (
      <ArrowDown size={12} className="text-red-400 shrink-0" />
    );
  };

  useEffect(() => {
    fetchLeagues();
  }, []);

  useEffect(() => {
    if (addSheetOpen) {
      setCreateError(null);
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

  let filteredLeagues =
    filter.trim() === ""
      ? leagues
      : leagues.filter((league) => {
          const q = filter.toLowerCase();
          return (
            (league.name && league.name.toLowerCase().includes(q)) ||
            (league.id && league.id.toLowerCase().includes(q)) ||
            (league.aliases && league.aliases.toLowerCase().includes(q)) ||
            (league.slug && league.slug.toLowerCase().includes(q)) ||
            (league.description && league.description.toLowerCase().includes(q)) ||
            (league.status && league.status.toLowerCase().includes(q)) ||
            (league.founder && league.founder.toLowerCase().includes(q)) ||
            (league.country && league.country.toLowerCase().includes(q))
          );
        });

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
  const paginatedLeagues = filteredLeagues.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );
  const skeletonRowCount = Math.max(pageSize, 16);

  const handlePageInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = parseInt(e.target.value, 10);
    if (isNaN(val) || val < 1) val = 1;
    if (val > totalPages) val = totalPages;
    setPage(val);
  };

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-red-400">Error loading leagues: {error.message}</p>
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
                  setSortAsc((a) => !a);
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
        placeholder="Filter leagues..."
        className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-600 min-w-[180px]"
        aria-label="Filter leagues"
      />

      <button
        type="button"
        onClick={() => setAddSheetOpen(true)}
        className="bg-red-600 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-red-500 transition-colors"
      >
        Add New League
      </button>
    </div>
  );

  return (
    <div className="w-full flex h-full flex-col">
      {headerActionsRoot
        ? createPortal(headerActions, headerActionsRoot)
        : null}

      {isLoading ? (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[2200px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 text-zinc-200 min-w-[100px] w-[100px] border-r border-zinc-600/50 text-xs">
                    ID
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-[109px] z-50 bg-zinc-800 text-zinc-200 min-w-[200px] w-[200px] border-r border-zinc-600/50 text-xs">
                    Name
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 left-[328px] z-50 bg-zinc-800 min-w-[150px] w-[150px] border-r border-zinc-600/50">
                    Slug
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[220px] w-[220px] border-r border-zinc-600/50">
                    Aliases
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[280px] w-[280px] border-r border-zinc-600/50">
                    Description
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-600/50">
                    Founder
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] border-r border-zinc-600/50">
                    Country
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[120px] w-[120px] border-r border-zinc-600/50">
                    Year
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[90px] w-[90px] border-r border-zinc-600/50">
                    Active
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] border-r border-zinc-600/50">
                    Created At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px]">
                    Updated At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-[77px] z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-600/50 min-w-[120px] w-[120px]">
                    Status
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-600/50 min-w-[70px] w-[70px]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {Array.from({ length: skeletonRowCount }).map((_, index) => (
                  <tr
                    key={index}
                    className="group h-10 odd:bg-zinc-900/30 even:bg-zinc-900/10"
                    style={{ opacity: Math.max(0.35, 1 - index * 0.04) }}
                  >
                    <td className="sticky left-0 z-30 min-w-[100px] w-[100px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky left-[109px] z-30 min-w-[200px] w-[200px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-8 w-8 rounded-full bg-zinc-800" />
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky left-[328px] z-30 min-w-[150px] w-[150px] p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-40 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-48 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-16 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-5 w-20 rounded-full bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky right-[77px] z-30 p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-600/50">
                        <Skeleton className="h-5 w-20 rounded-full bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[70px] p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-600/50">
                        <Skeleton className="h-8 w-8 rounded-full bg-zinc-800" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : !leagues || leagues.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 p-6 text-zinc-400">
          No leagues found yet. Add your first league to populate the roster.
        </div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[2200px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 text-zinc-200 min-w-[100px] w-[100px] border-r border-zinc-600/50 text-xs">
                    ID
                  </th>
                  <th
                    className="px-3 py-2 whitespace-nowrap sticky top-0 left-[109px] z-50 bg-zinc-800 text-zinc-200 min-w-[200px] w-[200px] border-r border-zinc-600/50 text-xs cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("name")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "name")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Name"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Name</span>
                      {renderSortIndicator("name")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 left-[328px] z-50 bg-zinc-800 min-w-[150px] w-[150px] border-r border-zinc-600/50">
                    Slug
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[220px] w-[220px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("aliases")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "aliases")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Aliases"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Aliases</span>
                      {renderSortIndicator("aliases")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[280px] w-[280px] border-r border-zinc-600/50">
                    Description
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("founder")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "founder")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Founder"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Founder</span>
                      {renderSortIndicator("founder")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("country")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "country")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Country"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Country</span>
                      {renderSortIndicator("country")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[120px] w-[120px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("year_established")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "year_established")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Year Established"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Year</span>
                      {renderSortIndicator("year_established")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[90px] w-[90px] border-r border-zinc-600/50">
                    Active
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("created_at")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "created_at")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Created At"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Created At</span>
                      {renderSortIndicator("created_at")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("updated_at")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "updated_at")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Updated At"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Updated At</span>
                      {renderSortIndicator("updated_at")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 right-[77px] z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-600/50 min-w-[120px] w-[120px] cursor-pointer hover:text-white"
                    onClick={() => handleHeaderSort("status")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "status")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Publishing Status"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Status</span>
                      {renderSortIndicator("status")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-600/50 min-w-[70px] w-[70px]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {paginatedLeagues.map((league) => (
                  <tr
                    key={league.id}
                    className="group h-10 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[100px] w-[100px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs whitespace-nowrap text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {league.id}
                      </div>
                    </td>
                    <td className="sticky left-[109px] z-30 min-w-[200px] w-[200px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 text-xs whitespace-nowrap text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {league.logo && league.logo.public_url ? (
                          <div className="relative w-8 h-8 rounded-full overflow-hidden border border-zinc-700 bg-zinc-800 shrink-0">
                            <Image
                              src={league.logo.public_url}
                              alt={league.name || "Logo"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative w-8 h-8 rounded-full overflow-hidden border border-zinc-700 bg-zinc-900 flex items-center justify-center shrink-0">
                            <User size={16} className="text-zinc-500" />
                          </div>
                        )}
                        <span className="truncate">{league.name}</span>
                      </div>
                    </td>
                    <td className="sticky left-[328px] z-30 min-w-[150px] w-[150px] p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 text-xs whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {league.slug || "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[220px] w-[220px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        <span className="line-clamp-2">
                          {league.aliases || "-"}
                        </span>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[280px] w-[280px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        <span className="line-clamp-2">
                          {league.description || "-"}
                        </span>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {league.founder || "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[160px] w-[160px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {league.country || "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[120px] w-[120px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {league.year_established || "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[90px] w-[90px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                            league.is_active
                              ? "bg-green-500/20 text-green-400 border border-green-500/30"
                              : "bg-zinc-700/30 text-zinc-400 border border-zinc-600/30"
                          }`}
                        >
                          {league.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[160px] w-[160px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {league.created_at
                          ? new Date(league.created_at).toLocaleDateString(
                              "en-US",
                              {
                                month: "long",
                                day: "numeric",
                                year: "numeric",
                              },
                            )
                          : "-"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[160px] w-[160px]">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {league.updated_at
                          ? new Date(league.updated_at).toLocaleDateString(
                              "en-US",
                              {
                                month: "long",
                                day: "numeric",
                                year: "numeric",
                              },
                            )
                          : "-"}
                      </div>
                    </td>
                    <td className="sticky right-[77px] z-30 p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-l border-zinc-600/50 min-w-[120px]">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                            league.status === "published"
                              ? "bg-green-500/20 text-green-400 border border-green-500/30"
                              : league.status === "unlisted"
                                ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30"
                                : "bg-zinc-700/30 text-zinc-400 border border-zinc-600/30"
                          }`}
                        >
                          {league.status}
                        </span>
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[70px] p-0">
                      <div className="absolute inset-0 flex items-center gap-1.5 px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-l border-zinc-600/50">
                        <button
                          type="button"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
                          aria-label={`Edit ${league.name || "league"}`}
                          title="Edit"
                          onClick={() => openEditSheet(league)}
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

          <div
            className="bg-zinc-900 border-x border-b border-zinc-800 w-full px-0 py-2"
            style={{ boxShadow: "0 -2px 8px 0 rgba(0,0,0,0.12)" }}
          >
            <div className="flex justify-between items-center px-4 max-w-full">
              <div className="flex items-center gap-2">
                <button
                  className="h-7 w-7 flex items-center justify-center rounded border border-zinc-700 bg-zinc-800 text-zinc-400 disabled:opacity-40"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                  aria-label="Previous page"
                  type="button"
                >
                  <ChevronLeft size={18} />
                </button>

                <span className="text-xs text-zinc-400">Page</span>
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={page}
                  onChange={handlePageInput}
                  className="w-10 h-7 text-center rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-xs focus:outline-none focus:ring-1 focus:ring-red-600"
                  style={{ appearance: "textfield" }}
                />
                <span className="text-xs text-zinc-400">of {totalPages}</span>

                <button
                  className="h-7 w-7 flex items-center justify-center rounded border border-zinc-700 bg-zinc-800 text-zinc-400 disabled:opacity-40"
                  disabled={page === totalPages}
                  onClick={() => setPage(page + 1)}
                  aria-label="Next page"
                  type="button"
                >
                  <ChevronRight size={18} />
                </button>

                <div className="relative ml-4">
                  <button
                    type="button"
                    className="px-2 h-7 rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-xs flex items-center gap-1 focus:outline-none"
                    onClick={() => setRowsDropdownOpen((o) => !o)}
                    aria-haspopup="listbox"
                    aria-expanded={rowsDropdownOpen}
                  >
                    {pageSize} rows <ChevronDown size={14} />
                  </button>
                  {rowsDropdownOpen && (
                    <div className="absolute left-0 bottom-8 mb-1 w-full bg-zinc-900 border border-zinc-700 rounded shadow-lg z-50">
                      {pageSizeOptions.map((size) => (
                        <button
                          key={size}
                          className={`w-full text-left px-3 py-2 text-xs hover:bg-zinc-800 ${
                            pageSize === size
                              ? "bg-zinc-800 text-red-500 font-semibold"
                              : "text-zinc-200"
                          }`}
                          onClick={() => {
                            setPageSize(size);
                            setPage(1);
                            setRowsDropdownOpen(false);
                          }}
                          type="button"
                        >
                          {size} rows
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <span className="text-xs text-zinc-400">
                {leagues.length} record{leagues.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>
        </div>
      )}

      <Sheet open={addSheetOpen} onOpenChange={setAddSheetOpen}>
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 gap-0"
        >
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
                <User size={24} className="text-zinc-500" />
              )}
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                Add{" "}
                {addName ? (
                  <span className="text-red-500">{addName}</span>
                ) : (
                  "New League"
                )}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                Create a league without leaving the roster table.
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="overflow-y-auto">
            {createError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                {createError}
              </p>
            ) : null}
            {isCreating ? (
              <p className="mb-4 text-sm text-zinc-400">Creating league...</p>
            ) : null}
            <LeagueForm
              action={createLeague}
              onLogoChange={setAddLogoPreview}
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
              {editLogoPreview ? (
                <Image
                  src={editLogoPreview}
                  alt="Preview"
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <User size={24} className="text-zinc-500" />
              )}
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                Edit{" "}
                {editName ? (
                  <span className="text-red-500">{editName}</span>
                ) : (
                  "League"
                )}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                Edit league details without leaving the roster table.
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="overflow-y-auto">
            {editError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                {editError}
              </p>
            ) : null}
            {editLeague && (
              <LeagueForm
                key={editLeague.id}
                mode="edit"
                action={updateLeague}
                initialValues={{
                  id: editLeague.id,
                  name: editLeague.name || "",
                  aliases: editLeague.aliases || "",
                  slug: editLeague.slug || "",
                  description: editLeague.description || "",
                  status: editLeague.status || "published",
                  founder: editLeague.founder || "",
                  country: editLeague.country || "",
                  year_established: editLeague.year_established || "",
                  is_active: editLeague.is_active,
                  socials: editLeague.socials || [],
                  logo: editLeague.logo,
                }}
                onLogoChange={setEditLogoPreview}
                onNameChange={setEditName}
                onClose={() => setEditSheetOpen(false)}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
