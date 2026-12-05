"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback, useMemo } from "react";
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
import { Swords, Loader2, FileText, ExternalLink, Calendar, MapPin, SquarePlay, Trophy, Link2Off, CornerDownRight } from "@/components/ui/icons";
import Image from "next/image";
import Link from "next/link";
import { LoadingState } from "@/components/ui/loading-state";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import { useLeagueOptions } from "@/components/admin/fields/organization-dropdown";
import { useSeriesOptions } from "@/components/admin/fields/event-series-dropdown";
import { useEventOptions } from "@/components/admin/fields/event-dropdown";
import { BattleListCard } from "@/components/admin/battle-list-card";
import { BattleLinkPopover } from "@/components/admin/battle-link-popover";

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
  year: number | null;

  parent_event_id: string | null;
  logo_id: string | null;
  poster_id: string | null;
  description?: string | null;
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
  organization?: {
    id: string;
    name: string | null;
    slug: string | null;
  } | null;
  event_organizations?: Array<{
    organization_id: string;
    is_primary: boolean;
    sort_order: number;
    organization?: {
      id: string;
      name: string | null;
      slug: string | null;
    } | null;
  }>;
  parent_event?: {
    id: string;
    name: string | null;
    slug: string | null;
  } | null;
};

type SubEventItem = {
  id: string;
  event_name: string | null;
  slug: string | null;
  date: string | null;
  year: number | null;
  status: string;
};

