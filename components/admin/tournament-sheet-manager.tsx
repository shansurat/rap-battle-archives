"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback, useMemo } from "react";
import { useSWRConfig } from "swr";
import useSWR from "swr";
import { useDebounce } from "use-debounce";
import { createClient } from "@/lib/supabase/client";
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
import { TournamentBracket } from "@/components/admin/tournament-bracket";
import TournamentForm from "@/components/admin/forms/tournament-form";
import { createTournamentAction, updateTournamentAction } from "@/app/admin/tournaments/actions";
import { Loader2, FileText, Swords, ExternalLink, Plus, Layout } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { Skeleton } from "@/components/ui/skeleton";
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
    champion: (() => {
      const championRow = Array.isArray(row.champion) ? row.champion[0] : row.champion;
      if (!championRow) return null;
      return {
        id: championRow.id,
        stage_name: championRow.stage_name,
        real_name: championRow.real_name,
        avatar: championRow.avatar ? { public_url: championRow.avatar.public_url, alt_text: championRow.avatar.alt_text || undefined } : null,
      };
    })(),
    runner_up: (() => {
      const runnerUpRow = Array.isArray(row.runner_up) ? row.runner_up[0] : row.runner_up;
      if (!runnerUpRow) return null;
      return {
        id: runnerUpRow.id,
        stage_name: runnerUpRow.stage_name,
        real_name: runnerUpRow.real_name,
        avatar: runnerUpRow.avatar ? { public_url: runnerUpRow.avatar.public_url, alt_text: runnerUpRow.avatar.alt_text || undefined } : null,
      };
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
  const editId = (viewId?.startsWith("trn-") ? viewId : null) || searchParams.get("edit-tournament");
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

  const { isLoading: isLoadingOrgs } = useLeagueOptions();
  const { isLoading: isLoadingSeries } = useTournamentSeriesOptions();
  const { isLoading: isLoadingEvents } = useEventOptions();

  const isLoading = isTournamentLoading || isLoadingOrgs || isLoadingSeries || isLoadingEvents;

  const closeSheet = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("view");
    params.delete("edit-tournament");
    params.delete("add-tournament");
    params.delete("name");
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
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
  }, [editId]);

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
          battle:battle_id(
            id,
            slug,
            status,
            match_format,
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
          id: battle.id,
          title: battle.slug
            ? battle.slug.split("-").map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
            : "Untitled Battle",
          status: battle.status,
          youtube_id: primaryVideo?.youtube_id || null,
          match_format: battle.match_format,
          battle_tags: (battle.battle_tags || []).map((t: any) => (Array.isArray(t.tag) ? t.tag[0]?.name : t.tag?.name)).filter(Boolean),
          participants: (battle.battle_participants || []).map((p: any) => ({
            billedAs: p.billed_as,
            teamSide: p.team_side,
            isWinner: p.is_winner,
            emceeName: p.emcee?.stage_name || p.emcee?.real_name
          })),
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
        className="h-dvh !w-[min(96vw,960px)] !max-w-none sm:!max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 gap-0 flex flex-col"
      >
        <div className="flex flex-col border-b border-zinc-800 shrink-0">
          <SheetHeader
            className="px-6 py-4 border-none items-center"
            right={
              !isAdding && initialData?.slug && (
                <Link
                  href={`/tournaments/${initialData.slug}`}
                  target="_blank"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full opacity-40 transition-all hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-red-400"
                  title="View public profile"
                >
                  <ExternalLink size={18} />
                </Link>
              )
            }
          >
            <div className="flex flex-row items-center gap-4">
              <div className="relative w-12 h-12 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0 shadow-inner">
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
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
                <SheetTitle className="text-zinc-100 mt-0 truncate text-xl font-bold tracking-tight">
                  {isAdding ? "New Tournament" : (editName || "Edit Tournament")}
                </SheetTitle>
                <div className="flex items-center gap-2 mt-0.5 min-w-0">
                  <SheetDescription className="text-zinc-400 truncate text-[10px] font-mono tracking-widest">
                    {isAdding ? "Create a new tournament record." : (
                      <div className="flex items-center gap-2">
                        <span>{editSlug || initialData?.slug || "NO SLUG"}</span>
                        <span className="text-zinc-700 font-bold">•</span>
                        <span>{editId}</span>
                      </div>
                    )}
                  </SheetDescription>
                </div>
              </div>
            </div>
          </SheetHeader>

          {!isAdding && editId && (
            <div className="flex border-t border-zinc-800 bg-zinc-950 overflow-hidden relative">
              <button
                type="button"
                onClick={() => setActiveTab("details")}
                onMouseDown={(e) => e.preventDefault()}
                style={{ outline: 'none', boxShadow: 'none' }}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 active:outline-none active:ring-0 transition-all ${activeTab === "details" ? "bg-zinc-900/50 text-red-500 border-b-2 border-b-red-500" : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900"}`}
              >
                <FileText size={14} className={activeTab === "details" ? "text-red-500" : "text-zinc-600"} />
                Details
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("battles")}
                onMouseDown={(e) => e.preventDefault()}
                style={{ outline: 'none', boxShadow: 'none' }}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 active:outline-none active:ring-0 border-l border-zinc-800 transition-all ${activeTab === "battles" ? "bg-zinc-900/50 text-red-500 border-b-2 border-b-red-500" : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900"}`}
              >
                <Swords size={14} className={activeTab === "battles" ? "text-red-500" : "text-zinc-600"} />
                Battles
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("bracket")}
                onMouseDown={(e) => e.preventDefault()}
                style={{ outline: 'none', boxShadow: 'none' }}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 active:outline-none active:ring-0 border-l border-zinc-800 transition-all ${activeTab === "bracket" ? "bg-zinc-900/50 text-red-500 border-b-2 border-b-red-500" : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900"}`}
              >
                <Layout size={14} className={activeTab === "bracket" ? "text-red-500" : "text-zinc-600"} />
                Visual Bracket
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-hidden">
          {activeTab === "details" && (
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {isLoading ? (
                <div className="p-8 flex items-center justify-center h-full">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
                    <p className="text-sm text-zinc-500">Loading tournament...</p>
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
                <div className="flex items-center justify-between pb-2 border-b border-zinc-900 shrink-0">
                  <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">
                    Battles in this Tournament
                  </h3>

                  <Popover open={isSearchOpen} onOpenChange={setIsSearchOpen}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="rounded bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 shadow-md shadow-red-950/20"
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
                          className="h-10 border-0 shadow-none ring-0 focus:outline-none focus-visible:outline-none focus-visible:ring-0"
                        />
                        <CommandList>
                          {debouncedSearch && searchResults.length === 0 && !loadingSearch && (
                            <CommandEmpty>No battles found.</CommandEmpty>
                          )}
                          {!debouncedSearch && (
                            <div className="p-4 text-center text-xs text-zinc-500 font-mono">
                              Type to search battles to link...
                            </div>
                          )}
                          {loadingSearch && (
                            <div className="p-4 text-center text-xs text-zinc-500 flex items-center justify-center gap-2 font-mono">
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-red-500" />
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
                                      "flex items-center justify-between cursor-pointer py-2 px-3 text-xs text-zinc-200 hover:bg-zinc-800 hover:text-white rounded-md",
                                      isAlreadyLinked && "opacity-50 cursor-default hover:bg-transparent hover:text-zinc-200"
                                    )}
                                  >
                                    <div className="min-w-0 flex-1">
                                      <p className="font-semibold truncate">{battle.title}</p>
                                      <p className="text-[9px] font-mono text-zinc-500 truncate mt-0.5">{battle.slug || battle.id}</p>
                                    </div>
                                    {isAlreadyLinked ? (
                                      <span className="text-[9px] uppercase tracking-wider text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded shrink-0 leading-none">Linked</span>
                                    ) : battle.tournament_id ? (
                                      <span className="text-[9px] uppercase tracking-wider text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded shrink-0 leading-none">Other Tournament</span>
                                    ) : (
                                      <Plus className="w-4 h-4 text-zinc-500 shrink-0" />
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

                {loadingBattles ? (
                  <div className="space-y-3">
                    <Skeleton className="h-16 w-full bg-zinc-900" />
                    <Skeleton className="h-16 w-full bg-zinc-900" />
                    <Skeleton className="h-16 w-full bg-zinc-900" />
                  </div>
                ) : tournamentBattles && tournamentBattles.filter((b: any) => !b.isEmpty).length > 0 ? (
                  paginatedBattles.filter((b: any) => !b.isEmpty).map((battle: any) => (
                    <BattleListCard
                      key={battle.tb_id || battle.id}
                      battle={battle}
                      onUnlink={() => handleRemoveBattle(battle.tb_id)}
                      viewHref={`/admin/battles?view=${battle.id}`}
                    />
                  ))
                ) : (
                  <div className="py-12 text-center text-zinc-500">No battles in this tournament yet.</div>
                )}
              </div>
              {tournamentBattles && tournamentBattles.length > 0 && (
                <div className="shrink-0 border-t border-zinc-800 bg-zinc-950/50">
                  <AdminTableFooter
                    page={battlePage}
                    totalPages={totalBattlePages}
                    pageSize={battlePageSize}
                    pageSizeOptions={[50, 100, 200]}
                    totalItems={tournamentBattles.filter((b: any) => !b.isEmpty).length}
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
              <div className="flex items-center justify-between p-6 pb-4 border-b border-zinc-900 shrink-0">
                 <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">Visual Tournament Bracket</h3>
                 <button type="button" onClick={handleCreateEmptySlot} className="rounded bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-red-950/20">
                   <Plus className="w-3.5 h-3.5" />
                   Add Slot
                 </button>
              </div>
              <div className="flex-1 overflow-hidden flex">
                <TournamentBracket
                  tournamentBattles={tournamentBattles || []}
                  onRemoveBattle={handleRemoveBattle}
                  onAddSlot={handleCreateEmptySlot}
                  onEditSlot={handleEditSlot}
                />
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
