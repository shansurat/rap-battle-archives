import { Skeleton } from "@/components/ui/skeleton";

export default function EventLoading() {
  return (
    <div
      data-testid="event-detail-skeleton"
      aria-busy="true"
      aria-label="Loading event details"
      className="flex flex-col min-h-[100dvh] bg-background"
    >
      {/* Backdrop Placeholder */}
      <div className="relative md:absolute inset-x-0 top-0 z-0 w-full bg-neutral-950 h-[220px] md:h-[520px] overflow-hidden">
        <div className="w-full h-full bg-neutral-900/35 animate-pulse" />
        <div className="absolute inset-x-0 bottom-0 h-[120px] md:h-[220px] bg-gradient-to-t from-background to-transparent" />
      </div>

      <main className="w-full max-w-7xl mx-auto px-4 sm:px-8 relative z-10 pb-16 -mt-[40px] md:mt-0 md:pt-[340px]">
        {/* Mobile Skeleton */}
        <div className="flex flex-col md:hidden gap-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 flex flex-col gap-2.5">
              <Skeleton className="h-5 w-24 bg-neutral-800/70" />
              <Skeleton className="h-7 w-44 bg-neutral-800/90" />
              <Skeleton className="h-3 w-36 bg-neutral-800/50" />
            </div>
            <Skeleton className="w-[100px] aspect-[3/4] shrink-0 bg-neutral-900" />
          </div>
          <Skeleton className="h-12 w-full bg-neutral-900/70" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-14 w-full bg-neutral-900/70" />
            <Skeleton className="h-14 w-full bg-neutral-900/70" />
            <Skeleton className="h-14 w-full bg-neutral-900/70" />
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
          </div>

          <div className="flex-1 flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <Skeleton className="h-6 w-28 bg-neutral-800/70" />
              <Skeleton className="h-10 w-72 bg-neutral-800/90" />
              <Skeleton className="h-4 w-52 bg-neutral-800/60" />
              <Skeleton className="h-12 w-full max-w-2xl bg-neutral-900/60 mt-2" />
            </div>

            <div className="flex items-center gap-6 border-b border-border/60 pb-2.5">
              <Skeleton className="h-3 w-20 bg-neutral-800/80" />
              <Skeleton className="h-3 w-16 bg-neutral-800/60" />
              <Skeleton className="h-3 w-14 bg-neutral-800/60" />
              <Skeleton className="h-3 w-20 bg-neutral-800/60 ml-auto" />
            </div>

            <div className="flex flex-col gap-2">
              <Skeleton className="h-14 w-full bg-neutral-900/70" />
              <Skeleton className="h-14 w-full bg-neutral-900/70" />
              <Skeleton className="h-14 w-full bg-neutral-900/70" />
              <Skeleton className="h-14 w-full bg-neutral-900/70" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
