"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import { useSWRConfig } from "swr";
import { createClient } from "@/lib/supabase/client";
import { LoadingState } from "@/components/ui/loading-state";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import BattleForm from "@/components/admin/forms/battle-form";
import { createBattleAction, updateBattleAction, deleteBattleAction } from "@/lib/actions/battles";
import { Loader2, FileText, Users, SquarePlay, ExternalLink, ListChecks, Trash2 } from "@/components/ui/icons";
import Link from "next/link";
import Image from "next/image";
import { useLeagueOptions } from "@/components/admin/fields/organization-dropdown";
import { useEventOptions } from "@/components/admin/fields/event-dropdown";
import { useTournamentOptions } from "@/components/admin/fields/tournament-dropdown";
import { useDivisionOptions } from "@/components/admin/fields/division-dropdown";
import { useYoutubeVideoOptions } from "@/components/admin/fields/youtube-video-dropdown";

const battleSelectQuery = `
  id, slug, event_id, division_id, match_format, vocal_format, primary_language, is_promo, is_tryout, host_id, guest_host_name, name, status, winner, created_at, updated_at, poster_id,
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
  tournament_battles(stage, tournament_id, tournament:tournaments(id, name, slug, year)),
  division:divisions(id, name),
  host:emcees(id, stage_name),
  battle_participants(id, emcee_id, team_side, billed_as, representing_organization_id, emcee:emcees(id, stage_name, real_name, slug)),
  battle_youtube_parts(id, youtube_video_id, part_index, part_label, timestamp_start, timestamp_end, youtube_video:youtube_videos(id, youtube_id, youtube_title, duration_seconds)),
  battle_judgments(id, voted_for_team, judge_id, judge:judges(id, guest_name, emcee_id, emcee:emcees(id, stage_name))),
  poster:images!poster_id(id, public_url, alt_text, caption, credit, source_url)
`;

