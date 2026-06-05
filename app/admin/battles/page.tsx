"use client";

import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import useSWR, { useSWRConfig } from "swr";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import BattleForm from "@/components/admin/forms/battle-form";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Pencil,
  Video,
  Trophy,
  Swords,
  Layout,
  FileText,
  Users,
  SquarePlay,
  Play,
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
  score_tally?: string | null;
  tally_str?: string | null;
  winner_name?: string | null;
  event_date?: string | null;
  event_id: string | null;
  tournament_id: string | null;
  division_id: string | null;
  tournament_stage: string | null;
  match_format: string | null;
  vocal_format: string | null;
  primary_language: string | null;
  match_type: string | null;
  name: string | null;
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
  broadcast_date?: string | null;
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
      duration_seconds?: number;
      published_at?: string | null;
    } | null;
  }[];
};

type SortKey = keyof BattleRow | "event_name" | "tournament_name" | "league_name";

const getMatchTypeColor = (type: string | null) => {
  if (!type) return "bg-neutral-900/50 text-neutral-400 border-neutral-800";
  switch (type) {
    case "tournament": return "bg-neutral-900 text-neutral-400 border-neutral-800 -[0_0_10px_rgba(168,85,247,0.1)]";
    case "promo": return "bg-pink-950/30 text-pink-400 border-pink-900/50 -[0_0_10px_rgba(236,72,153,0.1)]";
    case "tryout": return "bg-teal-950/30 text-teal-400 border-teal-900/50 -[0_0_10px_rgba(20,184,166,0.1)]";
    case "non_tournament_judged": return "bg-amber-950/30 text-amber-400 border-amber-900/50 -[0_0_10px_rgba(245,158,11,0.1)]";
    case "title_match": return "bg-yellow-950/30 text-yellow-400 border-yellow-900/50 -[0_0_10px_rgba(234,179,8,0.1)]";
    default: return "bg-neutral-900/50 text-neutral-400 border-neutral-800";
  }
};

const getMatchFormatColor = (format: string | null) => {
  if (!format) return "bg-neutral-800/80 text-neutral-300 border-neutral-700/50";
  const f = format.toLowerCase();
  if (f.includes("1v1")) return "bg-blue-950/30 text-blue-400 border-blue-900/50 -[0_0_10px_rgba(59,130,246,0.1)]";
  if (f.includes("2v2")) return "bg-orange-950/30 text-orange-400 border-orange-900/50 -[0_0_10px_rgba(249,115,22,0.1)]";
  if (f.includes("3v3") || f.includes("cypher") || f.includes("royal_rumble")) return "bg-neutral-900 text-neutral-400 border-neutral-800 -[0_0_10px_rgba(239,68,68,0.1)]";
  return "bg-neutral-800/80 text-neutral-300 border-neutral-700/50";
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

const getDate = (value: string | null | undefined) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return date;
};

const formatMatchFormat = (value: string | null | undefined): string => {
  if (!value) return "—";

  if (/^\d+v\d+$/i.test(value)) {
    return value.toLowerCase();
  }

  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
};

const battleSelectQuery = `
  id, slug, event_id, division_id, match_format, vocal_format, primary_language, match_type, host_id, guest_host_name, name, status, created_at, updated_at,
  event:events(
    id, 
    event_name, 
    slug, 
    date,
    organization:organizations(
      id, 
      name, 
      slug, 
      logo_image:logo_id(public_url)
    )
  ),
  tournament_battles(stage, tournament:tournaments(id, name, slug, year)),
  division:divisions(id, name),
  host:emcees(id, stage_name),
  battle_participants(id, emcee_id, team_side, is_winner, billed_as, representing_organization_id, emcee:emcees(id, stage_name, real_name, slug)),
  battle_youtube_parts(id, youtube_video_id, part_index, part_label, timestamp_start, timestamp_end, youtube_video:youtube_videos(id, youtube_id, youtube_title, duration_seconds, published_at)),
  battle_judgments(voted_for_team)
`;

