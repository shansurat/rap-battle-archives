"use client";

import { useRouter } from "next/navigation";
import {
  LayoutGridDenseSolid,
  LayoutGridSolid,
  RectangleVertical,
} from "@/components/ui/icons";
import {
  ArchiveDisplayMenu,
  ArchiveFilterDropdown,
  ArchiveSortDropdown,
  ArchiveToolbarShell,
  ArchiveViewSwitcher,
} from "@/components/archive";
import { EMCEE_BATTLE_RANGE_OPTIONS } from "./filter-emcees";
import { EmceeSearch } from "./emcee-search";

export type EmceeViewMode = "avatars" | "compact" | "standard";

interface EmceeFilterToolbarProps {
  displayedCount: number;
  totalCount: number;
  isPending: boolean;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  crew?: string;
  region?: string;
  battleRange?: string;
  availableCrews?: string[];
  availableRegions?: string[];
  avatarless?: string;
  zeroBattles?: string;
  nonTournament?: string;
  nonWinners?: string;
  showWinLoss?: boolean;
  soloWinLoss?: boolean;
  onShowWinLossChange?: (checked: boolean) => void;
  onSoloWinLossChange?: (checked: boolean) => void;
  viewMode: EmceeViewMode;
  onViewModeChange: (mode: EmceeViewMode) => void;
  buildQuery: (params: Record<string, any>) => string;
  startTransition: (callback: () => void) => void;
}

const SORT_LABELS: Record<string, { asc: string; desc: string }> = {
  name: { asc: "Name (A-Z)", desc: "Name (Z-A)" },
  battles: { asc: "Battles (Lowest)", desc: "Battles (Highest)" },
  tournaments: {
    asc: "Tournaments Joined (Lowest)",
    desc: "Tournaments Joined (Highest)",
  },
  "tournaments-won": {
    asc: "Tournaments Won (Lowest)",
    desc: "Tournaments Won (Highest)",
  },
  "win-rate": { asc: "Win Rate (Lowest)", desc: "Win Rate (Highest)" },
  "win-loss": { asc: "Win-Loss (Lowest)", desc: "Win-Loss (Highest)" },
  wins: { asc: "Total Wins (Lowest)", desc: "Total Wins (Highest)" },
  losses: { asc: "Total Losses (Lowest)", desc: "Total Losses (Highest)" },
  views: { asc: "Total Views (Lowest)", desc: "Total Views (Highest)" },
  published: { asc: "Oldest", desc: "Most Recent" },
};