const formatHumanReadableDate = (value: string | null | undefined) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export function EventSheetManager() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { mutate } = useSWRConfig();

  const viewId = searchParams.get("view");
  const editId = (viewId?.startsWith("evt-") ? viewId : (pathname.startsWith("/admin/events") ? viewId : null)) || searchParams.get("edit-event");
  const isAdding = searchParams.get("add-event") === "true";
  const isOpen = !!editId || isAdding;

  // Optimistic open state for instant closing response
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    setSheetOpen(isOpen);
  }, [isOpen]);

  const { isLoading: loadingLeagues } = useLeagueOptions();
  const { isLoading: loadingSeries } = useSeriesOptions();
  const { isLoading: loadingEvents } = useEventOptions();

  const [activeTab, setActiveTab] = useState<"details" | "battles">("details");
  const [selectedSubEventId, setSelectedSubEventId] = useState<string>("all");
  const [initialData, setInitialData] = useState<EventRow | null>(null);

  const { data: eventDetails, isLoading: isEventLoading } = useSWR(
    editId ? ["admin-event-detail", editId] : null,
    async ([, id]) => {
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
          ),
          organization:organizations!events_organization_id_fkey(
            id,
            name,
            slug
          ),
          event_organizations(
            organization_id,
            is_primary,
            sort_order,
            organization:organizations(
              id,
              name,
              slug
            )
          ),
          parent_event:parent_event_id (
            id,
            event_name,
            slug
          )
        `)
        .eq("id", id)
        .single();

      if (error) throw error;
      return data;
    }
  );

  // Sub-events query (if this event has child events)
  const { data: subEvents = [] } = useSWR<SubEventItem[]>(
    editId ? ["event_sub_events", editId] : null,
    async ([, parentId]) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("events")
        .select("id, event_name, slug, date, year, status")
        .eq("parent_event_id", parentId)
        .order("date", { ascending: true });

      if (error) throw error;
      return (data || []) as SubEventItem[];
    }
  );

  const allEventIds = useMemo(() => {
    if (!editId) return [];
    return [editId, ...subEvents.map((s) => s.id)];
  }, [editId, subEvents]);

  const isLoading = isEventLoading || loadingLeagues || loadingSeries || loadingEvents || (!!editId && !initialData);
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);

  // Pagination for battles
  const [battlePage, setBattlePage] = useState(1);
  const [battlePageSize, setBattlePageSize] = useState(50);

  // Reset day selection when active event changes
  useEffect(() => {
    setSelectedSubEventId("all");
    setBattlePage(1);
  }, [editId]);

  const closeSheet = useCallback(() => {
    setSheetOpen(false);
    const params = new URLSearchParams(searchParams.toString());
    const currentView = params.get("view");
    if (currentView?.startsWith("evt-") || pathname === "/admin/events") {
      params.delete("view");
    }
    params.delete("edit-event");
    params.delete("add-event");
    const query = params.toString();
    router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }, [pathname, router, searchParams]);

  const openEventSheet = useCallback((targetId: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("add-event");
    params.delete("edit-event");
    params.set("view", targetId);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [pathname, router, searchParams]);

  // Defer heavy state cleanup until after the 350ms slide-out animation finishes
  useEffect(() => {
    if (!sheetOpen && !isOpen) {
      const timer = setTimeout(() => {
        setActiveTab("details");
        setInitialData(null);
        setEditName("");
        setEditSlug("");
        setEditLogoPreview(null);
        setBattlePage(1);
        setSelectedSubEventId("all");
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [sheetOpen, isOpen]);

  useEffect(() => {
    if (eventDetails) {
      const parent = Array.isArray(eventDetails.parent_event)
        ? eventDetails.parent_event[0]
        : eventDetails.parent_event;

      setInitialData({
        ...eventDetails,
        logo: eventDetails.logo_image,
        poster: eventDetails.poster_image,
        organization: Array.isArray(eventDetails.organization) 
          ? eventDetails.organization[0] 
          : eventDetails.organization,
        parent_event: parent ? {
          id: parent.id,
          name: parent.event_name,
          slug: parent.slug,
        } : null,
      });
      setEditName(eventDetails.event_name || "");
      setEditSlug(eventDetails.slug || "");
      setEditLogoPreview(eventDetails.logo_image?.public_url || null);
    } else {
      setInitialData(null);
      setEditName("");
      setEditSlug("");
      setEditLogoPreview(null);
    }
  }, [eventDetails]);

  // Fetch battles for both the main event and any sub-events
  const { data: eventBattles, isLoading: loadingBattles } = useSWR(
    editId && activeTab === "battles" && allEventIds.length > 0
      ? ["event_battles_family", editId, allEventIds.join(",")]
      : null,
    async () => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("battles")
        .select(`
          id,
          event_id,
          slug,
          status,
          match_format,
          winner,
          event:event_id (
            id,
            event_name,
            date
          ),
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
          )
        `)
        .in("event_id", allEventIds);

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

        const participants = (battle.battle_participants || []).map((p: any) => ({
          billedAs: p.billed_as || p.emcee?.stage_name || p.emcee?.real_name || "Unknown",
          teamSide: p.team_side || null,
          isWinner: Array.isArray(battle.winner) ? battle.winner.includes(p.team_side) : false,
        }));

        let displayTitle = battle.slug || "Untitled Battle";
        if (participants.length > 0) {
           const sides = Array.from(new Set(participants.map((p: any) => p.teamSide))).sort();
           const sideStrings = sides.map(side => 
             participants.filter((p: any) => p.teamSide === side).map((p: any) => p.billedAs).join(" / ")
           );
           displayTitle = sideStrings.join(" vs ") || displayTitle;
        }

        const ev = Array.isArray(battle.event) ? battle.event[0] : battle.event;

        return {
          id: battle.id,
          event_id: battle.event_id,
          event_name: ev?.event_name || null,
          event_date: ev?.date || null,
          title: displayTitle,
          status: battle.status,
          youtube_id: primaryVideo?.youtube_id || null,
          match_format: battle.match_format,
          battle_tags: (battle.battle_tags || []).map((bt: any) => bt.tag?.name).filter(Boolean),
          is_winner: Array.isArray(battle.winner) && battle.winner.length > 0 && !battle.winner.includes('Draw'),
          participants,
        };
      });
    }
  );

  const subEventCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: eventBattles?.length || 0,
      main: 0,
    };
    subEvents.forEach((s) => {
      counts[s.id] = 0;
    });
    if (eventBattles) {
      eventBattles.forEach((b: any) => {
        if (b.event_id === editId) {
          counts.main = (counts.main || 0) + 1;
        }
        if (b.event_id && counts[b.event_id] !== undefined) {
          counts[b.event_id] = (counts[b.event_id] || 0) + 1;
        }
      });
    }
    return counts;
  }, [eventBattles, editId, subEvents]);

  const filteredBattles = useMemo(() => {
    if (!eventBattles) return [];
    if (selectedSubEventId === "all") return eventBattles;
    if (selectedSubEventId === "main") return eventBattles.filter((b: any) => b.event_id === editId);
    return eventBattles.filter((b: any) => b.event_id === selectedSubEventId);
  }, [eventBattles, selectedSubEventId, editId]);

  const paginatedBattles = useMemo(() => {
    const start = (battlePage - 1) * battlePageSize;
    return filteredBattles.slice(start, start + battlePageSize);
  }, [filteredBattles, battlePage, battlePageSize]);

  const totalBattlePages = Math.max(1, Math.ceil(filteredBattles.length / battlePageSize));

  const handleAddBattle = async (battleId: string) => {
    const targetEventId = (selectedSubEventId === "all" || selectedSubEventId === "main") ? editId : selectedSubEventId;
    if (!targetEventId) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("battles")
      .update({ event_id: targetEventId })
      .eq("id", battleId);

    if (!error) {
      mutate(["event_battles_family", editId, allEventIds.join(",")]);
      mutate(["event_battles", targetEventId]);
      mutate("admin-events");
      mutate("dropdown-event-options");
    }
  };

  const handleRemoveBattle = async (battleId: string) => {
    const supabase = createClient();
    const { error } = await supabase
      .from("battles")
      .update({ event_id: null })
      .eq("id", battleId);

    if (!error) {
      mutate(["event_battles_family", editId, allEventIds.join(",")]);
      if (editId) mutate(["event_battles", editId]);
      mutate("admin-events");
      mutate("dropdown-event-options");
    }
  };

  const handleAction = async (formData: FormData) => {
    if (editId) {
      formData.set("event_id", editId);
    }
    const result = editId 
      ? await updateEventAction(formData)
      : await createEventAction(formData);

    if (result.ok) {
      mutate("admin-events");
      mutate("dropdown-event-options");
      mutate("dropdown-league-options");
      mutate("admin-organizations");
      if (editId) {
        mutate(["admin-event-detail", editId]);
      } else if (result.id) {
        // Navigate to view the newly created event instead of closing
        const params = new URLSearchParams(searchParams.toString());
        params.delete("add-event");
        params.set("view", result.id);
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      } else {
        closeSheet();
      }
    }
    return result;
  };

  const activeSubEvent = useMemo(() => {
    if (selectedSubEventId === "all" || selectedSubEventId === "main") return null;
    return subEvents.find((s) => s.id === selectedSubEventId) || null;
  }, [subEvents, selectedSubEventId]);

  return (
    <Sheet open={sheetOpen} onOpenChange={(open) => !open && closeSheet()}>
      <SheetContent
        side="right"
        className="h-dvh !w-[min(96vw,960px)] !max-w-none border-l border-neutral-800 bg-black p-0 text-neutral-100 gap-0 flex flex-col"
      >
        <div className="flex flex-col border-b border-neutral-800 shrink-0">
          <SheetHeader 
            className="px-6 py-4 border-none items-center"
            right={
              !isAdding && initialData?.slug && (
                <Link
                  href={`/events/${initialData.slug}`}
                  target="_blank"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-white"
                  title="View public event page"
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
                  <Image src={editLogoPreview} alt={editName || "Event"} fill className="object-cover" />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center text-lg font-bold uppercase text-white"
                    style={{
                      backgroundColor: editName 
                        ? `hsl(${Math.abs(editName.split("").reduce((a: number, b: string) => a + b.charCodeAt(0), 0)) % 360}, 65%, 45%)`
                        : "#27272a",
                    }}
                  >
                    {(editName || "E").charAt(0)}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-neutral-100 mt-0 truncate text-xl font-bold tracking-tight">
                  {isAdding ? "New Event" : (editName || "Edit Event")}
                </SheetTitle>
                <div className="flex flex-col gap-1 mt-0.5 min-w-0">
                  <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-widest">
                    {isAdding ? "Create a new event record." : (
                      <span className="flex items-center gap-2">
                        <span>{editSlug || initialData?.slug || "NO SLUG"}</span>
                        <span className="text-neutral-700 font-bold">•</span>
                        <span>{editId}</span>
                      </span>
                    )}
                  </SheetDescription>
                  {initialData?.parent_event && (
                    <button
                      type="button"
                      onClick={() => openEventSheet(initialData.parent_event!.id)}
                      className="inline-flex items-center gap-1.5 self-start px-2 py-0.5 text-[10px] font-medium bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-700 transition-colors text-left"
                    >
                      <CornerDownRight size={11} className="text-neutral-400 shrink-0" />
                      <span>Sub-event of:</span>
                      <span className="font-semibold text-white underline decoration-neutral-500 underline-offset-2">
                        {initialData.parent_event.name || initialData.parent_event.slug || "Parent Event"}
                      </span>
                    </button>
                  )}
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
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest transition-all ${activeTab === "details" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <FileText size={14} className={activeTab === "details" ? "text-neutral-300" : "text-neutral-600"} />
                Details
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("battles")}
                onMouseDown={(e) => e.preventDefault()}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 transition-all ${activeTab === "battles" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <Swords size={14} className={activeTab === "battles" ? "text-neutral-300" : "text-neutral-600"} />
                Battles
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-hidden">
          {activeTab === "details" && (
            <div className="h-full overflow-hidden">
              {isLoading ? (
                <div className="p-8 flex items-center justify-center h-full">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 text-neutral-300 animate-spin" />
                    <p className="text-sm text-neutral-500">Loading event details...</p>
                  </div>
                </div>
              ) : (
                <EventForm
                  key={editId || "add"}
                  mode={isAdding ? "add" : "edit"}
                  initialValues={initialData ? {
                    id: initialData.id,
                    event_name: initialData.event_name || "",
                    slug: initialData.slug || "",
                    organization_id: initialData.organization_id || "",
                    organizers:
                      initialData.event_organizations && initialData.event_organizations.length > 0
                        ? [...initialData.event_organizations]
                            .sort((a, b) => a.sort_order - b.sort_order)
                            .map((eo) => ({
                              organization_id: eo.organization_id,
                              is_primary: Boolean(eo.is_primary),
                              sort_order: eo.sort_order ?? 0,
                            }))
                        : initialData.organization_id
                          ? [
                              {
                                organization_id: initialData.organization_id,
                                is_primary: true,
                                sort_order: 0,
                              },
                            ]
                          : [],
                    series_id: initialData.series_id || "",
                    venue_name: initialData.venue_name || "",
                    address: initialData.address || "",
                    google_maps_url: initialData.google_maps_url || "",
                    city: initialData.city || "",
                    country: initialData.country || "Philippines",
                    date: initialData.date || "",
                    year: initialData.year ?? undefined,

                    parent_event_id: initialData.parent_event_id || "",
                    status: initialData.status,
                    logo: initialData.logo,
                    poster: initialData.poster,
                    updated_at: initialData.updated_at,
                    description: initialData.description || "",
                  } : {}}
                  action={handleAction}
                  onNameChange={setEditName}
                  onSlugChange={setEditSlug}
                  onLogoChange={setEditLogoPreview}
                  onClose={closeSheet}
                />
              )}
            </div>
          )}

          {activeTab === "battles" && (
            <div className="flex flex-col h-full overflow-hidden">
               <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-950 shrink-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-black uppercase tracking-widest text-neutral-400">
                        Battles
                      </h3>
                      {subEvents.length > 0 && selectedSubEventId !== "all" && (
                        <span className="text-[10px] text-neutral-500 font-mono">
                          ({selectedSubEventId === "main" ? "Main Event" : (activeSubEvent?.event_name || "Sub-event")})
                        </span>
                      )}
                    </div>
                    
                    <BattleLinkPopover
                      entityId={(selectedSubEventId === "all" || selectedSubEventId === "main") ? editId! : selectedSubEventId}
                      mode="event"
                      onLink={handleAddBattle}
                    />
                  </div>

                  {subEvents.length > 0 && (
                    <div className="flex flex-col gap-2 pb-1 border-b border-neutral-900">
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                        <button
                          type="button"
                          onClick={() => { setSelectedSubEventId("all"); setBattlePage(1); }}
                          className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 shrink-0 ${
                            selectedSubEventId === "all"
                              ? "bg-neutral-100 text-black shadow-sm"
                              : "bg-neutral-900 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 border border-neutral-800"
                          }`}
                        >
                          <span>All Days</span>
                          <span className={`px-1.5 py-0.2 text-[10px] font-mono ${selectedSubEventId === "all" ? "bg-black text-white" : "bg-neutral-800 text-neutral-400"}`}>
                            {subEventCounts.all}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => { setSelectedSubEventId("main"); setBattlePage(1); }}
                          className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 shrink-0 ${
                            selectedSubEventId === "main"
                              ? "bg-neutral-100 text-black shadow-sm"
                              : "bg-neutral-900 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 border border-neutral-800"
                          }`}
                        >
                          <span>Main Event</span>
                          <span className={`px-1.5 py-0.2 text-[10px] font-mono ${selectedSubEventId === "main" ? "bg-black text-white" : "bg-neutral-800 text-neutral-400"}`}>
                            {subEventCounts.main || 0}
                          </span>
                        </button>

                        {subEvents.map((sub, idx) => {
                          const count = subEventCounts[sub.id] || 0;
                          const isSelected = selectedSubEventId === sub.id;
                          const displayName = sub.event_name || `Day ${idx + 1}`;
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => { setSelectedSubEventId(sub.id); setBattlePage(1); }}
                              className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 shrink-0 ${
                                isSelected
                                  ? "bg-neutral-100 text-black shadow-sm"
                                  : "bg-neutral-900 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 border border-neutral-800"
                              }`}
                            >
                              <span>{displayName}</span>
                              <span className={`px-1.5 py-0.2 text-[10px] font-mono ${isSelected ? "bg-black text-white" : "bg-neutral-800 text-neutral-400"}`}>
                                {count}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {activeSubEvent && (
                        <div className="flex items-center justify-between p-2.5 bg-neutral-950 border border-neutral-800 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <Calendar size={13} className="text-neutral-500 shrink-0" />
                            <span className="font-semibold text-neutral-200 truncate">{activeSubEvent.event_name}</span>
                            {activeSubEvent.date && (
                              <span className="text-neutral-400 text-[11px] font-mono shrink-0">
                                ({formatHumanReadableDate(activeSubEvent.date)})
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => openEventSheet(activeSubEvent.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-700 transition-colors shrink-0"
                          >
                            <span>Open Sub-event Sheet</span>
                            <ExternalLink size={12} />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {loadingBattles ? (
                    <div className="space-y-3">
                      <LoadingState message="Loading Data..." />
                    </div>
                  ) : filteredBattles && filteredBattles.length > 0 ? (
                    paginatedBattles.map((battle: any) => (
                      <BattleListCard
                        key={battle.id}
                        battle={{
                          ...battle,
                          stage: battle.event_id !== editId && battle.event_name ? battle.event_name : battle.stage,
                        }}
                        onUnlink={() => handleRemoveBattle(battle.id)}
                        viewHref={`?${new URLSearchParams({ ...Object.fromEntries(searchParams.entries()), "edit-battle": battle.id }).toString()}`}
                      />
                    ))
                  ) : (
                    <div className="py-12 text-center text-neutral-500">
                      {selectedSubEventId === "all"
                        ? "No battles found for this event family."
                        : "No battles found for this day."}
                    </div>
                  )}
               </div>
               {filteredBattles && filteredBattles.length > 0 && (
                 <div className="shrink-0 border-t border-neutral-800 bg-black/50">
                    <AdminTableFooter
                      page={battlePage}
                      totalPages={totalBattlePages}
                      pageSize={battlePageSize}
                      pageSizeOptions={[50, 100, 200]}
                      totalItems={filteredBattles.length}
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
      </SheetContent>
    </Sheet>
  );
}
