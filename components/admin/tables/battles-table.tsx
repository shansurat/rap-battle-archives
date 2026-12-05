import Link from "next/link";
import { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { LoadingState } from "@/components/ui/loading-state";
import { Video, ChevronDown, ArrowUpDown, ArrowUp, ArrowDown, ExternalLink, Trophy, Play, Gavel, Check, Loader2 } from "@/components/ui/icons";
import Image from "next/image";
import { BattleRow, SortKey } from "@/types/admin";
import { formatOrganizersLabel } from "@/lib/utils/event-organizers";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type BattleStatusValue = "published" | "draft" | "unlisted";

const BATTLE_STATUS_OPTIONS: Array<{
  value: BattleStatusValue;
  label: string;
  dotClass: string;
}> = [
  { value: "published", label: "Published", dotClass: "bg-green-500" },
  { value: "draft", label: "Draft", dotClass: "bg-neutral-500" },
  { value: "unlisted", label: "Unlisted", dotClass: "bg-amber-500" },
];

interface BattlesTableProps {
  battles: BattleRow[];
  isLoading: boolean;
  openEditSheet: (battle: BattleRow) => void;
  openAddSheet: () => void;
  onUpdateBattleStatus?: (battleId: string, status: BattleStatusValue) => Promise<void>;
}

const getMatchTypeDetails = (battle: BattleRow) => {
  const isTournament = !!battle.tournament_id;
  const isPromo = battle.is_promo;
  const isTryout = battle.is_tryout;

  const labels = [];
  let color = "bg-neutral-900/50 text-neutral-400 border-neutral-800";

  if (isPromo) {
    labels.push("Promo");
    color = "bg-pink-950/30 text-pink-400 border-pink-900/50 shadow-[0_0_10px_rgba(236,72,153,0.1)]";
  }
  if (isTryout) {
    labels.push("Tryout");
    if (!isPromo) color = "bg-teal-950/30 text-teal-400 border-teal-900/50 shadow-[0_0_10px_rgba(20,184,166,0.1)]";
  }
  if (!isPromo && !isTryout) {
    if (isTournament) {
      labels.push("Tournament");
      color = "bg-purple-950/40 text-purple-400 border-purple-800";
    } else {
      labels.push("Judged");
      color = "bg-amber-950/30 text-amber-400 border-amber-900/50 shadow-[0_0_10px_rgba(245,158,11,0.1)]";
    }
  }

  return { label: labels.join(" / "), color };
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
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
};

const getDate = (value: string | null | undefined) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date;
};

const formatMatchFormat = (value: string | null | undefined): string => {
  if (!value) return "—";
  if (/^\d+v\d+$/i.test(value)) return value.toLowerCase();
  return value.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(" ");
};

const sortColumns: Array<{ label: string; value: SortKey }> = [
  { label: "Visual Title", value: "visual_title" },
  { label: "Slug", value: "slug" },
  { label: "League", value: "league_name" },
  { label: "Event", value: "event_name" },
  { label: "Battle Date", value: "event_date" },
  { label: "Broadcast Date", value: "broadcast_date" },
  { label: "Tournament", value: "tournament_name" },
  { label: "Promo", value: "is_promo" },
  { label: "Tryout", value: "is_tryout" },
  { label: "Match Format", value: "match_format" },
  { label: "Score", value: "tally_str" },
  { label: "Winner", value: "winner_name" },
  { label: "Vocal Format", value: "vocal_format" },
  { label: "Language", value: "primary_language" },
  { label: "Status", value: "status" },
  { label: "Created At", value: "created_at" },
  { label: "Updated At", value: "updated_at" },
];

type BattleSourceInfo = {
  kind: "league" | "channel";
  key: string;
  id: string;
  name: string;
  slug: string | null;
  logoUrl: string | null;
  viaChannel: boolean;
};

const getBattleSources = (battle: BattleRow): BattleSourceInfo[] => {
  const resolvedOrganizers =
    Array.isArray(battle.event?.organizers) && battle.event.organizers.length > 0
      ? battle.event.organizers
      : null;

  if (resolvedOrganizers) {
    return resolvedOrganizers.map((org) => ({
      kind: "league",
      key: `org:${org.id}`,
      id: org.id,
      name: org.name || "Unnamed League",
      slug: org.slug || null,
      logoUrl: org.logoUrl || null,
      viaChannel: false,
    }));
  }

  const org = battle.event?.organization || battle.organization;
  if (org?.id) {
    return [
      {
        kind: "league",
        key: `org:${org.id}`,
        id: org.id,
        name: org.name || "Unnamed League",
        slug: org.slug || null,
        logoUrl: org.logo?.public_url || null,
        viaChannel: !battle.event?.organization,
      },
    ];
  }

  const ch = battle.source_channel;
  if (ch?.id) {
    return [
      {
        kind: "channel",
        key: `ch:${ch.id}`,
        id: ch.id,
        name: ch.title || "YouTube Channel",
        slug: null,
        logoUrl: ch.thumbnail_url || null,
        viaChannel: true,
      },
    ];
  }

  return [];
};

