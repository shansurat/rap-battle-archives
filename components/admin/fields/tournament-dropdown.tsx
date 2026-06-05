"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import Image from "next/image";
import { Check, ChevronDown, X, Trophy } from "@/components/ui/icons";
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

type TournamentOption = {
  id: string;
  name: string | null;
  year: number;
  organization_name?: string | null;
  series_name?: string | null;
  logo_url?: string | null;
  logo_alt_text?: string | null;
  battle_count: number;
};

type TournamentDropdownProps = {
  id?: string;
  value: string;
  onValueChange: (tournamentId: string) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  triggerClassName?: string;
  onDisabledChange?: (disabled: boolean) => void;
};

const formatCount = (count: number, singular: string, plural: string) => {
  return `${count} ${count === 1 ? singular : plural}`;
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
  return name.trim().charAt(0).toUpperCase() || "T";
};

export default function TournamentDropdown({
  id = "tournament_id",
  value,
  onValueChange,
  ariaInvalid,
  placeholder = "Select tournament",
  triggerClassName,
  onDisabledChange,
}: TournamentDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const { data: tournamentOptions = [], isLoading: loading } = useTournamentOptions();

  const isDisabled = loading || tournamentOptions.length === 0;

  useEffect(() => {
    onDisabledChange?.(isDisabled);
  }, [isDisabled, onDisabledChange]);

  const filteredTournamentOptions = useMemo(() => {
    const query = search.trim().toLowerCase();

    let filtered = tournamentOptions;
    if (query) {
      filtered = tournamentOptions.filter((tournament) =>
        (tournament.name && tournament.name.toLowerCase().includes(query)) ||
        tournament.year.toString().includes(query) ||
        (tournament.organization_name && tournament.organization_name.toLowerCase().includes(query)) ||
        (tournament.series_name && tournament.series_name.toLowerCase().includes(query))
      );
    }

    // Sort to put selected tournament first
    if (value) {
      return [...filtered].sort((a, b) => {
        if (a.id === value) return -1;
        if (b.id === value) return 1;
        return 0;
      });
    }

    return filtered;
  }, [tournamentOptions, search, value]);

  const visibleTournamentOptions = useMemo(
    () => filteredTournamentOptions.slice(0, 5),
    [filteredTournamentOptions],
  );

  const selectedTournament = tournamentOptions.find((t) => t.id === value) || null;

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
          disabled={isDisabled}
          className={cn(
            "h-11 w-full justify-between border-neutral-800 bg-neutral-900 text-white hover:bg-neutral-800 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed",
            triggerClassName,
          )}
        >
          {selectedTournament ? (
            <span className="flex min-w-0 items-center gap-2 text-left">
              {selectedTournament.logo_url ? (
                <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-none bg-transparent border border-neutral-800">
                  <Image
                    src={selectedTournament.logo_url}
                    alt={selectedTournament.logo_alt_text || selectedTournament.name || "Tournament logo"}
                    fill
                    className="object-contain"
                  />
                </span>
              ) : (
                <span className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-none text-[8px] font-bold",
                  getFallbackClasses(selectedTournament.name || "T")
                )}>
                  {getInitial(selectedTournament.name || "T")}
                </span>
              )}
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{selectedTournament.name || `Tournament ${selectedTournament.year}`}</span>
                <span className="shrink-0 text-[10px] font-mono text-neutral-500 uppercase tracking-wider">
                    {selectedTournament.year}
                </span>
              </span>
            </span>
          ) : (
            <span className="truncate text-neutral-400">
              {loading ? "Loading tournaments..." : tournamentOptions.length === 0 ? "No available tournaments" : placeholder}
            </span>
          )}
          <span className="ml-2 flex items-center gap-1">
            {value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selected tournament"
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
          value={value}
          shouldFilter={false}
        >
          <CommandInput
            placeholder="Search tournament..."
            value={search}
            onValueChange={setSearch}
            className="h-11 border-0 px-0 ring-0 focus:outline-none focus-visible:outline-none"
          />
          <CommandList onMouseLeave={() => setHoveredId(null)}>
            <CommandEmpty>No tournament found.</CommandEmpty>
            <CommandGroup className="[&_[cmdk-group-items]]:space-y-1">
              {visibleTournamentOptions.map((tournament) => (
                <CommandItem
                  key={tournament.id}
                  value={tournament.id}
                  onMouseEnter={() => setHoveredId(tournament.id)}
                  className={cn(
                    "flex cursor-pointer transition-colors",
                    "data-[selected=true]:!bg-neutral-800 data-[selected=true]:!text-white",
                    hoveredId === tournament.id && value !== tournament.id
                      ? "!bg-neutral-800 !text-white"
                      : "text-neutral-100 hover:text-white",
                  )}
                  onSelect={() => {
                    onValueChange(tournament.id);
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <span className="flex min-w-0 items-start gap-2">
                      {tournament.logo_url ? (
                        <span className="relative mt-0.5 h-8 w-8 shrink-0 overflow-hidden rounded-none bg-transparent border border-neutral-800">
                          <Image
                            src={tournament.logo_url}
                            alt={tournament.logo_alt_text || tournament.name || "Tournament logo"}
                            fill
                            className="object-contain"
                          />
                        </span>
                      ) : (
                        <span className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-none text-[10px] font-bold",
                          getFallbackClasses(tournament.name || "T")
                        )}>
                          {getInitial(tournament.name || "T")}
                        </span>
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-medium">{tournament.name || "Unnamed Tournament"}</span>
                          <span className="shrink-0 text-[10px] font-mono text-neutral-500 font-bold">
                            {tournament.year}
                          </span>
                        </span>
                        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-4 text-neutral-400">
                          {tournament.organization_name && (
                            <span>{tournament.organization_name}</span>
                          )}
                          {tournament.organization_name && tournament.series_name && <span>·</span>}
                          {tournament.series_name && (
                            <span>{tournament.series_name}</span>
                          )}
                           {(tournament.organization_name || tournament.series_name) && <span>·</span>}
                          <span>{formatCount(tournament.battle_count, "battle", "battles")}</span>
                        </span>
                      </span>
                    </span>
                    {value === tournament.id && <Check className="mt-0.5 h-4 w-4 shrink-0 text-neutral-300" />}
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

export function useTournamentOptions() {
  return useSWR(
    "dropdown-tournament-options",
    async () => {
      const supabase = createClient();
      const [tournamentsRes, battlesRes] = await Promise.all([
        supabase
          .from("tournaments")
          .select(`
            id, 
            name, 
            year,
            organization:organizations!tournaments_organization_id_fkey(name),
            series:tournament_series!tournaments_series_id_fkey(name),
            logo:images!tournaments_logo_id_fkey(public_url, alt_text)
          `)
          .order("year", { ascending: false, nullsFirst: false }),
        supabase.from("tournament_battles").select("battle_id, tournament_id"),
      ]);

      if (tournamentsRes.error || !tournamentsRes.data) {
        return [];
      }

      const battleCounts = new Map<string, number>();
      if (!battlesRes.error && battlesRes.data) {
        for (const battle of battlesRes.data as Array<{ tournament_id?: string | null }>) {
          if (battle.tournament_id) {
            battleCounts.set(
              battle.tournament_id,
              (battleCounts.get(battle.tournament_id) || 0) + 1,
            );
          }
        }
      }

      return tournamentsRes.data.map((t: any) => ({
        id: t.id,
        name: t.name,
        year: t.year,
        organization_name: t.organization?.name || null,
        series_name: t.series?.name || null,
        logo_url: t.logo?.public_url || null,
        logo_alt_text: t.logo?.alt_text || null,
        battle_count: battleCounts.get(t.id) || 0,
      })) as TournamentOption[];
    },
    { revalidateOnFocus: false, dedupingInterval: 300000 }
  );
}
