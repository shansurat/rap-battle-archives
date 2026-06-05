"use client";

import { useState } from "react";
import useSWR from "swr";
import { useDebounce } from "use-debounce";
import { createClient } from "@/lib/supabase/client";
import { Loader2, Plus } from "@/components/ui/icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";

type BattleLinkMode = "event" | "tournament";

interface BattleLinkPopoverProps {
  /** The current entity ID (event or tournament) being edited */
  entityId: string;
  /** Whether we're linking by event_id or tournament_id */
  mode: BattleLinkMode;
  /** Callback when a battle is linked */
  onLink: (battleId: string) => void;
}

type SearchResult = {
  id: string;
  title: string;
  slug: string | null;
  linkedEntityId: string | null;
};

export function BattleLinkPopover({ entityId, mode, onLink }: BattleLinkPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 250);

  const foreignField = mode === "event" ? "event_id" : "tournament_id";
  const otherLabel = mode === "event" ? "Other Event" : "Other Tournament";

  // Get total battle count
  const { data: totalBattleCount } = useSWR(
    "total-battle-count",
    async () => {
      const supabase = createClient();
      const { count, error } = await supabase
        .from("battles")
        .select("id", { count: "exact", head: true });
      if (error) return 0;
      return count || 0;
    },
    { revalidateOnFocus: false, dedupingInterval: 60000 }
  );

  const { data: searchResults = [], isLoading: loadingSearch } = useSWR(
    debouncedSearch ? ["battle-link-search", debouncedSearch, foreignField] : null,
    async ([, q]) => {
      const supabase = createClient();

      const [slugsRes, partsRes] = await Promise.all([
        supabase
          .from("battles")
          .select(`
            id,
            slug,
            ${mode === "event" ? "event_id," : "tournament_battles(tournament_id),"}
            battle_participants (
              billed_as,
              emcee:emcees (stage_name)
            )
          `)
          .ilike("slug", `%${q}%`)
          .limit(20),
        supabase
          .from("battle_participants")
          .select(`
            battle:battle_id (
              id,
              slug,
              ${mode === "event" ? "event_id," : "tournament_battles(tournament_id),"}
              battle_participants (
                billed_as,
                emcee:emcees (stage_name)
              )
            )
          `)
          .ilike("billed_as", `%${q}%`)
          .limit(20),
      ]);

      const merged = new Map<string, any>();
      (slugsRes.data || []).forEach((b: any) => {
        merged.set(b.id, b);
      });
      (partsRes.data || []).forEach((p: any) => {
        const b = p.battle;
        if (b && !Array.isArray(b)) {
          merged.set(b.id, b);
        } else if (Array.isArray(b)) {
          b.forEach((item: any) => {
            if (item) merged.set(item.id, item);
          });
        }
      });

      return Array.from(merged.values()).map((battle: any): SearchResult => {
        const participants = (battle.battle_participants || []).map((p: any) => ({
          billedAs: p.billed_as || p.emcee?.stage_name || "Unknown",
        }));
        let displayTitle = battle.slug || "Untitled Battle";
        if (participants.length > 0) {
          displayTitle = participants.map((p: any) => p.billedAs).join(" vs ");
        }
        
        let linkedEntityId = null;
        if (mode === "event") {
          linkedEntityId = battle.event_id || null;
        } else {
          const tb = Array.isArray(battle.tournament_battles) ? battle.tournament_battles[0] : battle.tournament_battles;
          linkedEntityId = tb?.tournament_id || null;
        }

        return {
          id: battle.id,
          title: displayTitle,
          slug: battle.slug,
          linkedEntityId,
        };
      });
    }
  );

  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        if (!open) setSearch("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className="rounded-none bg-white text-black hover:bg-neutral-200 px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all -purple-950/20"
        >
          <Plus className="w-3.5 h-3.5" />
          Link Battle
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[420px] p-0 z-[140]">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search battles by emcee or slug..."
            value={search}
            onValueChange={setSearch}
            className="h-10 border-0 ring-0 focus:outline-none focus-visible:outline-none"
          />

          {/* Results count bar */}
          <div className="flex items-center justify-between px-3 py-1.5 border-t border-b border-neutral-800 bg-black/80">
            <span className="text-[10px] font-mono text-neutral-500 tracking-wide">
              {debouncedSearch ? (
                loadingSearch ? (
                  "Searching..."
                ) : (
                  <>
                    <span className="text-neutral-300 font-semibold">{searchResults.length}</span>
                    {" "}result{searchResults.length !== 1 ? "s" : ""}
                  </>
                )
              ) : (
                "Type to search"
              )}
            </span>
            <span className="text-[10px] font-mono text-neutral-600">
              {typeof totalBattleCount === "number" ? (
                <>
                  <span className="text-neutral-400">{totalBattleCount.toLocaleString()}</span> total battles
                </>
              ) : null}
            </span>
          </div>

          <CommandList>
            {debouncedSearch && searchResults.length === 0 && !loadingSearch && (
              <CommandEmpty>No battles found.</CommandEmpty>
            )}
            {!debouncedSearch && (
              <div className="p-4 text-center text-xs text-neutral-500 font-mono">
                Type to search battles to link...
              </div>
            )}
            {loadingSearch && (
              <div className="p-4 text-center text-xs text-neutral-500 flex items-center justify-center gap-2 font-mono">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-neutral-300" />
                Searching database...
              </div>
            )}
            {searchResults.length > 0 && (
              <CommandGroup>
                {searchResults.map((battle) => {
                  const isAlreadyLinked = battle.linkedEntityId === entityId;
                  return (
                    <CommandItem
                      key={battle.id}
                      value={battle.id}
                      disabled={isAlreadyLinked}
                      onSelect={() => {
                        onLink(battle.id);
                        setIsOpen(false);
                        setSearch("");
                      }}
                      className={cn(
                        "flex items-center justify-between cursor-pointer py-2 px-3 text-xs text-neutral-200 hover:bg-neutral-800 hover:text-white rounded-none",
                        isAlreadyLinked && "opacity-50 cursor-default hover:bg-transparent hover:text-neutral-200"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold truncate">{battle.title}</p>
                        <p className="text-[9px] font-mono text-neutral-500 truncate mt-0.5">
                          {battle.slug || battle.id}
                        </p>
                      </div>
                      {isAlreadyLinked ? (
                        <span className="text-[9px] uppercase tracking-wider text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded-none shrink-0 leading-none ml-2">
                          Linked
                        </span>
                      ) : battle.linkedEntityId ? (
                        <span className="text-[9px] uppercase tracking-wider text-neutral-400 bg-neutral-800 px-1.5 py-0.5 rounded-none shrink-0 leading-none ml-2">
                          {otherLabel}
                        </span>
                      ) : (
                        <Plus className="w-4 h-4 text-neutral-500 shrink-0 ml-2" />
                      )}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
