"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import { useSWRConfig } from "swr";
import { createClient } from "@/lib/supabase/client";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import BattleForm from "@/components/admin/forms/battle-form";
import { createBattleAction, updateBattleAction } from "@/app/admin/battles/actions";
import { Swords, Loader2, FileText, Users, Youtube, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useLeagueOptions } from "@/components/admin/fields/organization-dropdown";
import { useEventOptions } from "@/components/admin/fields/event-dropdown";
import { useTournamentOptions } from "@/components/admin/fields/tournament-dropdown";
import { useDivisionOptions } from "@/components/admin/fields/division-dropdown";
import { useEmceeOptions } from "@/components/admin/fields/emcee-dropdown";
import { useYoutubeVideoOptions } from "@/components/admin/fields/youtube-video-dropdown";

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

export function BattleSheetManager() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { mutate } = useSWRConfig();

  const viewId = searchParams.get("view");
  const editId = (viewId?.startsWith("btl-") ? viewId : null) || searchParams.get("edit-battle");
  const isAdding = searchParams.get("add-battle") === "true";
  const isOpen = !!editId || isAdding;

  const [activeTab, setActiveTab] = useState<"details" | "participants" | "videos">("details");
  const [initialData, setInitialData] = useState<any>(null);
  const [isBattleLoading, setIsBattleLoading] = useState(false);

  const { isLoading: isLoadingOrgs } = useLeagueOptions();
  const { isLoading: isLoadingEvents } = useEventOptions();
  const { isLoading: isLoadingTournaments } = useTournamentOptions();
  const { isLoading: isLoadingDivisions } = useDivisionOptions();
  const { isLoading: isLoadingEmcees } = useEmceeOptions();
  const { isLoading: isLoadingVideos } = useYoutubeVideoOptions();

  const isLoading = isBattleLoading || isLoadingOrgs || isLoadingEvents || isLoadingTournaments || isLoadingDivisions || isLoadingEmcees || isLoadingVideos;

  const closeSheet = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("view");
    params.delete("edit-battle");
    params.delete("add-battle");
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!isOpen) {
      setActiveTab("details");
      setInitialData(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (editId) {
      const fetchBattle = async () => {
        setIsBattleLoading(true);
        const supabase = createClient();
        const { data, error } = await supabase
          .from("battles")
          .select(battleSelectQuery)
          .eq("id", editId)
          .single();

        if (data && !error) {
          // Map data using mapBattleRow logic from page.tsx
          const eventRow = Array.isArray(data.event) ? data.event[0] : data.event;
          const tournamentRow = Array.isArray(data.tournament) ? data.tournament[0] : data.tournament;
          const divisionRow = Array.isArray(data.division) ? data.division[0] : data.division;
          const hostRow = Array.isArray(data.host) ? data.host[0] : data.host;

          const participants = (data.battle_participants || []).map((p: any) => ({
            id: p.id,
            emcee_id: p.emcee_id,
            team_side: p.team_side,
            is_winner: p.is_winner,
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

          let visual_title = data.slug || "Unknown Battle";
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

          setInitialData({
            ...data,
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
          });
        }
        setIsBattleLoading(false);
      };
      fetchBattle();
    }
  }, [editId]);

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeSheet()}>
      <SheetContent
        side="right"
        className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 sm:!max-w-none"
      >
        {isAdding ? (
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
              <BattleForm
                mode="add"
                action={async (formData) => {
                  const res = await createBattleAction(formData);
                  if (res.ok) {
                    mutate((key) => Array.isArray(key) && key[0] === "admin-battles-v3");
                    // If created, we might want to switch to edit mode or just close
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
              className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4"
              right={
                initialData?.slug ? (
                  <Link
                    href={`/battles/${initialData.slug}`}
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
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase text-white"
                    style={{
                      backgroundColor: `hsl(${Math.abs((initialData?.visual_title || "Battle").split("").reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0)) % 360}, 70%, 50%)`,
                    }}
                  >
                    {(initialData?.visual_title || "")
                      .trim()
                      .charAt(0)
                      .toUpperCase() || "?"}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-zinc-100 mt-0 truncate pr-4">
                  {initialData?.visual_title || "Battle"}
                </SheetTitle>
                <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600">
                  {editId || "—"}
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
                  {(initialData?.participants?.length ?? 0) > 0 && (
                    <span className="ml-1 rounded-full bg-zinc-700 px-1.5 py-0.5 text-[8px] text-zinc-300">
                      {initialData?.participants?.length}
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
                  {(initialData?.youtube_parts?.length ?? 0) > 0 && (
                    <span className="ml-1 rounded-full bg-zinc-700 px-1.5 py-0.5 text-[8px] text-zinc-300">
                      {initialData?.youtube_parts?.length}
                    </span>
                  )}
                </button>
              </div>
            </SheetHeader>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {isLoading ? (
                <div className="flex h-full items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-zinc-800" />
                </div>
              ) : initialData ? (
                <BattleForm
                  key={initialData.id}
                  mode="edit"
                  initialValues={initialData}
                  action={async (formData) => {
                    const res = await updateBattleAction(formData);
                    if (res.ok) {
                      mutate((key) => Array.isArray(key) && key[0] === "admin-battles-v3");
                    }
                    return res;
                  }}
                  onClose={closeSheet}
                  activeTab={activeTab as "details" | "participants" | "videos"}
                />
              ) : null}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
