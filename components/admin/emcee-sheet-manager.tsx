"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback, useMemo } from "react";
import { useSWRConfig } from "swr";
import useSWR from "swr";
import { createClient } from "@/lib/supabase/client";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import EmceeForm from "@/components/admin/forms/emcee-form";
import { createEmceeAction, updateEmceeAction, updateEmceeCrewsAction, deleteEmceeAction } from "@/app/admin/emcees/actions";
import { invalidateEmceeOptionsCache } from "@/lib/utils/emcee-search";
import { SquareUser, Loader2, FileText, Users, Swords, ExternalLink, Trash2 } from "@/components/ui/icons";
import Link from "next/link";
import Image from "next/image";
import { format } from "date-fns";
import CrewDropdown, { useCrewOptions } from "@/components/admin/fields/crew-dropdown";
import { LoadingState } from "@/components/ui/loading-state";
import { BattleListCard } from "@/components/admin/battle-list-card";
import AdminTableFooter from "@/components/admin/admin-table-footer";

const emceeSelectQuery = `
      id, slug, avatar_id, stage_name, real_name, aliases, gender_identity, birthdate, death_date, bio_markdown, hometown, status, created_at, updated_at,
      avatar_image:avatar_id (id, public_url, alt_text, caption, credit, source_url),
      emcee_leagues (
        organization_id,
        division_id,
        debut_year,
        is_active,
        organization:organization_id (id, name, slug),
        division:division_id (id, name, slug)
      ),
      emcee_crews (
        crew_id,
        is_active_member,
        crew:crew_id (
          id,
          name,
          slug,
          logo_image:logo_id (public_url)
        )
      ),
      socials
    `;

function mapEmceeRow(row: any) {
  return {
    ...row,
    avatar: row.avatar_image
      ? {
        id: row.avatar_image.id,
        public_url: `${row.avatar_image.public_url}?t=${new Date(row.updated_at || Date.now()).getTime()}`,
        alt_text: row.avatar_image.alt_text || undefined,
        caption: row.avatar_image.caption || undefined,
        credit: row.avatar_image.credit || undefined,
        source_url: row.avatar_image.source_url || undefined,
      }
      : null,
    aliases: Array.isArray(row.aliases)
      ? row.aliases.join(", ")
      : row.aliases || "",
    has_avatar: Boolean(row.avatar_image?.public_url),
    crews: (row.emcee_crews || []).map((crewLink: any) => ({
      crew_id: crewLink.crew_id,
      is_active_member: !!crewLink.is_active_member,
      crew_name: crewLink.crew?.name || null,
      crew_slug: crewLink.crew?.slug || null,
      crew_logo_url: crewLink.crew?.logo_image?.public_url || null,
    })),
    leagues: (row.emcee_leagues || []).map((leagueLink: any) => ({
      organization_id: leagueLink.organization_id,
      division_id: leagueLink.division_id || null,
      debut_year: leagueLink.debut_year ?? null,
      is_active: leagueLink.is_active ?? null,
      organization: leagueLink.organization || null,
      division: leagueLink.division || null,
    })),
    socials: Object.entries(row.socials || {}).map(([platform_name, url]) => ({
      platform_name,
      url,
    })),
  };
}

