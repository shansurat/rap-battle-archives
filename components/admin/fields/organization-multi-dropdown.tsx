"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
} from "@/components/ui/icons";
import { Star } from "lucide-react";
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
import {
  useLeagueOptions,
  formatCount,
  YearMeta,
  getFallbackClasses,
  getInitial,
  type LeagueOption,
} from "./organization-dropdown";

export interface EventOrganizerValue {
  organization_id: string;
  is_primary: boolean;
  sort_order: number;
}

type OrganizationMultiDropdownProps = {
  id?: string;
  value: EventOrganizerValue[];
  onValueChange: (organizers: EventOrganizerValue[]) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  triggerClassName?: string;
};

function reindexOrganizers(items: EventOrganizerValue[]): EventOrganizerValue[] {
  return items.map((item, idx) => ({
    ...item,
    sort_order: idx,
  }));
}

function OrgMiniLogo({
  org,
  size = "sm",
}: {
  org: LeagueOption;
  size?: "sm" | "md";
}) {
  const dim = size === "md" ? "h-8 w-8 text-[10px]" : "h-5 w-5 text-[8px]";
  if (org.logo_url) {
    return (
      <span className={cn("relative shrink-0 overflow-hidden rounded-none bg-transparent", dim)}>
        <Image
          src={org.logo_url}
          alt={org.logo_alt_text || org.name || "Organization logo"}
          fill
          className="object-contain"
        />
      </span>
    );
  }
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-none font-bold",
        dim,
        getFallbackClasses(org.name)
      )}
    >
      {getInitial(org.name)}
    </span>
  );
}