export function BattleSheetManager() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { mutate } = useSWRConfig();

  const viewId = searchParams.get("view");
  const editId = (viewId?.startsWith("btl-") ? viewId : null) || searchParams.get("edit-battle");
  const isAdding = searchParams.get("add-battle") === "true";
  const isOpen = !!editId || isAdding;

  const [activeTab, setActiveTab] = useState<"details" | "participants" | "videos" | "judgements">("details");
  const [initialData, setInitialData] = useState<any>(null);
  const [isBattleLoading, setIsBattleLoading] = useState(false);

  const { isLoading: isLoadingOrgs } = useLeagueOptions();
  const { isLoading: isLoadingEvents } = useEventOptions();
  const { isLoading: isLoadingTournaments } = useTournamentOptions();
  const { isLoading: isLoadingDivisions } = useDivisionOptions();
  const { isLoading: isLoadingVideos } = useYoutubeVideoOptions();

  const isLoading = isBattleLoading || isLoadingOrgs || isLoadingEvents || isLoadingTournaments || isLoadingDivisions || isLoadingVideos;

  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>("");
  const [editSlug, setEditSlug] = useState<string>("");

  const [isDeleting, setIsDeleting] = useState(false);

  const closeSheet = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("view");
    params.delete("edit-battle");
    params.delete("add-battle");
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }, [pathname, router, searchParams]);

  const handleDelete = useCallback(async () => {
    if (!editId) return;
    if (!confirm("Are you sure you want to delete this battle? This action is permanent and cannot be undone.")) return;

    setIsDeleting(true);
    try {
      const res = await deleteBattleAction(editId);
      if (res.ok) {
        mutate("admin-battles-v3");
        mutate((key) => Array.isArray(key) && (key[0] === "event_battles" || key[0] === "tournament_battles"), undefined, { revalidate: true });
        closeSheet();
      } else {
        alert(res.error || "Failed to delete battle.");
      }
    } catch (err: any) {
      alert(err?.message || "An error occurred while deleting the battle.");
    } finally {
      setIsDeleting(false);
    }
  }, [editId, closeSheet, mutate]);

  useEffect(() => {
    if (!isOpen) {
      setActiveTab("details");
      setInitialData(null);
      setEditLogoPreview(null);
      setEditName("");
      setEditSlug("");
    }
  }, [isOpen]);

  const fetchBattle = useCallback(async (id: string) => {
    setIsBattleLoading(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("battles")
      .select(battleSelectQuery)
      .eq("id", id)
      .single();

    if (error) {
      console.error("fetchBattle error:", error);
    }
    
    if (data && !error) {
      // Map data using mapBattleRow logic from page.tsx
      const eventRow = Array.isArray(data.event) ? data.event[0] : data.event;
      const tournamentBattle = Array.isArray(data.tournament_battles) ? data.tournament_battles[0] : data.tournament_battles;
      const tournamentRow = tournamentBattle?.tournament ? (Array.isArray(tournamentBattle.tournament) ? tournamentBattle.tournament[0] : tournamentBattle.tournament) : null;
      const divisionRow = Array.isArray(data.division) ? data.division[0] : data.division;
      const hostRow = Array.isArray(data.host) ? data.host[0] : data.host;

      const participants = (data.battle_participants || []).map((p: any) => ({
        id: p.id,
        emcee_id: p.emcee_id,
        team_side: p.team_side,
        representing_organization_id: p.representing_organization_id,
        billed_as: p.billed_as,
        emcee_name: p.billed_as || p.emcee?.stage_name || p.emcee?.real_name || "Unknown Emcee",
        emcee_slug: p.emcee?.slug || null,
      }));

      const youtube_parts = (data.battle_youtube_parts || []).map((p: any) => ({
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

      let visual_title = data.name || data.slug || "Unknown Battle";
      if (!data.name && participants.length > 0) {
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

      const posterRowRaw = data.poster;
      const posterRow = Array.isArray(posterRowRaw) ? posterRowRaw[0] : posterRowRaw;

      setInitialData({
        ...data,
        tournament_id: tournamentRow?.id || null,
        tournament_stage: tournamentBattle?.stage || null,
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
        winner: data.winner || null,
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
        poster: posterRow ? {
          public_url: posterRow.public_url,
          alt_text: posterRow.alt_text,
          caption: posterRow.caption,
          credit: posterRow.credit,
          source_url: posterRow.source_url,
        } : null,
        battle_judgments: (data.battle_judgments || []).map((j: any) => ({
          id: j.id,
          judge_type: j.judge?.emcee_id ? "emcee" : "guest",
          emcee_id: j.judge?.emcee_id || "",
          guest_name: j.judge?.guest_name || "",
          voted_for_team: j.voted_for_team || "a",
          emcee_name: j.judge?.emcee?.stage_name || "",
        })),
      });
      setEditName(data.name || visual_title || "");
      setEditSlug(data.slug || "");
      setEditLogoPreview(logoRow?.public_url || null);
    }
    setIsBattleLoading(false);
  }, []);

  useEffect(() => {
    if (editId) {
      fetchBattle(editId);
    }
  }, [editId, fetchBattle]);

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeSheet()}>
      <SheetContent
        side="right"
        className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-neutral-800 bg-black p-0 text-neutral-100 sm:!max-w-none"
      >
        <div className="flex h-full flex-col overflow-hidden">
          <SheetHeader
            className="px-6 py-4 border-b border-neutral-800 items-center shrink-0"
            right={!isAdding && (
              <div className="flex items-center gap-1">
                {initialData?.slug && (
                  <Link
                    href={`/battle/${initialData.slug}`}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="rounded-none h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white shrink-0"
                    title="Open public battle page"
                  >
                    <ExternalLink size={16} />
                  </Link>
                )}
                {editId && (
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleDelete}
                    className="rounded-none h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-300 hover:bg-white text-black/10 shrink-0 disabled:opacity-20"
                    title="Delete Battle"
                  >
                    {isDeleting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 size={16} />
                    )}
                  </button>
                )}
              </div>
            )}
          >
            <div className="flex flex-row items-center gap-4 text-left">
              <div className="relative w-12 h-12 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0">
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
                ) : editLogoPreview ? (
                  <Image
                    src={editLogoPreview}
                    alt={editName || "Battle"}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center text-lg font-bold uppercase text-white"
                    style={{
                      backgroundColor: editName
                        ? `hsl(${Math.abs(editName.split("").reduce((a: number, b: string) => a + b.charCodeAt(0), 0)) % 360}, 65%, 45%)`
                        : "#27272a",
                    }}
                  >
                    {(editName || (isAdding ? "N" : "B")).charAt(0)}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-neutral-100 mt-0 truncate text-xl font-bold tracking-tight">
                  {isAdding ? "Add New Battle" : (editName || "Edit Battle")}
                </SheetTitle>
                <div className="flex items-center gap-2 mt-0.5 min-w-0">
                  <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-widest">
                    {isAdding ? "Create a new battle record." : (
                      <div className="flex items-center gap-2">
                        <span>{editSlug || initialData?.slug || "NO SLUG"}</span>
                        <span className="text-neutral-700 font-bold">•</span>
                        <span>{editId}</span>
                      </div>
                    )}
                  </SheetDescription>
                </div>
              </div>
            </div>
          </SheetHeader>

          {!isAdding && editId && (
            <div className="flex border-b border-neutral-800 bg-black overflow-hidden relative shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab("details")}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "details" ? "bg-neutral-900/50 text-neutral-300 border-b-2 border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <FileText size={14} className={activeTab === "details" ? "text-neutral-300" : "text-neutral-600"} />
                Details
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("participants")}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "participants" ? "bg-neutral-900/50 text-neutral-300 border-b-2 border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <Users size={14} className={activeTab === "participants" ? "text-neutral-300" : "text-neutral-600"} />
                Participants
                {(initialData?.participants?.length ?? 0) > 0 && (
                  <span className="ml-1 rounded-none bg-neutral-700/50 px-1.5 py-0.5 text-[8px] text-neutral-400">
                    {initialData?.participants?.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("videos")}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "videos" ? "bg-neutral-900/50 text-neutral-300 border-b-2 border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <SquarePlay size={14} className={activeTab === "videos" ? "text-neutral-300" : "text-neutral-600"} />
                Videos
                {(initialData?.youtube_parts?.length ?? 0) > 0 && (
                  <span className="ml-1 rounded-none bg-neutral-700/50 px-1.5 py-0.5 text-[8px] text-neutral-400">
                    {initialData?.youtube_parts?.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("judgements")}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "judgements" ? "bg-neutral-900/50 text-neutral-300 border-b-2 border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <ListChecks size={14} className={activeTab === "judgements" ? "text-neutral-300" : "text-neutral-600"} />
                Judgement
                {(initialData?.battle_judgments?.length ?? 0) > 0 && (
                  <span className="ml-1 rounded-none bg-neutral-700/50 px-1.5 py-0.5 text-[8px] text-neutral-400">
                    {initialData?.battle_judgments?.length}
                  </span>
                )}
              </button>
            </div>
          )}
 
            <div className="flex-1 overflow-hidden">
              {isLoading && !initialData && !isAdding ? (
                <div className="p-8 flex items-center justify-center h-full">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 text-neutral-300 animate-spin" />
                    <p className="text-sm text-neutral-500">Loading battle...</p>
                  </div>
                </div>
              ) : (
                <BattleForm
                  key={initialData?.id || "add"}
                  mode={isAdding ? "add" : "edit"}
                  initialValues={initialData || {}}
                  action={async (formData) => {
                    const res = isAdding ? await createBattleAction(formData) : await updateBattleAction(formData);
                    if (res.ok) {
                      mutate("admin-battles-v3");
                      mutate((key) => Array.isArray(key) && (key[0] === "event_battles" || key[0] === "tournament_battles"), undefined, { revalidate: true });
                      if (isAdding && res.id) {
                        const params = new URLSearchParams(searchParams.toString());
                        params.delete("add-battle");
                        params.set("edit-battle", res.id as string);
                        router.push(`${pathname}?${params.toString()}`, { scroll: false });
                      } else if (editId) {
                        await fetchBattle(editId);
                      }
                    }
                    return res;
                  }}
                  onClose={closeSheet}
                  onSlugChange={setEditSlug}
                  activeTab={activeTab}
                  showParticipantsSection={isAdding}
                />
              )}
            </div>
          </div>
      </SheetContent>
    </Sheet>
  );
}
