"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import useSWR, { useSWRConfig } from "swr";
import { createClient } from "@/lib/supabase/client";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import EventForm from "@/components/admin/forms/event-form";
import { createEventAction, updateEventAction } from "@/app/admin/events/actions";
import { Swords, Loader2, FileText, ExternalLink } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";

type EventRow = {
  id: string;
  event_name: string | null;
  slug: string | null;
  status: string;
  organization_id: string | null;
  series_id: string | null;
  venue_name: string | null;
  address: string | null;
  google_maps_url: string | null;
  city: string | null;
  country: string | null;
  date: string | null;
  edition_number: number | null;
  parent_event_id: string | null;
  logo_id: string | null;
  poster_id: string | null;
  created_at?: string;
  updated_at?: string;
  logo?: {
    id: string;
    public_url: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
  poster?: {
    id: string;
    public_url: string;
    alt_text?: string;
    caption?: string;
    credit?: string;
    source_url?: string;
  } | null;
};

export function EventSheetManager() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { mutate } = useSWRConfig();

  const viewId = searchParams.get("view");
  const editId = (viewId?.startsWith("evt-") ? viewId : null) || searchParams.get("edit-event");
  const isAdding = searchParams.get("add-event") === "true";
  const isOpen = !!editId || isAdding;

  const [activeTab, setActiveTab] = useState<"details" | "battles">("details");
  const [initialData, setInitialData] = useState<EventRow | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [editName, setEditName] = useState("");
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);

  const closeSheet = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("view");
    params.delete("edit-event");
    params.delete("add-event");
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!isOpen) {
      setActiveTab("details");
      setInitialData(null);
      setEditName("");
      setEditLogoPreview(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (editId) {
      const fetchEvent = async () => {
        setIsLoading(true);
        const supabase = createClient();
        const { data, error } = await supabase
          .from("events")
          .select(`
            *,
            logo_image:logo_id (
              id,
              public_url,
              alt_text,
              caption,
              credit,
              source_url
            ),
            poster_image:poster_id (
              id,
              public_url,
              alt_text,
              caption,
              credit,
              source_url
            )
          `)
          .eq("id", editId)
          .single();

        if (data && !error) {
          setInitialData({
            ...data,
            logo: data.logo_image,
            poster: data.poster_image,
          });
          setEditName(data.event_name || "");
          setEditLogoPreview(data.logo_image?.public_url || null);
        }
        setIsLoading(false);
      };
      fetchEvent();
    }
  }, [editId]);

  const { data: eventBattles, isLoading: loadingBattles } = useSWR(
    editId && activeTab === "battles" ? ["event_battles", editId] : null,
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
        .eq("event_id", id);

      if (error) throw error;

      return (data || []).map((battle: any) => {
        const videoParts = Array.isArray(battle.battle_youtube_parts)
          ? [...battle.battle_youtube_parts].sort(
              (a: any, b: any) => (a.part_index || 0) - (b.part_index || 0),
            )
          : [];
        const primaryPart = videoParts[0] || null;
        const primaryVideo = primaryPart?.youtube_video
          ? Array.isArray(primaryPart.youtube_video)
            ? primaryPart.youtube_video[0]
            : primaryPart.youtube_video
          : null;

        return {
          id: battle.id,
          title: battle.slug
            ? battle.slug
                .split("-")
                .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
                .join(" ")
            : "Untitled Battle",
          status: battle.status,
          youtube_id: primaryVideo?.youtube_id || null,
          battle_format: battle.battle_format,
          battle_tags: (battle.battle_tags || [])
            .map((bt: any) => bt.tag?.name)
            .filter(Boolean),
          is_winner: !!battle.battle_participants?.find((p: any) => p.is_winner),
          participants: (battle.battle_participants || []).map((p: any) => ({
            billedAs:
              p.billed_as ||
              p.emcee?.stage_name ||
              p.emcee?.real_name ||
              "Unknown",
            teamSide: p.team_side || null,
            isWinner: !!p.is_winner,
          })),
        };
      });
    }
  );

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
                <SheetTitle className="text-zinc-100 mt-0">Add New Event</SheetTitle>
                <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600 uppercase">
                  Create an event record without leaving the table.
                </SheetDescription>
              </div>
            </SheetHeader>
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <EventForm
                mode="add"
                action={async (formData) => {
                  const res = await createEventAction(formData);
                  if (res.ok) {
                    mutate((key) => Array.isArray(key) && key[0] === "events");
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
            <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
              <div className="relative w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
                {isLoading ? (
                  <div className="flex h-full w-full items-center justify-center bg-zinc-900">
                    <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
                  </div>
                ) : editLogoPreview ? (
                  <Image
                    src={editLogoPreview}
                    alt={editName || "Event"}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase text-white"
                    style={{
                      backgroundColor: `hsl(${
                        (editName || "Event")
                          .split("")
                          .reduce((a, b) => a + b.charCodeAt(0), 0) % 360
                      }, 70%, 50%)`,
                    }}
                  >
                    {(editName || "Event").trim().charAt(0).toUpperCase() || "?"}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-zinc-100 mt-0 truncate pr-4">
                  {editName || "Event"}
                </SheetTitle>
                <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600 uppercase">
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
                  onClick={() => setActiveTab("battles")}
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none transition-colors ${
                    activeTab === "battles"
                      ? "bg-zinc-800 text-red-500"
                      : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                  }`}
                >
                  <Swords size={14} />
                  Battles
                </button>
              </div>
            </SheetHeader>

            <div className="flex-1 overflow-hidden">
              {isLoading ? (
                <div className="flex h-full items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-zinc-800" />
                </div>
              ) : activeTab === "details" ? (
                initialData && (
                  <EventForm
                    key={initialData.id}
                    mode="edit"
                    initialValues={{
                      id: initialData.id,
                      event_name: initialData.event_name || "",
                      slug: initialData.slug || "",
                      organization_id: initialData.organization_id || "",
                      series_id: initialData.series_id || "",
                      venue_name: initialData.venue_name || "",
                      address: initialData.address || "",
                      google_maps_url: initialData.google_maps_url || "",
                      city: initialData.city || "",
                      country: initialData.country || "Philippines",
                      date: initialData.date || "",
                      edition_number: initialData.edition_number || "",
                      parent_event_id: initialData.parent_event_id || "",
                      status: initialData.status,
                      logo: initialData.logo,
                      poster: initialData.poster,
                      updated_at: initialData.updated_at,
                    }}
                    action={async (formData) => {
                      const res = await updateEventAction(formData);
                      if (res.ok) {
                        mutate((key) => Array.isArray(key) && key[0] === "events");
                        // We don't close the sheet on edit usually
                      }
                      return res;
                    }}
                    onNameChange={setEditName}
                    onLogoChange={setEditLogoPreview}
                    onClose={closeSheet}
                  />
                )
              ) : (
                <div className="flex h-full flex-col overflow-hidden">
                  <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-6 py-2 shrink-0">
                    <h3 className="text-lg font-semibold text-zinc-100">
                      {eventBattles
                        ? `${eventBattles.length} Battles`
                        : "Battles"}
                    </h3>
                    {eventBattles && eventBattles.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {Object.entries(
                          eventBattles.reduce((acc: any, b: any) => {
                            const f = b.battle_format || "Unknown";
                            acc[f] = (acc[f] || 0) + 1;
                            return acc;
                          }, {}),
                        ).map(([f, c]) => (
                          <div
                            key={f as string}
                            className="flex items-center gap-1.5 rounded-sm border border-zinc-800 bg-zinc-900/80 px-1.5 py-[2px] shadow-sm"
                          >
                            <span className="text-[10px] font-bold text-zinc-300">
                              {c as number}
                            </span>
                            <span className="text-[9px] font-mono tracking-widest uppercase text-zinc-500">
                              {f as string}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
                    {loadingBattles ? (
                      <div className="space-y-3">
                        <Skeleton className="h-20 w-full bg-zinc-900/50" />
                        <Skeleton className="h-20 w-full bg-zinc-900/50" />
                        <Skeleton className="h-20 w-full bg-zinc-900/50" />
                      </div>
                    ) : eventBattles && eventBattles.length > 0 ? (
                      eventBattles.map((battle: any) => (
                        <div
                          key={battle.id}
                          className="flex overflow-hidden p-2 rounded-md border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800/50 transition-colors"
                        >
                          {battle.youtube_id ? (
                            <div className="h-16 w-28 shrink-0 relative rounded overflow-hidden mr-3 bg-zinc-950">
                              <Image
                                src={`https://img.youtube.com/vi/${battle.youtube_id}/mqdefault.jpg`}
                                alt={battle.title}
                                fill
                                className="object-cover opacity-80"
                              />
                            </div>
                          ) : (
                            <div className="h-16 w-28 shrink-0 relative rounded overflow-hidden mr-3 bg-zinc-800 flex items-center justify-center">
                              <Swords size={20} className="text-zinc-600" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-zinc-200">
                              {battle.participants?.length > 0 ? (
                                (() => {
                                  const teams = battle.participants.reduce(
                                    (acc: any, p: any) => {
                                      const side = p.teamSide || "unknown";
                                      if (!acc[side]) acc[side] = [];
                                      acc[side].push(p);
                                      return acc;
                                    },
                                    {},
                                  );
                                  const teamArray = Object.entries(teams);
                                  return (
                                    <>
                                      {teamArray.map(
                                        (
                                          [_, players]: [string, any],
                                          teamIdx: number,
                                        ) => (
                                          <span
                                            key={teamIdx}
                                            className="flex items-center gap-1.5"
                                          >
                                            {teamIdx > 0 && (
                                              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
                                                vs
                                              </span>
                                            )}
                                            {(players as any[]).map(
                                              (p: any, playerIdx: number) => (
                                                <span
                                                  key={`${teamIdx}-${playerIdx}`}
                                                  className="flex items-center gap-1.5"
                                                >
                                                  {playerIdx > 0 && (
                                                    <span className="text-xs font-bold tracking-widest text-zinc-600">
                                                      /
                                                    </span>
                                                  )}
                                                  <span className="text-sm font-semibold text-zinc-200 hover:text-red-400 hover:underline cursor-pointer transition-colors">
                                                    {p.billedAs || "Unknown"}
                                                  </span>
                                                </span>
                                              ),
                                            )}
                                          </span>
                                        ),
                                      )}
                                    </>
                                  );
                                })()
                              ) : (
                                <span className="text-sm font-semibold text-zinc-400">
                                  No participant labels
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1.5 mt-1">
                              {battle.battle_format && (
                                <span className="inline-flex items-center rounded border border-zinc-800 bg-zinc-900/80 px-2 py-0.5 text-[9px] font-bold text-zinc-400 uppercase tracking-wider">
                                  {battle.battle_format}
                                </span>
                              )}
                              {battle.battle_tags &&
                                Array.isArray(battle.battle_tags) &&
                                battle.battle_tags.map((tag: string) => (
                                  <span
                                    key={tag}
                                    className="inline-flex items-center rounded border border-zinc-800 bg-zinc-900/80 px-2 py-0.5 text-[9px] font-bold text-zinc-500 uppercase tracking-wider"
                                  >
                                    {tag}
                                  </span>
                                ))}
                            </div>
                          </div>
                          <div className="flex flex-col items-end justify-between ml-2 py-0.5">
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider border ${
                                battle.status === "published"
                                  ? "bg-green-500/5 text-green-500/80 border-green-500/20"
                                  : "bg-zinc-800/50 text-zinc-500 border-zinc-700/50"
                              }`}
                            >
                              {battle.status}
                            </span>
                            {battle.is_winner && (
                              <span className="text-[9px] text-yellow-500/80 font-bold uppercase tracking-widest flex items-center gap-1">
                                <Swords size={10} /> Winner
                              </span>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="rounded border border-zinc-800 bg-zinc-900/50 p-6 text-center text-sm text-zinc-500 mt-4">
                        No battles associated with this event yet.
                      </div>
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
