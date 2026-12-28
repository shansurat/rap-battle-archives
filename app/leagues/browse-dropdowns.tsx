"use client";

import { ArchiveBrowseBar, ArchiveBrowseDropdown } from "@/components/archive";
import {
  formatOperatingStatusLabel,
  formatOrganizationTypeLabel,
  type LeagueEstablishedEra,
} from "./filter-leagues";
import { LeagueSearch } from "./league-search";

export function BrowseDropdowns({
  availableCountries,
  availableStatuses,
  availableTypes,
  availableEras,
}: {
  availableCountries: string[];
  availableStatuses: string[];
  availableTypes: string[];
  availableEras: LeagueEstablishedEra[];
}) {
  return (
    <ArchiveBrowseBar
      searchLabel="Find a league"
      search={
        <LeagueSearch
          defaultValue=""
          redirectPath="/leagues/all"
          searchOnChange={false}
          size="large"
        />
      }
    >
      <ArchiveBrowseDropdown
        label="Country"
        emptyText="No countries found"
        items={availableCountries.map((c) => ({
          label: c,
          href: `/leagues/all?country=${encodeURIComponent(c)}`,
        }))}
      />

      {availableStatuses.length > 1 && (
        <ArchiveBrowseDropdown
          label="Status"
          emptyText="No statuses found"
          items={availableStatuses.map((s) => ({
            label: formatOperatingStatusLabel(s),
            href: `/leagues/all?status=${encodeURIComponent(s)}`,
          }))}
        />
      )}

      {availableTypes.length > 1 && (
        <ArchiveBrowseDropdown
          label="Type"
          emptyText="No types found"
          items={availableTypes.map((t) => ({
            label: formatOrganizationTypeLabel(t),
            href: `/leagues/all?type=${encodeURIComponent(t)}`,
          }))}
        />
      )}

      {availableEras.length > 0 && (
        <ArchiveBrowseDropdown
          label="Era"
          emptyText="No eras found"
          items={availableEras.map((era) => ({
            label: era,
            href: `/leagues/all?era=${encodeURIComponent(era)}`,
          }))}
        />
      )}
    </ArchiveBrowseBar>
  );
}