export function EmceeSheetManager() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { mutate } = useSWRConfig();

  const viewId = searchParams.get("view");
  const editId = (viewId?.startsWith("emc-") ? viewId : (pathname.startsWith("/admin/emcees") ? viewId : null)) || searchParams.get("edit-emcee");
  const isAdding = searchParams.get("add-emcee") === "true";
  const isOpen = !!editId || isAdding;

  // Optimistic open state for instant closing response
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    setSheetOpen(isOpen);
  }, [isOpen]);

  const [activeTab, setActiveTab] = useState<"details" | "crews" | "battles">("details");
  const [initialData, setInitialData] = useState<any>(null);
  const [isEmceeLoading, setIsEmceeLoading] = useState(false);
  const { isLoading: loadingCrews } = useCrewOptions();
  const isLoading = isEmceeLoading || loadingCrews || (!!editId && !initialData);
  const [editAvatarPreview, setEditAvatarPreview] = useState<string | null>(null);
  const [editStageName, setEditStageName] = useState<string>("");
  const [editSlug, setEditSlug] = useState<string>("");
  const [editCrewLinks, setEditCrewLinks] = useState<any[]>([]);
  const [isSavingCrews, setIsSavingCrews] = useState(false);
  const [crewsError, setCrewsError] = useState<string | null>(null);
  const [battleCount, setBattleCount] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  // Pagination for battles
  const [battlePage, setBattlePage] = useState(1);
  const [battlePageSize, setBattlePageSize] = useState(50);

  useEffect(() => {
    setBattlePage(1);
  }, [editId]);

  const closeSheet = useCallback(() => {
    setSheetOpen(false);
    const params = new URLSearchParams(searchParams.toString());
    const currentView = params.get("view");
    if (currentView?.startsWith("emc-") || pathname === "/admin/emcees") {
      params.delete("view");
    }
    params.delete("edit-emcee");
    params.delete("add-emcee");
    const query = params.toString();
    router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }, [pathname, router, searchParams]);

  // Defer heavy state cleanup until after the 350ms slide-out animation finishes
  useEffect(() => {
    if (!sheetOpen && !isOpen) {
      const timer = setTimeout(() => {
        setActiveTab("details");
        setInitialData(null);
        setEditAvatarPreview(null);
        setEditStageName("");
        setEditSlug("");
        setEditCrewLinks([]);
        setCrewsError(null);
        setBattleCount(null);
        setIsDeleting(false);
        setDeleteConfirm(false);
        setBattlePage(1);
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [sheetOpen, isOpen]);

  useEffect(() => {
    if (editId) {
      const fetchEmcee = async () => {
        setIsEmceeLoading(true);
        const supabase = createClient();
        const { data, error } = await supabase
          .from("emcees")
          .select(emceeSelectQuery)
          .eq("id", editId)
          .single();

        if (data && !error) {
          const mapped = mapEmceeRow(data);
          setInitialData(mapped);
          setEditAvatarPreview(mapped.avatar?.public_url || null);
          setEditStageName(mapped.stage_name || "");
          setEditSlug(mapped.slug || "");
          setEditCrewLinks(mapped.crews || []);
        }

        // Fetch battle count for delete eligibility
        const { count } = await supabase
          .from("battle_participants")
          .select("id", { count: "exact", head: true })
          .eq("emcee_id", editId);
        setBattleCount(count ?? 0);

        setIsEmceeLoading(false);
      };
      fetchEmcee();
    }
  }, [editId]);

  const handleDeleteEmcee = async () => {
    if (!editId) return;
    if (!deleteConfirm) {
      setDeleteConfirm(true);
      return;
    }
    setIsDeleting(true);
    try {
      const result = await deleteEmceeAction(editId);
      if (result.ok) {
        mutate("admin-emcees");
        invalidateEmceeOptionsCache(mutate);
        closeSheet();
      } else {
        setCrewsError(result.error);
        setDeleteConfirm(false);
      }
    } catch (err) {
      setCrewsError(err instanceof Error ? err.message : "Unable to delete emcee.");
      setDeleteConfirm(false);
    } finally {
      setIsDeleting(false);
    }
  };

  const { data: emceeBattles, isLoading: loadingBattles } = useSWR(
    editId && activeTab === "battles"
      ? ["emcee_battles", editId]
      : null,
    async ([, id]) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("battle_participants")
        .select(`
          battle:battles(
            id,
            slug,
            status,
            match_format,
            winner,
              event:events(
                event_name, 
                date,
                organization:organizations!events_organization_id_fkey(id, name)
              ),
              tournament_battles(
                tournament:tournaments(
                  name,
                  organization:organizations(id, name)
                )
              ),
              battle_participants(
                billed_as,
                team_side,
                emcee_id,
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
        .eq("emcee_id", id);

      if (error) throw error;
      if (!data) return [];

      return data.map((participation: any) => {
        const battle = participation.battle;
        if (!battle) return null;

        const videoParts = Array.isArray(battle.battle_youtube_parts)
          ? [...battle.battle_youtube_parts].sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0))
          : [];
        const primaryPart = videoParts[0] || null;
        const primaryVideo = primaryPart?.youtube_video
          ? (Array.isArray(primaryPart.youtube_video) ? primaryPart.youtube_video[0] : primaryPart.youtube_video)
          : null;

        const tournamentBattlesRow = Array.isArray(battle.tournament_battles) ? battle.tournament_battles[0] : battle.tournament_battles;

        const subtitle = [
          battle.event?.organization?.name || tournamentBattlesRow?.tournament?.organization?.name,
          battle.event?.event_name || tournamentBattlesRow?.tournament?.name,
          battle.event?.date ? format(new Date(battle.event?.date), "MMM d, yyyy") : null,
        ].filter(Boolean).join(" • ");

        return {
          id: battle.id,
          title: battle.slug
            ? battle.slug
              .split("-")
              .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(" ")
            : "Untitled Battle",
          subtitle,
          status: battle.status,
          event_date: battle.event?.date || null,
          event_name: battle.event?.event_name || null,
          tournament_name: tournamentBattlesRow?.tournament?.name || null,
          league_name: battle.event?.organization?.name || tournamentBattlesRow?.tournament?.organization?.name || null,
          league_id: battle.event?.organization?.id || tournamentBattlesRow?.tournament?.organization?.id || null,
          youtube_id: primaryVideo?.youtube_id || null,
          match_format: battle.match_format,
          battle_tags: (battle.battle_tags || []).map((bt: any) => bt.tag?.name).filter(Boolean),
          is_winner: Array.isArray(battle.winner) && battle.battle_participants?.some((p: any) => p.emcee_id === id && battle.winner.includes(p.team_side)),
          participants: (battle.battle_participants || []).map((p: any) => ({
            billedAs: p.billed_as || p.emcee?.stage_name || p.emcee?.real_name || "Unknown",
            teamSide: p.team_side || null,
            isWinner: Array.isArray(battle.winner) ? battle.winner.includes(p.team_side) : false,
            emcee_id: p.emcee_id,
          })),
        };
      }).filter(Boolean);
    },
  );

  const paginatedBattles = useMemo(() => {
    if (!emceeBattles) return [];
    const start = (battlePage - 1) * battlePageSize;
    return emceeBattles.slice(start, start + battlePageSize);
  }, [emceeBattles, battlePage, battlePageSize]);

  const totalBattlePages = Math.max(1, Math.ceil((emceeBattles?.length || 0) / battlePageSize));

  const saveCrewLinks = async () => {
    if (!editId) return;
    setIsSavingCrews(true);
    setCrewsError(null);

    const formData = new FormData();
    formData.set("emcee_id", editId);
    formData.set(
      "crews_json",
      JSON.stringify(
        (editCrewLinks || []).map((crew) => ({
          crew_id: crew.crew_id,
          is_active_member: !!crew.is_active_member,
        })),
      ),
    );

    try {
      const result = await updateEmceeCrewsAction(formData);
      if (!result.ok) {
        setCrewsError(result.error || "Unable to update crew memberships.");
        return;
      }
      mutate("admin-emcees");
      invalidateEmceeOptionsCache(mutate);
      if (editId) mutate(`selected-emcee-${editId}`);
    } catch (err) {
      setCrewsError(err instanceof Error ? err.message : "Unable to update crew memberships.");
    } finally {
      setIsSavingCrews(false);
    }
  };

  const getFallbackAvatarColor = (seed: string) => {
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash << 5) - hash + seed.charCodeAt(i);
      hash |= 0;
    }
    const hue = Math.abs(hash) % 360;
    return `hsl(${hue} 58% 38%)`;
  };

  return (
    <Sheet open={sheetOpen} onOpenChange={(open) => !open && closeSheet()}>
      <SheetContent
        side="right"
        className="h-dvh !w-[min(96vw,960px)] !max-w-none border-l border-neutral-800 bg-black p-0 text-neutral-100 sm:!max-w-none gap-0 flex flex-col"
      >
        {isAdding ? (
          <div className="flex h-full flex-col overflow-hidden">
            <SheetHeader className="border-b border-neutral-800 px-6 py-4 flex flex-row items-center gap-4 shrink-0">
              <div className="relative w-12 h-12 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0">
                <div
                  className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase text-white"
                  style={{ backgroundColor: getFallbackAvatarColor("new-emcee") }}
                >
                  ?
                </div>
              </div>
              <div>
                <SheetTitle className="text-neutral-100 mt-0">New Emcee</SheetTitle>
                <SheetDescription className="text-neutral-400">
                  Create an emcee without leaving the roster table.
                </SheetDescription>
              </div>
            </SheetHeader>
            <div className="flex-1 overflow-hidden">
              <EmceeForm
                action={async (formData) => {
                  const res = await createEmceeAction(formData);
                  if (res.ok) {
                    mutate("admin-emcees");
                    invalidateEmceeOptionsCache(mutate);
                    closeSheet();
                  }
                  return res;
                }}
                onClose={closeSheet}
              />
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col overflow-hidden">
            <SheetHeader
              className="px-6 py-4 border-b border-neutral-800 items-center shrink-0"
              right={
                <div className="flex items-center gap-1">
                  {battleCount === 0 && !isLoading && (
                    <button
                      type="button"
                      onClick={handleDeleteEmcee}
                      disabled={isDeleting}
                      className={`rounded-none h-9 w-9 flex items-center justify-center transition-all shrink-0 border ${
                        deleteConfirm
                          ? "border-red-600 bg-red-950/60 text-red-200 hover:bg-red-900/60"
                          : "border-red-900/40 bg-red-950/20 text-red-400 hover:bg-red-900/40 hover:text-red-200 hover:border-red-700"
                      }`}
                      title={deleteConfirm ? "Click again to confirm delete" : "Delete emcee"}
                    >
                      {isDeleting ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Trash2 size={15} />
                      )}
                    </button>
                  )}
                  {initialData?.slug && (
                    <Link
                      href={`/emcee/${initialData.slug}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="rounded-none h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white shrink-0"
                      title="Open public emcee page"
                    >
                      <ExternalLink size={16} />
                    </Link>
                  )}
                </div>
              }
            >
              <div className="flex flex-row items-center gap-4 text-left">
                <div className="relative w-12 h-12 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0">
                  {isLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
                  ) : editAvatarPreview ? (
                    <Image
                      src={editAvatarPreview}
                      alt="Preview"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center text-lg font-bold uppercase text-white"
                      style={{
                        backgroundColor: getFallbackAvatarColor(
                          `edit:${editId}:${editStageName || initialData?.stage_name || "Emcee"}`,
                        ),
                      }}
                    >
                      {(editStageName || initialData?.stage_name || "E").charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <SheetTitle className="text-neutral-100 mt-0 truncate text-xl font-bold tracking-tight">
                    {editStageName || initialData?.stage_name || "Emcee"}
                  </SheetTitle>
                  <div className="flex items-center gap-2 mt-0.5 min-w-0">
                    <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-widest">
                      <span className="flex items-center gap-2">
                        <span>{editSlug || initialData?.slug || "NO SLUG"}</span>
                        <span className="text-neutral-700 font-bold">•</span>
                        <span>{editId}</span>
                      </span>
                    </SheetDescription>
                  </div>
                </div>
              </div>
            </SheetHeader>

            {editId && (
              <div className="flex border-b border-neutral-800 bg-black overflow-hidden relative shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab("details")}
                  className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "details" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
                >
                  <FileText size={14} className={activeTab === "details" ? "text-neutral-300" : "text-neutral-600"} />
                  Details
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("crews")}
                  className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "crews" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
                >
                  <Users size={14} className={activeTab === "crews" ? "text-neutral-300" : "text-neutral-600"} />
                  Crews
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("battles")}
                  className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "battles" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
                >
                  <Swords size={14} className={activeTab === "battles" ? "text-neutral-300" : "text-neutral-600"} />
                  Battles
                </button>
              </div>
            )}
            <div className="flex-1 overflow-hidden">
              {isLoading ? (
                <div className="p-8 flex items-center justify-center h-full">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 text-neutral-300 animate-spin" />
                    <p className="text-sm text-neutral-500">Loading emcee...</p>
                  </div>
                </div>
              ) : activeTab === "details" ? (
                initialData && (
                  <EmceeForm
                    key={initialData.id}
                    action={async (formData) => {
                      const res = await updateEmceeAction(formData);
                      if (res.ok) {
                        mutate("admin-emcees");
                        invalidateEmceeOptionsCache(mutate);
                        mutate(`selected-emcee-${initialData.id}`);
                      }
                      return res;
                    }}
                    mode="edit"
                    onAvatarChange={setEditAvatarPreview}
                    onStageNameChange={setEditStageName}
                    onSlugChange={setEditSlug}
                    onClose={closeSheet}
                    showCrewsSection={false}
                    initialValues={{
                      id: initialData.id,
                      stage_name: initialData.stage_name || "",
                      full_name: initialData.real_name || "",
                      aliases: initialData.aliases || "",
                      hometown: initialData.hometown || "",
                      birthdate: initialData.birthdate || "",
                      death_date: initialData.death_date || "",
                      gender_identity: initialData.gender_identity || "",
                      bio: initialData.bio_markdown || "",
                      slug: initialData.slug || "",
                      avatar: initialData.avatar,
                      crews: (editCrewLinks || []).map((crew) => ({
                        crew_id: crew.crew_id,
                        is_active_member: crew.is_active_member,
                      })),
                      socials: initialData.socials,
                      status: initialData.status,
                      updated_at: initialData.updated_at,
                    }}
                  >
                    {initialData.leagues && initialData.leagues.length > 0 && (
                      <section className="space-y-4 border-t border-neutral-800 pt-6">
                        <div className="flex items-center justify-between gap-3 border-b border-neutral-800 pb-2">
                          <h2 className="text-base font-semibold text-neutral-100">League affiliations</h2>
                          <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                            {initialData.leagues.length} total
                          </span>
                        </div>
                        <div className="space-y-3">
                          {initialData.leagues.map((league: any, index: number) => {
                            const organizationName = league.organization?.name || league.organization_id;
                            const divisionName = league.division?.name || null;
                            return (
                              <div
                                key={`${league.organization_id}:${league.division_id || index}`}
                                className="rounded-none border border-neutral-800 bg-neutral-900/60 p-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <p className="text-sm font-semibold text-neutral-100">
                                      {organizationName}
                                    </p>
                                    <p className="text-xs text-neutral-400">
                                      {divisionName ? `Division: ${divisionName}` : "No division set"}
                                    </p>
                                  </div>
                                  <span
                                    className={`inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${league.is_active ? "bg-green-500/10 text-green-400" : "bg-neutral-800 text-neutral-500"}`}
                                  >
                                    {league.is_active ? "Active" : "Inactive"}
                                  </span>
                                </div>
                                <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                                  {league.debut_year ? <span>Debut year: {league.debut_year}</span> : null}
                                  {league.organization?.slug ? <span>League slug: {league.organization.slug}</span> : null}
                                  {league.division?.slug ? <span>Division slug: {league.division.slug}</span> : null}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}
                  </EmceeForm>
                )
              ) : activeTab === "crews" ? (
                <div className="flex flex-col h-full overflow-hidden">
                  <div className="flex-1 overflow-y-auto space-y-4 px-6 py-5">
                    <div className="flex items-center justify-between gap-3 border-b border-neutral-800 pb-2">
                      <h3 className="text-sm font-semibold text-neutral-100">Crew memberships</h3>
                      <button
                        type="button"
                        onClick={() => {
                          setEditCrewLinks((prev) => [
                            ...(prev || []),
                            { crew_id: "", is_active_member: false },
                          ]);
                        }}
                        className="h-8 rounded-none border border-neutral-700 bg-neutral-800 px-3 text-xs font-semibold hover:bg-neutral-700"
                      >
                        Add Crew
                      </button>
                    </div>
                    {crewsError && (
                      <p className="rounded-none border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-purple-300">
                        {crewsError}
                      </p>
                    )}
                    <div className="grid gap-3 grid-cols-1 md:grid-cols-2">
                      {!editCrewLinks || editCrewLinks.length === 0 ? (
                        <div className="col-span-full py-8 text-center bg-neutral-900 border border-neutral-800 rounded-none text-neutral-400 text-sm">
                          No crews connected to this emcee yet.
                        </div>
                      ) : (
                        editCrewLinks.map((crew, index) => (
                          <div
                            key={`${editId}:${index}:${crew.crew_id || "new"}`}
                            className="flex items-center gap-3 p-3 rounded-none border border-neutral-800 bg-neutral-900/50 hover:bg-neutral-800/50 transition-colors"
                          >
                            <div className="flex-1 min-w-0">
                              <CrewDropdown
                                id={`edit-emcee-crew-${index}`}
                                value={crew.crew_id || ""}
                                onValueChange={(nextCrewId) => {
                                  setEditCrewLinks((prev) =>
                                    (prev || []).map((entry, entryIndex) =>
                                      entryIndex === index
                                        ? { ...entry, crew_id: nextCrewId }
                                        : entry,
                                    ),
                                  );
                                }}
                                excludeIds={(editCrewLinks || [])
                                  .map((entry, entryIndex) =>
                                    entryIndex === index ? "" : entry.crew_id,
                                  )
                                  .filter(Boolean)}
                              />
                            </div>
                            <div className="shrink-0 flex items-center">
                              <label className="inline-flex items-center gap-2 text-xs text-neutral-300">
                                <input
                                  type="checkbox"
                                  checked={!!crew.is_active_member}
                                  onChange={(event) => {
                                    setEditCrewLinks((prev) =>
                                      (prev || []).map((entry, entryIndex) =>
                                        entryIndex === index
                                          ? { ...entry, is_active_member: event.target.checked }
                                          : entry,
                                      ),
                                    );
                                  }}
                                />
                                Active
                              </label>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setEditCrewLinks((prev) =>
                                  (prev || []).filter((_, entryIndex) => entryIndex !== index),
                                );
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-none text-neutral-400 hover:bg-neutral-800 hover:text-neutral-400"
                            >
                              ×
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                  <div className="flex-shrink-0 border-t border-neutral-800 bg-black px-6 py-2.5 flex justify-end">
                    <button
                      type="button"
                      onClick={saveCrewLinks}
                      disabled={isSavingCrews || !editId}
                      className="h-8 rounded-none bg-white text-black px-4 text-xs font-semibold hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSavingCrews ? "Saving..." : "Save Crews"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col h-full overflow-hidden">
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-950 shrink-0 px-6 pt-4">
                    <h3 className="text-xs font-black uppercase tracking-widest text-neutral-400">
                      Battles ({emceeBattles?.length || 0})
                    </h3>
                  </div>

                  <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
                    {loadingBattles ? (
                      <div className="space-y-3">
                        <LoadingState message="Loading Data..." />
                      </div>
                    ) : paginatedBattles.length > 0 ? (
                      paginatedBattles.map((battle: any) => (
                        <BattleListCard
                          key={battle.id}
                          battle={{
                            id: battle.id,
                            title: battle.title,
                            subtitle: battle.subtitle,
                            status: battle.status,
                            youtube_id: battle.youtube_id,
                            match_format: battle.match_format,
                            battle_tags: battle.battle_tags,
                            is_winner: battle.is_winner,
                            participants: battle.participants,
                          }}
                          viewHref={`?${new URLSearchParams({
                            ...Object.fromEntries(searchParams.entries()),
                            "edit-battle": battle.id,
                          }).toString()}`}
                        />
                      ))
                    ) : (
                      <div className="py-12 text-center text-neutral-500">
                        No battles associated with this emcee yet.
                      </div>
                    )}
                  </div>

                  {emceeBattles && emceeBattles.length > 0 && (
                    <div className="shrink-0 border-t border-neutral-800 bg-black/50">
                      <AdminTableFooter
                        page={battlePage}
                        totalPages={totalBattlePages}
                        pageSize={battlePageSize}
                        pageSizeOptions={[50, 100, 200]}
                        totalItems={emceeBattles.length}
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
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
