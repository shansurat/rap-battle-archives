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
  BATTLES_VIEW_COOKIE,
  parseBattleViewMode,
  writeViewModeCookie,
} from "@/lib/utils/archive-view-cookie";
import { BattleCardCompact } from "./battle-card-compact";
import { BattleCardPoster } from "./battle-card-poster";
import { loadMoreBattles } from "./actions";
import { BattleFilterToolbar, type BattleViewMode } from "./battle-filter-toolbar";

// Assign participant letters: a, b, c, ...
function getParticipantLetter(idx: number) {
  return String.fromCharCode(97 + idx); // 97 = 'a'
}

export function InfiniteBattlesGrid({
  initialBattles,
  totalCount,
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
  initialViewMode,
}: {
  initialBattles: any[];
  totalCount: number;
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
  initialViewMode?: BattleViewMode;
}) {
  const router = useRouter();
  const [battles, setBattles] = useState<any[]>(initialBattles);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialBattles.length < totalCount);
  const [viewMode, setViewMode] = useState<BattleViewMode>(
    initialViewMode ?? "compact"
  );
  const [localFadeUnreleased, setLocalFadeUnreleased] = useState<boolean>(fadeUnreleased);
  const [localUseCoverImage, setLocalUseCoverImage] = useState<boolean>(useCoverImage);
  const [isPending, startTransition] = useTransition();

  // Restore user's preferred view mode & display switches from localStorage (and sync cookie for SSR skeletons)
  useEffect(() => {
    try {
      if (initialViewMode) {
        window.localStorage.setItem("battles.viewMode", initialViewMode);
      } else {
        const saved = window.localStorage.getItem("battles.viewMode");
        const parsed = parseBattleViewMode(saved);
        if (parsed) {
          setViewMode(parsed);
          if (saved === "standard") {
            window.localStorage.setItem("battles.viewMode", parsed);
          }
          writeViewModeCookie(BATTLES_VIEW_COOKIE, parsed);
        }
      }

      if (!fadeUnreleased) {
        const savedFade = window.localStorage.getItem("battles.fadeUnreleased");
        if (savedFade === "true") {
          setLocalFadeUnreleased(true);
        }
      }
      if (!useCoverImage) {
        const savedCover = window.localStorage.getItem("battles.useCoverImage");
        if (savedCover === "true") {
          setLocalUseCoverImage(true);
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, [initialViewMode, fadeUnreleased, useCoverImage]);

  const handleViewModeChange = (mode: BattleViewMode) => {
    setViewMode(mode);
    writeViewModeCookie(BATTLES_VIEW_COOKIE, mode);
    try {
      window.localStorage.setItem("battles.viewMode", mode);
    } catch {
      // Ignore storage access errors
    }
  };

  useEffect(() => {
    setBattles(initialBattles);
    setPage(1);
    setHasMore(initialBattles.length < totalCount);
  }, [
    initialBattles,
    totalCount,
    searchQuery,
    sortBy,
    sortOrder,
    year,
    format,
    type,
    league,
    promo,
    judged,
    tournament,
    unreleased,
    upcoming,
  ]);

  const observerTarget = useRef<HTMLDivElement>(null);

  const fetchMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const nextPage = page + 1;
      const res = await loadMoreBattles({
        page: nextPage,
        searchQuery,
        sortBy,
        sortOrder,
        year,
        format,
        type,
        league,
        promo,
        judged,
        tournament,
        unreleased,
        upcoming,
      });
      if (res.battles.length === 0) {
        setHasMore(false);
      } else {
        setBattles((prev) => [...prev, ...res.battles]);
        setPage(nextPage);
        setHasMore(battles.length + res.battles.length < totalCount);
      }
    } catch (error) {
      console.error("Failed to load more battles:", error);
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
    year,
    format,
    type,
    league,
    promo,
    judged,
    tournament,
    unreleased,
    upcoming,
    battles.length,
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
      const sBy = "sort" in params ? params.sort : sortBy;
      const sOrder = "order" in params ? params.order : sortOrder;

      if (q) search.set("q", q);
      if (sBy && sBy !== "date") search.set("sort", sBy);
      if (sOrder && sOrder !== "desc") search.set("order", sOrder);

      const y = "year" in params ? params.year : year;
      const f = "format" in params ? params.format : format;
      const t = "type" in params ? params.type : type;
      const l = "league" in params ? params.league : league;
      const p = "promo" in params ? params.promo : promo;
      const j = "judged" in params ? params.judged : judged;
      const tm = "tournament" in params ? params.tournament : tournament;
      const ur = "unreleased" in params ? params.unreleased : unreleased;
      const uc = "upcoming" in params ? params.upcoming : upcoming;
      const fu = "fadeUnreleased" in params ? params.fadeUnreleased : localFadeUnreleased;
      const uci = "useCoverImage" in params ? params.useCoverImage : localUseCoverImage;

      if (y && y !== "any") search.set("year", y);
      if (f && f !== "any") search.set("format", f);
      if (t && t !== "any") search.set("type", t);
      if (l && l !== "any") search.set("league", l);
      if (p && p !== "show") search.set("promo", p);
      if (j && j !== "show") search.set("judged", j);
      if (tm && tm !== "show") search.set("tournament", tm);
      if (ur && ur !== "show") search.set("unreleased", ur);
      if (uc && uc !== "show") search.set("upcoming", uc);
      if (fu) search.set("fadeUnreleased", "true");
      if (uci) search.set("useCoverImage", "true");

      const qs = search.toString();
      return qs ? `?${qs}` : "";
    },
    [
      searchQuery,
      sortBy,
      sortOrder,
      year,
      format,
      type,
      league,
      promo,
      judged,
      tournament,
      unreleased,
      upcoming,
      localFadeUnreleased,
      localUseCoverImage,
    ]
  );

  const handleFadeUnreleasedChange = useCallback(
    (checked: boolean) => {
      setLocalFadeUnreleased(checked);
      try {
        window.localStorage.setItem("battles.fadeUnreleased", String(checked));
      } catch {
        // Ignore storage access errors
      }
      try {
        const nextUrl = `/battles/all${buildQuery({ fadeUnreleased: checked })}`;
        window.history.replaceState(null, "", nextUrl);
      } catch {
        // Ignore history errors
      }
    },
    [buildQuery]
  );

  const handleUseCoverImageChange = useCallback(
    (checked: boolean) => {
      setLocalUseCoverImage(checked);
      try {
        window.localStorage.setItem("battles.useCoverImage", String(checked));
      } catch {
        // Ignore storage access errors
      }
      try {
        const nextUrl = `/battles/all${buildQuery({ useCoverImage: checked })}`;
        window.history.replaceState(null, "", nextUrl);
      } catch {
        // Ignore history errors
      }
    },
    [buildQuery]
  );

  const renderBattleGrid = (battlesToRender: any[], title?: string) => {
    if (battlesToRender.length === 0) return null;

    const cards = battlesToRender.map((battle) => {
      const participantsWithLabels = battle.participants.map((p: any, idx: number) => ({
        ...p,
        label: getParticipantLetter(idx),
      }));

      const isUnreleased = !battle.youtubeId;
      const fadeClass =
        localFadeUnreleased && isUnreleased
          ? "opacity-30 grayscale-[0.5] hover:opacity-100 transition-opacity duration-300"
          : "";

      if (viewMode === "poster" || viewMode === "poster-grid") {
        return (
          <div key={battle.id} className={fadeClass}>
            <BattleCardPoster
              battle={battle}
              participantsWithLabels={participantsWithLabels}
              dense={viewMode === "poster-grid"}
            />
          </div>
        );
      }

      return (
        <div key={battle.id} className={fadeClass}>
          <BattleCardCompact
            battle={battle}
            participantsWithLabels={participantsWithLabels}
            useCoverImage={localUseCoverImage}
            dense={viewMode === "grid"}
            dateContext={sortBy === "published" ? "published" : "event"}
            denseMetric={
              sortBy === "views"
                ? "views"
                : sortBy === "published"
                  ? "published"
                  : "event"
            }
          />
        </div>
      );
    });

    return (
      <div className="mb-12 last:mb-0">
        {title && (
          <h3 className="text-xl text-foreground font-sans tracking-[0.2em] mb-6">
            {title}
          </h3>
        )}
        {viewMode === "poster" ? (
          <ArchivePosterTooltipProvider>
            <div
              data-testid="battles-grid-container"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6 items-start"
            >
              {cards}
            </div>
          </ArchivePosterTooltipProvider>
        ) : viewMode === "poster-grid" ? (
          <ArchivePosterTooltipProvider>
            <div
              data-testid="battles-grid-container"
              className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-3 items-start"
            >
              {cards}
            </div>
          </ArchivePosterTooltipProvider>
        ) : viewMode === "grid" ? (
          <div
            data-testid="battles-grid-container"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 items-start"
          >
            {cards}
          </div>
        ) : (
          <div
            data-testid="battles-grid-container"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-start"
          >
            {cards}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col w-full">
      <BattleFilterToolbar
        displayedCount={battles.length}
        totalCount={totalCount}
        isPending={isPending}
        searchQuery={searchQuery}
        sortBy={sortBy}
        sortOrder={sortOrder}
        year={year}
        availableYears={availableYears}
        format={format}
        type={type}
        league={league}
        availableFormats={availableFormats}
        availableTypes={availableTypes}
        availableLeagues={availableLeagues}
        promo={promo}
        judged={judged}
        tournament={tournament}
        unreleased={unreleased}
        upcoming={upcoming}
        fadeUnreleased={localFadeUnreleased}
        useCoverImage={localUseCoverImage}
        onFadeUnreleasedChange={handleFadeUnreleasedChange}
        onUseCoverImageChange={handleUseCoverImageChange}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        buildQuery={buildQuery}
        startTransition={startTransition}
      />

      <ArchiveResultsRegion isPending={isPending} testId="battles-results-region">
        {!battles.length ? (
          <ArchiveEmptyState
            entityPlural="battles"
            onReset={
              searchQuery ||
              year !== "any" ||
              format !== "any" ||
              type !== "any" ||
              league !== "any" ||
              promo !== "show" ||
              judged !== "show" ||
              tournament !== "show" ||
              unreleased !== "show" ||
              upcoming !== "show"
                ? () =>
                    startTransition(() => {
                      router.push("/battles/all", { scroll: false });
                    })
                : undefined
            }
          />
        ) : (
          (() => {
            const shouldSplit = sortBy === "date" && sortOrder === "desc" && year !== "upcoming";
            if (shouldSplit) {
              const nowMs = Date.now();
              const upcomingBattles = battles.filter((b) => b.dateMs && b.dateMs > nowMs);
              const recentBattles = battles.filter((b) => !b.dateMs || b.dateMs <= nowMs);

              return (
                <>
                  {renderBattleGrid(upcomingBattles, "Upcoming Battles")}
                  {renderBattleGrid(recentBattles, "Recent Battles")}
                </>
              );
            }

            return renderBattleGrid(battles);
          })()
        )}

        <ArchiveScrollFooter
          observerRef={observerTarget}
          hasMore={hasMore}
          loading={loading}
          itemCount={battles.length}
          entityPlural="battles"
        />
      </ArchiveResultsRegion>
    </div>
  );
}
