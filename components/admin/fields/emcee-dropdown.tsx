"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { useDebounce } from "use-debounce";
import Image from "next/image";
import { Check, ChevronDown, X, Loader2, Plus } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { createDraftEmceeAction } from "@/app/admin/emcees/actions";
import { toast } from "sonner";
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

export type EmceeOption = {
  id: string;
  stage_name: string | null;
  real_name: string | null;
  avatar_url?: string | null;
  avatar_alt_text?: string | null;
  battle_count: number;
  organization_count: number;
  crew_count: number;
};

type EmceeDropdownProps = {
  id?: string;
  value: string;
  onValueChange: (emceeId: string) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  disabled?: boolean;
  triggerClassName?: string;
  onDisabledChange?: (disabled: boolean) => void;
  onSelectOption?: (emcee: EmceeOption | null) => void;
  options?: EmceeOption[];
  loading?: boolean;
};

const formatCount = (count: number, singular: string, plural: string) => {
  return `${count} ${count === 1 ? singular : plural}`;
};

const emceeDisplayName = (emcee: { stage_name: string | null; real_name: string | null }) => {
  if (emcee.stage_name && emcee.real_name) {
    return `${emcee.stage_name} (${emcee.real_name})`;
  }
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

export default function EmceeDropdown({
  id = "emcee_id",
  value,
  onValueChange,
  ariaInvalid,
  placeholder = "Select emcee",
  disabled = false,
  triggerClassName,
  onDisabledChange,
  onSelectOption,
  options,
  loading: externalLoading,
}: EmceeDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 250);
  const { mutate } = useSWRConfig();
  const [isCreatingDraft, setIsCreatingDraft] = useState(false);

  const handleCreateDraft = async (nameToCreate: string) => {
    const trimmed = nameToCreate.trim();
    if (!trimmed) return;

    setIsCreatingDraft(true);
    try {
      const res = await createDraftEmceeAction(trimmed);
      if (res.ok) {
        const emcee = res.data;
        const newOption: EmceeOption = {
          id: emcee.id,
          stage_name: emcee.stage_name,
          real_name: null,
          avatar_url: null,
          avatar_alt_text: null,
          battle_count: 0,
          organization_count: 0,
          crew_count: 0,
        };

        onValueChange(emcee.id);
        onSelectOption?.(newOption);
        setHoveredId(null);
        setOpen(false);
        setSearch("");

        mutate((key) => (Array.isArray(key) && key[0] === "dropdown-emcee-options") || (typeof key === "string" && key.startsWith("dropdown-emcee-options")), undefined, { revalidate: true });
        mutate(`selected-emcee-${emcee.id}`, newOption, false);

        toast.success(`Draft emcee "${emcee.stage_name}" created & selected!`);
      } else {
        toast.error(res.error || "Failed to create draft emcee");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setIsCreatingDraft(false);
    }
  };

  const { data, isLoading: internalLoading } = useEmceeOptions(
    debouncedSearch,
    options ? false : true
  );
  const { data: selectedEmceeData } = useSelectedEmcee(value, !!value);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const internalEmceeOptions = data?.emcees || [];
  const dbTotalCount = data?.totalCount || 0;

  const emceeOptions = options || internalEmceeOptions;
  const loading = externalLoading !== undefined ? externalLoading : internalLoading;
  const totalCount = options ? options.length : dbTotalCount;

  const selectedEmcee = selectedEmceeData || emceeOptions.find((emcee) => emcee.id === value) || null;

  const isDisabled = disabled || loading;
  const isTyping = search.trim() !== debouncedSearch.trim();
  const isSearching = isTyping || loading;

  useEffect(() => {
    onDisabledChange?.(isDisabled);
  }, [isDisabled, onDisabledChange]);

  const filteredEmceeOptions = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return emceeOptions;
    }

    return [...emceeOptions].filter((emcee) =>
      (emcee.stage_name || "").toLowerCase().includes(query) ||
      (emcee.real_name || "").toLowerCase().includes(query)
    ).sort((a, b) => {
      const aName = (a.stage_name || "").toLowerCase();
      const bName = (b.stage_name || "").toLowerCase();
      
      const aExact = aName === query;
      const bExact = bName === query;
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;
      
      const aStarts = aName.startsWith(query);
      const bStarts = bName.startsWith(query);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;
      
      const aWordStarts = aName.includes(` ${query}`);
      const bWordStarts = bName.includes(` ${query}`);
      if (aWordStarts && !bWordStarts) return -1;
      if (!aWordStarts && bWordStarts) return 1;

      return aName.localeCompare(bName);
    });
  }, [emceeOptions, search]);

  const visibleEmceeOptions = useMemo(() => {
    let list = [...filteredEmceeOptions];
    const isSearching = !!search.trim();

    if (!isSearching && selectedEmcee) {
      list = list.filter((e) => e.id !== selectedEmcee.id);
      list = [selectedEmcee, ...list];
    }

    return list.slice(0, 15);
  }, [filteredEmceeOptions, selectedEmcee, search]);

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
            "h-11 w-full justify-between border-neutral-800 bg-neutral-900 text-white hover:bg-neutral-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-60",
            triggerClassName,
          )}
        >
          {selectedEmcee ? (
            <span className="flex min-w-0 items-center gap-2 text-left">
              {selectedEmcee.avatar_url ? (
                <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-none bg-transparent">
                  <Image
                    src={selectedEmcee.avatar_url}
                    alt={selectedEmcee.avatar_alt_text || emceeDisplayName(selectedEmcee)}
                    fill
                    className="object-contain"
                  />
                </span>
              ) : (
                <span className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-none text-[8px] font-bold",
                  getFallbackClasses(selectedEmcee.stage_name || selectedEmcee.real_name || selectedEmcee.id)
                )}>
                  {getInitial(selectedEmcee.stage_name || selectedEmcee.real_name || "E")}
                </span>
              )}
              <span className="truncate">{emceeDisplayName(selectedEmcee)}</span>
            </span>
          ) : (
            <span className="truncate text-neutral-400">
              {loading ? "Loading emcees..." : placeholder}
            </span>
          )}
          <span className="ml-2 flex items-center gap-1">
            {value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selected emcee"
                className="inline-flex h-6 w-6 items-center justify-center rounded-none text-neutral-500 opacity-70 transition-colors hover:text-neutral-400"
                onClick={(event) => {
                  event.stopPropagation();
                  onValueChange("");
                  onSelectOption?.(null);
                  setHoveredId(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    event.stopPropagation();
                    onValueChange("");
                    onSelectOption?.(null);
                    setHoveredId(null);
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
          defaultValue={selectedEmcee ? emceeDisplayName(selectedEmcee) : ""}
          shouldFilter={false}
        >
          <CommandInput
            placeholder="Search emcees..."
            value={search}
            onValueChange={setSearch}
            className="h-11 border-0 px-0 ring-0 focus:outline-none focus-visible:outline-none"
          />
          <div className="px-3 py-1.5 bg-black border-b border-neutral-800 text-[10px] font-mono text-neutral-500 flex justify-between items-center">
            <span>
              {search.trim() ? (
                <>
                  Showing <span className="text-neutral-300 font-bold">{visibleEmceeOptions.length}</span> of{" "}
                  <span className="text-neutral-300 font-semibold">{totalCount}</span> matching
                </>
              ) : (
                <>
                  Showing <span className="text-neutral-300 font-bold">{visibleEmceeOptions.length}</span> of{" "}
                  <span className="text-neutral-300 font-bold">{emceeOptions.length}</span> recent
                </>
              )}
            </span>
            <span className="flex items-center gap-1.5 text-neutral-600">
              {loading && <Loader2 className="h-3 w-3 animate-spin text-neutral-300" />}
              <span>
                Total: <span className="font-bold text-neutral-400">{totalCount}</span>
              </span>
            </span>
          </div>
          <CommandList onMouseLeave={() => setHoveredId(null)}>
            {isSearching && filteredEmceeOptions.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-neutral-500">
                <Loader2 className="h-5 w-5 animate-spin text-neutral-300" />
                <span>Searching database...</span>
              </div>
            ) : (
              <>
                {!isSearching && (
                  <CommandEmpty>
                    <div className="py-4 px-3 text-center space-y-3">
                      <p className="text-neutral-500 text-xs">No emcees found.</p>
                      {search.trim().length > 0 && (
                        <button
                          type="button"
                          disabled={isCreatingDraft}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleCreateDraft(search.trim());
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider bg-white text-black hover:bg-neutral-200 transition-colors rounded-none disabled:opacity-50"
                        >
                          {isCreatingDraft ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
                          Create &ldquo;{search.trim()}&rdquo; as Draft
                        </button>
                      )}
                    </div>
                  </CommandEmpty>
                )}
                <CommandGroup className="[&_[cmdk-group-items]]:space-y-1">
              {visibleEmceeOptions.map((emcee) => (
                <CommandItem
                  key={emcee.id}
                  value={emceeDisplayName(emcee)}
                  onMouseEnter={() => setHoveredId(emcee.id)}
                  className={cn(
                    "flex cursor-pointer transition-colors",
                    "data-[selected=true]:bg-transparent data-[selected=true]:text-neutral-100",
                    value === emcee.id || hoveredId === emcee.id
                      ? "!bg-neutral-800 !text-white"
                      : "text-neutral-100 hover:text-white",
                  )}
                  onSelect={() => {
                    onValueChange(emcee.id);
                    onSelectOption?.(emcee);
                    setHoveredId(null);
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <span className="flex min-w-0 items-start gap-2">
                      {emcee.avatar_url ? (
                        <span className="relative mt-0.5 h-8 w-8 shrink-0 overflow-hidden rounded-none bg-transparent">
                          <Image
                            src={emcee.avatar_url}
                            alt={emcee.avatar_alt_text || emceeDisplayName(emcee)}
                            fill
                            className="object-contain"
                          />
                        </span>
                      ) : (
                        <span className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-none text-[10px] font-bold",
                          getFallbackClasses(emcee.stage_name || emcee.real_name || emcee.id)
                        )}>
                          {getInitial(emcee.stage_name || emcee.real_name || "E")}
                        </span>
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-medium text-neutral-100">
                          {emceeDisplayName(emcee)}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-4 text-neutral-400">
                          {[
                            emcee.battle_count > 0 && formatCount(emcee.battle_count, "battle", "battles"),
                            emcee.crew_count > 0 && formatCount(emcee.crew_count, "crew", "crews"),
                          ]
                            .filter(Boolean)
                            .map((stat, i, arr) => (
                              <span key={i} className="flex items-center gap-1.5">
                                <span>{stat}</span>
                                {i < arr.length - 1 && <span className="text-neutral-600">·</span>}
                              </span>
                            ))}
                        </span>
                      </span>
                    </span>
                    {value === emcee.id && <Check className="mt-0.5 h-4 w-4 shrink-0 text-neutral-300" />}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
            {search.trim().length > 1 && !visibleEmceeOptions.some((e) => e.stage_name?.toLowerCase() === search.trim().toLowerCase()) && (
              <div className="p-2 border-t border-neutral-800 bg-neutral-950 sticky bottom-0 z-10">
                <button
                  type="button"
                  disabled={isCreatingDraft}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleCreateDraft(search.trim());
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-bold uppercase tracking-wider bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 transition-colors rounded-none disabled:opacity-50"
                >
                  <span className="flex items-center gap-2 truncate">
                    {isCreatingDraft ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
                    <span className="truncate">Create &ldquo;{search.trim()}&rdquo; as Draft</span>
                  </span>
                  <span className="text-[9px] text-neutral-500 font-mono tracking-widest shrink-0">+ DRAFT</span>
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

export function useEmceeOptions(search: string = "", shouldFetch: boolean = true) {
  return useSWR(
    shouldFetch ? ["dropdown-emcee-options", search] : null,
    async () => {
      const supabase = createClient();
      let query = supabase
        .from("emcees")
        .select(`
          id,
          stage_name,
          real_name,
          images:avatar_id (
            public_url,
            alt_text
          ),
          battle_participants (
            id
          ),
          emcee_crews (
            crew_id
          )
        `, { count: "exact" });

      if (search && search.trim()) {
        const term = search.trim();
        query = query.or(`stage_name.ilike.%${term}%,real_name.ilike.%${term}%,slug.ilike.%${term}%`);
      }

      const limit = search && search.trim() ? 20 : 50;
      const { data, error, count } = await query
        .order("stage_name", { ascending: true })
        .limit(limit);

      if (error || !data) {
        console.error("Failed to fetch emcee options", error);
        return { emcees: [], totalCount: 0 };
      }

      const emceeOptionsMapped: EmceeOption[] = data.map((emcee: any) => {
        const avatarObj = Array.isArray(emcee.images) ? emcee.images[0] : emcee.images;
        return {
          id: emcee.id,
          stage_name: emcee.stage_name || null,
          real_name: emcee.real_name || null,
          avatar_url: avatarObj?.public_url || null,
          avatar_alt_text: avatarObj?.alt_text || null,
          battle_count: emcee.battle_participants?.length || 0,
          organization_count: 0,
          crew_count: emcee.emcee_crews?.length || 0,
        };
      });

      return {
        emcees: emceeOptionsMapped,
        totalCount: count ?? emceeOptionsMapped.length,
      };
    },
    { revalidateOnFocus: false, dedupingInterval: 30000 }
  );
}

export function useSelectedEmcee(emceeId: string | null, shouldFetch: boolean = true) {
  return useSWR(
    shouldFetch && emceeId ? `selected-emcee-${emceeId}` : null,
    async () => {
      if (!emceeId) return null;
      
      const supabase = createClient();
      const { data, error } = await supabase
        .from("emcees")
        .select(`
          id,
          stage_name,
          real_name,
          images:avatar_id (
            public_url,
            alt_text
          ),
          battle_participants (
            id
          ),
          emcee_crews (
            crew_id
          )
        `)
        .eq("id", emceeId)
        .maybeSingle();

      if (error || !data) return null;

      const avatarObj = Array.isArray(data.images) ? data.images[0] : data.images;
      return {
        id: data.id,
        stage_name: data.stage_name || null,
        real_name: data.real_name || null,
        avatar_url: avatarObj?.public_url || null,
        avatar_alt_text: avatarObj?.alt_text || null,
        battle_count: data.battle_participants?.length || 0,
        organization_count: 0,
        crew_count: data.emcee_crews?.length || 0,
      } as EmceeOption;
    },
    { revalidateOnFocus: false, dedupingInterval: 300000 }
  );
}

export function useSelectedEmcees(emceeIds: string[], shouldFetch: boolean = true) {
  const key = emceeIds.length > 0 ? emceeIds.sort().join(",") : null;
  return useSWR(
    shouldFetch && key ? `selected-emcees-${key}` : null,
    async () => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("emcees")
        .select(`
          id,
          stage_name,
          real_name,
          status,
          images:avatar_id (
            public_url,
            alt_text
          ),
          battle_participants (
            battle:battle_id (
              event:event_id (
                organization_id,
                event_organizations (organization_id)
              ),
              tournament_battles (
                tournament:tournament_id (organization_id)
              ),
              division:division_id (organization_id)
            )
          ),
          emcee_crews (
            count
          )
        `)
        .in("id", emceeIds);

      if (error || !data) return [];

      interface EmceeSingleResult {
        id: string;
        stage_name: string | null;
        real_name: string | null;
        status: string | null;
        images: {
          public_url: string | null;
          alt_text: string | null;
        } | null;
        battle_participants: Array<{
          battle: {
            event: {
              organization_id: string | null;
              event_organizations?: Array<{ organization_id: string | null }> | null;
            } | null;
            tournament_battles: Array<{ tournament: { organization_id: string | null } | null }> | null;
            division: { organization_id: string | null } | null;
          } | null;
        }> | null;
        emcee_crews: Array<{ count: number }> | null;
      }

      return (data as unknown as EmceeSingleResult[]).map(emcee => {
        // Calculate counts for selected emcee
        const battle_count = emcee.battle_participants?.length || 0;
        const crew_count = emcee.emcee_crews?.[0]?.count || 0;

        const orgIds = new Set<string>();
        emcee.battle_participants?.forEach((bp) => {
          const b = bp.battle;
          if (!b) return;
          const eventOrg = b.event?.organization_id;
          const divOrg = b.division?.organization_id;
          if (eventOrg) orgIds.add(eventOrg);
          b.event?.event_organizations?.forEach((eo) => {
            if (eo.organization_id) orgIds.add(eo.organization_id);
          });
          if (divOrg) orgIds.add(divOrg);
          b.tournament_battles?.forEach((tb: any) => {
             if (tb.tournament?.organization_id) {
                orgIds.add(tb.tournament.organization_id);
             }
          });
        });
        const organization_count = orgIds.size;

        return {
          id: emcee.id,
          stage_name: emcee.stage_name || null,
          real_name: emcee.real_name || null,
          avatar_url: emcee.images?.public_url || null,
          avatar_alt_text: emcee.images?.alt_text || null,
          battle_count,
          organization_count,
          crew_count,
        } as EmceeOption;
      });
    },
    { revalidateOnFocus: false, dedupingInterval: 300000 }
  );
}