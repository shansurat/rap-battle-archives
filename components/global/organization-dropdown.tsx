"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Check, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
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

type LeagueOption = {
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
};

const formatCount = (count: number, singular: string, plural: string) => {
  return `${count} ${count === 1 ? singular : plural}`;
};

const YearMeta = ({ year }: { year: number }) => {
  return (
    <span className="shrink-0 text-[10px] font-normal text-zinc-500">
      since {year}
    </span>
  );
};

export default function LeagueDropdown({
  id = "organization_id",
  value,
  onValueChange,
  ariaInvalid,
  placeholder = "Select organization",
}: LeagueDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [leagueOptions, setLeagueOptions] = useState<LeagueOption[]>([]);

  const filteredLeagueOptions = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return leagueOptions;
    }

    return leagueOptions.filter((organization) => {
      const yearToken = organization.year_established ? String(organization.year_established) : "";
      return `${organization.name} ${yearToken}`.toLowerCase().includes(query);
    });
  }, [leagueOptions, search]);

  const selectedLeague = leagueOptions.find((organization) => organization.id === value) || null;

  useEffect(() => {
    const supabase = createClient();

    const loadLeagues = async () => {
      const [leaguesRes, divisionsRes, eventsRes] = await Promise.all([
        supabase
          .from("organizations")
          .select("id, name, year_established, logo_image:logo_id(public_url, alt_text)")
          .order("name", { ascending: true }),
        supabase.from("divisions").select("id, organization_id"),
        supabase.from("events").select("id, organization_id"),
      ]);

      if (leaguesRes.error || !leaguesRes.data) {
        return;
      }

      const divisionCounts = new Map<string, number>();
      const eventCounts = new Map<string, number>();
      const battleCounts = new Map<string, number>();

      if (!divisionsRes.error && divisionsRes.data) {
        for (const division of divisionsRes.data as Array<{ organization_id?: string | null }>) {
          if (!division.organization_id) {
            continue;
          }

          divisionCounts.set(
            division.organization_id,
            (divisionCounts.get(division.organization_id) || 0) + 1,
          );
        }
      }

      const eventsById = new Map<string, string>();
      if (!eventsRes.error && eventsRes.data) {
        for (const eventRow of eventsRes.data as Array<{ id: string; organization_id?: string | null }>) {
          if (eventRow.organization_id) {
            eventCounts.set(
              eventRow.organization_id,
              (eventCounts.get(eventRow.organization_id) || 0) + 1,
            );
            eventsById.set(eventRow.id, eventRow.organization_id);
          }
        }
      }

      const battlesByLeagueRes = await supabase.from("battles").select("id, organization_id");

      if (!battlesByLeagueRes.error && battlesByLeagueRes.data) {
        for (const battle of battlesByLeagueRes.data as Array<{ organization_id?: string | null }>) {
          if (!battle.organization_id) {
            continue;
          }

          battleCounts.set(
            battle.organization_id,
            (battleCounts.get(battle.organization_id) || 0) + 1,
          );
        }
      } else {
        const battlesByEventRes = await supabase.from("battles").select("id, event_id");

        if (!battlesByEventRes.error && battlesByEventRes.data) {
          for (const battle of battlesByEventRes.data as Array<{ event_id?: string | null }>) {
            if (!battle.event_id) {
              continue;
            }

            const leagueId = eventsById.get(battle.event_id);
            if (!leagueId) {
              continue;
            }

            battleCounts.set(leagueId, (battleCounts.get(leagueId) || 0) + 1);
          }
        }
      }

      setLeagueOptions(
        leaguesRes.data.map((organization: any) => ({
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
        })),
      );
    };

    loadLeagues();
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
          className="h-11 w-full justify-between border-zinc-800 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white"
        >
          {selectedLeague ? (
            <span className="flex min-w-0 items-center gap-2 text-left">
              {selectedLeague.logo_url ? (
                <span className="relative h-6 w-6 shrink-0 overflow-hidden bg-transparent">
                  <Image
                    src={selectedLeague.logo_url}
                    alt={selectedLeague.logo_alt_text || selectedLeague.name || "Organization logo"}
                    fill
                    className="object-contain"
                  />
                </span>
              ) : (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-[10px] font-semibold text-zinc-500">
                  L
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
            <span className="truncate text-zinc-400">{placeholder}</span>
          )}
          <span className="ml-2 flex items-center gap-1">
            {value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selected organization"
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
        <Command
          key={value || "none"}
          defaultValue={selectedLeague?.name || ""}
          shouldFilter={false}
        >
          <CommandInput
            placeholder="Search organizations..."
            value={search}
            onValueChange={setSearch}
            className="h-11 border-0 px-0 shadow-none ring-0 focus:outline-none focus-visible:outline-none focus-visible:ring-0"
          />
          <CommandList>
            <CommandEmpty>No organizations found.</CommandEmpty>
            <CommandGroup>
              {filteredLeagueOptions.map((organization) => (
                <CommandItem
                  key={organization.id}
                  value={organization.name}
                  className={
                    value === organization.id
                      ? "bg-zinc-800 text-white hover:bg-zinc-700 data-[selected=true]:bg-zinc-800 data-[selected=true]:text-white"
                      : "text-zinc-100 hover:bg-zinc-800/80 hover:text-white data-[selected=true]:bg-zinc-800/80 data-[selected=true]:text-white"
                  }
                  onSelect={() => {
                    onValueChange(organization.id);
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <span className="flex min-w-0 items-start gap-2">
                      {organization.logo_url ? (
                        <span className="relative mt-0.5 h-8 w-8 shrink-0 overflow-hidden bg-transparent">
                          <Image
                            src={organization.logo_url}
                            alt={organization.logo_alt_text || organization.name || "Organization logo"}
                            fill
                            className="object-contain"
                          />
                        </span>
                      ) : (
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-[10px] font-semibold text-zinc-500">
                          L
                        </span>
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate">{organization.name}</span>
                          {organization.year_established ? (
                            <YearMeta year={organization.year_established} />
                          ) : null}
                        </span>
                        <span className="text-[11px] leading-4 text-zinc-400">
                          {formatCount(organization.division_count, "division", "divisions")} · {formatCount(organization.event_count, "event", "events")} · {formatCount(organization.battle_count, "battle", "battles")}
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
