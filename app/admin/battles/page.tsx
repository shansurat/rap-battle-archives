"use client";

import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  createBattleAction,
  updateBattleAction,
} from "./actions";
import BattleForm from "@/components/admin/forms/battle-form";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import BattleVideosTab from "@/components/admin/sections/battle-videos-tab";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Pencil,
  Video,
  Trophy,
  Swords,
  Layout,
  FileText,
  Users,
  Youtube,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ExternalLink,
} from "lucide-react";
import Image from "next/image";

type BattleRow = {
  id: string;
  slug: string | null;
  event_id: string | null;
  tournament_id: string | null;
  division_id: string | null;
  tournament_stage: string | null;
  battle_format: string | null;
  vocal_format: string | null;
  primary_language: string | null;
  is_promo: boolean;
  status: string;
  created_at?: string;
  updated_at?: string;

  event?: {
    id: string;
    event_name: string | null;
    slug: string | null;
    organization?: {
      id: string;
      name: string | null;
      slug: string | null;
      logo?: {
        public_url: string;
      } | null;
    } | null;
  } | null;
  tournament?: { id: string; name: string | null; slug: string | null; year: number | null } | null;
  division?: { name: string | null } | null;
  host?: { stage_name: string | null } | null;
  participants: {
    id: string;
    emcee_id: string;
    team_side: string;
    is_winner: boolean;
    billed_as: string | null;
    representing_organization_id: string | null;
    emcee_name: string;
    emcee_slug: string | null;
  }[];
  visual_title: string;
  youtube_parts: {
    id: string;
    youtube_video_id: string;
    part_index: number;
    part_label: string | null;
    timestamp_start: string | null;
    timestamp_end: string | null;
    youtube_video: {
      id: string;
      youtube_id: string;
      youtube_title: string;
    } | null;
  }[];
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

const battleSelectQuery = `
  id, slug, event_id, tournament_id, division_id, tournament_stage, battle_format, vocal_format, primary_language, is_promo, host_id, guest_host_name, status, created_at, updated_at,
  event:events(
    id, 
    event_name, 
    slug, 
    organization:organizations(
      id, 
      name, 
      slug, 
      logo_image:logo_id(public_url)
    )
  ),
  tournament:tournaments(id, name, slug, year),
  division:divisions(id, name),
  host:emcees(id, stage_name),
  battle_participants(id, emcee_id, team_side, is_winner, billed_as, representing_organization_id, emcee:emcees(id, stage_name, real_name, slug)),
  battle_youtube_parts(id, youtube_video_id, part_index, part_label, timestamp_start, timestamp_end, youtube_video:youtube_videos(id, youtube_id, youtube_title, duration_seconds))
`;

function mapBattleRow(row: any): BattleRow {
  // Defensive check for nested relationships that might come as arrays
  const eventRow = Array.isArray(row.event) ? row.event[0] : row.event;
  const tournamentRow = Array.isArray(row.tournament) ? row.tournament[0] : row.tournament;
  const divisionRow = Array.isArray(row.division) ? row.division[0] : row.division;
  const hostRow = Array.isArray(row.host) ? row.host[0] : row.host;

  const participants = (row.battle_participants || []).map((p: any) => ({
    id: p.id,
    emcee_id: p.emcee_id,
    team_side: p.team_side,
    is_winner: p.is_winner,
    representing_organization_id: p.representing_organization_id,
    billed_as: p.billed_as,
    emcee_name: p.billed_as || p.emcee?.stage_name || p.emcee?.real_name || "Unknown Emcee",
    emcee_slug: p.emcee?.slug || null,
  }));

  const youtube_parts = (row.battle_youtube_parts || []).map((p: any) => ({
    id: p.id,
    youtube_video_id: p.youtube_video_id,
    part_index: p.part_index,
    part_label: p.part_label,
    timestamp_start: p.timestamp_start,
    timestamp_end: p.timestamp_end,
    youtube_video: p.youtube_video ? {
      id: p.youtube_video.id,
      youtube_id: p.youtube_video.youtube_id,
      youtube_title: p.youtube_video.youtube_title,
      duration_seconds: p.youtube_video.duration_seconds,
    } : null,
  }));

  let visual_title = row.slug || "Unknown Battle";
  if (participants.length > 0) {
    const sides = Array.from(new Set(participants.map((p: any) => p.team_side))).sort() as string[];
    const sideStrings = sides.map(side =>
      participants
        .filter((p: any) => p.team_side === side)
        .map((p: any) => p.emcee_name)
        .join(" / ")
    );

    if (sideStrings.length > 1) {
      visual_title = sideStrings.join(" vs ");
    } else if (sideStrings.length === 1) {
      visual_title = `${sideStrings[0]} Exhibition`;
    }
  }

  const leagueRowRaw = eventRow?.organization;
  const leagueRow = Array.isArray(leagueRowRaw) ? leagueRowRaw[0] : leagueRowRaw;

  const logoRowRaw = leagueRow?.logo_image;
  const logoRow = Array.isArray(logoRowRaw) ? logoRowRaw[0] : logoRowRaw;

  return {
    ...row,
    event: eventRow ? {
      id: eventRow.id,
      event_name: eventRow.event_name,
      slug: eventRow.slug,
      organization: leagueRow ? {
        id: leagueRow.id,
        name: leagueRow.name,
        slug: leagueRow.slug,
        logo: logoRow ? { public_url: logoRow.public_url } : null
      } : null
    } : null,
    tournament: tournamentRow ? {
      id: tournamentRow.id,
      name: tournamentRow.name,
      slug: tournamentRow.slug,
      year: tournamentRow.year
    } : null,
    division: divisionRow ? {
      name: divisionRow.name
    } : null,
    host: hostRow ? {
      stage_name: hostRow.stage_name
    } : null,
    participants,
    visual_title,
    youtube_parts,
  };
}

export default function BattlesManagementPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [headerActionsRoot, setHeaderActionsRoot] = useState<HTMLElement | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<"add" | "edit">("add");
  const [editBattle, setEditBattle] = useState<BattleRow | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<"details" | "participants" | "videos">("details");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const openEditSheet = (battle: BattleRow) => {
    setSheetMode("edit");
    setSheetOpen(true);
    setEditBattle(battle);
    setActiveTab("details");
    setEditError(null);
  };

  const openAddSheet = () => {
    setSheetMode("add");
    setSheetOpen(true);
    setCreateError(null);
    setEditError(null);
    setEditBattle(null);
  };

  const updateBattle = async (formData: FormData) => {
    setIsEditing(true);
    setEditError(null);
    try {
      const battle_id = String(
        formData.get("battle_id") || editBattle?.id || "",
      ).trim();
      formData.set("battle_id", battle_id);

      const result = await updateBattleAction(formData);
      if (!result.ok) {
        setEditError(result.error || "Unable to update battle.");
        return result;
      }

      await mutate();
      setSheetOpen(false);
      return result;
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Unable to update battle.");
      return { ok: false, error: err instanceof Error ? err.message : "Unable to update battle." };
    } finally {
      setIsEditing(false);
    }
  };

  const sortColumns: Array<{ label: string; value: keyof BattleRow | "event_name" | "tournament_name" }> = [
    { label: "Visual Title", value: "visual_title" },
    { label: "Slug", value: "slug" },
    { label: "Event", value: "event_name" },
    { label: "Tournament", value: "tournament_name" },
    { label: "Format", value: "battle_format" },
    { label: "Vocal Format", value: "vocal_format" },
    { label: "Language", value: "primary_language" },
    { label: "Status", value: "status" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];

  const [sortBy, setSortBy] = useState<keyof BattleRow | "event_name" | "tournament_name">("created_at");
  const [sortAsc, setSortAsc] = useState<boolean>(false); // default to desc
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const fetchBattles = async (): Promise<BattleRow[]> => {
    const supabase = createClient();
    let allData: any[] = [];
    const PAGE_SIZE = 1000;
    let from = 0;
    let to = PAGE_SIZE - 1;
    let hasMore = true;

    while (hasMore) {
      const { data, error } = await supabase
        .from("battles")
        .select(battleSelectQuery)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (error) {
        throw new Error(error.message || "Unable to fetch battles.");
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

    return allData.map(mapBattleRow);
  };

  const {
    data: battles = [],
    error,
    isLoading,
    mutate,
  } = useSWR<BattleRow[], Error>("admin-battles-v3", fetchBattles, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  const createBattle = async (formData: FormData) => {
    setIsCreating(true);
    setCreateError(null);

    try {
      const result = await createBattleAction(formData);
      if (!result.ok) {
        setCreateError(result.error || "Unable to create battle.");
        return result;
      }

      const updatedBattles = await mutate();
      
      // Find the newly created battle in the updated list
      const newlyCreatedBattle = updatedBattles?.find(b => b.id === result.id);
      
      if (newlyCreatedBattle) {
        setEditBattle(newlyCreatedBattle);
        setSheetMode("edit");
        setActiveTab("details");
      } else {
        setSheetOpen(false);
      }
      
      return result;
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Unable to create battle.");
      return { ok: false, error: err instanceof Error ? err.message : "Unable to create battle." };
    } finally {
      setIsCreating(false);
    }
  };

  const handleHeaderSort = (column: keyof BattleRow | "event_name" | "tournament_name") => {
    if (sortBy === column) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(column);
      setSortAsc(true);
    }
    setSortDropdownOpen(false);
    setPage(1);
  };

  const renderSortIndicator = (column: keyof BattleRow | "event_name" | "tournament_name") => {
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
    if (sheetOpen && sheetMode === "add") {
      setCreateError(null);
    }
  }, [sheetOpen, sheetMode]);

  useEffect(() => {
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

  let filteredBattles = filter.trim() === "" ? battles : battles.filter((battle) => {
    const q = filter.toLowerCase();
    return (
      (battle.visual_title && battle.visual_title.toLowerCase().includes(q)) ||
      (battle.slug && battle.slug.toLowerCase().includes(q)) ||
      (battle.event?.event_name && battle.event.event_name.toLowerCase().includes(q)) ||
      (battle.tournament?.name && battle.tournament.name.toLowerCase().includes(q))
    );
  });

  filteredBattles = [...filteredBattles].sort((a, b) => {
    let aVal: any;
    let bVal: any;

    if (sortBy === "event_name") {
      aVal = a.event?.event_name || "";
      bVal = b.event?.event_name || "";
    } else if (sortBy === "tournament_name") {
      aVal = a.tournament?.name || "";
      bVal = b.tournament?.name || "";
    } else {
      aVal = a[sortBy as keyof BattleRow] ?? "";
      bVal = b[sortBy as keyof BattleRow] ?? "";
    }

    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });

  const totalPages = filteredBattles.length ? Math.ceil(filteredBattles.length / pageSize) : 1;
  const currentPage = Math.min(page, totalPages);
  const paginatedBattles = filteredBattles.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const skeletonRowCount = Math.max(pageSize, 16);

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-red-400">Error loading battles: {error.message}</p>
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
        >
          <span className="truncate">{sortColumns.find((opt) => opt.value === sortBy)?.label}</span>
          <span className="ml-4 flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded text-xs border ${sortAsc ? "bg-zinc-800 text-zinc-200 border-zinc-700" : "bg-zinc-900 text-zinc-400 border-zinc-700"}`}>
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
        placeholder="Filter battles..."
        className="rounded border border-zinc-700 bg-zinc-900 text-zinc-200 text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-600 min-w-[180px]"
      />
      <button
        type="button"
        onClick={openAddSheet}
        className="bg-red-600 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-red-500 transition-colors"
      >
        Add New Battle
      </button>
    </div>
  );

  return (
    <div className="w-full flex h-full flex-col">
      {mounted && headerActionsRoot ? createPortal(headerActions, headerActionsRoot) : null}

      {isLoading ? (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[1680px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="sticky top-0 left-0 z-50 min-w-[350px] w-[350px] bg-zinc-800 p-2.5 border-r border-zinc-600/50 uppercase">Battle</th>
                  <th className="sticky top-0 z-40 min-w-[200px] w-[200px] bg-zinc-800 p-2.5 border-r border-zinc-600/50 uppercase">Slug</th>
                  <th className="sticky top-0 z-40 min-w-[280px] w-[280px] bg-zinc-800 p-2.5 border-r border-zinc-600/50 uppercase">Event</th>
                  <th className="sticky top-0 z-40 min-w-[300px] w-[300px] bg-zinc-800 p-2.5 border-r border-zinc-600/50 uppercase">Tournament (Stage)</th>
                  <th className="sticky top-0 z-40 min-w-[120px] w-[120px] bg-zinc-800 p-2.5 border-r border-zinc-600/50 uppercase">Format</th>
                  <th className="sticky top-0 z-40 min-w-[150px] w-[150px] bg-zinc-800 p-2.5 border-r border-zinc-600/50 uppercase text-left">Language</th>
                  <th className="sticky top-0 z-40 min-w-[180px] w-[180px] bg-zinc-800 p-2.5 border-r border-zinc-600/50 uppercase text-left">Created At</th>
                  <th className="sticky top-0 right-0 z-50 min-w-[140px] w-[140px] bg-zinc-800 p-2.5 border-l border-zinc-600/50 uppercase text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {Array.from({ length: skeletonRowCount }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10">
                    <td className="sticky left-0 z-30 min-w-[350px] w-[350px] px-3 py-2 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-8 w-8 shrink-0 rounded-full bg-zinc-800" />
                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                          <Skeleton className="h-4 w-40 bg-zinc-800" />
                          <Skeleton className="h-3 w-20 bg-zinc-800" />
                        </div>
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[200px] w-[200px] px-3 py-2 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-32 bg-zinc-800" />
                    </td>
                    <td className="relative z-0 min-w-[280px] w-[280px] px-3 py-2 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-7 w-7 shrink-0 rounded-full bg-zinc-800" />
                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                          <Skeleton className="h-4 w-36 bg-zinc-800" />
                          <Skeleton className="h-2 w-20 bg-zinc-800" />
                        </div>
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[300px] w-[300px] px-3 py-2 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-7 w-7 shrink-0 rounded-full bg-zinc-800" />
                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                          <Skeleton className="h-4 w-40 bg-zinc-800" />
                          <Skeleton className="h-2 w-24 bg-zinc-800" />
                        </div>
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[120px] w-[120px] px-3 py-2 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-16 bg-zinc-800" />
                    </td>
                    <td className="relative z-0 min-w-[150px] w-[150px] px-3 py-2 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950">
                      <Skeleton className="h-4 w-24 bg-zinc-800" />
                    </td>
                    <td className="relative z-0 min-w-[180px] w-[180px] px-3 py-2 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950 text-left">
                      <Skeleton className="h-4 w-24 bg-zinc-800" />
                    </td>
                    <td className="sticky right-0 z-30 min-w-[140px] w-[140px] px-3 py-2 border-l border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950 text-left">
                      <Skeleton className="h-5 w-20 rounded bg-zinc-800" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : !battles || battles.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 p-6 text-zinc-400">
          No battles found yet. Add your first battle.
        </div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[1680px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th
                    className="sticky top-0 left-0 z-50 min-w-[350px] w-[350px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white"
                    onClick={() => handleHeaderSort("visual_title")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span>Battle</span>
                      {renderSortIndicator("visual_title")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[200px] w-[200px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white"
                    onClick={() => handleHeaderSort("slug")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span>Slug</span>
                      {renderSortIndicator("slug")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[280px] w-[280px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white"
                    onClick={() => handleHeaderSort("event_name")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span>Event</span>
                      {renderSortIndicator("event_name")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[300px] w-[300px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white"
                    onClick={() => handleHeaderSort("tournament_name")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span>Tournament (Stage)</span>
                      {renderSortIndicator("tournament_name")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[120px] w-[120px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white"
                    onClick={() => handleHeaderSort("battle_format")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span>Format</span>
                      {renderSortIndicator("battle_format")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white text-left"
                    onClick={() => handleHeaderSort("primary_language")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span>Language</span>
                      {renderSortIndicator("primary_language")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white text-left"
                    onClick={() => handleHeaderSort("created_at")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase text-left">
                      <span>Created At</span>
                      {renderSortIndicator("created_at")}
                    </div>
                  </th>
                  <th
                    className="sticky right-0 top-0 z-50 min-w-[140px] w-[140px] cursor-pointer whitespace-nowrap border-l border-zinc-600/50 bg-zinc-800 p-2.5 hover:text-white text-left"
                    onClick={() => handleHeaderSort("status")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase text-left">
                      <span>Status</span>
                      {renderSortIndicator("status")}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {paginatedBattles.map((battle, idx) => (
                  <tr
                    key={battle.id}
                    className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[350px] w-[350px] px-3 py-2 border-r border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <div className="flex items-center gap-2">
                        {battle.event?.organization?.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                            <Image
                              src={battle.event.organization.logo.public_url}
                              alt={battle.event.organization.name || "Event logo"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900">
                            <Video size={14} className="text-zinc-600" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5 min-w-0">
                            <div className="flex items-center gap-1 min-w-0 flex-wrap">
                              {(() => {
                                const sides = Array.from(new Set(battle.participants.map(p => p.team_side))).sort() as string[];
                                return sides.map((side, sIdx) => (
                                  <div key={`${battle.id}-side-${side}`} className="flex items-center gap-1">
                                    {battle.participants
                                      .filter(p => p.team_side === side)
                                      .map((p, pIdx, arr) => (
                                        <div key={p.id} className="flex items-center gap-1">
                                          <Link
                                            href={p.emcee_slug ? `/emcees/${p.emcee_slug}` : "#"}
                                            target="_blank"
                                            className="text-sm font-medium text-zinc-200 group-hover:underline underline-offset-2 hover:text-red-400 transition-colors"
                                            title={`View ${p.emcee_name} profile`}
                                          >
                                            {p.emcee_name}
                                          </Link>
                                          {pIdx < arr.length - 1 && <span className="text-zinc-500">/</span>}
                                        </div>
                                      ))}
                                    {sIdx < sides.length - 1 && (
                                      <span className="mx-1 text-[10px] font-bold text-zinc-500 uppercase">vs</span>
                                    )}
                                  </div>
                                ));
                              })()}
                            </div>

                          </div>
                          <div className="font-mono text-[9px] text-zinc-500 truncate uppercase tracking-tighter opacity-70 flex items-center gap-1">
                            <button
                              type="button"
                              className="group-hover:underline underline-offset-2 hover:text-zinc-300 transition-colors"
                              onClick={() => openEditSheet(battle)}
                              title="Edit battle details"
                            >
                              {battle.id}
                            </button>
                          </div>
                        </div>

                        {battle.slug ? (
                          <Link
                            href={`/battles/${battle.slug}`}
                            target="_blank"
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 opacity-0 group-hover:opacity-100 hover:bg-zinc-700 hover:text-zinc-300 transition-all focus:opacity-100"
                            title="View battle profile"
                          >
                            <ExternalLink size={13} />
                          </Link>
                        ) : (
                          <div className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-700/50 opacity-0 group-hover:opacity-100">
                            <ExternalLink size={13} />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="min-w-[200px] w-[200px] px-3 py-2 border-r border-zinc-600/50 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <div className="truncate font-mono font-light">{battle.slug || "—"}</div>
                    </td>
                    <td className="min-w-[280px] w-[280px] px-3 py-2 border-r border-zinc-600/50 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {battle.event ? (
                        <div className="flex items-center gap-2">
                          {battle.event.organization?.logo?.public_url ? (
                            <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                              <Image
                                src={battle.event.organization.logo.public_url}
                                alt={battle.event.organization.name || "Event logo"}
                                fill
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900 text-[11px] font-semibold text-zinc-500 uppercase">
                              {(battle.event.event_name || "").charAt(0) || "E"}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium text-zinc-200 group-hover:underline underline-offset-2">
                              {battle.event.event_name || "—"}
                            </div>
                            <div className="truncate text-[9px] font-mono text-zinc-500 opacity-70">
                              {battle.event.id || "—"}
                            </div>
                          </div>
                          {battle.event.slug ? (
                            <Link
                              href={`/events/${battle.event.slug}`}
                              target="_blank"
                              className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 opacity-0 group-hover:opacity-100 hover:bg-zinc-700 hover:text-zinc-300 transition-all"
                              title="View event profile"
                            >
                              <ExternalLink size={13} />
                            </Link>
                          ) : (
                            <div className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-700/50 opacity-0 group-hover:opacity-100">
                              <ExternalLink size={13} />
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-zinc-500">—</div>
                      )}
                    </td>
                    <td className="min-w-[300px] w-[300px] px-3 py-2 border-r border-zinc-600/50 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      {battle.tournament ? (
                        <div className="flex items-center gap-2">
                          {battle.event?.organization?.logo?.public_url ? (
                            <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                              <Image
                                src={battle.event.organization.logo.public_url}
                                alt={battle.event.organization.name || "Tournament logo"}
                                fill
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-900 text-[11px] font-semibold text-zinc-500 uppercase">
                              {(battle.tournament.name || "").charAt(0) || "T"}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium text-zinc-200 group-hover:underline underline-offset-2">
                              {battle.tournament.name}
                              {battle.tournament_stage && (
                                <span className="ml-1 text-zinc-500 font-normal">
                                  ({battle.tournament_stage})
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[9px] font-mono text-zinc-500 opacity-70">
                              {battle.tournament.id}
                            </div>
                          </div>
                          {battle.tournament.slug ? (
                            <Link
                              href={`/tournaments/${battle.tournament.slug}`}
                              target="_blank"
                              className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 opacity-0 group-hover:opacity-100 hover:bg-zinc-700 hover:text-zinc-300 transition-all"
                              title="View tournament profile"
                            >
                              <ExternalLink size={13} />
                            </Link>
                          ) : (
                            <div className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-700/50 opacity-0 group-hover:opacity-100">
                              <ExternalLink size={13} />
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-zinc-500">—</div>
                      )}
                    </td>
                    <td className="min-w-[120px] w-[120px] px-3 py-2 border-r border-zinc-600/50 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 text-[10px] uppercase">
                      {battle.battle_format || "—"}
                    </td>
                    <td className="min-w-[150px] w-[150px] px-3 py-2 border-r border-zinc-600/50 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 text-[10px] uppercase">
                      {battle.primary_language || "—"}
                    </td>
                    <td className="min-w-[180px] w-[180px] px-3 py-2 border-r border-zinc-600/50 text-zinc-400 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 text-left">
                      {battle.created_at ? formatHumanReadableDate(battle.created_at) : "—"}
                    </td>
                    <td className="sticky right-0 z-30 min-w-[140px] w-[140px] px-3 py-2 border-l border-zinc-600/50 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <div className="flex justify-start items-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${battle.status === "published"
                            ? "bg-green-500/10 text-green-500 border border-green-500/20"
                            : battle.status === "draft"
                              ? "bg-zinc-500/10 text-zinc-500 border border-zinc-500/20"
                              : "bg-yellow-500/10 text-yellow-500 border border-yellow-500/20"
                            }`}
                        >
                          {battle.status}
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
            totalItems={filteredBattles.length}
            onPageChange={setPage}
            onPageSizeChange={(nextPageSize) => {
              setPageSize(nextPageSize);
              setPage(1);
            }}
          />
        </div>
      )}
      <Sheet
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open);
          if (!open) {
            setActiveTab("details");
          }
        }}
      >
        <SheetContent
          side="right"
          className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 sm:!max-w-none"
        >
          {sheetMode === "add" ? (
            <div className="flex h-full flex-col overflow-hidden">
              <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
                <div className="relative w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0 text-zinc-600">
                  <Swords size={20} />
                </div>
                <div>
                  <SheetTitle className="text-zinc-100 mt-0">Add New Battle</SheetTitle>
                  <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600 uppercase">
                    Create a battle record without leaving the table.
                  </SheetDescription>
                </div>
              </SheetHeader>
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {createError ? (
                  <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300 mx-6 mt-4">
                    {createError}
                  </p>
                ) : null}
                <BattleForm
                  mode="add"
                  action={createBattle}
                  onClose={() => setSheetOpen(false)}
                />
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col overflow-hidden">
              <SheetHeader
                className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4"
                right={
                  editBattle?.slug ? (
                    <Link
                      href={`/battles/${editBattle.slug}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="rounded-full h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white shrink-0"
                      title="Open public battle page"
                    >
                      <ExternalLink size={16} />
                    </Link>
                  ) : null
                }
              >
                <div className="relative w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
                  <div
                    className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase text-white"
                    style={{
                      backgroundColor: `hsl(${Math.abs((editBattle?.visual_title || "Battle").split("").reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0)) % 360}, 70%, 50%)`,
                    }}
                  >
                    {(editBattle?.visual_title || "")
                      .trim()
                      .charAt(0)
                      .toUpperCase() || "?"}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <SheetTitle className="text-zinc-100 mt-0 truncate pr-4">
                    {editBattle?.visual_title || "Battle"}
                  </SheetTitle>
                  <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600">
                    {editBattle?.id || "—"}
                  </SheetDescription>
                </div>

                <div className="ml-auto z-50 flex overflow-hidden border border-zinc-700 bg-zinc-900 rounded-md shadow-sm">
                  <button
                    type="button"
                    onClick={() => setActiveTab("details")}
                    className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none transition-colors ${
                      activeTab === "details"
                        ? "bg-zinc-800 text-red-500"
                        : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                    }`}
                  >
                    <FileText size={14} />
                    Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("participants")}
                    className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none transition-colors ${
                      activeTab === "participants"
                        ? "bg-zinc-800 text-red-500"
                        : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                    }`}
                  >
                    <Users size={14} />
                    Participants
                    {(editBattle?.participants?.length ?? 0) > 0 && (
                      <span className="ml-1 rounded-full bg-zinc-700 px-1.5 py-0.5 text-[8px] text-zinc-300">
                        {editBattle?.participants?.length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("videos")}
                    className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none transition-colors ${
                      activeTab === "videos"
                        ? "bg-zinc-800 text-red-500"
                        : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                    }`}
                  >
                    <Youtube size={14} />
                    Videos
                    {(editBattle?.youtube_parts?.length ?? 0) > 0 && (
                      <span className="ml-1 rounded-full bg-zinc-700 px-1.5 py-0.5 text-[8px] text-zinc-300">
                        {editBattle?.youtube_parts?.length}
                      </span>
                    )}
                  </button>
                </div>
              </SheetHeader>

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {editError ? (
                  <p className="mb-4 rounded border border-red-700 bg-red-950/30 px-3 py-2 text-sm text-red-300 mx-6 mt-4">
                    {editError}
                  </p>
                ) : null}
                
                {editBattle && (
                  <BattleForm
                    key={editBattle.id}
                    mode="edit"
                    initialValues={editBattle}
                    action={updateBattle}
                    onClose={() => setSheetOpen(false)}
                    activeTab={activeTab as "details" | "participants" | "videos"}
                  />
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
