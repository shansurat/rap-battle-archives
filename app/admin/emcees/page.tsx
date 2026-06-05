"use client";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { format } from "date-fns";
import EmceeForm from "@/components/admin/forms/emcee-form";
import CrewDropdown from "@/components/admin/fields/crew-dropdown";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ExternalLink,
  FileText,
  Merge,
  SquareUser,
  Users,
  Swords,
} from "lucide-react";
import Image from "next/image";

type EmceeRow = {
  id: string;
  slug: string | null;
  avatar: {
    id: string;
    public_url: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
  stage_name: string | null;
  real_name: string | null;
  aliases: string | null;
  has_avatar: boolean;
  gender_identity: string | null;
  birthdate: string | null;
  death_date: string | null;
  bio_markdown: string | null;
  hometown: string | null;
  leagues?: {
    organization_id: string;
    division_id: string | null;
    debut_year: number | null;
    is_active: boolean | null;
    organization?: {
      id: string;
      name: string | null;
      slug: string | null;
    } | null;
    division?: {
      id: string;
      name: string | null;
      slug: string | null;
    } | null;
  }[];
  crews?: {
    crew_id: string;
    is_active_member: boolean;
    crew_name?: string | null;
    crew_slug?: string | null;
    crew_logo_url?: string | null;
  }[];
  socials?: { platform_name: string; url: string }[];
  status: string;
  created_at?: string;
  updated_at?: string;
};

const emceeSelectQuery = `
      id, slug, avatar_id, stage_name, real_name, aliases, gender_identity, birthdate, death_date, bio_markdown, hometown, status, created_at, updated_at,
      avatar_image:avatar_id (id, public_url, alt_text, caption, credit, source_url),
      emcee_leagues (
        organization_id,
        division_id,
        debut_year,
        is_active,
        organization:organization_id (id, name, slug),
        division:division_id (id, name, slug)
      ),
      emcee_crews (
        crew_id,
        is_active_member,
        crew:crew_id (
          id,
          name,
          slug,
          logo_image:logo_id (public_url)
        )
      ),
      emcee_socials (platform_name, url)
    `;

function mapEmceeRow(row: any): EmceeRow {
  return {
    ...row,
    avatar: row.avatar_image
      ? {
        id: row.avatar_image.id,
        public_url: `${row.avatar_image.public_url}?t=${new Date(row.updated_at || Date.now()).getTime()}`,
        alt_text: row.avatar_image.alt_text || undefined,
        caption: row.avatar_image.caption || undefined,
        credit: row.avatar_image.credit || undefined,
        source_url: row.avatar_image.source_url || undefined,
      }
      : null,
    aliases: Array.isArray(row.aliases)
      ? row.aliases.join(", ")
      : row.aliases || "",
    has_avatar: Boolean(row.avatar_image?.public_url),
    crews: (row.emcee_crews || []).map((crewLink: any) => ({
      crew_id: crewLink.crew_id,
      is_active_member: !!crewLink.is_active_member,
      crew_name: crewLink.crew?.name || null,
      crew_slug: crewLink.crew?.slug || null,
      crew_logo_url: crewLink.crew?.logo_image?.public_url || null,
    })),
    leagues: (row.emcee_leagues || []).map((leagueLink: any) => ({
      organization_id: leagueLink.organization_id,
      division_id: leagueLink.division_id || null,
      debut_year: leagueLink.debut_year ?? null,
      is_active: leagueLink.is_active ?? null,
      organization: leagueLink.organization || null,
      division: leagueLink.division || null,
    })),
    socials: row.emcee_socials || [],
  };
}

export default function EmceesManagementPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [mounted, setMounted] = useState(false);
  const [headerActionsRoot, setHeaderActionsRoot] = useState<HTMLElement | null>(null);


  const openEditSheet = (emcee: EmceeRow) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", emcee.id);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const openAddSheet = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("add-emcee", "true");
    params.delete("view");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };


  const sortColumns: Array<{ label: string; value: keyof EmceeRow }> = [
    { label: "Stage Name", value: "stage_name" },
    { label: "Slug", value: "slug" },
    { label: "Real Name", value: "real_name" },
    { label: "Has Avatar", value: "has_avatar" },
    { label: "Birthdate", value: "birthdate" },
    { label: "Death Date", value: "death_date" },
    { label: "Gender Identity", value: "gender_identity" },
    { label: "Hometown", value: "hometown" },
    { label: "Status", value: "status" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];
  const [sortBy, setSortBy] = useState<keyof EmceeRow>(sortColumns[0].value);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const fetchEmcees = async (): Promise<EmceeRow[]> => {
    const supabase = createClient();
    let allData: any[] = [];
    const PAGE_SIZE = 1000;
    let from = 0;
    let to = PAGE_SIZE - 1;
    let hasMore = true;

    while (hasMore) {
      const { data, error } = await supabase
        .from("emcees")
        .select(emceeSelectQuery)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (error) {
        throw new Error(error.message || "Unable to fetch emcees.");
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

    return allData.map(mapEmceeRow);
  };



  const {
    data: emcees = [],
    error,
    isLoading,
    mutate,
  } = useSWR<EmceeRow[], Error>("admin-emcees", fetchEmcees, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });



  const handleHeaderSort = (column: keyof EmceeRow) => {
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
    column: keyof EmceeRow,
  ) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleHeaderSort(column);
    }
  };

  const renderSortIndicator = (column: keyof EmceeRow) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={14} />;
    }

    return sortAsc ? (
      <ArrowUp size={14} className="text-neutral-300" />
    ) : (
      <ArrowDown size={14} className="text-neutral-300" />
    );
  };

  const renderColumnLabelColor = (column: keyof EmceeRow) => {
    if (sortBy === column) return "text-neutral-400";
    return "";
  };

  const getStageNameInitial = (stageName: string | null) => {
    const trimmed = stageName?.trim();
    return trimmed && trimmed.length > 0
      ? trimmed.charAt(0).toUpperCase()
      : "?";
  };

  const getFallbackAvatarColor = (seed: string) => {
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash << 5) - hash + seed.charCodeAt(i);
      hash |= 0;
    }
    const hue = Math.abs(hash) % 360;
    return `hsl(${hue} 58% 38%)`;
  };

  useEffect(() => {
    setMounted(true);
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

  // Live filter and sort logic
  let filteredEmcees =
    filter.trim() === ""
      ? emcees
      : emcees.filter((emcee) => {
        const q = filter.toLowerCase();
        return (
          (emcee.stage_name && emcee.stage_name.toLowerCase().includes(q)) ||
          (emcee.real_name && emcee.real_name.toLowerCase().includes(q)) ||
          (typeof emcee.aliases === "string" &&
            emcee.aliases.toLowerCase().includes(q)) ||
          (Array.isArray(emcee.aliases) &&
            emcee.aliases.some((alias) => alias.toLowerCase().includes(q)))
        );
      });
  filteredEmcees = [...filteredEmcees].sort((a, b) => {
    const aVal = a[sortBy] ?? "";
    const bVal = b[sortBy] ?? "";
    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });
  const totalPages = filteredEmcees.length
    ? Math.ceil(filteredEmcees.length / pageSize)
    : 1;
  const currentPage = Math.min(page, totalPages);
  const paginatedEmcees = filteredEmcees.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const skeletonRowCount = Math.max(pageSize, 16);

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-neutral-400">Error loading emcees: {error.message}</p>
      </div>
    );
  }

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap justify-end">
      <div className="relative" ref={sortDropdownRef}>
        <button
          type="button"
          className="rounded-none border border-neutral-700 bg-neutral-900 text-sm px-3 py-1.5 flex items-center justify-between min-w-[220px] hover:bg-neutral-800"
          onClick={() => setSortDropdownOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={sortDropdownOpen}
        >
          <span className="truncate">
            {sortColumns.find((opt) => opt.value === sortBy)?.label}
          </span>
          <span className="ml-4 flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded-none text-xs border ${sortAsc ? "bg-neutral-800 border-neutral-700" : "bg-neutral-900 text-neutral-400 border-neutral-700"}`}
            >
              {sortAsc ? "Asc" : "Desc"}
            </span>
            <ChevronDown size={16} />
          </span>
        </button>
        {sortDropdownOpen && (
          <div className="absolute right-0 mt-1 w-full bg-neutral-900 border border-neutral-700 rounded-none z-50">
            {sortColumns.map((opt) => (
              <button
                key={opt.value}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-neutral-800 ${sortBy === opt.value ? "bg-neutral-800 text-neutral-300 font-semibold" : "text-neutral-200"}`}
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
            <div className="border-t border-neutral-800 mt-1 flex items-center justify-between px-3 py-2">
              <span className="text-xs text-neutral-400">Sort direction</span>
              <button
                className={`rounded-none border border-neutral-700 px-2 py-0.5 text-xs ml-2 ${sortAsc ? "bg-neutral-800 text-neutral-200" : "bg-neutral-900 text-neutral-400"}`}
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
        placeholder="Filter emcees..."
        className="rounded-none border border-neutral-700 bg-neutral-900 text-sm px-3 py-1.5 focus:outline-none min-w-[180px]"
        aria-label="Filter emcees"
      />
      <button
        type="button"
        onClick={() => {
          const params = new URLSearchParams(searchParams.toString());
          params.set("merge-emcees", "true");
          router.push(`${pathname}?${params.toString()}`, { scroll: false });
        }}
        className="rounded-none border border-neutral-700 bg-neutral-900 text-neutral-200 text-sm px-3 py-1.5 hover:bg-neutral-800 transition-colors flex items-center gap-1.5"
      >
        <Merge size={14} />
        Merge Emcees
      </button>
      <button
        type="button"
        onClick={openAddSheet}
        className="bg-white text-black text-white px-3 py-1.5 rounded-none text-sm font-semibold hover:bg-white transition-colors"
      >
        Add New Emcee
      </button>
    </div>
  );

  if (!mounted) return null;

  return (
    <div className="w-full flex h-full flex-col">
      {headerActionsRoot
        ? createPortal(headerActions, headerActionsRoot)
        : null}

      {isLoading ? (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-neutral-900 border border-neutral-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[2400px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-neutral-800 text-neutral-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-neutral-800 min-w-[320px] w-[320px] text-xs border-r border-neutral-600/50 uppercase font-bold text-neutral-400">
                    Stage Name
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[180px] w-[180px] text-xs border-r border-neutral-600/50">
                    Slug
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[220px] w-[220px] border-r border-neutral-600/50">
                    Real Name
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[180px] w-[180px] border-r border-neutral-600/50">
                    Aliases
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[110px] w-[110px] text-xs border-r border-neutral-600/50">
                    Has Avatar
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[150px] w-[150px] border-r border-neutral-600/50">
                    Gender Identity
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[180px] w-[180px] border-r border-neutral-600/50">
                    Birthdate
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[180px] w-[180px] border-r border-neutral-600/50">
                    Death Date
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[120px] w-[120px] border-r border-neutral-600/50">
                    Debut Year
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[150px] w-[150px] border-r border-neutral-600/50">
                    Hometown
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[160px] w-[160px] border-r border-neutral-600/50">
                    Created At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[160px] w-[160px] border-r border-neutral-600/50">
                    Updated At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-neutral-800 text-neutral-300 min-w-[120px] w-[120px] border-l border-neutral-600/50">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {Array.from({ length: skeletonRowCount }).map((_, index) => (
                  <tr
                    key={index}
                    className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10"
                    style={{ opacity: Math.max(0.35, 1 - index * 0.08) }}
                  >
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-8 w-8 shrink-0 rounded-none bg-neutral-800" />
                        <div className="flex min-w-0 flex-col gap-1">
                          <Skeleton className="h-4 w-28 bg-neutral-800" />
                          <Skeleton className="h-3 w-20 bg-neutral-800" />
                        </div>
                      </div>
                    </td>
                    <td className="min-w-[180px] w-[180px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-24 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-36 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-28 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="min-w-[110px] w-[110px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-10 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-16 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-32 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-32 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-20 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-24 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-28 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-28 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-l border-neutral-600/50">
                        <Skeleton className="h-5 w-20 rounded-none bg-neutral-800" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : !emcees || emcees.length === 0 ? (
        <div className="bg-neutral-900 border border-neutral-800 p-6 text-neutral-400">
          No emcees found yet. Add your first emcee to populate the roster.
        </div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-neutral-900 border border-neutral-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[2400px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-neutral-800 text-neutral-400 text-xs uppercase font-bold">
                <tr>
                  <th
                    className="sticky left-0 top-0 z-50 min-w-[320px] w-[320px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 text-xs hover:text-white transition-colors uppercase font-bold text-neutral-400"
                    onClick={() => handleHeaderSort("stage_name")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "stage_name")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Stage Name"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("stage_name")}>
                        Stage Name
                      </span>
                      {renderSortIndicator("stage_name")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("slug")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "slug")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Slug"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("slug")}>
                        Slug
                      </span>
                      {renderSortIndicator("slug")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[220px] w-[220px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("real_name")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "real_name")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Real Name"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("real_name")}>
                        Real Name
                      </span>
                      {renderSortIndicator("real_name")}
                    </div>
                  </th>
                  <th className="sticky top-0 z-40 min-w-[180px] w-[180px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase">
                    Aliases
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[110px] w-[110px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("has_avatar")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "has_avatar")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Has Avatar"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("has_avatar")}>
                        Has Avatar
                      </span>
                      {renderSortIndicator("has_avatar")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("gender_identity")}
                    onKeyDown={(event) => handleHeaderSortKeyDown(event, "gender_identity")}
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Gender Identity"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("gender_identity")}>Gender Identity</span>
                      {renderSortIndicator("gender_identity")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("birthdate")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "birthdate")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Birthdate"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("birthdate")}>
                        Birthdate
                      </span>
                      {renderSortIndicator("birthdate")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("death_date")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "death_date")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Death Date"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("death_date")}>
                        Death Date
                      </span>
                      {renderSortIndicator("death_date")}
                    </div>
                  </th>
                  <th className="sticky top-0 z-40 min-w-[220px] w-[220px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase">
                    Leagues
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("hometown")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "hometown")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Hometown"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("hometown")}>
                        Hometown
                      </span>
                      {renderSortIndicator("hometown")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[160px] w-[160px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("created_at")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "created_at")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Created At"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("created_at")}>
                        Created At
                      </span>
                      {renderSortIndicator("created_at")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[160px] w-[160px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("updated_at")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "updated_at")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Updated At"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("updated_at")}>
                        Updated At
                      </span>
                      {renderSortIndicator("updated_at")}
                    </div>
                  </th>
                  <th
                    className="sticky right-0 top-0 z-50 min-w-[120px] w-[120px] cursor-pointer whitespace-nowrap border-l border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("status")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "status")
                    }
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
              <tbody className="divide-y divide-neutral-800">
                {paginatedEmcees.map((emcee) => (
                  <tr
                    key={emcee.id}
                    className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10 hover:bg-neutral-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-neutral-600/50 px-3 py-2 text-xs text-neutral-200 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        {emcee.avatar?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-none border border-neutral-700 bg-neutral-800">
                            <Image
                              src={emcee.avatar.public_url}
                              alt=""
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div
                            className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-none border border-neutral-700 bg-neutral-900 text-[10px] font-semibold text-neutral-500 uppercase"
                            style={{ backgroundColor: getFallbackAvatarColor(emcee.stage_name || "") }}
                          >
                            <span className="text-white">
                              {getStageNameInitial(emcee.stage_name)}
                            </span>
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                            onClick={() => openEditSheet(emcee)}
                            title={emcee.stage_name || "Emcee"}
                          >
                            {emcee.stage_name || "—"}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light text-neutral-500">
                            {emcee.id}
                          </div>
                        </div>
                        {emcee.slug && (
                          <Link
                            href={`/emcee/${emcee.slug}`}
                            target="_blank"
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100"
                            aria-label={`Open public profile for ${emcee.stage_name || "emcee"}`}
                            title="Open public emcee profile"
                          >
                            <ExternalLink size={13} />
                          </Link>
                        )}
                      </div>
                    </td>
                    <td className="min-w-[180px] w-[180px] px-3 border-r border-neutral-600/50 text-xs text-neutral-300 font-mono text-[10px] group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {emcee.slug || <span className="text-neutral-500 font-sans">—</span>}
                    </td>
                    <td className="min-w-[220px] w-[220px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {emcee.real_name || <span className="text-neutral-500">—</span>}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[200px] w-[200px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {emcee.aliases || <span className="text-neutral-500">—</span>}
                      </div>
                    </td>
                    <td className="min-w-[110px] w-[110px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {emcee.has_avatar ? "Yes" : "No"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[150px] w-[150px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {emcee.gender_identity
                          ? emcee.gender_identity
                            .split("_")
                            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                            .join(" ")
                          : <span className="text-neutral-500">—</span>}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {emcee.birthdate
                          ? new Date(emcee.birthdate).toLocaleDateString(
                            "en-US",
                            {
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            },
                          )
                          : <span className="text-neutral-500">—</span>}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {emcee.death_date
                          ? new Date(emcee.death_date).toLocaleDateString(
                            "en-US",
                            {
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            },
                          )
                          : <span className="text-neutral-500">—</span>}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[220px] w-[220px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {emcee.leagues && emcee.leagues.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 max-w-full">
                            {emcee.leagues.slice(0, 3).map((league, index) => {
                              const organizationName = league.organization?.name || league.organization_id;
                              const divisionName = league.division?.name;
                              const label = divisionName ? `${organizationName} / ${divisionName}` : organizationName;
                              return (
                                <span
                                  key={`${league.organization_id}:${league.division_id || index}`}
                                  className={`inline-flex items-center rounded-none px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest ${league.is_active ? "bg-green-500/10 text-green-400" : "bg-neutral-800 text-neutral-500"}`}
                                >
                                  {label}
                                </span>
                              );
                            })}
                            {emcee.leagues.length > 3 && (
                              <span className="inline-flex items-center rounded-none px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest bg-neutral-800 text-neutral-500">
                                +{emcee.leagues.length - 3} more
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-neutral-500">—</span>
                        )}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[200px] w-[200px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {emcee.hometown || <span className="text-neutral-500">—</span>}
                      </div>
                    </td>

                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {emcee.created_at
                          ? new Date(emcee.created_at).toLocaleDateString(
                            "en-US",
                            {
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            },
                          )
                          : <span className="text-neutral-500">—</span>}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        {emcee.updated_at
                          ? new Date(emcee.updated_at).toLocaleDateString(
                            "en-US",
                            {
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            },
                          )
                          : <span className="text-neutral-500">—</span>}
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-l border-neutral-600/50">
                        <span
                          className={`inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${emcee.status === "published"
                            ? "bg-green-950/30 text-green-500 border border-green-900/50 -[0_0_10px_rgba(34,197,94,0.1)]"
                            : emcee.status === "unlisted"
                              ? "bg-amber-950/30 text-amber-500 border border-amber-900/50"
                              : "bg-neutral-900 text-neutral-500 border border-neutral-800"
                            }`}
                        >
                          {emcee.status}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Pagination footer always at the bottom of the container */}
          <AdminTableFooter
            page={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            pageSizeOptions={pageSizeOptions}
            totalItems={emcees.length}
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
