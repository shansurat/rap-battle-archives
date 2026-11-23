"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback, useMemo } from "react";
import { useSWRConfig } from "swr";
import useSWR from "swr";
import { useDebounce } from "use-debounce";
import { createClient } from "@/lib/supabase/client";
import { BracketReorderDialog } from "./bracket-reorder-dialog";
import { ListOrdered } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import dynamic from "next/dynamic";
import TournamentForm from "@/components/admin/forms/tournament-form";

const TournamentBracket = dynamic(
  () => import("@/components/admin/tournament-bracket").then((mod) => mod.TournamentBracket),
  { ssr: false }
);
import { createTournamentAction, updateTournamentAction, generateBracketAction } from "@/app/admin/tournaments/actions";
import { Loader2, FileText, Swords, ExternalLink, Plus, Layout, Sparkles, AlertTriangle, Trash2 } from "@/components/ui/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Link from "next/link";
import Image from "next/image";
import { LoadingState } from "@/components/ui/loading-state";
import { BattleListCard } from "@/components/admin/battle-list-card";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import { useLeagueOptions } from "@/components/admin/fields/organization-dropdown";
import { useTournamentSeriesOptions } from "@/components/admin/fields/tournament-series-dropdown";
import { useEventOptions } from "@/components/admin/fields/event-dropdown";
import { cn } from "@/lib/utils";

const tournamentSelectQuery = `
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
          logo:images!leagues_logo_id_fkey(public_url, alt_text)
        )
      ),
      organization:organizations!tournaments_organization_id_fkey(
        id,
        name,
        logo:images!leagues_logo_id_fkey(public_url, alt_text)
      ),
      placements:tournament_placements(
        placement,
        emcee_id
      ),
      logo:images!tournaments_logo_id_fkey(id, public_url, alt_text, caption, credit, source_url),
      poster:images!tournaments_poster_id_fkey(id, public_url, alt_text, caption, credit, source_url)
    `;

function mapTournamentRow(row: any) {
  return {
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
        logo: leagueRow.logo ? { public_url: leagueRow.logo.public_url, alt_text: leagueRow.logo.alt_text || undefined } : null,
      };
    })(),
    placements: (() => {
      if (!row.placements || !Array.isArray(row.placements)) return [];
      
      const grouped = row.placements.reduce((acc: any, curr: any) => {
        if (!acc[curr.placement]) {
          acc[curr.placement] = { placement: curr.placement, emcee_ids: [] };
        }
        acc[curr.placement].emcee_ids.push(curr.emcee_id);
        return acc;
      }, {});
      
      return Object.values(grouped).sort((a: any, b: any) => a.placement - b.placement);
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
  };
}

