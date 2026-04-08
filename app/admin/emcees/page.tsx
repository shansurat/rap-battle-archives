"use client";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import { createEmceeAction, updateEmceeAction } from "./actions";
import EmceeForm from "@/components/admin/emcee-form";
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
  Eye,
  Pencil,
  User,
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
  sex: string | null;
  birthdate: string | null;
  death_date: string | null;
  debut_year: number | null;
  bio_markdown: string | null;
  hometown: string | null;
  crews?: { crew_id: string; is_active_member: boolean }[];
  socials?: { platform_name: string; url: string }[];
  status: string;
  created_at?: string;
  updated_at?: string;
};

export default function EmceesManagementPage() {
  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [rowsDropdownOpen, setRowsDropdownOpen] = useState(false);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [addAvatarPreview, setAddAvatarPreview] = useState<string | null>(null);
  const [editAvatarPreview, setEditAvatarPreview] = useState<string | null>(
    null,
  );
  const [addStageName, setAddStageName] = useState<string>("");
  const [editStageName, setEditStageName] = useState<string>("");
  const [editEmcee, setEditEmcee] = useState<EmceeRow | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const openEditSheet = (emcee: EmceeRow) => {
    setEditEmcee(emcee);
    setEditSheetOpen(true);
    setEditError(null);
  };

  const updateEmcee = async (formData: FormData) => {
    setIsEditing(true);
    setEditError(null);
    try {
      const emcee_id = String(
        formData.get("emcee_id") || editEmcee?.id || "",
      ).trim();
      formData.set("emcee_id", emcee_id);

      const result = await updateEmceeAction(formData);
      if (!result.ok) {
        setEditError(result.error || "Unable to update emcee.");
        return;
      }

      await mutate();
      setEditSheetOpen(false);
      setEditEmcee(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Unable to update emcee.",
      );
    } finally {
      setIsEditing(false);
    }
  };
  const sortColumns: Array<{ label: string; value: keyof EmceeRow }> = [
    { label: "Stage Name", value: "stage_name" },
    { label: "Slug", value: "slug" },
    { label: "Real Name", value: "real_name" },
    { label: "Birthdate", value: "birthdate" },
    { label: "Death Date", value: "death_date" },
    { label: "Debut Year", value: "debut_year" },
    { label: "Sex", value: "sex" },
    { label: "Hometown", value: "hometown" },
    { label: "Status", value: "status" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];
  const [sortBy, setSortBy] = useState<keyof EmceeRow>(sortColumns[0].value);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const rowsDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const fetchEmcees = async (): Promise<EmceeRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("emcees")
      .select(
        `
      id, slug, avatar_id, stage_name, real_name, aliases, sex, birthdate, death_date, debut_year, bio_markdown, hometown, status, created_at, updated_at,
      avatar_image:avatar_id (id, public_url, alt_text, caption, credit, source_url),
      emcee_crews (crew_id, is_active_member),
      emcee_socials (platform_name, url)
    `,
      )
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message || "Unable to fetch emcees.");
    }

    return (data as any[]).map((row) => ({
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
      crews: row.emcee_crews || [],
      socials: row.emcee_socials || [],
    }));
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

  const createEmcee = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const result = await createEmceeAction(formData);
      if (!result.ok) {
        setCreateError(result.error || "Unable to create emcee.");
        return;
      }

      await mutate();
      setAddSheetOpen(false);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Unable to create emcee.",
      );
    } finally {
      setIsCreating(false);
    }
  };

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
      return <ArrowUpDown size={12} className="text-zinc-500 shrink-0" />;
    }

    return sortAsc ? (
      <ArrowUp size={12} className="text-red-400 shrink-0" />
    ) : (
      <ArrowDown size={12} className="text-red-400 shrink-0" />
    );
  };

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

  useEffect(() => {
    if (!rowsDropdownOpen) {
      return;
    }

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        rowsDropdownRef.current &&
        !rowsDropdownRef.current.contains(event.target as Node)
      ) {
        setRowsDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [rowsDropdownOpen]);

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
  const paginatedEmcees = filteredEmcees.slice(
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
        <p className="text-red-400">Error loading emcees: {error.message}</p>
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
              className={`px-2 py-0.5 rounded text-xs border ${sortAsc ? "bg-zinc-800 text-zinc-200 border-zinc-700" : "bg-zinc-900 text-zinc-400 border-zinc-700"}`}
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
                className={`w-full text-left px-3 py-2 text-sm hover:bg-zinc-800 ${sortBy === opt.value ? "bg-zinc-800 text-red-500 font-semibold" : "text-zinc-200"}`}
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
                className={`rounded border border-zinc-700 px-2 py-0.5 text-xs ml-2 ${sortAsc ? "bg-zinc-800 text-zinc-200" : "bg-zinc-900 text-zinc-400"}`}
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
        className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-600 min-w-[180px]"
        aria-label="Filter emcees"
      />
      <button
        type="button"
        onClick={() => setAddSheetOpen(true)}
        className="bg-red-600 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-red-500 transition-colors"
      >
        Add New Emcee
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
            <table className="w-full min-w-[2400px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 text-zinc-200 min-w-[100px] w-[100px] text-xs border-r border-zinc-600/50">
                    ID
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-[100px] z-50 bg-zinc-800 text-zinc-200 min-w-[180px] w-[180px] text-xs border-r border-zinc-600/50">
                    Stage Name
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-[280px] z-50 bg-zinc-800 text-zinc-200 min-w-[180px] w-[180px] text-xs border-r border-zinc-600/50">
                    Slug
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[220px] w-[220px] border-r border-zinc-600/50">
                    Real Name
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-600/50">
                    Aliases
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[80px] w-[80px] border-r border-zinc-600/50">
                    Sex
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-600/50">
                    Birthdate
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-600/50">
                    Death Date
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[120px] w-[120px] border-r border-zinc-600/50">
                    Debut Year
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[150px] w-[150px] border-r border-zinc-600/50">
                    Hometown
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] border-r border-zinc-600/50">
                    Created At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] border-r border-zinc-600/50">
                    Updated At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-[90px] z-50 bg-zinc-800 text-zinc-300 min-w-[120px] w-[120px] border-l border-zinc-600/50">
                    Status
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 text-zinc-300 w-20 min-w-[90px] border-l border-zinc-600/50">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {Array.from({ length: skeletonRowCount }).map((_, index) => (
                  <tr
                    key={index}
                    className="group h-10 odd:bg-zinc-900/30 even:bg-zinc-900/10"
                    style={{ opacity: Math.max(0.35, 1 - index * 0.08) }}
                  >
                    <td className="sticky left-0 z-30 min-w-[140px] w-[140px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky left-[100px] z-30 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-8 w-8 shrink-0 rounded-full bg-zinc-800" />
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky left-[280px] z-30 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-36 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-16 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-20 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-28 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky right-[90px] z-30 p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-600/50">
                        <Skeleton className="h-5 w-20 rounded-full bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[90px] p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-600/50">
                        <Skeleton className="h-8 w-16 rounded-full bg-zinc-800" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : !emcees || emcees.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 p-6 text-zinc-400">
          No emcees found yet. Add your first emcee to populate the roster.
        </div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[2400px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 text-zinc-200 min-w-[100px] w-[100px] text-xs border-r border-zinc-600/50">
                    ID
                  </th>
                  <th
                    className="px-3 py-2 whitespace-nowrap sticky top-0 left-[calc(99px+1rem)] z-50 bg-zinc-800 text-zinc-200 min-w-[180px] w-[180px] text-xs cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("stage_name")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "stage_name")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Stage Name"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Stage Name</span>
                      {renderSortIndicator("stage_name")}
                    </div>
                  </th>
                  <th
                    className="px-3 py-2 whitespace-nowrap sticky top-0 left-[calc(282px+2.5rem)] z-50 bg-zinc-800 text-zinc-200 cursor-pointer hover:text-white min-w-[180px] w-[180px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("slug")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "slug")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Slug"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Slug</span>
                      {renderSortIndicator("slug")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[220px] w-[220px] cursor-pointer hover:text-white border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("real_name")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "real_name")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Real Name"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Real Name</span>
                      {renderSortIndicator("real_name")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-600/50">
                    Aliases
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[80px] w-[80px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("sex")}
                    onKeyDown={(event) => handleHeaderSortKeyDown(event, "sex")}
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Sex"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Sex</span>
                      {renderSortIndicator("sex")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[180px] w-[180px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("birthdate")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "birthdate")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Birthdate"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Birthdate</span>
                      {renderSortIndicator("birthdate")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[180px] w-[180px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("death_date")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "death_date")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Death Date"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Death Date</span>
                      {renderSortIndicator("death_date")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[120px] w-[120px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("debut_year")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "debut_year")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Debut Year"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Debut Year</span>
                      {renderSortIndicator("debut_year")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[150px] w-[150px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("hometown")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "hometown")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Hometown"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Hometown</span>
                      {renderSortIndicator("hometown")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[160px] w-[160px] border-r border-zinc-600/50"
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
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[160px] w-[160px] "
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
                    className="p-2.5 whitespace-nowrap sticky top-0 right-[92px] z-50 bg-zinc-800 cursor-pointer hover:text-white min-w-[120px] w-[120px] border-l border-zinc-600/50"
                    onClick={() => handleHeaderSort("status")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "status")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Status"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Status</span>
                      {renderSortIndicator("status")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 text-zinc-300 w-20 min-w-[90px] border-l border-zinc-600/50">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {paginatedEmcees.map((emcee) => (
                  <tr
                    key={emcee.id}
                    className="group h-10 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[140px] w-[140px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs font-mono font-light whitespace-nowrap text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.id}
                      </div>
                    </td>
                    <td className="sticky left-[calc(99px+1rem)] z-30 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 text-xs whitespace-nowrap text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.avatar && emcee.avatar.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image
                              src={emcee.avatar.public_url}
                              alt={emcee.stage_name || "Avatar"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
                            <User size={16} className="text-zinc-500" />
                          </div>
                        )}
                        <span className="truncate">{emcee.stage_name}</span>
                      </div>
                    </td>
                    <td className="sticky left-[calc(282px+2.5rem)] z-30 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 font-mono text-zinc-200 whitespace-nowrap font-light group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.slug}
                      </div>
                    </td>
                    <td className="min-w-[220px] w-[220px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.real_name || "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.aliases || "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.sex
                          ? emcee.sex.charAt(0).toUpperCase() +
                            emcee.sex.slice(1)
                          : "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.birthdate
                          ? new Date(emcee.birthdate).toLocaleDateString(
                              "en-US",
                              {
                                month: "long",
                                day: "numeric",
                                year: "numeric",
                              },
                            )
                          : "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.death_date
                          ? new Date(emcee.death_date).toLocaleDateString(
                              "en-US",
                              {
                                month: "long",
                                day: "numeric",
                                year: "numeric",
                              },
                            )
                          : "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.debut_year || "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.hometown || "—"}
                      </div>
                    </td>

                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {emcee.created_at
                          ? new Date(emcee.created_at).toLocaleDateString(
                              "en-US",
                              {
                                month: "long",
                                day: "numeric",
                                year: "numeric",
                              },
                            )
                          : "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 ">
                        {emcee.updated_at
                          ? new Date(emcee.updated_at).toLocaleDateString(
                              "en-US",
                              {
                                month: "long",
                                day: "numeric",
                                year: "numeric",
                              },
                            )
                          : "—"}
                      </div>
                    </td>
                    <td className="sticky right-[92px] z-30 p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-l border-zinc-600/50">
                        <span
                          className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                            emcee.status === "published"
                              ? "border border-green-500/30 bg-green-500/20 text-green-400"
                              : emcee.status === "unlisted"
                                ? "border border-yellow-500/30 bg-yellow-500/20 text-yellow-400"
                                : "border border-zinc-600/30 bg-zinc-700/30 text-zinc-400"
                          }`}
                        >
                          {emcee.status}
                        </span>
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[90px] p-0">
                      <div className="absolute inset-0 flex items-center gap-1.5 px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-l border-zinc-600/50">
                        <Link
                          href={
                            emcee.slug ? `/emcees#${emcee.slug}` : "/emcees"
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
                          aria-label={`View ${emcee.stage_name || "emcee"}`}
                          title="View"
                        >
                          <Eye size={14} />
                        </Link>
                        <button
                          type="button"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
                          aria-label={`Edit ${emcee.stage_name || "emcee"}`}
                          title="Edit"
                          onClick={() => openEditSheet(emcee)}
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
          {/* Pagination footer always at the bottom of the container */}
          <div
            className="bg-zinc-900 border-x border-b border-zinc-800 w-full px-0 py-2"
            style={{
              // Not sticky, just at the bottom of flex column
              boxShadow: "0 -2px 8px 0 rgba(0,0,0,0.12)",
            }}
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
                <div className="relative ml-4" ref={rowsDropdownRef}>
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
                          className={`w-full text-left px-3 py-2 text-xs hover:bg-zinc-800 ${pageSize === size ? "bg-zinc-800 text-red-500 font-semibold" : "text-zinc-200"}`}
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
                {emcees.length} record{emcees.length === 1 ? "" : "s"}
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
              {addAvatarPreview ? (
                <Image
                  src={addAvatarPreview}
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
                {addStageName ? (
                  <span className="text-red-500">{addStageName}</span>
                ) : (
                  "New Emcee"
                )}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                Create an emcee without leaving the roster table.
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="overflow-y-auto">
            {createError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                {createError}
              </p>
            ) : null}
            <EmceeForm
              action={createEmcee}
              onAvatarChange={setAddAvatarPreview}
              onStageNameChange={setAddStageName}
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
              {editAvatarPreview ? (
                <Image
                  src={editAvatarPreview}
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
                {editStageName ? (
                  <span className="text-red-500">{editStageName}</span>
                ) : (
                  "Emcee"
                )}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                {editEmcee?.id}
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="overflow-y-auto">
            {editError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                {editError}
              </p>
            ) : null}
            {/* {isEditing ? (
              <p className="mb-4 text-sm text-zinc-400">Updating emcee...</p>
            ) : null} */}
            {editEmcee && (
              <EmceeForm
                key={editEmcee.id}
                action={updateEmcee}
                mode="edit"
                onAvatarChange={setEditAvatarPreview}
                onStageNameChange={setEditStageName}
                onClose={() => setEditSheetOpen(false)}
                initialValues={{
                  id: editEmcee.id,
                  stage_name: editEmcee.stage_name || "",
                  full_name: editEmcee.real_name || "",
                  aliases: editEmcee.aliases || "",
                  hometown: editEmcee.hometown || "",
                  birthdate: editEmcee.birthdate || "",
                  death_date: editEmcee.death_date || "",
                  sex: editEmcee.sex || "",
                  debut_year: editEmcee.debut_year || "",
                  bio: editEmcee.bio_markdown || "",
                  slug: editEmcee.slug || "",
                  avatar: editEmcee.avatar,
                  crews: editEmcee.crews,
                  socials: editEmcee.socials,
                  status: editEmcee.status,
                }}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
