"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Check, ChevronDown, X, Search } from "lucide-react";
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
import EmceeChip from "./emcee-chip";

type EmceeOption = {
  id: string;
  stage_name: string | null;
  real_name: string | null;
  avatar_url?: string | null;
  avatar_alt_text?: string | null;
  battle_count: number;
  organization_count: number;
  crew_count: number;
};

type EmceeMultiSelectProps = {
  id?: string;
  values: string[];
  onValueChange: (emceeIds: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  triggerClassName?: string;
  options?: EmceeOption[];
  loading?: boolean;
};

const formatCount = (count: number, singular: string, plural: string) => {
  return `${count} ${count === 1 ? singular : plural}`;
};

const emceeDisplayName = (emcee: { stage_name: string | null; real_name: string | null }) => {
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

export default function EmceeMultiSelect({
  id = "emcee_ids",
  values = [],
  onValueChange,
  placeholder = "Select emcees...",
  disabled = false,
  triggerClassName,
  options = [],
  loading = false,
}: EmceeMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filteredOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = options.filter(opt =>
      !query ||
      (opt.stage_name || "").toLowerCase().includes(query) ||
      (opt.real_name || "").toLowerCase().includes(query)
    );

    // Sort selected emcees to the top
    return [...filtered].sort((a, b) => {
      const aSelected = values.includes(a.id);
      const bSelected = values.includes(b.id);
      if (aSelected && !bSelected) return -1;
      if (!aSelected && bSelected) return 1;
      return 0;
    }).slice(0, 7);
  }, [options, search]);

  const selectedEmcees = useMemo(() => {
    return values.map(val => options.find(opt => opt.id === val)).filter(Boolean) as EmceeOption[];
  }, [values, options]);

  const toggleEmcee = (emceeId: string) => {
    if (values.includes(emceeId)) {
      onValueChange(values.filter(id => id !== emceeId));
    } else {
      onValueChange([...values, emceeId]);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <div
          role="combobox"
          aria-expanded={open}
          className={cn(
            "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm transition-all hover:bg-zinc-900/50 cursor-pointer",
            disabled && "opacity-50 cursor-not-allowed",
            triggerClassName
          )}
        >
          <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
            {selectedEmcees.length === 0 ? (
              <span className="text-zinc-500">{loading ? "Loading emcees..." : placeholder}</span>
            ) : (
              selectedEmcees.map((emcee) => (
                <EmceeChip
                  key={emcee.id}
                  stageName={emcee.stage_name || "Unknown"}
                  avatarUrl={emcee.avatar_url}
                  onRemove={() => toggleEmcee(emcee.id)}
                  className="bg-zinc-900 border-zinc-800 h-6 pl-0.5"
                />
              ))
            )}
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-zinc-500 opacity-50" />
        </div>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="z-[130] w-[var(--radix-popper-anchor-width)] p-0 bg-zinc-950 border-zinc-800 shadow-2xl"
      >
        <Command shouldFilter={false} className="bg-transparent">
          <CommandInput
            placeholder="Search emcees..."
            value={search}
            onValueChange={setSearch}
            className="h-11 border-0 shadow-none ring-0 focus:ring-0 focus-visible:ring-0 focus:outline-none focus-visible:outline-none"
          />
          <CommandList className="max-h-[300px] overflow-y-auto">
            <CommandEmpty className="py-6 text-center text-xs text-zinc-500 uppercase tracking-widest font-medium">
              {loading ? "Loading emcees..." : "No emcees found"}
            </CommandEmpty>
            <CommandGroup className="[&_[cmdk-group-items]]:space-y-0.5 pb-2">
              {filteredOptions.map((emcee) => {
                const isSelected = values.includes(emcee.id);
                return (
                  <CommandItem
                    key={emcee.id}
                    onSelect={() => toggleEmcee(emcee.id)}
                    className="flex items-start gap-3 p-3 cursor-pointer hover:bg-zinc-900 data-[selected=true]:bg-zinc-900 transition-colors"
                  >
                    <div className={cn(
                      "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-zinc-700 transition-all",
                      isSelected ? "bg-red-500 border-red-500 text-white" : "bg-transparent hover:border-zinc-500"
                    )}>
                      {isSelected && <Check className="h-3 w-3" />}
                    </div>

                    <div className="flex flex-1 min-w-0 items-start gap-3">
                      {emcee.avatar_url ? (
                        <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full ring-1 ring-zinc-800">
                          <Image src={emcee.avatar_url} alt="" fill className="object-cover" />
                        </div>
                      ) : (
                        <div className={cn(
                          "h-9 w-9 shrink-0 flex items-center justify-center rounded-full text-[10px] font-bold ring-1 ring-zinc-800",
                          getFallbackClasses(emcee.stage_name || emcee.id)
                        )}>
                          {getInitial(emcee.stage_name || "E")}
                        </div>
                      )}

                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-zinc-100 truncate">{emcee.stage_name}</span>
                          {emcee.real_name && <span className="text-[10px] text-zinc-500 truncate font-normal">({emcee.real_name})</span>}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-zinc-500 mt-0.5">
                          {[
                            emcee.battle_count > 0 && formatCount(emcee.battle_count, "battle", "battles"),
                            emcee.organization_count > 0 && formatCount(emcee.organization_count, "org", "orgs"),
                            emcee.crew_count > 0 && formatCount(emcee.crew_count, "crew", "crews"),
                          ]
                            .filter(Boolean)
                            .map((stat, i, arr) => (
                              <div key={i} className="flex items-center gap-2">
                                <span>{stat}</span>
                                {i < arr.length - 1 && <span className="text-zinc-700 font-bold">·</span>}
                              </div>
                            ))}
                        </div>
                      </div>
                    </div>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
