"use client";

import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import {
  createBattleAction,
  updateBattleAction,
} from "./actions";
import BattleForm from "@/components/admin/forms/battle-form";
import AdminTableFooter from "@/components/admin/admin-table-footer";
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
} from "lucide-react";

type BattleRow = {
  id: string;
  slug: string | null;
  event_id: string | null;
  tournament_id: string | null;
  division_id: string | null;
  host_id: string | null;
  battle_format: string | null;
  vocal_format: string | null;
  primary_language: string | null;
  is_promo: boolean;
  status: string;
  created_at?: string;
  updated_at?: string;
  
  event_name?: string | null;
  tournament_name?: string | null;
  division_name?: string | null;
  host_name?: string | null;
  visual_title?: string;
  
  participants?: {
    id?: string;
    emcee_id: string;
    team_side: string;
    is_winner: boolean;
    emcee_name?: string;
  }[];
};

const battleSelectQuery = `
  id, slug, event_id, tournament_id, division_id, tournament_stage, battle_format, vocal_format, primary_language, is_promo, host_id, guest_host_name, status, created_at, updated_at,
  event:events(id, event_name),
  tournament:tournaments(id, name, year),
  division:divisions(id, name),
  host:emcees(id, stage_name),
  battle_participants(id, emcee_id, team_side, is_winner, emcee:emcees(id, stage_name, real_name))
`;

function mapBattleRow(row: any): BattleRow {
  const participants = (row.battle_participants || []).map((p: any) => ({
    id: p.id,
    emcee_id: p.emcee_id,
    team_side: p.team_side,
    is_winner: p.is_winner,
    emcee_name: p.emcee?.stage_name || p.emcee?.real_name || "Unknown Emcee",
  }));
  
  let visual_title = row.slug || "Unknown Battle";
  if (participants.length > 0) {
    const sideA = participants.filter((p: any) => p.team_side === "A").map((p: any) => p.emcee_name).join(" & ");
    const sideB = participants.filter((p: any) => p.team_side === "B").map((p: any) => p.emcee_name).join(" & ");
    if (sideA && sideB) {
      visual_title = `${sideA} vs ${sideB}`;
    } else if (sideA) {
      visual_title = `${sideA} Exhibition`;
    }
  }

  return {
    ...row,
    event_name: row.event?.event_name || null,
    tournament_name: row.tournament?.name || (row.tournament?.year ? `Tournament ${row.tournament.year}` : null),
    division_name: row.division?.name || null,
    host_name: row.host?.stage_name || row.guest_host_name || null,
    participants,
    visual_title,
  };
}

