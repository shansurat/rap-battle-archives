"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Check, ChevronDown, Loader2 } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import {
  EmceeOption,
  filterAndRankEmceeOptions,
  getMatchedEmceeAlias,
} from "@/lib/utils/emcee-search";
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

const DEFAULT_MULTI_LIMIT = 30;

type EmceeMultiSelectProps = {
  id?: string;
  values: string[];
  onValueChange: (emceeIds: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  triggerClassName?: string;
  options?: EmceeOption[];
  loading?: boolean;
  isSearching?: boolean;
  totalCount?: number;
  hasMore?: boolean;
  onLoadMore?: () => void;
  onOpenChange?: (open: boolean) => void;
  side?: string;
  onSearchChange?: (search: string) => void;
};

const getSideColor = (side: string) => {
  const colors: Record<string, { text: string; bg: string; selected: string; check: string }> = {
    A: { text: "text-blue-400", bg: "bg-blue-500/5", selected: "bg-blue-500/10", check: "text-blue-500" },
    B: { text: "text-neutral-400", bg: "bg-white text-black/5", selected: "bg-white text-black/10", check: "text-neutral-300" },
    C: { text: "text-emerald-400", bg: "bg-emerald-500/5", selected: "bg-emerald-500/10", check: "text-emerald-500" },
    D: { text: "text-amber-400", bg: "bg-amber-500/5", selected: "bg-amber-500/10", check: "text-amber-500" },
    E: { text: "text-violet-400", bg: "bg-violet-500/5", selected: "bg-violet-500/10", check: "text-violet-500" },
    F: { text: "text-cyan-400", bg: "bg-cyan-500/5", selected: "bg-cyan-500/10", check: "text-cyan-500" },
    G: { text: "text-pink-400", bg: "bg-pink-500/5", selected: "bg-pink-500/10", check: "text-pink-500" },
  };

  return colors[side] || { text: "text-neutral-400", bg: "bg-neutral-500/5", selected: "bg-neutral-500/10", check: "text-neutral-500" };
};

const formatCount = (count: number, singular: string, plural: string) => {
  return `${count} ${count === 1 ? singular : plural}`;
};

const emceeDisplayName = (emcee: { stage_name: string | null; real_name: string | null }) => {
  return emcee.stage_name || emcee.real_name || "Unknown emcee";
};

const avatarColors = [
  "bg-purple-600/25 text-purple-100",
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
  isSearching,
  totalCount,
  hasMore,
  onLoadMore,
  onOpenChange,
  side = "A",
  onSearchChange,
}: EmceeMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [localLimit, setLocalLimit] = useState(DEFAULT_MULTI_LIMIT);
  const listRef = useRef<HTMLDivElement | null>(null);

  const sideColors = getSideColor(side);
  const activeSearching = isSearching ?? loading;

  useEffect(() => {
    if (!open) {
      setSearch("");
      setLocalLimit(DEFAULT_MULTI_LIMIT);
      if (onSearchChange) onSearchChange("");
    }
  }, [open, onSearchChange]);

  const rankedMatches = useMemo(() => {
    const hasQuery = Boolean(search.trim());
    if (hasQuery) {
      // During active search, sort strictly by relevance so selected substring matches
      // never push an exact match down.
      return filterAndRankEmceeOptions(options, search);
    }

    const selectedSet = new Set(values);
    const selectedFirst = options.filter((opt) => selectedSet.has(opt.id));
    const remaining = options.filter((opt) => !selectedSet.has(opt.id));
    return [...selectedFirst, ...remaining];
  }, [options, search, values]);

  const filteredOptions = useMemo(() => {
    if (onLoadMore) {
      return rankedMatches;
    }
    const effectiveLimit = search.trim()
      ? localLimit
      : Math.max(localLimit, values.length + 15);
    return rankedMatches.slice(0, effectiveLimit);
  }, [localLimit, onLoadMore, rankedMatches, search, values.length]);

  const topOptionId = filteredOptions[0]?.id || null;
  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = 0;
    }
  }, [open, search, topOptionId]);

  const selectedEmcees = useMemo(() => {
    return values.map((val) => options.find((opt) => opt.id === val)).filter(Boolean) as EmceeOption[];
  }, [values, options]);

  const toggleEmcee = (emceeId: string) => {
    if (values.includes(emceeId)) {
      onValueChange(values.filter((existingId) => existingId !== emceeId));
    } else {
      onValueChange([...values, emceeId]);
    }
  };

  const canLoadMore = onLoadMore
    ? Boolean(hasMore) && !activeSearching
    : rankedMatches.length > filteredOptions.length;

  const remainingCount = onLoadMore
    ? Math.max((totalCount ?? filteredOptions.length) - filteredOptions.length, 0)
    : Math.max(rankedMatches.length - filteredOptions.length, 0);

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        onOpenChange?.(nextOpen);
      }}
    >
      <PopoverTrigger asChild>
        <div
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-listbox`}
          className={cn(
            "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-none border border-neutral-800 bg-black px-3 py-2 text-sm transition-all hover:bg-neutral-900/50 cursor-pointer",
            disabled && "opacity-50 cursor-not-allowed",
            triggerClassName,
          )}
        >
          <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
            {selectedEmcees.length === 0 ? (
              <span className="text-neutral-500 font-medium">
                {loading && values.length > 0 ? "Loading emcees..." : placeholder}
              </span>
            ) : (
              selectedEmcees.map((emcee) => (
                <EmceeChip
                  key={emcee.id}
                  stageName={emcee.stage_name || "Unknown"}
                  avatarUrl={emcee.avatar_url}
                  onRemove={() => toggleEmcee(emcee.id)}
                  className="bg-neutral-900 border-neutral-800 h-6 pl-0.5"
                />
              ))
            )}
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-neutral-500 opacity-50" />
        </div>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="z-[130] w-[var(--radix-popper-anchor-width)] p-0 bg-black border-neutral-800"
      >
        <Command shouldFilter={false} className="bg-transparent">
          <CommandInput
            placeholder="Search emcees..."
            value={search}
            onValueChange={(val) => {
              setSearch(val);
              setLocalLimit(DEFAULT_MULTI_LIMIT);
              if (onSearchChange) onSearchChange(val);
            }}
            className="h-11 border-0 ring-0 focus:outline-none focus-visible:outline-none"
          />
          <CommandList
            ref={listRef}
            id={`${id}-listbox`}
            className="max-h-[260px] overflow-y-auto"
            onWheel={(e) => e.stopPropagation()}
          >
            {activeSearching && filteredOptions.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-neutral-500">
                <Loader2 className="h-4 w-4 animate-spin text-neutral-300" />
                <span>Searching database...</span>
              </div>
            ) : (
              <>
                {!activeSearching && (
                  <CommandEmpty className="py-8 text-center text-xs text-neutral-500 uppercase tracking-widest font-bold">
                    No emcees found
                  </CommandEmpty>
                )}
                <CommandGroup className="[&_[cmdk-group-items]]:space-y-2 p-1">
                  {filteredOptions.map((emcee) => {
                    const isSelected = values.includes(emcee.id);
                    const matchedAlias = getMatchedEmceeAlias(emcee, search);
                    const nonPublishedStatus =
                      emcee.status && emcee.status !== "published"
                        ? emcee.status.toUpperCase()
                        : null;
                    const metaItems = [
                      emcee.battle_count > 0 && formatCount(emcee.battle_count, "battle", "battles"),
                      emcee.organization_count > 0 && formatCount(emcee.organization_count, "org", "orgs"),
                      emcee.crew_count > 0 && formatCount(emcee.crew_count, "crew", "crews"),
                      matchedAlias && `aka ${matchedAlias}`,
                    ].filter(Boolean) as string[];

                    return (
                      <CommandItem
                        key={emcee.id}
                        value={`${emceeDisplayName(emcee)}::${emcee.id}`}
                        onSelect={() => toggleEmcee(emcee.id)}
                        className={cn(
                          "group flex items-start gap-3 p-3 rounded-none cursor-pointer transition-all duration-200",
                          isSelected
                            ? cn(
                                sideColors.selected,
                                "text-white data-[selected=true]:opacity-100",
                                sideColors.selected.replace("bg-", "data-[selected=true]:bg-"),
                              )
                            : "data-[selected=true]:bg-neutral-900 data-[selected=true]:text-white text-neutral-400",
                        )}
                      >
                        <div className="flex flex-1 min-w-0 items-start gap-3">
                          <div className="relative shrink-0">
                            {emcee.avatar_url ? (
                              <div className="relative h-10 w-10 overflow-hidden rounded-none ring-1 ring-neutral-800">
                                <Image src={emcee.avatar_url} alt="" fill className="object-cover" />
                              </div>
                            ) : (
                              <div className={cn(
                                "h-10 w-10 flex items-center justify-center rounded-none text-[10px] font-bold ring-1 ring-neutral-800",
                                getFallbackClasses(emcee.stage_name || emcee.id),
                              )}>
                                {getInitial(emcee.stage_name || "E")}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-col min-w-0 flex-1 pt-0.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className={cn(
                                "text-sm font-bold tracking-tight truncate",
                                isSelected ? "text-white" : "group-data-[selected=true]:text-white text-neutral-100",
                              )}>
                                {emcee.stage_name || emcee.real_name || "Unknown emcee"}
                              </span>
                              {emcee.real_name && (
                                <span className={cn(
                                  "text-[10px] truncate font-medium opacity-60",
                                  isSelected ? "text-neutral-300" : "group-data-[selected=true]:text-neutral-300 text-neutral-500",
                                )}>
                                  {emcee.real_name}
                                </span>
                              )}
                              {nonPublishedStatus && (
                                <span className="shrink-0 px-1 py-0.2 text-[9px] font-mono uppercase tracking-wider border border-neutral-700 bg-neutral-900 text-neutral-400">
                                  {nonPublishedStatus}
                                </span>
                              )}
                            </div>
                            <div className={cn(
                              "flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-medium mt-1",
                              isSelected ? "text-neutral-400" : "group-data-[selected=true]:text-neutral-400 text-neutral-500",
                            )}>
                              {metaItems.map((stat, i) => (
                                <div key={i} className="flex items-center gap-2">
                                  <span>{stat}</span>
                                  {i < metaItems.length - 1 && (
                                    <span className={cn(
                                      "font-black opacity-30",
                                      isSelected ? "text-neutral-500" : "group-data-[selected=true]:text-neutral-500 text-neutral-600",
                                    )}>·</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>

                          {isSelected && (
                            <div className="pt-2 pr-1">
                              <Check className={cn("h-4 w-4", sideColors.check)} />
                            </div>
                          )}
                        </div>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
                {canLoadMore && (
                  <div className="px-2 py-1.5 border-t border-neutral-900">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (onLoadMore) {
                          onLoadMore();
                        } else {
                          setLocalLimit((prev) => prev + DEFAULT_MULTI_LIMIT);
                        }
                      }}
                      className="w-full py-1.5 text-[11px] font-mono uppercase tracking-wider text-neutral-400 hover:text-white hover:bg-neutral-900 transition-colors"
                    >
                      Show more ({remainingCount} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
