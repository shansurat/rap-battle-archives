import { Skeleton } from "@/components/ui/skeleton";
import {
  ChevronDown,
  Eye,
  LayoutGridDenseSolid,
  LayoutGridHorizontal,
  LayoutGridSolid,
  LayoutGridVertical,
  RectangleHorizontal,
  RectangleVertical,
  Search,
  SlidersHorizontal,
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export type ArchiveBrowserSkeletonMode =
  | "battle-compact"
  | "battle-grid"
  | "battle-poster"
  | "battle-poster-grid"
  | "event-compact"
  | "event-poster"
  | "event-poster-grid"
  | "tournament-compact"
  | "tournament-grid"
  | "league-compact"
  | "league-grid"
  | "emcee-standard"
  | "emcee-compact"
  | "emcee-avatars";

export interface ArchiveBrowserSkeletonProps {
  mode?: ArchiveBrowserSkeletonMode;
  loadingLabel?: string;
  searchPlaceholder?: string;
  filterLabels?: string[];
  testId?: string;
  cardTestId?: string;
}

function RealToolbarViewIcons({
  mode,
}: {
  mode: ArchiveBrowserSkeletonMode;
}) {
  if (
    mode === "emcee-standard" ||
    mode === "emcee-compact" ||
    mode === "emcee-avatars"
  ) {
    return (
      <div className="flex items-center gap-1.5" aria-hidden="true">
        <span
          className={cn(
            "flex items-center justify-center py-1",
            mode === "emcee-avatars" ? "text-foreground" : "text-muted-foreground"
          )}
        >
          <LayoutGridDenseSolid className="w-[13px] h-[13px]" />
        </span>
        <span
          className={cn(
            "flex items-center justify-center py-1",
            mode === "emcee-compact" ? "text-foreground" : "text-muted-foreground"
          )}
        >
          <LayoutGridSolid className="w-[12px] h-[12px]" />
        </span>
        <span
          className={cn(
            "flex items-center justify-center py-1",
            mode === "emcee-standard" ? "text-foreground" : "text-muted-foreground"
          )}
        >
          <RectangleVertical className="w-[11px] h-[14px]" />
        </span>
      </div>
    );
  }

  if (mode === "tournament-compact" || mode === "tournament-grid") {
    return (
      <div className="flex items-center gap-1.5" aria-hidden="true">
        <span
          className={cn(
            "flex items-center justify-center py-1",
            mode === "tournament-grid"
              ? "text-foreground"
              : "text-muted-foreground"
          )}
        >
          <LayoutGridHorizontal className="w-[14px] h-[10px]" />
        </span>
        <span
          className={cn(
            "flex items-center justify-center py-1",
            mode === "tournament-compact"
              ? "text-foreground"
              : "text-muted-foreground"
          )}
        >
          <RectangleHorizontal className="w-[14px] h-[10px]" />
        </span>
      </div>
    );
  }

  if (mode === "league-compact" || mode === "league-grid") {
    return (
      <div className="flex items-center gap-1.5" aria-hidden="true">
        <span
          className={cn(
            "flex items-center justify-center py-1",
            mode === "league-grid"
              ? "text-foreground"
              : "text-muted-foreground"
          )}
        >
          <LayoutGridSolid className="w-[12px] h-[12px]" />
        </span>
        <span
          className={cn(
            "flex items-center justify-center py-1",
            mode === "league-compact"
              ? "text-foreground"
              : "text-muted-foreground"
          )}
        >
          <RectangleHorizontal className="w-[14px] h-[10px]" />
        </span>
      </div>
    );
  }

  if (
    mode === "event-compact" ||
    mode === "event-poster" ||
    mode === "event-poster-grid"
  ) {
    return (
      <div className="flex items-center gap-1.5" aria-hidden="true">
        <span
          className={cn(
            "flex items-center justify-center py-1",
            mode === "event-poster-grid"
              ? "text-foreground"
              : "text-muted-foreground"
          )}
        >
          <LayoutGridVertical className="w-[12px] h-[14px]" />
        </span>
        <span
          className={cn(
            "flex items-center justify-center py-1",
            mode === "event-poster"
              ? "text-foreground"
              : "text-muted-foreground"
          )}
        >
          <RectangleVertical className="w-[11px] h-[14px]" />
        </span>
        <span
          className={cn(
            "flex items-center justify-center py-1",
            mode === "event-compact"
              ? "text-foreground"
              : "text-muted-foreground"
          )}
        >
          <RectangleHorizontal className="w-[14px] h-[10px]" />
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5" aria-hidden="true">
      <span
        className={cn(
          "flex items-center justify-center py-1",
          mode === "battle-poster-grid" ? "text-foreground" : "text-muted-foreground"
        )}
      >
        <LayoutGridVertical className="w-[12px] h-[14px]" />
      </span>
      <span
        className={cn(
          "flex items-center justify-center py-1",
          mode === "battle-poster" ? "text-foreground" : "text-muted-foreground"
        )}
      >
        <RectangleVertical className="w-[11px] h-[14px]" />
      </span>
      <span
        className={cn(
          "flex items-center justify-center py-1",
          mode === "battle-grid" ? "text-foreground" : "text-muted-foreground"
        )}
      >
        <LayoutGridHorizontal className="w-[14px] h-[10px]" />
      </span>
      <span
        className={cn(
          "flex items-center justify-center py-1",
          mode === "battle-compact" ? "text-foreground" : "text-muted-foreground"
        )}
      >
        <RectangleHorizontal className="w-[14px] h-[10px]" />
      </span>
    </div>
  );
}

function BattleCompactCardSkeleton({
  testId,
  dense = false,
}: {
  testId: string;
  dense?: boolean;
}) {
  return (
    <div
      data-testid={testId}
      className="relative aspect-video w-full bg-neutral-950 border border-neutral-900 rounded-none overflow-hidden"
    >
      <div className="absolute inset-0 bg-neutral-900/40 animate-pulse" />
      <div
        className={cn(
          "absolute inset-x-0 bottom-0 bg-gradient-to-t pointer-events-none",
          dense
            ? "h-1/2 from-black/90 via-black/45 to-transparent"
            : "h-3/5 from-black/90 via-black/50 to-transparent"
        )}
      />
      <div
        className={cn(
          "absolute flex items-center justify-between gap-2",
          dense ? "bottom-2 left-2 right-2" : "bottom-2.5 left-2.5 right-2.5"
        )}
      >
        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <Skeleton className={cn("w-3/5 bg-neutral-800/90", dense ? "h-3" : "h-3.5")} />
          <Skeleton className="h-2.5 w-2/5 bg-neutral-800/60" />
        </div>
        <Skeleton
          className={cn(
            "shrink-0 bg-neutral-800/70",
            dense ? "w-6 h-6 sm:w-7 sm:h-7" : "w-8 h-8 sm:w-9 sm:h-9"
          )}
        />
      </div>
    </div>
  );
}

function BattlePosterCardSkeleton({ testId }: { testId: string }) {
  return (
    <div
      data-testid={testId}
      className="relative aspect-[4/5] w-full bg-neutral-950 border border-neutral-900 rounded-none overflow-hidden"
    >
      <div className="absolute inset-0 bg-neutral-900/45 animate-pulse" />
    </div>
  );
}

function EventCompactCardSkeleton({ testId }: { testId: string }) {
  return (
    <div
      data-testid={testId}
      className="flex flex-row items-stretch bg-neutral-950 border border-neutral-900 rounded-none overflow-hidden"
    >
      <div className="w-[88px] sm:w-[100px] shrink-0 pl-2.5 py-2.5 sm:pl-3 sm:py-3 flex items-center justify-center">
        <div className="w-full aspect-[4/5] bg-neutral-900/60 animate-pulse" />
      </div>
      <div className="min-w-0 flex-1 py-2.5 px-3 sm:py-3 sm:px-3.5 flex flex-col justify-between gap-2">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3.5 w-3/4 bg-neutral-800/90" />
          <Skeleton className="h-2.5 w-1/2 bg-neutral-800/60" />
          <Skeleton className="h-2.5 w-2/3 bg-neutral-800/50" />
        </div>
        <div className="flex items-end justify-between gap-2">
          <Skeleton className="h-2.5 w-1/3 bg-neutral-800/60" />
          <Skeleton className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 bg-neutral-800/70" />
        </div>
      </div>
    </div>
  );
}

function TournamentCompactCardSkeleton({ testId }: { testId: string }) {
  return (
    <div
      data-testid={testId}
      className="flex flex-col bg-neutral-950 border border-neutral-900 rounded-none overflow-hidden"
    >
      <div className="relative aspect-[2/1] w-full bg-neutral-900/55 animate-pulse border-b border-neutral-900" />
      <div className="py-2.5 px-3 sm:py-3 sm:px-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <Skeleton className="h-3.5 w-3/5 bg-neutral-800/90" />
          <Skeleton className="h-2.5 w-2/5 bg-neutral-800/60" />
        </div>
        <Skeleton className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 bg-neutral-800/70" />
      </div>
    </div>
  );
}

function TournamentGridCardSkeleton({ testId }: { testId: string }) {
  return (
    <div
      data-testid={testId}
      className="relative aspect-[2/1] w-full bg-neutral-950 border border-neutral-900 rounded-none overflow-hidden"
    >
      <div className="absolute inset-0 bg-neutral-900/45 animate-pulse" />
    </div>
  );
}

function LeagueCompactCardSkeleton({ testId }: { testId: string }) {
  return (
    <div
      data-testid={testId}
      className="flex flex-row items-stretch bg-neutral-950 border border-neutral-900 rounded-none overflow-hidden"
    >
      <div className="w-[76px] sm:w-[88px] shrink-0 pl-2.5 py-2.5 sm:pl-3 sm:py-3 flex items-center justify-center">
        <div className="w-full aspect-square bg-neutral-900/60 animate-pulse" />
      </div>
      <div className="min-w-0 flex-1 py-2.5 px-3 sm:py-3 sm:px-3.5 flex flex-col justify-between gap-2">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3.5 w-3/4 bg-neutral-800/90" />
          <Skeleton className="h-2.5 w-1/2 bg-neutral-800/60" />
        </div>
        <Skeleton className="h-2.5 w-2/3 bg-neutral-800/50" />
      </div>
    </div>
  );
}

function LeagueGridCardSkeleton({ testId }: { testId: string }) {
  return (
    <div
      data-testid={testId}
      className="relative aspect-square w-full bg-neutral-950 border border-neutral-900 rounded-none overflow-hidden"
    >
      <div className="absolute inset-0 bg-neutral-900/45 animate-pulse" />
    </div>
  );
}

function EmceePortraitCardSkeleton({ testId }: { testId: string }) {
  return (
    <div
      data-testid={testId}
      className="relative aspect-[4/5] w-full bg-neutral-950 border border-neutral-900 rounded-none overflow-hidden"
    >
      <div className="absolute inset-0 bg-neutral-900/40 animate-pulse" />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none" />
      <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:bottom-3 sm:left-3 sm:right-3 flex flex-col gap-1.5">
        <Skeleton className="h-4 w-3/5 bg-neutral-800/90" />
        <Skeleton className="h-2.5 w-2/5 bg-neutral-800/60" />
      </div>
    </div>
  );
}

function EmceeSquareCardSkeleton({ testId }: { testId: string }) {
  return (
    <div
      data-testid={testId}
      className="relative aspect-square w-full bg-neutral-950 border border-neutral-900 rounded-none overflow-hidden"
    >
      <div className="absolute inset-0 bg-neutral-900/40 animate-pulse" />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none" />
      <div className="absolute bottom-2 left-2 right-2 flex flex-col gap-1.5">
        <Skeleton className="h-3.5 w-3/5 bg-neutral-800/90" />
        <Skeleton className="h-2.5 w-2/5 bg-neutral-800/60" />
      </div>
    </div>
  );
}

function EmceeAvatarCardSkeleton({ testId }: { testId: string }) {
  return (
    <div
      data-testid={testId}
      className="relative aspect-square w-full bg-neutral-950 border border-neutral-900 rounded-none overflow-hidden"
    >
      <div className="absolute inset-0 bg-neutral-900/45 animate-pulse" />
    </div>
  );
}

const MODE_CONFIG: Record<
  ArchiveBrowserSkeletonMode,
  { gridClass: string; cardCount: number; defaultFilters: string[]; defaultSearch: string }
> = {
  "battle-compact": {
    gridClass: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-start",
    cardCount: 9,
    defaultFilters: ["League", "Format", "Type", "Year"],
    defaultSearch: "Search battles...",
  },
  "battle-grid": {
    gridClass: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 items-start",
    cardCount: 15,
    defaultFilters: ["League", "Format", "Type", "Year"],
    defaultSearch: "Search battles...",
  },
  "battle-poster": {
    gridClass: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6 items-start",
    cardCount: 10,
    defaultFilters: ["League", "Format", "Type", "Year"],
    defaultSearch: "Search battles...",
  },
  "battle-poster-grid": {
    gridClass: "grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-3 items-start",
    cardCount: 16,
    defaultFilters: ["League", "Format", "Type", "Year"],
    defaultSearch: "Search battles...",
  },
  "event-compact": {
    gridClass: "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-5 items-stretch",
    cardCount: 9,
    defaultFilters: ["League", "Series", "City", "Year"],
    defaultSearch: "Search events...",
  },
  "event-poster": {
    gridClass: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6 items-start",
    cardCount: 10,
    defaultFilters: ["League", "Series", "City", "Year"],
    defaultSearch: "Search events...",
  },
  "event-poster-grid": {
    gridClass: "grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-3 items-start",
    cardCount: 16,
    defaultFilters: ["League", "Series", "City", "Year"],
    defaultSearch: "Search events...",
  },
  "tournament-compact": {
    gridClass: "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5 items-stretch",
    cardCount: 9,
    defaultFilters: ["League", "Series", "Year"],
    defaultSearch: "Search tournaments...",
  },
  "tournament-grid": {
    gridClass: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5 items-start",
    cardCount: 12,
    defaultFilters: ["League", "Series", "Year"],
    defaultSearch: "Search tournaments...",
  },
  "league-compact": {
    gridClass: "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-5 items-stretch",
    cardCount: 9,
    defaultFilters: ["Country", "Status", "Type", "Era"],
    defaultSearch: "Search leagues...",
  },
  "league-grid": {
    gridClass: "grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 items-start",
    cardCount: 12,
    defaultFilters: ["Country", "Status", "Type", "Era"],
    defaultSearch: "Search leagues...",
  },
  "emcee-standard": {
    gridClass: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6 items-start",
    cardCount: 10,
    defaultFilters: ["Crew", "Region", "Battles"],
    defaultSearch: "Search emcees...",
  },
  "emcee-compact": {
    gridClass: "grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 items-start",
    cardCount: 12,
    defaultFilters: ["Crew", "Region", "Battles"],
    defaultSearch: "Search emcees...",
  },
  "emcee-avatars": {
    gridClass: "grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2 sm:gap-2.5 items-start",
    cardCount: 20,
    defaultFilters: ["Crew", "Region", "Battles"],
    defaultSearch: "Search emcees...",
  },
};

export function ArchiveBrowserSkeleton({
  mode = "battle-compact",
  loadingLabel = "Loading...",
  searchPlaceholder,
  filterLabels,
  testId = "archive-browser-skeleton",
  cardTestId = "archive-skeleton-card",
}: ArchiveBrowserSkeletonProps) {
  const cfg = MODE_CONFIG[mode];
  const labels = filterLabels ?? cfg.defaultFilters;
  const placeholder = searchPlaceholder ?? cfg.defaultSearch;

  return (
    <div
      data-testid={testId}
      data-view-mode={mode}
      className="flex flex-col w-full"
      aria-busy="true"
      aria-label={loadingLabel}
    >
      {/* Real Toolbar Chrome (no gray skeleton blocks in the toolbar row) */}
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] sm:top-[calc(5rem+env(safe-area-inset-top))] z-40 w-full mt-4 sm:mt-6 bg-transparent">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="py-3 sm:py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border">
            <div className="flex items-center justify-between w-full sm:w-auto">
              <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground animate-pulse">
                {loadingLabel}
              </span>

              <div className="flex items-center gap-2 sm:hidden">
                <RealToolbarViewIcons mode={mode} />
                <div className="h-3.5 w-px bg-border" aria-hidden="true" />
                <span className="flex items-center justify-center text-muted-foreground">
                  <SlidersHorizontal className="w-4 h-4" />
                </span>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-0">
              <div className="w-40 shrink-0 mx-4">
                <div className="relative flex items-center">
                  <div className="absolute inset-y-0 left-2.5 flex items-center pointer-events-none text-muted-foreground/50">
                    <Search className="h-3.5 w-3.5" />
                  </div>
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    placeholder={placeholder}
                    className="w-full border border-border bg-muted/80 pl-8 pr-3 py-1.5 text-[11px] rounded-none text-foreground placeholder:text-muted-foreground focus:outline-none pointer-events-none"
                  />
                </div>
              </div>

              {labels.map((label) => (
                <div
                  key={label}
                  className="flex items-center gap-1.5 px-2 py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground/70 select-none"
                >
                  <span>{label}</span>
                  <ChevronDown className="w-3 h-3 opacity-50" />
                </div>
              ))}

              <div className="flex items-center select-none">
                <span className="text-[11px] text-muted-foreground/70 capitalize shrink-0 mr-0.5">
                  Sort By
                </span>
                <div className="flex items-center gap-1 px-2 py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground/70">
                  <span>Default</span>
                  <ChevronDown className="w-3 h-3 opacity-50" />
                </div>
              </div>

              <div className="flex items-center gap-1 px-2 py-1.5 text-muted-foreground/70 select-none">
                <Eye className="w-4 h-4" />
                <ChevronDown className="w-3 h-3 opacity-50" />
              </div>

              <div className="flex items-center ml-2">
                <RealToolbarViewIcons mode={mode} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* View-Aligned Card Grid Skeleton */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-8 py-6">
        <div data-testid="archive-skeleton-grid" className={cfg.gridClass}>
          {Array.from({ length: cfg.cardCount }).map((_, idx) => {
            if (mode === "battle-compact") {
              return <BattleCompactCardSkeleton key={idx} testId={cardTestId} />;
            }
            if (mode === "battle-grid") {
              return <BattleCompactCardSkeleton key={idx} testId={cardTestId} dense />;
            }
            if (mode === "event-compact") {
              return <EventCompactCardSkeleton key={idx} testId={cardTestId} />;
            }
            if (mode === "tournament-compact") {
              return (
                <TournamentCompactCardSkeleton key={idx} testId={cardTestId} />
              );
            }
            if (mode === "tournament-grid") {
              return (
                <TournamentGridCardSkeleton key={idx} testId={cardTestId} />
              );
            }
            if (mode === "league-compact") {
              return <LeagueCompactCardSkeleton key={idx} testId={cardTestId} />;
            }
            if (mode === "league-grid") {
              return <LeagueGridCardSkeleton key={idx} testId={cardTestId} />;
            }
            if (
              mode === "battle-poster" ||
              mode === "battle-poster-grid" ||
              mode === "event-poster" ||
              mode === "event-poster-grid"
            ) {
              return <BattlePosterCardSkeleton key={idx} testId={cardTestId} />;
            }
            if (mode === "emcee-standard") {
              return <EmceePortraitCardSkeleton key={idx} testId={cardTestId} />;
            }
            if (mode === "emcee-avatars") {
              return <EmceeAvatarCardSkeleton key={idx} testId={cardTestId} />;
            }
            return <EmceeSquareCardSkeleton key={idx} testId={cardTestId} />;
          })}
        </div>
      </div>
    </div>
  );
}

export function BattlesFeaturedCardsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading featured battles">
      <div className="block sm:hidden">
        <div className="grid grid-cols-2 gap-3 items-start">
          {Array.from({ length: count }).map((_, idx) => (
            <BattleCompactCardSkeleton key={idx} testId="landing-skeleton-card" dense />
          ))}
        </div>
      </div>
      <div className="hidden sm:block">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-start">
          {Array.from({ length: count }).map((_, idx) => (
            <BattleCompactCardSkeleton key={idx} testId="landing-skeleton-card" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function EmceesFeaturedCardsSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading featured emcees"
      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-6 items-start"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <EmceePortraitCardSkeleton key={idx} testId="landing-skeleton-card" />
      ))}
    </div>
  );
}

export function EventsFeaturedCardsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading featured events"
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-5 items-stretch"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <EventCompactCardSkeleton key={idx} testId="landing-skeleton-card" />
      ))}
    </div>
  );
}

export function TournamentsFeaturedCardsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading featured tournaments"
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5 items-stretch"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <TournamentCompactCardSkeleton key={idx} testId="landing-skeleton-card" />
      ))}
    </div>
  );
}

export function LeaguesFeaturedCardsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading featured leagues"
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-5 items-stretch"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <LeagueCompactCardSkeleton key={idx} testId="landing-skeleton-card" />
      ))}
    </div>
  );
}

export interface ArchiveBrowserSkeletonVariantsProps
  extends Omit<ArchiveBrowserSkeletonProps, "mode"> {
  modes: ArchiveBrowserSkeletonMode[];
}

export function ArchiveBrowserSkeletonVariants({
  modes,
  ...props
}: ArchiveBrowserSkeletonVariantsProps) {
  return (
    <>
      {modes.map((mode) => (
        <div key={mode} data-archive-skeleton-variant={mode}>
          <ArchiveBrowserSkeleton mode={mode} {...props} />
        </div>
      ))}
    </>
  );
}