export default function BattlesManagementPage() {
  const [headerActionsRoot, setHeaderActionsRoot] = useState<HTMLElement | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<"add" | "edit">("add");
  const [editBattle, setEditBattle] = useState<BattleRow | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const openEditSheet = (battle: BattleRow) => {
    setSheetMode("edit");
    setSheetOpen(true);
    setEditBattle(battle);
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

  const sortColumns: Array<{ label: string; value: keyof BattleRow }> = [
    { label: "Visual Title", value: "visual_title" },
    { label: "Slug", value: "slug" },
    { label: "Event", value: "event_name" },
    { label: "Format", value: "battle_format" },
    { label: "Vocal Format", value: "vocal_format" },
    { label: "Status", value: "status" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];

  const [sortBy, setSortBy] = useState<keyof BattleRow>(sortColumns[6].value); // default to created_at
  const [sortAsc, setSortAsc] = useState<boolean>(false); // default to desc
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  const fetchBattles = async (): Promise<BattleRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("battles")
      .select(battleSelectQuery)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message || "Unable to fetch battles.");
    }

    return (data as any[]).map(mapBattleRow);
  };

  const {
    data: battles = [],
    error,
    isLoading,
    mutate,
  } = useSWR<BattleRow[], Error>("admin-battles", fetchBattles, {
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

      await mutate();
      setSheetOpen(false);
      return result;
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Unable to create battle.");
      return { ok: false, error: err instanceof Error ? err.message : "Unable to create battle." };
    } finally {
      setIsCreating(false);
    }
  };

  const handleHeaderSort = (column: keyof BattleRow) => {
    if (sortBy === column) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(column);
      setSortAsc(true);
    }
    setSortDropdownOpen(false);
    setPage(1);
  };

  const renderSortIndicator = (column: keyof BattleRow) => {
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
      (battle.event_name && battle.event_name.toLowerCase().includes(q))
    );
  });
  
  filteredBattles = [...filteredBattles].sort((a, b) => {
    const aVal = a[sortBy] ?? "";
    const bVal = b[sortBy] ?? "";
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
      {headerActionsRoot ? createPortal(headerActions, headerActionsRoot) : null}

      {isLoading ? (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[1400px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-3 py-2 sticky top-0 left-0 z-50 bg-zinc-800 border-r border-zinc-600/50">Participants</th>
                  <th className="px-3 py-2 sticky top-0 bg-zinc-800 border-r border-zinc-600/50">Slug</th>
                  <th className="px-3 py-2 sticky top-0 bg-zinc-800 border-r border-zinc-600/50">Event</th>
                  <th className="px-3 py-2 sticky top-0 bg-zinc-800 border-r border-zinc-600/50">Format</th>
                  <th className="px-3 py-2 sticky top-0 right-0 z-50 bg-zinc-800 border-l border-zinc-600/50">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {Array.from({ length: skeletonRowCount }).map((_, index) => (
                  <tr key={index} className="h-12 bg-zinc-900/10">
                    <td className="p-3"><Skeleton className="h-4 w-48 bg-zinc-800" /></td>
                    <td className="p-3"><Skeleton className="h-4 w-32 bg-zinc-800" /></td>
                    <td className="p-3"><Skeleton className="h-4 w-40 bg-zinc-800" /></td>
                    <td className="p-3"><Skeleton className="h-4 w-20 bg-zinc-800" /></td>
                    <td className="p-3"><Skeleton className="h-5 w-20 rounded bg-zinc-800" /></td>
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
            <table className="w-full min-w-[1400px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold">
                <tr>
                  <th
                    className="px-3 py-2 sticky top-0 left-0 z-50 bg-zinc-800 hover:text-white cursor-pointer border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("visual_title")}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                       <span>Participants</span>
                       {renderSortIndicator("visual_title")}
                    </div>
                  </th>
                  <th
                    className="px-3 py-2 sticky top-0 z-40 bg-zinc-800 hover:text-white cursor-pointer border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("slug")}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                       <span>Slug</span>
                       {renderSortIndicator("slug")}
                    </div>
                  </th>
                  <th
                    className="px-3 py-2 sticky top-0 z-40 bg-zinc-800 hover:text-white cursor-pointer border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("event_name")}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                       <span>Event</span>
                       {renderSortIndicator("event_name")}
                    </div>
                  </th>
                  <th
                    className="px-3 py-2 sticky top-0 z-40 bg-zinc-800 hover:text-white cursor-pointer border-r border-zinc-600/50"
                    onClick={() => handleHeaderSort("battle_format")}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                       <span>Format</span>
                       {renderSortIndicator("battle_format")}
                    </div>
                  </th>
                  <th className="px-3 py-2 sticky top-0 z-40 bg-zinc-800 border-r border-zinc-600/50">Vocal Format</th>
                  <th className="px-3 py-2 sticky top-0 z-40 bg-zinc-800 border-r border-zinc-600/50">Host</th>
                  <th className="px-3 py-2 sticky top-0 z-40 bg-zinc-800 border-r border-zinc-600/50">Created At</th>
                  <th
                    className="px-3 py-2 sticky top-0 right-0 z-50 bg-zinc-800 hover:text-white cursor-pointer border-l border-zinc-600/50"
                    onClick={() => handleHeaderSort("status")}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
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
                    className="group cursor-pointer hover:bg-zinc-800/50 odd:bg-zinc-900/30 even:bg-zinc-900/10 transition-colors"
                    onClick={() => openEditSheet(battle)}
                  >
                    <td className="sticky left-0 z-30 p-0 font-medium text-white transition-colors group-hover:bg-zinc-800 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                       <span className="block px-3 py-2.5 truncate">{battle.visual_title}</span>
                    </td>
                    <td className="p-0 text-zinc-300">
                       <span className="block px-3 py-2.5 truncate">{battle.slug}</span>
                    </td>
                    <td className="p-0 text-zinc-400">
                       <span className="block px-3 py-2.5 truncate">{battle.event_name || "-"}</span>
                    </td>
                    <td className="p-0 text-zinc-400">
                       <span className="block px-3 py-2.5 truncate">{battle.battle_format}</span>
                    </td>
                    <td className="p-0 text-zinc-400">
                       <span className="block px-3 py-2.5 truncate">{battle.vocal_format}</span>
                    </td>
                    <td className="p-0 text-zinc-400">
                       <span className="block px-3 py-2.5 truncate">{battle.host_name || "-"}</span>
                    </td>
                    <td className="p-0 text-zinc-400 text-[11px]">
                       <span className="block px-3 py-2.5 whitespace-nowrap">{battle.created_at ? new Date(battle.created_at).toLocaleDateString() : "-"}</span>
                    </td>
                    <td className="sticky right-0 z-30 p-0 text-zinc-300 transition-colors group-hover:bg-zinc-800 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-l border-zinc-600/50">
                       <span className="block px-3 py-2.5">
                         <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider ${
                           battle.status === "published"
                             ? "bg-green-500/10 text-green-400 border border-green-500/20"
                             : battle.status === "unlisted"
                               ? "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                               : "bg-zinc-500/10 text-zinc-400 border border-zinc-500/20"
                         }`}>
                           {battle.status}
                         </span>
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
            totalItems={filteredBattles.length}
            onPageChange={setPage}
            onPageSizeChange={(nextPageSize) => {
              setPageSize(nextPageSize);
              setPage(1);
            }}
          />
        </div>
      )}

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="right"
          className="w-full max-w-2xl border-l border-zinc-800 bg-zinc-950 p-0 sm:max-w-md md:max-w-xl lg:max-w-2xl text-zinc-100 flex flex-col"
        >
          <div className="flex-1 overflow-hidden flex flex-col h-full min-h-0">
            <SheetHeader className="px-6 py-4 border-b border-zinc-800 bg-zinc-950/50 shrink-0">
              <SheetTitle className="text-xl font-bold text-white">
                {sheetMode === "add" ? "Add New Battle" : "Edit Battle"}
              </SheetTitle>
              <SheetDescription className="text-zinc-400">
                {sheetMode === "add" 
                  ? "Create a new battle record." 
                  : "Update battle record metadata and participants."}
              </SheetDescription>
              {(createError || editError) && (
                <div className="mt-4 p-3 bg-red-950/50 border border-red-900/50 rounded-md">
                  <p className="text-sm text-red-500">{createError || editError}</p>
                </div>
              )}
            </SheetHeader>

            <div className="flex-1 overflow-hidden min-h-0 relative bg-zinc-950">
              <div className="absolute inset-0 overflow-y-auto w-full h-full pb-24">
                <BattleForm
                  mode={sheetMode}
                  initialValues={{
                    ...editBattle,
                    slug: editBattle?.slug || "",
                  }}
                  action={sheetMode === "add" ? createBattle : updateBattle}
                  onClose={() => setSheetOpen(false)}
                />
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
