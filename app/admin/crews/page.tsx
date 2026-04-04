"use client";
import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { createCrewAction, deleteCrewAction, updateCrewAction } from "./actions";
import CrewForm from "@/components/admin/crew-form";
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
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Users,
  User,
  FileText,
} from "lucide-react";
import Image from "next/image";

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

type FetchError = {
  message: string;
};

export default function CrewsManagementPage() {
  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [rowsDropdownOpen, setRowsDropdownOpen] = useState(false);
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
  const [isLoading, setIsLoading] = useState(true);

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

      await fetchCrews();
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

      await fetchCrews();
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
  const [crews, setCrews] = useState<CrewRow[]>([]);
  const [error, setError] = useState<FetchError | null>(null);
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const fetchCrews = async () => {
    setIsLoading(true);

    try {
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
        setError(error);
        return;
      }

      const mapped = (data as any[]).map((row) => ({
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
      setError(null);
      setCrews(mapped);
    } finally {
      setIsLoading(false);
    }
  };

  const createCrew = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const result = await createCrewAction(formData);

      if (!result.ok) {
        setCreateError(result.error || "Unable to create crew.");
        return;
      }

      await fetchCrews();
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
      return <ArrowUpDown size={12} className="text-zinc-500 shrink-0" />;
    }

    return sortAsc ? (
      <ArrowUp size={12} className="text-red-400 shrink-0" />
    ) : (
      <ArrowDown size={12} className="text-red-400 shrink-0" />
    );
  };

  useEffect(() => {
    fetchCrews();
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

  const handlePageInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = parseInt(e.target.value, 10);
    if (isNaN(val) || val < 1) val = 1;
    if (val > totalPages) val = totalPages;
    setPage(val);
  };

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-red-400">Error loading crews: {error.message}</p>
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
        placeholder="Filter crews..."
        className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-600 min-w-[180px]"
        aria-label="Filter crews"
      />
      <button
        type="button"
        onClick={() => setAddSheetOpen(true)}
        className="bg-red-600 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-red-500 transition-colors"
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
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[1800px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 text-zinc-200 min-w-[100px] w-[100px] border-r border-zinc-600/50 text-xs">
                    ID
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-[110px] z-50 bg-zinc-800 text-zinc-200 min-w-[200px] w-[200px] border-r border-zinc-600/50 text-xs">
                    Name
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 left-[330px] z-50 bg-zinc-800 min-w-[150px] w-[150px] border-r border-zinc-600/50">
                    Slug
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-600/50">
                    Aliases
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[150px] w-[150px] border-r border-zinc-600/50">
                    Region
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[150px] w-[150px] border-r border-zinc-600/50">
                    Country
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[120px] w-[120px] border-r border-zinc-600/50">
                    Founded
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[80px] w-[80px] border-r border-zinc-600/50">
                    Active
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] border-r border-zinc-600/50">
                    Created At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px]">
                    Updated At
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-[77px] z-50 bg-zinc-800 min-w-[120px] w-[120px] border-l border-zinc-600/50">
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
                        <Skeleton className="h-4 w-20 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky left-[110px] z-30 min-w-[200px] w-[200px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-8 w-8 rounded-full bg-zinc-800" />
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky left-[330px] z-30 min-w-[150px] w-[150px] p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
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
      ) : !crews || crews.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 p-6 text-zinc-400">
          No crews found yet. Add your first crew to populate the roster.
        </div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[1800px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 text-zinc-200 min-w-[100px] w-[100px] border-r border-zinc-600/50 text-xs">
                    ID
                  </th>
                  <th
                    className="px-3 py-2 whitespace-nowrap sticky top-0 left-[110px] z-50 bg-zinc-800 text-zinc-200 min-w-[200px] w-[200px] border-r border-zinc-600/50 text-xs cursor-pointer hover:text-white"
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
                  <th className="p-2.5 whitespace-nowrap sticky top-0 left-[330px] z-50 bg-zinc-800 min-w-[150px] w-[150px] border-r border-zinc-600/50">
                    Slug
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] border-r border-zinc-600/50">
                    Aliases
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[150px] w-[150px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("region")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "region")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Region"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Region</span>
                      {renderSortIndicator("region")}
                    </div>
                  </th>
                  <th
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[150px] w-[150px] border-r border-zinc-600/50"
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
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[120px] w-[120px] border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("founded_year")}
                    onKeyDown={(event) =>
                      handleHeaderSortKeyDown(event, "founded_year")
                    }
                    role="button"
                    tabIndex={0}
                    aria-label="Sort by Founded Year"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span>Founded</span>
                      {renderSortIndicator("founded_year")}
                    </div>
                  </th>
                  <th className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[80px] w-[80px] border-r border-zinc-600/50">
                    Active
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
                    className="p-2.5 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 cursor-pointer hover:text-white min-w-[160px] w-[160px]"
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
                    className="p-2.5 whitespace-nowrap sticky top-0 right-[77px] z-50 bg-zinc-800 cursor-pointer hover:text-white min-w-[120px] w-[120px] border-l border-zinc-600/50"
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
                  <th className="p-2.5 whitespace-nowrap sticky top-0 right-0 z-50 bg-zinc-800 text-zinc-300 border-l border-zinc-600/50 min-w-[70px] w-[70px]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {paginatedCrews.map((crew) => (
                  <tr
                    key={crew.id}
                    className="group h-10 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[100px] w-[100px] p-0">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs whitespace-nowrap text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {crew.id}
                      </div>
                    </td>
                    <td className="sticky left-[110px] z-30 min-w-[200px] w-[200px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 text-xs whitespace-nowrap text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {crew.logo && crew.logo.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image
                              src={crew.logo.public_url}
                              alt={crew.name || "Logo"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
                            <Users size={16} className="text-zinc-500" />
                          </div>
                        )}
                        <span className="truncate">{crew.name}</span>
                      </div>
                    </td>
                    <td className="sticky left-[330px] z-30 min-w-[150px] w-[150px] p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-400 text-xs whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {crew.slug || "—"}
                      </div>
                    </td>
                    <td className="min-w-[180px] w-[180px] z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {crew.aliases || "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {crew.region || "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {crew.country || "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {crew.founded_year || "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${crew.is_active ? "bg-green-500/20 text-green-400 border border-green-500/30" : "bg-zinc-700/30 text-zinc-400 border border-zinc-600/30"}`}
                        >
                          {crew.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50">
                        {crew.created_at
                          ? new Date(crew.created_at).toLocaleDateString(
                              "en-US",
                              {
                                month: "long",
                                day: "numeric",
                                year: "numeric",
                              },
                            )
                          : ""}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative">
                      <div className="absolute inset-0 flex items-center px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {crew.updated_at
                          ? new Date(crew.updated_at).toLocaleDateString(
                              "en-US",
                              {
                                month: "long",
                                day: "numeric",
                                year: "numeric",
                              },
                            )
                          : ""}
                      </div>
                    </td>
                    <td className="sticky right-[77px] z-30 p-0">
                      <div className="absolute inset-0 flex items-center px-2 py-1 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-l border-zinc-600/50">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${crew.status === "published" ? "bg-green-500/20 text-green-400 border border-green-500/30" : crew.status === "unlisted" ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30" : "bg-zinc-700/30 text-zinc-400 border border-zinc-600/30"}`}
                        >
                          {crew.status}
                        </span>
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[70px] p-0">
                      <div className="absolute inset-0 flex items-center gap-1.5 px-2 py-1 text-zinc-300 whitespace-nowrap group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-l border-zinc-600/50">
                        <button
                          type="button"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
                          aria-label={`Edit ${crew.name || "crew"}`}
                          title="Edit"
                          onClick={() => openEditSheet(crew)}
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
          {/* Pagination footer */}
          <div
            className="bg-zinc-900 border-x border-b border-zinc-800 w-full px-0 py-2"
            style={{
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
                {crews.length} record{crews.length === 1 ? "" : "s"}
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
                <Users size={24} className="text-zinc-500" />
              )}
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                Add{" "}
                {addName ? (
                  <span className="text-red-500">{addName}</span>
                ) : (
                  "New Crew"
                )}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                Create a crew without leaving the roster table.
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {createError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                {createError}
              </p>
            ) : null}
            {isCreating ? (
              <p className="mb-4 text-sm text-zinc-400">Creating crew...</p>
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
                <Users size={24} className="text-zinc-500" />
              )}
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                Edit{" "}
                {editName ? (
                  <span className="text-red-500">{editName}</span>
                ) : (
                  "Crew"
                )}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                Edit crew details without leaving the roster table.
              </SheetDescription>
            </div>

            <div className="ml-auto mr-[calc(48px+1rem)] z-50 flex overflow-hidden border border-zinc-700 bg-zinc-900 rounded-md shadow-sm">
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
                onClick={() => setActiveTab("members")}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none border-l border-zinc-700 transition-colors ${activeTab === "members" ? "bg-zinc-800 text-red-500" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
              >
                <Users size={14} />
                Members
              </button>
            </div>
          </SheetHeader>
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {editCrew ? (
              <div className="border-b border-zinc-800 px-6 py-3 flex items-center justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="border-red-500/40 text-red-400 hover:bg-red-500/10 hover:text-red-300"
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
                  <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                    {editError}
                  </p>
                ) : null}
                {isEditing ? (
                  <p className="mb-4 text-sm text-zinc-400">Updating crew...</p>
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
                    <div className="col-span-full py-8 text-center bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-400 text-sm">
                      No members assigned to this crew yet.
                    </div>
                  ) : (
                    editCrew.members.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center gap-3 p-3 rounded-lg border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800/50 transition-colors"
                      >
                        <div className="relative w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 shrink-0">
                          {member.avatar_url ? (
                            <Image
                              src={member.avatar_url}
                              alt={member.stage_name}
                              fill
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <User size={18} className="text-zinc-500" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm text-zinc-200 truncate">
                            {member.stage_name}
                          </p>
                          <p className="text-xs text-zinc-500 truncate">
                            {member.slug}
                          </p>
                        </div>
                        <div className="shrink-0 flex items-center">
                          {member.is_active_member ? (
                            <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold bg-green-500/20 text-green-400 border border-green-500/30">
                              ACTIVE
                            </span>
                          ) : (
                            <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold bg-zinc-700/30 text-zinc-400 border border-zinc-600/30">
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
              <span className="font-semibold text-zinc-100">
                {expectedDeleteName || "(unnamed crew)"}
              </span>{" "}
              and remove{" "}
              <span className="font-semibold text-zinc-100">
                {connectedMembersCount}
              </span>{" "}
              member connection{connectedMembersCount === 1 ? "" : "s"} from
              this crew.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <p className="text-sm text-zinc-300">
              Type{" "}
              <span className="font-semibold text-zinc-100">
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
              className="border-zinc-700 bg-zinc-900 text-zinc-100"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="bg-red-600 text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-zinc-900 disabled:text-zinc-500 disabled:opacity-60"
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
