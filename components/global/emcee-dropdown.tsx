"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Check, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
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

type EmceeOption = {
  id: string;
  stage_name: string | null;
  real_name: string | null;
  avatar_url?: string | null;
  avatar_alt_text?: string | null;
  battle_count: number;
  league_count: number;
  crew_count: number;
};

type EmceeDropdownProps = {
  id?: string;
  value: string;
  onValueChange: (emceeId: string) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
};

type BattleParticipation = {
  emcee_id: string;
  battle_id: string;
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

const getAvatarFallbackClasses = (seed: string) => {
  let hash = 0;

  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }

  return avatarColors[hash % avatarColors.length];
};

const getAvatarInitial = (emcee: { stage_name: string | null; real_name: string | null }) => {
  const baseName = emcee.stage_name || emcee.real_name || "";
  return baseName.trim().charAt(0).toUpperCase() || "M";
};

async function loadBattleParticipation(
  supabase: ReturnType<typeof createClient>,
): Promise<BattleParticipation[]> {
  const fromBattleEmcees = await supabase
    .from("battle_emcees")
    .select("emcee_id, battle_id");

  if (!fromBattleEmcees.error && fromBattleEmcees.data) {
    return fromBattleEmcees.data as BattleParticipation[];
  }

  const fromBattleResults = await supabase
    .from("battle_results")
    .select("emcee_id, battle_id");

  if (!fromBattleResults.error && fromBattleResults.data) {
    return fromBattleResults.data as BattleParticipation[];
  }

  return [];
}

