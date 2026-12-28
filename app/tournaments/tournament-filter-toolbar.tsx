"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  LayoutGridHorizontal,
  RectangleHorizontal,
  X,
} from "@/components/ui/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ArchiveDisplayMenu,
  ArchiveFilterDropdown,
  ArchiveSortDropdown,
  ArchiveToolbarShell,
  ArchiveViewSwitcher,
  handleArchiveLinkClick,
} from "@/components/archive";
import { cn } from "@/lib/utils";
import { TournamentSearch } from "./tournament-search";

export type TournamentViewMode = "grid" | "compact";

type TournamentQueryParamValue = string | number | boolean | null | undefined;
type TournamentQueryParams = Record<string, TournamentQueryParamValue>;

interface TournamentFilterToolbarProps {
  displayedCount: number;
  totalCount: number;
  isPending: boolean;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  year?: string;
  availableYears?: string[];
  league?: string;
  series?: string;
  availableLeagues?: string[];
  availableSeries?: string[];
  ongoing?: string;
  completed?: string;
  empty?: string;
  posterless?: string;
  fadeOngoing?: boolean;
  useTournamentLogo?: boolean;
  onFadeOngoingChange?: (checked: boolean) => void;
  onUseTournamentLogoChange?: (checked: boolean) => void;
  viewMode: TournamentViewMode;
  onViewModeChange: (mode: TournamentViewMode) => void;
  buildQuery: (params: TournamentQueryParams) => string;
  startTransition: (callback: () => void) => void;
}

