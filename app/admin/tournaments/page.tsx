"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import TournamentForm from "@/components/admin/forms/tournament-form";
import AdminTableFooter from "@/components/admin/admin-table-footer";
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
  Pencil,
  ExternalLink,
  FileText,
  Swords,
} from "lucide-react";

type TournamentRow = {
  id: string;
  name: string | null;
  slug: string | null;
  organization_id: string | null;
  series_id: string | null;
  year: number | null;
  champion_id: string | null;
  runner_up_id: string | null;
  poster_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  series?: {
    id: string;
    name: string | null;
    logo?: {
      public_url: string;
      alt_text?: string;
    } | null;
    organization?: {
      id: string;
      name: string | null;
      logo?: {
        public_url: string;
        alt_text?: string;
      } | null;
    } | null;
  } | null;
  organization?: {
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
  poster?: {
    id: string;
    public_url: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
  logo?: {
    id: string;
    public_url: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
};

type SortKey =
  | keyof TournamentRow
  | "series_name"
  | "league_name"
  | "champion_name"
  | "runner_up_name";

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

const emceeDisplayName = (
  emcee?: { stage_name: string | null; real_name: string | null } | null,
) => {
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

const getAvatarInitial = (emcee: {
  stage_name: string | null;
  real_name: string | null;
}) => {
  const baseName = emcee.stage_name || emcee.real_name || "";
  return baseName.trim().charAt(0).toUpperCase() || "M";
};

export default function AdminTournamentsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [headerActionsRoot, setHeaderActionsRoot] =
    useState<HTMLElement | null>(null);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [editName, setEditName] = useState("");
  const [editTournament, setEditTournament] = useState<TournamentRow | null>(
    null,
  );
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [filter, setFilter] = useState("");
  const [activeTab, setActiveTab] = useState<"details" | "battles">("details");
  const [addLogoPreview, setAddLogoPreview] = useState<string | null>(null);
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);

  const { data: tournamentBattles, isLoading: loadingBattles } = useSWR(
    editTournament && activeTab === "battles"
      ? ["tournament_battles", editTournament.id]
      : null,
    async ([, id]) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("battles")
        .select(
          `
          id,
          slug,
          status,
          battle_format,
          battle_participants(
            billed_as,
            team_side,
            is_winner,
            emcee:emcees(stage_name, real_name)
          ),
          battle_tags(
            tag:tags(name)
          ),
          battle_youtube_parts(
            part_index,
            youtube_video:youtube_videos(youtube_id)
          )
        `,
        )
        .eq("tournament_id", id);

      if (error) throw error;

      return (data || []).map((battle: any) => {
        const videoParts = Array.isArray(battle.battle_youtube_parts)
          ? [...battle.battle_youtube_parts].sort(
              (a: any, b: any) => (a.part_index || 0) - (b.part_index || 0),
            )
          : [];
        const primaryPart = videoParts[0] || null;
        const primaryVideo = primaryPart?.youtube_video
          ? Array.isArray(primaryPart.youtube_video)
            ? primaryPart.youtube_video[0]
            : primaryPart.youtube_video
          : null;

        return {
          id: battle.id,
          title: battle.slug
            ? battle.slug
                .split("-")
                .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
                .join(" ")
            : "Untitled Battle",
          status: battle.status,
          youtube_id: primaryVideo?.youtube_id || null,
          battle_format: battle.battle_format,
          battle_tags: (battle.battle_tags || [])
            .map((t: any) => (Array.isArray(t.tag) ? t.tag[0]?.name : t.tag?.name))
            .filter(Boolean),
          participants: (battle.battle_participants || []).map((p: any) => ({
            billedAs: p.billed_as,
            teamSide: p.team_side,
            isWinner: p.is_winner,
          })),
        };
      });
    },
  );

  const sortColumns: Array<{ label: string; value: SortKey }> = [
    { label: "ID", value: "id" },
    { label: "Series", value: "series_name" },
    { label: "Name", value: "name" },
    { label: "Slug", value: "slug" },
    { label: "Organization", value: "league_name" },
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
          name,
          slug,
          organization_id,
          year,
          champion_id,
          runner_up_id,
          series_id,
          poster_id,
          status,
          created_at,
          updated_at,
          series:tournament_series!tournaments_series_id_fkey(
            id,
            name,
            logo:images!tournament_series_logo_id_fkey(public_url, alt_text),
            organization:organizations!tournament_series_organization_id_fkey(
              id,
              name,
              logo:images!leagues_logo_id_fkey(public_url, alt_text)
            )
          ),
          organization:organizations!tournaments_organization_id_fkey(
            id,
            name,
            logo:images!leagues_logo_id_fkey(public_url, alt_text)
          ),
          champion:emcees!tournaments_champion_id_fkey(
            id,
            stage_name,
            real_name,
            avatar:images!emcees_avatar_id_fkey(public_url, alt_text)
          ),
          runner_up:emcees!tournaments_runner_up_id_fkey(
            id,
            stage_name,
            real_name,
            avatar:images!emcees_avatar_id_fkey(public_url, alt_text)
          ),
          logo:images!tournaments_logo_id_fkey(id, public_url, alt_text, caption, credit, source_url),
          poster:images!tournaments_poster_id_fkey(id, public_url, alt_text, caption, credit, source_url)
        `,
      )
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message || "Unable to fetch tournaments.");
    }

    return (data || []).map((row: any) => ({
      ...row,
      series: (() => {
        const seriesRow = Array.isArray(row.series)
          ? row.series[0]
          : row.series;
        if (!seriesRow) {
          return null;
        }

        return {
          id: seriesRow.id,
          name: seriesRow.name,
          logo: seriesRow.logo
            ? {
                public_url: seriesRow.logo.public_url,
                alt_text: seriesRow.logo.alt_text || undefined,
              }
            : null,
          organization: (() => {
            const leagueRow = Array.isArray(seriesRow.organization)
              ? seriesRow.organization[0]
              : seriesRow.organization;

            if (!leagueRow) {
              return null;
            }

            return {
              id: leagueRow.id,
              name: leagueRow.name,
              logo: leagueRow.logo
                ? {
                    public_url: leagueRow.logo.public_url,
                    alt_text: leagueRow.logo.alt_text || undefined,
                  }
                : null,
            };
          })(),
        };
      })(),
      organization: (() => {
        const leagueRow = Array.isArray(row.organization)
          ? row.organization[0]
          : row.organization;
        if (!leagueRow) {
          return null;
        }

        return {
          id: leagueRow.id,
          name: leagueRow.name,
          logo: leagueRow.logo
            ? {
                public_url: leagueRow.logo.public_url,
                alt_text: leagueRow.logo.alt_text || undefined,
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
          avatar: championRow.avatar
            ? {
                public_url: championRow.avatar.public_url,
                alt_text: championRow.avatar.alt_text || undefined,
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
          avatar: runnerUpRow.avatar
            ? {
                public_url: runnerUpRow.avatar.public_url,
                alt_text: runnerUpRow.avatar.alt_text || undefined,
              }
            : null,
        };
      })(),
      poster: row.poster
        ? {
            id: row.poster.id,
            public_url: row.poster.public_url,
            alt_text: row.poster.alt_text || undefined,
            caption: row.poster.caption || undefined,
            credit: row.poster.credit || undefined,
            source_url: row.poster.source_url || undefined,
          }
        : null,
      logo: row.logo
        ? {
            id: row.logo.id,
            public_url: row.logo.public_url,
            alt_text: row.logo.alt_text || undefined,
            caption: row.logo.caption || undefined,
            credit: row.logo.credit || undefined,
            source_url: row.logo.source_url || undefined,
          }
        : null,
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

  type TournamentActionResult =
    | { ok: true; id?: string }
    | { ok: false; error: string };

  const createTournament = async (
    formData: FormData,
  ): Promise<TournamentActionResult> => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const result = await createTournamentAction(formData);
      if (!result.ok) {
        setCreateError(result.error || "Unable to create tournament.");
        return result;
      }

      await mutate();
      setAddSheetOpen(false);
      return result;
    } catch (err) {
      const error =
        err instanceof Error ? err.message : "Unable to create tournament.";
      setCreateError(error);
      return { ok: false, error };
    } finally {
      setIsCreating(false);
    }
  };

  const updateTournament = async (
    formData: FormData,
  ): Promise<TournamentActionResult> => {
    setIsEditing(true);
    setEditError(null);

    try {
      const tournamentId = editTournament?.id || "";
      formData.set("tournament_id", tournamentId);

      const result = await updateTournamentAction(formData);
      if (!result.ok) {
        setEditError(result.error || "Unable to update tournament.");
        return result;
      }

      await mutate();
      setEditSheetOpen(false);
      setEditTournament(null);
      return result;
    } catch (err) {
      const error =
        err instanceof Error ? err.message : "Unable to update tournament.";
      setEditError(error);
      return { ok: false, error };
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

  const openAddSheet = () => {
    setAddSheetOpen(true);
    setCreateError(null);
    setAddName("");
    setAddLogoPreview(null);
  };

  const openEditSheet = (tournament: TournamentRow) => {
    setEditTournament(tournament);
    setEditSheetOpen(true);
    setEditError(null);
    setEditName(tournament.name || "");
    setEditLogoPreview(tournament.logo?.public_url || null);
    setActiveTab("details");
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
      tournament.series?.name?.toLowerCase().includes(q) ||
      tournament.name?.toLowerCase().includes(q) ||
      tournament.slug?.toLowerCase().includes(q) ||
      tournament.organization?.name?.toLowerCase().includes(q) ||
      tournament.series?.organization?.name?.toLowerCase().includes(q) ||
      String(tournament.year || "")
        .toLowerCase()
        .includes(q) ||
      tournament.status?.toLowerCase().includes(q) ||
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
    if (key === "series_name") {
      return row.series?.name?.toLowerCase() || "";
    }

    if (key === "league_name") {
      return (
        row.organization?.name?.toLowerCase() ||
        row.series?.organization?.name?.toLowerCase() ||
        ""
      );
    }

    if (key === "champion_name") {
      return emceeDisplayName(row.champion).toLowerCase();
    }

    if (key === "runner_up_name") {
      return emceeDisplayName(row.runner_up).toLowerCase();
    }

    const value = row[key as keyof TournamentRow];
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

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-red-400">
          Error loading tournaments: {error.message}
        </p>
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
        onClick={openAddSheet}
        className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-red-500"
      >
        Add New Tournament
      </button>
    </div>
  );

  return (
    <div className="flex h-full w-full flex-col">
      {headerActionsRoot
        ? createPortal(headerActions, headerActionsRoot)
        : null}

      <div className="relative min-h-0 flex-1 overflow-auto border border-zinc-800 bg-zinc-900">
        <table className="w-full min-w-[1910px] table-fixed border-separate border-spacing-0 text-left text-xs">
          <thead className="bg-zinc-800 text-xs font-bold uppercase text-zinc-400">
            <tr>
              <th
                className="sticky left-0 top-0 z-50 min-w-[220px] w-[220px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 text-xs text-zinc-200 hover:text-white"
                onClick={() => handleHeaderSort("name")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "name")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Name"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Name</span>
                  {renderSortIndicator("name")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[220px] w-[220px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 text-xs text-zinc-200 hover:text-white"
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
                className="sticky top-0 z-40 min-w-[200px] w-[200px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 text-xs text-zinc-200 hover:text-white"
                onClick={() => handleHeaderSort("series_name")}
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "series_name")
                }
                role="button"
                tabIndex={0}
                aria-label="Sort by Series"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Series</span>
                  {renderSortIndicator("series_name")}
                </div>
              </th>
              <th
                className="sticky top-0 z-40 min-w-[220px] w-[220px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("league_name")}
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "league_name")
                }
                role="button"
                tabIndex={0}
                aria-label="Sort by Organization"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Organization</span>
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
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "champion_name")
                }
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
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "runner_up_name")
                }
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
                className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap border-r border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("created_at")}
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "created_at")
                }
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
                onKeyDown={(event) =>
                  handleHeaderSortKeyDown(event, "updated_at")
                }
                role="button"
                tabIndex={0}
                aria-label="Sort by Updated At"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Updated At</span>
                  {renderSortIndicator("updated_at")}
                </div>
              </th>
              <th
                className="sticky right-0 top-0 z-50 min-w-[140px] w-[140px] cursor-pointer whitespace-nowrap border-l border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white"
                onClick={() => handleHeaderSort("status")}
                onKeyDown={(event) => handleHeaderSortKeyDown(event, "status")}
                role="button"
                tabIndex={0}
                aria-label="Sort by Published Status"
              >
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span>Status</span>
                  {renderSortIndicator("status")}
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {isLoading
              ? Array.from({ length: skeletonRowCount }).map((_, idx) => (
                  <tr
                    key={`skeleton-${idx}`}
                    className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10"
                  >
                    <td className="sticky left-0 z-30 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 gap-2">
                        <Skeleton className="h-8 w-8 shrink-0 rounded-full bg-zinc-800" />
                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                          <Skeleton className="h-4 w-32 bg-zinc-800" />
                          <Skeleton className="h-3 w-20 bg-zinc-800" />
                        </div>
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[200px] w-[200px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-40 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[110px] w-[110px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-12 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-32 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[180px] w-[180px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-24 bg-zinc-800" />
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[140px] w-[140px] p-0">
                      <div className="absolute inset-0 flex items-center border-l border-zinc-600/50 bg-zinc-900 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                        <Skeleton className="h-4 w-20 bg-zinc-800" />
                      </div>
                    </td>
                  </tr>
                ))
              : paginatedTournaments.map((tournament) => (
                  <tr
                    key={tournament.id}
                    className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-zinc-600/50 px-3 py-2 text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {tournament.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image
                              src={tournament.logo.public_url}
                              alt={tournament.logo.alt_text || tournament.name || "Tournament logo"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900 text-[11px] font-semibold text-zinc-500 uppercase">
                            {(tournament.name || "T").charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-red-500 focus-visible:text-red-500"
                            onClick={() => openEditSheet(tournament)}
                            aria-label={`Edit ${tournament.name || "tournament"}`}
                            title="Edit tournament"
                          >
                            {tournament.name || "—"}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light normal-case text-zinc-500">
                            {tournament.id}
                          </div>
                        </div>
                        {tournament.slug && tournament.status !== "draft" ? (
                          <Link
                            href={`/tournaments/${tournament.slug}`}
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-300 opacity-0 pointer-events-none transition-all group-hover:opacity-100 group-hover:pointer-events-auto hover:bg-zinc-700 hover:text-white"
                            aria-label={`Open public page for ${tournament.name || "tournament"}`}
                            title="Open public tournament page in new tab"
                            target="_blank"
                          >
                            <ExternalLink size={13} />
                          </Link>
                        ) : (
                          <span
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-600 opacity-0 transition-opacity group-hover:opacity-100"
                            aria-hidden="true"
                          >
                            <ExternalLink size={13} />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-zinc-600/50 px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 font-mono font-light">
                        {tournament.slug || "-"}
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[200px] w-[200px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-zinc-600/50 px-3 py-2 text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {tournament.series ? (
                          <>
                            {tournament.series.logo?.public_url ? (
                              <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                                <Image
                                  src={tournament.series.logo.public_url}
                                  alt={
                                    tournament.series.logo.alt_text ||
                                    tournament.series.name ||
                                    "Tournament series logo"
                                  }
                                  fill
                                  className="object-cover"
                                />
                              </div>
                            ) : (
                              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
                                <span className="text-[10px] font-semibold text-zinc-500 uppercase">
                                  {(tournament.series.name || "S").charAt(0)}
                                </span>
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <Link
                                href="/admin/tournament-series"
                                className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-red-500 focus-visible:text-red-500"
                                title={tournament.series.name || "Series"}
                              >
                                {tournament.series.name || "-"}
                              </Link>
                              <div className="truncate text-[9px] font-mono font-light normal-case text-zinc-500">
                                {tournament.series.id}
                              </div>
                            </div>
                            <Link
                              href="/admin/tournament-series"
                              className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-300 opacity-0 transition-all group-hover:opacity-100 hover:bg-zinc-700 hover:text-white"
                              aria-label={`View ${tournament.series.name || "series"}`}
                              title="View tournament series"
                            >
                              <ExternalLink size={13} />
                            </Link>
                          </>
                        ) : (
                          <span className="text-zinc-500 text-xs">—</span>
                        )}
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[220px] w-[220px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-zinc-600/50 px-3 py-2 text-xs whitespace-nowrap text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        {tournament.organization?.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image
                              src={tournament.organization.logo.public_url}
                              alt={
                                tournament.organization.logo.alt_text ||
                                tournament.organization.name ||
                                "Organization logo"
                              }
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
                            <span className="text-[10px] font-semibold text-zinc-500 uppercase">
                              {(tournament.organization?.name || tournament.series?.organization?.name || "L").charAt(0)}
                            </span>
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const orgId = tournament.organization?.id || tournament.series?.organization?.id;
                              if (orgId) {
                                const params = new URLSearchParams(searchParams.toString());
                                params.set("edit-organization", orgId);
                                params.delete("add-organization");
                                router.push(`${pathname}?${params.toString()}`, { scroll: false });
                              }
                            }}
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-red-500 focus-visible:text-red-500"
                            title={tournament.organization?.name || "Organization"}
                          >
                            {tournament.organization?.name || tournament.series?.organization?.name || "—"}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light normal-case text-zinc-500">
                            {tournament.organization?.id || tournament.series?.organization?.id || ""}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-300 opacity-0 transition-all group-hover:opacity-100 hover:bg-zinc-700 hover:text-white"
                          aria-label={`View ${tournament.organization?.name || "organization"}`}
                          title="View organization"
                        >
                          <ExternalLink size={13} />
                        </button>
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[110px] w-[110px] p-0">
                      <div className="absolute inset-0 flex items-center border-r border-zinc-600/50 px-3 py-2 font-semibold text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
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
                                  alt={
                                    tournament.champion.avatar.alt_text ||
                                    emceeDisplayName(tournament.champion)
                                  }
                                  fill
                                  className="object-contain"
                                />
                              </div>
                            ) : (
                              <div
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-700 text-[10px] font-semibold ${getAvatarFallbackClasses(
                                  tournament.champion.stage_name ||
                                    tournament.champion.real_name ||
                                    "",
                                )}`}
                              >
                                {getAvatarInitial(tournament.champion)}
                              </div>
                            )}
                            <span className="truncate">
                              {emceeDisplayName(tournament.champion)}
                            </span>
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
                                  alt={
                                    tournament.runner_up.avatar.alt_text ||
                                    emceeDisplayName(tournament.runner_up)
                                  }
                                  fill
                                  className="object-contain"
                                />
                              </div>
                            ) : (
                              <div
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-700 text-[10px] font-semibold ${getAvatarFallbackClasses(
                                  tournament.runner_up.stage_name ||
                                    tournament.runner_up.real_name ||
                                    "",
                                )}`}
                              >
                                {getAvatarInitial(tournament.runner_up)}
                              </div>
                            )}
                            <span className="truncate">
                              {emceeDisplayName(tournament.runner_up)}
                            </span>
                          </>
                        ) : (
                          <span>-</span>
                        )}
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
                    <td className="sticky right-0 z-30 min-w-[140px] w-[140px] p-0">
                      <div className="absolute inset-0 flex items-center border-l border-zinc-600/50 px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                            tournament.status === "published"
                              ? "bg-green-500/20 text-green-400 border border-green-500/30"
                              : tournament.status === "unlisted"
                                ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30"
                                : "bg-zinc-700/30 text-zinc-400 border border-zinc-600/30"
                          }`}
                        >
                          {tournament.status}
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
          className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 sm:!max-w-none"
        >
          <SheetHeader
            className="flex flex-row items-center gap-4 border-b border-zinc-800 px-6 py-4"
            right={
              editTournament?.slug ? (
                <Link
                  href={`/tournaments/${editTournament.slug}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="rounded-full h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white shrink-0"
                  title="Open public tournament page"
                >
                  <ExternalLink size={16} />
                </Link>
              ) : null
            }
          >
            <div className="relative w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
              {addLogoPreview ? (
                <Image
                  src={addLogoPreview}
                  alt="Preview"
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase text-white"
                  style={{
                    backgroundColor: `hsl(${Math.abs((addName || "Tournament").split("").reduce((a, b) => a + b.charCodeAt(0), 0)) % 360}, 70%, 50%)`,
                  }}
                >
                  {(addName || "Tournament").trim().charAt(0).toUpperCase() || "?"}
                </div>
              )}
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                {addName || "New Tournament"}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                Create a tournament without leaving the roster table.
              </SheetDescription>
            </div>
          </SheetHeader>
          <div className="flex-1 min-h-0 flex flex-col overflow-y-auto">
            {createError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300 mx-6 mt-4">
                {createError}
              </p>
            ) : null}
            <TournamentForm
              action={createTournament}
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
          className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 sm:!max-w-none"
        >
          <SheetHeader
            className="flex flex-row items-center gap-4 border-b border-zinc-800 px-6 py-4"
            right={
              editTournament?.slug ? (
                <Link
                  href={`/tournaments/${editTournament.slug}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="rounded-full h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white shrink-0"
                  title="Open public tournament page"
                >
                  <ExternalLink size={16} />
                </Link>
              ) : null
            }
          >
            <div className="relative w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
              {editLogoPreview ? (
                <Image
                  src={editLogoPreview}
                  alt="Preview"
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase text-white"
                  style={{
                    backgroundColor: `hsl(${Math.abs((editName || editTournament?.name || "Tournament").split("").reduce((a, b) => a + b.charCodeAt(0), 0)) % 360}, 70%, 50%)`,
                  }}
                >
                  {(editName || editTournament?.name || "Tournament")
                    .trim()
                    .charAt(0)
                    .toUpperCase() || "?"}
                </div>
              )}
            </div>
            <div>
              <SheetTitle className="text-zinc-100 mt-0">
                {editName || editTournament?.name || "Tournament"}
              </SheetTitle>
              <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600">
                {editTournament?.id || "—"}
              </SheetDescription>
            </div>

            <div className="ml-auto z-50 flex overflow-hidden border border-zinc-700 bg-zinc-900 rounded-md shadow-sm">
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
                onClick={() => setActiveTab("battles")}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none transition-colors ${activeTab === "battles" ? "bg-zinc-800 text-red-500" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
              >
                <Swords size={14} />
                Battles
              </button>
            </div>
          </SheetHeader>
          <div className="flex-1 min-h-0 flex flex-col overflow-y-auto">
            {editError ? (
              <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300 mx-6 mt-4">
                {editError}
              </p>
            ) : null}
            {editTournament && (
              activeTab === "details" ? (
                <TournamentForm
                  key={editTournament.id}
                  action={updateTournament}
                  mode="edit"
                  onLogoChange={setEditLogoPreview}
                  onNameChange={setEditName}
                  onClose={() => setEditSheetOpen(false)}
                  initialValues={{
                    id: editTournament.id,
                    name: editTournament.name || "",
                    slug: editTournament.slug || "",
                    organization_id: editTournament.organization_id || "",
                    series_id: editTournament.series_id || "",
                    year: editTournament.year,
                    champion_id: editTournament.champion_id || "",
                    runner_up_id: editTournament.runner_up_id || "",
                    status: editTournament.status,
                    logo: editTournament.logo
                      ? {
                          id: editTournament.logo.id,
                          public_url: editTournament.logo.public_url,
                          alt_text: editTournament.logo.alt_text || "",
                          caption: editTournament.logo.caption || "",
                          credit: editTournament.logo.credit || "",
                          source_url: editTournament.logo.source_url || "",
                        }
                      : null,
                    poster: editTournament.poster
                      ? {
                          id: editTournament.poster.id,
                          public_url: editTournament.poster.public_url,
                          alt_text: editTournament.poster.alt_text || "",
                          caption: editTournament.poster.caption || "",
                          credit: editTournament.poster.credit || "",
                          source_url: editTournament.poster.source_url || "",
                        }
                      : null,
                  }}
                />
              ) : (
                <div className="flex flex-col overflow-hidden">
                  <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-6 py-2 shrink-0">
                    <h3 className="text-lg font-semibold text-zinc-100">
                      {tournamentBattles
                        ? `${tournamentBattles.length} Battles`
                        : "Battles"}
                    </h3>
                    {tournamentBattles && tournamentBattles.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {Object.entries(
                          tournamentBattles.reduce((acc: any, b: any) => {
                            const f = b.battle_format || "Unknown";
                            acc[f] = (acc[f] || 0) + 1;
                            return acc;
                          }, {}),
                        ).map(([f, c]) => (
                          <div
                            key={f as string}
                            className="flex items-center gap-1.5 rounded-sm border border-zinc-800 bg-zinc-900/80 px-1.5 py-[2px] shadow-sm"
                          >
                            <span className="text-[10px] font-bold text-zinc-300">
                              {c as number}
                            </span>
                            <span className="text-[9px] font-mono tracking-widest uppercase text-zinc-500">
                              {f as string}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2">
                    {loadingBattles ? (
                      <div className="space-y-2">
                        <Skeleton className="h-20 w-full bg-zinc-800/50" />
                        <Skeleton className="h-20 w-full bg-zinc-800/50" />
                        <Skeleton className="h-20 w-full bg-zinc-800/50" />
                      </div>
                    ) : tournamentBattles && tournamentBattles.length > 0 ? (
                      tournamentBattles.map((battle: any) => (
                        <div
                          key={battle.id}
                          className="flex overflow-hidden p-2 rounded-md border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800/50 transition-colors"
                        >
                          {battle.youtube_id ? (
                            <div className="h-16 w-28 shrink-0 relative rounded overflow-hidden mr-3 bg-zinc-950">
                              <Image
                                src={`https://img.youtube.com/vi/${battle.youtube_id}/mqdefault.jpg`}
                                alt={battle.title}
                                fill
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="h-16 w-28 shrink-0 relative rounded overflow-hidden mr-3 bg-zinc-800 flex items-center justify-center">
                              <Swords size={20} className="text-zinc-600" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-zinc-200">
                                {battle.participants?.length > 0 ? (
                                  (() => {
                                    const teams = battle.participants.reduce(
                                      (acc: any, p: any) => {
                                        const side = p.teamSide || "unknown";
                                        if (!acc[side]) acc[side] = [];
                                        acc[side].push(p);
                                        return acc;
                                      },
                                      {},
                                    );
                                    const teamArray = Object.entries(teams);
                                    return (
                                      <>
                                        {teamArray.map(
                                          (
                                            [_, players]: [string, any],
                                            teamIdx: number,
                                          ) => (
                                            <span
                                              key={teamIdx}
                                              className="flex items-center gap-1.5"
                                            >
                                              {teamIdx > 0 && (
                                                <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">
                                                  vs
                                                </span>
                                              )}
                                              {(players as any[]).map(
                                                (p: any, playerIdx: number) => (
                                                  <span
                                                    key={`${teamIdx}-${playerIdx}`}
                                                    className="flex items-center gap-1.5"
                                                  >
                                                    {playerIdx > 0 && (
                                                      <span className="text-xs font-bold tracking-widest text-zinc-600">
                                                        /
                                                      </span>
                                                    )}
                                                    <span className="text-sm font-semibold text-zinc-200 hover:text-red-500 hover:underline cursor-pointer transition-colors">
                                                      {p.billedAs ||
                                                        "Unknown"}
                                                    </span>
                                                  </span>
                                                ),
                                              )}
                                            </span>
                                          ),
                                        )}
                                      </>
                                    );
                                  })()
                                ) : (
                                  <span className="text-sm font-semibold text-zinc-400">
                                    No participant labels
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {battle.battle_format && (
                                <span className="inline-flex items-center rounded border border-zinc-700 bg-zinc-800/50 px-2 py-0.5 text-[9px] font-semibold text-zinc-300">
                                  {battle.battle_format}
                                </span>
                              )}
                              {battle.battle_tags &&
                                Array.isArray(battle.battle_tags) &&
                                battle.battle_tags.map((tag: string) => (
                                  <span
                                    key={tag}
                                    className="inline-flex items-center rounded border border-zinc-700 bg-zinc-800/50 px-2 py-0.5 text-[9px] font-semibold text-zinc-300"
                                  >
                                    {tag}
                                  </span>
                                ))}
                            </div>
                          </div>
                          <div className="flex flex-col items-end justify-between ml-2">
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${battle.status === "published" ? "bg-green-500/10 text-green-500" : "bg-zinc-800 text-zinc-400"}`}
                            >
                              {battle.status}
                            </span>
                            {battle.isWinner && (
                              <span className="text-[9px] text-yellow-500 font-bold uppercase tracking-widest flex items-center gap-1 bg-yellow-500/10 px-1.5 py-0.5 rounded">
                                <Swords size={10} /> Winner
                              </span>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="rounded border border-zinc-800 bg-zinc-900/50 p-6 text-center text-sm text-zinc-500 mt-4">
                        No battles associated with this tournament yet.
                      </div>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