export function TournamentSheetManager() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { mutate } = useSWRConfig();

  const viewId = searchParams.get("view");
  const editId = (viewId?.startsWith("trn-") || viewId?.startsWith("tns-") ? viewId : (pathname.startsWith("/admin/tournaments") ? viewId : null)) || searchParams.get("edit-tournament");
  const isAdding = searchParams.get("add-tournament") === "true";
  const isOpen = !!editId || isAdding;

  const [activeTab, setActiveTab] = useState<"details" | "battles" | "bracket">("details");
  const [initialData, setInitialData] = useState<any>(null);
  const [isTournamentLoading, setIsTournamentLoading] = useState(!!editId);
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");

  // Pagination for battles
  const [battlePage, setBattlePage] = useState(1);
  const [battlePageSize, setBattlePageSize] = useState(50);

  // Battle search state
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 250);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);

  // Generate bracket state
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);
  const [showReorderDialog, setShowReorderDialog] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [generateResult, setGenerateResult] = useState<{ assigned: number; skipped: number } | null>(null);

  const [bracketViewMode, setBracketViewMode] = useState<"standard" | "split">("standard");

  const { isLoading: isLoadingOrgs } = useLeagueOptions();
  const { isLoading: isLoadingSeries } = useTournamentSeriesOptions();
  const { isLoading: isLoadingEvents } = useEventOptions();

  const isLoading = isTournamentLoading || isLoadingOrgs || isLoadingSeries || isLoadingEvents;

  const closeSheet = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    const currentView = params.get("view");
    if (currentView?.startsWith("trn-") || currentView?.startsWith("tourn-") || currentView?.startsWith("tns-") || pathname === "/admin/tournaments") {
      params.delete("view");
    }
    params.delete("edit-tournament");
    params.delete("add-tournament");
    params.delete("name");
    const query = params.toString();
    router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!isOpen) {
      setActiveTab("details");
      setInitialData(null);
      setEditName("");
      setEditSlug("");
      setEditLogoPreview(null);
      setBattlePage(1);
    }
  }, [isOpen]);

  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    if (editId) {
      const fetchTournament = async () => {
        setIsTournamentLoading(true);
        const supabase = createClient();
        const { data, error } = await supabase
          .from("tournaments")
          .select(tournamentSelectQuery)
          .eq("id", editId)
          .single();

        if (data && !error) {
          const mapped = mapTournamentRow(data);
          setInitialData(mapped);
          setEditName(mapped.name || "");
          setEditSlug(mapped.slug || "");
          if (mapped.logo?.public_url) {
            setEditLogoPreview(mapped.logo.public_url);
          }
        }
        setIsTournamentLoading(false);
      };
      fetchTournament();
    }
  }, [editId, refreshTrigger]);

  const { data: tournamentBattles, isLoading: loadingBattles } = useSWR(
    editId && (activeTab === "battles" || activeTab === "bracket")
      ? ["tournament_battles", editId]
      : null,
    async ([, id]) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("tournament_battles")
        .select(`
          id,
          stage,
          match_number,
          next_match_id,
          battle:battle_id(
            id,
            slug,
            status,
            match_format,
            winner,
            battle_participants(
              billed_as,
              team_side,
              emcee:emcees(stage_name, real_name)
            ),
            battle_tags(
              tag:tags(name)
            ),
            battle_youtube_parts(
              part_index,
              youtube_video:youtube_videos(youtube_id)
            ),
            battle_judgments(
              voted_for_team
            )
          )
        `)
        .eq("tournament_id", id)
        .order("stage", { ascending: true })
        .order("match_number", { ascending: true });

      if (error) throw error;

      return (data || []).map((tb: any) => {
        const battle = tb.battle;
        if (!battle) {
          return {
            tb_id: tb.id,
            stage: tb.stage,
            match_number: tb.match_number,
            participants: [],
            isEmpty: true,
          };
        }

        const videoParts = Array.isArray(battle.battle_youtube_parts)
          ? [...battle.battle_youtube_parts].sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0))
          : [];
        const primaryPart = videoParts[0] || null;
        const primaryVideo = primaryPart?.youtube_video
          ? (Array.isArray(primaryPart.youtube_video) ? primaryPart.youtube_video[0] : primaryPart.youtube_video)
          : null;

        return {
          tb_id: tb.id,
          stage: tb.stage,
          match_number: tb.match_number,
          next_match_id: tb.next_match_id,
          id: battle.id,
          title: battle.slug
            ? battle.slug.split("-").map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
            : "Untitled Battle",
          status: battle.status,
          youtube_id: primaryVideo?.youtube_id || null,
          match_format: battle.match_format,
          battle_tags: (battle.battle_tags || []).map((t: any) => (Array.isArray(t.tag) ? t.tag[0]?.name : t.tag?.name)).filter(Boolean),
          participants: (battle.battle_participants || []).map((p: any) => {
            const judgeVotes = (battle.battle_judgments || []).filter(
              (j: any) => j.voted_for_team?.toLowerCase() === p.team_side?.toLowerCase()
            ).length;

            return {
              billedAs: p.billed_as,
              teamSide: p.team_side,
              isWinner: Array.isArray(battle.winner) ? battle.winner.includes(p.team_side) : false,
              emceeName: p.emcee?.stage_name || p.emcee?.real_name,
              judgeVotes
            };
          }),
          isEmpty: false,
        };
      });
    },
  );

  // Battle search SWR
  const { data: searchResults = [], isLoading: loadingSearch } = useSWR(
    debouncedSearch ? ["battle-search-tournament", debouncedSearch] : null,
    async ([, q]) => {
      const supabase = createClient();

      const [slugsRes, partsRes] = await Promise.all([
        supabase
          .from("battles")
          .select(`
            id,
            slug,
            tournament_battles (tournament_id),
            battle_participants (
              billed_as,
              emcee:emcees (stage_name)
            )
          `)
          .ilike("slug", `%${q}%`)
          .limit(15),
        supabase
          .from("battle_participants")
          .select(`
            battle:battle_id (
              id,
              slug,
              tournament_battles (tournament_id),
              battle_participants (
                billed_as,
                emcee:emcees (stage_name)
              )
            )
          `)
          .ilike("billed_as", `%${q}%`)
          .limit(15)
      ]);

      const merged = new Map<string, any>();
      (slugsRes.data || []).forEach((b: any) => {
        merged.set(b.id, b);
      });
      (partsRes.data || []).forEach((p: any) => {
        const b = p.battle;
        if (b && !Array.isArray(b)) {
          merged.set(b.id, b);
        } else if (Array.isArray(b)) {
          b.forEach((item: any) => {
            if (item) merged.set(item.id, item);
          });
        }
      });

      return Array.from(merged.values()).map((battle: any) => {
        const participants = (battle.battle_participants || []).map((p: any) => ({
          billedAs: p.billed_as || p.emcee?.stage_name || "Unknown",
        }));
        let displayTitle = battle.slug || "Untitled Battle";
        if (participants.length > 0) {
          displayTitle = participants.map((p: any) => p.billedAs).join(" vs ");
        }
        const tbRow = Array.isArray(battle.tournament_battles) ? battle.tournament_battles[0] : battle.tournament_battles;
        return {
          id: battle.id,
          title: displayTitle,
          slug: battle.slug,
          tournament_id: tbRow?.tournament_id || null,
        };
      });
    }
  );

  const handleAddBattle = async (battleId: string) => {
    if (!editId) return;
    const supabase = createClient();

    const { data: existing } = await supabase.from("tournament_battles").select("id").eq("battle_id", battleId).single();

    if (existing) {
      await supabase.from("tournament_battles").update({ tournament_id: editId }).eq("battle_id", battleId);
    } else {
      await supabase.from("tournament_battles").insert({ tournament_id: editId, battle_id: battleId });
    }

    mutate(["tournament_battles", editId]);
    mutate("admin-tournaments");
  };

  const handleRemoveBattle = async (tbId: string) => {
    if (!editId) return;
    const supabase = createClient();

    await supabase.from("tournament_battles").delete().eq("id", tbId);

    mutate(["tournament_battles", editId]);
    mutate("admin-tournaments");
  };

  const handleCreateEmptySlot = async () => {
    if (!editId) return;
    const supabase = createClient();
    await supabase.from("tournament_battles").insert({ tournament_id: editId, stage: "Group Stage" });
    mutate(["tournament_battles", editId]);
  };

  const handleEditSlot = async (tbId: string, stage: string, matchNumber: number | null) => {
    if (!editId) return;
    const supabase = createClient();
    await supabase
      .from("tournament_battles")
      .update({ stage, match_number: matchNumber })
      .eq("id", tbId);
    mutate(["tournament_battles", editId]);
  };

  // Count eligible vs skipped battles for the generate dialog
  const eligibleBattleCount = useMemo(() => {
    if (!tournamentBattles) return 0;
    return tournamentBattles.filter((b: any) => {
      if (b.isEmpty) return false;
      // Check if the battle has participants with winner info
      const hasWinners = b.participants?.some((p: any) => p.isWinner);
      return hasWinners;
    }).length;
  }, [tournamentBattles]);

  const skippedBattleCount = useMemo(() => {
    if (!tournamentBattles) return 0;
    return tournamentBattles.length - eligibleBattleCount;
  }, [tournamentBattles, eligibleBattleCount]);

  const handleGenerateBracket = async () => {
    if (!editId) return;
    setIsGenerating(true);
    setGenerateError(null);
    setGenerateResult(null);

    try {
      const result = await generateBracketAction(editId);
      if (result.ok) {
        setGenerateResult({ assigned: result.assigned, skipped: result.skipped });
        mutate(["tournament_battles", editId]);
        setRefreshTrigger((prev) => prev + 1);
        // Auto-close dialog after a short delay on success
        setTimeout(() => {
          setShowGenerateDialog(false);
          setGenerateResult(null);
        }, 2000);
      } else {
        setGenerateError(result.error);
      }
    } catch (err: any) {
      setGenerateError(err?.message || "An unexpected error occurred.");
    } finally {
      setIsGenerating(false);
    }
  };

  const paginatedBattles = useMemo(() => {
    if (!tournamentBattles) return [];
    const battlesOnly = tournamentBattles.filter((b: any) => !b.isEmpty);
    const start = (battlePage - 1) * battlePageSize;
    return battlesOnly.slice(start, start + battlePageSize);
  }, [tournamentBattles, battlePage, battlePageSize]);

  const totalBattlePages = tournamentBattles ? Math.ceil(tournamentBattles.filter((b: any) => !b.isEmpty).length / battlePageSize) : 1;

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeSheet()}>
      <SheetContent
        side="right"
        className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-neutral-800 bg-black p-0 text-neutral-100 gap-0 flex flex-col"
      >
        <div className="flex flex-col border-b border-neutral-800 shrink-0">
          <SheetHeader
            className="px-6 py-4 border-none items-center"
            right={
              !isAdding && initialData?.slug && (
                <Link
                  href={`/tournaments/${initialData.slug}`}
                  target="_blank"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-white"
                    title="View public profile"
                >
                  <ExternalLink size={18} />
                </Link>
              )
            }
          >
            <div className="flex flex-row items-center gap-4">
              <div className="relative w-12 h-12 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0">
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
                ) : editLogoPreview ? (
                  <Image src={editLogoPreview} alt={editName || "Tournament"} fill className="object-cover" />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center text-lg font-bold uppercase text-white"
                    style={{
                      backgroundColor: editName
                        ? `hsl(${Math.abs(editName.split("").reduce((a: number, b: string) => a + b.charCodeAt(0), 0)) % 360}, 65%, 45%)`
                        : "#27272a",
                    }}
                  >
                    {(editName || "T").charAt(0)}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-neutral-100 mt-0 truncate text-xl font-bold tracking-tight">
                  {isAdding ? "New Tournament" : (editName || "Edit Tournament")}
                </SheetTitle>
                <div className="flex items-center gap-2 mt-0.5 min-w-0">
                  <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-widest">
                    {isAdding ? "Create a new tournament record." : (
                      <span className="flex items-center gap-2">
                        <span>{editSlug || initialData?.slug || "NO SLUG"}</span>
                        <span className="text-neutral-700 font-bold">•</span>
                        <span>{editId}</span>
                      </span>
                    )}
                  </SheetDescription>
                </div>
              </div>
            </div>
          </SheetHeader>

          {!isAdding && editId && (
            <div className="flex border-t border-neutral-800 bg-black overflow-hidden relative">
              <button
                type="button"
                onClick={() => setActiveTab("details")}
                onMouseDown={(e) => e.preventDefault()}
                style={{ outline: 'none', boxShadow: 'none' }}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "details" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <FileText size={14} className={activeTab === "details" ? "text-neutral-300" : "text-neutral-600"} />
                Details
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("battles")}
                onMouseDown={(e) => e.preventDefault()}
                style={{ outline: 'none', boxShadow: 'none' }}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 border-l border-neutral-800 transition-all ${activeTab === "battles" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <Swords size={14} className={activeTab === "battles" ? "text-neutral-300" : "text-neutral-600"} />
                Battles
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("bracket")}
                onMouseDown={(e) => e.preventDefault()}
                style={{ outline: 'none', boxShadow: 'none' }}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 border-l border-neutral-800 transition-all ${activeTab === "bracket" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <Layout size={14} className={activeTab === "bracket" ? "text-neutral-300" : "text-neutral-600"} />
                Visual Bracket
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-hidden">
          {activeTab === "details" && (
            <div className="h-full overflow-y-auto">
              {isLoading ? (
                <div className="p-8 flex items-center justify-center h-full">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 text-neutral-300 animate-spin" />
                    <p className="text-sm text-neutral-500">Loading tournament...</p>
                  </div>
                </div>
              ) : (
                <TournamentForm
                  key={initialData?.id || editId || "add"}
                  action={async (formData) => {
                    const res = isAdding ? await createTournamentAction(formData) : await updateTournamentAction(formData);
                    if (res.ok) {
                      mutate("admin-tournaments");
                      if (isAdding) closeSheet();
                    }
                    return res;
                  }}
                  mode={isAdding ? "add" : "edit"}
                  onClose={closeSheet}
                  initialValues={initialData || {}}
                  onNameChange={setEditName}
                  onSlugChange={setEditSlug}
                  onLogoChange={setEditLogoPreview}
                />
              )}
            </div>
          )}

          {activeTab === "battles" && !isAdding && (
            <div className="flex flex-col h-full overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-neutral-950 shrink-0">
                  <h3 className="text-xs font-black uppercase tracking-widest text-neutral-400">
                    Battles in this Tournament ({tournamentBattles ? tournamentBattles.filter((b: any) => !b.isEmpty).length : 0})
                  </h3>

                  <div className="flex items-center gap-2">
                    {tournamentBattles?.some((b: any) => b.isEmpty) && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (confirm("Are you sure you want to delete all empty placeholder slots?")) {
                            const emptyTbIds = tournamentBattles.filter((b: any) => b.isEmpty).map((b: any) => b.tb_id);
                            const supabase = createClient();
                            await supabase.from("tournament_battles").delete().in("id", emptyTbIds);
                            mutate(["tournament_battles", editId]);
                          }
                        }}
                        className="rounded-none bg-red-500/10 text-red-400 hover:bg-red-500/20 px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Clean Empty Slots
                      </button>
                    )}
                    <Popover open={isSearchOpen} onOpenChange={setIsSearchOpen}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="rounded-none bg-white text-black hover:bg-neutral-200 px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all -purple-950/20"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Link Battle
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-[380px] p-0 z-[140]">
                      <Command shouldFilter={false}>
                        <CommandInput
                          placeholder="Search battles by emcee or slug..."
                          value={search}
                          onValueChange={setSearch}
                          className="h-10 border-0 ring-0 focus:outline-none focus-visible:outline-none"
                        />
                        <CommandList>
                          {debouncedSearch && searchResults.length === 0 && !loadingSearch && (
                            <CommandEmpty>No battles found.</CommandEmpty>
                          )}
                          {!debouncedSearch && (
                            <div className="p-4 text-center text-xs text-neutral-500 font-mono">
                              Type to search battles to link...
                            </div>
                          )}
                          {loadingSearch && (
                            <div className="p-4 text-center text-xs text-neutral-500 flex items-center justify-center gap-2 font-mono">
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-neutral-300" />
                              Searching database...
                            </div>
                          )}
                          {searchResults.length > 0 && (
                            <CommandGroup heading="Unlinked/Other Battles">
                              {searchResults.map((battle: any) => {
                                const isAlreadyLinked = battle.tournament_id === editId;
                                return (
                                  <CommandItem
                                    key={battle.id}
                                    value={battle.id}
                                    disabled={isAlreadyLinked}
                                    onSelect={() => {
                                      handleAddBattle(battle.id);
                                      setIsSearchOpen(false);
                                      setSearch("");
                                    }}
                                    className={cn(
                                      "flex items-center justify-between cursor-pointer py-2 px-3 text-xs text-neutral-200 hover:bg-neutral-800 hover:text-white rounded-none",
                                      isAlreadyLinked && "opacity-50 cursor-default hover:bg-transparent hover:text-neutral-200"
                                    )}
                                  >
                                    <div className="min-w-0 flex-1">
                                      <p className="font-semibold truncate">{battle.title}</p>
                                      <p className="text-[9px] font-mono text-neutral-500 truncate mt-0.5">{battle.slug || battle.id}</p>
                                    </div>
                                    {isAlreadyLinked ? (
                                      <span className="text-[9px] uppercase tracking-wider text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded-none shrink-0 leading-none">Linked</span>
                                    ) : battle.tournament_id ? (
                                      <span className="text-[9px] uppercase tracking-wider text-neutral-400 bg-neutral-800 px-1.5 py-0.5 rounded-none shrink-0 leading-none">Other Tournament</span>
                                    ) : (
                                      <Plus className="w-4 h-4 text-neutral-500 shrink-0" />
                                    )}
                                  </CommandItem>
                                );
                              })}
                            </CommandGroup>
                          )}
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

                {loadingBattles ? (
                  <div className="space-y-3">
                    <LoadingState message="Loading Data..." />
                  </div>
                ) : tournamentBattles && tournamentBattles.length > 0 ? (
                  paginatedBattles.map((battle: any) => 
                    battle.isEmpty ? (
                      <div key={battle.tb_id} className="flex items-center justify-between p-2.5 rounded-none border border-dashed border-neutral-800 bg-neutral-900/20">
                        <div className="flex items-center gap-3">
                          <div className="w-24 h-16 shrink-0 bg-neutral-900/50 flex items-center justify-center border border-dashed border-neutral-800">
                            <span className="text-[10px] font-black uppercase tracking-widest text-neutral-600">Empty Slot</span>
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-neutral-500">Unlinked Bracket Slot</div>
                            <div className="flex gap-2 mt-1">
                              {battle.stage && (
                                <span className="inline-flex items-center rounded-none border border-neutral-800 bg-neutral-900 px-1.5 py-0.5 text-[9px] font-semibold text-neutral-400">
                                  {battle.stage}
                                </span>
                              )}
                              {battle.match_number && (
                                <span className="inline-flex items-center rounded-none border border-neutral-800 bg-neutral-900 px-1.5 py-0.5 text-[9px] font-semibold text-neutral-400">
                                  Match {battle.match_number}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveBattle(battle.tb_id)}
                          className="p-2 text-neutral-600 hover:text-red-400 hover:bg-red-500/10 rounded-none transition-all mr-2"
                          title="Delete empty slot"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ) : (
                      <BattleListCard
                        key={battle.tb_id || battle.id}
                        battle={battle}
                        onUnlink={() => handleRemoveBattle(battle.tb_id)}
                        viewHref={`?${new URLSearchParams({ ...Object.fromEntries(searchParams.entries()), "edit-battle": battle.id }).toString()}`}
                      />
                    )
                  )
                ) : (
                  <div className="py-12 text-center text-neutral-500">No battles in this tournament yet.</div>
                )}
              </div>
              {tournamentBattles && tournamentBattles.length > 0 && (
                <div className="shrink-0 border-t border-neutral-800 bg-black/50">
                  <AdminTableFooter
                    page={battlePage}
                    totalPages={totalBattlePages}
                    pageSize={battlePageSize}
                    pageSizeOptions={[50, 100, 200]}
                    totalItems={tournamentBattles.length}
                    onPageChange={setBattlePage}
                    onPageSizeChange={(nextSize) => {
                      setBattlePageSize(nextSize);
                      setBattlePage(1);
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {activeTab === "bracket" && !isAdding && (
            <div className="flex flex-col h-full overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-neutral-950 shrink-0">
                <h3 className="text-xs font-black uppercase tracking-widest text-neutral-400">Visual Tournament Bracket</h3>
                <div className="flex items-center gap-2">
                  <div className="bg-neutral-900 border border-neutral-800 flex mr-2">
                    <button
                      onClick={() => setBracketViewMode("standard")}
                      className={`px-3 py-1.5 text-xs font-semibold transition-colors ${bracketViewMode === "standard" ? "bg-white text-black" : "text-neutral-400 hover:text-white"}`}
                    >
                      Standard View
                    </button>
                    <button
                      onClick={() => setBracketViewMode("split")}
                      className={`px-3 py-1.5 text-xs font-semibold transition-colors border-l border-neutral-800 ${bracketViewMode === "split" ? "bg-white text-black" : "text-neutral-400 hover:text-white"}`}
                    >
                      Split View
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowReorderDialog(true)}
                    disabled={!tournamentBattles || tournamentBattles.length === 0}
                    className="rounded-none bg-neutral-900 border border-neutral-700 text-neutral-200 hover:bg-neutral-800 hover:border-neutral-600 px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ListOrdered className="w-3.5 h-3.5" />
                    Reorder Layout
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGenerateError(null);
                      setGenerateResult(null);
                      setShowGenerateDialog(true);
                    }}
                    disabled={!tournamentBattles || tournamentBattles.length === 0}
                    className="rounded-none bg-neutral-900 border border-neutral-700 text-neutral-200 hover:bg-neutral-800 hover:border-neutral-600 px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate Bracket
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-hidden flex">
                <TournamentBracket
                  tournamentBattles={tournamentBattles || []}
                  onRemoveBattle={handleRemoveBattle}
                  onEditSlot={handleEditSlot}
                  viewMode={bracketViewMode}
                />
              </div>

              {/* Reorder Layout Dialog */}
              <BracketReorderDialog 
                open={showReorderDialog}
                onOpenChange={setShowReorderDialog}
                tournamentBattles={tournamentBattles || []}
                tournamentId={editId as string}
              />

              {/* Generate Bracket Confirmation Dialog */}
              <Dialog open={showGenerateDialog} onOpenChange={(open) => !isGenerating && setShowGenerateDialog(open)}>
                <DialogContent className="sm:max-w-[460px] bg-black border-neutral-800 z-[200]">
                  <DialogHeader>
                    <DialogTitle className="text-neutral-100 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-neutral-400" />
                      Generate Bracket
                    </DialogTitle>
                  </DialogHeader>

                  {generateResult ? (
                    <div className="pt-2 space-y-3">
                      <div className="flex items-center gap-3 p-4 bg-emerald-950/30 border border-emerald-900/50 rounded-none">
                        <div className="w-8 h-8 rounded-none bg-emerald-500/20 flex items-center justify-center shrink-0">
                          <span className="text-emerald-400 text-lg">✓</span>
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-emerald-300">Bracket Generated</p>
                          <p className="text-xs text-emerald-400/80 mt-0.5">
                            {generateResult.assigned} battle{generateResult.assigned !== 1 ? "s" : ""} assigned to bracket positions.
                            {generateResult.skipped > 0 && (
                              <span> {generateResult.skipped} skipped (no winner data).</span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 space-y-4">
                      <p className="text-sm text-neutral-400">
                        Auto-assign stage names and match numbers to the battles in this tournament bracket using winner-based progression chaining.
                      </p>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between px-3 py-2 bg-neutral-900/50 border border-neutral-800 rounded-none">
                          <span className="text-xs text-neutral-400">Battles with winners (will be assigned)</span>
                          <span className="text-xs font-bold text-neutral-200">{eligibleBattleCount}</span>
                        </div>
                        {skippedBattleCount > 0 && (
                          <div className="flex items-center justify-between px-3 py-2 bg-neutral-900/50 border border-neutral-800 rounded-none">
                            <span className="text-xs text-neutral-400">Battles without winners (skipped)</span>
                            <span className="text-xs font-bold text-amber-400">{skippedBattleCount}</span>
                          </div>
                        )}
                      </div>

                      {eligibleBattleCount === 0 && (
                        <div className="flex items-center gap-2 p-3 bg-red-950/30 border border-red-900/50 rounded-none">
                          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                          <p className="text-xs text-red-300">
                            No battles with winner data found. Add winner data to battles before generating.
                          </p>
                        </div>
                      )}

                      {eligibleBattleCount > 0 && (
                        <div className="flex items-start gap-2 p-3 bg-amber-950/20 border border-amber-900/40 rounded-none">
                          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <p className="text-xs text-amber-300/90">
                            This will overwrite existing stage and match number assignments on all eligible battles.
                          </p>
                        </div>
                      )}

                      {generateError && (
                        <div className="flex items-start gap-2 p-3 bg-red-950/30 border border-red-900/50 rounded-none">
                          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                          <p className="text-xs text-red-300">{generateError}</p>
                        </div>
                      )}

                      <div className="flex gap-2 pt-2 border-t border-neutral-950">
                        <button
                          onClick={handleGenerateBracket}
                          disabled={isGenerating || eligibleBattleCount === 0}
                          className="flex-1 bg-white text-black hover:bg-neutral-200 disabled:bg-neutral-800 disabled:text-neutral-500 disabled:cursor-not-allowed rounded-none py-2 text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                        >
                          {isGenerating ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Generating...
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-4 h-4" />
                              Generate Bracket
                            </>
                          )}
                        </button>
                        <button
                          onClick={() => setShowGenerateDialog(false)}
                          disabled={isGenerating}
                          className="px-4 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 disabled:opacity-50 rounded-none py-2 text-sm font-semibold transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </DialogContent>
              </Dialog>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
