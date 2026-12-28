"use client";

import Link from "next/link";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { ArchiveBrowseBar, ArchiveBrowseDropdown } from "@/components/archive";
import { formatMatchFormat } from "@/lib/utils";
import { BattleSearch } from "./battle-search";

export function BrowseDropdowns({
  availableYears,
  availableFormats,
  availableTypes,
  availableLeagues,
}: {
  availableYears: string[];
  availableFormats: string[];
  availableTypes: string[];
  availableLeagues: string[];
}) {
  const currentYear = String(new Date().getFullYear());
  const remainingYears = availableYears.filter((y) => y !== currentYear);

  return (
    <ArchiveBrowseBar
      searchLabel="Find a battle"
      search={
        <BattleSearch
          defaultValue=""
          redirectPath="/battles/all"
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
            <Link href="/battles/all?year=upcoming" scroll={false}>
              Upcoming
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            asChild
            className="cursor-pointer focus:bg-accent focus:text-accent-foreground text-foreground bg-popover rounded-none outline-none border-none py-3 px-4 flex items-center justify-center relative transition-colors text-sm"
          >
            <Link href={`/battles/all?year=${currentYear}`} scroll={false}>
              {currentYear}
            </Link>
          </DropdownMenuItem>
        </div>
        <div className="grid grid-cols-4 gap-px bg-border">
          {remainingYears.map((y) => (
            <DropdownMenuItem
              key={y}
              asChild
              className="cursor-pointer focus:bg-accent focus:text-accent-foreground text-foreground bg-popover rounded-none outline-none border-none py-3 flex items-center justify-center relative transition-colors text-sm"
            >
              <Link href={`/battles/all?year=${y}`} scroll={false}>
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
          href: `/battles/all?league=${encodeURIComponent(l)}`,
        }))}
      />

      <ArchiveBrowseDropdown
        label="Format"
        emptyText="No formats found"
        items={availableFormats.map((f) => ({
          label: formatMatchFormat(f),
          href: `/battles/all?format=${encodeURIComponent(f)}`,
        }))}
      />

      <ArchiveBrowseDropdown
        label="Type"
        emptyText="No types found"
        items={availableTypes.map((t) => ({
          label: formatMatchFormat(t),
          href: `/battles/all?type=${encodeURIComponent(t)}`,
        }))}
      />
    </ArchiveBrowseBar>
  );
}