function mapBattleRow(row: any): BattleRow {
  // Defensive check for nested relationships that might come as arrays
  const eventRow = Array.isArray(row.event) ? row.event[0] : row.event;
  const tournamentBattlesRow = Array.isArray(row.tournament_battles) ? row.tournament_battles[0] : row.tournament_battles;
  const tournamentRow = tournamentBattlesRow?.tournament;
  const tournamentStage = tournamentBattlesRow?.stage || null;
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
      published_at: p.youtube_video.published_at,
    } : null,
  }));

  let visual_title = row.name || row.slug || "Unknown Battle";
  if (!row.name && participants.length > 0) {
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

  const judgments = row.battle_judgments || [];
  let tally_str = "";

  if (judgments.length > 0) {
    const score: Record<string, number> = {};
    judgments.forEach((j: any) => {
      const side = j.voted_for_team;
      if (side) {
        score[side] = (score[side] || 0) + 1;
      }
    });
    const sidesFromParticipants = Array.from(new Set(participants.map((p: any) => p.team_side).filter(Boolean))) as string[];
    const sidesFromJudgments = Object.keys(score);
    const allSides = Array.from(new Set([...sidesFromParticipants, ...sidesFromJudgments])).sort();

    if (allSides.length > 0) {
      tally_str = allSides.map(side => score[side] || 0).join(" - ");
    } else {
      tally_str = "0 - 0";
    }
  }

  const winningSide = participants.find((p: any) => p.is_winner)?.team_side;
  let winner_name = "";
  if (winningSide) {
    winner_name = participants
      .filter((p: any) => p.team_side === winningSide)
      .map((p: any) => p.emcee_name)
      .join(" / ");
    if (!winner_name) {
      winner_name = `Side ${winningSide.toUpperCase()}`;
    }
  }

  const publishedDates = youtube_parts
    .map((p: any) => p.youtube_video?.published_at)
    .filter((date: any): date is string => !!date);

  let broadcast_date: string | null = null;
  if (publishedDates.length > 0) {
    publishedDates.sort((a: string, b: string) => new Date(b).getTime() - new Date(a).getTime());
    broadcast_date = publishedDates[0];
  }

  return {
    ...row,
    tournament_id: tournamentRow?.id || null,
    tournament_stage: tournamentStage,
    event: eventRow ? {
      id: eventRow.id,
      event_name: eventRow.event_name,
      slug: eventRow.slug,
      date: eventRow.date,
      organization: leagueRow ? {
        id: leagueRow.id,
        name: leagueRow.name,
        slug: leagueRow.slug,
        logo: logoRow ? { public_url: logoRow.public_url } : null
      } : null
    } : null,
    event_date: eventRow?.date || null,
    broadcast_date,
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
    tally_str,
    winner_name,
    score_tally: tally_str || winner_name ? `${tally_str} ${winner_name}`.trim() : null,
  };
}

const fetchSingleBattle = async (battleId: string): Promise<BattleRow | null> => {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("battles")
    .select(battleSelectQuery)
    .eq("id", battleId)
    .maybeSingle();

  if (error || !data) {
    console.error("Realtime: Error fetching single battle:", error);
    return null;
  }
  return mapBattleRow(data);
};

