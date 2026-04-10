"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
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

type TournamentSeriesOption = {
  id: string;
  name: string;
  league_name: string | null;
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

export default function TournamentSeriesDropdown({
  id = "series_id",
  value,
  onValueChange,
  leagueId,
  disabled,
  onDisabledStateChange,
  ariaInvalid,
  placeholder = "Select tournament series",
  triggerClassName,
}: TournamentSeriesDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [seriesOptions, setSeriesOptions] = useState<TournamentSeriesOption[]>([]);

  const filteredSeriesOptions = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return seriesOptions;
    }

    return seriesOptions.filter((series) => {
      return `${series.name} ${series.league_name || ""}`.toLowerCase().includes(query);
    });
  }, [seriesOptions, search]);

  const selectedSeries = seriesOptions.find((series) => series.id === value) || null;
  const isDisabled = !!disabled || seriesOptions.length === 0;

  useEffect(() => {
    if (onDisabledStateChange) {
      onDisabledStateChange(isDisabled);
    }
  }, [isDisabled, onDisabledStateChange]);

  useEffect(() => {
    if (!value) {
      return;
    }

    const stillValid = seriesOptions.some((series) => series.id === value);
    if (!stillValid) {
      onValueChange("");
    }
  }, [value, seriesOptions, onValueChange]);

  useEffect(() => {
    const supabase = createClient();

    const loadSeries = async () => {
      if (!leagueId) {
        setSeriesOptions([]);
        return;
      }

      let query = supabase
        .from("tournament_series")
        .select(
          `
            id,
            organization_id,
            name,
            organization:organizations!tournament_series_organization_id_fkey(name)
          `,
        );

      query = query.eq("organization_id", leagueId);

      const { data, error } = await query.order("name", { ascending: true });

      if (error || !data) {
        setSeriesOptions([]);
        return;
      }

      const seriesIds = (data || []).map((row: any) => row.id).filter(Boolean);
      const firstTournamentYearBySeriesId = new Map<string, number>();

      if (seriesIds.length > 0) {
        const { data: tournamentsData } = await supabase
          .from("tournaments")
          .select("series_id, year")
          .in("series_id", seriesIds)
          .not("year", "is", null);

        for (const tournament of tournamentsData || []) {
          const seriesId = (tournament as any).series_id as string | null;
          const year = (tournament as any).year as number | null;

          if (!seriesId || !year) {
            continue;
          }

          const existingYear = firstTournamentYearBySeriesId.get(seriesId);
          if (existingYear === undefined || year < existingYear) {
            firstTournamentYearBySeriesId.set(seriesId, year);
          }
        }
      }

      setSeriesOptions(
        data.map((row: any) => ({
          id: row.id,
          name: row.name || row.id,
          league_name: Array.isArray(row.organization) ? row.organization[0]?.name || null : row.organization?.name || null,
          first_tournament_year: firstTournamentYearBySeriesId.get(row.id) || null,
        })),
      );
    };

    loadSeries();
  }, [leagueId]);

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
          disabled={isDisabled}
          role="combobox"
          aria-expanded={open}
          aria-invalid={ariaInvalid}
          className={cn(
            "h-11 w-full justify-between border-zinc-800 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-60",
            triggerClassName,
          )}
        >
          {selectedSeries ? (
            <span className="flex min-w-0 gap-2 items-start text-left">
              <span className="truncate">{selectedSeries.name}</span>
              <span className="truncate text-[11px] font-normal text-zinc-500">
                {selectedSeries.first_tournament_year
                  ? `Since ${selectedSeries.first_tournament_year}`
                  : "Since first tournament"}
              </span>
            </span>
          ) : (
            <span className="truncate text-zinc-400">{placeholder}</span>
          )}
          <span className="ml-2 flex items-center gap-1">
            {value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selected series"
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
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={leagueId ? "Search tournament series..." : "Select a organization first"}
            value={search}
            onValueChange={setSearch}
            className="focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0"
          />
          <CommandList>
            <CommandEmpty>No tournament series found.</CommandEmpty>
            <CommandGroup>
              {filteredSeriesOptions.map((series) => (
                <CommandItem
                  key={series.id}
                  value={`${series.name} ${series.league_name || ""}`}
                  className={
                    value === series.id
                      ? "bg-zinc-800 text-white hover:bg-zinc-700 data-[selected=true]:bg-zinc-800 data-[selected=true]:text-white"
                      : "text-zinc-100 hover:bg-zinc-800/80 hover:text-white"
                  }
                  onSelect={() => {
                    onValueChange(series.id);
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium text-zinc-100">
                        {series.name}
                      </span>
                      <span className="truncate text-xs text-zinc-500">
                        {series.league_name || "No organization"}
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
