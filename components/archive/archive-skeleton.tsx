import { Skeleton } from "@/components/ui/skeleton";

export type ArchiveSkeletonVariant = "landscape" | "portrait" | "square";

export interface ArchiveBrowserSkeletonProps {
  variant?: ArchiveSkeletonVariant;
  loadingLabel?: string;
  filterCount?: number;
  viewToggleVariant?: "battles" | "emcees";
  testId?: string;
  cardTestId?: string;
}

function ViewTogglePlaceholders({
  variant,
}: {
  variant: "battles" | "emcees";
}) {
  if (variant === "emcees") {
    return (
      <div className="flex items-center gap-1.5">
        <Skeleton className="w-[12px] h-[12px]" />
        <Skeleton className="w-[11px] h-[14px]" />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <Skeleton className="w-[12px] h-[14px]" />
      <Skeleton className="w-[11px] h-[14px]" />
      <Skeleton className="w-[14px] h-[10px]" />
      <Skeleton className="w-[14px] h-[10px]" />
    </div>
  );
}

function LandscapeCardSkeleton({ testId }: { testId: string }) {
  return (
    <div
      data-testid={testId}
      className="relative aspect-video w-full bg-neutral-950 border border-neutral-900 rounded-none overflow-hidden"
    >
      <div className="absolute inset-0 bg-neutral-900/40 animate-pulse" />
      <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/90 via-black/50 to-transparent pointer-events-none" />
      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <Skeleton className="h-3.5 w-3/5 bg-neutral-800/90" />
          <Skeleton className="h-2.5 w-2/5 bg-neutral-800/60" />
        </div>
        <Skeleton className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 bg-neutral-800/70" />
      </div>
    </div>
  );
}

function PortraitCardSkeleton({ testId }: { testId: string }) {
  return (
    <div
      data-testid={testId}
      className="relative aspect-[4/5] w-full bg-neutral-950 border border-border rounded-none overflow-hidden"
    >
      <div className="absolute inset-0 bg-neutral-900/40 animate-pulse" />
      <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/90 via-black/55 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex flex-col gap-2">
        <Skeleton className="h-5 w-3/4 bg-neutral-800/90" />
        <Skeleton className="h-2.5 w-1/2 bg-neutral-800/60" />
        <div className="flex items-center gap-2 mt-0.5">
          <Skeleton className="h-3 w-8 bg-neutral-800/70" />
          <Skeleton className="h-3 w-10 bg-neutral-800/70" />
        </div>
      </div>
    </div>
  );
}

function SquareCardSkeleton({ testId }: { testId: string }) {
  return (
    <div
      data-testid={testId}
      className="relative aspect-square w-full bg-neutral-950 border border-border rounded-none overflow-hidden"
    >
      <div className="absolute inset-0 bg-neutral-900/40 animate-pulse" />
      <div className="absolute inset-x-0 bottom-0 p-2.5 flex flex-col gap-1.5">
        <Skeleton className="h-3.5 w-3/4 bg-neutral-800/90" />
        <Skeleton className="h-2.5 w-1/2 bg-neutral-800/60" />
      </div>
    </div>
  );
}

export function ArchiveBrowserSkeleton({
  variant = "landscape",
  loadingLabel = "Loading...",
  filterCount = 4,
  viewToggleVariant = "battles",
  testId = "archive-browser-skeleton",
  cardTestId = "archive-skeleton-card",
}: ArchiveBrowserSkeletonProps) {
  const cardCount = variant === "landscape" ? 9 : variant === "portrait" ? 10 : 12;
  const gridClass =
    variant === "landscape"
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-start"
      : variant === "portrait"
        ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6 items-start"
        : "grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 items-start";

  return (
    <div
      data-testid={testId}
      className="flex flex-col w-full"
      aria-busy="true"
      aria-label={loadingLabel}
    >
      {/* Toolbar Skeleton */}
      <div className="w-full mt-4 sm:mt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="py-3 sm:py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border">
            <div className="flex items-center justify-between w-full sm:w-auto">
              <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground animate-pulse">
                {loadingLabel}
              </span>

              <div className="flex items-center gap-2 sm:hidden">
                <ViewTogglePlaceholders variant={viewToggleVariant} />
                <div className="h-3.5 w-px bg-border" aria-hidden="true" />
                <Skeleton className="w-4 h-4" />
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-3">
              <Skeleton className="w-40 h-7 mr-1" />
              {Array.from({ length: filterCount }).map((_, idx) => (
                <Skeleton key={idx} className="w-14 h-3.5" />
              ))}
              <Skeleton className="w-28 h-3.5" />
              <Skeleton className="w-5 h-3.5" />
              <div className="ml-1">
                <ViewTogglePlaceholders variant={viewToggleVariant} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cards Grid Skeleton */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-8 py-6">
        <div className={gridClass}>
          {Array.from({ length: cardCount }).map((_, idx) =>
            variant === "landscape" ? (
              <LandscapeCardSkeleton key={idx} testId={cardTestId} />
            ) : variant === "portrait" ? (
              <PortraitCardSkeleton key={idx} testId={cardTestId} />
            ) : (
              <SquareCardSkeleton key={idx} testId={cardTestId} />
            )
          )}
        </div>
      </div>
    </div>
  );
}

export interface ArchiveLandingSkeletonProps {
  variant?: "landscape" | "portrait";
  browseCount?: number;
  cardCount?: number;
  loadingLabel?: string;
}

export function ArchiveLandingSkeleton({
  variant = "landscape",
  browseCount = 3,
  cardCount = 6,
  loadingLabel = "Loading...",
}: ArchiveLandingSkeletonProps) {
  const gridClass =
    variant === "landscape"
      ? "grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5 items-start"
      : "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-6 items-start";

  return (
    <div
      data-testid="archive-landing-skeleton"
      className="flex flex-col gap-10"
      aria-busy="true"
      aria-label={loadingLabel}
    >
      {/* Browse & Search Bar Skeleton */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mt-2">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <Skeleton className="hidden sm:block w-16 h-3.5" />
          <div className="grid grid-cols-2 sm:flex sm:items-center w-full sm:w-auto gap-px bg-border border border-border">
            {Array.from({ length: browseCount }).map((_, idx) => (
              <Skeleton key={idx} className="h-[34px] sm:w-24 bg-card" />
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4 w-full lg:w-auto mt-2 lg:mt-0">
          <Skeleton className="w-24 h-3.5" />
          <Skeleton className="w-full sm:w-80 h-[36px]" />
        </div>
      </div>

      {/* Featured Section Skeleton */}
      <section>
        <div className="flex items-end justify-between border-b border-border pb-2 mb-4">
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground animate-pulse">
            {loadingLabel}
          </span>
          <Skeleton className="w-12 h-3" />
        </div>
        <div className={gridClass}>
          {Array.from({ length: cardCount }).map((_, idx) =>
            variant === "landscape" ? (
              <LandscapeCardSkeleton key={idx} testId="landing-skeleton-card" />
            ) : (
              <PortraitCardSkeleton key={idx} testId="landing-skeleton-card" />
            )
          )}
        </div>
      </section>
    </div>
  );
}
