import { Skeleton } from "@/components/ui/skeleton";

export default function BattleLoading() {
  return (
    <div
      data-testid="battle-detail-skeleton"
      aria-busy="true"
      aria-label="Loading battle details"
      className="flex flex-col min-h-[100dvh] bg-background"
    >
      {/* Backdrop Placeholder */}
      <div className="relative md:absolute inset-x-0 top-0 z-0 w-full bg-neutral-950 h-[220px] md:h-[490px] overflow-hidden">
        <div className="w-full h-full bg-neutral-900/35 animate-pulse" />
        <div className="absolute inset-x-0 bottom-0 h-[125px] md:h-[225px] bg-gradient-to-t from-background to-transparent" />
      </div>

      <main className="w-full max-w-7xl mx-auto px-4 sm:px-8 relative z-10 pb-16 -mt-[40px] md:mt-0 md:pt-[355px]">
        {/* Mobile Skeleton */}
        <div className="flex flex-col md:hidden gap-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 flex flex-col gap-2.5">
              <Skeleton className="h-7 w-48 bg-neutral-800/90" />
              <Skeleton className="h-3.5 w-32 bg-neutral-800/60" />
              <Skeleton className="h-8 w-24 bg-neutral-800/80 mt-1" />
            </div>
            <Skeleton className="w-[100px] aspect-[3/4] shrink-0 bg-neutral-900" />
          </div>
          <Skeleton className="h-12 w-full bg-neutral-900/70" />
          <div className="grid grid-cols-1 gap-3">
            <Skeleton className="h-24 w-full bg-neutral-900/70" />
            <Skeleton className="h-24 w-full bg-neutral-900/70" />
          </div>
        </div>

        {/* Desktop 2-Column Skeleton */}
        <div className="hidden md:flex flex-row gap-6 lg:gap-8">
          <div className="w-[230px] shrink-0 flex flex-col gap-3">
            <Skeleton className="w-full aspect-[3/4] bg-neutral-900" />
            <div className="grid grid-cols-2 gap-px bg-border/40 border border-border/40">
              <Skeleton className="h-16 bg-neutral-900/70" />
              <Skeleton className="h-16 bg-neutral-900/70" />
              <Skeleton className="h-16 bg-neutral-900/70" />
              <Skeleton className="h-16 bg-neutral-900/70" />
            </div>
            <Skeleton className="h-10 w-full bg-neutral-800/80" />
          </div>

          <div className="flex-1 flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <Skeleton className="h-10 w-80 bg-neutral-800/90" />
              <Skeleton className="h-12 w-full max-w-2xl bg-neutral-900/60" />
            </div>

            <div className="flex items-center gap-6 border-b border-border/60 pb-2.5">
              <Skeleton className="h-3 w-16 bg-neutral-800/80" />
              <Skeleton className="h-3 w-14 bg-neutral-800/60" />
              <Skeleton className="h-3 w-16 bg-neutral-800/60" />
              <Skeleton className="h-3 w-20 bg-neutral-800/60 ml-auto" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Skeleton className="h-28 w-full bg-neutral-900/70" />
              <Skeleton className="h-28 w-full bg-neutral-900/70" />
            </div>
            <Skeleton className="h-44 w-full bg-neutral-900/70" />
          </div>
        </div>
      </main>
    </div>
  );
}
