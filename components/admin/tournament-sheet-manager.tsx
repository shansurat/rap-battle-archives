"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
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
import TournamentForm from "@/components/admin/forms/tournament-form";
import { createTournamentAction, updateTournamentAction } from "@/app/admin/tournaments/actions";
import { Loader2, FileText, Swords, ExternalLink } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";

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

  const [activeTab, setActiveTab] = useState<"details" | "battles">("details");
  const [initialData, setInitialData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>("");

  const closeSheet = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("view");
    params.delete("edit-tournament");
    params.delete("add-tournament");
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!isOpen) {
      setActiveTab("details");
      setInitialData(null);
      setEditLogoPreview(null);
      setEditName("");
    }
  }, [isOpen]);

  useEffect(() => {
    if (editId) {
      const fetchTournament = async () => {
        setIsLoading(true);
        const supabase = createClient();
        const { data, error } = await supabase
          .from("tournaments")
          .select(tournamentSelectQuery)
          .eq("id", editId)
          .single();

        if (data && !error) {
          const mapped = mapTournamentRow(data);
          setInitialData(mapped);
          setEditLogoPreview(mapped.logo?.public_url || null);
          setEditName(mapped.name || "");
        }
        setIsLoading(false);
      };
      fetchTournament();
    }
  }, [editId]);

  const { data: tournamentBattles, isLoading: loadingBattles } = useSWR(
    editId && activeTab === "battles"
      ? ["tournament_battles", editId]
      : null,
    async ([, id]) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("battles")
        .select(`
          id,
          slug,
          status,
          battle_format,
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
        `)
        .eq("tournament_id", id);

      if (error) throw error;

      return (data || []).map((battle: any) => {
        const videoParts = Array.isArray(battle.battle_youtube_parts)
          ? [...battle.battle_youtube_parts].sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0))
          : [];
        const primaryPart = videoParts[0] || null;
        const primaryVideo = primaryPart?.youtube_video
          ? (Array.isArray(primaryPart.youtube_video) ? primaryPart.youtube_video[0] : primaryPart.youtube_video)
          : null;

        return {
          id: battle.id,
          title: battle.slug
            ? battle.slug.split("-").map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
            : "Untitled Battle",
          status: battle.status,
          youtube_id: primaryVideo?.youtube_id || null,
          battle_format: battle.battle_format,
          battle_tags: (battle.battle_tags || []).map((t: any) => (Array.isArray(t.tag) ? t.tag[0]?.name : t.tag?.name)).filter(Boolean),
          participants: (battle.battle_participants || []).map((p: any) => ({
            billedAs: p.billed_as,
            teamSide: p.team_side,
            isWinner: p.is_winner,
          })),
        };
      });
    },
  );

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeSheet()}>
      <SheetContent
        side="right"
        className="h-dvh !w-[min(96vw,960px)] !max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 sm:!max-w-none gap-0"
      >
        {isAdding ? (
          <div className="flex h-full flex-col overflow-hidden">
            <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
              <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
                <Swords className="h-6 w-6 text-zinc-600" />
              </div>
              <div>
                <SheetTitle className="text-zinc-100 mt-0">New Tournament</SheetTitle>
                <SheetDescription className="text-zinc-400">
                  Create a tournament without leaving the list.
                </SheetDescription>
              </div>
            </SheetHeader>
            <div className="overflow-y-auto flex-1">
              <TournamentForm
                action={async (formData) => {
                  const res = await createTournamentAction(formData);
                  if (res.ok) {
                    mutate("admin-tournaments");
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
              className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-2"
              right={
                initialData?.slug ? (
                  <Link
                    href={`/tournaments/${initialData.slug}`}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="rounded-full h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white shrink-0"
                    title="Open public tournament page"
                  >
                    <ExternalLink size={16} />
                  </Link>
                ) : null
              }
            >
              <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
                ) : editLogoPreview ? (
                  <Image
                    src={editLogoPreview}
                    alt="Preview"
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <Swords className="h-5 w-5 text-zinc-600" />
                )}
              </div>
              <div>
                <SheetTitle className="text-zinc-100 mt-0">
                  {editName || initialData?.name || "Tournament"}
                </SheetTitle>
                <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600">
                  {editId || "—"}
                </SheetDescription>
              </div>
              <div className="ml-auto z-50 flex overflow-hidden border border-zinc-700 bg-zinc-900 rounded-md shadow-sm">
                <button
                  type="button"
                  onClick={() => setActiveTab("details")}
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none transition-colors ${activeTab === "details" ? "bg-zinc-800 text-red-500" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
                >
                  <FileText size={14} />
                  Details
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("battles")}
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none border-l border-zinc-700 transition-colors ${activeTab === "battles" ? "bg-zinc-800 text-red-500" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
                >
                  <Swords size={14} />
                  Battles
                </button>
              </div>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto">
              {isLoading ? (
                <div className="flex h-full items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-zinc-800" />
                </div>
              ) : activeTab === "details" ? (
                initialData && (
                  <TournamentForm
                    key={initialData.id}
                    action={async (formData) => {
                      const res = await updateTournamentAction(formData);
                      if (res.ok) mutate("admin-tournaments");
                      return res;
                    }}
                    mode="edit"
                    onLogoChange={setEditLogoPreview}
                    onNameChange={setEditName}
                    onClose={closeSheet}
                    initialValues={initialData}
                  />
                )
              ) : (
                <div className="flex flex-col overflow-hidden">
                   <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-6 py-2 shrink-0">
                    <h3 className="text-lg font-semibold text-zinc-100">
                      {tournamentBattles ? `${tournamentBattles.length} Battles` : "Battles"}
                    </h3>
                  </div>
                  <div className="flex-1 overflow-y-auto px-6 py-2 space-y-2">
                    {loadingBattles ? (
                      <div className="space-y-2">
                        <Skeleton className="h-20 w-full bg-zinc-800/50" />
                        <Skeleton className="h-20 w-full bg-zinc-800/50" />
                      </div>
                    ) : tournamentBattles && tournamentBattles.length > 0 ? (
                      tournamentBattles.map((battle: any) => (
                        <div
                          key={battle.id}
                          className="flex overflow-hidden p-2 rounded-md border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800/50 transition-colors"
                        >
                          {battle.youtube_id ? (
                            <div className="h-20 w-32 shrink-0 relative rounded overflow-hidden mr-3 bg-zinc-950">
                              <Image
                                src={`https://img.youtube.com/vi/${battle.youtube_id}/mqdefault.jpg`}
                                alt={battle.title}
                                fill
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="h-16 w-28 shrink-0 relative rounded overflow-hidden mr-3 bg-zinc-800 flex items-center justify-center">
                              <Swords size={20} className="text-zinc-600" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-zinc-200">
                                {battle.participants?.length > 0 ? (
                                  (() => {
                                    const teams = battle.participants.reduce((acc: any, p: any) => {
                                      const side = p.teamSide || "unknown";
                                      if (!acc[side]) acc[side] = [];
                                      acc[side].push(p);
                                      return acc;
                                    }, {});
                                    const teamArray = Object.entries(teams);
                                    return teamArray.map(([_, players]: [string, any], teamIdx: number) => (
                                      <span key={teamIdx} className="flex items-center gap-1.5">
                                        {teamIdx > 0 && <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">vs</span>}
                                        {(players as any[]).map((p: any, playerIdx: number) => (
                                          <span key={`${teamIdx}-${playerIdx}`} className="flex items-center gap-1.5">
                                            {playerIdx > 0 && <span className="text-xs font-bold tracking-widest text-zinc-600">/</span>}
                                            <span className="text-sm font-semibold text-zinc-200">
                                              {p.billedAs || "Unknown"}
                                            </span>
                                          </span>
                                        ))}
                                      </span>
                                    ));
                                  })()
                                ) : (
                                  <span className="text-sm font-semibold text-zinc-400">No participants</span>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {battle.battle_format && (
                                <span className="inline-flex items-center rounded border border-zinc-700 bg-zinc-900/50 px-2 py-0.5 text-[9px] font-semibold text-zinc-300">{battle.battle_format}</span>
                              )}
                              {battle.battle_tags?.map((tag: string) => (
                                <span key={tag} className="inline-flex items-center rounded border border-zinc-700 bg-zinc-900/50 px-2 py-0.5 text-[9px] font-semibold text-zinc-300">{tag}</span>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="rounded border border-zinc-800 bg-zinc-900/50 p-6 text-center text-sm text-zinc-500 mt-4">No battles in this tournament yet.</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
