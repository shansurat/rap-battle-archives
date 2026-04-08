"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import Image from "next/image";
import TournamentForm from "@/components/admin/tournament-form";
import { createTournamentAction, updateTournamentAction } from "./actions";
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
} from "lucide-react";

type TournamentRow = {
  id: string;
  league_id: string | null;
  name: string;
  year: number | null;
  champion_id: string | null;
  runner_up_id: string | null;
  slug: string;
  description: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  league?: {
    id: string;
    name: string | null;
    logo?: {
      public_url: string;
      alt_text?: string;
    } | null;
  } | null;
  champion?: {
    id: string;
    stage_name: string | null;
    real_name: string | null;
    avatar?: {
      public_url: string;
      alt_text?: string;
    } | null;
  } | null;
  runner_up?: {
    id: string;
    stage_name: string | null;
    real_name: string | null;
    avatar?: {
      public_url: string;
      alt_text?: string;
    } | null;
  } | null;
};

type SortKey = keyof TournamentRow | "league_name" | "champion_name" | "runner_up_name";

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

const emceeDisplayName = (emcee?: { stage_name: string | null; real_name: string | null } | null) => {
  if (!emcee) {
    return "-";
  }

  if (emcee.stage_name && emcee.real_name) {
    return `${emcee.stage_name} (${emcee.real_name})`;
  }

  return emcee.stage_name || emcee.real_name || "-";
};

const avatarColors = [
  "bg-red-600/25 text-red-100",
  "bg-orange-600/25 text-orange-100",
  "bg-amber-600/25 text-amber-100",
  "bg-emerald-600/25 text-emerald-100",
  "bg-cyan-600/25 text-cyan-100",
  "bg-blue-600/25 text-blue-100",
  "bg-violet-600/25 text-violet-100",
  "bg-fuchsia-600/25 text-fuchsia-100",
];

const getAvatarFallbackClasses = (seed: string) => {
  let hash = 0;

  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }

  return avatarColors[hash % avatarColors.length];
};

const getAvatarInitial = (
  emcee: { stage_name: string | null; real_name: string | null },
) => {
  const baseName = emcee.stage_name || emcee.real_name || "";
  return baseName.trim().charAt(0).toUpperCase() || "M";
};