export default function OrganizationMultiDropdown({
  id = "organization_id",
  value,
  onValueChange,
  ariaInvalid,
  placeholder = "Select organizer(s)",
  triggerClassName,
}: OrganizationMultiDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const {
    data: leagueOptions = [],
    isLoading: loading,
    mutate: revalidateLeagues,
  } = useLeagueOptions();

  const optionById = useMemo(() => {
    const map = new Map<string, LeagueOption>();
    for (const org of leagueOptions) {
      map.set(org.id, org);
    }
    return map;
  }, [leagueOptions]);

  const selectedIds = useMemo(
    () => new Set(value.map((v) => v.organization_id)),
    [value]
  );

  const selectedResolved = useMemo(() => {
    return value
      .map((item) => ({
        ...item,
        option: optionById.get(item.organization_id) || null,
      }))
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [value, optionById]);

  const primaryOrganizer = useMemo(() => {
    return selectedResolved.find((item) => item.is_primary) || null;
  }, [selectedResolved]);

  const filteredLeagueOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = query
      ? leagueOptions.filter((organization) => {
          const yearToken = organization.year_established
            ? String(organization.year_established)
            : "";
          return `${organization.name} ${yearToken}`.toLowerCase().includes(query);
        })
      : leagueOptions;

    if (selectedIds.size > 0) {
      const orderIndex = new Map(value.map((v, i) => [v.organization_id, i]));
      return [...filtered].sort((a, b) => {
        const idxA = orderIndex.get(a.id);
        const idxB = orderIndex.get(b.id);
        if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
        if (idxA !== undefined) return -1;
        if (idxB !== undefined) return 1;
        return 0;
      });
    }

    return filtered;
  }, [leagueOptions, search, selectedIds, value]);

  const handleToggleOrganization = (orgId: string) => {
    const exists = selectedIds.has(orgId);
    if (exists) {
      const remaining = value.filter((item) => item.organization_id !== orgId);
      if (remaining.length === 1) {
        onValueChange([{ organization_id: remaining[0].organization_id, is_primary: true, sort_order: 0 }]);
      } else {
        onValueChange(reindexOrganizers(remaining));
      }
      return;
    }

    // Adding first organizer marks it primary; adding 2nd+ defaults to Equal Collaboration (all is_primary = false)
    if (value.length === 0) {
      onValueChange([{ organization_id: orgId, is_primary: true, sort_order: 0 }]);
    } else {
      const resetExisting =
        value.length === 1
          ? value.map((item) => ({ ...item, is_primary: false }))
          : value;
      onValueChange(
        reindexOrganizers([
          ...resetExisting,
          { organization_id: orgId, is_primary: false, sort_order: resetExisting.length },
        ])
      );
    }
  };

  const handleRemove = (orgId: string) => {
    const remaining = value.filter((item) => item.organization_id !== orgId);
    if (remaining.length === 1) {
      onValueChange([{ organization_id: remaining[0].organization_id, is_primary: true, sort_order: 0 }]);
    } else {
      onValueChange(reindexOrganizers(remaining));
    }
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onValueChange(reindexOrganizers(next));
  };

  const handleTogglePrimary = (orgId: string) => {
    const currentlyPrimary = value.find((o) => o.organization_id === orgId)?.is_primary;
    onValueChange(
      value.map((item) => ({
        ...item,
        is_primary: currentlyPrimary ? false : item.organization_id === orgId,
      }))
    );
  };

  return (
    <div className="space-y-2">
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
            {selectedResolved.length > 0 ? (
              <span className="flex min-w-0 items-center gap-2 text-left">
                <span className="flex -space-x-1.5 shrink-0 items-center">
                  {selectedResolved.slice(0, 3).map((item) =>
                    item.option ? (
                      <span
                        key={item.organization_id}
                        className="inline-flex rounded-none border border-neutral-800 bg-neutral-950"
                      >
                        <OrgMiniLogo org={item.option} size="sm" />
                      </span>
                    ) : null
                  )}
                </span>
                <span className="truncate">
                  {selectedResolved
                    .map((item) => item.option?.name || item.organization_id)
                    .join(" × ")}
                </span>
                {selectedResolved.length > 1 && (
                  <span className="shrink-0 border border-neutral-700 bg-neutral-950 px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider text-neutral-400">
                    {primaryOrganizer ? "Lead" : "Equal"}
                  </span>
                )}
              </span>
            ) : (
              <span className="truncate text-neutral-400">
                {loading ? "Loading organizations..." : placeholder}
              </span>
            )}
            <span className="ml-2 flex items-center gap-1 shrink-0">
              {value.length > 0 && (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Clear selected organizers"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-none text-neutral-500 opacity-70 transition-colors hover:text-neutral-300"
                  onClick={(event) => {
                    event.stopPropagation();
                    onValueChange([]);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      event.stopPropagation();
                      onValueChange([]);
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
          <Command shouldFilter={false}>
            <CommandInput
              placeholder="Search organizations..."
              value={search}
              onValueChange={setSearch}
              className="h-11 border-0 px-0 ring-0 focus:outline-none focus-visible:outline-none"
            />
            <CommandList onMouseLeave={() => setHoveredId(null)}>
              <CommandEmpty>No organizations found.</CommandEmpty>
              <CommandGroup className="[&_[cmdk-group-items]]:space-y-1">
                {filteredLeagueOptions.map((organization) => {
                  const isSelected = selectedIds.has(organization.id);
                  return (
                    <CommandItem
                      key={organization.id}
                      value={organization.name}
                      onMouseEnter={() => setHoveredId(organization.id)}
                      className={cn(
                        "flex cursor-pointer transition-colors",
                        "data-[selected=true]:bg-transparent data-[selected=true]:text-neutral-100",
                        isSelected || hoveredId === organization.id
                          ? "!bg-neutral-800 !text-white"
                          : "text-neutral-100 hover:text-white"
                      )}
                      onSelect={() => handleToggleOrganization(organization.id)}
                    >
                      <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
                        <span className="flex min-w-0 items-start gap-2">
                          <span className="mt-0.5 inline-flex">
                            <OrgMiniLogo org={organization} size="md" />
                          </span>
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
                              <span>
                                {formatCount(
                                  organization.division_count,
                                  "division",
                                  "divisions"
                                )}
                              </span>
                              <span>·</span>
                              <span>
                                {formatCount(organization.event_count, "event", "events")}
                              </span>
                              <span>·</span>
                              <span>
                                {formatCount(
                                  organization.battle_count,
                                  "battle",
                                  "battles"
                                )}
                              </span>
                            </span>
                          </span>
                        </span>
                        {isSelected && <Check className="mt-0.5 h-4 w-4 shrink-0 text-white" />}
                      </span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {selectedResolved.length > 0 && (
        <div className="space-y-1.5">
          {selectedResolved.length > 1 && (
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-neutral-500">
              <span>
                {primaryOrganizer
                  ? `Lead Host: ${primaryOrganizer.option?.name || primaryOrganizer.organization_id}`
                  : "Equal Collaboration (No Primary)"}
              </span>
              <span className="text-neutral-600">Star to set lead</span>
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            {selectedResolved.map((item, idx) => {
              const name = item.option?.name || item.organization_id;
              return (
                <div
                  key={item.organization_id}
                  className={cn(
                    "inline-flex items-center gap-1.5 border px-2 py-1 text-xs transition-colors",
                    item.is_primary && selectedResolved.length > 1
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-100"
                      : "border-neutral-800 bg-neutral-950 text-neutral-200"
                  )}
                >
                  {item.option && <OrgMiniLogo org={item.option} size="sm" />}
                  <span className="max-w-[140px] truncate font-medium">{name}</span>

                  {selectedResolved.length > 1 && (
                    <div className="flex items-center gap-0.5 border-l border-neutral-800 pl-1 ml-0.5">
                      <button
                        type="button"
                        onClick={() => handleTogglePrimary(item.organization_id)}
                        className={cn(
                          "inline-flex h-5 w-5 items-center justify-center transition-colors",
                          item.is_primary
                            ? "text-amber-400 hover:text-amber-300"
                            : "text-neutral-600 hover:text-neutral-300"
                        )}
                        title={
                          item.is_primary
                            ? "Clear lead host (switch to Equal Collaboration)"
                            : `Set ${name} as Lead Host`
                        }
                        aria-label={
                          item.is_primary
                            ? `Clear ${name} as lead host`
                            : `Set ${name} as lead host`
                        }
                      >
                        <Star
                          className={cn("h-3 w-3", item.is_primary && "fill-current")}
                        />
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMove(idx, -1)}
                        className="inline-flex h-5 w-5 items-center justify-center text-neutral-500 hover:text-white disabled:opacity-25 disabled:cursor-not-allowed"
                        title="Move left"
                        aria-label={`Move ${name} left`}
                      >
                        <ChevronLeft className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === selectedResolved.length - 1}
                        onClick={() => handleMove(idx, 1)}
                        className="inline-flex h-5 w-5 items-center justify-center text-neutral-500 hover:text-white disabled:opacity-25 disabled:cursor-not-allowed"
                        title="Move right"
                        aria-label={`Move ${name} right`}
                      >
                        <ChevronRight className="h-3 w-3" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemove(item.organization_id)}
                    className="inline-flex h-5 w-5 items-center justify-center text-neutral-500 hover:text-white"
                    title={`Remove ${name}`}
                    aria-label={`Remove ${name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