export function TournamentFilterToolbar({
  displayedCount,
  totalCount,
  isPending,
  searchQuery = "",
  sortBy = "year",
  sortOrder = "desc",
  year = "any",
  availableYears = [],
  league = "any",
  series = "any",
  availableLeagues = [],
  availableSeries = [],
  ongoing = "show",
  completed = "show",
  empty = "show",
  posterless = "show",
  fadeOngoing = false,
  useTournamentLogo = false,
  onFadeOngoingChange,
  onUseTournamentLogoChange,
  viewMode,
  onViewModeChange,
  buildQuery,
  startTransition,
}: TournamentFilterToolbarProps) {
  const router = useRouter();
  const currentYear = new Date().getFullYear();
  const latestYear =
    availableYears.length > 0 ? availableYears[0] : String(currentYear);
  const remainingYears = availableYears.filter((y) => y !== latestYear);

  const navigateFilter = (params: TournamentQueryParams) => {
    startTransition(() => {
      router.push(`/tournaments/all${buildQuery({ page: 1, ...params })}`, {
        scroll: false,
      });
    });
  };

  const makeUrl = (params: TournamentQueryParams) =>
    `/tournaments/all${buildQuery({ page: 1, ...params })}`;

  const activeSortLabel =
    sortBy === "name"
      ? sortOrder === "asc"
        ? "Name (A-Z)"
        : "Name (Z-A)"
      : sortBy === "battles"
        ? sortOrder === "desc"
          ? "Most Battles"
          : "Fewest Battles"
        : sortBy === "views"
          ? sortOrder === "desc"
            ? "Most Viewed"
            : "Least Viewed"
          : sortOrder === "desc"
            ? "Newest First"
            : "Oldest First";

  const viewSwitcher = (
    <ArchiveViewSwitcher<TournamentViewMode>
      value={viewMode}
      onChange={onViewModeChange}
      options={[
        {
          value: "grid",
          title: "Grid View",
          ariaLabel: "Grid view",
          icon: <LayoutGridHorizontal className="w-[14px] h-[10px]" />,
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
      entityLabel="TOURNAMENTS"
      isPending={isPending}
      search={
        <TournamentSearch
          defaultValue={searchQuery}
          onStartTransition={startTransition}
        />
      }
      viewSwitcher={viewSwitcher}
    >
      <ArchiveFilterDropdown
        label="League"
        value={league}
        widthClass="sm:w-56"
        emptyText="No leagues found"
        onClear={() => navigateFilter({ league: "any" })}
        options={availableLeagues.map((l) => ({
          value: l,
          label: l,
          href: makeUrl({ league: l }),
          onSelect: () => navigateFilter({ league: l }),
        }))}
      />

      {availableSeries.length > 0 && (
        <ArchiveFilterDropdown
          label="Series"
          value={series}
          widthClass="sm:w-52"
          emptyText="No series found"
          onClear={() => navigateFilter({ series: "any" })}
          options={availableSeries.map((s) => ({
            value: s,
            label: s,
            href: makeUrl({ series: s }),
            onSelect: () => navigateFilter({ series: s }),
          }))}
        />
      )}

      {/* Year Grid Dropdown */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <div
            role="button"
            tabIndex={0}
            className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
          >
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground normal-case sm:hidden">
                Decade/Year
              </span>
              <span
                className={cn(
                  year !== "any" ? "text-foreground" : "sm:inline-block hidden"
                )}
              >
                {year === "any" ? "Year" : year === "ongoing" ? "Ongoing" : year}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {year !== "any" && (
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Clear Year"
                  className="text-muted-foreground hover:text-foreground opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-50 p-1 rounded-none pointer-events-auto"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    navigateFilter({ year: "any" });
                  }}
                >
                  <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                </div>
              )}
              <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
            </div>
          </div>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          sideOffset={0}
          className="w-full sm:w-64 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-popover text-popover-foreground border border-border rounded-none p-0 z-50 shadow-md"
        >
          <div className="grid grid-cols-2 gap-px bg-border border-b border-border">
            <DropdownMenuItem
              asChild
              className={cn(
                "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-3 flex items-center justify-center relative transition-colors text-xs bg-popover",
                year === "ongoing"
                  ? "text-foreground font-bold bg-accent"
                  : "text-muted-foreground"
              )}
            >
              <Link
                href={makeUrl({ year: "ongoing" })}
                onClick={(e) =>
                  handleArchiveLinkClick(e, () =>
                    navigateFilter({ year: "ongoing" })
                  )
                }
                scroll={false}
              >
                Ongoing
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem
              asChild
              className={cn(
                "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-3 flex items-center justify-center relative transition-colors text-xs bg-popover",
                year === latestYear
                  ? "text-foreground font-bold bg-accent"
                  : "text-muted-foreground"
              )}
            >
              <Link
                href={makeUrl({ year: latestYear })}
                onClick={(e) =>
                  handleArchiveLinkClick(e, () =>
                    navigateFilter({ year: latestYear })
                  )
                }
                scroll={false}
              >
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
                  className={cn(
                    "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 flex items-center justify-center relative transition-colors text-xs bg-popover",
                    year === y
                      ? "text-foreground font-bold bg-accent"
                      : "text-muted-foreground"
                  )}
                >
                  <Link
                    href={makeUrl({ year: y })}
                    onClick={(e) =>
                      handleArchiveLinkClick(e, () => navigateFilter({ year: y }))
                    }
                    scroll={false}
                  >
                    {y}
                  </Link>
                </DropdownMenuItem>
              ))}
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ArchiveSortDropdown
        activeLabel={activeSortLabel}
        maxHeightClass="max-h-[340px]"
        sections={[
          {
            label: "Year",
            options: [
              {
                label: "Newest First",
                href: makeUrl({ sort: "year", order: "desc" }),
                active: sortBy === "year" && sortOrder === "desc",
                onSelect: () => navigateFilter({ sort: "year", order: "desc" }),
              },
              {
                label: "Oldest First",
                href: makeUrl({ sort: "year", order: "asc" }),
                active: sortBy === "year" && sortOrder === "asc",
                onSelect: () => navigateFilter({ sort: "year", order: "asc" }),
              },
            ],
          },
          {
            label: "Tournament Name",
            options: [
              {
                label: "A - Z",
                href: makeUrl({ sort: "name", order: "asc" }),
                active: sortBy === "name" && sortOrder === "asc",
                onSelect: () => navigateFilter({ sort: "name", order: "asc" }),
              },
              {
                label: "Z - A",
                href: makeUrl({ sort: "name", order: "desc" }),
                active: sortBy === "name" && sortOrder === "desc",
                onSelect: () => navigateFilter({ sort: "name", order: "desc" }),
              },
            ],
          },
          {
            label: "Battles",
            options: [
              {
                label: "Most Battles",
                href: makeUrl({ sort: "battles", order: "desc" }),
                active: sortBy === "battles" && sortOrder === "desc",
                onSelect: () =>
                  navigateFilter({ sort: "battles", order: "desc" }),
              },
              {
                label: "Fewest Battles",
                href: makeUrl({ sort: "battles", order: "asc" }),
                active: sortBy === "battles" && sortOrder === "asc",
                onSelect: () =>
                  navigateFilter({ sort: "battles", order: "asc" }),
              },
            ],
          },
          {
            label: "Total Views",
            options: [
              {
                label: "Most Viewed",
                href: makeUrl({ sort: "views", order: "desc" }),
                active: sortBy === "views" && sortOrder === "desc",
                onSelect: () => navigateFilter({ sort: "views", order: "desc" }),
              },
              {
                label: "Least Viewed",
                href: makeUrl({ sort: "views", order: "asc" }),
                active: sortBy === "views" && sortOrder === "asc",
                onSelect: () => navigateFilter({ sort: "views", order: "asc" }),
              },
            ],
          },
        ]}
      />

      <ArchiveDisplayMenu
        switches={[
          {
            id: "fadeOngoing",
            label: "Fade ongoing tournaments",
            checked: fadeOngoing,
            onCheckedChange: (checked) => {
              if (onFadeOngoingChange) {
                onFadeOngoingChange(checked);
              } else {
                navigateFilter({ fadeOngoing: checked });
              }
            },
          },
          {
            id: "useTournamentLogo",
            label: "Use tournament logo if existing",
            checked: useTournamentLogo,
            onCheckedChange: (checked) => {
              if (onUseTournamentLogoChange) {
                onUseTournamentLogoChange(checked);
              } else {
                navigateFilter({ useTournamentLogo: checked });
              }
            },
          },
        ]}
        contentFilters={[
          {
            id: "ongoing",
            label:
              ongoing === "show"
                ? "Hide ongoing tournaments"
                : "Show ongoing tournaments",
            href: makeUrl({ ongoing: ongoing === "show" ? "hide" : "show" }),
            onSelect: () =>
              navigateFilter({
                ongoing: ongoing === "show" ? "hide" : "show",
              }),
          },
          {
            id: "completed",
            label:
              completed === "show"
                ? "Hide completed tournaments"
                : "Show completed tournaments",
            href: makeUrl({
              completed: completed === "show" ? "hide" : "show",
            }),
            onSelect: () =>
              navigateFilter({
                completed: completed === "show" ? "hide" : "show",
              }),
          },
          {
            id: "empty",
            label:
              empty === "show"
                ? "Hide tournaments with 0 battles"
                : "Show tournaments with 0 battles",
            href: makeUrl({ empty: empty === "show" ? "hide" : "show" }),
            onSelect: () =>
              navigateFilter({ empty: empty === "show" ? "hide" : "show" }),
          },
          {
            id: "posterless",
            label:
              posterless === "show"
                ? "Hide posterless tournaments"
                : "Show posterless tournaments",
            href: makeUrl({
              posterless: posterless === "show" ? "hide" : "show",
            }),
            onSelect: () =>
              navigateFilter({
                posterless: posterless === "show" ? "hide" : "show",
              }),
          },
        ]}
      />
    </ArchiveToolbarShell>
  );
}
