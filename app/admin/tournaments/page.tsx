"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import useSWR, { useSWRConfig } from "swr";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import { LoadingState } from "@/components/ui/loading-state";
import { PosterTournamentGeneratorModal } from "@/components/admin/modals/poster-tournament-generator-modal";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ExternalLink,
  Swords,
} from "@/components/ui/icons";

type TournamentRow = {
  id: string;
  name: string | null;
  slug: string | null;
  organization_id: string | null;
  series_id: string | null;
  year: number | null;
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
      slug: string | null;
      logo?: {
        public_url: string;
        alt_text?: string;
      } | null;
    } | null;
  } | null;
  organization?: {
    id: string;
    name: string | null;
    slug: string | null;
    logo?: {
      public_url: string;
      alt_text?: string;
    } | null;
  } | null;
  champion?: Array<{
    id: string;
    stage_name: string | null;
    real_name: string | null;
    avatar?: {
      public_url: string;
      alt_text?: string;
    } | null;
  }> | null;
  runner_up?: Array<{
    id: string;
    stage_name: string | null;
    real_name: string | null;
    avatar?: {
      public_url: string;
      alt_text?: string;
    } | null;
  }> | null;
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
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

const emceeDisplayName = (
  emcee?: { stage_name: string | null; real_name: string | null } | Array<{ stage_name: string | null; real_name: string | null }> | null,
) => {
  if (!emcee) return "-";
  if (Array.isArray(emcee)) {
     return emcee.map((e) => {
       if (e.stage_name && e.real_name) return `${e.stage_name} (${e.real_name})`;
       return e.stage_name || e.real_name || "-";
     }).join(" & ");
  }
  if (emcee.stage_name && emcee.real_name) return `${emcee.stage_name} (${emcee.real_name})`;
  return emcee.stage_name || emcee.real_name || "-";
};

