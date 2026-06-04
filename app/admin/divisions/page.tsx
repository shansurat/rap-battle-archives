"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import Image from "next/image";
import Link from "next/link";
import DivisionForm from "@/components/admin/forms/division-form";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import { createDivisionAction, updateDivisionAction } from "./actions";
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
  Pencil,
  ExternalLink,
} from "lucide-react";

type DivisionRow = {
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
};

type SortKey = keyof DivisionRow | "league_name";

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

export default function AdminDivisionsPage() {
  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [editName, setEditName] = useState("");
  const [editDivision, setEditDivision] = useState<DivisionRow | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [filter, setFilter] = useState("");

  const sortColumns: Array<{ label: string; value: SortKey }> = [
    { label: "ID", value: "id" },
    { label: "Division", value: "name" },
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

  const fetchDivisions = async (): Promise<DivisionRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("divisions")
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
          organization:organizations!divisions_organization_id_fkey(
            id,
            name,
            slug,
            logo_image:logo_id(public_url, alt_text)
          )
        `,
      )
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message || "Unable to fetch divisions.");
    }

    return (data || []).map((row: any) => ({
      ...row,
      organization: (() => {
        const leagueRow = Array.isArray(row.organization) ? row.organization[0] : row.organization;
        if (!leagueRow) {
          return null;
        }

        return {
          id: leagueRow.id,
          name: leagueRow.name,
          slug: leagueRow.slug,
          logo: leagueRow.logo_image
            ? {
                public_url: leagueRow.logo_image.public_url,
                alt_text: leagueRow.logo_image.alt_text || undefined,
              }
            : null,
        };
      })(),
    }));
  };

  const {
    data: divisions = [],
    error,
    isLoading,
    mutate,
  } = useSWR<DivisionRow[]>("admin-divisions", fetchDivisions, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  const createDivision = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const result = await createDivisionAction(formData);
      if (!result.ok) {
        setCreateError(result.error || "Unable to create division.");
        return;
      }

      await mutate();
      setAddSheetOpen(false);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Unable to create division.",
      );
    } finally {
      setIsCreating(false);
    }
  };

  const updateDivision = async (formData: FormData) => {
    setIsEditing(true);
    setEditError(null);

    try {
      const divisionId = editDivision?.id || "";
      formData.set("division_id", divisionId);

      const result = await updateDivisionAction(formData);
      if (!result.ok) {
        setEditError(result.error || "Unable to update division.");
        return;
      }

      await mutate();
      setEditSheetOpen(false);
      setEditDivision(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Unable to update division.",
      );
    } finally {
      setIsEditing(false);
    }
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

  const openEditSheet = (division: DivisionRow) => {
    setEditDivision(division);
    setEditSheetOpen(true);
    setEditError(null);
  };

  const renderSortIndicator = (column: SortKey) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={14} />;
    }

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

  const filtered = divisions.filter((division) => {
    if (!filter.trim()) {
      return true;
    }

    const q = filter.toLowerCase();
    return (
      division.id.toLowerCase().includes(q) ||
      division.name?.toLowerCase().includes(q) ||
      division.slug?.toLowerCase().includes(q) ||
      division.status?.toLowerCase().includes(q) ||
      division.organization?.name?.toLowerCase().includes(q)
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

  const getSortValue = (row: DivisionRow, key: SortKey): string | number => {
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
  const paginatedDivisions = sorted.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const skeletonRowCount = Math.max(Math.min(pageSize, 20), 10);

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-neutral-400">Error loading divisions: {error.message}</p>
      </div>
    );
  }

  const headerActions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <div className="relative" ref={sortDropdownRef}>
        <button
          type="button"
          className="flex min-w-[220px] items-center justify-between rounded-none border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm text-neutral-200 hover:bg-neutral-800"
          onClick={() => setSortDropdownOpen((open) => !open)}
          aria-haspopup="listbox"
          aria-expanded={sortDropdownOpen}
        >
          <span className="truncate">
            {sortColumns.find((opt) => opt.value === sortBy)?.label}
          </span>
          <span className="ml-4 flex items-center gap-2">
            <span
              className={`rounded-none border px-2 py-0.5 text-xs ${
                sortAsc
                  ? "border-neutral-700 bg-neutral-800 text-neutral-200"
                  : "border-neutral-700 bg-neutral-900 text-neutral-400"
              }`}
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
                className={`w-full px-3 py-2 text-left text-sm hover:bg-neutral-800 ${
                  sortBy === opt.value
                    ? "bg-neutral-800 font-semibold text-neutral-300"
                    : "text-neutral-200"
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
            <div className="mt-1 flex items-center justify-between border-t border-neutral-800 px-3 py-2">
              <span className="text-xs text-neutral-400">Sort direction</span>
              <button
                className={`ml-2 rounded-none border border-neutral-700 px-2 py-0.5 text-xs ${
                  sortAsc
                    ? "bg-neutral-800 text-neutral-200"
                    : "bg-neutral-900 text-neutral-400"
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
        placeholder="Filter divisions..."
        className="min-w-[180px] rounded-none border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm text-neutral-200 focus:outline-none"
        aria-label="Filter divisions"
      />

      <button
        type="button"
        onClick={() => setAddSheetOpen(true)}
        className="rounded-none bg-white text-black px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-white"
      >
        Add New Division
      </button>
    </div>
  );

  return (
    <div className="flex h-full w-full flex-col">
      {headerActionsRoot ? createPortal(headerActions, headerActionsRoot) : null}

      <div className="relative min-h-0 flex-1 overflow-auto border border-neutral-800 bg-neutral-900">
        <table className="w-full min-w-[1360px] table-fixed border-separate border-spacing-0 text-left text-xs">
          <thead className="bg-neutral-800 text-xs font-bold uppercase text-neutral-400">
            <tr>
              <th
                className="sticky left-0 top-0 z-50 min-w-[320px] w-[320px] cursor-pointer whitespace-nowrap border-r border-neutral-600/50 bg-neutral-800 p-2.5 text-xs font-bold uppercase text-neutral-400 hover:text-white transition-colors"
                onClick={() => handleHeaderSort("name")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "name")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Division"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("name")}>Division</span>
                  {renderSortIndicator("name")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[220px] w-[220px] cursor-pointer whitespace-nowrap border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors"
                onClick={() => handleHeaderSort("slug")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "slug")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Slug"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("slug")}>Slug</span>
                  {renderSortIndicator("slug")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[280px] w-[280px] cursor-pointer whitespace-nowrap border-r border-neutral-600/50 bg-neutral-800 p-2.5 text-xs font-bold uppercase text-neutral-400 hover:text-white transition-colors"
                onClick={() => handleHeaderSort("league_name")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "league_name")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Organization"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("league_name")}>Organization</span>
                  {renderSortIndicator("league_name")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[140px] w-[140px] cursor-pointer whitespace-nowrap border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors"
                onClick={() => handleHeaderSort("status")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "status")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Published Status"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("status")}>Status</span>
                  {renderSortIndicator("status")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors"
                onClick={() => handleHeaderSort("created_at")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "created_at")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Created Date"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("created_at")}>Created</span>
                  {renderSortIndicator("created_at")}
                </div>
              </th>
              <th
                className="sticky right-0 top-0 z-50 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap border-l border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors"
                onClick={() => handleHeaderSort("updated_at")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "updated_at")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Updated Date"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("updated_at")}>Updated</span>
                  {renderSortIndicator("updated_at")}
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800">
            {isLoading
              ? Array.from({ length: skeletonRowCount }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10">
                    <td className="sticky left-0 z-30 p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-neutral-600/50 bg-neutral-900 px-3 py-2 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        <Skeleton className="h-8 w-8 rounded-none bg-neutral-800" />
                        <Skeleton className="h-4 w-40 bg-neutral-800" />
                      </div>
                    </td>
                    <td colSpan={5} className="group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      <Skeleton className="h-4 w-full bg-neutral-800/30" />
                    </td>
                  </tr>
                ))
              : paginatedDivisions.map((division) => (
                  <tr
                    key={division.id}
                    className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10 hover:bg-neutral-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-neutral-600/50 px-3 py-2 text-xs text-neutral-200 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        <div className="relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-none border border-neutral-700 bg-neutral-900">
                          <span className="text-[10px] font-semibold text-neutral-500">D</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                            onClick={() => openEditSheet(division)}
                            aria-label={`Edit ${division.name || "division"}`}
                            title="Edit division"
                          >
                            {division.name || "-"}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light normal-case text-neutral-500">
                            {division.id}
                          </div>
                        </div>

                      </div>
                    </td>
                    <td className="min-w-[220px] w-[220px] px-3 border-r border-neutral-600/50 text-xs text-neutral-300 font-mono text-[10px] group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {division.slug || <span className="text-neutral-500 font-sans">—</span>}
                    </td>
                    <td className="relative z-0 min-w-[280px] w-[280px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        {division.organization?.logo?.public_url ? (
                          <div className="relative w-8 h-8 rounded-none overflow-hidden border border-neutral-700 bg-neutral-800 shrink-0">
                            <Image
                              src={division.organization.logo.public_url}
                              alt={division.organization.name || "Logo"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative w-8 h-8 rounded-none overflow-hidden border border-neutral-700 bg-neutral-900 flex items-center justify-center shrink-0 uppercase text-[10px] font-semibold text-neutral-500">
                            {(division.organization?.name || "O").charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          {division.organization ? (
                            <>
                              <Link 
                                href={`?edit-organization=${division.organization.id}&name=${encodeURIComponent(division.organization.name || "")}`}
                                className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                                title={division.organization.name || "Organization"}
                              >
                                {division.organization.name}
                              </Link>
                              <div className="truncate text-[9px] font-mono font-light text-neutral-500">
                                {division.organization.id}
                              </div>
                            </>
                          ) : (
                            <span className="text-neutral-500">—</span>
                          )}
                        </div>
                        {division.organization ? (
                          division.organization.slug ? (
                            <Link
                              href={`/leagues/${division.organization.slug}`}
                              target="_blank"
                              className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100"
                              aria-label={`Open public page for ${division.organization.name || "organization"}`}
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
                    <td className="relative z-0 min-w-[140px] w-[140px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-neutral-600/50 px-3 py-2 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        <span
                          className={`inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${
                            division.status === "active"
                              ? "bg-green-950/30 text-green-500 border border-green-900/50 -[0_0_10px_rgba(34,197,94,0.1)]"
                              : division.status === "inactive"
                                ? "bg-amber-950/30 text-amber-500 border border-amber-900/50"
                                : "bg-neutral-900 text-neutral-500 border border-neutral-800"
                          }`}
                        >
                          {division.status === "active"
                            ? "Published"
                            : division.status === "inactive"
                              ? "Unlisted"
                              : division.status === "archived"
                                ? "Draft"
                                : division.status}
                        </span>
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-neutral-600/50 px-3 py-2 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        {formatHumanReadableDate(division.created_at)}
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-neutral-600/50 px-3 py-2 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        {formatHumanReadableDate(division.updated_at)}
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
          className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-neutral-800 bg-black p-0 text-neutral-100 sm:!max-w-none"
        >
          <SheetHeader
            className="flex flex-row items-center gap-4 border-b border-neutral-800 px-6 py-4"
            right={
              editDivision?.slug ? (
                <a
                  href={`/divisions/${editDivision.slug}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="rounded-none h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white shrink-0"
                  title="Open public division page"
                >
                  <ExternalLink size={16} />
                </a>
              ) : null
            }
          >
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-none border border-neutral-700 bg-neutral-900">
              <span className="text-xl text-neutral-500">D</span>
            </div>
            <div>
              <SheetTitle className="mt-0 text-neutral-100">
                Add {addName ? <span className="text-neutral-300">{addName}</span> : "New Division"}
              </SheetTitle>
              <SheetDescription className="text-neutral-400">
                Create a division without leaving the roster table.
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col">
            {createError ? (
              <p className="mb-4 rounded-none border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-purple-300">
                {createError}
              </p>
            ) : null}
            <DivisionForm
              action={createDivision}
              onNameChange={setAddName}
              onClose={() => setAddSheetOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={editSheetOpen} onOpenChange={setEditSheetOpen}>
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-neutral-800 bg-black p-0 text-neutral-100 sm:!max-w-none"
        >
          <SheetHeader className="flex flex-row items-center gap-4 border-b border-neutral-800 px-6 py-4">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-none border border-neutral-700 bg-neutral-900">
              <span className="text-xl text-neutral-500">D</span>
            </div>
            <div>
              <SheetTitle className="mt-0 text-neutral-100">
                Edit {editName ? <span className="text-neutral-300">{editName}</span> : "Division"}
              </SheetTitle>
              <SheetDescription className="text-neutral-400">
                {editDivision?.id}
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col">
            {editError ? (
              <p className="mb-4 rounded-none border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-purple-300">
                {editError}
              </p>
            ) : null}
            {editDivision && (
              <DivisionForm
                key={editDivision.id}
                action={updateDivision}
                mode="edit"
                onNameChange={setEditName}
                onClose={() => setEditSheetOpen(false)}
                initialValues={{
                  id: editDivision.id,
                  organization_id: editDivision.organization_id || "",
                  name: editDivision.name || "",
                  slug: editDivision.slug || "",
                  status: editDivision.status,
                  description: editDivision.description || "",
                }}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
