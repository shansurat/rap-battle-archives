"use client";

import { useState, useEffect, useRef, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArchiveEmptyState,
  ArchivePosterTooltipProvider,
  ArchiveResultsRegion,
  ArchiveScrollFooter,
} from "@/components/archive";
import {
  EMCEES_VIEW_COOKIE,
  parseEmceeViewMode,
  writeViewModeCookie,
} from "@/lib/utils/archive-view-cookie";
import { cn } from "@/lib/utils";
import { EmceeCard } from "./emcee-card";
import { EmceeCardAvatar } from "./emcee-card-avatar";
import { EmceeCardCompact } from "./emcee-card-compact";
import { loadMoreEmcees } from "./actions";
import { EmceeFilterToolbar, type EmceeViewMode } from "./emcee-filter-toolbar";
import { isWinLossSort, resolveEmceeWinLossRecord } from "./filter-emcees";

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
  soloWinLoss = false,
  initialViewMode,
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
  initialViewMode?: EmceeViewMode;
}) {
  const router = useRouter();
  const [emcees, setEmcees] = useState<any[]>(initialEmcees);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialEmcees.length < totalCount);
  const [viewMode, setViewMode] = useState<EmceeViewMode>(
    initialViewMode ?? "standard"
  );
  const [localShowWinLoss, setLocalShowWinLoss] = useState<boolean>(showWinLoss);
  const [localSoloWinLoss, setLocalSoloWinLoss] = useState<boolean>(soloWinLoss);
  const [isPending, startTransition] = useTransition();

  // Restore user's preferred view mode & display switches from localStorage (and sync cookie for SSR skeletons)
  useEffect(() => {
    try {
      if (initialViewMode) {
        window.localStorage.setItem("emcees.viewMode", initialViewMode);
      } else {
        const savedView = parseEmceeViewMode(
          window.localStorage.getItem("emcees.viewMode")
        );
        if (savedView) {
          setViewMode(savedView);
          writeViewModeCookie(EMCEES_VIEW_COOKIE, savedView);
        }
      }

      if (!showWinLoss) {
        const savedWinLoss = window.localStorage.getItem("emcees.showWinLoss");
        if (savedWinLoss === "true") {
          setLocalShowWinLoss(true);
        }
      }
      if (!soloWinLoss) {
        const savedSolo = window.localStorage.getItem("emcees.soloWinLoss");
        if (savedSolo === "true") {
          setLocalSoloWinLoss(true);
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, [initialViewMode, showWinLoss, soloWinLoss]);

  useEffect(() => {
    setLocalSoloWinLoss(soloWinLoss);
  }, [soloWinLoss]);

  const handleViewModeChange = (mode: EmceeViewMode) => {
    setViewMode(mode);
    writeViewModeCookie(EMCEES_VIEW_COOKIE, mode);
    try {
      window.localStorage.setItem("emcees.viewMode", mode);
    } catch {
      // Ignore storage access errors
    }
  };

  useEffect(() => {
    setEmcees(initialEmcees);
    setPage(1);
    setHasMore(initialEmcees.length < totalCount);
  }, [
    initialEmcees,
    totalCount,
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
    soloWinLoss,
  ]);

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
        avatarless,
        zeroBattles,
        nonTournament,
        nonWinners,
        soloWinLoss: localSoloWinLoss ? "true" : "false",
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
  }, [
    page,
    loading,
    hasMore,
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
    localSoloWinLoss,
    totalCount,
  ]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          fetchMore();
        }
      },
      { threshold: 0.1, rootMargin: "200px" }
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
      const wl = "showWinLoss" in params ? params.showWinLoss : localShowWinLoss;
      const swl = "soloWinLoss" in params ? params.soloWinLoss : localSoloWinLoss;

      if (c && c !== "any") search.set("crew", c);
      if (r && r !== "any") search.set("region", r);
      if (b && b !== "any") search.set("battleRange", b);
      if (a && a !== "show") search.set("avatarless", a);
      if (z && z !== "show") search.set("zeroBattles", z);
      if (nt && nt !== "show") search.set("nonTournament", nt);
      if (nw && nw !== "show") search.set("nonWinners", nw);
      if (wl) search.set("showWinLoss", "true");
      if (swl) search.set("soloWinLoss", "true");

      const qs = search.toString();
      return qs ? `?${qs}` : "";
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
      localShowWinLoss,
      localSoloWinLoss,
    ]
  );

  const handleShowWinLossChange = useCallback(
    (checked: boolean) => {
      setLocalShowWinLoss(checked);
      try {
        window.localStorage.setItem("emcees.showWinLoss", String(checked));
      } catch {
        // Ignore storage access errors
      }
      try {
        const nextUrl = `/emcees/all${buildQuery({ showWinLoss: checked })}`;
        window.history.replaceState(null, "", nextUrl);
      } catch {
        // Ignore history errors
      }
    },
    [buildQuery]
  );

  const handleSoloWinLossChange = useCallback(
    (checked: boolean) => {
      setLocalSoloWinLoss(checked);
      try {
        window.localStorage.setItem("emcees.soloWinLoss", String(checked));
      } catch {
        // Ignore storage access errors
      }

      if (isWinLossSort(sortBy)) {
        startTransition(() => {
          router.push(
            `/emcees/all${buildQuery({ page: 1, soloWinLoss: checked })}`,
            { scroll: false }
          );
        });
      } else {
        try {
          const nextUrl = `/emcees/all${buildQuery({ soloWinLoss: checked })}`;
          window.history.replaceState(null, "", nextUrl);
        } catch {
          // Ignore history errors
        }
      }
    },
    [buildQuery, router, sortBy]
  );

  const hasActiveFilters = Boolean(
    searchQuery ||
      crew !== "any" ||
      region !== "any" ||
      battleRange !== "any" ||
      avatarless !== "show" ||
      zeroBattles !== "show" ||
      nonTournament !== "show" ||
      nonWinners !== "show"
  );

  return (
    <div className="flex flex-col w-full">
      <EmceeFilterToolbar
        displayedCount={emcees.length}
        totalCount={totalCount}
        isPending={isPending}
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
        showWinLoss={localShowWinLoss}
        soloWinLoss={localSoloWinLoss}
        onShowWinLossChange={handleShowWinLossChange}
        onSoloWinLossChange={handleSoloWinLossChange}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        buildQuery={buildQuery}
        startTransition={startTransition}
      />

      <ArchiveResultsRegion isPending={isPending} testId="emcees-results-region">
        {emcees.length === 0 ? (
          <ArchiveEmptyState
            entityPlural="emcees"
            onReset={
              hasActiveFilters
                ? () =>
                    startTransition(() => {
                      router.push("/emcees/all", { scroll: false });
                    })
                : undefined
            }
          />
        ) : viewMode === "avatars" ? (
          <ArchivePosterTooltipProvider>
            <div
              data-testid="emcees-grid-container"
              className="grid items-start grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2 sm:gap-2.5"
            >
              {emcees.map((rawEmcee) => {
                const emcee = resolveEmceeWinLossRecord(
                  rawEmcee,
                  localSoloWinLoss
                );
                return (
                  <EmceeCardAvatar
                    key={emcee.id}
                    emcee={emcee}
                    showWinLoss={localShowWinLoss}
                    sortBy={sortBy}
                  />
                );
              })}
            </div>
          </ArchivePosterTooltipProvider>
        ) : (
          <div
            data-testid="emcees-grid-container"
            className={cn(
              "grid items-start",
              viewMode === "standard"
                ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6"
                : "grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4"
            )}
          >
            {emcees.map((rawEmcee) => {
              const emcee = resolveEmceeWinLossRecord(rawEmcee, localSoloWinLoss);
              return viewMode === "standard" ? (
                <EmceeCard
                  key={emcee.id}
                  emcee={emcee}
                  showWinLoss={localShowWinLoss}
                  sortBy={sortBy}
                />
              ) : (
                <EmceeCardCompact
                  key={emcee.id}
                  emcee={emcee}
                  showWinLoss={localShowWinLoss}
                  sortBy={sortBy}
                />
              );
            })}
          </div>
        )}

        <ArchiveScrollFooter
          observerRef={observerTarget}
          hasMore={hasMore}
          loading={loading}
          itemCount={emcees.length}
          entityPlural="emcees"
        />
      </ArchiveResultsRegion>
    </div>
  );
}
