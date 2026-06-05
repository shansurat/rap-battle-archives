"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { Check, ChevronDown, X, LayoutGrid } from "@/components/ui/icons";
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

type DivisionOption = {
  id: string;
  name: string;
  organization_name?: string | null;
  battle_count: number;
};

type DivisionDropdownProps = {
  id?: string;
  value: string;
  onValueChange: (divisionId: string) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  triggerClassName?: string;
  onDisabledChange?: (disabled: boolean) => void;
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
  return name.trim().charAt(0).toUpperCase() || "D";
};

export default function DivisionDropdown({
  id = "division_id",
  value,
  onValueChange,
  ariaInvalid,
  placeholder = "Select division",
  triggerClassName,
  onDisabledChange,
}: DivisionDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const { data: divisionOptions = [], isLoading: loading } = useDivisionOptions();

  const isDisabled = loading || divisionOptions.length === 0;

  useEffect(() => {
    onDisabledChange?.(isDisabled);
  }, [isDisabled, onDisabledChange]);

  const filteredDivisionOptions = useMemo(() => {
    const query = search.trim().toLowerCase();

    let filtered = divisionOptions;
    if (query) {
      filtered = divisionOptions.filter((division) =>
        division.name.toLowerCase().includes(query) ||
        (division.organization_name && division.organization_name.toLowerCase().includes(query))
      );
    }

    // Sort to put selected division first
    if (value) {
      return [...filtered].sort((a, b) => {
        if (a.id === value) return -1;
        if (b.id === value) return 1;
        return 0;
      });
    }

    return filtered;
  }, [divisionOptions, search, value]);

  const visibleDivisionOptions = useMemo(
    () => filteredDivisionOptions.slice(0, 5),
    [filteredDivisionOptions],
  );

  const selectedDivision = divisionOptions.find((d) => d.id === value) || null;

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
          {selectedDivision ? (
            <span className="flex min-w-0 items-center gap-2 text-left">
              <span className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-none text-[8px] font-bold",
                getFallbackClasses(selectedDivision.name)
              )}>
                {getInitial(selectedDivision.name)}
              </span>
              <span className="truncate">{selectedDivision.name}</span>
            </span>
          ) : (
            <span className="truncate text-neutral-400">
              {loading ? "Loading divisions..." : divisionOptions.length === 0 ? "No available divisions" : placeholder}
            </span>
          )}
          <span className="ml-2 flex items-center gap-1">
            {value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selected division"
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
            placeholder="Search division..."
            value={search}
            onValueChange={setSearch}
            className="h-11 border-0 px-0 ring-0 focus:outline-none focus-visible:outline-none"
          />
          <CommandList onMouseLeave={() => setHoveredId(null)}>
            <CommandEmpty>No division found.</CommandEmpty>
            <CommandGroup className="[&_[cmdk-group-items]]:space-y-1">
              {visibleDivisionOptions.map((division) => (
                <CommandItem
                  key={division.id}
                  value={division.id}
                  onMouseEnter={() => setHoveredId(division.id)}
                  className={cn(
                    "flex cursor-pointer transition-colors",
                    "data-[selected=true]:!bg-neutral-800 data-[selected=true]:!text-white",
                    hoveredId === division.id && value !== division.id
                      ? "!bg-neutral-800 !text-white"
                      : "text-neutral-100 hover:text-white",
                  )}
                  onSelect={() => {
                    onValueChange(division.id);
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <span className="flex min-w-0 items-start gap-2">
                      <span className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-none text-[10px] font-bold",
                        getFallbackClasses(division.name)
                      )}>
                        {getInitial(division.name)}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-medium">{division.name}</span>
                        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-4 text-neutral-400">
                          {division.organization_name && (
                            <span>{division.organization_name}</span>
                          )}
                          {division.organization_name && <span>·</span>}
                          <span>
                            {division.battle_count} {division.battle_count === 1 ? "battle" : "battles"}
                          </span>
                        </span>
                      </span>
                    </span>
                    {value === division.id && <Check className="mt-0.5 h-4 w-4 shrink-0 text-neutral-300" />}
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

export function useDivisionOptions() {
  return useSWR(
    "dropdown-division-options",
    async () => {
      const supabase = createClient();
      const [divisionsRes, battlesRes] = await Promise.all([
        supabase
          .from("divisions")
          .select(`
            id, 
            name, 
            organization:organizations!divisions_organization_id_fkey(name)
          `)
          .order("name", { ascending: true }),
        supabase.from("battles").select("id, division_id"),
      ]);

      if (divisionsRes.error || !divisionsRes.data) {
        return [];
      }

      const battleCounts = new Map<string, number>();
      if (!battlesRes.error && battlesRes.data) {
        for (const battle of battlesRes.data as Array<{ division_id?: string | null }>) {
          if (battle.division_id) {
            battleCounts.set(
              battle.division_id,
              (battleCounts.get(battle.division_id) || 0) + 1,
            );
          }
        }
      }

      return divisionsRes.data.map((d: any) => ({
        id: d.id,
        name: d.name,
        organization_name: d.organization?.name || null,
        battle_count: battleCounts.get(d.id) || 0,
      })) as DivisionOption[];
    },
    { revalidateOnFocus: false, dedupingInterval: 300000 }
  );
}
