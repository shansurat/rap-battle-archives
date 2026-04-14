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

type EventSeriesOption = {
  id: string;
  name: string;
  organization_id: string | null;
  edition_count: number;
  first_edition_year: number | null;
};

type EventSeriesDropdownProps = {
  id?: string;
  value: string;
  leagueId: string;
  onValueChange: (seriesId: string) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  triggerClassName?: string;
};

export default function EventSeriesDropdown({
  id = "series_id",
  value,
  leagueId,
  onValueChange,
  ariaInvalid,
  placeholder = "Select series",
  triggerClassName,
}: EventSeriesDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [seriesOptions, setSeriesOptions] = useState<EventSeriesOption[]>([]);

  const filteredSeriesOptions = useMemo(() => {
    if (!leagueId) {
      return [];
    }

    const query = search.trim().toLowerCase();
    const inLeague = seriesOptions.filter((series) => series.organization_id === leagueId);

    if (!query) {
      return inLeague;
    }

    return inLeague.filter((series) => series.name.toLowerCase().includes(query));
  }, [seriesOptions, leagueId, search]);

  const visibleSeriesOptions = useMemo(
    () => filteredSeriesOptions.slice(0, 5),
    [filteredSeriesOptions],
  );

  const selectedSeries = seriesOptions.find((series) => series.id === value) || null;

  useEffect(() => {
    const supabase = createClient();

    const loadSeries = async () => {
      const [seriesRes, eventsRes] = await Promise.all([
        supabase
          .from("event_series")
          .select("id, name, organization_id")
          .order("name", { ascending: true })
          .limit(1000),
        supabase
          .from("events")
          .select("series_id, start_date")
          .not("series_id", "is", null)
          .limit(5000),
      ]);

      if (seriesRes.error || !seriesRes.data) {
        setSeriesOptions([]);
        return;
      }

      const editionsBySeries = new Map<string, { count: number; firstYear: number | null }>();

      if (!eventsRes.error && eventsRes.data) {
        for (const row of eventsRes.data as Array<{ series_id?: string | null; start_date?: string | null }>) {
          const seriesId = row.series_id;
          if (!seriesId) {
            continue;
          }

          const current = editionsBySeries.get(seriesId) || { count: 0, firstYear: null };
          current.count += 1;

          if (row.start_date) {
            const date = new Date(row.start_date);
            if (!Number.isNaN(date.getTime())) {
              const year = date.getFullYear();
              if (!current.firstYear || year < current.firstYear) {
                current.firstYear = year;
              }
            }
          }

          editionsBySeries.set(seriesId, current);
        }
      }

      setSeriesOptions(
        seriesRes.data.map((row: any) => ({
          id: row.id,
          name: row.name || row.id,
          organization_id: row.organization_id || null,
          edition_count: editionsBySeries.get(row.id)?.count || 0,
          first_edition_year: editionsBySeries.get(row.id)?.firstYear || null,
        })),
      );
    };

    loadSeries();
  }, []);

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

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (!leagueId && nextOpen) {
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
          disabled={!leagueId}
          className={cn(
            "h-11 w-full justify-between border-zinc-800 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-60",
            triggerClassName,
          )}
        >
          {selectedSeries ? (
            <span className="truncate text-left">{selectedSeries.name}</span>
          ) : (
            <span className="truncate text-zinc-400">
              {leagueId ? placeholder : "Select organization first"}
            </span>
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
            placeholder="Search series..."
            value={search}
            onValueChange={setSearch}
            className="focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0"
          />
          <CommandList>
            <CommandEmpty>
              {leagueId
                ? "No event series found for this organization."
                : "Select a organization first."}
            </CommandEmpty>
            <CommandGroup>
              {visibleSeriesOptions.map((series) => (
                <CommandItem
                  key={series.id}
                  value={`${series.name} ${series.id}`}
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
                        {Number(series.edition_count) || 0} {(Number(series.edition_count) || 0) === 1 ? "edition" : "editions"}
                        {series.first_edition_year ? ` since ${series.first_edition_year}` : ""}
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