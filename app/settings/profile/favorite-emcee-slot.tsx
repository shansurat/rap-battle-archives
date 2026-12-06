"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useDebounce } from "use-debounce";
import { Plus, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Check } from "@/components/ui/icons";
import {
  filterAndRankEmceeOptions,
  getMatchedEmceeAlias,
} from "@/lib/utils/emcee-search";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  useEmceeOptions,
  useSelectedEmcee,
} from "@/components/admin/fields/emcee-dropdown";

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

const emceeDisplayName = (emcee: { stage_name: string | null; real_name: string | null }) => {
  if (emcee.stage_name && emcee.real_name) {
    return `${emcee.stage_name} (${emcee.real_name})`;
  }
  return emcee.stage_name || emcee.real_name || "Unknown emcee";
};

type FavoriteEmceeSlotProps = {
  value: string;
  onValueChange: (emceeId: string) => void;
  disabledIds?: string[];
};

export function FavoriteEmceeSlot({ value, onValueChange, disabledIds }: FavoriteEmceeSlotProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 250);

  const { data: selectedEmceeData } = useSelectedEmcee(value, !!value);
  const hasDebouncedQuery = debouncedSearch.trim().length > 0;
  const {
    data,
    isLoading: internalLoading,
    isValidating,
  } = useEmceeOptions(debouncedSearch, open && hasDebouncedQuery, {
    publishedOnly: true,
    limit: 20,
  });

  const rankedOptions = useMemo(() => {
    if (!search.trim()) return [];
    return filterAndRankEmceeOptions(data?.emcees || [], search);
  }, [data?.emcees, search]);

  const displayOptions = rankedOptions.slice(0, 12);
  const isSearching =
    search.trim() !== debouncedSearch.trim() ||
    (hasDebouncedQuery && (internalLoading || isValidating));

  const selectedEmcee = selectedEmceeData || null;

  return (
    <>
      <div
        className="w-full flex flex-col gap-1.5 group"
      >
        <div
          role={selectedEmcee ? undefined : "button"}
          tabIndex={selectedEmcee ? -1 : 0}
          onClick={() => {
            if (selectedEmcee) return;
            setSearch("");
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (selectedEmcee) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setSearch("");
              setOpen(true);
            }
          }}
          className={cn(
            "relative w-full h-auto aspect-[2/3] overflow-hidden rounded-sm border border-neutral-800 bg-neutral-900/50 hover:bg-neutral-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 flex items-center justify-center",
            !selectedEmcee ? "border-dashed cursor-pointer" : ""
          )}
        >
        {selectedEmcee ? (
          <>
            {selectedEmcee.avatar_url ? (
              <Image
                src={selectedEmcee.avatar_url}
                alt={selectedEmcee.avatar_alt_text || emceeDisplayName(selectedEmcee)}
                fill
                className="object-cover grayscale transition-all duration-300 group-hover:grayscale-0 group-hover:scale-105"
              />
            ) : (
              <div
                className={cn(
                  "flex h-full w-full items-center justify-center text-5xl font-bold opacity-30",
                  getFallbackClasses(selectedEmcee.stage_name || selectedEmcee.real_name || selectedEmcee.id)
                )}
              >
                {getInitial(selectedEmcee.stage_name || selectedEmcee.real_name || "E")}
              </div>
            )}
            <button
              type="button"
              className="absolute top-0 right-0 p-2 text-white/80 opacity-0 group-hover:opacity-100 transition-all hover:text-red-500 hover:scale-110 z-20 drop-shadow-[0_0_8px_rgba(0,0,0,0.8)]"
              onClick={(e) => {
                e.stopPropagation();
                onValueChange("");
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </>
        ) : (
          <Plus className="h-8 w-8 text-neutral-600 group-hover:text-neutral-400 transition-colors" strokeWidth={1} />
        )}
        </div>

        {selectedEmcee && (
          <div className="px-0.5 text-center">
            <span className="block truncate text-xs md:text-sm font-bold text-neutral-300 transition-colors group-hover:text-white">
              {selectedEmcee.stage_name || selectedEmcee.real_name}
            </span>
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="bg-neutral-950 border-neutral-800 text-white max-w-[450px] p-6 [&>button]:right-6 [&>button]:top-6 data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-1/2 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-1/2 data-[state=open]:zoom-in-[105%] data-[state=closed]:zoom-out-[105%] data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 transition-all duration-200 ease-out gap-0"
        >
          <DialogHeader className="mb-6">
            <DialogTitle className="text-[11px] font-bold tracking-widest text-neutral-400 uppercase">
              Pick a Favorite Emcee
            </DialogTitle>
          </DialogHeader>

          <div className="flex flex-col mb-4">
            <label className="text-sm font-medium text-white mb-2">Name of Emcee</label>
            <div className="relative">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 border-neutral-800 bg-neutral-900 text-white focus-visible:ring-1 focus-visible:ring-neutral-700 w-full rounded-md px-3 pr-9"
                autoFocus
                spellCheck={false}
              />
              {isSearching && (
                <Loader2 className="h-4 w-4 animate-spin text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2" />
              )}
            </div>
          </div>

          <div className="-mx-6 -mb-2">
            {search.trim().length === 0 ? (
              <div className="py-8 flex items-center justify-center text-sm text-neutral-400">
                Type an emcee name to search...
              </div>
            ) : isSearching && displayOptions.length === 0 ? (
              <div className="py-8 flex items-center justify-center gap-2 text-sm text-neutral-400">
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching...
              </div>
            ) : displayOptions.length === 0 ? (
              <div className="py-8 flex items-center justify-center text-sm text-neutral-400">
                No emcees found.
              </div>
            ) : (
              <div className="flex flex-col max-h-[320px] overflow-y-auto">
                {displayOptions.map((emcee) => {
                  const isSelected = value === emcee.id;
                  const isAlreadyPicked = disabledIds?.includes(emcee.id) && !isSelected;
                  const matchedAlias = getMatchedEmceeAlias(emcee, search);

                  return (
                    <button
                      key={emcee.id}
                      type="button"
                      disabled={isAlreadyPicked}
                      onClick={() => {
                        if (isAlreadyPicked) return;
                        onValueChange(emcee.id);
                        setOpen(false);
                      }}
                      className={cn(
                        "flex items-center gap-3 w-full px-6 py-2 rounded-none hover:bg-neutral-900 transition-colors text-left",
                        isSelected && "bg-neutral-900",
                        isAlreadyPicked && "opacity-50 cursor-not-allowed hover:bg-transparent"
                      )}
                    >
                      {emcee.avatar_url ? (
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-sm bg-transparent">
                          <Image
                            src={emcee.avatar_url}
                            alt={emcee.avatar_alt_text || emceeDisplayName(emcee)}
                            fill
                            className="object-cover"
                          />
                        </div>
                      ) : (
                        <div
                          className={cn(
                            "flex h-12 w-12 shrink-0 items-center justify-center rounded-sm text-sm font-bold",
                            getFallbackClasses(emcee.stage_name || emcee.real_name || emcee.id)
                          )}
                        >
                          {getInitial(emcee.stage_name || emcee.real_name || "E")}
                        </div>
                      )}
                      <div className="flex flex-col min-w-0 flex-1 py-1">
                        <span className="truncate text-base font-bold text-neutral-100 leading-tight">
                          {emceeDisplayName(emcee)}
                        </span>
                        <span className="text-sm text-neutral-400 mt-0.5 truncate">
                          {isAlreadyPicked
                            ? "Already selected"
                            : [
                                `${emcee.battle_count} ${emcee.battle_count === 1 ? "battle" : "battles"}`,
                                matchedAlias && `aka ${matchedAlias}`,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                        </span>
                      </div>
                      {isSelected && <Check className="h-4 w-4 text-white ml-auto" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