export function EmceeFilterToolbar({
  displayedCount,
  totalCount,
  isPending,
  searchQuery = "",
  sortBy = "name",
  sortOrder = "asc",
  crew = "any",
  region = "any",
  battleRange = "any",
  availableCrews = [],
  availableRegions = [],
  avatarless = "show",
  zeroBattles = "show",
  nonTournament = "show",
  nonWinners = "show",
  showWinLoss = false,
  soloWinLoss = false,
  onShowWinLossChange,
  onSoloWinLossChange,
  viewMode,
  onViewModeChange,
  buildQuery,
  startTransition,
}: EmceeFilterToolbarProps) {
  const router = useRouter();

  const navigateFilter = (params: Record<string, any>) => {
    startTransition(() => {
      router.push(`/emcees/all${buildQuery({ page: 1, ...params })}`, {
        scroll: false,
      });
    });
  };

  const makeUrl = (params: Record<string, any>) =>
    `/emcees/all${buildQuery({ page: 1, ...params })}`;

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
        href: makeUrl({ sortBy: key, sortOrder: first.order }),
        active: sortBy === key && sortOrder === first.order,
        onSelect: () => navigateFilter({ sortBy: key, sortOrder: first.order }),
      },
      {
        label: second.label,
        href: makeUrl({ sortBy: key, sortOrder: second.order }),
        active: sortBy === key && sortOrder === second.order,
        onSelect: () => navigateFilter({ sortBy: key, sortOrder: second.order }),
      },
    ],
  });

  const viewSwitcher = (
    <ArchiveViewSwitcher<EmceeViewMode>
      value={viewMode}
      onChange={onViewModeChange}
      options={[
        {
          value: "avatars",
          title: "Avatar Grid View",
          ariaLabel: "Avatar grid view",
          icon: <LayoutGridDenseSolid className="w-[13px] h-[13px]" />,
        },
        {
          value: "compact",
          title: "Compact View",
          ariaLabel: "Compact view",
          icon: <LayoutGridSolid className="w-[12px] h-[12px]" />,
        },
        {
          value: "standard",
          title: "Standard View",
          ariaLabel: "Standard view",
          icon: <RectangleVertical className="w-[11px] h-[14px]" />,
        },
      ]}
    />
  );

  return (
    <ArchiveToolbarShell
      displayedCount={displayedCount}
      totalCount={totalCount}
      entityLabel="EMCEES"
      isPending={isPending}
      search={
        <EmceeSearch
          defaultValue={searchQuery}
          onStartTransition={startTransition}
        />
      }
      viewSwitcher={viewSwitcher}
    >
      <ArchiveFilterDropdown
        label="Crew"
        value={crew}
        widthClass="sm:w-56"
        emptyText="No crews found"
        onClear={() => navigateFilter({ crew: "any" })}
        options={availableCrews.map((c) => ({
          value: c,
          label: c,
          href: makeUrl({ crew: c }),
          onSelect: () => navigateFilter({ crew: c }),
        }))}
      />

      <ArchiveFilterDropdown
        label="Region"
        value={region}
        widthClass="sm:w-48"
        emptyText="No regions found"
        onClear={() => navigateFilter({ region: "any" })}
        options={availableRegions.map((r) => ({
          value: r,
          label: r,
          href: makeUrl({ region: r }),
          onSelect: () => navigateFilter({ region: r }),
        }))}
      />

      <ArchiveFilterDropdown
        label="Battles"
        value={battleRange}
        displayValue={
          battleRange === "any"
            ? "Battles"
            : EMCEE_BATTLE_RANGE_OPTIONS.find((b) => b.value === battleRange)?.label ||
              battleRange
        }
        widthClass="sm:w-48"
        onClear={() => navigateFilter({ battleRange: "any" })}
        options={EMCEE_BATTLE_RANGE_OPTIONS.map((b) => ({
          value: b.value,
          label: b.label,
          href: makeUrl({ battleRange: b.value }),
          onSelect: () => navigateFilter({ battleRange: b.value }),
        }))}
      />

      <ArchiveSortDropdown
        activeLabel={activeSortLabel}
        maxHeightClass="max-h-[450px]"
        sections={[
          sortSection(
            "Name",
            "name",
            { label: "A - Z", order: "asc" },
            { label: "Z - A", order: "desc" }
          ),
          sortSection(
            "Battles",
            "battles",
            { label: "Highest First", order: "desc" },
            { label: "Lowest First", order: "asc" }
          ),
          sortSection(
            "Tournaments Joined",
            "tournaments",
            { label: "Highest First", order: "desc" },
            { label: "Lowest First", order: "asc" }
          ),
          sortSection(
            "Tournaments Won",
            "tournaments-won",
            { label: "Highest First", order: "desc" },
            { label: "Lowest First", order: "asc" }
          ),
          sortSection(
            "Win Rate",
            "win-rate",
            { label: "Highest First", order: "desc" },
            { label: "Lowest First", order: "asc" }
          ),
          sortSection(
            "Win-Loss Record",
            "win-loss",
            { label: "Highest First", order: "desc" },
            { label: "Lowest First", order: "asc" }
          ),
          sortSection(
            "Total Wins",
            "wins",
            { label: "Highest First", order: "desc" },
            { label: "Lowest First", order: "asc" }
          ),
          sortSection(
            "Total Losses",
            "losses",
            { label: "Highest First", order: "desc" },
            { label: "Lowest First", order: "asc" }
          ),
          sortSection(
            "Total Views",
            "views",
            { label: "Highest First", order: "desc" },
            { label: "Lowest First", order: "asc" }
          ),
          sortSection(
            "Recently Published",
            "published",
            { label: "Most Recent", order: "desc" },
            { label: "Oldest", order: "asc" }
          ),
        ]}
      />

      <ArchiveDisplayMenu
        switches={[
          {
            id: "showWinLoss",
            label: "Show win/loss record",
            checked: showWinLoss,
            onCheckedChange: (checked) => {
              if (onShowWinLossChange) {
                onShowWinLossChange(checked);
              } else {
                navigateFilter({ showWinLoss: checked, soloWinLoss });
              }
            },
          },
          {
            id: "soloWinLoss",
            label: "1v1 battles only",
            checked: soloWinLoss,
            hidden: !showWinLoss,
            onCheckedChange: (checked) => {
              if (onSoloWinLossChange) {
                onSoloWinLossChange(checked);
              } else {
                navigateFilter({ showWinLoss, soloWinLoss: checked });
              }
            },
          },
        ]}
        contentFilters={[
          {
            id: "avatarless",
            label:
              avatarless === "show"
                ? "Hide avatarless emcees"
                : "Show avatarless emcees",
            href: makeUrl({
              avatarless: avatarless === "show" ? "hide" : "show",
            }),
            onSelect: () =>
              navigateFilter({
                avatarless: avatarless === "show" ? "hide" : "show",
              }),
          },
          {
            id: "zeroBattles",
            label:
              zeroBattles === "show"
                ? "Hide 0 battle emcees"
                : "Show 0 battle emcees",
            href: makeUrl({
              zeroBattles: zeroBattles === "show" ? "hide" : "show",
            }),
            onSelect: () =>
              navigateFilter({
                zeroBattles: zeroBattles === "show" ? "hide" : "show",
              }),
          },
          {
            id: "nonTournament",
            label:
              nonTournament === "show"
                ? "Hide non-tournament emcees"
                : "Show non-tournament emcees",
            href: makeUrl({
              nonTournament: nonTournament === "show" ? "hide" : "show",
            }),
            onSelect: () =>
              navigateFilter({
                nonTournament: nonTournament === "show" ? "hide" : "show",
              }),
          },
          {
            id: "nonWinners",
            label:
              nonWinners === "show"
                ? "Hide non-winners"
                : "Show non-winners",
            href: makeUrl({
              nonWinners: nonWinners === "show" ? "hide" : "show",
            }),
            onSelect: () =>
              navigateFilter({
                nonWinners: nonWinners === "show" ? "hide" : "show",
              }),
          },
        ]}
      />
    </ArchiveToolbarShell>
  );
}
