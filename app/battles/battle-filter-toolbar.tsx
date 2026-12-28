"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  LayoutGridHorizontal,
  LayoutGridVertical,
  RectangleHorizontal,
  RectangleVertical,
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
import { cn, formatMatchFormat } from "@/lib/utils";
import { BattleSearch } from "./battle-search";

export type BattleViewMode = "poster" | "poster-grid" | "compact" | "grid";

interface BattleFilterToolbarProps {
  displayedCount: number;
  totalCount: number;
  isPending: boolean;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  year?: string;
  availableYears?: string[];
  format?: string;
  type?: string;
  league?: string;
  availableFormats?: string[];
  availableTypes?: string[];
  availableLeagues?: string[];
  promo?: string;
  judged?: string;
  tournament?: string;
  unreleased?: string;
  upcoming?: string;
  fadeUnreleased?: boolean;
  useCoverImage?: boolean;
  onFadeUnreleasedChange?: (checked: boolean) => void;
  onUseCoverImageChange?: (checked: boolean) => void;
  viewMode: BattleViewMode;
  onViewModeChange: (mode: BattleViewMode) => void;
  buildQuery: (params: Record<string, any>) => string;
  startTransition: (callback: () => void) => void;
}

export function BattleFilterToolbar({
  displayedCount,
  totalCount,
  isPending,
  searchQuery = "",
  sortBy = "date",
  sortOrder = "desc",
  year = "any",
  availableYears = [],
  format = "any",
  type = "any",
  league = "any",
  availableFormats = [],
  availableTypes = [],
  availableLeagues = [],
  promo = "show",
  judged = "show",
  tournament = "show",
  unreleased = "show",
  upcoming = "show",
  fadeUnreleased = false,
  useCoverImage = false,
  onFadeUnreleasedChange,
  onUseCoverImageChange,
  viewMode,
  onViewModeChange,
  buildQuery,
  startTransition,
}: BattleFilterToolbarProps) {
  const router = useRouter();
  const currentYear = new Date().getFullYear();
  const latestYear = availableYears.length > 0 ? availableYears[0] : String(currentYear);
  const remainingYears = availableYears.filter((y) => y !== latestYear);

  const navigateFilter = (params: Record<string, any>) => {
    startTransition(() => {
      router.push(`/battles/all${buildQuery({ page: 1, ...params })}`, {
        scroll: false,
      });
    });
  };

  const makeUrl = (params: Record<string, any>) =>
    `/battles/all${buildQuery({ page: 1, ...params })}`;

  const activeSortLabel =
    sortBy === "date"
      ? sortOrder === "desc"
        ? "Newest First"
        : "Oldest First"
      : sortBy === "published"
        ? sortOrder === "desc"
          ? "Recently Uploaded"
          : "Oldest Uploaded"
        : sortOrder === "desc"
          ? "Most Viewed"
          : "Least Viewed";

  const viewSwitcher = (
    <ArchiveViewSwitcher<BattleViewMode>
      value={viewMode}
      onChange={onViewModeChange}
      options={[
        {
          value: "poster-grid",
          title: "Poster Grid View",
          ariaLabel: "Poster grid view",
          icon: <LayoutGridVertical className="w-[12px] h-[14px]" />,
        },
        {
          value: "poster",
          title: "Poster View",
          ariaLabel: "Poster view",
          icon: <RectangleVertical className="w-[11px] h-[14px]" />,
        },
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
      entityLabel="BATTLES"
      isPending={isPending}
      search={
        <BattleSearch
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

      <ArchiveFilterDropdown
        label="Format"
        value={format}
        displayValue={format === "any" ? "Format" : formatMatchFormat(format)}
        widthClass="sm:w-48"
        emptyText="No formats found"
        onClear={() => navigateFilter({ format: "any" })}
        options={availableFormats.map((f) => ({
          value: f,
          label: formatMatchFormat(f),
          href: makeUrl({ format: f }),
          onSelect: () => navigateFilter({ format: f }),
        }))}
      />

      <ArchiveFilterDropdown
        label="Type"
        value={type}
        displayValue={type === "any" ? "Type" : formatMatchFormat(type)}
        widthClass="sm:w-56"
        emptyText="No types found"
        onClear={() => navigateFilter({ type: "any" })}
        options={availableTypes.map((t) => ({
          value: t,
          label: formatMatchFormat(t),
          href: makeUrl({ type: t }),
          onSelect: () => navigateFilter({ type: t }),
        }))}
      />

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
              <span className={cn(year !== "any" ? "text-foreground" : "sm:inline-block hidden")}>
                {year === "any" ? "Year" : year === "upcoming" ? "Upcoming" : year}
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
                year === "upcoming" ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
              )}
            >
              <Link
                href={makeUrl({ year: "upcoming" })}
                onClick={(e) =>
                  handleArchiveLinkClick(e, () => navigateFilter({ year: "upcoming" }))
                }
                scroll={false}
              >
                Upcoming
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem
              asChild
              className={cn(
                "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-3 flex items-center justify-center relative transition-colors text-xs bg-popover",
                year === latestYear ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
              )}
            >
              <Link
                href={makeUrl({ year: latestYear })}
                onClick={(e) =>
                  handleArchiveLinkClick(e, () => navigateFilter({ year: latestYear }))
                }
                scroll={false}
              >
                {latestYear}
              </Link>
            </DropdownMenuItem>
          </div>

          <div className="grid grid-cols-4 gap-px bg-border">
            {remainingYears.map((y) => (
              <DropdownMenuItem
                key={y}
                asChild
                className={cn(
                  "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 flex items-center justify-center relative transition-colors text-xs bg-popover",
                  year === y ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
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
        </DropdownMenuContent>
      </DropdownMenu>

      <ArchiveSortDropdown
        activeLabel={activeSortLabel}
        maxHeightClass="max-h-[300px]"
        sections={[
          {
            label: "Battle Date",
            options: [
              {
                label: "Newest First",
                href: makeUrl({ sort: "date", order: "desc" }),
                active: sortBy === "date" && sortOrder === "desc",
                onSelect: () => navigateFilter({ sort: "date", order: "desc" }),
              },
              {
                label: "Earliest First",
                href: makeUrl({ sort: "date", order: "asc" }),
                active: sortBy === "date" && sortOrder === "asc",
                onSelect: () => navigateFilter({ sort: "date", order: "asc" }),
              },
            ],
          },
          {
            label: "YouTube Upload",
            options: [
              {
                label: "Recently Uploaded",
                href: makeUrl({ sort: "published", order: "desc" }),
                active: sortBy === "published" && sortOrder === "desc",
                onSelect: () => navigateFilter({ sort: "published", order: "desc" }),
              },
              {
                label: "Oldest Uploaded",
                href: makeUrl({ sort: "published", order: "asc" }),
                active: sortBy === "published" && sortOrder === "asc",
                onSelect: () => navigateFilter({ sort: "published", order: "asc" }),
              },
            ],
          },
          {
            label: "Battle Views",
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
            id: "fadeUnreleased",
            label: "Fade not yet uploaded",
            checked: fadeUnreleased,
            onCheckedChange: (checked) => {
              if (onFadeUnreleasedChange) {
                onFadeUnreleasedChange(checked);
              } else {
                navigateFilter({ fadeUnreleased: checked });
              }
            },
          },
          {
            id: "useCoverImage",
            label: "Use cover image if existing",
            checked: useCoverImage,
            onCheckedChange: (checked) => {
              if (onUseCoverImageChange) {
                onUseCoverImageChange(checked);
              } else {
                navigateFilter({ useCoverImage: checked });
              }
            },
          },
        ]}
        contentFilters={[
          {
            id: "promo",
            label: promo === "show" ? "Hide promo battles" : "Show promo battles",
            href: makeUrl({ promo: promo === "show" ? "hide" : "show" }),
            onSelect: () =>
              navigateFilter({ promo: promo === "show" ? "hide" : "show" }),
          },
          {
            id: "judged",
            label: judged === "show" ? "Hide judged battles" : "Show judged battles",
            href: makeUrl({ judged: judged === "show" ? "hide" : "show" }),
            onSelect: () =>
              navigateFilter({ judged: judged === "show" ? "hide" : "show" }),
          },
          {
            id: "tournament",
            label:
              tournament === "show"
                ? "Hide tournament battles"
                : "Show tournament battles",
            href: makeUrl({ tournament: tournament === "show" ? "hide" : "show" }),
            onSelect: () =>
              navigateFilter({
                tournament: tournament === "show" ? "hide" : "show",
              }),
          },
          {
            id: "unreleased",
            label:
              unreleased === "show"
                ? "Hide unreleased battles"
                : "Show unreleased battles",
            href: makeUrl({ unreleased: unreleased === "show" ? "hide" : "show" }),
            onSelect: () =>
              navigateFilter({
                unreleased: unreleased === "show" ? "hide" : "show",
              }),
          },
          {
            id: "upcoming",
            label:
              upcoming === "show"
                ? "Hide upcoming battles"
                : "Show upcoming battles",
            href: makeUrl({ upcoming: upcoming === "show" ? "hide" : "show" }),
            onSelect: () =>
              navigateFilter({
                upcoming: upcoming === "show" ? "hide" : "show",
              }),
          },
        ]}
      />
    </ArchiveToolbarShell>
  );
}
