import { Skeleton } from "@/components/ui/skeleton";

const SKELETON_CARD_COUNT = 9;

export function BattlesArchiveSkeleton() {
  return (
    <div
      data-testid="battles-archive-skeleton"
      className="flex flex-col w-full"
      aria-busy="true"
      aria-label="Loading battles"
    >
      {/* Toolbar Skeleton */}
      <div className="w-full mt-4 sm:mt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="py-3 sm:py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border">
            <div className="flex items-center justify-between w-full sm:w-auto">
              <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground animate-pulse">
                Loading battles...
              </span>

              {/* Mobile View Toggles + Filter Placeholder */}
              <div className="flex items-center gap-2 sm:hidden">
                <div className="flex items-center gap-1.5">
                  <Skeleton className="w-[12px] h-[14px]" />
                  <Skeleton className="w-[11px] h-[14px]" />
                  <Skeleton className="w-[14px] h-[10px]" />
                  <Skeleton className="w-[14px] h-[10px]" />
                </div>
                <div className="h-3.5 w-px bg-border" aria-hidden="true" />
                <Skeleton className="w-4 h-4" />
              </div>
            </div>

            {/* Desktop Controls Placeholder */}
            <div className="hidden sm:flex items-center gap-3">
              <Skeleton className="w-40 h-7 mr-1" />
              <Skeleton className="w-14 h-3.5" />
              <Skeleton className="w-14 h-3.5" />
              <Skeleton className="w-12 h-3.5" />
              <Skeleton className="w-12 h-3.5" />
              <Skeleton className="w-28 h-3.5" />
              <Skeleton className="w-5 h-3.5" />
              <div className="flex items-center gap-1.5 ml-1">
                <Skeleton className="w-[12px] h-[14px]" />
                <Skeleton className="w-[11px] h-[14px]" />
                <Skeleton className="w-[14px] h-[10px]" />
                <Skeleton className="w-[14px] h-[10px]" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Default 3-Column Compact Card Grid Skeleton */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-8 py-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-start">
          {Array.from({ length: SKELETON_CARD_COUNT }).map((_, idx) => (
            <div
              key={idx}
              data-testid="battle-skeleton-card"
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
          ))}
        </div>
      </div>
    </div>
  );
}
