"use client";

import { useRouter } from "next/navigation";
import { LayoutGridSolid, RectangleHorizontal } from "@/components/ui/icons";
import {
  ArchiveDisplayMenu,
  ArchiveFilterDropdown,
  ArchiveSortDropdown,
  ArchiveToolbarShell,
  ArchiveViewSwitcher,
} from "@/components/archive";
import {
  formatOperatingStatusLabel,
  formatOrganizationTypeLabel,
  type LeagueEstablishedEra,
} from "./filter-leagues";
import { LeagueSearch } from "./league-search";

export type LeagueViewMode = "grid" | "compact";

type LeagueQueryParamValue = string | number | boolean | null | undefined;
type LeagueQueryParams = Record<string, LeagueQueryParamValue>;

interface LeagueFilterToolbarProps {
  displayedCount: number;
  totalCount: number;
  isPending: boolean;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  country?: string;
  status?: string;
  type?: string;
  era?: string;
  availableCountries?: string[];
  availableStatuses?: string[];
  availableTypes?: string[];
  availableEras?: LeagueEstablishedEra[];
  inactive?: string;
  nonLeague?: string;
  empty?: string;
  logoless?: string;
  fadeInactive?: boolean;
  onFadeInactiveChange?: (checked: boolean) => void;
  viewMode: LeagueViewMode;
  onViewModeChange: (mode: LeagueViewMode) => void;
  buildQuery: (params: LeagueQueryParams) => string;
  startTransition: (callback: () => void) => void;
}

const SORT_LABELS: Record<string, { asc: string; desc: string }> = {
  battles: { asc: "Fewest Battles", desc: "Most Battles" },
  events: { asc: "Fewest Events", desc: "Most Events" },
  views: { asc: "Least Viewed", desc: "Most Viewed" },
  subscribers: { asc: "Fewest Subscribers", desc: "Most Subscribers" },
  tournaments: { asc: "Fewest Tournaments", desc: "Most Tournaments" },
  established: { asc: "Oldest First", desc: "Newest First" },
  name: { asc: "Name (A-Z)", desc: "Name (Z-A)" },
};

