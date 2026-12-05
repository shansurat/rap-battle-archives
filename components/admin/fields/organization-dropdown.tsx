"use client";

import { createClient } from "@/lib/supabase/client";
import { useMemo, useState } from "react";
import useSWR from "swr";
import Image from "next/image";
import { Check, ChevronDown, X } from "@/components/ui/icons";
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

export type LeagueOption = {
  id: string;
  name: string;
  year_established: number | null;
  logo_url?: string | null;
  logo_alt_text?: string | null;
  division_count: number;
  event_count: number;
  battle_count: number;
};

type LeagueDropdownProps = {
  id?: string;
  value: string;
  onValueChange: (leagueId: string) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  triggerClassName?: string;
};

export const formatCount = (count: number, singular: string, plural: string) => {
  return `${count} ${count === 1 ? singular : plural}`;
};

export const YearMeta = ({ year }: { year: number }) => {
  return (
    <span className="shrink-0 text-[10px] font-normal text-neutral-500 font-mono">
      Est. {year}
    </span>
  );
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

export const getFallbackClasses = (seed: string) => {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return avatarColors[hash % avatarColors.length];
};

export const getInitial = (name: string) => {
  return name.trim().charAt(0).toUpperCase() || "L";
};

export default function LeagueDropdown({
  id = "organization_id",
  value,
  onValueChange,
  ariaInvalid,
  placeholder = "Select organization",
  triggerClassName,
}: LeagueDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const { data: leagueOptions = [], isLoading: loading, mutate: revalidateLeagues } = useLeagueOptions();

  const filteredLeagueOptions = useMemo(() => {
    const query = search.trim().toLowerCase();

    let filtered = leagueOptions;
    if (query) {
      filtered = leagueOptions.filter((organization) => {
        const yearToken = organization.year_established ? String(organization.year_established) : "";
        return `${organization.name} ${yearToken}`.toLowerCase().includes(query);
      });
    }

    // Sort to put selected league first
    if (value) {
      return [...filtered].sort((a, b) => {
        if (a.id === value) return -1;
        if (b.id === value) return 1;
        return 0;
      });
    }

    return filtered;
  }, [leagueOptions, search, value]);

  const visibleLeagueOptions = filteredLeagueOptions;

  const selectedLeague = leagueOptions.find((organization) => organization.id === value) || null;

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          setSearch("");
          revalidateLeagues();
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
          disabled={loading}
          className={cn(
            "h-11 w-full justify-between border-neutral-800 bg-neutral-900 text-white hover:bg-neutral-800 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed",
            triggerClassName
          )}
        >
          {selectedLeague ? (
            <span className="flex min-w-0 items-center gap-2 text-left">
              {selectedLeague.logo_url ? (
                <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-none bg-transparent">
                  <Image
                    src={selectedLeague.logo_url}
                    alt={selectedLeague.logo_alt_text || selectedLeague.name || "Organization logo"}
                    fill
                    className="object-contain"
                  />
                </span>
              ) : (
                <span className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-none text-[8px] font-bold",
                  getFallbackClasses(selectedLeague.name)
                )}>
                  {getInitial(selectedLeague.name)}
                </span>
              )}
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{selectedLeague.name}</span>
                {selectedLeague.year_established ? (
                  <YearMeta year={selectedLeague.year_established} />
                ) : null}
              </span>
            </span>
          ) : (
            <span className="truncate text-neutral-400">
              {loading ? "Loading organizations..." : placeholder}
            </span>
          )}
          <span className="ml-2 flex items-center gap-1">
            {value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selected organization"
                className="inline-flex h-6 w-6 items-center justify-center rounded-none text-neutral-500 opacity-70 transition-colors hover:text-neutral-400"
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
          defaultValue={selectedLeague?.name || ""}
          shouldFilter={false}
        >
          <CommandInput
            placeholder="Search organizations..."
            value={search}
            onValueChange={setSearch}
            className="h-11 border-0 px-0 ring-0 focus:outline-none focus-visible:outline-none"
          />
          <CommandList onMouseLeave={() => setHoveredId(null)}>
            <CommandEmpty>No organizations found.</CommandEmpty>
            <CommandGroup className="[&_[cmdk-group-items]]:space-y-1">
              {visibleLeagueOptions.map((organization) => (
                <CommandItem
                  key={organization.id}
                  value={organization.name}
                  onMouseEnter={() => setHoveredId(organization.id)}
                  className={cn(
                    "flex cursor-pointer transition-colors",
                    "data-[selected=true]:bg-transparent data-[selected=true]:text-neutral-100",
                    value === organization.id || hoveredId === organization.id
                      ? "!bg-neutral-800 !text-white"
                      : "text-neutral-100 hover:text-white",
                  )}
                  onSelect={() => {
                    onValueChange(organization.id);
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <span className="flex min-w-0 items-start gap-2">
                      {organization.logo_url ? (
                        <span className="relative mt-0.5 h-8 w-8 shrink-0 overflow-hidden rounded-none bg-transparent">
                          <Image
                            src={organization.logo_url}
                            alt={organization.logo_alt_text || organization.name || "Organization logo"}
                            fill
                            className="object-contain"
                          />
                        </span>
                      ) : (
                        <span className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-none text-[10px] font-bold",
                          getFallbackClasses(organization.name)
                        )}>
                          {getInitial(organization.name)}
                        </span>
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-sm font-medium">
                            {organization.name}
                          </span>
                          {organization.year_established ? (
                            <YearMeta year={organization.year_established} />
                          ) : null}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-4 text-neutral-400">
                          <span>{formatCount(organization.division_count, "division", "divisions")}</span>
                          <span>·</span>
                          <span>{formatCount(organization.event_count, "event", "events")}</span>
                          <span>·</span>
                          <span>{formatCount(organization.battle_count, "battle", "battles")}</span>
                        </span>
                      </span>
                    </span>
                    {value === organization.id && <Check className="mt-0.5 h-4 w-4 shrink-0" />}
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

export function useLeagueOptions() {
  return useSWR(
    "dropdown-league-options",
    async () => {
      const supabase = createClient();
      const [leaguesRes, divisionsRes, eventsRes, eventOrgsRes] = await Promise.all([
        supabase
          .from("organizations")
          .select("id, name, year_established, logo_image:logo_id(public_url, alt_text)")
          .order("name", { ascending: true }),
        supabase.from("divisions").select("id, organization_id"),
        supabase.from("events").select("id, organization_id"),
        supabase.from("event_organizations").select("event_id, organization_id"),
      ]);

      if (leaguesRes.error || !leaguesRes.data) {
        return [];
      }

      const divisionCounts = new Map<string, number>();
      const eventCounts = new Map<string, number>();
      const battleCounts = new Map<string, number>();

      if (!divisionsRes.error && divisionsRes.data) {
        for (const division of divisionsRes.data as Array<{ organization_id?: string | null }>) {
          if (division.organization_id) {
            divisionCounts.set(
              division.organization_id,
              (divisionCounts.get(division.organization_id) || 0) + 1,
            );
          }
        }
      }

      const orgsByEventId = new Map<string, Set<string>>();
      const addEventOrgLink = (eventId: string, orgId: string) => {
        let orgSet = orgsByEventId.get(eventId);
        if (!orgSet) {
          orgSet = new Set<string>();
          orgsByEventId.set(eventId, orgSet);
        }
        orgSet.add(orgId);
      };

      if (!eventOrgsRes.error && eventOrgsRes.data) {
        for (const row of eventOrgsRes.data as Array<{ event_id?: string | null; organization_id?: string | null }>) {
          if (row.event_id && row.organization_id) {
            addEventOrgLink(row.event_id, row.organization_id);
          }
        }
      }

      if (!eventsRes.error && eventsRes.data) {
        for (const eventRow of eventsRes.data as Array<{ id: string; organization_id?: string | null }>) {
          if (eventRow.id && eventRow.organization_id) {
            addEventOrgLink(eventRow.id, eventRow.organization_id);
          }
        }
      }

      for (const orgSet of orgsByEventId.values()) {
        for (const orgId of orgSet) {
          eventCounts.set(orgId, (eventCounts.get(orgId) || 0) + 1);
        }
      }

      const battlesByEventRes = await supabase.from("battles").select("id, event_id");
      if (!battlesByEventRes.error && battlesByEventRes.data) {
        for (const battle of battlesByEventRes.data as Array<{ event_id?: string | null }>) {
          if (battle.event_id) {
            const orgSet = orgsByEventId.get(battle.event_id);
            if (orgSet) {
              for (const orgId of orgSet) {
                battleCounts.set(orgId, (battleCounts.get(orgId) || 0) + 1);
              }
            }
          }
        }
      }

      return leaguesRes.data.map((organization: any) => ({
        id: organization.id,
        name: organization.name || organization.id,
        year_established: organization.year_established || null,
        logo_url: Array.isArray(organization.logo_image)
          ? organization.logo_image[0]?.public_url || null
          : organization.logo_image?.public_url || null,
        logo_alt_text: Array.isArray(organization.logo_image)
          ? organization.logo_image[0]?.alt_text || null
          : organization.logo_image?.alt_text || null,
        division_count: divisionCounts.get(organization.id) || 0,
        event_count: eventCounts.get(organization.id) || 0,
        battle_count: battleCounts.get(organization.id) || 0,
      })) as LeagueOption[];
    },
    { revalidateOnFocus: false, dedupingInterval: 10000 }
  );
}
