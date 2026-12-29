"use client";

import { Fragment, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  MapPin,
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { EventBackdrop } from "./components/EventBackdrop";
import { EventDossierPanel, EventPosterFrame } from "./components/EventSidebar";
import { EventTabs, type EventTabItem } from "./components/EventTabs";
import { BattleCardTab } from "./components/BattleCardTab";
import { LineupTab } from "./components/LineupTab";
import { EventStatsTab } from "./components/EventStatsTab";
import { EventPostersTab } from "./components/EventPostersTab";
import { EventSeriesTab } from "./components/EventSeriesTab";
import { EventIntelTab } from "./components/EventIntelTab";
import {
  buildNaturalEventSynopsis,
  hasEventStatsTabContent,
} from "./stats";
import type { EventPagePayload } from "./types";

export function EventContent({ data }: { data: EventPagePayload }) {
  const {
    event,
    battles,
    seriesEditions,
    prevEdition,
    nextEdition,
    currentEditionNumber,
    stats,
    heroBackdropUrl,
    heroBackdropFallbackUrl,
    heroBackdropIsPortrait,
  } = data;

  const [activeTab, setActiveTab] = useState("card");
  const [showResults, setShowResults] = useState(true);
  const [isDescExpanded, setIsDescExpanded] = useState(false);

  const hasTournamentFinals = stats.tournaments.some((t) => t.hasFinals);
  const hasLineupTab =
    stats.roster.length > 0 ||
    stats.judges.length > 0 ||
    stats.hosts.length > 0;
  const hasStatsTab = useMemo(() => hasEventStatsTabContent(stats), [stats]);
  const hasPostersTab = stats.posters.length > 0;
  const hasSeriesTab = seriesEditions.length >= 2;

  const tabs: EventTabItem[] = useMemo(() => {
    return [
      {
        id: "card",
        label: "Battle Card",
        count: battles.length > 0 ? battles.length : undefined,
      },
      ...(hasLineupTab
        ? [
            {
              id: "lineup",
              label: "Lineup",
              count: stats.uniqueEmceesCount || undefined,
            },
          ]
        : []),
      ...(hasStatsTab ? [{ id: "stats", label: "Stats" }] : []),
      ...(hasPostersTab
        ? [{ id: "posters", label: "Posters", count: stats.posters.length }]
        : []),
      ...(hasSeriesTab
        ? [{ id: "series", label: "Series", count: seriesEditions.length }]
        : []),
      { id: "intel", label: "Full Details" },
    ];
  }, [
    battles.length,
    hasLineupTab,
    stats.uniqueEmceesCount,
    hasStatsTab,
    hasPostersTab,
    stats.posters.length,
    hasSeriesTab,
    seriesEditions.length,
  ]);

  const descriptionParagraphs = useMemo(() => {
    if (!event.description) return [];
    return event.description
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [event.description]);

  const fallbackSynopsis = useMemo(
    () => buildNaturalEventSynopsis(event, stats),
    [event, stats]
  );

  const hasExpandableDescription =
    descriptionParagraphs.length > 1 ||
    (descriptionParagraphs[0]?.length ?? 0) > 220;
  const visibleDescriptionParagraphs =
    descriptionParagraphs.length > 0
      ? isDescExpanded
        ? descriptionParagraphs
        : [descriptionParagraphs[0]]
      : [fallbackSynopsis];

  const locationSummary = [event.venueName, event.city]
    .filter(Boolean)
    .join(", ");

  const organizerChipsChunk = (className?: string) =>
    event.organizers.length > 0 || event.division ? (
      <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
        {event.organizers.map((org, idx) => (
          <Fragment key={org.id}>
            {idx > 0 && (
              <span
                aria-hidden="true"
                className="text-[11px] font-black text-muted-foreground/60 px-0.5"
              >
                ×
              </span>
            )}
            {org.slug ? (
              <Link
                href={`/league/${org.slug}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-border/60 bg-card/60 hover:bg-card hover:border-foreground/40 text-[10px] font-bold uppercase tracking-widest text-foreground transition-colors rounded-none"
              >
                {org.logoUrl && (
                  <span className="relative w-3.5 h-3.5 shrink-0 overflow-hidden">
                    <Image
                      src={org.logoUrl}
                      alt={org.name}
                      fill
                      sizes="14px"
                      className="object-contain"
                    />
                  </span>
                )}
                <span>{org.name}</span>
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-border/60 bg-card/60 text-[10px] font-bold uppercase tracking-widest text-foreground rounded-none">
                <span>{org.name}</span>
              </span>
            )}
          </Fragment>
        ))}

        {event.division && (
          <span className="px-2 py-1 border border-border/40 bg-muted/35 text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground rounded-none">
            {event.division.name}
          </span>
        )}
      </div>
    ) : null;

  const seriesNavChunk =
    hasSeriesTab && (
      <div
        data-testid="event-series-nav"
        className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground"
      >
        <button
          type="button"
          onClick={() => setActiveTab("series")}
          className="font-mono uppercase tracking-wider text-[10px] text-foreground/85 hover:text-white border-b border-border hover:border-foreground transition-colors"
        >
          {currentEditionNumber
            ? `Edition ${currentEditionNumber} of ${seriesEditions.length}`
            : `${seriesEditions.length} Editions`}
          {event.seriesName ? ` · ${event.seriesName}` : ""}
        </button>

        {(prevEdition || nextEdition) && (
          <div className="flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-wider">
            {prevEdition && (
              <Link
                href={`/event/${prevEdition.slug}`}
                className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft aria-hidden="true" className="w-3 h-3" />
                <span>{prevEdition.eventName}</span>
              </Link>
            )}
            {prevEdition && nextEdition && (
              <span aria-hidden="true" className="text-border">
                |
              </span>
            )}
            {nextEdition && (
              <Link
                href={`/event/${nextEdition.slug}`}
                className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
              >
                <span>{nextEdition.eventName}</span>
                <ArrowRight aria-hidden="true" className="w-3 h-3" />
              </Link>
            )}
          </div>
        )}
      </div>
    );

  const childDaySwitcherChunk =
    event.isChildDay && event.parentEvent ? (
      <div
        data-testid="event-child-day-switcher"
        className="mt-3.5 flex flex-wrap items-center gap-1.5 border border-border/50 bg-card/40 px-3 py-2 rounded-none"
      >
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mr-1">
          Part of{" "}
          <Link
            href={`/event/${event.parentEvent.slug}`}
            className="text-foreground hover:underline underline-offset-4"
          >
            {event.parentEvent.eventName}
          </Link>
        </span>

        <div className="flex flex-wrap items-center gap-1">
          <Link
            href={`/event/${event.parentEvent.slug}`}
            className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border border-border/60 bg-card/50 text-muted-foreground hover:text-foreground hover:border-foreground/40 rounded-none transition-colors"
          >
            All Days
          </Link>
          {event.siblingDays.map((day) => {
            const isCurrentDay = day.id === event.id;
            return (
              <Link
                key={day.id}
                href={`/event/${day.slug}`}
                aria-current={isCurrentDay ? "page" : undefined}
                className={cn(
                  "px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border rounded-none transition-colors",
                  isCurrentDay
                    ? "bg-foreground text-background border-foreground"
                    : "bg-card/50 text-muted-foreground border-border/60 hover:text-foreground hover:border-foreground/40"
                )}
              >
                {day.shortLabel}
              </Link>
            );
          })}
        </div>
      </div>
    ) : null;

  const upcomingBannerChunk = event.isUpcoming ? (
    <div
      data-testid="event-upcoming-banner"
      className="mt-4 border border-amber-500/35 bg-amber-500/[0.06] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 rounded-none"
    >
      <div className="flex items-center gap-2 text-xs">
        <Calendar
          aria-hidden="true"
          className="w-3.5 h-3.5 text-amber-400 shrink-0"
        />
        <span className="font-black uppercase tracking-widest text-[10px] text-amber-400">
          Upcoming Event
        </span>
        {event.daysUntilEvent !== null && (
          <span className="text-foreground/90 font-mono text-[11px] tabular-nums">
            ·{" "}
            {event.daysUntilEvent === 1
              ? "Tomorrow"
              : `In ${event.daysUntilEvent} days`}
          </span>
        )}
      </div>
      {stats.totalBattles > 0 && (
        <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground tabular-nums">
          {stats.totalBattles}{" "}
          {stats.totalBattles === 1 ? "matchup" : "matchups"} announced
        </span>
      )}
    </div>
  ) : null;

  const descriptionBlockChunk = (className: string) => (
    <div data-testid="event-hero-description" className={className}>
      <div
        className={cn(
          "space-y-3",
          hasExpandableDescription && !isDescExpanded && "line-clamp-3"
        )}
      >
        {visibleDescriptionParagraphs.map((paragraph, idx) => (
          <p key={idx}>{paragraph}</p>
        ))}
      </div>
      {hasExpandableDescription && (
        <button
          type="button"
          onClick={() => setIsDescExpanded((prev) => !prev)}
          className="mt-2 text-[10px] font-bold uppercase tracking-widest text-foreground/80 hover:text-foreground border-b border-border hover:border-foreground transition-colors"
        >
          {isDescExpanded ? "Show less" : "Read more"}
        </button>
      )}
    </div>
  );

  const tabsAreaChunk = (
    <>
      <EventTabs
        tabs={tabs}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
      />
      <div className="transition-all duration-300 ease-in-out">
        {activeTab === "card" && (
          <BattleCardTab
            event={event}
            battles={battles}
            stats={stats}
            showResults={showResults}
            onToggleResults={() => setShowResults((prev) => !prev)}
          />
        )}
        {activeTab === "lineup" && (
          <LineupTab
            roster={stats.roster}
            judges={stats.judges}
            hosts={stats.hosts}
            showResults={showResults}
          />
        )}
        {activeTab === "stats" && (
          <EventStatsTab
            event={event}
            stats={stats}
            showResults={showResults}
          />
        )}
        {activeTab === "posters" && (
          <EventPostersTab
            posters={stats.posters}
            eventName={event.eventName}
          />
        )}
        {activeTab === "series" && (
          <EventSeriesTab
            seriesName={event.seriesName}
            editions={seriesEditions}
          />
        )}
        {activeTab === "intel" && (
          <EventIntelTab
            event={event}
            stats={stats}
            seriesEditions={seriesEditions}
            currentEditionNumber={currentEditionNumber}
          />
        )}
      </div>
    </>
  );

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background">
      <EventBackdrop
        heroBackdropUrl={heroBackdropUrl}
        heroBackdropFallbackUrl={heroBackdropFallbackUrl}
        isPortraitFallback={heroBackdropIsPortrait}
      />

      <main
        className={cn(
          "w-full max-w-7xl mx-auto px-4 sm:px-8 relative z-10 pb-16 transition-all duration-300",
          heroBackdropUrl ? "-mt-[40px] md:mt-0 md:pt-[340px]" : "pt-6 md:pt-28"
        )}
      >
        {/* Mobile Layout */}
        <div className="flex flex-col md:hidden relative z-20">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0 flex flex-col gap-2">
              {organizerChipsChunk()}
              <div>
                <h1 className="text-2xl font-black text-foreground tracking-tighter drop-shadow-md leading-[1.1]">
                  {event.eventName}
                </h1>
                {(event.formattedDate || locationSummary) && (
                  <div className="mt-1.5 text-muted-foreground/85 text-[10px] font-bold tracking-[0.14em] uppercase">
                    {[event.formattedDate, locationSummary]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                )}
              </div>
            </div>

            <div className="w-[100px] shrink-0 z-20">
              <EventPosterFrame
                event={event}
                posters={stats.posters}
                hasTournamentFinals={hasTournamentFinals}
              />
            </div>
          </div>

          {seriesNavChunk}
          {childDaySwitcherChunk}
          {upcomingBannerChunk}

          {descriptionBlockChunk(
            "mt-5 text-[13px] text-muted-foreground/90 leading-relaxed"
          )}

          <div className="mt-6 -mx-4 sm:-mx-8">{tabsAreaChunk}</div>

          <div className="mt-8 border-t border-border/40 pt-6 flex flex-col gap-3">
            <EventDossierPanel
              event={event}
              stats={stats}
              hasLineupTab={hasLineupTab}
              hasStatsTab={hasStatsTab}
              onNavigateTab={setActiveTab}
            />
          </div>
        </div>

        {/* Desktop 2-Column Editorial Layout */}
        <div className="hidden md:flex flex-row gap-6 lg:gap-8">
          <aside
            data-testid="event-desktop-sidebar"
            className="w-[230px] shrink-0 flex flex-col md:sticky md:top-24 self-start animate-in fade-in duration-300"
          >
            <EventPosterFrame
              event={event}
              posters={stats.posters}
              hasTournamentFinals={hasTournamentFinals}
            />
            <EventDossierPanel
              event={event}
              stats={stats}
              hasLineupTab={hasLineupTab}
              hasStatsTab={hasStatsTab}
              onNavigateTab={setActiveTab}
              className="mt-3"
            />
          </aside>

          <div className="flex-1 min-w-0 flex flex-col z-10">
            <header className="mb-5">
              {organizerChipsChunk("mb-3")}

              <div className="leading-[1.35]">
                <h1 className="inline text-3xl lg:text-4xl font-black text-foreground tracking-tighter drop-shadow-md mr-3">
                  {event.eventName}
                </h1>

                {event.formattedDate && (
                  <span className="inline-block text-sm lg:text-base font-normal text-muted-foreground border-b border-border align-baseline tabular-nums">
                    {event.formattedDate}
                  </span>
                )}
              </div>

              {locationSummary && (
                <p className="mt-2 text-xs sm:text-sm text-muted-foreground inline-flex items-center gap-1.5">
                  <MapPin
                    aria-hidden="true"
                    className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0"
                  />
                  <span>{locationSummary}</span>
                </p>
              )}

              {seriesNavChunk}
              {childDaySwitcherChunk}
              {upcomingBannerChunk}
            </header>

            {descriptionBlockChunk(
              "text-sm lg:text-[15px] text-muted-foreground leading-relaxed max-w-3xl mb-8"
            )}

            {tabsAreaChunk}
          </div>
        </div>
      </main>
    </div>
  );
}
