"use client";

import { Fragment, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Maximize } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import {
  ImageLightbox,
  type LightboxItem,
} from "@/components/ui/image-lightbox";
import type {
  EventCardStats,
  EventDetailData,
  EventPosterGalleryItem,
} from "../types";

interface EventPosterFrameProps {
  event: EventDetailData;
  posters: EventPosterGalleryItem[];
  hasTournamentFinals: boolean;
}

export function EventPosterFrame({
  event,
  posters,
  hasTournamentFinals,
}: EventPosterFrameProps) {
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const mainPosterUrl = event.poster?.url || null;
  const fallbackLogoUrl = !mainPosterUrl ? event.logo?.url || null : null;
  const primaryOrgName = event.organizers[0]?.name || null;

  const lightboxItems: LightboxItem[] =
    posters.length > 0
      ? posters.map((p) => ({
          src: p.url,
          alt: p.alt,
          caption: p.caption || event.eventName,
          credit: p.credit,
          sourceUrl: p.sourceUrl,
          isMain: Boolean(p.isMain),
        }))
      : mainPosterUrl
        ? [
            {
              src: mainPosterUrl,
              alt: event.poster?.alt || event.eventName,
              caption: event.poster?.caption || event.eventName,
              credit: event.poster?.credit,
              sourceUrl: event.poster?.sourceUrl,
              isMain: true,
            },
          ]
        : [];

  const canZoom = Boolean(mainPosterUrl && lightboxItems.length > 0);

  return (
    <>
      <button
        type="button"
        disabled={!canZoom}
        onClick={() => canZoom && setIsLightboxOpen(true)}
        aria-label={
          canZoom
            ? `View ${event.eventName} poster`
            : `${event.eventName} poster unavailable`
        }
        className={cn(
          "relative block w-full bg-neutral-950 border rounded-none overflow-hidden shadow-2xl z-20 select-none group text-left",
          !mainPosterUrl && "aspect-[3/4]",
          hasTournamentFinals
            ? "border-amber-500/45 hover:border-amber-400/80"
            : "border-border hover:border-neutral-600",
          canZoom ? "cursor-zoom-in" : "cursor-default"
        )}
      >
        {mainPosterUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mainPosterUrl}
              alt={event.poster?.alt || event.eventName}
              className="w-full h-auto block transition-transform duration-300 group-hover:scale-[1.02]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 right-2 w-6 h-6 bg-black/75 border border-white/15 text-white/85 flex items-center justify-center rounded-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
            >
              <Maximize className="w-3 h-3" />
            </span>
          </>
        ) : fallbackLogoUrl ? (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-neutral-900 to-black p-6">
            <div className="relative w-full h-full">
              <Image
                src={fallbackLogoUrl}
                alt={event.logo?.alt || event.eventName}
                fill
                priority
                sizes="(max-width: 768px) 120px, 230px"
                className="object-contain opacity-80"
              />
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-neutral-900 to-black p-4 text-center">
            {primaryOrgName && (
              <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/70 mb-1.5 line-clamp-1">
                {primaryOrgName}
              </span>
            )}
            <span className="font-black text-base sm:text-lg uppercase tracking-tight text-neutral-300 leading-tight line-clamp-3">
              {event.eventName}
            </span>
            {event.year && (
              <span className="mt-2 font-mono text-[10px] tracking-widest text-neutral-500 tabular-nums">
                {event.year}
              </span>
            )}
          </div>
        )}
      </button>

      {lightboxItems.length > 0 && (
        <ImageLightbox
          images={lightboxItems}
          isOpen={isLightboxOpen}
          onOpenChange={setIsLightboxOpen}
        />
      )}
    </>
  );
}

interface EventDossierPanelProps {
  event: EventDetailData;
  stats: EventCardStats;
  hasLineupTab: boolean;
  hasStatsTab: boolean;
  onNavigateTab: (tab: string) => void;
  className?: string;
}

