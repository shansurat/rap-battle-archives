"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback, useMemo } from "react";
import useSWR, { useSWRConfig } from "swr";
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
import EventForm from "@/components/admin/forms/event-form";
import { createEventAction, updateEventAction } from "@/app/admin/events/actions";
import { Swords, Loader2, FileText, ExternalLink, Calendar, MapPin, Youtube, Trophy, Link2Off, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import { useLeagueOptions } from "@/components/admin/fields/organization-dropdown";
import { useSeriesOptions } from "@/components/admin/fields/event-series-dropdown";
import { useEventOptions } from "@/components/admin/fields/event-dropdown";
import { cn } from "@/lib/utils";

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
  organization?: {
    id: string;
    name: string | null;
    slug: string | null;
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

  const { isLoading: loadingLeagues } = useLeagueOptions();
  const { isLoading: loadingSeries } = useSeriesOptions();
  const { isLoading: loadingEvents } = useEventOptions();

  const [activeTab, setActiveTab] = useState<"details" | "battles">("details");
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
          )
        `)
        .eq("id", id)
        .single();

      if (error) throw error;
      return data;
    }
  );

  const isLoading = isEventLoading || loadingLeagues || loadingSeries || loadingEvents;
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);

  // Pagination for battles
  const [battlePage, setBattlePage] = useState(1);
  const [battlePageSize, setBattlePageSize] = useState(50);

  // Battle search state and hooks
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 250);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const { data: searchResults = [], isLoading: loadingSearch } = useSWR(
    debouncedSearch ? ["battle-search", debouncedSearch] : null,
    async ([, q]) => {
      const supabase = createClient();
      
      const [slugsRes, partsRes] = await Promise.all([
        supabase
          .from("battles")
          .select(`
            id,
            slug,
            event_id,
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
              event_id,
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
        return {
          id: battle.id,
          title: displayTitle,
          slug: battle.slug,
          event_id: battle.event_id
        };
      });
    }
  );

  const handleAddBattle = async (battleId: string) => {
    if (!editId) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("battles")
      .update({ event_id: editId })
      .eq("id", battleId);

    if (!error) {
      mutate(["event_battles", editId]);
      mutate("admin-events");
      mutate("dropdown-event-options");
    }
  };

  const handleRemoveBattle = async (battleId: string) => {
    if (!editId) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("battles")
      .update({ event_id: null })
      .eq("id", battleId);

    if (!error) {
      mutate(["event_battles", editId]);
      mutate("admin-events");
      mutate("dropdown-event-options");
    }
  };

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
      setEditSlug("");
      setEditLogoPreview(null);
      setBattlePage(1);
    }
  }, [isOpen]);

  useEffect(() => {
    if (eventDetails) {
      setInitialData({
        ...eventDetails,
        logo: eventDetails.logo_image,
        poster: eventDetails.poster_image,
        organization: Array.isArray(eventDetails.organization) 
          ? eventDetails.organization[0] 
          : eventDetails.organization,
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

        const participants = (battle.battle_participants || []).map((p: any) => ({
          billedAs: p.billed_as || p.emcee?.stage_name || p.emcee?.real_name || "Unknown",
          teamSide: p.team_side || null,
          isWinner: !!p.is_winner,
        }));

        let displayTitle = battle.slug || "Untitled Battle";
        if (participants.length > 0) {
           const sides = Array.from(new Set(participants.map((p: any) => p.teamSide))).sort();
           const sideStrings = sides.map(side => 
             participants.filter((p: any) => p.teamSide === side).map((p: any) => p.billedAs).join(" / ")
           );
           displayTitle = sideStrings.join(" vs ") || displayTitle;
        }

        return {
          id: battle.id,
          title: displayTitle,
          status: battle.status,
          youtube_id: primaryVideo?.youtube_id || null,
          match_format: battle.match_format,
          battle_tags: (battle.battle_tags || []).map((bt: any) => bt.tag?.name).filter(Boolean),
          is_winner: !!participants.find((p: any) => p.isWinner),
          participants,
        };
      });
    }
  );

  const paginatedBattles = useMemo(() => {
    if (!eventBattles) return [];
    const start = (battlePage - 1) * battlePageSize;
    return eventBattles.slice(start, start + battlePageSize);
  }, [eventBattles, battlePage, battlePageSize]);

  const totalBattlePages = eventBattles ? Math.ceil(eventBattles.length / battlePageSize) : 1;

  const handleAction = async (formData: FormData) => {
    if (editId) {
      formData.set("event_id", editId);
    }
    const result = editId 
      ? await updateEventAction(formData)
      : await createEventAction(formData);

    if (result.ok) {
      mutate("admin-events");
      if (editId) {
        mutate(["admin-event-detail", editId]);
      } else {
        closeSheet();
      }
    }
    return result;
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeSheet()}>
      <SheetContent
        side="right"
        className="h-dvh !w-[min(96vw,960px)] !max-w-none border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 gap-0 flex flex-col"
      >
        <div className="flex flex-col border-b border-zinc-800 shrink-0">
          <SheetHeader 
            className="px-6 py-4 border-none items-center"
            right={
              !isAdding && initialData?.slug && (
                <Link
                  href={`/events/${initialData.slug}`}
                  target="_blank"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full opacity-40 transition-all hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-red-400"
                  title="View public event page"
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
                <SheetTitle className="text-zinc-100 mt-0 truncate text-xl font-bold tracking-tight">
                  {isAdding ? "New Event" : (editName || "Edit Event")}
                </SheetTitle>
                <div className="flex items-center gap-2 mt-0.5 min-w-0">
                  <SheetDescription className="text-zinc-400 truncate text-[10px] font-mono tracking-widest">
                    {isAdding ? "Create a new event record." : (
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
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest transition-all ${activeTab === "details" ? "bg-zinc-900/50 text-red-500 border-b-2 border-b-red-500" : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900"}`}
              >
                <FileText size={14} className={activeTab === "details" ? "text-red-500" : "text-zinc-600"} />
                Details
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("battles")}
                onMouseDown={(e) => e.preventDefault()}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-zinc-800 transition-all ${activeTab === "battles" ? "bg-zinc-900/50 text-red-500 border-b-2 border-b-red-500" : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900"}`}
              >
                <Swords size={14} className={activeTab === "battles" ? "text-red-500" : "text-zinc-600"} />
                Battles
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
                    <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
                    <p className="text-sm text-zinc-500">Loading event details...</p>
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
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-900 shrink-0">
                    <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">
                      Battles in this Event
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
                                {searchResults.map((battle) => {
                                  const isAlreadyLinked = battle.event_id === editId;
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
                                      ) : battle.event_id ? (
                                        <span className="text-[9px] uppercase tracking-wider text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded shrink-0 leading-none">Other Event</span>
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
                  ) : eventBattles && eventBattles.length > 0 ? (
                    paginatedBattles.map((battle: any) => (
                      <div
                        key={battle.id}
                        className="flex items-center p-3 rounded-lg border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800 transition-colors"
                      >
                        <div className="relative w-16 h-10 rounded border border-zinc-700 bg-zinc-950 overflow-hidden shrink-0 mr-3">
                          {battle.youtube_id ? (
                            <Image
                              src={`https://img.youtube.com/vi/${battle.youtube_id}/mqdefault.jpg`}
                              alt={battle.title}
                              fill
                              className="object-cover opacity-80"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-600 bg-zinc-900">
                              <Swords size={16} />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-semibold text-zinc-100 truncate">
                            {battle.title}
                          </h4>
                          <div className="flex items-center gap-2 mt-0.5">
                            {battle.match_format && (
                              <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-wider border border-zinc-800 bg-zinc-900 px-1 rounded">
                                {battle.match_format}
                              </span>
                            )}
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-widest ${battle.status === "published"
                                  ? "bg-green-950/30 text-green-500 border border-green-900/50"
                                  : "bg-zinc-800 text-zinc-500 border border-zinc-700"
                                }`}
                            >
                              {battle.status}
                            </span>
                          </div>
                        </div>
                        
                        <button
                          type="button"
                          onClick={() => handleRemoveBattle(battle.id)}
                          className="ml-3 p-2 text-zinc-500 hover:text-red-500 hover:bg-zinc-950/50 rounded transition-all active:scale-95"
                          title="Remove battle from this event"
                        >
                          <Link2Off size={14} />
                        </button>

                        <Link
                          href={`/admin/battles?view=${battle.id}`}
                          className="ml-1 p-2 text-zinc-500 hover:text-white"
                          title="View battle details"
                        >
                          <ExternalLink size={14} />
                        </Link>
                      </div>
                    ))
                  ) : (
                    <div className="py-12 text-center text-zinc-500">No battles found for this event.</div>
                  )}
               </div>
               {eventBattles && eventBattles.length > 0 && (
                 <div className="shrink-0 border-t border-zinc-800 bg-zinc-950/50">
                    <AdminTableFooter
                      page={battlePage}
                      totalPages={totalBattlePages}
                      pageSize={battlePageSize}
                      pageSizeOptions={[50, 100, 200]}
                      totalItems={eventBattles.length}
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
