"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Check, ChevronDown, Users, X } from "lucide-react";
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

type CrewOption = {
  id: string;
  name: string;
  slug: string | null;
  founded_year: number | null;
  logo_url?: string | null;
  logo_alt_text?: string | null;
  member_count: number;
};

type CrewDropdownProps = {
  id?: string;
  value: string;
  onValueChange: (crewId: string) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  excludeIds?: string[];
};

let crewOptionsCache: CrewOption[] | null = null;
let crewOptionsPromise: Promise<CrewOption[]> | null = null;

async function loadCrewOptions(): Promise<CrewOption[]> {
  if (crewOptionsCache) {
    return crewOptionsCache;
  }

  if (crewOptionsPromise) {
    return crewOptionsPromise;
  }

  crewOptionsPromise = (async () => {
    const supabase = createClient();

    const [crewsRes, membersRes] = await Promise.all([
      supabase
        .from("crews")
        .select("id, name, slug, founded_year, logo_image:logo_id(public_url, alt_text)")
        .order("name", { ascending: true }),
      supabase.from("emcee_crews").select("crew_id"),
    ]);

    if (crewsRes.error || !crewsRes.data) {
      crewOptionsPromise = null;
      return [];
    }

    const memberCounts = new Map<string, number>();
    if (!membersRes.error && membersRes.data) {
      for (const member of membersRes.data as Array<{ crew_id?: string | null }>) {
        if (!member.crew_id) {
          continue;
        }

        memberCounts.set(member.crew_id, (memberCounts.get(member.crew_id) || 0) + 1);
      }
    }

    const nextOptions: CrewOption[] = crewsRes.data.map((crew: any) => ({
      id: crew.id,
      name: crew.name || crew.id,
      slug: crew.slug || null,
      founded_year: crew.founded_year || null,
      logo_url: Array.isArray(crew.logo_image)
        ? crew.logo_image[0]?.public_url || null
        : crew.logo_image?.public_url || null,
      logo_alt_text: Array.isArray(crew.logo_image)
        ? crew.logo_image[0]?.alt_text || null
        : crew.logo_image?.alt_text || null,
      member_count: memberCounts.get(crew.id) || 0,
    }));

    crewOptionsCache = nextOptions;
    crewOptionsPromise = null;
    return nextOptions;
  })();

  return crewOptionsPromise;
}

const formatCount = (count: number, singular: string, plural: string) => {
  return `${count} ${count === 1 ? singular : plural}`;
};

export default function CrewDropdown({
  id,
  value,
  onValueChange,
  ariaInvalid,
  placeholder = "Select crew",
  excludeIds = [],
}: CrewDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [crewOptions, setCrewOptions] = useState<CrewOption[]>([]);

  useEffect(() => {
    let mounted = true;

    loadCrewOptions().then((options) => {
      if (!mounted) {
        return;
      }
      setCrewOptions(options);
    });

    return () => {
      mounted = false;
    };
  }, []);

  const visibleCrewOptions = useMemo(() => {
    const disallowed = new Set(excludeIds.filter((crewId) => crewId !== value));
    const query = search.trim().toLowerCase();

    return crewOptions
      .filter((crew) => !disallowed.has(crew.id))
      .filter((crew) => {
        if (!query) {
          return true;
        }

        return `${crew.name} ${crew.slug || ""} ${crew.founded_year || ""}`
          .toLowerCase()
          .includes(query);
      });
  }, [crewOptions, excludeIds, search, value]);

  const selectedCrew = crewOptions.find((crew) => crew.id === value) || null;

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
          className="!h-11 min-h-11 w-full justify-between border-zinc-800 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white"
        >
          {selectedCrew ? (
            <span className="flex min-w-0 items-center gap-2 text-left">
              {selectedCrew.logo_url ? (
                <span className="relative h-6 w-6 shrink-0 overflow-hidden bg-transparent">
                  <Image
                    src={selectedCrew.logo_url}
                    alt={selectedCrew.logo_alt_text || selectedCrew.name || "Crew logo"}
                    fill
                    className="object-contain"
                  />
                </span>
              ) : (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-[10px] font-semibold text-zinc-500">
                  <Users className="h-3 w-3" />
                </span>
              )}
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{selectedCrew.name}</span>
                {selectedCrew.founded_year ? (
                  <span className="shrink-0 text-[10px] font-normal text-zinc-500">
                    since {selectedCrew.founded_year}
                  </span>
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
                aria-label="Clear selected crew"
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
            placeholder="Search crews..."
            value={search}
            onValueChange={setSearch}
            className="h-11 border-0 px-0 shadow-none ring-0 focus:outline-none focus-visible:outline-none focus-visible:ring-0"
          />
          <CommandList>
            <CommandEmpty>No crews found.</CommandEmpty>
            <CommandGroup>
              {visibleCrewOptions.map((crew) => (
                <CommandItem
                  key={crew.id}
                  value={crew.name}
                  className={
                    value === crew.id
                      ? "bg-zinc-800 text-white hover:bg-zinc-700 data-[selected=true]:bg-zinc-800 data-[selected=true]:text-white"
                      : "text-zinc-100 hover:bg-zinc-800/80 hover:text-white data-[selected=true]:bg-zinc-800/80 data-[selected=true]:text-white"
                  }
                  onSelect={() => {
                    onValueChange(crew.id);
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <span className="flex min-w-0 items-start gap-2">
                      {crew.logo_url ? (
                        <span className="relative mt-0.5 h-8 w-8 shrink-0 overflow-hidden bg-transparent">
                          <Image
                            src={crew.logo_url}
                            alt={crew.logo_alt_text || crew.name || "Crew logo"}
                            fill
                            className="object-contain"
                          />
                        </span>
                      ) : (
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-zinc-500">
                          <Users className="h-4 w-4" />
                        </span>
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate">{crew.name}</span>
                          {crew.founded_year ? (
                            <span className="shrink-0 text-[10px] font-normal text-zinc-500">
                              since {crew.founded_year}
                            </span>
                          ) : null}
                        </span>
                        <span className="text-[11px] leading-4 text-zinc-400">
                          {crew.slug || "No slug"} · {formatCount(crew.member_count, "member", "members")}
                        </span>
                      </span>
                    </span>
                    {value === crew.id && <Check className="mt-0.5 h-4 w-4 shrink-0" />}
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
