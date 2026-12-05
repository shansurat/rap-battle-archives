"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import Image from "next/image";
import { Check, ChevronDown, X } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { resolveEventOrganizers, formatOrganizersLabel } from "@/lib/utils/event-organizers";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type EventOption = {
  id: string;
  event_name: string;
  date: string | null;
  venue_name: string | null;
  logo_url?: string | null;
  logo_alt_text?: string | null;
  battle_count: number;
  child_event_count: number;
  parent_event_id: string | null;
  organization_name?: string | null;
};

type EventDropdownProps = {
  id?: string;
  value: string;
  onValueChange: (eventId: string) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  triggerClassName?: string;
  excludeEventId?: string;
  onDisabledChange?: (disabled: boolean) => void;
};

const formatCount = (count: number, singular: string, plural: string) => {
  return `${count} ${count === 1 ? singular : plural}`;
};

const DateMeta = ({ date }: { date: string }) => {
  return (
    <span className="shrink-0 text-[10px] font-normal text-neutral-500 font-mono">
      {new Date(date).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })}
    </span>
  );
};

const avatarColors = [
  "bg-white text-black/25 text-purple-100",
  "bg-orange-600/25 text-orange-100",
  "bg-amber-600/25 text-amber-100",
  "bg-emerald-600/25 text-emerald-100",
  "bg-cyan-600/25 text-cyan-100",
  "bg-blue-600/25 text-blue-100",
  "bg-violet-600/25 text-violet-100",
  "bg-fuchsia-600/25 text-fuchsia-100",
];

const getFallbackClasses = (seed: string) => {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return avatarColors[hash % avatarColors.length];
};

const getInitial = (name: string) => {
  return name.trim().charAt(0).toUpperCase() || "E";
};

