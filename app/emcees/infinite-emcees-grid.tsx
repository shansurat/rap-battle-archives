"use client";

import { useState, useEffect, useRef, useCallback, useTransition } from "react";
import { EmceeCard } from "./emcee-card";
import { EmceeCardCompact } from "./emcee-card-compact";
import { loadMoreEmcees } from "./actions";
import { cn } from "@/lib/utils";
import { Activity } from "@/components/ui/icons";
import { useRouter } from "next/navigation";
import { EmceeFilterToolbar } from "./emcee-filter-toolbar";
import { EmceeAccuracyBanner } from "./emcee-accuracy-banner";

export function InfiniteEmceesGrid({
  initialEmcees,
  totalCount,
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
  winLossAccuracy,
  missingRecords,
  missingBattles = [],
  soloWinLoss = false,
}: {
  initialEmcees: any[];
  totalCount: number;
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
  winLossAccuracy?: string;
  missingRecords?: number;
  missingBattles?: string[];
}) {
  const router = useRouter();
  const [emcees, setEmcees] = useState<any[]>(initialEmcees);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialEmcees.length < totalCount);
  const [viewMode, setViewMode] = useState<"standard" | "compact">("standard");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setViewMode("compact");
    }
  }, []);

  useEffect(() => {
    setEmcees(initialEmcees);
    setPage(1);
    setHasMore(initialEmcees.length < totalCount);
  }, [initialEmcees, totalCount, searchQuery, sortBy, sortOrder, crew, region, battleRange]);

  const observerTarget = useRef<HTMLDivElement>(null);

  const fetchMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const nextPage = page + 1;
      const res = await loadMoreEmcees({
        page: nextPage,
        searchQuery,
        sortBy,
        sortOrder,
        crew,
        region,
        battleRange,
      });
      if (res.emcees.length === 0) {
        setHasMore(false);
      } else {
        setEmcees((prev) => {
          const next = [...prev, ...res.emcees];
          setHasMore(next.length < totalCount);
          return next;
        });
        setPage(nextPage);
      }
    } catch (error) {
      console.error("Failed to load more emcees:", error);
    } finally {
      setLoading(false);
    }
  }, [page, loading, hasMore, searchQuery, sortBy, sortOrder, crew, region, battleRange, totalCount]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          fetchMore();
        }
      },
      { threshold: 0.1 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [fetchMore]);

  const buildQuery = useCallback(
    (params: Record<string, any>) => {
      const search = new URLSearchParams();

      const q = "q" in params ? params.q : searchQuery;
      const sBy = "sortBy" in params ? params.sortBy : sortBy;
      const sOrder = "sortOrder" in params ? params.sortOrder : sortOrder;

      if (q) search.set("q", q);
      if (sBy && sBy !== "name") search.set("sortBy", sBy);
      if (sOrder && sOrder !== "asc") search.set("sortOrder", sOrder);

      const c = "crew" in params ? params.crew : crew;
      const r = "region" in params ? params.region : region;
      const b = "battleRange" in params ? params.battleRange : battleRange;
      const a = "avatarless" in params ? params.avatarless : avatarless;
      const z = "zeroBattles" in params ? params.zeroBattles : zeroBattles;
      const nt = "nonTournament" in params ? params.nonTournament : nonTournament;
      const nw = "nonWinners" in params ? params.nonWinners : nonWinners;
      const wl = "showWinLoss" in params ? params.showWinLoss : showWinLoss;
      const swl = "soloWinLoss" in params ? params.soloWinLoss : soloWinLoss;

      if (c && c !== "any") search.set("crew", c);
      if (r && r !== "any") search.set("region", r);
      if (b && b !== "any") search.set("battleRange", b);
      if (a && a !== "show") search.set("avatarless", a);
      if (z && z !== "show") search.set("zeroBattles", z);
      if (nt && nt !== "show") search.set("nonTournament", nt);
      if (nw && nw !== "show") search.set("nonWinners", nw);
      if (wl) search.set("showWinLoss", "true");
      if (swl) search.set("soloWinLoss", "true");

      return `?${search.toString()}`;
    },
    [
      searchQuery,
      sortBy,
      sortOrder,
      crew,
      region,
      battleRange,
      avatarless,
      zeroBattles,
      nonTournament,
      nonWinners,
      showWinLoss,
      soloWinLoss,
    ]
  );

  return (
    <div className="flex flex-col gap-8">
      <EmceeFilterToolbar
        displayedCount={emcees.length}
        totalCount={totalCount}
        isPending={isPending}
        loading={loading}
        searchQuery={searchQuery}
        sortBy={sortBy}
        sortOrder={sortOrder}
        crew={crew}
        region={region}
        battleRange={battleRange}
        availableCrews={availableCrews}
        availableRegions={availableRegions}
        avatarless={avatarless}
        zeroBattles={zeroBattles}
        nonTournament={nonTournament}
        nonWinners={nonWinners}
        showWinLoss={showWinLoss}
        soloWinLoss={soloWinLoss}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        buildQuery={buildQuery}
        startTransition={startTransition}
      />

      <EmceeAccuracyBanner
        showWinLoss={showWinLoss}
        sortBy={sortBy}
        winLossAccuracy={winLossAccuracy}
        missingRecords={missingRecords}
        missingBattles={missingBattles}
      />

      {/* Grid */}
      <div
        className={cn(
          "grid gap-4 sm:gap-6",
          viewMode === "standard"
            ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
            : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
        )}
      >
        {emcees.map((emcee) =>
          viewMode === "standard" ? (
            <EmceeCard key={emcee.id} emcee={emcee} showWinLoss={showWinLoss} />
          ) : (
            <EmceeCardCompact key={emcee.id} emcee={emcee} showWinLoss={showWinLoss} />
          )
        )}
      </div>

      {/* States */}
      {emcees.length === 0 && !loading && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-none bg-card flex items-center justify-center mb-4">
            <Activity className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-xl font-bold text-foreground mb-2 uppercase tracking-tight">
            No emcees found
          </h3>
          <p className="text-muted-foreground text-sm max-w-xs">
            Try adjusting your filters or search query to find who you&apos;re looking for.
          </p>
          <button
            onClick={() => router.push("/emcees/all")}
            className="mt-6 px-6 py-2 bg-foreground text-background text-xs font-bold uppercase tracking-widest rounded-none hover:bg-primary hover:text-primary-foreground transition-colors"
          >
            Reset All Filters
          </button>
        </div>
      )}

      <div ref={observerTarget} className="h-20 flex items-center justify-center">
        {loading && (
          <div className="flex flex-col items-center gap-2">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-none animate-spin" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
              Loading
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