export function EventDossierPanel({
  event,
  stats,
  hasLineupTab,
  hasStatsTab,
  onNavigateTab,
  className,
}: EventDossierPanelProps) {
  const hasBattles = stats.totalBattles > 0;
  const showDaysMetric = event.isMultiDayParent && event.childDays.length > 1;

  const cityLabel = event.city
    ? event.country && event.country.toLowerCase() !== "philippines"
      ? `${event.city}, ${event.country}`
      : event.city
    : event.country;

  const hasDetailRows = Boolean(
    event.formattedDate ||
      event.venueName ||
      cityLabel ||
      event.division ||
      stats.hosts.length > 0 ||
      event.googleMapsUrl
  );

  const kpiCellBase =
    "bg-card/60 px-3.5 py-2.5 flex flex-col items-start justify-center gap-0.5 text-left transition-colors min-w-0";
  const interactiveCell =
    "hover:bg-card cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-foreground";

  return (
    <div
      data-testid="event-quick-stats"
      className={cn(
        "border border-border/40 bg-card/40 rounded-none overflow-hidden",
        className
      )}
    >
      {/* Unified 2x2 KPI Hairline Grid */}
      <div className="grid grid-cols-2 gap-px bg-border/40">
        {hasBattles ? (
          <button
            type="button"
            onClick={() => onNavigateTab("card")}
            aria-label={`View all ${stats.totalBattles} battles`}
            className={cn(kpiCellBase, interactiveCell)}
          >
            <span
              data-testid="sidebar-battles-count"
              className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
            >
              {stats.totalBattles}
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
              {stats.totalBattles === 1 ? "Battle" : "Battles"}
            </span>
          </button>
        ) : (
          <div className={kpiCellBase}>
            <span
              data-testid="sidebar-battles-count"
              className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
            >
              {stats.totalBattles}
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
              Battles
            </span>
          </div>
        )}

        {hasStatsTab && stats.totalViews > 0 ? (
          <button
            type="button"
            onClick={() => onNavigateTab("stats")}
            aria-label={`View card stats (${formatViews(stats.totalViews)} total views)`}
            className={cn(kpiCellBase, interactiveCell)}
          >
            <span
              data-testid="sidebar-views-count"
              className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
            >
              {formatViews(stats.totalViews)}
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
              Total Views
            </span>
          </button>
        ) : (
          <div className={kpiCellBase}>
            <span
              data-testid="sidebar-views-count"
              className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
            >
              {stats.totalViews > 0 ? formatViews(stats.totalViews) : "—"}
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
              Total Views
            </span>
          </div>
        )}

        {hasLineupTab ? (
          <button
            type="button"
            onClick={() => onNavigateTab("lineup")}
            aria-label={`View lineup (${stats.uniqueEmceesCount} emcees)`}
            className={cn(kpiCellBase, interactiveCell)}
          >
            <span
              data-testid="sidebar-emcees-count"
              className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
            >
              {stats.uniqueEmceesCount}
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
              {stats.uniqueEmceesCount === 1 ? "Emcee" : "Emcees"}
            </span>
          </button>
        ) : (
          <div className={kpiCellBase}>
            <span
              data-testid="sidebar-emcees-count"
              className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
            >
              {stats.uniqueEmceesCount}
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
              Emcees
            </span>
          </div>
        )}

        {showDaysMetric ? (
          <button
            type="button"
            onClick={() => onNavigateTab("card")}
            aria-label={`View ${event.childDays.length} event days`}
            className={cn(kpiCellBase, interactiveCell)}
          >
            <span
              data-testid="sidebar-fourth-metric"
              className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
            >
              {event.childDays.length}
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
              Days
            </span>
          </button>
        ) : (
          <div className={kpiCellBase}>
            <span
              data-testid="sidebar-fourth-metric"
              className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
            >
              {hasBattles
                ? `${stats.uploadedBattles}/${stats.totalBattles}`
                : "0"}
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
              Uploaded
            </span>
          </div>
        )}
      </div>

      {/* Integrated Key-Value Spec Rows */}
      {hasDetailRows && (
        <div className="border-t border-border/40 divide-y divide-border/35 bg-card/30">
          {event.formattedDate && (
            <div className="px-3.5 py-2 flex items-center justify-between gap-3">
              <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold shrink-0">
                Date
              </span>
              <span
                data-testid="sidebar-event-date"
                className="text-xs font-bold text-foreground/95 tracking-tight tabular-nums text-right truncate"
              >
                {event.formattedDate}
              </span>
            </div>
          )}

          {event.venueName && (
            <div className="px-3.5 py-2 flex items-center justify-between gap-3">
              <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold shrink-0">
                Venue
              </span>
              <span
                title={event.venueName}
                className="text-xs font-bold text-foreground/95 tracking-tight text-right truncate"
              >
                {event.venueName}
              </span>
            </div>
          )}

          {cityLabel && (
            <div className="px-3.5 py-2 flex items-center justify-between gap-3">
              <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold shrink-0">
                City
              </span>
              <span className="text-xs font-bold text-foreground/95 tracking-tight text-right truncate">
                {cityLabel}
              </span>
            </div>
          )}

          {event.division && (
            <div className="px-3.5 py-2 flex items-center justify-between gap-3">
              <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold shrink-0">
                Division
              </span>
              <span className="text-xs font-bold text-foreground/95 tracking-tight text-right truncate">
                {event.division.name}
              </span>
            </div>
          )}

          {stats.hosts.length > 0 && (
            <div className="px-3.5 py-2 flex items-center justify-between gap-3">
              <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold shrink-0">
                {stats.hosts.length === 1 ? "Host" : "Hosts"}
              </span>
              <span className="text-xs font-bold text-foreground/95 tracking-tight text-right truncate">
                {stats.hosts.slice(0, 2).map((h, idx) => (
                  <Fragment key={h.key}>
                    {idx > 0 && ", "}
                    {h.slug ? (
                      <Link
                        href={`/emcee/${h.slug}`}
                        className="hover:underline underline-offset-4"
                      >
                        {h.name}
                      </Link>
                    ) : (
                      <span>{h.name}</span>
                    )}
                  </Fragment>
                ))}
                {stats.hosts.length > 2 && ` +${stats.hosts.length - 2}`}
              </span>
            </div>
          )}

          {event.googleMapsUrl && (
            <a
              href={event.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full px-3.5 py-2 flex items-center justify-between gap-3 text-left bg-card/40 hover:bg-card transition-colors text-muted-foreground hover:text-foreground"
            >
              <span className="text-[9px] uppercase tracking-[0.16em] font-bold">
                View on Maps
              </span>
              <ExternalLink aria-hidden="true" className="w-3 h-3 shrink-0" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
