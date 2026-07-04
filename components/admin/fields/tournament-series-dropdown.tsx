"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import Image from "next/image";
import { Check, ChevronDown, X } from "@/components/ui/icons";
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

type TournamentSeriesOption = {
  id: string;
  name: string;
  organization_id: string | null;
  organization_name?: string | null;
  logo_url?: string | null;
  logo_alt_text?: string | null;
  tournament_count: number;
  first_tournament_year: number | null;
};

type TournamentSeriesDropdownProps = {
  id?: string;
  value: string;
  onValueChange: (seriesId: string) => void;
  leagueId?: string;
  disabled?: boolean;
  onDisabledStateChange?: (isDisabled: boolean) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  triggerClassName?: string;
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

export default function TournamentSeriesDropdown({
  id = "series_id",
  value,
  onValueChange,
  leagueId,
  disabled,
  onDisabledStateChange,
  ariaInvalid,
  placeholder = "Select root tournament",
  triggerClassName,
}: TournamentSeriesDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { data: seriesOptions = [], isLoading: loading } = useTournamentSeriesOptions();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const filteredSeriesOptions = useMemo(() => {
    if (!leagueId) {
      return [];
    }

    const query = search.trim().toLowerCase();
    const inLeague = seriesOptions.filter((series) => series.organization_id === leagueId);

    let filtered = inLeague;
    if (query) {
      filtered = inLeague.filter((series) =>
        series.name.toLowerCase().includes(query)
      );
    }

    // Sort to put selected series first
    if (value) {
      return [...filtered].sort((a, b) => {
        if (a.id === value) return -1;
        if (b.id === value) return 1;
        return 0;
      });
    }

    return filtered;
  }, [seriesOptions, leagueId, search, value]);

  const visibleSeriesOptions = useMemo(
    () => filteredSeriesOptions.slice(0, 5),
    [filteredSeriesOptions],
  );

  const selectedSeries = seriesOptions.find((series) => series.id === value) || null;
  const isDisabled = !!disabled || loading || (leagueId ? seriesOptions.length === 0 : false);

  useEffect(() => {
    if (onDisabledStateChange) {
      onDisabledStateChange(isDisabled);
    }
  }, [isDisabled, onDisabledStateChange]);

  useEffect(() => {
    if (!leagueId && value) {
      onValueChange("");
      return;
    }

    if (!leagueId || !value) {
      return;
    }

    const selected = seriesOptions.find((series) => series.id === value);
    if (selected && selected.organization_id !== leagueId) {
      onValueChange("");
    }
  }, [leagueId, value, seriesOptions, onValueChange]);

  // Removed redundant fetch as we are using SWR hook now

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (!leagueId && nextOpen) return;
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
            "h-11 w-full justify-between border-neutral-800 bg-neutral-900 text-white hover:bg-neutral-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-60",
            triggerClassName,
          )}
        >
          {selectedSeries ? (
            <span className="flex min-w-0 items-center gap-2 text-left">
              {selectedSeries.logo_url ? (
                <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-none bg-transparent">
                  <Image
                    src={selectedSeries.logo_url}
                    alt={selectedSeries.logo_alt_text || selectedSeries.name}
                    fill
                    className="object-contain"
                  />
                </span>
              ) : (
                <span className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-none text-[8px] font-bold",
                  getFallbackClasses(selectedSeries.name)
                )}>
                  {getInitial(selectedSeries.name)}
                </span>
              )}
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{selectedSeries.name}</span>
                {selectedSeries.first_tournament_year && (
                  <span className="shrink-0 text-[10px] font-normal text-neutral-500 font-mono">
                    Est. {selectedSeries.first_tournament_year}
                  </span>
                )}
              </span>
            </span>
          ) : (
            <span className="truncate text-neutral-400">
              {loading ? "Loading series..." : leagueId ? placeholder : "Select organization first"}
            </span>
          )}
          <span className="ml-2 flex items-center gap-1">
            {value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selected series"
                className="inline-flex h-6 w-6 items-center justify-center rounded-none text-neutral-500 opacity-70 transition-colors hover:text-neutral-400"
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
          defaultValue={selectedSeries?.name || ""}
          shouldFilter={false}
        >
          <CommandInput
            placeholder="Search series..."
            value={search}
            onValueChange={setSearch}
            className="h-11 border-0 px-0 ring-0 focus:outline-none focus-visible:outline-none"
          />
          <CommandList onMouseLeave={() => setHoveredId(null)}>
            <CommandEmpty>
              {leagueId
                ? "No tournament series found."
                : "Select an organization first."}
            </CommandEmpty>
            <CommandGroup className="[&_[cmdk-group-items]]:space-y-1">
              {visibleSeriesOptions.map((series) => (
                <CommandItem
                  key={series.id}
                  value={series.name}
                  onMouseEnter={() => setHoveredId(series.id)}
                  className={cn(
                    "flex cursor-pointer transition-colors",
                    "data-[selected=true]:bg-transparent data-[selected=true]:text-neutral-100",
                    value === series.id || hoveredId === series.id
                      ? "!bg-neutral-800 !text-white"
                      : "text-neutral-100 hover:text-white",
                  )}
                  onSelect={() => {
                    onValueChange(series.id);
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <span className="flex min-w-0 items-start gap-2">
                      {series.logo_url ? (
                        <span className="relative mt-0.5 h-8 w-8 shrink-0 overflow-hidden rounded-none bg-transparent">
                          <Image
                            src={series.logo_url}
                            alt={series.logo_alt_text || series.name}
                            fill
                            className="object-contain"
                          />
                        </span>
                      ) : (
                        <span className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-none text-[10px] font-bold",
                          getFallbackClasses(series.name)
                        )}>
                          {getInitial(series.name)}
                        </span>
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-sm font-medium text-neutral-100">
                            {series.name}
                          </span>
                          {series.first_tournament_year && (
                            <span className="shrink-0 text-[10px] font-normal text-neutral-500 font-mono">
                              Est. {series.first_tournament_year}
                            </span>
                          )}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-4 text-neutral-400">
                          {series.organization_name && (
                            <span>
                              {series.organization_name}
                            </span>
                          )}
                          {series.organization_name && <span>·</span>}
                          <span>
                            {series.tournament_count} {series.tournament_count === 1 ? "tournament" : "tournaments"}
                          </span>
                        </span>
                      </span>
                    </span>
                    {value === series.id && <Check className="mt-0.5 h-4 w-4 shrink-0" />}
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

export function useTournamentSeriesOptions() {
  return useSWR(
    "dropdown-tournament-series-options",
    async () => {
      const supabase = createClient();
      const [seriesRes, tournamentsRes] = await Promise.all([
        supabase
          .from("tournaments")
          .select(`
            id,
            organization_id,
            name,
            organization:organizations!tournaments_organization_id_fkey(name),
            logo:images!tournaments_logo_id_fkey(public_url, alt_text)
          `)
          .is("series_id", null)
          .order("name", { ascending: true })
          .limit(1000),
        supabase
          .from("tournaments")
          .select("series_id, year")
          .not("series_id", "is", null)
          .limit(5000),
      ]);

      if (seriesRes.error || !seriesRes.data) {
        return [];
      }

      const statsBySeries = new Map<string, { count: number; firstYear: number | null }>();

      if (!tournamentsRes.error && tournamentsRes.data) {
        for (const row of tournamentsRes.data as Array<{ series_id?: string | null; year?: number | null }>) {
          const seriesId = row.series_id;
          if (!seriesId) continue;

          const current = statsBySeries.get(seriesId) || { count: 0, firstYear: null };
          current.count += 1;

          if (row.year) {
            if (!current.firstYear || row.year < current.firstYear) {
              current.firstYear = row.year;
            }
          }

          statsBySeries.set(seriesId, current);
        }
      }

      return seriesRes.data.map((row: any) => ({
        id: row.id,
        name: row.name || row.id,
        organization_id: row.organization_id || null,
        organization_name: row.organization?.name || null,
        logo_url: Array.isArray(row.logo) ? row.logo[0]?.public_url || null : row.logo?.public_url || null,
        logo_alt_text: Array.isArray(row.logo) ? row.logo[0]?.alt_text || null : row.logo?.alt_text || null,
        tournament_count: statsBySeries.get(row.id)?.count || 0,
        first_tournament_year: statsBySeries.get(row.id)?.firstYear || null,
      })) as TournamentSeriesOption[];
    },
    { revalidateOnFocus: false, dedupingInterval: 300000 }
  );
}
