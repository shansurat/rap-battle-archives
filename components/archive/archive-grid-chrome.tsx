"use client";

import type { ReactNode, RefObject } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

export interface ArchiveResultsRegionProps {
  isPending: boolean;
  testId?: string;
  children: ReactNode;
}

export function ArchiveResultsRegion({
  isPending,
  testId = "archive-results-region",
  children,
}: ArchiveResultsRegionProps) {
  return (
    <div
      data-testid={testId}
      aria-busy={isPending}
      className={cn(
        "w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 transition-opacity duration-150",
        isPending && "opacity-40 pointer-events-none"
      )}
    >
      {children}
    </div>
  );
}

export interface ArchiveScrollFooterProps {
  observerRef: RefObject<HTMLDivElement | null>;
  hasMore: boolean;
  loading: boolean;
  itemCount: number;
  entityPlural: string;
}

export function ArchiveScrollFooter({
  observerRef,
  hasMore,
  loading,
  itemCount,
  entityPlural,
}: ArchiveScrollFooterProps) {
  const capitalized =
    entityPlural.charAt(0).toUpperCase() + entityPlural.slice(1);

  return (
    <>
      {hasMore && (
        <div ref={observerRef} className="flex items-center justify-center py-10">
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground animate-pulse">
            {loading
              ? `Loading more ${entityPlural}...`
              : `Loading ${entityPlural}...`}
          </span>
        </div>
      )}

      {!hasMore && itemCount > 0 && (
        <div className="flex items-center justify-center py-12 border-t border-border mt-4">
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            End of {capitalized}
          </span>
        </div>
      )}
    </>
  );
}

export interface ArchiveEmptyStateProps {
  entityPlural: string;
  onReset?: () => void;
  resetLabel?: string;
}

export function ArchiveEmptyState({
  entityPlural,
  onReset,
  resetLabel = "Reset Filters",
}: ArchiveEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-24 mt-4">
      <div className="relative w-80 sm:w-[480px] aspect-video rounded-none overflow-hidden opacity-90 mb-6 pointer-events-none">
        <Image
          src="/images/placeholders/zero-results.jpeg"
          alt="No results"
          fill
          className="object-cover"
        />
      </div>
      <p className="text-base text-muted-foreground tracking-wide font-medium">
        0 {entityPlural} found :(
      </p>
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="mt-6 px-5 py-2 border border-border bg-card text-foreground text-[10px] font-bold uppercase tracking-widest rounded-none hover:bg-accent hover:text-accent-foreground transition-colors"
        >
          {resetLabel}
        </button>
      )}
    </div>
  );
}
