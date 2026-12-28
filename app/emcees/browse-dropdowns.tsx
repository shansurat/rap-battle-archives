"use client";

import { ArchiveBrowseBar, ArchiveBrowseDropdown } from "@/components/archive";
import { EMCEE_BATTLE_RANGE_OPTIONS } from "./filter-emcees";
import { EmceeSearch } from "./emcee-search";

export function BrowseDropdowns({
  availableCrews,
}: {
  availableCrews: string[];
}) {
  return (
    <ArchiveBrowseBar
      searchLabel="Find an emcee"
      search={
        <EmceeSearch
          defaultValue=""
          redirectPath="/emcees/all"
          searchOnChange={false}
          size="large"
        />
      }
    >
      <ArchiveBrowseDropdown
        label="Crew"
        emptyText="No crews found"
        items={availableCrews.map((c) => ({
          label: c,
          href: `/emcees/all?crew=${encodeURIComponent(c)}`,
        }))}
      />

      <ArchiveBrowseDropdown
        label="Battles"
        items={EMCEE_BATTLE_RANGE_OPTIONS.map((opt) => ({
          label: opt.label,
          href: `/emcees/all?battleRange=${encodeURIComponent(opt.value)}`,
        }))}
      />
    </ArchiveBrowseBar>
  );
}