export function LeagueFilterToolbar({
  displayedCount,
  totalCount,
  isPending,
  searchQuery = "",
  sortBy = "battles",
  sortOrder = "desc",
  country = "any",
  status = "any",
  type = "any",
  era = "any",
  availableCountries = [],
  availableStatuses = [],
  availableTypes = [],
  availableEras = [],
  inactive = "show",
  nonLeague = "show",
  empty = "show",
  logoless = "show",
  fadeInactive = false,
  onFadeInactiveChange,
  viewMode,
  onViewModeChange,
  buildQuery,
  startTransition,
}: LeagueFilterToolbarProps) {
  const router = useRouter();

  const navigateFilter = (params: LeagueQueryParams) => {
    startTransition(() => {
      router.push(`/leagues/all${buildQuery({ page: 1, ...params })}`, {
        scroll: false,
      });
    });
  };

  const makeUrl = (params: LeagueQueryParams) =>
    `/leagues/all${buildQuery({ page: 1, ...params })}`;

  const activeSortLabel = SORT_LABELS[sortBy]?.[sortOrder] ?? sortBy;

  const sortSection = (
    label: string,
    key: string,
    first: { label: string; order: "asc" | "desc" },
    second: { label: string; order: "asc" | "desc" }
  ) => ({
    label,
    options: [
      {
        label: first.label,
        href: makeUrl({ sort: key, order: first.order }),
        active: sortBy === key && sortOrder === first.order,
        onSelect: () => navigateFilter({ sort: key, order: first.order }),
      },
      {
        label: second.label,
        href: makeUrl({ sort: key, order: second.order }),
        active: sortBy === key && sortOrder === second.order,
        onSelect: () => navigateFilter({ sort: key, order: second.order }),
      },
    ],
  });

  const viewSwitcher = (
    <ArchiveViewSwitcher<LeagueViewMode>
      value={viewMode}
      onChange={onViewModeChange}
      options={[
        {
          value: "grid",
          title: "Grid View",
          ariaLabel: "Grid view",
          icon: <LayoutGridSolid className="w-[12px] h-[12px]" />,
        },
        {
          value: "compact",
          title: "Compact View",
          ariaLabel: "Compact view",
          icon: <RectangleHorizontal className="w-[14px] h-[10px]" />,
        },
      ]}
    />
  );

  return (
    <ArchiveToolbarShell
      displayedCount={displayedCount}
      totalCount={totalCount}
      entityLabel="LEAGUES"
      isPending={isPending}
      search={
        <LeagueSearch
          defaultValue={searchQuery}
          onStartTransition={startTransition}
        />
      }
      viewSwitcher={viewSwitcher}
    >
      <ArchiveFilterDropdown
        label="Country"
        value={country}
        widthClass="sm:w-52"
        emptyText="No countries found"
        onClear={() => navigateFilter({ country: "any" })}
        options={availableCountries.map((c) => ({
          value: c,
          label: c,
          href: makeUrl({ country: c }),
          onSelect: () => navigateFilter({ country: c }),
        }))}
      />

      {availableStatuses.length > 1 && (
        <ArchiveFilterDropdown
          label="Status"
          value={status}
          displayValue={
            status === "any" ? "Status" : formatOperatingStatusLabel(status)
          }
          widthClass="sm:w-44"
          emptyText="No statuses found"
          onClear={() => navigateFilter({ status: "any" })}
          options={availableStatuses.map((s) => ({
            value: s,
            label: formatOperatingStatusLabel(s),
            href: makeUrl({ status: s }),
            onSelect: () => navigateFilter({ status: s }),
          }))}
        />
      )}

      {availableTypes.length > 1 && (
        <ArchiveFilterDropdown
          label="Type"
          value={type}
          displayValue={
            type === "any" ? "Type" : formatOrganizationTypeLabel(type)
          }
          widthClass="sm:w-48"
          emptyText="No types found"
          onClear={() => navigateFilter({ type: "any" })}
          options={availableTypes.map((t) => ({
            value: t,
            label: formatOrganizationTypeLabel(t),
            href: makeUrl({ type: t }),
            onSelect: () => navigateFilter({ type: t }),
          }))}
        />
      )}

      {availableEras.length > 0 && (
        <ArchiveFilterDropdown
          label="Era"
          value={era}
          widthClass="sm:w-40"
          emptyText="No eras found"
          onClear={() => navigateFilter({ era: "any" })}
          options={availableEras.map((e) => ({
            value: e,
            label: e,
            href: makeUrl({ era: e }),
            onSelect: () => navigateFilter({ era: e }),
          }))}
        />
      )}

      <ArchiveSortDropdown
        activeLabel={activeSortLabel}
        maxHeightClass="max-h-[420px]"
        sections={[
          sortSection(
            "Battles",
            "battles",
            { label: "Most Battles", order: "desc" },
            { label: "Fewest Battles", order: "asc" }
          ),
          sortSection(
            "Events",
            "events",
            { label: "Most Events", order: "desc" },
            { label: "Fewest Events", order: "asc" }
          ),
          sortSection(
            "Total Views",
            "views",
            { label: "Most Viewed", order: "desc" },
            { label: "Least Viewed", order: "asc" }
          ),
          sortSection(
            "Subscribers",
            "subscribers",
            { label: "Most Subscribers", order: "desc" },
            { label: "Fewest Subscribers", order: "asc" }
          ),
          sortSection(
            "Tournaments",
            "tournaments",
            { label: "Most Tournaments", order: "desc" },
            { label: "Fewest Tournaments", order: "asc" }
          ),
          sortSection(
            "Year Established",
            "established",
            { label: "Oldest First", order: "asc" },
            { label: "Newest First", order: "desc" }
          ),
          sortSection(
            "League Name",
            "name",
            { label: "A - Z", order: "asc" },
            { label: "Z - A", order: "desc" }
          ),
        ]}
      />

      <ArchiveDisplayMenu
        switches={[
          {
            id: "fadeInactive",
            label: "Fade inactive leagues",
            checked: fadeInactive,
            onCheckedChange: (checked) => {
              if (onFadeInactiveChange) {
                onFadeInactiveChange(checked);
              } else {
                navigateFilter({ fadeInactive: checked });
              }
            },
          },
        ]}
        contentFilters={[
          {
            id: "inactive",
            label:
              inactive === "show"
                ? "Hide inactive leagues"
                : "Show inactive leagues",
            href: makeUrl({ inactive: inactive === "show" ? "hide" : "show" }),
            onSelect: () =>
              navigateFilter({
                inactive: inactive === "show" ? "hide" : "show",
              }),
          },
          {
            id: "nonLeague",
            label:
              nonLeague === "show"
                ? "Hide non-league organizations"
                : "Show non-league organizations",
            href: makeUrl({
              nonLeague: nonLeague === "show" ? "hide" : "show",
            }),
            onSelect: () =>
              navigateFilter({
                nonLeague: nonLeague === "show" ? "hide" : "show",
              }),
          },
          {
            id: "empty",
            label:
              empty === "show"
                ? "Hide leagues with 0 battles"
                : "Show leagues with 0 battles",
            href: makeUrl({ empty: empty === "show" ? "hide" : "show" }),
            onSelect: () =>
              navigateFilter({ empty: empty === "show" ? "hide" : "show" }),
          },
          {
            id: "logoless",
            label:
              logoless === "show"
                ? "Hide logoless leagues"
                : "Show logoless leagues",
            href: makeUrl({ logoless: logoless === "show" ? "hide" : "show" }),
            onSelect: () =>
              navigateFilter({
                logoless: logoless === "show" ? "hide" : "show",
              }),
          },
        ]}
      />
    </ArchiveToolbarShell>
  );
}