export default function AdminTournamentsPage() {
  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [editName, setEditName] = useState("");
  const [editTournament, setEditTournament] = useState<TournamentRow | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [filter, setFilter] = useState("");

  const sortColumns: Array<{ label: string; value: SortKey }> = [
    { label: "ID", value: "id" },
    { label: "Tournament", value: "name" },
    { label: "Slug", value: "slug" },
    { label: "League", value: "league_name" },
    { label: "Year", value: "year" },
    { label: "Champion", value: "champion_name" },
    { label: "Runner-up", value: "runner_up_name" },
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

  const fetchTournaments = async (): Promise<TournamentRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("tournaments")
      .select(
        `
          id,
          league_id,
          name,
          year,
          champion_id,
          runner_up_id,
          slug,
          description,
          status,
          created_at,
          updated_at,
          league:leagues!tournaments_league_id_fkey(
            id,
            name,
            logo_image:logo_id(public_url, alt_text)
          ),
          champion:emcees!tournaments_champion_id_fkey(
            id,
            stage_name,
            real_name,
            avatar_image:avatar_id(public_url, alt_text)
          ),
          runner_up:emcees!tournaments_runner_up_id_fkey(
            id,
            stage_name,
            real_name,
            avatar_image:avatar_id(public_url, alt_text)
          )
        `,
      )
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message || "Unable to fetch tournaments.");
    }

    return (data || []).map((row: any) => ({
      ...row,
      league: (() => {
        const leagueRow = Array.isArray(row.league) ? row.league[0] : row.league;
        if (!leagueRow) {
          return null;
        }

        return {
          id: leagueRow.id,
          name: leagueRow.name,
          logo: leagueRow.logo_image
            ? {
                public_url: leagueRow.logo_image.public_url,
                alt_text: leagueRow.logo_image.alt_text || undefined,
              }
            : null,
        };
      })(),
      champion: (() => {
        const championRow = Array.isArray(row.champion)
          ? row.champion[0]
          : row.champion;
        if (!championRow) {
          return null;
        }

        return {
          id: championRow.id,
          stage_name: championRow.stage_name,
          real_name: championRow.real_name,
          avatar: championRow.avatar_image
            ? {
                public_url: championRow.avatar_image.public_url,
                alt_text: championRow.avatar_image.alt_text || undefined,
              }
            : null,
        };
      })(),
      runner_up: (() => {
        const runnerUpRow = Array.isArray(row.runner_up)
          ? row.runner_up[0]
          : row.runner_up;
        if (!runnerUpRow) {
          return null;
        }

        return {
          id: runnerUpRow.id,
          stage_name: runnerUpRow.stage_name,
          real_name: runnerUpRow.real_name,
          avatar: runnerUpRow.avatar_image
            ? {
                public_url: runnerUpRow.avatar_image.public_url,
                alt_text: runnerUpRow.avatar_image.alt_text || undefined,
              }
            : null,
        };
      })(),
    }));
  };

  const {
    data: tournaments = [],
    error,
    isLoading,
    mutate,
  } = useSWR<TournamentRow[]>("admin-tournaments", fetchTournaments, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  const createTournament = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const result = await createTournamentAction(formData);
      if (!result.ok) {
        setCreateError(result.error || "Unable to create tournament.");
        return;
      }

      await mutate();
      setAddSheetOpen(false);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Unable to create tournament.",
      );
    } finally {
      setIsCreating(false);
    }
  };

  const updateTournament = async (formData: FormData) => {
    setIsEditing(true);
    setEditError(null);

    try {
      const tournamentId = editTournament?.id || "";
      formData.set("tournament_id", tournamentId);

      const result = await updateTournamentAction(formData);
      if (!result.ok) {
        setEditError(result.error || "Unable to update tournament.");
        return;
      }

      await mutate();
      setEditSheetOpen(false);
      setEditTournament(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Unable to update tournament.",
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

  const openEditSheet = (tournament: TournamentRow) => {
    setEditTournament(tournament);
    setEditSheetOpen(true);
    setEditError(null);
  };

  const renderSortIndicator = (column: SortKey) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={12} className="shrink-0 text-zinc-500" />;
    }

    return sortAsc ? (
      <ArrowUp size={12} className="shrink-0 text-red-400" />
    ) : (
      <ArrowDown size={12} className="shrink-0 text-red-400" />
    );
  };

  const filtered = tournaments.filter((tournament) => {
    if (!filter.trim()) {
      return true;
    }

    const q = filter.toLowerCase();
    return (
      tournament.id.toLowerCase().includes(q) ||
      tournament.name?.toLowerCase().includes(q) ||
      tournament.slug?.toLowerCase().includes(q) ||
      String(tournament.year || "").toLowerCase().includes(q) ||
      tournament.status?.toLowerCase().includes(q) ||
      tournament.league?.name?.toLowerCase().includes(q) ||
      emceeDisplayName(tournament.champion).toLowerCase().includes(q) ||
      emceeDisplayName(tournament.runner_up).toLowerCase().includes(q)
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

  const getSortValue = (row: TournamentRow, key: SortKey): string | number => {
    if (key === "league_name") {
      return row.league?.name?.toLowerCase() || "";
    }

    if (key === "champion_name") {
      return emceeDisplayName(row.champion).toLowerCase();
    }

    if (key === "runner_up_name") {
      return emceeDisplayName(row.runner_up).toLowerCase();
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
  const paginatedTournaments = sorted.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const skeletonRowCount = Math.max(Math.min(pageSize, 20), 10);

  const handlePageInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    let value = parseInt(event.target.value, 10);

    if (Number.isNaN(value) || value < 1) {
      value = 1;
    }

    if (value > totalPages) {
      value = totalPages;
    }

    setPage(value);
  };

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-red-400">Error loading tournaments: {error.message}</p>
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
          aria-haspopup="listbox"
          aria-expanded={sortDropdownOpen}
        >
          <span className="truncate">
            {sortColumns.find((opt) => opt.value === sortBy)?.label}
          </span>
          <span className="ml-4 flex items-center gap-2">
            <span
              className={`rounded border px-2 py-0.5 text-xs ${
                sortAsc
                  ? "border-zinc-700 bg-zinc-800 text-zinc-200"
                  : "border-zinc-700 bg-zinc-900 text-zinc-400"
              }`}
            >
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
                className={`w-full px-3 py-2 text-left text-sm hover:bg-zinc-800 ${
                  sortBy === opt.value
                    ? "bg-zinc-800 font-semibold text-red-500"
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
            <div className="mt-1 flex items-center justify-between border-t border-zinc-800 px-3 py-2">
              <span className="text-xs text-zinc-400">Sort direction</span>
              <button
                className={`ml-2 rounded border border-zinc-700 px-2 py-0.5 text-xs ${
                  sortAsc
                    ? "bg-zinc-800 text-zinc-200"
                    : "bg-zinc-900 text-zinc-400"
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
        placeholder="Filter tournaments..."
        className="min-w-[180px] rounded border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 focus:ring-red-600"
        aria-label="Filter tournaments"
      />

      <button
        type="button"
        onClick={() => setAddSheetOpen(true)}
        className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-red-500"
      >
        Add New Tournament
      </button>
    </div>
  );

  return (
    <div className="flex h-full w-full flex-col">
      {headerActionsRoot ? createPortal(headerActions, headerActionsRoot) : null}

      <div className="relative min-h-0 flex-1 overflow-auto border border-zinc-800 bg-zinc-900">
        <table className="w-full min-w-[1740px] table-fixed border-separate border-spacing-0 text-left text-xs">
          <thead className="bg-zinc-800 text-xs font-bold uppercase text-zinc-400">
            <tr>
              <th
                className="sticky left-0 top-0 z-50 min-w-[120px] w-[120px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 text-xs text-zinc-200 hover:text-white"
                onClick={() => handleHeaderSort("id")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "id")}
                role="button"
                tabIndex={0}
                aria-label="Sort by ID"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>ID</span>
                  {renderSortIndicator("id")}
                </div>
              </th>
              <th
                className="sticky left-[120px] top-0 z-50 min-w-[260px] w-[260px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 text-xs text-zinc-200 hover:text-white"
                onClick={() => handleHeaderSort("name")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "name")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Tournament"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Tournament</span>
                  {renderSortIndicator("name")}
                </div>
              </th>
              <th
                className="sticky left-[380px] top-0 z-50 min-w-[220px] w-[220px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("slug")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "slug")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Slug"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Slug</span>
                  {renderSortIndicator("slug")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[240px] w-[240px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("league_name")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "league_name")}
                role="button"
                tabIndex={0}
                aria-label="Sort by League"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>League</span>
                  {renderSortIndicator("league_name")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[110px] w-[110px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("year")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "year")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Year"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Year</span>
                  {renderSortIndicator("year")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[220px] w-[220px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("champion_name")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "champion_name")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Champion"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Champion</span>
                  {renderSortIndicator("champion_name")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[220px] w-[220px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("runner_up_name")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "runner_up_name")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Runner-up"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Runner-up</span>
                  {renderSortIndicator("runner_up_name")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[140px] w-[140px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("status")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "status")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Published Status"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Published Status</span>
                  {renderSortIndicator("status")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("created_at")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "created_at")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Created At"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Created At</span>
                  {renderSortIndicator("created_at")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("updated_at")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "updated_at")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Updated At"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Updated At</span>
                  {renderSortIndicator("updated_at")}
                </div>
              </th>
              <th className="sticky right-0 top-0 z-50 min-w-[90px] w-[90px] whitespace-nowrap border-l border-zinc-600/50 bg-zinc-800 p-2.5 text-zinc-300">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {isLoading
              ? Array.from({ length: skeletonRowCount }).map((_, idx) => (
                  <tr
                    key={`skeleton-${idx}`}
                    className="group h-10 odd:bg-zinc-900/30 even:bg-zinc-900/10"
                  >
                    <td className="sticky left-0 z-30 min-w-[120px] w-[120px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky left-[120px] z-30 min-w-[260px] w-[260px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-40 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky left-[380px] z-30 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    {Array.from({ length: 7 }).map((__, index) => (
                      <td
                        key={index}
                        className="relative z-0 min-w-[180px] w-[180px] p-0"
                      >
                        <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                          <Skeleton className="h-4 w-24 bg-zinc-800" />
                        </div>
                      </td>
                    ))}
                    <td className="sticky right-0 z-30 min-w-[90px] w-[90px] p-0">
                      <div className="absolute inset-0 flex items-center border-l border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-8 w-8 rounded-full bg-zinc-800" />
                      </div>
                    </td>
                  </tr>
                ))
              : paginatedTournaments.map((tournament) => (
                  <tr
                    key={tournament.id}
                    className="group h-10 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[120px] w-[120px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 px-3 py-2 text-xs text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {tournament.id}
                      </div>
                    </td>
                    <td className="sticky left-[120px] z-30 min-w-[260px] w-[260px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 px-3 py-2 text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        <span className="truncate">{tournament.name || "-"}</span>
                      </div>
                    </td>
                    <td className="sticky left-[380px] z-30 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 px-3 py-2 font-semibold text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {tournament.slug || "-"}
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[240px] w-[240px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-zinc-600/50 px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {tournament.league?.logo?.public_url ? (
                          <div className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image
                              src={tournament.league.logo.public_url}
                              alt={tournament.league.logo.alt_text || tournament.league.name || "League logo"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
                            <span className="text-[10px] font-semibold text-zinc-500">L</span>
                          </div>
                        )}
                        <span className="truncate">{tournament.league?.name || "Global"}</span>
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[110px] w-[110px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {tournament.year || "-"}
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-zinc-600/50 px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {tournament.champion ? (
                          <>
                            {tournament.champion.avatar?.public_url ? (
                              <div className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                                <Image
                                  src={tournament.champion.avatar.public_url}
                                  alt={tournament.champion.avatar.alt_text || emceeDisplayName(tournament.champion)}
                                  fill
                                  className="object-contain"
                                />
                              </div>
                            ) : (
                              <div
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-700 text-[10px] font-semibold ${getAvatarFallbackClasses(
                                  tournament.champion.stage_name || tournament.champion.real_name || "",
                                )}`}
                              >
                                {getAvatarInitial(tournament.champion)}
                              </div>
                            )}
                            <span className="truncate">{emceeDisplayName(tournament.champion)}</span>
                          </>
                        ) : (
                          <span>-</span>
                        )}
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-zinc-600/50 px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {tournament.runner_up ? (
                          <>
                            {tournament.runner_up.avatar?.public_url ? (
                              <div className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                                <Image
                                  src={tournament.runner_up.avatar.public_url}
                                  alt={tournament.runner_up.avatar.alt_text || emceeDisplayName(tournament.runner_up)}
                                  fill
                                  className="object-contain"
                                />
                              </div>
                            ) : (
                              <div
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-700 text-[10px] font-semibold ${getAvatarFallbackClasses(
                                  tournament.runner_up.stage_name || tournament.runner_up.real_name || "",
                                )}`}
                              >
                                {getAvatarInitial(tournament.runner_up)}
                              </div>
                            )}
                            <span className="truncate">{emceeDisplayName(tournament.runner_up)}</span>
                          </>
                        ) : (
                          <span>-</span>
                        )}
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[140px] w-[140px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        <span
                          className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                            tournament.status === "published"
                              ? "border border-green-500/30 bg-green-500/20 text-green-400"
                              : tournament.status === "unlisted"
                                ? "border border-yellow-500/30 bg-yellow-500/20 text-yellow-400"
                                : "border border-zinc-600/30 bg-zinc-700/30 text-zinc-400"
                          }`}
                        >
                          {tournament.status}
                        </span>
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {formatHumanReadableDate(tournament.created_at)}
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {formatHumanReadableDate(tournament.updated_at)}
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[90px] w-[90px] p-0">
                      <div className="absolute inset-0 flex items-center border-l border-zinc-600/50 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        <button
                          type="button"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
                          aria-label={`Edit ${tournament.name || "tournament"}`}
                          title="Edit"
                          onClick={() => openEditSheet(tournament)}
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

      <div className="border-x border-b border-zinc-800 bg-zinc-900 px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-2 text-zinc-400">
            <span>Rows</span>
            <select
              value={pageSize}
              onChange={(event) => {
                const nextSize = Number(event.target.value) || 50;
                setPageSize(nextSize);
                setPage(1);
              }}
              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-200"
              aria-label="Rows per page"
            >
              {pageSizeOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <span>
              {sorted.length === 0
                ? "0 of 0"
                : `${(currentPage - 1) * pageSize + 1}-${Math.min(
                    currentPage * pageSize,
                    sorted.length,
                  )} of ${sorted.length}`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-zinc-700 bg-zinc-900 text-zinc-300 disabled:cursor-not-allowed disabled:opacity-40"
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage <= 1}
              aria-label="Previous page"
            >
              <ChevronLeft size={14} />
            </button>

            <div className="flex items-center gap-1 text-zinc-400">
              <span>Page</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={currentPage}
                onChange={handlePageInput}
                className="h-8 w-16 rounded border border-zinc-700 bg-zinc-900 px-2 text-center text-zinc-200"
                aria-label="Current page"
              />
              <span>of {totalPages}</span>
            </div>

            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-zinc-700 bg-zinc-900 text-zinc-300 disabled:cursor-not-allowed disabled:opacity-40"
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={currentPage >= totalPages}
              aria-label="Next page"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      <Sheet open={addSheetOpen} onOpenChange={setAddSheetOpen}>
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 sm:!max-w-none"
        >
          <SheetHeader className="flex flex-row items-center gap-4 border-b border-zinc-800 px-6 py-4">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
              <span className="text-xl text-zinc-500">T</span>
            </div>
            <div>
              <SheetTitle className="mt-0 text-zinc-100">
                Add {addName ? <span className="text-red-500">{addName}</span> : "New Tournament"}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                Create a tournament without leaving the roster table.
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col">
            {createError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                {createError}
              </p>
            ) : null}
            <TournamentForm
              action={createTournament}
              onNameChange={setAddName}
              onClose={() => setAddSheetOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={editSheetOpen} onOpenChange={setEditSheetOpen}>
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 sm:!max-w-none"
        >
          <SheetHeader className="flex flex-row items-center gap-4 border-b border-zinc-800 px-6 py-4">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
              <span className="text-xl text-zinc-500">T</span>
            </div>
            <div>
              <SheetTitle className="mt-0 text-zinc-100">
                Edit {editName ? <span className="text-red-500">{editName}</span> : "Tournament"}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                {editTournament?.id}
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col">
            {editError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300">
                {editError}
              </p>
            ) : null}
            {editTournament && (
              <TournamentForm
                key={editTournament.id}
                action={updateTournament}
                mode="edit"
                onNameChange={setEditName}
                onClose={() => setEditSheetOpen(false)}
                initialValues={{
                  id: editTournament.id,
                  league_id: editTournament.league_id || "",
                  name: editTournament.name || "",
                  year: editTournament.year,
                  champion_id: editTournament.champion_id || "",
                  runner_up_id: editTournament.runner_up_id || "",
                  slug: editTournament.slug || "",
                  description: editTournament.description || "",
                  status: editTournament.status,
                }}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
