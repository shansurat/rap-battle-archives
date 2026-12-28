"use client";

import Link from "next/link";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { ArchiveBrowseBar, ArchiveBrowseDropdown } from "@/components/archive";
import { TournamentSearch } from "./tournament-search";

export function BrowseDropdowns({
  availableYears,
  availableLeagues,
  availableSeries,
}: {
  availableYears: string[];
  availableLeagues: string[];
  availableSeries: string[];
}) {
  const currentYear = String(new Date().getFullYear());
  const latestYear =
    availableYears.length > 0 ? availableYears[0] : currentYear;
  const remainingYears = availableYears.filter((y) => y !== latestYear);

  return (
    <ArchiveBrowseBar
      searchLabel="Find a tournament"
      search={
        <TournamentSearch
          defaultValue=""
          redirectPath="/tournaments/all"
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
            <Link href="/tournaments/all?year=ongoing" scroll={false}>
              Ongoing
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            asChild
            className="cursor-pointer focus:bg-accent focus:text-accent-foreground text-foreground bg-popover rounded-none outline-none border-none py-3 px-4 flex items-center justify-center relative transition-colors text-sm"
          >
            <Link href={`/tournaments/all?year=${latestYear}`} scroll={false}>
              {latestYear}
            </Link>
          </DropdownMenuItem>
        </div>
        {remainingYears.length > 0 && (
          <div className="grid grid-cols-4 gap-px bg-border">
            {remainingYears.map((y) => (
              <DropdownMenuItem
                key={y}
                asChild
                className="cursor-pointer focus:bg-accent focus:text-accent-foreground text-foreground bg-popover rounded-none outline-none border-none py-3 px-4 flex items-center justify-center relative transition-colors text-sm"
              >
                <Link href={`/tournaments/all?year=${y}`} scroll={false}>
                  {y}
                </Link>
              </DropdownMenuItem>
            ))}
          </div>
        )}
      </ArchiveBrowseDropdown>

      <ArchiveBrowseDropdown
        label="League"
        emptyText="No leagues found"
        items={availableLeagues.map((l) => ({
          label: l,
          href: `/tournaments/all?league=${encodeURIComponent(l)}`,
        }))}
      />

      {availableSeries.length > 0 && (
        <ArchiveBrowseDropdown
          label="Series"
          emptyText="No series found"
          items={availableSeries.map((s) => ({
            label: s,
            href: `/tournaments/all?series=${encodeURIComponent(s)}`,
          }))}
        />
      )}
    </ArchiveBrowseBar>
  );
}
