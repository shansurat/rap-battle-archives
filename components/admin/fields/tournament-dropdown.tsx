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

type TournamentOption = {
  id: string;
  name: string | null;
  year: number;
};

type TournamentDropdownProps = {
  id?: string;
  value: string;
  onValueChange: (tournamentId: string) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  triggerClassName?: string;
};

export default function TournamentDropdown({
  id = "tournament_id",
  value,
  onValueChange,
  ariaInvalid,
  placeholder = "Select tournament",
  triggerClassName,
}: TournamentDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [tournamentOptions, setTournamentOptions] = useState<TournamentOption[]>([]);

  const filteredTournamentOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    
    if (!query) {
      return tournamentOptions;
    }

    return tournamentOptions.filter((tournament) => 
      (tournament.name && tournament.name.toLowerCase().includes(query)) ||
      tournament.year.toString().includes(query)
    );
  }, [tournamentOptions, search]);

  const visibleTournamentOptions = useMemo(
    () => filteredTournamentOptions.slice(0, 10),
    [filteredTournamentOptions],
  );

  const selectedTournament = tournamentOptions.find((t) => t.id === value) || null;

  useEffect(() => {
    const supabase = createClient();

    const loadTournaments = async () => {
      const { data, error } = await supabase
        .from("tournaments")
        .select("id, name, year")
        .order("year", { ascending: false, nullsFirst: false })
        .limit(1000);

      if (!error && data) {
        setTournamentOptions(data);
      }
    };

    loadTournaments();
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
          data-slot="input-group-control"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={ariaInvalid}
          className={cn(
            "h-11 w-full justify-between border-zinc-800 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white",
            triggerClassName,
          )}
        >
          {selectedTournament ? (
            <span className="truncate text-left">{selectedTournament.name || `Tournament ${selectedTournament.year}`}</span>
          ) : (
            <span className="truncate text-zinc-400">
              {placeholder}
            </span>
          )}
          <span className="ml-2 flex items-center gap-1">
            {value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selected tournament"
                className="inline-flex h-6 w-6 items-center justify-center rounded-sm text-zinc-500 opacity-70 transition-colors hover:text-zinc-400"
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
            placeholder="Search tournament..."
            value={search}
            onValueChange={setSearch}
            className="focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0"
          />
          <CommandList>
            <CommandEmpty>No tournament found.</CommandEmpty>
            <CommandGroup>
              {visibleTournamentOptions.map((tournament) => (
                <CommandItem
                  key={tournament.id}
                  value={tournament.id}
                  className={
                    value === tournament.id
                      ? "bg-zinc-800 text-white hover:bg-zinc-700 data-[selected=true]:bg-zinc-800 data-[selected=true]:text-white"
                      : "text-zinc-100 hover:bg-zinc-800/80 hover:text-white"
                  }
                  onSelect={() => {
                    onValueChange(tournament.id);
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium text-zinc-100">
                        {tournament.name || "Unnamed Tournament"}
                      </span>
                      <span className="truncate text-xs text-zinc-500">
                        Year: {tournament.year}
                      </span>
                    </span>
                    {value === tournament.id && <Check className="mt-0.5 h-4 w-4 shrink-0" />}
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