const avatarColors = [
  "bg-white text-black/25 text-purple-100",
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

  const [mounted, setMounted] = useState(false);
  const [headerActionsRoot, setHeaderActionsRoot] = useState<HTMLElement | null>(null);
  const [filter, setFilter] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("year");
  const [sortAsc, setSortAsc] = useState(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [isPosterModalOpen, setIsPosterModalOpen] = useState(false);

  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  const pageSizeOptions = [25, 50, 100, 200];

  const fetchTournaments = async (): Promise<TournamentRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("tournaments")
      .select(`
          id,
          name,
          slug,
          organization_id,
          year,
          series_id,
          poster_id,
          status,
          created_at,
          updated_at,
          series:series_id(
            id,
            name,
            logo:images!tournaments_logo_id_fkey(public_url, alt_text),
            organization:organizations!tournaments_organization_id_fkey(
              id,
              name,
              slug,
              logo:images!leagues_logo_id_fkey(public_url, alt_text)
            )
          ),
          organization:organizations!tournaments_organization_id_fkey(
            id,
            name,
            slug,
            logo:images!leagues_logo_id_fkey(public_url, alt_text)
          ),
          placements:tournament_placements(
            placement,
            emcee:emcees(
              id,
              stage_name,
              real_name,
              avatar:images!emcees_avatar_id_fkey(public_url, alt_text)
            )
          ),
          logo:images!tournaments_logo_id_fkey(id, public_url, alt_text, caption, credit, source_url),
          poster:images!tournaments_poster_id_fkey(id, public_url, alt_text, caption, credit, source_url)
        `)
      .order("year", { ascending: false });

    if (error) throw new Error(error.message || "Unable to fetch tournaments.");

    return (data || []).map((row: any) => ({
      ...row,
      series: (() => {
        const seriesRow = Array.isArray(row.series) ? row.series[0] : row.series;
        if (!seriesRow) return null;
        return {
          id: seriesRow.id,
          name: seriesRow.name,
          logo: seriesRow.logo ? { public_url: seriesRow.logo.public_url, alt_text: seriesRow.logo.alt_text || undefined } : null,
          organization: (() => {
            const leagueRow = Array.isArray(seriesRow.organization) ? seriesRow.organization[0] : seriesRow.organization;
            if (!leagueRow) return null;
            return {
              id: leagueRow.id,
              name: leagueRow.name,
              slug: leagueRow.slug,
              logo: leagueRow.logo ? { public_url: leagueRow.logo.public_url, alt_text: leagueRow.logo.alt_text || undefined } : null,
            };
          })(),
        };
      })(),
      organization: (() => {
        const leagueRow = Array.isArray(row.organization) ? row.organization[0] : row.organization;
        if (!leagueRow) return null;
        return {
          id: leagueRow.id,
          name: leagueRow.name,
          slug: leagueRow.slug,
          logo: leagueRow.logo ? { public_url: leagueRow.logo.public_url, alt_text: leagueRow.logo.alt_text || undefined } : null,
        };
      })(),
      champion: (() => {
        const ps = row.placements?.filter((p: any) => p.placement === 1);
        if (!ps || ps.length === 0) return null;
        const emcees = ps.flatMap((p: any) => Array.isArray(p.emcee) ? p.emcee : [p.emcee]).filter(Boolean);
        return emcees.map((e: any) => ({
          id: e.id,
          stage_name: e.stage_name,
          real_name: e.real_name,
          avatar: e.avatar ? { public_url: e.avatar.public_url, alt_text: e.avatar.alt_text || undefined } : null,
        }));
      })(),
      runner_up: (() => {
        const ps = row.placements?.filter((p: any) => p.placement === 2);
        if (!ps || ps.length === 0) return null;
        const emcees = ps.flatMap((p: any) => Array.isArray(p.emcee) ? p.emcee : [p.emcee]).filter(Boolean);
        return emcees.map((e: any) => ({
          id: e.id,
          stage_name: e.stage_name,
          real_name: e.real_name,
          avatar: e.avatar ? { public_url: e.avatar.public_url, alt_text: e.avatar.alt_text || undefined } : null,
        }));
      })(),
      poster: row.poster ? {
        id: row.poster.id,
        public_url: row.poster.public_url,
        alt_text: row.poster.alt_text || undefined,
        caption: row.poster.caption || undefined,
        credit: row.poster.credit || undefined,
        source_url: row.poster.source_url || undefined,
      } : null,
      logo: row.logo ? {
        id: row.logo.id,
        public_url: row.logo.public_url,
        alt_text: row.logo.alt_text || undefined,
        caption: row.logo.caption || undefined,
        credit: row.logo.credit || undefined,
        source_url: row.logo.source_url || undefined,
      } : null,
    }));
  };

  const { data: tournaments = [], error, isLoading, mutate } = useSWR<TournamentRow[]>("admin-tournaments", fetchTournaments, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  const { mutate: globalMutate } = useSWRConfig();

  const mapTournamentRow = (row: any): TournamentRow => ({
    ...row,
    series: (() => {
      const seriesRow = Array.isArray(row.series) ? row.series[0] : row.series;
      if (!seriesRow) return null;
      return {
        id: seriesRow.id,
        name: seriesRow.name,
        logo: seriesRow.logo ? { public_url: seriesRow.logo.public_url, alt_text: seriesRow.logo.alt_text || undefined } : null,
        organization: (() => {
          const leagueRow = Array.isArray(seriesRow.organization) ? seriesRow.organization[0] : seriesRow.organization;
          if (!leagueRow) return null;
          return {
            id: leagueRow.id,
            name: leagueRow.name,
            slug: leagueRow.slug,
            logo: leagueRow.logo ? { public_url: leagueRow.logo.public_url, alt_text: leagueRow.logo.alt_text || undefined } : null,
          };
        })(),
      };
    })(),
    organization: (() => {
      const leagueRow = Array.isArray(row.organization) ? row.organization[0] : row.organization;
      if (!leagueRow) return null;
      return {
        id: leagueRow.id,
        name: leagueRow.name,
        slug: leagueRow.slug,
        logo: leagueRow.logo ? { public_url: leagueRow.logo.public_url, alt_text: leagueRow.logo.alt_text || undefined } : null,
      };
    })(),
    champion: (() => {
      const ps = row.placements?.filter((p: any) => p.placement === 1);
      if (!ps || ps.length === 0) return null;
      const emcees = ps.flatMap((p: any) => Array.isArray(p.emcee) ? p.emcee : [p.emcee]).filter(Boolean);
      return emcees.map((e: any) => ({
        id: e.id,
        stage_name: e.stage_name,
        real_name: e.real_name,
        avatar: e.avatar ? { public_url: e.avatar.public_url, alt_text: e.avatar.alt_text || undefined } : null,
      }));
    })(),
    runner_up: (() => {
      const ps = row.placements?.filter((p: any) => p.placement === 2);
      if (!ps || ps.length === 0) return null;
      const emcees = ps.flatMap((p: any) => Array.isArray(p.emcee) ? p.emcee : [p.emcee]).filter(Boolean);
      return emcees.map((e: any) => ({
        id: e.id,
        stage_name: e.stage_name,
        real_name: e.real_name,
        avatar: e.avatar ? { public_url: e.avatar.public_url, alt_text: e.avatar.alt_text || undefined } : null,
      }));
    })(),
    poster: row.poster ? {
      id: row.poster.id,
      public_url: row.poster.public_url,
      alt_text: row.poster.alt_text || undefined,
      caption: row.poster.caption || undefined,
      credit: row.poster.credit || undefined,
      source_url: row.poster.source_url || undefined,
    } : null,
    logo: row.logo ? {
      id: row.logo.id,
      public_url: row.logo.public_url,
      alt_text: row.logo.alt_text || undefined,
      caption: row.logo.caption || undefined,
      credit: row.logo.credit || undefined,
      source_url: row.logo.source_url || undefined,
    } : null,
  });

  const fetchSingleTournament = async (tournamentId: string): Promise<TournamentRow | null> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("tournaments")
      .select(`
          id,
          name,
          slug,
          organization_id,
          year,
          series_id,
          poster_id,
          status,
          created_at,
          updated_at,
          series:series_id(
            id,
            name,
            logo:images!tournaments_logo_id_fkey(public_url, alt_text),
            organization:organizations!tournaments_organization_id_fkey(
              id,
              name,
              slug,
              logo:images!leagues_logo_id_fkey(public_url, alt_text)
            )
          ),
          organization:organizations!tournaments_organization_id_fkey(
            id,
            name,
            slug,
            logo:images!leagues_logo_id_fkey(public_url, alt_text)
          ),
          placements:tournament_placements(
            placement,
            emcee:emcees(
              id,
              stage_name,
              real_name,
              avatar:images!emcees_avatar_id_fkey(public_url, alt_text)
            )
          ),
          logo:images!tournaments_logo_id_fkey(id, public_url, alt_text, caption, credit, source_url),
          poster:images!tournaments_poster_id_fkey(id, public_url, alt_text, caption, credit, source_url)
        `)
      .eq("id", tournamentId)
      .single();

    if (error || !data) return null;
    return mapTournamentRow(data);
  };

  useEffect(() => {
    const supabase = createClient();
    console.log("Realtime: Initializing tournaments subscription...");

    const handleRealtimeChange = async (tournamentId: string, isDelete: boolean) => {
      console.log(`Realtime: Processing update for tournament ${tournamentId} (isDelete: ${isDelete})`);
      if (isDelete) {
        mutate((current) => {
          if (!current) return [];
          return current.filter((t) => t.id !== tournamentId);
        }, false);
      } else {
        const updated = await fetchSingleTournament(tournamentId);
        if (updated) {
          mutate((current) => {
            if (!current) return [updated];
            const exists = current.some((t) => t.id === tournamentId);
            if (exists) {
              return current.map((t) => (t.id === tournamentId ? updated : t));
            } else {
              return [updated, ...current];
            }
          }, false);
        } else {
          mutate((current) => {
            if (!current) return [];
            return current.filter((t) => t.id !== tournamentId);
          }, false);
        }
      }

      // Also invalidate dropdowns so they re-fetch fresh options
      globalMutate("dropdown-tournament-series-options");
    };

    const channel = supabase
      .channel(`admin-tournaments-realtime-${Math.random()}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tournaments" },
        (payload) => {
          console.log("Realtime: Change received on tournaments table:", payload);
          const tournamentId = payload.eventType === "DELETE" ? payload.old?.id : payload.new?.id;
          if (tournamentId) {
            handleRealtimeChange(tournamentId, payload.eventType === "DELETE");
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tournament_placements" },
        (payload) => {
          console.log("Realtime: Change received on tournament_placements table:", payload);
          const tournamentId = (payload.old as any)?.tournament_id || (payload.new as any)?.tournament_id;
          if (tournamentId) {
            // We just need to refetch the tournament to get updated placements
            handleRealtimeChange(tournamentId, false);
          }
        }
      )
      .subscribe((status, err) => {
        console.log(`Realtime: Subscription status is ${status}`, err || "");
      });

    return () => {
      console.log("Realtime: Cleaning up tournaments subscription...");
      supabase.removeChannel(channel);
    };
  }, [mutate, globalMutate]);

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
    params.set("add-tournament", "true");
    params.delete("view");
    params.delete("edit-tournament");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const openEditSheet = (tournament: TournamentRow) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", tournament.id);
    if (tournament.name) {
      params.set("name", tournament.name);
    }
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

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

  const handleHeaderSort = (column: SortKey) => {
    if (sortBy === column) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(column);
      setSortAsc(true);
    }
    setSortDropdownOpen(false);
  };

  const handleHeaderSortKeyDown = (event: React.KeyboardEvent<HTMLTableCellElement>, column: SortKey) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleHeaderSort(column);
    }
  };

  const getSortValue = (row: TournamentRow, key: SortKey): string | number => {
    if (key === "series_name") return row.series?.name?.toLowerCase() || "";
    if (key === "league_name") return row.organization?.name?.toLowerCase() || row.series?.organization?.name?.toLowerCase() || "";
    if (key === "champion_name") return emceeDisplayName(row.champion).toLowerCase();
    if (key === "runner_up_name") return emceeDisplayName(row.runner_up).toLowerCase();
    const value = row[key as keyof TournamentRow];
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return value.toLowerCase();
    if (typeof value === "number") return value;
    return String(value).toLowerCase();
  };

  const filtered = tournaments.filter((t) => {
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return (
      t.id.toLowerCase().includes(q) ||
      t.series?.name?.toLowerCase().includes(q) ||
      t.name?.toLowerCase().includes(q) ||
      t.slug?.toLowerCase().includes(q) ||
      t.organization?.name?.toLowerCase().includes(q) ||
      t.series?.organization?.name?.toLowerCase().includes(q) ||
      String(t.year || "").toLowerCase().includes(q) ||
      t.status?.toLowerCase().includes(q) ||
      emceeDisplayName(t.champion).toLowerCase().includes(q) ||
      emceeDisplayName(t.runner_up).toLowerCase().includes(q)
    );
  });

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const aVal = getSortValue(a, sortBy);
      const bVal = getSortValue(b, sortBy);
      if (aVal < bVal) return sortAsc ? -1 : 1;
      if (aVal > bVal) return sortAsc ? 1 : -1;
      return 0;
    });
  }, [filtered, sortBy, sortAsc]);

  const totalPages = sorted.length ? Math.ceil(sorted.length / pageSize) : 1;
  const currentPage = Math.min(page, totalPages);

  const paginatedTournaments = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return sorted.slice(startIndex, startIndex + pageSize);
  }, [sorted, currentPage, pageSize]);
  const skeletonRowCount = Math.max(Math.min(pageSize, 20), 10);

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-neutral-400">Error loading tournaments: {error.message}</p>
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
        placeholder="Filter tournaments..."
        className="min-w-[180px] rounded-none border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm text-neutral-200 focus:outline-none"
      />
      <button
        type="button"
        onClick={() => setIsPosterModalOpen(true)}
        className="flex items-center gap-1.5 rounded-none border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm font-medium text-neutral-200 hover:bg-neutral-800 hover:border-neutral-500 transition-colors"
      >
        Generate from Poster
      </button>
      <button
        type="button"
        onClick={openAddSheet}
        className="rounded-none bg-white text-black px-3 py-1.5 text-sm font-semibold  hover:bg-neutral-200"
      >
        Add New Tournament
      </button>
    </div>
  );

  const renderSortIndicator = (column: SortKey) => {
    if (sortBy !== column) return <ArrowUpDown size={14} />;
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

  if (!mounted) return null;

  return (
    <div className="flex h-full w-full flex-col">
      {headerActionsRoot ? createPortal(headerActions, headerActionsRoot) : null}

      {isLoading ? (
        <div className="flex flex-1 items-center justify-center bg-neutral-900 border border-neutral-800 min-h-[300px]">
          <LoadingState message="Loading Data..." />
        </div>
      ) : (
        <>
          <div className="relative min-h-0 flex-1 overflow-auto border border-neutral-800 bg-neutral-900">
        <table className="w-full min-w-[1910px] table-fixed border-separate border-spacing-0 text-left text-xs">
          <thead className="bg-neutral-800 text-xs font-bold uppercase text-neutral-400">
            <tr>
              <th className="sticky left-0 top-0 z-50 min-w-[320px] w-[320px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 text-xs hover:text-white transition-colors font-bold uppercase text-neutral-400" onClick={() => handleHeaderSort("name")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("name")}>Tournament</span>
                  {renderSortIndicator("name")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[220px] w-[220px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("slug")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("slug")}>Slug</span>
                  {renderSortIndicator("slug")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[200px] w-[200px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("series_name")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("series_name")}>Series</span>
                  {renderSortIndicator("series_name")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[280px] w-[280px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 text-xs font-bold uppercase text-neutral-400 hover:text-white transition-colors" onClick={() => handleHeaderSort("league_name")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("league_name")}>Organization</span>
                  {renderSortIndicator("league_name")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[110px] w-[110px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("year")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("year")}>Year</span>
                  {renderSortIndicator("year")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[220px] w-[220px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("champion_name")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("champion_name")}>Champion</span>
                  {renderSortIndicator("champion_name")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[220px] w-[220px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("runner_up_name")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("runner_up_name")}>Runner-up</span>
                  {renderSortIndicator("runner_up_name")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("created_at")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("created_at")}>Created At</span>
                  {renderSortIndicator("created_at")}
                </div>
              </th>
              <th className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer border-r border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("updated_at")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("updated_at")}>Updated At</span>
                  {renderSortIndicator("updated_at")}
                </div>
              </th>
              <th className="sticky right-0 top-0 z-50 min-w-[140px] w-[140px] cursor-pointer border-l border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white transition-colors" onClick={() => handleHeaderSort("status")}>
                <div className="flex w-full items-center justify-between gap-2 uppercase">
                  <span className={renderColumnLabelColor("status")}>Status</span>
                  {renderSortIndicator("status")}
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800">
            {paginatedTournaments.map((t: TournamentRow) => (
                  <tr key={t.id} className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10 hover:bg-neutral-800/50">
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-neutral-600/50 px-3 py-2 text-xs text-neutral-200 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        {t.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-none border border-neutral-700 bg-neutral-800">
                            <Image src={t.logo.public_url} alt="" fill className="object-cover" />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-none border border-neutral-700 bg-neutral-900">
                            <span className="text-[10px] font-semibold text-neutral-500 uppercase">{(t.name || "T").charAt(0)}</span>
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                            onClick={() => openEditSheet(t)}
                            title={t.name || "Tournament"}
                          >
                            {t.name || "—"}
                          </button>
                          <div className="truncate text-[9px] font-mono font-light text-neutral-500">
                            {t.id}
                          </div>
                        </div>
                        {t.slug && (
                          <Link
                            href={`/tournaments/${t.slug}`}
                            target="_blank"
                            className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100"
                            aria-label={`Open public page for ${t.name || "tournament"}`}
                            title="Open public tournament page in new tab"
                          >
                            <ExternalLink size={13} />
                          </Link>
                        )}
                      </div>
                    </td>
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 font-mono text-[10px] border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">{t.slug || <span className="text-neutral-500 font-sans">—</span>}</td>
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {t.series ? (
                        <Link href={`?edit-tournament-series=${t.series.id}`} className="hover:text-neutral-300 hover:underline">{t.series.name}</Link>
                      ) : (
                        <span className="text-neutral-500">—</span>
                      )}
                    </td>
                    <td className="relative z-0 min-w-[280px] w-[280px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        {(t.organization?.logo?.public_url || t.series?.organization?.logo?.public_url) ? (
                          <div className="relative w-8 h-8 rounded-none overflow-hidden border border-neutral-700 bg-neutral-800 shrink-0">
                            <Image 
                              src={t.organization?.logo?.public_url || t.series?.organization?.logo?.public_url || ""} 
                              alt={(t.organization?.name || t.series?.organization?.name) || "Logo"} 
                              fill 
                              className="object-cover" 
                            />
                          </div>
                        ) : (
                          <div className="relative w-8 h-8 rounded-none overflow-hidden border border-neutral-700 bg-neutral-900 flex items-center justify-center shrink-0 uppercase text-[10px] font-semibold text-neutral-500">
                            {(t.organization?.name || t.series?.organization?.name || "O").charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          {t.organization ? (
                              <Link 
                                href={`?edit-organization=${t.organization.id}&name=${encodeURIComponent(t.organization.name || "")}`}
                                className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                                title={t.organization.name || "Organization"}
                              >
                                {t.organization.name}
                              </Link>
                          ) : t.series?.organization ? (
                              <Link 
                                href={`?edit-organization=${t.series.organization.id}&name=${encodeURIComponent(t.series.organization.name || "")}`}
                                className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                                title={t.series.organization.name || "Organization"}
                              >
                                {t.series.organization.name}
                              </Link>
                          ) : (
                            <span className="text-neutral-500">—</span>
                          )}
                          {(t.organization || t.series?.organization) && (
                            <div className="truncate text-[9px] font-mono font-light text-neutral-500">
                              {t.organization?.id || t.series?.organization?.id}
                            </div>
                          )}
                        </div>
                        {(t.organization || t.series?.organization) ? (
                          (t.organization?.slug || t.series?.organization?.slug) ? (
                            <Link
                              href={`/leagues/${t.organization?.slug || t.series?.organization?.slug}`}
                              target="_blank"
                              className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100"
                              aria-label={`Open public page for ${t.organization?.name || t.series?.organization?.name || "organization"}`}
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
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 font-semibold">{t.year || <span className="text-neutral-500 font-sans">—</span>}</td>
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                       {t.champion && t.champion.length > 0 ? (
                        <div className="flex flex-row flex-wrap gap-2 py-1">
                          {t.champion.map((c: any) => (
                            <div key={c.id} className="flex items-center gap-2">
                              {c.avatar?.public_url && (
                                <div className="h-6 w-6 rounded-none overflow-hidden border border-neutral-700 shrink-0"><Image src={c.avatar.public_url} alt="" width={24} height={24} className="object-cover" /></div>
                              )}
                              <Link href={`?edit-emcee=${c.id}`} className="hover:text-neutral-300 hover:underline truncate">{emceeDisplayName(c)}</Link>
                            </div>
                          ))}
                        </div>
                       ) : <span className="text-neutral-500">—</span>}
                    </td>
                    <td className="relative z-0 p-0 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                       {t.runner_up && t.runner_up.length > 0 ? (
                        <div className="flex flex-row flex-wrap gap-2 py-1">
                          {t.runner_up.map((r: any) => (
                            <div key={r.id} className="flex items-center gap-2">
                              {r.avatar?.public_url && (
                                <div className="h-6 w-6 rounded-none overflow-hidden border border-neutral-700 shrink-0"><Image src={r.avatar.public_url} alt="" width={24} height={24} className="object-cover" /></div>
                              )}
                              <Link href={`?edit-emcee=${r.id}`} className="hover:text-neutral-300 hover:underline truncate">{emceeDisplayName(r)}</Link>
                            </div>
                          ))}
                        </div>
                       ) : <span className="text-neutral-500">—</span>}
                    </td>
                    <td className="relative z-0 p-0 px-3 text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">{formatHumanReadableDate(t.created_at)}</td>
                    <td className="relative z-0 p-0 px-3 text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">{formatHumanReadableDate(t.updated_at)}</td>
                    <td className="sticky right-0 z-30 p-0 px-3 bg-black group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-widest ${t.status === "published" ? "bg-green-950/30 text-green-500 border border-green-900/50 -[0_0_10px_rgba(34,197,94,0.1)]" : t.status === "unlisted" ? "bg-amber-950/30 text-amber-500 border border-amber-900/50" : "bg-neutral-900 text-neutral-500 border border-neutral-800"}`}>
                          {t.status}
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
        </>
      )}

      <PosterTournamentGeneratorModal
        isOpen={isPosterModalOpen}
        onClose={() => setIsPosterModalOpen(false)}
        onSuccess={() => {
          mutate();
        }}
      />
    </div>
  );
}