const getBattleSource = (battle: BattleRow): BattleSourceInfo | null => {
  return getBattleSources(battle)[0] || null;
};

export function BattlesTable({ battles, isLoading, openEditSheet, openAddSheet, onUpdateBattleStatus }: BattlesTableProps) {
  const [mounted, setMounted] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>("broadcast_date");
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [leagueFilter, setLeagueFilter] = useState<string>("all");
  const [leagueDropdownOpen, setLeagueDropdownOpen] = useState(false);
  const leagueDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const [missingJudgesFilter, setMissingJudgesFilter] = useState(false);
  const [updatingStatusIds, setUpdatingStatusIds] = useState<Set<string>>(new Set());
  const [headerActionsRoot, setHeaderActionsRoot] = useState<HTMLElement | null>(null);

  const handleStatusSelect = async (battle: BattleRow, nextStatus: BattleStatusValue) => {
    if (!onUpdateBattleStatus || battle.status === nextStatus || updatingStatusIds.has(battle.id)) {
      return;
    }
    setUpdatingStatusIds((prev) => {
      const next = new Set(prev);
      next.add(battle.id);
      return next;
    });
    try {
      await onUpdateBattleStatus(battle.id, nextStatus);
    } finally {
      setUpdatingStatusIds((prev) => {
        const next = new Set(prev);
        next.delete(battle.id);
        return next;
      });
    }
  };

  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  useEffect(() => setMounted(true), []);
  useEffect(() => setHeaderActionsRoot(document.getElementById("admin-header-actions")), []);

  useEffect(() => {
    if (!sortDropdownOpen && !leagueDropdownOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(event.target as Node)) {
        setSortDropdownOpen(false);
      }
      if (leagueDropdownRef.current && !leagueDropdownRef.current.contains(event.target as Node)) {
        setLeagueDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [sortDropdownOpen, leagueDropdownOpen]);

  const { leagueOptions, channelOptions, unassignedCount } = useMemo(() => {
    const leagues = new Map<
      string,
      { key: string; id: string; name: string; logoUrl: string | null; count: number }
    >();
    const channels = new Map<
      string,
      { key: string; id: string; name: string; logoUrl: string | null; count: number }
    >();
    let unassigned = 0;

    for (const battle of battles) {
      const sources = getBattleSources(battle);
      if (sources.length === 0) {
        unassigned++;
        continue;
      }

      const seenKeys = new Set<string>();
      for (const source of sources) {
        if (seenKeys.has(source.key)) continue;
        seenKeys.add(source.key);

        const targetMap = source.kind === "league" ? leagues : channels;
        const existing = targetMap.get(source.key);
        if (existing) {
          existing.count += 1;
        } else {
          targetMap.set(source.key, {
            key: source.key,
            id: source.id,
            name: source.name,
            logoUrl: source.logoUrl,
            count: 1,
          });
        }
      }
    }

    const sortEntries = (
      m: Map<string, { key: string; id: string; name: string; logoUrl: string | null; count: number }>
    ) =>
      Array.from(m.values()).sort(
        (a, b) => b.count - a.count || a.name.localeCompare(b.name)
      );

    return {
      leagueOptions: sortEntries(leagues),
      channelOptions: sortEntries(channels),
      unassignedCount: unassigned,
    };
  }, [battles]);

  const handleHeaderSort = (column: SortKey) => {
    if (sortBy === column) setSortAsc((prev) => !prev);
    else { setSortBy(column); setSortAsc(true); }
    setSortDropdownOpen(false);
    setPage(1);
  };

  const renderSortIndicator = (column: SortKey) => {
    if (sortBy !== column) return <ArrowUpDown size={14} />;
    return sortAsc ? <ArrowUp size={14} className="text-neutral-300" /> : <ArrowDown size={14} className="text-neutral-300" />;
  };

  const renderColumnLabelColor = (column: SortKey) => (sortBy === column ? "text-neutral-400" : "");

  let filteredBattles = battles;

  if (leagueFilter === "unassigned") {
    filteredBattles = filteredBattles.filter((battle) => getBattleSources(battle).length === 0);
  } else if (leagueFilter !== "all") {
    filteredBattles = filteredBattles.filter((battle) =>
      getBattleSources(battle).some((s) => s.key === leagueFilter)
    );
  }

  if (missingJudgesFilter) {
    filteredBattles = filteredBattles.filter((battle) => {
      const hasWinner = battle.winner_name && battle.winner_name !== "Draw" && battle.winner_name !== "Unjudged";
      const hasJudges = (battle as any).battle_judgments?.length > 0 || (battle.tally_str && battle.tally_str !== "0 - 0");
      return hasWinner && !hasJudges;
    });
  }

  if (filter.trim() !== "") {
    const q = filter.toLowerCase();
    filteredBattles = filteredBattles.filter((battle) => {
      const sources = getBattleSources(battle);
      return (
        (battle.visual_title && battle.visual_title.toLowerCase().includes(q)) ||
        (battle.slug && battle.slug.toLowerCase().includes(q)) ||
        sources.some((s) => s.name && s.name.toLowerCase().includes(q)) ||
        (battle.event?.event_name && battle.event.event_name.toLowerCase().includes(q)) ||
        (battle.tournament?.name && battle.tournament.name.toLowerCase().includes(q)) ||
        (battle.event_date && (battle.event_date.toLowerCase().includes(q) || formatHumanReadableDate(battle.event_date).toLowerCase().includes(q))) ||
        (battle.broadcast_date && (battle.broadcast_date.toLowerCase().includes(q) || formatHumanReadableDate(battle.broadcast_date).toLowerCase().includes(q)))
      );
    });
  }

  filteredBattles = [...filteredBattles].sort((a, b) => {
    let aVal: any; let bVal: any;

    if (sortBy === "tally_str" || sortBy === "winner_name") {
      const getScoreTallySortValue = (battle: BattleRow) => {
        if (battle.is_promo) return "Unavailable";
        if (battle.tally_str || battle.winner_name) return battle.tally_str || battle.winner_name;
        const hasVids = (battle.youtube_parts?.length ?? 0) > 0;
        if (!hasVids && (!battle.event_date || new Date(battle.event_date) < new Date())) return "Unreleased";
        if (!hasVids && battle.event_date && new Date(battle.event_date) > new Date()) return "Upcoming";
        if (hasVids && !battle.winner_name && !battle.tally_str) return "—";
        const val = battle[sortBy as keyof BattleRow] || "";
        const trimmed = String(val).trim();
        if (trimmed === "-" || trimmed === "—" || trimmed === "null") return "";
        return trimmed;
      };
      aVal = getScoreTallySortValue(a);
      bVal = getScoreTallySortValue(b);
    }
    else if (sortBy === "event_name") { aVal = a.event?.event_name || ""; bVal = b.event?.event_name || ""; }
    else if (sortBy === "tournament_name") { aVal = a.tournament?.name || ""; bVal = b.tournament?.name || ""; }
    else if (sortBy === "league_name") {
      aVal = formatOrganizersLabel(getBattleSources(a));
      bVal = formatOrganizersLabel(getBattleSources(b));
    }
    else { aVal = a[sortBy as keyof BattleRow] ?? ""; bVal = b[sortBy as keyof BattleRow] ?? ""; }

    // Push empty string values (mostly missing standard columns) to the bottom safely
    if (typeof aVal === 'string' && typeof bVal === 'string') {
      const aEmpty = aVal === "";
      const bEmpty = bVal === "";
      if (aEmpty && !bEmpty) return sortAsc ? 1 : 1; // Always push empty to bottom
      if (!aEmpty && bEmpty) return sortAsc ? -1 : -1;
    }

    // Priority Sorting for Score Tally 
    if (sortBy === "tally_str" || sortBy === "winner_name") {
      const getPriority = (val: string) => {
        if (val === "Upcoming") return 0;
        if (val === "Unreleased") return 1;
        if (val === "Unavailable") return 3;
        if (val === "—") return 4;
        return 2; // Normal scores
      };
      const pA = getPriority(aVal);
      const pB = getPriority(bVal);
      if (pA !== pB) return sortAsc ? pA - pB : pB - pA;
    }

    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });

  const judgedCount = filteredBattles.filter((b) => (b as any).battle_judgments?.length > 0 || (b.tally_str && b.tally_str !== "0 - 0")).length;
  const winnersCount = filteredBattles.filter((b) => b.winner_name && b.winner_name !== "Draw" && b.winner_name !== "Unjudged").length;

  const totalPages = filteredBattles.length ? Math.ceil(filteredBattles.length / pageSize) : 1;
  const currentPage = Math.min(page, totalPages);
  const paginatedBattles = filteredBattles.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const skeletonRowCount = Math.max(pageSize, 16);

  const selectedLeagueLabel =
    leagueFilter === "all"
      ? "All Leagues"
      : leagueFilter === "unassigned"
        ? "No League / Channel"
        : leagueOptions.find((l) => l.key === leagueFilter)?.name ||
          channelOptions.find((c) => c.key === leagueFilter)?.name ||
          "All Leagues";

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap justify-end">
      <div className="relative" ref={leagueDropdownRef}>
        <button
          type="button"
          className={`rounded-none border text-sm px-3 py-1.5 flex items-center justify-between min-w-[180px] max-w-[240px] hover:bg-neutral-800 transition-colors ${
            leagueFilter !== "all"
              ? "border-purple-700/70 bg-purple-950/30 text-purple-200"
              : "border-neutral-700 bg-neutral-900 text-neutral-200"
          }`}
          onClick={() => setLeagueDropdownOpen((o) => !o)}
        >
          <span className="truncate">{selectedLeagueLabel}</span>
          <ChevronDown size={16} className="ml-3 shrink-0 text-neutral-400" />
        </button>
        {leagueDropdownOpen && (
          <div className="absolute right-0 mt-1 w-64 max-h-80 overflow-y-auto bg-neutral-900 border border-neutral-700 rounded-none z-50">
            <button
              type="button"
              className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between gap-2 hover:bg-neutral-800 ${
                leagueFilter === "all" ? "bg-neutral-800 text-white font-semibold" : "text-neutral-200"
              }`}
              onClick={() => {
                setLeagueFilter("all");
                setLeagueDropdownOpen(false);
                setPage(1);
              }}
            >
              <span className="truncate">All Leagues</span>
              <span className="text-[11px] font-mono text-neutral-500">{battles.length}</span>
            </button>
            {leagueOptions.map((league) => (
              <button
                key={league.key}
                type="button"
                className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between gap-2 hover:bg-neutral-800 ${
                  leagueFilter === league.key ? "bg-neutral-800 text-white font-semibold" : "text-neutral-200"
                }`}
                onClick={() => {
                  setLeagueFilter(league.key);
                  setLeagueDropdownOpen(false);
                  setPage(1);
                }}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {league.logoUrl ? (
                    <span className="relative h-4 w-4 shrink-0 overflow-hidden border border-neutral-700 bg-neutral-950">
                      <Image src={league.logoUrl} alt="" fill className="object-cover" />
                    </span>
                  ) : (
                    <span className="h-4 w-4 shrink-0 border border-neutral-700 bg-neutral-950 flex items-center justify-center text-[9px] font-mono text-neutral-500 uppercase">
                      {league.name.charAt(0)}
                    </span>
                  )}
                  <span className="truncate">{league.name}</span>
                </span>
                <span className="text-[11px] font-mono text-neutral-500 shrink-0">{league.count}</span>
              </button>
            ))}
            {channelOptions.length > 0 && (
              <>
                <div className="px-3 py-1.5 text-[9px] font-mono font-bold uppercase tracking-widest text-neutral-500 bg-neutral-950 border-y border-neutral-800">
                  Channels (No League)
                </div>
                {channelOptions.map((ch) => (
                  <button
                    key={ch.key}
                    type="button"
                    className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between gap-2 hover:bg-neutral-800 ${
                      leagueFilter === ch.key ? "bg-neutral-800 text-white font-semibold" : "text-neutral-300"
                    }`}
                    onClick={() => {
                      setLeagueFilter(ch.key);
                      setLeagueDropdownOpen(false);
                      setPage(1);
                    }}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {ch.logoUrl ? (
                        <span className="relative h-4 w-4 shrink-0 overflow-hidden border border-neutral-700 bg-neutral-950">
                          <Image src={ch.logoUrl} alt="" fill className="object-cover" unoptimized />
                        </span>
                      ) : (
                        <span className="h-4 w-4 shrink-0 border border-neutral-700 bg-neutral-950 flex items-center justify-center text-[9px] font-mono text-neutral-500 uppercase">
                          {ch.name.charAt(0)}
                        </span>
                      )}
                      <span className="truncate">{ch.name}</span>
                    </span>
                    <span className="text-[11px] font-mono text-neutral-500 shrink-0">{ch.count}</span>
                  </button>
                ))}
              </>
            )}
            {unassignedCount > 0 && (
              <button
                type="button"
                className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between gap-2 border-t border-neutral-800 hover:bg-neutral-800 ${
                  leagueFilter === "unassigned" ? "bg-neutral-800 text-white font-semibold" : "text-neutral-400"
                }`}
                onClick={() => {
                  setLeagueFilter("unassigned");
                  setLeagueDropdownOpen(false);
                  setPage(1);
                }}
              >
                <span className="truncate">No League / Channel</span>
                <span className="text-[11px] font-mono text-neutral-500">{unassignedCount}</span>
              </button>
            )}
          </div>
        )}
      </div>
      <div className="relative" ref={sortDropdownRef}>
        <button type="button" className="rounded-none border border-neutral-700 bg-neutral-900 text-neutral-200 text-sm px-3 py-1.5 flex items-center justify-between min-w-[220px] hover:bg-neutral-800" onClick={() => setSortDropdownOpen((o) => !o)}>
          <span className="truncate">{sortColumns.find((opt) => opt.value === sortBy)?.label}</span>
          <span className="ml-4 flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded-none text-xs border ${sortAsc ? "bg-neutral-800 text-neutral-200 border-neutral-700" : "bg-neutral-900 text-neutral-400 border-neutral-700"}`}>{sortAsc ? "Asc" : "Desc"}</span>
            <ChevronDown size={16} />
          </span>
        </button>
        {sortDropdownOpen && (
          <div className="absolute right-0 mt-1 w-full bg-neutral-900 border border-neutral-700 rounded-none z-50">
            {sortColumns.map((opt) => (
              <button key={opt.value} className={`w-full text-left px-3 py-2 text-sm hover:bg-neutral-800 ${sortBy === opt.value ? "bg-neutral-800 text-neutral-300 font-semibold" : "text-neutral-200"}`} onClick={() => handleHeaderSort(opt.value)}>{opt.label}</button>
            ))}
          </div>
        )}
      </div>
      <input type="text" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} placeholder="Filter battles..." className="rounded-none border border-neutral-700 bg-neutral-900 text-neutral-200 text-sm px-3 py-1.5 focus:outline-none min-w-[180px]" />
      <button 
        type="button" 
        onClick={() => { setMissingJudgesFilter(!missingJudgesFilter); setPage(1); }} 
        className={`h-9 w-9 flex items-center justify-center shrink-0 rounded-none transition-colors border ${missingJudgesFilter ? "bg-purple-900/40 text-purple-400 border-purple-800" : "bg-neutral-900 text-neutral-400 border-neutral-700 hover:bg-neutral-800 hover:text-neutral-300"}`}
        title="Toggle Missing Judges Filter (shows battles with a winner but no judge votes)"
      >
        <Gavel size={16} />
      </button>
      <button type="button" onClick={openAddSheet} className="bg-white text-black px-3 py-1.5 rounded-none text-sm font-semibold hover:bg-neutral-200 transition-colors">Add New Battle</button>
    </div>
  );

  return (
    <div className="w-full flex h-full flex-col">
      {mounted && headerActionsRoot ? createPortal(headerActions, headerActionsRoot) : null}

      {isLoading ? (
        <div className="flex flex-1 items-center justify-center bg-neutral-900 border border-neutral-800 min-h-[300px]">
          <LoadingState message="Loading Battles..." />
        </div>
      ) : !battles || battles.length === 0 ? (
        <div className="bg-neutral-900 border border-neutral-800 p-6 text-neutral-400">No battles found yet. Add your first battle.</div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-neutral-900 border border-neutral-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[2170px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-neutral-800 text-neutral-400 text-xs uppercase font-bold">
                <tr>
                  <th className="sticky left-0 top-0 z-50 min-w-[320px] w-[320px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 text-xs hover:text-white transition-colors uppercase font-bold text-neutral-400" onClick={() => handleHeaderSort("visual_title")}><div className="flex w-full items-center justify-between gap-2 uppercase"><span className={renderColumnLabelColor("visual_title")}>Battle</span>{renderSortIndicator("visual_title")}</div></th>
                  <th className="sticky top-0 z-40 min-w-[320px] w-[320px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 text-left"><div className="flex w-full items-center gap-3 uppercase text-left"><div className="flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors" onClick={() => handleHeaderSort("event_name")}><span className={renderColumnLabelColor("event_name")}>Event</span>{renderSortIndicator("event_name")}</div><div className="text-neutral-600">•</div><div className="flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors" onClick={() => handleHeaderSort("league_name")}><span className={renderColumnLabelColor("league_name")}>League</span>{renderSortIndicator("league_name")}</div></div></th>
                  <th className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white text-left transition-colors" onClick={() => handleHeaderSort("event_date")}><div className="flex w-full items-center justify-between gap-2 uppercase text-left"><span className={renderColumnLabelColor("event_date")}>Battle Date</span>{renderSortIndicator("event_date")}</div></th>
                  <th className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white text-left transition-colors" onClick={() => handleHeaderSort("broadcast_date")}><div className="flex w-full items-center justify-between gap-2 uppercase text-left"><span className={renderColumnLabelColor("broadcast_date")}>Broadcast Date</span>{renderSortIndicator("broadcast_date")}</div></th>
                  <th className="sticky top-0 z-40 min-w-[300px] w-[300px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors" onClick={() => handleHeaderSort("tournament_name")}><div className="flex w-full items-center justify-between gap-2 uppercase"><span className={renderColumnLabelColor("tournament_name")}>Tournament (Stage)</span>{renderSortIndicator("tournament_name")}</div></th>
                  <th className="sticky top-0 z-40 min-w-[240px] w-[240px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 text-left"><div className="flex w-full items-center gap-3 uppercase text-left"><div className="flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors" onClick={() => handleHeaderSort("is_promo")}><span className={renderColumnLabelColor("is_promo")}>Type</span>{renderSortIndicator("is_promo")}</div><div className="text-neutral-600">•</div><div className="flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors" onClick={() => handleHeaderSort("match_format")}><span className={renderColumnLabelColor("match_format")}>Format</span>{renderSortIndicator("match_format")}</div></div></th>
                  <th className="sticky top-0 z-40 min-w-[150px] w-[150px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white text-left transition-colors" onClick={() => handleHeaderSort("primary_language")}><div className="flex w-full items-center justify-between gap-2 uppercase"><span className={renderColumnLabelColor("primary_language")}>Language</span>{renderSortIndicator("primary_language")}</div></th>
                  <th className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white text-left transition-colors" onClick={() => handleHeaderSort("created_at")}><div className="flex w-full items-center justify-between gap-2 uppercase text-left"><span className={renderColumnLabelColor("created_at")}>Created At</span>{renderSortIndicator("created_at")}</div></th>
                  <th className="sticky right-[140px] top-0 z-40 min-w-[220px] w-[220px] bg-neutral-800 p-2.5 border-l border-neutral-600/50 text-left"><div className="flex w-full items-center gap-3 uppercase text-left"><div className="flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors" onClick={() => handleHeaderSort("tally_str")}><span className={renderColumnLabelColor("tally_str")}>Score</span>{renderSortIndicator("tally_str")}</div><div className="text-neutral-600">•</div><div className="flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors" onClick={() => handleHeaderSort("winner_name")}><span className={renderColumnLabelColor("winner_name")}>Winner</span>{renderSortIndicator("winner_name")}</div></div></th>
                  <th className="sticky right-0 top-0 z-50 min-w-[140px] w-[140px] cursor-pointer whitespace-nowrap border-l border-neutral-600/50 bg-neutral-800 p-2.5 hover:text-white text-left transition-colors" onClick={() => handleHeaderSort("status")}><div className="flex w-full items-center justify-between gap-2 uppercase text-left"><span className={renderColumnLabelColor("status")}>Status</span>{renderSortIndicator("status")}</div></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {paginatedBattles.map((battle) => (
                  <tr key={battle.id} className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10 hover:bg-neutral-800/50">
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] px-3 py-2 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 text-xs">
                      <div className="flex items-center gap-2">
                        {(() => {
                          const source = getBattleSource(battle);
                          return source?.logoUrl ? (
                            <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-none border border-neutral-700 bg-neutral-800">
                              <Image
                                src={source.logoUrl}
                                alt={source.name}
                                fill
                                className="object-cover"
                                unoptimized={source.kind === "channel"}
                              />
                            </div>
                          ) : (
                            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-none border border-neutral-700 bg-neutral-900">
                              <Video size={14} className="text-neutral-600" />
                            </div>
                          );
                        })()}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-col">
                            <button type="button" className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300" onClick={() => openEditSheet(battle)}>
                              {battle.visual_title || "—"}
                            </button>
                            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                              {battle.slug ? (
                                <span className="truncate text-[10px] font-mono text-neutral-400">{battle.slug}</span>
                              ) : (
                                <span className="truncate text-[10px] font-mono text-neutral-600 italic">no-slug</span>
                              )}
                              <span className="text-neutral-600 text-[18px]">•</span>
                              <span className="truncate text-[9px] font-mono font-light text-neutral-600 shrink-0">{battle.id}</span>
                            </div>
                          </div>
                        </div>
                        {battle.slug ? (
                          <Link href={`/battle/${battle.slug}`} target="_blank" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100" title="View battle profile"><ExternalLink size={13} /></Link>
                        ) : (
                          <div className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-700/50 opacity-0 group-hover:opacity-100"><ExternalLink size={13} /></div>
                        )}
                      </div>
                    </td>
                    <td className="min-w-[320px] w-[320px] p-0 border-r border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 relative z-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2">
                        {(() => {
                          const isLeagueSort = sortBy === "league_name";
                          const sources = getBattleSources(battle);
                          const source = sources[0] || null;
                          const hasSource = sources.length > 0;
                          const hasEvent = !!battle.event;
                          if (!hasSource && !hasEvent) return <div className="text-neutral-500">—</div>;

                          const isChannelOnly = sources.length === 1 && source?.kind === "channel";
                          const leagueSources = sources.filter((s) => s.kind === "league");
                          const leagueLabel = sources.length > 1
                            ? formatOrganizersLabel(sources)
                            : (source?.name || "—");
                          const mainText = isLeagueSort ? leagueLabel : (battle.event?.event_name || "No Event");
                          const subText = isLeagueSort ? (battle.event?.event_name || "No Event") : leagueLabel;

                          // Links to open Edit sheet (only for real league orgs)
                          const mainSlug = isLeagueSort
                            ? (source?.kind === "league" ? source.slug : null)
                            : battle.event?.slug;
                          const mainLink = isLeagueSort ? `/leagues/${mainSlug}` : `/events/${mainSlug}`;

                          // Logo logic: League logo -> Channel avatar -> Initial
                          const logoUrl = source?.logoUrl;
                          const initial = (source?.name || mainText).charAt(0) || "E";

                          return (
                            <>
                              {sources.length > 1 ? (
                                <div className="flex items-center -space-x-2 shrink-0">
                                  {sources.slice(0, 3).map((src, idx) => (
                                    <div
                                      key={src.key}
                                      style={{ zIndex: 10 - idx }}
                                      className="relative w-7 h-7 rounded-none overflow-hidden border border-neutral-700 bg-neutral-800 flex items-center justify-center"
                                    >
                                      {src.logoUrl ? (
                                        <Image src={src.logoUrl} alt={src.name} fill className="object-cover" />
                                      ) : (
                                        <span className="text-[9px] font-semibold uppercase text-neutral-400">
                                          {src.name.charAt(0) || "E"}
                                        </span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              ) : logoUrl ? (
                                <div className="relative w-8 h-8 rounded-none overflow-hidden border border-neutral-700 bg-neutral-800 shrink-0">
                                  <Image
                                    src={logoUrl}
                                    alt="Logo"
                                    fill
                                    className="object-cover"
                                    unoptimized={isChannelOnly}
                                  />
                                </div>
                              ) : (
                                <div className="relative w-8 h-8 rounded-none overflow-hidden border border-neutral-700 bg-neutral-900 flex items-center justify-center shrink-0 uppercase text-[10px] font-semibold text-neutral-500">
                                  {initial}
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                {isLeagueSort && leagueSources.length > 0 ? (
                                  <div className="flex items-center gap-1 truncate text-sm font-medium" title={mainText}>
                                    {leagueSources.map((orgSrc, idx) => (
                                      <span key={orgSrc.id} className="inline-flex items-center gap-1 min-w-0">
                                        {idx > 0 && <span className="text-neutral-500">×</span>}
                                        <Link
                                          href={`?edit-organization=${orgSrc.id}&name=${encodeURIComponent(orgSrc.name)}`}
                                          className="truncate underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                                        >
                                          {orgSrc.name}
                                        </Link>
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="truncate text-sm font-medium text-neutral-200 group-hover:underline underline-offset-2">{mainText}</span>
                                    {isLeagueSort && isChannelOnly && (
                                      <span className="px-1 py-0.2 border border-neutral-700 bg-neutral-950 text-[8px] font-mono uppercase tracking-wider text-neutral-400 shrink-0">
                                        YT
                                      </span>
                                    )}
                                  </div>
                                )}
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="truncate text-[10px] font-mono text-neutral-400">{subText}</span>
                                  {!isLeagueSort && isChannelOnly && (
                                    <span className="px-1 py-0.2 border border-neutral-700 bg-neutral-950 text-[8px] font-mono uppercase tracking-wider text-neutral-400 shrink-0">
                                      YT
                                    </span>
                                  )}
                                </div>
                              </div>
                              {mainSlug ? (
                                <Link href={mainLink} target="_blank" className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100" title={`View ${isLeagueSort ? 'League' : 'Event'} profile`}><ExternalLink size={13} /></Link>
                              ) : (
                                <span className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-700/50 opacity-0 group-hover:opacity-100 transition-all"><ExternalLink size={13} /></span>
                              )}
                            </>
                          );
                        })()}
                      </div>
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
                          {(() => {
                            const source = getBattleSource(battle);
                            return source?.logoUrl ? (
                              <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-none border border-neutral-700 bg-neutral-800">
                                <Image
                                  src={source.logoUrl}
                                  alt={source.name || "Tournament logo"}
                                  fill
                                  className="object-cover"
                                  unoptimized={source.kind === "channel"}
                                />
                              </div>
                            ) : (
                              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-none border border-neutral-700 bg-neutral-900 text-[11px] font-semibold text-neutral-500 uppercase">
                                {(battle.tournament.name || "").charAt(0) || "T"}
                              </div>
                            );
                          })()}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium text-neutral-200 group-hover:underline underline-offset-2">
                              {battle.tournament.name}
                              {battle.tournament_stage && <span className="ml-1 text-neutral-500 font-normal">({battle.tournament_stage})</span>}
                            </div>
                            <div className="truncate text-[9px] font-mono text-neutral-500 opacity-70">{battle.tournament.id}</div>
                          </div>
                          {battle.tournament.slug ? (
                            <Link href={`/tournaments/${battle.tournament.slug}`} target="_blank" className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all" title="View tournament profile"><ExternalLink size={13} /></Link>
                          ) : (
                            <div className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-700/50 opacity-0 group-hover:opacity-100"><ExternalLink size={13} /></div>
                          )}
                        </div>
                      ) : (<div className="text-neutral-500">—</div>)}
                    </td>
                    <td className="min-w-[240px] w-[240px] px-3 py-2 border-r border-neutral-600/50 text-xs font-medium text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 text-left">
                      <div className="flex items-center gap-2">
                        {(() => {
                          const { label, color } = getMatchTypeDetails(battle);
                          return (
                            <span className={`text-[9px] px-1.5 py-0.5 rounded-none font-bold uppercase tracking-widest border ${color}`}>
                              {label}
                            </span>
                          );
                        })()}
                        <span className={`text-[10px] px-2 py-0.5 rounded-none font-bold uppercase tracking-widest border whitespace-nowrap ${getMatchFormatColor(battle.match_format)}`}>
                          {formatMatchFormat(battle.match_format)}
                        </span>
                      </div>
                    </td>
                    <td className="min-w-[150px] w-[150px] px-3 py-2 border-r border-neutral-600/50 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {battle.primary_language || <span className="text-neutral-500">—</span>}
                    </td>
                    <td className="min-w-[180px] w-[180px] px-3 py-2 border-r border-neutral-600/50 text-xs font-mono text-neutral-400 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                      {battle.created_at ? new Date(battle.created_at).toLocaleString() : "—"}
                    </td>
                    <td className="sticky right-[140px] z-30 min-w-[220px] w-[220px] px-3 py-2 border-l border-neutral-600/50 bg-black group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 text-left">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {battle.is_promo && (
                          <span className="inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold font-mono tracking-widest border bg-neutral-900 text-neutral-500 border-neutral-800 shrink-0">Unavailable</span>
                        )}
                        {!battle.is_promo && !battle.winner_name && !battle.tally_str && !(battle.youtube_parts?.length ?? 0) && (!battle.event_date || new Date(battle.event_date) < new Date()) && (
                          <span className="inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold font-mono tracking-widest border bg-amber-950/40 text-amber-500 border-amber-800/50 shrink-0">Unreleased</span>
                        )}
                        {!battle.is_promo && !battle.winner_name && !battle.tally_str && !(battle.youtube_parts?.length ?? 0) && battle.event_date && new Date(battle.event_date) > new Date() && (
                          <span className="inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold font-mono tracking-widest border bg-sky-950/40 text-sky-400 border-sky-800/50 shrink-0">Upcoming</span>
                        )}
                        {!battle.is_promo && (battle.youtube_parts?.length ?? 0) > 0 && !battle.winner_name && !battle.tally_str && (
                          <span className="text-neutral-600 font-bold">—</span>
                        )}
                        {battle.tally_str && (
                          <span className="inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold font-mono tracking-widest border bg-neutral-900/50 text-neutral-400 border-neutral-800 shrink-0">{battle.tally_str}</span>
                        )}
                        {battle.winner_name && battle.winner_name === "Unjudged" ? (
                          <span className="inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold font-mono tracking-widest border bg-neutral-900/50 text-neutral-400 border-neutral-800 shrink-0" title="Battle is explicitly unjudged">
                            Unjudged
                          </span>
                        ) : battle.winner_name ? (
                          <span className="inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold tracking-widest border bg-emerald-950/30 text-emerald-400 border-emerald-900/50 max-w-full animate-fade-in" title={`Winner: ${battle.winner_name}`}>
                            <Trophy size={11} className="mr-1.5 shrink-0 text-emerald-400" />
                            <span className="truncate">{battle.winner_name}</span>
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="sticky right-0 z-30 min-w-[140px] w-[140px] px-2.5 py-2 border-l border-neutral-600/50 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 text-left">
                      <div className="flex justify-start items-center gap-1.5">
                        {onUpdateBattleStatus ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                disabled={updatingStatusIds.has(battle.id)}
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-wider border transition-colors cursor-pointer disabled:opacity-60 focus:outline-none ${
                                  battle.status === "published"
                                    ? "bg-green-950/30 text-green-500 border-green-900/50 hover:border-green-700 hover:bg-green-950/50"
                                    : battle.status === "unlisted"
                                      ? "bg-amber-950/30 text-amber-500 border-amber-900/50 hover:border-amber-700 hover:bg-amber-950/50"
                                      : "bg-neutral-900 text-neutral-400 border-neutral-800 hover:border-neutral-600 hover:text-neutral-200"
                                }`}
                                title="Click to change battle status"
                              >
                                <span>{battle.status}</span>
                                {updatingStatusIds.has(battle.id) ? (
                                  <Loader2 className="h-2.5 w-2.5 animate-spin shrink-0" />
                                ) : (
                                  <ChevronDown className="h-2.5 w-2.5 opacity-70 shrink-0" />
                                )}
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="w-36 rounded-none border-neutral-700 bg-neutral-950 p-1 text-neutral-200 shadow-2xl"
                            >
                              {BATTLE_STATUS_OPTIONS.map((opt) => {
                                const isActive = battle.status === opt.value;
                                return (
                                  <DropdownMenuItem
                                    key={opt.value}
                                    onSelect={() => handleStatusSelect(battle, opt.value)}
                                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs font-mono uppercase tracking-wider rounded-none cursor-pointer focus:bg-neutral-800 focus:text-white ${
                                      isActive ? "bg-neutral-900 text-white font-semibold" : "text-neutral-300"
                                    }`}
                                  >
                                    <span className="flex items-center gap-2">
                                      <span className={`h-1.5 w-1.5 shrink-0 ${opt.dotClass}`} />
                                      <span>{opt.label}</span>
                                    </span>
                                    {isActive && <Check className="h-3 w-3 text-neutral-300 shrink-0" />}
                                  </DropdownMenuItem>
                                );
                              })}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : (
                          <span className={`px-2 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-widest ${battle.status === "published" ? "bg-green-950/30 text-green-500 border border-green-900/50" : battle.status === "unlisted" ? "bg-amber-950/30 text-amber-500 border border-amber-900/50" : "bg-neutral-900 text-neutral-500 border border-neutral-800"}`}>
                            {battle.status}
                          </span>
                        )}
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
            customDetails={
              <div className="flex items-center gap-3">
                <span><span className="font-medium text-neutral-300">{judgedCount}</span> judged</span>
                <span><span className="font-medium text-neutral-300">{winnersCount}</span> winners</span>
                <span className="border-l border-neutral-700 pl-3"><span className="font-medium text-neutral-300">{filteredBattles.length}</span> records</span>
              </div>
            }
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
