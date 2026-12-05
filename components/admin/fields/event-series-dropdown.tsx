"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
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

type EventSeriesOption = {
  id: string;
  name: string;
  organization_id: string | null;
  organization_name?: string | null;
  event_count: number;
  first_event_year: number | null;
};

type EventSeriesDropdownProps = {
  id?: string;
  value: string;
  leagueId?: string;
  leagueIds?: string[];
  onValueChange: (seriesId: string) => void;
  ariaInvalid?: boolean;
  disabled?: boolean;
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
  return name.trim().charAt(0).toUpperCase() || "S";
};

export default function EventSeriesDropdown({
  id = "series_id",
  value,
  leagueId,
  leagueIds,
  onValueChange,
  ariaInvalid,
  disabled,
  placeholder = "Select series",
  triggerClassName,
}: EventSeriesDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const { data: seriesOptions = [], isLoading: loading } = useSeriesOptions();

  const activeLeagueIds = useMemo(() => {
    if (leagueIds && leagueIds.length > 0) return leagueIds;
    return leagueId ? [leagueId] : [];
  }, [leagueId, leagueIds]);

  const activeLeagueSet = useMemo(() => new Set(activeLeagueIds), [activeLeagueIds]);

  const filteredSeriesOptions = useMemo(() => {
    if (activeLeagueIds.length === 0) {
      return [];
    }

    const query = search.trim().toLowerCase();
    const inLeague = seriesOptions.filter(
      (series) => series.organization_id && activeLeagueSet.has(series.organization_id)
    );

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
  }, [seriesOptions, activeLeagueIds, activeLeagueSet, search, value]);

  const visibleSeriesOptions = useMemo(
    () => filteredSeriesOptions.slice(0, 5),
    [filteredSeriesOptions],
  );

  const selectedSeries = seriesOptions.find((series) => series.id === value) || null;

  useEffect(() => {
    if (activeLeagueIds.length === 0 && value) {
      onValueChange("");
      return;
    }

    if (activeLeagueIds.length === 0 || !value) {
      return;
    }

    const selected = seriesOptions.find((series) => series.id === value);
    if (selected && (!selected.organization_id || !activeLeagueSet.has(selected.organization_id))) {
      onValueChange("");
    }
  }, [activeLeagueIds, activeLeagueSet, value, seriesOptions, onValueChange]);

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (activeLeagueIds.length === 0 && nextOpen) {
          return;
        }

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
          data-slot="input-group-control"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={ariaInvalid}
          disabled={disabled || activeLeagueIds.length === 0 || loading}
          className={cn(
            "h-11 w-full justify-between border-neutral-800 bg-neutral-900 text-white hover:bg-neutral-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-60",
            triggerClassName,
          )}
        >
          {selectedSeries ? (
            <span className="flex min-w-0 items-center gap-2 text-left">
              <span className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-none text-[8px] font-bold",
                getFallbackClasses(selectedSeries.name)
              )}>
                {getInitial(selectedSeries.name)}
              </span>
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{selectedSeries.name}</span>
                {selectedSeries.first_event_year && (
                  <span className="shrink-0 text-[10px] font-normal text-neutral-500 font-mono">
                    Est. {selectedSeries.first_event_year}
                  </span>
                )}
              </span>
            </span>
          ) : (
            <span className="truncate text-neutral-400">
              {loading
                ? "Loading series..."
                : activeLeagueIds.length > 0
                  ? placeholder
                  : "Select organizer first"}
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
              {activeLeagueIds.length > 0
                ? "No event series found."
                : "Select an organizer first."}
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
                      <span className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-none text-[10px] font-bold",
                        getFallbackClasses(series.name)
                      )}>
                        {getInitial(series.name)}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-sm font-medium">
                            {series.name}
                          </span>
                          {series.first_event_year && (
                            <span className="shrink-0 text-[10px] font-normal text-neutral-500 font-mono">
                              Est. {series.first_event_year}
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
                            {series.event_count} {series.event_count === 1 ? "event" : "events"}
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

export function useSeriesOptions() {
  return useSWR(
    "dropdown-series-options",
    async () => {
      const supabase = createClient();
      const [seriesRes, eventsRes] = await Promise.all([
        supabase
          .from("events")
          .select("id, event_name, organization_id, organization:organizations!events_organization_id_fkey(name)")
          .is("series_id", null)
          .is("parent_event_id", null)
          .order("event_name", { ascending: true })
          .limit(1000),
        supabase
          .from("events")
          .select("series_id, date")
          .not("series_id", "is", null)
          .limit(5000),
      ]);

      if (seriesRes.error || !seriesRes.data) {
        return [];
      }

      const eventsBySeries = new Map<string, { count: number; firstYear: number | null }>();

      if (!eventsRes.error && eventsRes.data) {
        for (const row of eventsRes.data as Array<{ series_id?: string | null; date?: string | null }>) {
          const seriesId = row.series_id;
          if (!seriesId) {
            continue;
          }

          const current = eventsBySeries.get(seriesId) || { count: 0, firstYear: null };
          current.count += 1;

          if (row.date) {
            const date = new Date(row.date);
            if (!Number.isNaN(date.getTime())) {
              const year = date.getFullYear();
              if (!current.firstYear || year < current.firstYear) {
                current.firstYear = year;
              }
            }
          }

          eventsBySeries.set(seriesId, current);
        }
      }

      return seriesRes.data.map((row: any) => ({
        id: row.id,
        name: row.event_name || row.id,
        organization_id: row.organization_id || null,
        organization_name: row.organization?.name || null,
        event_count: eventsBySeries.get(row.id)?.count || 0,
        first_event_year: eventsBySeries.get(row.id)?.firstYear || null,
      })) as EventSeriesOption[];
    },
    { revalidateOnFocus: false, dedupingInterval: 300000 }
  );
}