export default function EventDropdown({
  id = "event_id",
  value,
  onValueChange,
  ariaInvalid,
  placeholder = "Select event",
  triggerClassName,
  excludeEventId,
  onDisabledChange,
}: EventDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const { data: allEventOptions = [], isLoading: loading } = useEventOptions();

  const eventOptions = useMemo(() => {
    if (excludeEventId) {
      return allEventOptions.filter((e) => e.id !== excludeEventId);
    }
    return allEventOptions;
  }, [allEventOptions, excludeEventId]);

  const isDisabled = loading || eventOptions.length === 0;

  useEffect(() => {
    onDisabledChange?.(isDisabled);
  }, [isDisabled, onDisabledChange]);

  const filteredEventOptions = useMemo(() => {
    const query = search.trim().toLowerCase();

    let filtered = eventOptions;
    if (query) {
      filtered = eventOptions.filter((event) =>
        event.event_name.toLowerCase().includes(query) ||
        (event.venue_name && event.venue_name.toLowerCase().includes(query)) ||
        (event.organization_name && event.organization_name.toLowerCase().includes(query))
      );
    }

    // Sort to put selected event first
    if (value) {
      return [...filtered].sort((a, b) => {
        if (a.id === value) return -1;
        if (b.id === value) return 1;
        return 0;
      });
    }

    return filtered;
  }, [eventOptions, search, value]);

  const visibleEventOptions = useMemo(
    () => filteredEventOptions.slice(0, 5),
    [filteredEventOptions],
  );

  const selectedEvent = eventOptions.find((event) => event.id === value) || null;

  // Removed redundant fetch as we are using SWR hook now

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          setSearch("");
          setHoveredId(null);
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={ariaInvalid}
          disabled={loading || eventOptions.length === 0}
          className={cn(
            "h-11 w-full justify-between border-neutral-800 bg-neutral-900 text-white hover:bg-neutral-800 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed",
            triggerClassName,
          )}
        >
          {selectedEvent ? (
            <span className="flex min-w-0 items-center gap-2 text-left">
              {selectedEvent.logo_url ? (
                <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-none bg-transparent">
                  <Image
                    src={selectedEvent.logo_url}
                    alt={selectedEvent.logo_alt_text || selectedEvent.event_name || "Event logo"}
                    fill
                    className="object-contain"
                  />
                </span>
              ) : (
                <span className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-none text-[8px] font-bold",
                  getFallbackClasses(selectedEvent.event_name)
                )}>
                  {getInitial(selectedEvent.event_name)}
                </span>
              )}
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{selectedEvent.event_name}</span>
                {selectedEvent.date ? (
                  <DateMeta date={selectedEvent.date} />
                ) : null}
              </span>
            </span>
          ) : (
            <span className="truncate text-neutral-400">
              {loading ? "Loading events..." : eventOptions.length === 0 ? "No available events" : placeholder}
            </span>
          )}
          <span className="ml-2 flex items-center gap-1">
            {value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selected event"
                className="inline-flex h-6 w-6 items-center justify-center rounded-none text-neutral-500 opacity-70 transition-colors hover:text-neutral-400"
                onClick={(e) => {
                  e.stopPropagation();
                  onValueChange("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    e.stopPropagation();
                    onValueChange("");
                  }
                }}
              >
                <X className="h-4 w-4" />
              </span>
            )}
            <ChevronDown className="h-4 w-4 shrink-0 text-neutral-500 opacity-70" />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="z-[130] w-[var(--radix-popper-anchor-width)] min-w-[var(--radix-popper-anchor-width)] p-0"
      >
        <Command
          key={value || "none"}
          defaultValue={selectedEvent?.event_name || ""}
          shouldFilter={false}
        >
          <CommandInput
            placeholder="Search event..."
            value={search}
            onValueChange={setSearch}
            className="h-11 border-0 px-0 ring-0 focus:outline-none focus-visible:outline-none"
          />
          <CommandList onMouseLeave={() => setHoveredId(null)}>
            <CommandEmpty>No event found.</CommandEmpty>
            <CommandGroup className="[&_[cmdk-group-items]]:space-y-1">
              {visibleEventOptions.map((event) => (
                <CommandItem
                  key={event.id}
                  value={event.event_name}
                  onMouseEnter={() => setHoveredId(event.id)}
                  className={cn(
                    "flex cursor-pointer transition-colors",
                    "data-[selected=true]:bg-transparent data-[selected=true]:text-neutral-100",
                    value === event.id || hoveredId === event.id
                      ? "!bg-neutral-800 !text-white"
                      : "text-neutral-100 hover:text-white",
                  )}
                  onSelect={() => {
                    onValueChange(event.id);
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <span className="flex min-w-0 items-start gap-2">
                      {event.logo_url ? (
                        <span className="relative mt-0.5 h-8 w-8 shrink-0 overflow-hidden rounded-none bg-transparent">
                          <Image
                            src={event.logo_url}
                            alt={event.logo_alt_text || event.event_name || "Event logo"}
                            fill
                            className="object-contain"
                          />
                        </span>
                      ) : (
                        <span className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-none text-[10px] font-bold",
                          getFallbackClasses(event.event_name)
                        )}>
                          {getInitial(event.event_name)}
                        </span>
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate">{event.event_name}</span>
                          {event.date ? (
                            <DateMeta date={event.date} />
                          ) : null}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-4 text-neutral-400">
                          {event.organization_name && (
                            <span>
                              {event.organization_name}
                            </span>
                          )}
                          {event.organization_name && <span>·</span>}
                          <span>{formatCount(event.battle_count, "battle", "battles")}</span>
                          {event.child_event_count > 0 && (
                            <>
                              <span>·</span>
                              <span>{formatCount(event.child_event_count, "sub-event", "sub-events")}</span>
                            </>
                          )}
                        </span>
                      </span>
                    </span>
                    {value === event.id && <Check className="mt-0.5 h-4 w-4 shrink-0" />}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export function useEventOptions() {
  const { data, error, isLoading, mutate } = useSWR(
    "dropdown-event-options",
    async () => {
      const supabase = createClient();
      
      const fetchEvents = async () => {
        const { data, error } = await supabase
          .from("events")
          .select(`
            id, 
            event_name, 
            date, 
            venue_name,
            parent_event_id,
            logo:images!events_logo_id_fkey(public_url, alt_text),
            organization:organizations!events_organization_id_fkey(name),
            event_organizations(organization_id, is_primary, sort_order, organization:organization_id(id, name))
          `)
          .order("date", { ascending: false, nullsFirst: false })
          .limit(10000);
        return { data, error };
      };

      const fetchAllBattles = async () => {
        const allBattles: any[] = [];
        let battlePage = 0;
        const pageSize = 1000;
        let hasMore = true;
        let hasError = false;

        while (hasMore) {
          const { data, error } = await supabase
            .from("battles")
            .select("id, event_id")
            .range(battlePage * pageSize, (battlePage + 1) * pageSize - 1);
            
          if (error) {
            hasError = true;
            break;
          }
          if (data) {
            allBattles.push(...data);
            if (data.length < pageSize) {
              hasMore = false;
            } else {
              battlePage++;
            }
          }
        }
        return { data: allBattles, error: hasError };
      };

      const [eventsRes, battlesRes] = await Promise.all([
        fetchEvents(),
        fetchAllBattles()
      ]);

      if (eventsRes.error || !eventsRes.data) {
        return [];
      }

      const battleCounts = new Map<string, number>();
      if (!battlesRes.error && battlesRes.data) {
        for (const battle of battlesRes.data) {
          if (battle.event_id) {
            battleCounts.set(
              battle.event_id,
              (battleCounts.get(battle.event_id) || 0) + 1,
            );
          }
        }
      }

      const childrenCounts = new Map<string, number>();
      for (const event of eventsRes.data) {
        if (event.parent_event_id) {
          childrenCounts.set(
            event.parent_event_id,
            (childrenCounts.get(event.parent_event_id) || 0) + 1,
          );
          
          const childBattleCount = battleCounts.get(event.id) || 0;
          if (childBattleCount > 0) {
            battleCounts.set(
              event.parent_event_id,
              (battleCounts.get(event.parent_event_id) || 0) + childBattleCount
            );
          }
        }
      }

      return eventsRes.data.map((event: any) => {
        const organizers = resolveEventOrganizers(event);
        const orgLabel =
          organizers.length > 0
            ? formatOrganizersLabel(organizers)
            : event.organization?.name || null;
        return {
          id: event.id,
          event_name: event.event_name,
          date: event.date,
          venue_name: event.venue_name,
          parent_event_id: event.parent_event_id,
          organization_name: orgLabel,
          logo_url: Array.isArray(event.logo)
            ? event.logo[0]?.public_url || null
            : event.logo?.public_url || null,
          logo_alt_text: Array.isArray(event.logo)
            ? event.logo[0]?.alt_text || null
            : event.logo?.alt_text || null,
          battle_count: battleCounts.get(event.id) || 0,
          child_event_count: childrenCounts.get(event.id) || 0,
        };
      }) as EventOption[];
    },
    { revalidateOnFocus: false, dedupingInterval: 300000 }
  );

  useEffect(() => {
    const supabase = createClient();
    console.log("Realtime: Initializing dropdown-event-options subscription...");
    
    const channel = supabase
      .channel(`dropdown-event-options-realtime-${Math.random()}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "events" },
        (payload) => {
          console.log("Realtime: Event table change received in dropdown:", payload);
          mutate();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "event_organizations" },
        () => {
          mutate();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "battles" },
        (payload) => {
          console.log("Realtime: Battle table change received in dropdown:", payload);
          mutate();
        }
      )
      .subscribe((status, err) => {
        console.log(`Realtime: Dropdown subscription status: ${status}`, err || "");
      });

    return () => {
      console.log("Realtime: Cleaning up dropdown-event-options subscription...");
      supabase.removeChannel(channel);
    };
  }, [mutate]);

  return { data: data || [], error, isLoading };
}
