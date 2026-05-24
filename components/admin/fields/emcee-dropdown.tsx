"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import Image from "next/image";
import { Check, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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

export type EmceeOption = {
  id: string;
  stage_name: string | null;
  real_name: string | null;
  avatar_url?: string | null;
  avatar_alt_text?: string | null;
  battle_count: number;
  organization_count: number;
  crew_count: number;
};

type EmceeDropdownProps = {
  id?: string;
  value: string;
  onValueChange: (emceeId: string) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  disabled?: boolean;
  triggerClassName?: string;
  onDisabledChange?: (disabled: boolean) => void;
  options?: EmceeOption[];
  loading?: boolean;
};

const formatCount = (count: number, singular: string, plural: string) => {
  return `${count} ${count === 1 ? singular : plural}`;
};

const emceeDisplayName = (emcee: { stage_name: string | null; real_name: string | null }) => {
  if (emcee.stage_name && emcee.real_name) {
    return `${emcee.stage_name} (${emcee.real_name})`;
  }
  return emcee.stage_name || emcee.real_name || "Unknown emcee";
};

const avatarColors = [
  "bg-red-600/25 text-red-100",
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

export default function EmceeDropdown({
  id = "emcee_id",
  value,
  onValueChange,
  ariaInvalid,
  placeholder = "Select emcee",
  disabled = false,
  triggerClassName,
  onDisabledChange,
  options,
  loading: externalLoading,
}: EmceeDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { data: internalEmceeOptions = [], isLoading: internalLoading } = useEmceeOptions(options ? false : true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const emceeOptions = options || internalEmceeOptions;
  const loading = externalLoading !== undefined ? externalLoading : internalLoading;

  const isDisabled = disabled || loading || emceeOptions.length === 0;

  useEffect(() => {
    onDisabledChange?.(isDisabled);
  }, [isDisabled, onDisabledChange]);

  const filteredEmceeOptions = useMemo(() => {
    const query = search.trim().toLowerCase();

    let filtered = emceeOptions;
    if (query) {
      filtered = emceeOptions.filter((emcee) =>
        (emcee.stage_name || "").toLowerCase().includes(query) ||
        (emcee.real_name || "").toLowerCase().includes(query)
      );
    }

    // Sort to put selected emcee first
    if (value) {
      return [...filtered].sort((a, b) => {
        if (a.id === value) return -1;
        if (b.id === value) return 1;
        return 0;
      });
    }

    return filtered;
  }, [emceeOptions, search, value]);

  const visibleEmceeOptions = useMemo(
    () => filteredEmceeOptions.slice(0, 5),
    [filteredEmceeOptions],
  );

  const selectedEmcee = emceeOptions.find((emcee) => emcee.id === value) || null;

  // Removed redundant fetch as we are using SWR hook now

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          setSearch("");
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
          disabled={isDisabled}
          className={cn(
            "h-11 w-full justify-between border-zinc-800 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-60",
            triggerClassName,
          )}
        >
          {selectedEmcee ? (
            <span className="flex min-w-0 items-center gap-2 text-left">
              {selectedEmcee.avatar_url ? (
                <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-full bg-transparent">
                  <Image
                    src={selectedEmcee.avatar_url}
                    alt={selectedEmcee.avatar_alt_text || emceeDisplayName(selectedEmcee)}
                    fill
                    className="object-contain"
                  />
                </span>
              ) : (
                <span className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[8px] font-bold",
                  getFallbackClasses(selectedEmcee.stage_name || selectedEmcee.real_name || selectedEmcee.id)
                )}>
                  {getInitial(selectedEmcee.stage_name || selectedEmcee.real_name || "E")}
                </span>
              )}
              <span className="truncate">{emceeDisplayName(selectedEmcee)}</span>
            </span>
          ) : (
            <span className="truncate text-zinc-400">
              {loading ? "Loading emcees..." : placeholder}
            </span>
          )}
          <span className="ml-2 flex items-center gap-1">
            {value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selected emcee"
                className="inline-flex h-6 w-6 items-center justify-center rounded-sm text-zinc-500 opacity-70 transition-colors hover:text-zinc-400"
                onClick={(event) => {
                  event.stopPropagation();
                  onValueChange("");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    event.stopPropagation();
                    onValueChange("");
                  }
                }}
              >
                <X className="h-4 w-4" />
              </span>
            )}
            <ChevronDown className="h-4 w-4 shrink-0 text-zinc-500 opacity-70" />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="z-[130] w-[var(--radix-popper-anchor-width)] min-w-[var(--radix-popper-anchor-width)] p-0"
      >
        <Command
          key={value || "none"}
          defaultValue={selectedEmcee ? emceeDisplayName(selectedEmcee) : ""}
          shouldFilter={false}
        >
          <CommandInput
            placeholder="Search emcees..."
            value={search}
            onValueChange={setSearch}
            className="h-11 border-0 px-0 shadow-none ring-0 focus:outline-none focus-visible:outline-none focus-visible:ring-0"
          />
          <CommandList onMouseLeave={() => setHoveredId(null)}>
            <CommandEmpty>No emcees found.</CommandEmpty>
            <CommandGroup className="[&_[cmdk-group-items]]:space-y-1">
              {visibleEmceeOptions.map((emcee) => (
                <CommandItem
                  key={emcee.id}
                  value={emceeDisplayName(emcee)}
                  onMouseEnter={() => setHoveredId(emcee.id)}
                  className={cn(
                    "flex cursor-pointer transition-colors",
                    "data-[selected=true]:bg-transparent data-[selected=true]:text-zinc-100",
                    value === emcee.id || hoveredId === emcee.id
                      ? "!bg-zinc-800 !text-white"
                      : "text-zinc-100 hover:text-white",
                  )}
                  onSelect={() => {
                    onValueChange(emcee.id);
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <span className="flex min-w-0 items-start gap-2">
                      {emcee.avatar_url ? (
                        <span className="relative mt-0.5 h-8 w-8 shrink-0 overflow-hidden rounded-full bg-transparent">
                          <Image
                            src={emcee.avatar_url}
                            alt={emcee.avatar_alt_text || emceeDisplayName(emcee)}
                            fill
                            className="object-contain"
                          />
                        </span>
                      ) : (
                        <span className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                          getFallbackClasses(emcee.stage_name || emcee.real_name || emcee.id)
                        )}>
                          {getInitial(emcee.stage_name || emcee.real_name || "E")}
                        </span>
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-medium text-zinc-100">
                          {emceeDisplayName(emcee)}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-4 text-zinc-400">
                          {[
                            emcee.battle_count > 0 && formatCount(emcee.battle_count, "battle", "battles"),
                            emcee.organization_count > 0 && formatCount(emcee.organization_count, "organization", "organizations"),
                            emcee.crew_count > 0 && formatCount(emcee.crew_count, "crew", "crews"),
                          ]
                            .filter(Boolean)
                            .map((stat, i, arr) => (
                              <span key={i} className="flex items-center gap-1.5">
                                <span>{stat}</span>
                                {i < arr.length - 1 && <span className="text-zinc-600">·</span>}
                              </span>
                            ))}
                        </span>
                      </span>
                    </span>
                    {value === emcee.id && <Check className="mt-0.5 h-4 w-4 shrink-0" />}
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

export function useEmceeOptions(shouldFetch: boolean = true) {
  return useSWR(
    shouldFetch ? "dropdown-emcee-options" : null,
    async () => {
      const supabase = createClient();
      const [
        emceesRes,
        emceeCrewsRes,
        tournamentsRes,
        eventsRes,
        divisionsRes,
      ] = await Promise.all([
        supabase
          .from("emcees")
          .select("id, stage_name, real_name, avatar:images!emcees_avatar_id_fkey(public_url, alt_text)")
          .order("stage_name", { ascending: true })
          .limit(1000),
        supabase.from("emcee_crews").select("emcee_id").limit(10000),
        supabase.from("tournaments").select("id, organization_id, champion_id, runner_up_id").limit(10000),
        supabase.from("events").select("id, organization_id").limit(10000),
        supabase.from("divisions").select("id, organization_id").limit(10000),
      ]);

      // Paginate battle_participants (Supabase caps at 1000 rows per request)
      let allParticipants: any[] = [];
      const PAGE_SIZE = 1000;
      let from = 0;
      let hasMore = true;
      while (hasMore) {
        const { data, error } = await supabase
          .from("battle_participants")
          .select("emcee_id, battles(event_id, tournament_id, division_id)")
          .range(from, from + PAGE_SIZE - 1);
        if (error || !data || data.length === 0) {
          hasMore = false;
        } else {
          allParticipants = [...allParticipants, ...data];
          if (data.length < PAGE_SIZE) {
            hasMore = false;
          } else {
            from += PAGE_SIZE;
          }
        }
      }
      const participantsRes = { data: allParticipants };

      if (emceesRes.error || !emceesRes.data) {
        console.error("Error loading emcees:", emceesRes.error);
        return [];
      }

      const crewCounts = new Map<string, number>();
      const battleCounts = new Map<string, number>();
      const organizationSets = new Map<string, Set<string>>();

      // 1. Crew Counts
      if (emceeCrewsRes.data) {
        for (const row of emceeCrewsRes.data) {
          if (row.emcee_id) {
            crewCounts.set(row.emcee_id, (crewCounts.get(row.emcee_id) || 0) + 1);
          }
        }
      }

      // 2. Map IDs to Organizations
      const eventOrgs = new Map(eventsRes.data?.map(e => [e.id, e.organization_id]) || []);
      const tournamentOrgs = new Map(tournamentsRes.data?.map(t => [t.id, t.organization_id]) || []);
      const divisionOrgs = new Map(divisionsRes.data?.map(d => [d.id, d.organization_id]) || []);

      // 3. Battle Participants -> Battles -> Orgs
      if (participantsRes.data) {
        for (const part of participantsRes.data) {
          const emceeId = part.emcee_id;
          if (!emceeId) continue;
          
          battleCounts.set(emceeId, (battleCounts.get(emceeId) || 0) + 1);

          const battleData: any = part.battles;
          const battle = Array.isArray(battleData) ? battleData[0] : battleData;
          
          if (battle) {
            const orgId = 
              (battle.event_id && eventOrgs.get(battle.event_id)) ||
              (battle.tournament_id && tournamentOrgs.get(battle.tournament_id)) ||
              (battle.division_id && divisionOrgs.get(battle.division_id));
            
            if (orgId) {
              const currentSet = organizationSets.get(emceeId) || new Set<string>();
              currentSet.add(orgId);
              organizationSets.set(emceeId, currentSet);
            }
          }
        }
      }

      // 4. Tournaments (Champion/Runner-up) -> Orgs
      if (tournamentsRes.data) {
        for (const row of tournamentsRes.data) {
          const orgId = row.organization_id;
          if (!orgId) continue;

          if (row.champion_id) {
            const championSet = organizationSets.get(row.champion_id) || new Set<string>();
            championSet.add(orgId);
            organizationSets.set(row.champion_id, championSet);
          }

          if (row.runner_up_id) {
            const runnerUpSet = organizationSets.get(row.runner_up_id) || new Set<string>();
            runnerUpSet.add(orgId);
            organizationSets.set(row.runner_up_id, runnerUpSet);
          }
        }
      }

      return emceesRes.data.map((emcee: any) => ({
        id: emcee.id,
        stage_name: emcee.stage_name || null,
        real_name: emcee.real_name || null,
        avatar_url: emcee.avatar?.public_url || null,
        avatar_alt_text: emcee.avatar?.alt_text || null,
        battle_count: battleCounts.get(emcee.id) || 0,
        organization_count: organizationSets.get(emcee.id)?.size || 0,
        crew_count: crewCounts.get(emcee.id) || 0,
      })) as EmceeOption[];
    },
    { revalidateOnFocus: false, dedupingInterval: 300000 }
  );
}