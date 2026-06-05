"use client";
import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import { createCrewAction, deleteCrewAction, updateCrewAction } from "./actions";
import CrewForm from "@/components/admin/forms/crew-form";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ExternalLink,
  Loader2,
  Pencil,
  Users,
  SquareUser,
  FileText,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

type CrewRow = {
  id: string;
  name: string | null;
  slug: string | null;
  status: string;
  aliases: string | null;
  logo: {
    id: string;
    public_url: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
  description: string | null;
  region: string | null;
  country: string | null;
  founded_year: number | null;
  is_active: boolean;
  socials?: { platform: string; url: string }[];
  members?: {
    id: string;
    stage_name: string;
    slug: string;
    avatar_url?: string;
    is_active_member: boolean;
  }[];
  created_at?: string;
  updated_at?: string;
};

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

export default function CrewsManagementPage() {
  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"details" | "members">("details");
  const [addLogoPreview, setAddLogoPreview] = useState<string | null>(null);
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);
  const [addName, setAddName] = useState<string>("");
  const [editName, setEditName] = useState<string>("");
  const [editCrew, setEditCrew] = useState<CrewRow | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const openEditSheet = (crew: CrewRow) => {
    setEditCrew(crew);
    setActiveTab("details");
    setEditSheetOpen(true);
    setEditError(null);
    setDeleteConfirmOpen(false);
    setDeleteConfirmName("");
  };

  const connectedMembersCount = editCrew?.members?.length || 0;
  const expectedDeleteName = (editCrew?.name || "").trim();
  const canConfirmDelete =
    !!expectedDeleteName && deleteConfirmName.trim() === expectedDeleteName;

  const deleteCrew = async () => {
    if (!editCrew?.id) {
      return;
    }

    setIsDeleting(true);
    setEditError(null);

    try {
      const result = await deleteCrewAction(editCrew.id);

      if (!result.ok) {
        setEditError(result.error || "Unable to delete crew.");
        return;
      }

      await mutate();
      setDeleteConfirmOpen(false);
      setDeleteConfirmName("");
      setEditSheetOpen(false);
      setEditCrew(null);
      setEditName("");
      setEditLogoPreview(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Unable to delete crew.");
    } finally {
      setIsDeleting(false);
    }
  };

  const updateCrew = async (formData: FormData) => {
    setIsEditing(true);
    setEditError(null);

    if (!editCrew?.id) {
      setEditError("Crew not found.");
      setIsEditing(false);
      return;
    }

    try {
      formData.set("crew_id", editCrew.id);
      const result = await updateCrewAction(formData);

      if (!result.ok) {
        setEditError(result.error || "Unable to update crew.");
        return;
      }

      await mutate();
      setEditSheetOpen(false);
      setEditCrew(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Unable to update crew.",
      );
    } finally {
      setIsEditing(false);
    }
  };

  const sortColumns: Array<{ label: string; value: keyof CrewRow }> = [
    { label: "Name", value: "name" },
    { label: "Region", value: "region" },
    { label: "Country", value: "country" },
    { label: "Founded Year", value: "founded_year" },
    { label: "Status", value: "status" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];
  const [sortBy, setSortBy] = useState<keyof CrewRow>(sortColumns[0].value);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const fetchCrews = async (): Promise<CrewRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("crews")
      .select(
        `
      id, name, slug, status, aliases, logo_id, description, region, country, founded_year, is_active, created_at, updated_at,
      logo_image:logo_id (id, public_url, alt_text, caption, credit, source_url),
      crew_socials (platform, url),
      emcee_crews (
        is_active_member,
        emcees (id, stage_name, slug, avatar:images (public_url))
      )
    `,
      )
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message || "Unable to fetch crews.");
    }

    return (data as any[]).map((row) => ({
      ...row,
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
      aliases: Array.isArray(row.aliases)
        ? row.aliases.join(", ")
        : row.aliases || "",
      socials: row.crew_socials || [],
      members: row.emcee_crews?.map((ec: any) => ({
        id: ec.emcees.id,
        stage_name: ec.emcees.stage_name,
        slug: ec.emcees.slug,
        avatar_url: ec.emcees.avatar?.public_url,
        is_active_member: ec.is_active_member,
      })) || [],
    }));
  };

  const {
    data: crews = [],
    error,
    isLoading,
    mutate,
  } = useSWR<CrewRow[], Error>("admin-crews", fetchCrews, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  const createCrew = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const result = await createCrewAction(formData);

      if (!result.ok) {
        setCreateError(result.error || "Unable to create crew.");
        return;
      }

      await mutate();
      setAddSheetOpen(false);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Unable to create crew.",
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleHeaderSort = (column: keyof CrewRow) => {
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
    column: keyof CrewRow,
  ) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleHeaderSort(column);
    }
  };

  const renderSortIndicator = (column: keyof CrewRow) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={14} />;
    }

    return sortAsc ? (
      <ArrowUp size={14} className="text-neutral-300" />
    ) : (
      <ArrowDown size={14} className="text-neutral-300" />
    );
  };

  const renderColumnLabelColor = (column: keyof CrewRow) => {
    if (sortBy === column) return "text-neutral-400";
    return "";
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

  // Live filter and sort logic
  let filteredCrews =
    filter.trim() === ""
      ? crews
      : crews.filter((crew) => {
        const q = filter.toLowerCase();
        return (
          (crew.name && crew.name.toLowerCase().includes(q)) ||
          (crew.id && crew.id.toLowerCase().includes(q)) ||
          (typeof crew.aliases === "string" &&
            crew.aliases.toLowerCase().includes(q)) ||
          (crew.region && crew.region.toLowerCase().includes(q)) ||
          (crew.country && crew.country.toLowerCase().includes(q))
        );
      });
  filteredCrews = [...filteredCrews].sort((a, b) => {
    const aVal = a[sortBy] ?? "";
    const bVal = b[sortBy] ?? "";
    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });
  const totalPages = filteredCrews.length
    ? Math.ceil(filteredCrews.length / pageSize)
    : 1;
  const paginatedCrews = filteredCrews.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );
  const skeletonRowCount = Math.max(pageSize, 16);

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-neutral-400">Error loading crews: {error.message}</p>
      </div>
    );
  }

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap justify-end">
      <div className="relative" ref={sortDropdownRef}>
        <button
          type="button"
          className="rounded-none border border-neutral-700 bg-neutral-900 text-neutral-200 text-sm px-3 py-1.5 flex items-center justify-between min-w-[220px] hover:bg-neutral-800"
          onClick={() => setSortDropdownOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={sortDropdownOpen}
        >
          <span className="truncate">
            {sortColumns.find((opt) => opt.value === sortBy)?.label}
          </span>
          <span className="ml-4 flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded-none text-xs border ${sortAsc ? "bg-neutral-800 text-neutral-200 border-neutral-700" : "bg-neutral-900 text-neutral-400 border-neutral-700"}`}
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
        placeholder="Filter crews..."
        className="rounded-none border border-neutral-700 bg-neutral-900 text-neutral-200 text-sm px-3 py-1.5 focus:outline-none min-w-[180px]"
        aria-label="Filter crews"
      />
      <button
        type="button"
        onClick={() => setAddSheetOpen(true)}
        className="bg-white text-black text-white px-3 py-1.5 rounded-none text-sm font-semibold hover:bg-white transition-colors"
      >
        Add New Crew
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
          <div className="bg-neutral-900 border border-neutral-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[1800px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-neutral-800 text-neutral-400 text-xs uppercase font-bold">
                <tr>
                   <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-neutral-800 text-neutral-400 min-w-[320px] w-[320px] border-r border-neutral-600/50 text-xs uppercase font-bold">
                    Crew
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[180px] w-[180px] border-r border-neutral-600/50">
                    Slug
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[200px] w-[200px] border-r border-neutral-600/50">
                    Aliases
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[150px] w-[150px] border-r border-neutral-600/50">
                    Region
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[150px] w-[150px] border-r border-neutral-600/50">
                    Country
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[120px] w-[120px] border-r border-neutral-600/50">
                    Founded
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[100px] w-[100px] border-r border-neutral-600/50">
                    Active
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[180px] w-[180px] border-r border-neutral-600/50 text-center">
                    Created At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-neutral-800 min-w-[180px] w-[180px] text-center">
                    Updated At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-neutral-800 border-l border-neutral-600/50 min-w-[140px] w-[140px]">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {Array.from({ length: skeletonRowCount }).map((_, index) => (
                  <tr
                    key={index}
                    className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10"
                    style={{ opacity: Math.max(0.35, 1 - index * 0.04) }}
                  >
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-8 w-8 rounded-none bg-neutral-800 shrink-0" />
                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                          <Skeleton className="h-4 w-32 bg-neutral-800" />
                          <Skeleton className="h-3 w-20 bg-neutral-800" />
                        </div>
                      </div>
                    </td>
                    <td className="min-w-[150px] w-[150px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-24 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-32 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-24 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-24 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-16 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-5 w-20 rounded-none bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-r border-neutral-600/50">
                        <Skeleton className="h-4 w-28 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black">
                        <Skeleton className="h-4 w-28 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[140px] w-[140px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 bg-neutral-900 group-odd:bg-neutral-900 group-even:bg-black border-l border-neutral-600/50">
                        <Skeleton className="h-5 w-24 rounded-none bg-neutral-800" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : !crews || crews.length === 0 ? (
        <div className="bg-neutral-900 border border-neutral-800 p-6 text-neutral-400">
          No crews found yet. Add your first crew to populate the roster.
        </div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-neutral-900 border border-neutral-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[1800px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-neutral-800 text-neutral-400 text-xs uppercase font-bold">
                <tr>
                  <th
                    className="sticky left-0 top-0 z-50 min-w-[320px] w-[320px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 text-xs hover:text-white transition-colors uppercase font-bold text-neutral-400"
                    onClick={() => handleHeaderSort("name")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "name")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Name"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("name")}>Crew</span>
                      {renderSortIndicator("name")}
                    </div>
                  </th>
                  <th className="sticky top-0 z-40 min-w-[180px] w-[180px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase">
                    Slug
                  </th>
                  <th className="sticky top-0 z-40 min-w-[200px] w-[200px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase">
                    Aliases
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("region")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "region")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Region"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("region")}>Region</span>
                      {renderSortIndicator("region")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("country")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "country")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Country"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("country")}>Country</span>
                      {renderSortIndicator("country")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[120px] w-[120px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("founded_year")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "founded_year")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Founded Year"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("founded_year")}>Founded</span>
                      {renderSortIndicator("founded_year")}
                    </div>
                  </th>
                  <th className="sticky top-0 z-40 min-w-[100px] w-[100px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase">
                    Active
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("created_at")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "created_at")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Created At"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("created_at")}>Created At</span>
                      {renderSortIndicator("created_at")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("updated_at")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "updated_at")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Updated At"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("updated_at")}>Updated At</span>
                      {renderSortIndicator("updated_at")}
                    </div>
                  </th>
                  <th
                    className="sticky right-0 top-0 z-50 min-w-[140px] w-[140px] cursor-pointer whitespace-nowrap border-l border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("status")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "status")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Status"
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("status")}>Status</span>
                      {renderSortIndicator("status")}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {paginatedCrews.map((crew) => (
                  <tr
                    key={crew.id}
                    className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10 hover:bg-neutral-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-neutral-600/50 px-3 py-2 text-xs text-neutral-200 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        {crew.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-none border border-neutral-700 bg-neutral-800">
                            <Image
                              src={crew.logo.public_url}
                              alt=""
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-none border border-neutral-700 bg-neutral-900 text-[10px] font-semibold text-neutral-500 uppercase">
                            {(crew.name || "C").charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                            onClick={() => openEditSheet(crew)}
                            title={crew.name || "Crew"}
                          >
                            {crew.name || "—"}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light text-neutral-500">
                            {crew.id}
                          </div>
                        </div>
                        {crew.slug && (
                          <Link
                            href={`/crews/${crew.slug}`}
                            target="_blank"
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100"
                            aria-label={`Open public page for ${crew.name || "crew"}`}
                            title="Open public crew page"
                          >
                            <ExternalLink size={13} />
                          </Link>
                        )}
                      </div>
                    </td>
                    <td className="min-w-[180px] w-[180px] px-3 border-r border-neutral-600/50 text-xs text-neutral-300 font-mono text-[10px] group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {crew.slug || <span className="text-neutral-500 font-sans">—</span>}
                    </td>
                    <td className="min-w-[200px] w-[200px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {crew.aliases || <span className="text-neutral-500">—</span>}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[150px] w-[150px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {crew.region || <span className="text-neutral-500">—</span>}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[150px] w-[150px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {crew.country || <span className="text-neutral-500">—</span>}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[120px] w-[120px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {crew.founded_year || <span className="text-neutral-500">—</span>}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[100px] w-[100px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-widest ${crew.is_active ? "bg-blue-950/20 text-blue-400 border-blue-900/50 -[0_0_10px_rgba(59,130,246,0.1)]" : "bg-neutral-900 text-neutral-500 border-neutral-800"}`}
                        >
                          {crew.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center justify-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50">
                        {crew.created_at ? formatHumanReadableDate(crew.created_at) : <span className="text-neutral-500">—</span>}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center justify-center px-3 py-2 text-xs text-neutral-300 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        {crew.updated_at ? formatHumanReadableDate(crew.updated_at) : <span className="text-neutral-500">—</span>}
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[140px] w-[140px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 whitespace-nowrap group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-l border-neutral-600/50">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-widest ${crew.status === "published" ? "bg-green-950/30 text-green-500 border border-green-900/50 -[0_0_10px_rgba(34,197,94,0.1)]" : crew.status === "unlisted" ? "bg-amber-950/30 text-amber-500 border border-amber-900/50" : "bg-neutral-900 text-neutral-500 border border-neutral-800"}`}
                        >
                          {crew.status}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Pagination footer */}
          <AdminTableFooter
            page={page}
            totalPages={totalPages}
            pageSize={pageSize}
            pageSizeOptions={pageSizeOptions}
            totalItems={crews.length}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </div>
      )}

      <Sheet open={addSheetOpen} onOpenChange={setAddSheetOpen}>
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-neutral-800 bg-black p-0 text-neutral-100 gap-0"
        >
          <SheetHeader
            className="border-b border-neutral-800 px-6 py-4 flex flex-row items-center gap-4"
            right={
              editCrew?.slug ? (
                <a
                  href={`/crews/${editCrew.slug}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="rounded-none h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white shrink-0"
                  title="Open public crew page"
                >
                  <ExternalLink size={16} />
                </a>
              ) : null
            }
          >
            <div className="relative w-12 h-12 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0">
              {addLogoPreview ? (
                <Image
                  src={addLogoPreview}
                  alt="Preview"
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <Users size={24} className="text-neutral-500" />
              )}
            </div>
            <div>
              <SheetTitle className="text-neutral-100 mt-0">
                Add{" "}
                {addName ? (
                  <span className="text-neutral-300">{addName}</span>
                ) : (
                  "New Crew"
                )}
              </SheetTitle>
              <SheetDescription className="text-neutral-400">
                Create a crew without leaving the roster table.
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {createError ? (
              <p className="mb-4 rounded-none border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-purple-300">
                {createError}
              </p>
            ) : null}
            {isCreating ? (
              <p className="mb-4 text-sm text-neutral-400">Creating crew...</p>
            ) : null}
            <CrewForm
              action={createCrew}
              onLogoChange={setAddLogoPreview}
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
          if (!open) setActiveTab("details");
        }}
      >
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-neutral-800 bg-black p-0 text-neutral-100 gap-0"
        >
          <SheetHeader className="border-b border-neutral-800 px-6 py-4 flex flex-row items-center gap-4">
            <div className="relative w-12 h-12 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0">
              {editLogoPreview ? (
                <Image
                  src={editLogoPreview}
                  alt="Preview"
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <Users size={24} className="text-neutral-500" />
              )}
            </div>
            <div>
              <SheetTitle className="text-neutral-100 mt-0">
                Edit{" "}
                {editName ? (
                  <span className="text-neutral-300">{editName}</span>
                ) : (
                  "Crew"
                )}
              </SheetTitle>
              <SheetDescription className="text-neutral-400">
                Edit crew details without leaving the roster table.
              </SheetDescription>
            </div>

            <div className="ml-auto mr-[calc(48px+1rem)] z-50 flex overflow-hidden border border-neutral-700 bg-neutral-900 rounded-none">
              <button
                type="button"
                onClick={() => setActiveTab("details")}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none transition-colors ${activeTab === "details" ? "bg-neutral-800 text-neutral-300" : "text-neutral-400 hover:text-white hover:bg-neutral-800"}`}
              >
                <FileText size={14} />
                Details
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("members")}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none border-l border-neutral-700 transition-colors ${activeTab === "members" ? "bg-neutral-800 text-neutral-300" : "text-neutral-400 hover:text-white hover:bg-neutral-800"}`}
              >
                <Users size={14} />
                Members
              </button>
            </div>
          </SheetHeader>
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {editCrew ? (
              <div className="border-b border-neutral-800 px-6 py-3 flex items-center justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="border-purple-500/40 text-neutral-400 hover:bg-white text-black/10 hover:text-purple-300"
                  onClick={() => setDeleteConfirmOpen(true)}
                  disabled={isDeleting}
                >
                  Delete crew
                </Button>
              </div>
            ) : null}
            {activeTab === "details" ? (
              <>
                {editError ? (
                  <p className="mb-4 rounded-none border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-purple-300">
                    {editError}
                  </p>
                ) : null}
                {isEditing ? (
                  <p className="mb-4 text-sm text-neutral-400">Updating crew...</p>
                ) : null}
                {editCrew && (
                  <CrewForm
                    key={editCrew.id}
                    mode="edit"
                    action={updateCrew}
                    initialValues={{
                      id: editCrew.id,
                      name: editCrew.name || "",
                      slug: editCrew.slug || "",
                      aliases: editCrew.aliases || "",
                      description: editCrew.description || "",
                      region: editCrew.region || "",
                      country: editCrew.country || "",
                      founded_year: editCrew.founded_year || "",
                      status: editCrew.status,
                      is_active: editCrew.is_active,
                      socials: editCrew.socials || [],
                      logo: editCrew.logo,
                    }}
                    onLogoChange={setEditLogoPreview}
                    onNameChange={setEditName}
                    onClose={() => setEditSheetOpen(false)}
                  />
                )}
              </>
            ) : (
              <div className="space-y-4 px-6 py-5">
                <div className="grid gap-3 grid-cols-1 md:grid-cols-2">
                  {!editCrew?.members || editCrew.members.length === 0 ? (
                    <div className="col-span-full py-8 text-center bg-neutral-900 border border-neutral-800 rounded-none text-neutral-400 text-sm">
                      No members assigned to this crew yet.
                    </div>
                  ) : (
                    editCrew.members.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center gap-3 p-3 rounded-none border border-neutral-800 bg-neutral-900/50 hover:bg-neutral-800/50 transition-colors"
                      >
                        <div className="relative w-10 h-10 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 shrink-0">
                          {member.avatar_url ? (
                            <Image
                              src={member.avatar_url}
                              alt={member.stage_name}
                              fill
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <SquareUser size={18} className="text-neutral-500" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm text-neutral-200 truncate">
                            {member.stage_name}
                          </p>
                          <p className="text-xs text-neutral-500 truncate">
                            {member.slug}
                          </p>
                        </div>
                        <div className="shrink-0 flex items-center">
                          {member.is_active_member ? (
                            <span className="inline-flex px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-widest bg-green-950/30 text-green-500 border border-green-900/50 -[0_0_10px_rgba(34,197,94,0.1)]">
                              ACTIVE
                            </span>
                          ) : (
                            <span className="inline-flex px-2 py-0.5 rounded-none text-[10px] font-semibold bg-neutral-700/30 text-neutral-400 border border-neutral-600/30">
                              INACTIVE
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent className="z-[130]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-400" />
              Delete crew?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. It will permanently delete the crew{" "}
              <span className="font-semibold text-neutral-100">
                {expectedDeleteName || "(unnamed crew)"}
              </span>{" "}
              and remove{" "}
              <span className="font-semibold text-neutral-100">
                {connectedMembersCount}
              </span>{" "}
              member connection{connectedMembersCount === 1 ? "" : "s"} from
              this crew.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <p className="text-sm text-neutral-300">
              Type{" "}
              <span className="font-semibold text-neutral-100">
                {expectedDeleteName || "the crew name"}
              </span>{" "}
              below to confirm.
            </p>
            <Input
              value={deleteConfirmName}
              onChange={(event) => setDeleteConfirmName(event.target.value)}
              placeholder={expectedDeleteName || "Crew name"}
              autoComplete="off"
              spellCheck={false}
              className="border-neutral-700 bg-neutral-900 text-neutral-100"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="bg-white text-black text-white hover:bg-white disabled:cursor-not-allowed disabled:bg-neutral-900 disabled:text-neutral-500 disabled:opacity-60"
              onClick={(event) => {
                event.preventDefault();
                deleteCrew();
              }}
              disabled={isDeleting || !canConfirmDelete}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete crew"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