export default function EmceeDropdown({
  id,
  value,
  onValueChange,
  ariaInvalid,
  placeholder = "Select emcee",
}: EmceeDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [emceeOptions, setEmceeOptions] = useState<EmceeOption[]>([]);

  const filteredEmceeOptions = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return emceeOptions;
    }

    return emceeOptions.filter((emcee) => {
      return `${emcee.stage_name || ""} ${emcee.real_name || ""}`
        .toLowerCase()
        .includes(query);
    });
  }, [emceeOptions, search]);

  const visibleEmceeOptions = useMemo(
    () => filteredEmceeOptions.slice(0, 5),
    [filteredEmceeOptions],
  );

  const selectedEmcee = emceeOptions.find((emcee) => emcee.id === value) || null;

  useEffect(() => {
    const supabase = createClient();

    const loadEmcees = async () => {
      const [
        emceesRes,
        emceeCrewsRes,
        battlesRes,
        eventsRes,
        tournamentsRes,
        battleParticipation,
      ] = await Promise.all([
        supabase
          .from("emcees")
          .select("id, stage_name, real_name, avatar_image:avatar_id(public_url, alt_text)")
          .order("stage_name", { ascending: true })
          .limit(1000),
        supabase.from("emcee_crews").select("emcee_id"),
        supabase.from("battles").select("id, organization_id, event_id"),
        supabase.from("events").select("id, organization_id"),
        supabase.from("tournaments").select("organization_id, champion_id, runner_up_id"),
        loadBattleParticipation(supabase),
      ]);

      if (emceesRes.error || !emceesRes.data) {
        return;
      }

      const crewCounts = new Map<string, number>();
      const battleCounts = new Map<string, number>();
      const leagueSets = new Map<string, Set<string>>();

      if (!emceeCrewsRes.error && emceeCrewsRes.data) {
        for (const row of emceeCrewsRes.data as Array<{ emcee_id?: string | null }>) {
          if (!row.emcee_id) {
            continue;
          }

          crewCounts.set(row.emcee_id, (crewCounts.get(row.emcee_id) || 0) + 1);
        }
      }

      const eventsById = new Map<string, string>();
      if (!eventsRes.error && eventsRes.data) {
        for (const eventRow of eventsRes.data as Array<{ id: string; organization_id?: string | null }>) {
          if (eventRow.organization_id) {
            eventsById.set(eventRow.id, eventRow.organization_id);
          }
        }
      }

      const battleLeagueById = new Map<string, string>();
      if (!battlesRes.error && battlesRes.data) {
        for (const battle of battlesRes.data as Array<{ id: string; organization_id?: string | null; event_id?: string | null }>) {
          const leagueId = battle.organization_id || (battle.event_id ? eventsById.get(battle.event_id) : null);
          if (leagueId) {
            battleLeagueById.set(battle.id, leagueId);
          }
        }
      }

      for (const row of battleParticipation) {
        if (!row.emcee_id) {
          continue;
        }

        battleCounts.set(row.emcee_id, (battleCounts.get(row.emcee_id) || 0) + 1);

        const leagueId = battleLeagueById.get(row.battle_id);
        if (!leagueId) {
          continue;
        }

        const currentSet = leagueSets.get(row.emcee_id) || new Set<string>();
        currentSet.add(leagueId);
        leagueSets.set(row.emcee_id, currentSet);
      }

      if (!tournamentsRes.error && tournamentsRes.data) {
        for (const row of tournamentsRes.data as Array<{ organization_id?: string | null; champion_id?: string | null; runner_up_id?: string | null }>) {
          if (!row.organization_id) {
            continue;
          }

          if (row.champion_id) {
            const championSet = leagueSets.get(row.champion_id) || new Set<string>();
            championSet.add(row.organization_id);
            leagueSets.set(row.champion_id, championSet);
          }

          if (row.runner_up_id) {
            const runnerUpSet = leagueSets.get(row.runner_up_id) || new Set<string>();
            runnerUpSet.add(row.organization_id);
            leagueSets.set(row.runner_up_id, runnerUpSet);
          }
        }
      }

      setEmceeOptions(
        emceesRes.data.map((emcee: any) => ({
          id: emcee.id,
          stage_name: emcee.stage_name || null,
          real_name: emcee.real_name || null,
          avatar_url: Array.isArray(emcee.avatar_image)
            ? emcee.avatar_image[0]?.public_url || null
            : emcee.avatar_image?.public_url || null,
          avatar_alt_text: Array.isArray(emcee.avatar_image)
            ? emcee.avatar_image[0]?.alt_text || null
            : emcee.avatar_image?.alt_text || null,
          battle_count: battleCounts.get(emcee.id) || 0,
          league_count: leagueSets.get(emcee.id)?.size || 0,
          crew_count: crewCounts.get(emcee.id) || 0,
        })),
      );
    };

    loadEmcees();
  }, []);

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
          className="h-11 w-full justify-between border-zinc-800 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white"
        >
          {selectedEmcee ? (
            <span className="flex min-w-0 items-center gap-2 text-left">
              {selectedEmcee.avatar_url ? (
                <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full bg-transparent">
                  <Image
                    src={selectedEmcee.avatar_url}
                    alt={selectedEmcee.avatar_alt_text || emceeDisplayName(selectedEmcee)}
                    fill
                    className="object-contain"
                  />
                </span>
              ) : (
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${getAvatarFallbackClasses(
                    selectedEmcee.stage_name || selectedEmcee.real_name || selectedEmcee.id,
                  )}`}
                >
                  {getAvatarInitial(selectedEmcee)}
                </span>
              )}
              <span className="truncate">{emceeDisplayName(selectedEmcee)}</span>
            </span>
          ) : (
            <span className="truncate text-zinc-400">{placeholder}</span>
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
          <CommandList>
            <CommandEmpty>No emcees found.</CommandEmpty>
            <CommandGroup>
              {visibleEmceeOptions.map((emcee) => (
                <CommandItem
                  key={emcee.id}
                  value={emceeDisplayName(emcee)}
                  className={
                    value === emcee.id
                      ? "bg-zinc-800 text-white hover:bg-zinc-700 data-[selected=true]:bg-zinc-800 data-[selected=true]:text-white"
                      : "text-zinc-100 hover:bg-zinc-800/80 hover:text-white data-[selected=true]:bg-zinc-800/80 data-[selected=true]:text-white"
                  }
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
                        <span
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${getAvatarFallbackClasses(
                            emcee.stage_name || emcee.real_name || emcee.id,
                          )}`}
                        >
                          {getAvatarInitial(emcee)}
                        </span>
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate">{emceeDisplayName(emcee)}</span>
                        <span className="text-[11px] leading-4 text-zinc-400">
                          {formatCount(emcee.battle_count, "battle", "battles")} · {formatCount(emcee.league_count, "organization", "organizations")} · {formatCount(emcee.crew_count, "crew", "crews")}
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