export default function BattlesManagementPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const openEditSheet = (battle: BattleRow) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", battle.id);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const openAddSheet = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("add-battle", "true");
    params.delete("view");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const sortColumns: Array<{ label: string; value: keyof BattleRow | "event_name" | "tournament_name" }> = [
    { label: "Visual Title", value: "visual_title" },
    { label: "Slug", value: "slug" },
    { label: "Organization", value: "event_name" }, // Using event_name as proxy for sorting or I should add league_name to SortKey
    { label: "Event", value: "event_name" },
    { label: "Battle Date", value: "event_date" },
    { label: "Broadcast Date", value: "broadcast_date" },
    { label: "Tournament", value: "tournament_name" },
    { label: "Match Type", value: "match_type" },
    { label: "Match Format", value: "match_format" },
    { label: "Score Tally", value: "score_tally" },
    { label: "Vocal Format", value: "vocal_format" },
    { label: "Language", value: "primary_language" },
    { label: "Status", value: "status" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];

  const [sortBy, setSortBy] = useState<SortKey>("created_at");
  const [sortAsc, setSortAsc] = useState<boolean>(false); // default to desc
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const [headerActionsRoot, setHeaderActionsRoot] = useState<HTMLElement | null>(null);
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const fetchBattles = async (): Promise<BattleRow[]> => {
    console.log("Realtime Debug: fetchBattles is executing a full list fetch of all battles from Supabase!");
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

  const { mutate: globalMutate } = useSWRConfig();

  useEffect(() => {
    const supabase = createClient();
    console.log("Realtime: Initializing battles subscription...");

    const handleRealtimeChange = async (battleId: string, isDelete: boolean) => {
      console.log(`Realtime: Processing update for battle ${battleId} (isDelete: ${isDelete})`);
      if (isDelete) {
        mutate((current) => {
          if (!current) return [];
          return current.filter((b) => b.id !== battleId);
        }, false);

        globalMutate((key) => Array.isArray(key) && (key[0] === "event_battles" || key[0] === "tournament_battles"), undefined, { revalidate: true });
      } else {
        const updatedBattle = await fetchSingleBattle(battleId);
        if (updatedBattle) {
          mutate((current) => {
            if (!current) return [updatedBattle];
            const exists = current.some((b) => b.id === battleId);
            if (exists) {
              return current.map((b) => (b.id === battleId ? updatedBattle : b));
            } else {
              return [updatedBattle, ...current];
            }
          }, false);
        } else {
          mutate((current) => {
            if (!current) return [];
            return current.filter((b) => b.id !== battleId);
          }, false);
        }

        globalMutate((key) => Array.isArray(key) && (key[0] === "event_battles" || key[0] === "tournament_battles"), undefined, { revalidate: true });
      }
    };

    const channel = supabase
      .channel("admin-battles-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "battles" },
        (payload) => {
          console.log("Realtime: Change received on battles table:", payload);
          const battleId = payload.eventType === "DELETE" ? payload.old?.id : payload.new?.id;
          if (battleId) {
            handleRealtimeChange(battleId, payload.eventType === "DELETE");
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "battle_participants" },
        (payload) => {
          console.log("Realtime: Change received on battle_participants table:", payload);
          const battleId = payload.eventType === "DELETE" ? payload.old?.battle_id : payload.new?.battle_id;
          if (battleId) {
            handleRealtimeChange(battleId, false);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "battle_youtube_parts" },
        (payload) => {
          console.log("Realtime: Change received on battle_youtube_parts table:", payload);
          const battleId = payload.eventType === "DELETE" ? payload.old?.battle_id : payload.new?.battle_id;
          if (battleId) {
            handleRealtimeChange(battleId, false);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "battle_judgments" },
        (payload) => {
          console.log("Realtime: Change received on battle_judgments table:", payload);
          const battleId = payload.eventType === "DELETE" ? payload.old?.battle_id : payload.new?.battle_id;
          if (battleId) {
            handleRealtimeChange(battleId, false);
          }
        }
      )
      .subscribe((status, err) => {
        console.log(`Realtime: Subscription status is ${status}`, err || "");
      });

    return () => {
      console.log("Realtime: Cleaning up battles subscription...");
      supabase.removeChannel(channel);
    };
  }, [globalMutate, mutate]);

  useEffect(() => {
    setHeaderActionsRoot(document.getElementById("admin-header-actions"));
  }, []);

  const handleHeaderSort = (column: SortKey) => {
    if (sortBy === column) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(column);
      setSortAsc(true);
    }
    setSortDropdownOpen(false);
    setPage(1);
  };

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
    } else if (sortBy === "league_name") {
      aVal = a.event?.organization?.name || "";
      bVal = b.event?.organization?.name || "";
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
        <p className="text-neutral-400">Error loading battles: {error.message}</p>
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
        >
          <span className="truncate">{sortColumns.find((opt) => opt.value === sortBy)?.label}</span>
          <span className="ml-4 flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded-none text-xs border ${sortAsc ? "bg-neutral-800 text-neutral-200 border-neutral-700" : "bg-neutral-900 text-neutral-400 border-neutral-700"}`}>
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
        className="rounded-none border border-neutral-700 bg-neutral-900 text-neutral-200 text-sm px-3 py-1.5 focus:outline-none min-w-[180px]"
      />
      <button
        type="button"
        onClick={openAddSheet}
        className="bg-white text-black text-white px-3 py-1.5 rounded-none text-sm font-semibold hover:bg-white transition-colors"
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
          <div className="bg-neutral-900 border border-neutral-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[2680px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-neutral-800 text-neutral-400 text-xs uppercase font-bold">
                <tr>
                  <th className="sticky top-0 left-0 z-50 min-w-[320px] w-[320px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase font-bold text-xs text-neutral-400">Battle</th>
                  <th className="sticky top-0 z-40 min-w-[200px] w-[200px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase">Slug</th>
                  <th className="sticky top-0 z-40 min-w-[280px] w-[280px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase">Organization</th>
                  <th className="sticky top-0 z-40 min-w-[280px] w-[280px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase">Event</th>
                  <th className="sticky top-0 z-40 min-w-[150px] w-[150px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase">Battle Date</th>
                  <th className="sticky top-0 z-40 min-w-[150px] w-[150px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase">Broadcast Date</th>
                  <th className="sticky top-0 z-40 min-w-[300px] w-[300px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase">Tournament (Stage)</th>
                  <th className="sticky top-0 z-40 min-w-[240px] w-[240px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase">Type & Format</th>
                  <th className="sticky top-0 z-40 min-w-[220px] w-[220px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase">Score Tally</th>
                  <th className="sticky top-0 z-40 min-w-[150px] w-[150px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase text-left">Language</th>
                  <th className="sticky top-0 z-40 min-w-[180px] w-[180px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 uppercase text-left">Created At</th>
                  <th className="sticky top-0 right-0 z-50 min-w-[140px] w-[140px] bg-neutral-800 p-2.5 border-l border-neutral-600/50 uppercase text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {Array.from({ length: skeletonRowCount }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10">
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-neutral-600/50 bg-neutral-900 px-3 py-2 text-neutral-200 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        <Skeleton className="h-8 w-8 rounded-none bg-neutral-800" />
                        <Skeleton className="h-4 w-40 bg-neutral-800" />
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[200px] w-[200px] px-3 py-2 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black">
                      <Skeleton className="h-4 w-32 bg-neutral-800" />
                    </td>
                    <td className="relative z-0 min-w-[280px] w-[280px] px-3 py-2 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-7 w-7 shrink-0 rounded-none bg-neutral-800" />
                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                          <Skeleton className="h-4 w-36 bg-neutral-800" />
                          <Skeleton className="h-2 w-20 bg-neutral-800" />
                        </div>
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[280px] w-[280px] px-3 py-2 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-7 w-7 shrink-0 rounded-none bg-neutral-800" />
                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                          <Skeleton className="h-4 w-36 bg-neutral-800" />
                          <Skeleton className="h-2 w-20 bg-neutral-800" />
                        </div>
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[150px] w-[150px] px-3 py-2 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black">
                      <Skeleton className="h-4 w-24 bg-neutral-800" />
                    </td>
                    <td className="relative z-0 min-w-[150px] w-[150px] px-3 py-2 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black">
                      <Skeleton className="h-4 w-24 bg-neutral-800" />
                    </td>
                    <td className="relative z-0 min-w-[300px] w-[300px] px-3 py-2 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-7 w-7 shrink-0 rounded-none bg-neutral-800" />
                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                          <Skeleton className="h-4 w-40 bg-neutral-800" />
                          <Skeleton className="h-2 w-24 bg-neutral-800" />
                        </div>
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[240px] w-[240px] px-3 py-2 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-5 w-20 rounded-none bg-neutral-800" />
                        <Skeleton className="h-5 w-24 rounded-none bg-neutral-800" />
                      </div>
                    </td>
                    <td className="relative z-0 min-w-[220px] w-[220px] px-3 py-2 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black">
                      <Skeleton className="h-4 w-28 bg-neutral-800" />
                    </td>
                    <td className="relative z-0 min-w-[150px] w-[150px] px-3 py-2 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black">
                      <Skeleton className="h-4 w-24 bg-neutral-800" />
                    </td>
                    <td className="relative z-0 min-w-[180px] w-[180px] px-3 py-2 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black text-left">
                      <Skeleton className="h-4 w-24 bg-neutral-800" />
                    </td>
                    <td className="sticky right-0 z-30 min-w-[140px] w-[140px] px-3 py-2 border-l border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black text-left">
                      <Skeleton className="h-5 w-20 rounded-none bg-neutral-800" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : !battles || battles.length === 0 ? (
        <div className="bg-neutral-900 border border-neutral-800 p-6 text-neutral-400">
          No battles found yet. Add your first battle.
        </div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-neutral-900 border border-neutral-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[2680px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-neutral-800 text-neutral-400 text-xs uppercase font-bold">
                <tr>
                  <th
                    className="sticky left-0 top-0 z-50 min-w-[320px] w-[320px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 text-xs hover:text-white transition-colors uppercase font-bold text-neutral-400"
                    onClick={() => handleHeaderSort("visual_title")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("visual_title")}>Battle</span>
                      {renderSortIndicator("visual_title")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[200px] w-[200px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("slug")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("slug")}>Slug</span>
                      {renderSortIndicator("slug")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[280px] w-[280px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 text-xs font-bold uppercase text-neutral-400 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("league_name")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("league_name")}>Organization</span>
                      {renderSortIndicator("league_name")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[280px] w-[280px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("event_name")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("event_name")}>Event</span>
                      {renderSortIndicator("event_name")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white text-left transition-colors"
                    onClick={() => handleHeaderSort("event_date")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase text-left">
                      <span className={renderColumnLabelColor("event_date")}>Battle Date</span>
                      {renderSortIndicator("event_date")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white text-left transition-colors"
                    onClick={() => handleHeaderSort("broadcast_date")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase text-left">
                      <span className={renderColumnLabelColor("broadcast_date")}>Broadcast Date</span>
                      {renderSortIndicator("broadcast_date")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[300px] w-[300px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("tournament_name")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("tournament_name")}>Tournament (Stage)</span>
                      {renderSortIndicator("tournament_name")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[240px] w-[240px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 text-left"
                  >
                    <div className="flex w-full items-center gap-3 uppercase text-left">
                      <div
                        className="flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors"
                        onClick={() => handleHeaderSort("match_type")}
                      >
                        <span className={renderColumnLabelColor("match_type")}>Type</span>
                        {renderSortIndicator("match_type")}
                      </div>
                      <div className="text-neutral-600">•</div>
                      <div
                        className="flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors"
                        onClick={() => handleHeaderSort("match_format")}
                      >
                        <span className={renderColumnLabelColor("match_format")}>Format</span>
                        {renderSortIndicator("match_format")}
                      </div>
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white text-left transition-colors"
                    onClick={() => handleHeaderSort("primary_language")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("primary_language")}>Language</span>
                      {renderSortIndicator("primary_language")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white text-left transition-colors"
                    onClick={() => handleHeaderSort("created_at")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase text-left">
                      <span className={renderColumnLabelColor("created_at")}>Created At</span>
                      {renderSortIndicator("created_at")}
                    </div>
                  </th>
                  <th
                    className="sticky right-[140px] top-0 z-40 min-w-[220px] w-[220px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-l border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("score_tally")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("score_tally")}>Score Tally</span>
                      {renderSortIndicator("score_tally")}
                    </div>
                  </th>
                  <th
                    className="sticky right-0 top-0 z-50 min-w-[140px] w-[140px] cursor-pointer whitespace-nowrap border-l border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white text-left transition-colors"
                    onClick={() => handleHeaderSort("status")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase text-left">
                      <span className={renderColumnLabelColor("status")}>Status</span>
                      {renderSortIndicator("status")}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {paginatedBattles.map((battle, idx) => (
                  <tr
                    key={battle.id}
                    className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10 hover:bg-neutral-800/50"
                  >
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] px-3 py-2 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 text-xs">
                      <div className="flex items-center gap-2">
                        {battle.event?.organization?.logo?.public_url ? (
                          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-none border border-neutral-700 bg-neutral-800">
                            <Image
                              src={battle.event.organization.logo.public_url}
                              alt={battle.event.organization.name || "Event logo"}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-none border border-neutral-700 bg-neutral-900">
                            <Video size={14} className="text-neutral-600" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-col">
                            <button
                              type="button"
                              className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                              onClick={() => openEditSheet(battle)}
                            >
                              {battle.visual_title || "—"}
                            </button>
                            <div className="truncate text-[9px] font-mono font-light text-neutral-500 mt-0.5">
                              {battle.id}
                            </div>
                          </div>
                        </div>

                        {battle.slug ? (
                          <Link
                            href={`/battle/${battle.slug}`}
                            target="_blank"
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100"
                            title="View battle profile"
                          >
                            <ExternalLink size={13} />
                          </Link>
                        ) : (
                          <div className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-700/50 opacity-0 group-hover:opacity-100">
                            <ExternalLink size={13} />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="min-w-[200px] w-[200px] px-3 border-r border-neutral-600/50 text-xs text-neutral-300 font-mono text-[10px] group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {battle.slug || <span className="text-neutral-500 font-sans">—</span>}
                    </td>
                    <td className="relative z-0 min-w-[280px] w-[280px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 text-xs text-neutral-300 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">

                        {battle.event?.organization ? <>
                          {battle.event?.organization?.logo?.public_url ? (
                            <div className="relative w-8 h-8 rounded-none overflow-hidden border border-neutral-700 bg-neutral-800 shrink-0">
                              <Image
                                src={battle.event.organization.logo.public_url}
                                alt={battle.event.organization.name || "Logo"}
                                fill
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="relative w-8 h-8 rounded-none overflow-hidden border border-neutral-700 bg-neutral-900 flex items-center justify-center shrink-0 uppercase text-[10px] font-semibold text-neutral-500">
                              {(battle.event?.organization?.name || "O").charAt(0)}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`?edit-organization=${battle.event.organization.id}&name=${encodeURIComponent(battle.event.organization.name || "")}`}
                              className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                              title={battle.event.organization.name || "Organization"}
                            >
                              {battle.event.organization.name}
                            </Link>
                            <div className="truncate text-[9px] font-mono font-light text-neutral-500">
                              {battle.event.organization.id}
                            </div>
                          </div>
                          {battle.event?.organization ? (
                            battle.event.organization.slug ? (
                              <Link
                                href={`/leagues/${battle.event.organization.slug}`}
                                target="_blank"
                                className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100"
                                aria-label={`Open public page for ${battle.event.organization.name || "organization"}`}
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
                        </> : <div className="text-neutral-500">—</div>}

                      </div>
                    </td>
                    <td className="min-w-[280px] w-[280px] px-3 py-2 border-r border-neutral-600/50 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {battle.event ? (
                        <div className="flex items-center gap-2">
                          {battle.event.organization?.logo?.public_url ? (
                            <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-none border border-neutral-700 bg-neutral-800">
                              <Image
                                src={battle.event.organization.logo.public_url}
                                alt={battle.event.organization.name || "Event logo"}
                                fill
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-none border border-neutral-700 bg-neutral-900 text-[11px] font-semibold text-neutral-500 uppercase">
                              {(battle.event.event_name || "").charAt(0) || "E"}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium text-neutral-200 group-hover:underline underline-offset-2">
                              {battle.event.event_name || "—"}
                            </div>
                            <div className="truncate text-[9px] font-mono text-neutral-500 opacity-70">
                              {battle.event.id || "—"}
                            </div>
                          </div>
                          {battle.event.slug ? (
                            <Link
                              href={`/events/${battle.event.slug}`}
                              target="_blank"
                              className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all"
                              title="View event profile"
                            >
                              <ExternalLink size={13} />
                            </Link>
                          ) : (
                            <div className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-700/50 opacity-0 group-hover:opacity-100">
                              <ExternalLink size={13} />
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-neutral-500">—</div>
                      )}
                    </td>
                    <td className="min-w-[150px] w-[150px] px-3 py-2 border-r border-neutral-600/50 text-xs font-medium text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 text-left">
                      {formatHumanReadableDate(battle.event_date)}
                    </td>
                    <td className="min-w-[150px] w-[150px] px-3 py-2 border-r border-neutral-600/50 text-xs font-medium text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 text-left">
                      {formatHumanReadableDate(battle.broadcast_date)}
                    </td>
                    <td className="min-w-[300px] w-[300px] px-3 py-2 border-r border-neutral-600/50 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {battle.tournament ? (
                        <div className="flex items-center gap-2">
                          {battle.event?.organization?.logo?.public_url ? (
                            <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-none border border-neutral-700 bg-neutral-800">
                              <Image
                                src={battle.event.organization.logo.public_url}
                                alt={battle.event.organization.name || "Tournament logo"}
                                fill
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-none border border-neutral-700 bg-neutral-900 text-[11px] font-semibold text-neutral-500 uppercase">
                              {(battle.tournament.name || "").charAt(0) || "T"}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium text-neutral-200 group-hover:underline underline-offset-2">
                              {battle.tournament.name}
                              {battle.tournament_stage && (
                                <span className="ml-1 text-neutral-500 font-normal">
                                  ({battle.tournament_stage})
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[9px] font-mono text-neutral-500 opacity-70">
                              {battle.tournament.id}
                            </div>
                          </div>
                          {battle.tournament.slug ? (
                            <Link
                              href={`/tournaments/${battle.tournament.slug}`}
                              target="_blank"
                              className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all"
                              title="View tournament profile"
                            >
                              <ExternalLink size={13} />
                            </Link>
                          ) : (
                            <div className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-700/50 opacity-0 group-hover:opacity-100">
                              <ExternalLink size={13} />
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-neutral-500">—</div>
                      )}
                    </td>
                    <td className="min-w-[240px] w-[240px] px-3 py-2 border-r border-neutral-600/50 text-xs font-medium text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 text-left">
                      <div className="flex items-center gap-2">
                        {battle.match_type ? (
                          <span className={`text-[9px] px-1.5 py-0.5 rounded-none font-bold uppercase tracking-widest border ${getMatchTypeColor(battle.match_type)}`}>
                            {battle.match_type === "non_tournament_judged"
                              ? "Judged"
                              : battle.match_type.replace(/_/g, " ")}
                          </span>
                        ) : null}
                        <span className={`text-[10px] px-2 py-0.5 rounded-none font-bold uppercase tracking-widest border whitespace-nowrap ${getMatchFormatColor(battle.match_format)}`}>
                          {formatMatchFormat(battle.match_format)}
                        </span>
                      </div>
                    </td>
                    <td className="min-w-[150px] w-[150px] px-3 py-2 border-r border-neutral-600/50 text-xs font-medium text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 text-[10px]">
                      {battle.primary_language || <span className="text-neutral-500">—</span>}
                    </td>
                    <td className="min-w-[180px] w-[180px] px-3 py-2 border-r border-neutral-600/50 text-xs font-medium text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 text-left">
                      {battle.created_at ? formatHumanReadableDate(battle.created_at) : <span className="text-neutral-500">—</span>}
                    </td>
                    <td className="sticky right-[140px] z-30 min-w-[220px] w-[220px] px-3 py-2 border-l border-neutral-600/50 bg-black group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 text-left">
                      <div className="flex items-center gap-1.5 flex-wrap">


                        {
                          battle.match_type != "promo" && (battle.youtube_parts?.length) && !battle.winner_name && !battle.tally_str ? (
                            <span className="text-neutral-600 font-bold">—</span>
                          ) : ''
                        }
                        {(getDate(battle?.event_date) < new Date() && !battle.youtube_parts?.length) && (
                          <span className="inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold font-mono tracking-widest border bg-neutral-900/50 text-neutral-400 border-neutral-800 shrink-0">
                            Unreleased
                          </span>
                        )}

                        {getDate(battle?.event_date) > new Date() && (
                          <span className="inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold font-mono tracking-widest border bg-neutral-900/50 text-neutral-400 border-neutral-800 shrink-0">
                            Upcoming
                          </span>
                        )}


                        {battle.match_type == "promo" && (
                          <span className="inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold font-mono tracking-widest border bg-neutral-900/50 text-neutral-400 border-neutral-800 shrink-0">
                            Unavailable
                          </span>
                        )}


                        {battle.tally_str ? (
                          <span className="inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold font-mono tracking-widest border bg-neutral-900/50 text-neutral-400 border-neutral-800 shrink-0">
                            {battle.tally_str}
                          </span>
                        ) : null}
                        {battle.winner_name ? (
                          <span
                            className="inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold tracking-widest border bg-emerald-950/30 text-emerald-400 border-emerald-900/50 -[0_0_10px_rgba(16,185,129,0.1)] max-w-full animate-fade-in"
                            title={`Winner: ${battle.winner_name}`}
                          >
                            <Trophy size={11} className="mr-1.5 shrink-0 text-emerald-400" />
                            <span className="truncate">{battle.winner_name}</span>
                          </span>
                        ) : null}

                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[140px] w-[140px] px-3 py-2 border-l border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      <div className="flex justify-start items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-widest ${battle.status === "published"
                            ? "bg-green-950/30 text-green-500 border border-green-900/50 -[0_0_10px_rgba(34,197,94,0.1)]"
                            : battle.status === "unlisted"
                              ? "bg-amber-950/30 text-amber-500 border border-amber-900/50"
                              : "bg-neutral-900 text-neutral-500 border border-neutral-800"
                            }`}
                        >
                          {battle.status}
                        </span>
                        {(battle.youtube_parts?.length ?? 0) > 0 && (
                          <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-none bg-neutral-800/50 text-neutral-400 text-[9px] font-bold uppercase border border-neutral-700/50">
                            <Play className="w-2.5 h-2.5 fill-neutral-400" />
                            {battle.youtube_parts.length}
                          </span>
                        )}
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
    </div>
  );
}
