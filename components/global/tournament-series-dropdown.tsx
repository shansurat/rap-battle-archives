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
};

type TournamentSeriesDropdownProps = {
  id?: string;
  value: string;
  onValueChange: (seriesId: string) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  triggerClassName?: string;
};

export default function TournamentSeriesDropdown({
  id = "series_id",
  value,
  onValueChange,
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

  useEffect(() => {
    const supabase = createClient();

    const loadSeries = async () => {
      const { data, error } = await supabase
        .from("tournament_series")
        .select(
          `
            id,
            name,
            league:leagues!tournament_series_league_id_fkey(name)
          `,
        )
        .order("name", { ascending: true });

      if (error || !data) {
        setSeriesOptions([]);
        return;
      }

      setSeriesOptions(
        data.map((row: any) => ({
          id: row.id,
          name: row.name || row.id,
          league_name: Array.isArray(row.league) ? row.league[0]?.name || null : row.league?.name || null,
        })),
      );
    };

    loadSeries();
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
          className={cn(
            "h-11 w-full justify-between border-zinc-800 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white",
            triggerClassName,
          )}
        >
          {selectedSeries ? (
            <span className="flex min-w-0 flex-col items-start text-left">
              <span className="truncate">{selectedSeries.name}</span>
              <span className="truncate text-[11px] font-normal text-zinc-500">
                {selectedSeries.league_name || "No league"}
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
            placeholder="Search tournament series..."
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
                        {series.league_name || "No league"}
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
