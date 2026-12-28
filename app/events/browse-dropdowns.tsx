"use client";

import Link from "next/link";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { ArchiveBrowseBar, ArchiveBrowseDropdown } from "@/components/archive";
import { EventSearch } from "./event-search";

export function BrowseDropdowns({
  availableYears,
  availableLeagues,
  availableCities,
  availableSeries,
}: {
  availableYears: string[];
  availableLeagues: string[];
  availableCities: string[];
  availableSeries: string[];
}) {
  const currentYear = String(new Date().getFullYear());
  const remainingYears = availableYears.filter((y) => y !== currentYear);

  return (
    <ArchiveBrowseBar
      searchLabel="Find an event"
      search={
        <EventSearch
          defaultValue=""
          redirectPath="/events/all"
          searchOnChange={false}
          size="large"
        />
      }
    >
      <ArchiveBrowseDropdown label="Year" widthClass="w-64">
        <div className="grid grid-cols-2 gap-px bg-border border-b border-border">
          <DropdownMenuItem
            asChild
            className="cursor-pointer focus:bg-accent focus:text-accent-foreground text-foreground bg-popover rounded-none outline-none border-none py-3 px-4 flex items-center justify-center relative transition-colors text-sm"
          >
            <Link href="/events/all?year=upcoming" scroll={false}>
              Upcoming
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            asChild
            className="cursor-pointer focus:bg-accent focus:text-accent-foreground text-foreground bg-popover rounded-none outline-none border-none py-3 px-4 flex items-center justify-center relative transition-colors text-sm"
          >
            <Link href={`/events/all?year=${currentYear}`} scroll={false}>
              {currentYear}
            </Link>
          </DropdownMenuItem>
        </div>
        <div className="grid grid-cols-4 gap-px bg-border">
          {remainingYears.map((y) => (
            <DropdownMenuItem
              key={y}
              asChild
              className="cursor-pointer focus:bg-accent focus:text-accent-foreground text-foreground bg-popover rounded-none outline-none border-none py-3 px-4 flex items-center justify-center relative transition-colors text-sm"
            >
              <Link href={`/events/all?year=${y}`} scroll={false}>
                {y}
              </Link>
            </DropdownMenuItem>
          ))}
        </div>
      </ArchiveBrowseDropdown>

      <ArchiveBrowseDropdown
        label="League"
        emptyText="No leagues found"
        items={availableLeagues.map((l) => ({
          label: l,
          href: `/events/all?league=${encodeURIComponent(l)}`,
        }))}
      />

      <ArchiveBrowseDropdown
        label="City"
        emptyText="No cities found"
        items={availableCities.map((c) => ({
          label: c,
          href: `/events/all?city=${encodeURIComponent(c)}`,
        }))}
      />

      {availableSeries.length > 0 && (
        <ArchiveBrowseDropdown
          label="Series"
          emptyText="No series found"
          items={availableSeries.map((s) => ({
            label: s,
            href: `/events/all?series=${encodeURIComponent(s)}`,
          }))}
        />
      )}
    </ArchiveBrowseBar>
  );
}
