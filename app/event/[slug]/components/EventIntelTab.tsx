"use client";

import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Trophy } from "@/components/ui/icons";
import { IntelRow } from "@/components/ui/intel-row";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import { formatDate } from "@/lib/utils";
import { formatRuntimeSummary } from "../stats";
import type {
  EventCardStats,
  EventDetailData,
  EventSeriesEdition,
} from "../types";

interface EventIntelTabProps {
  event: EventDetailData;
  stats: EventCardStats;
  seriesEditions: EventSeriesEdition[];
  currentEditionNumber: number | null;
}

export function EventIntelTab({
  event,
  stats,
  seriesEditions,
  currentEditionNumber,
}: EventIntelTabProps) {
  const locationParts = [event.city, event.country].filter(Boolean);

  return (
    <div
      data-testid="event-intel-tab"
      className="mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300 pb-12 px-4 sm:px-8 md:px-0 pt-6 md:pt-0"
    >
      <div className="flex flex-col md:max-w-xl lg:max-w-[640px] pt-2">
        <IntelRow label="Event Name">{event.eventName}</IntelRow>

        {event.organizers.length > 0 && (
          <IntelRow label={event.organizers.length === 1 ? "League" : "Organizers"}>
            <div className="flex flex-col gap-2.5 mt-0.5">
              {event.organizers.map((org) => (
                <div
                  key={org.id}
                  className="flex items-center gap-2.5 min-w-0"
                >
                  <div className="relative w-7 h-7 rounded-none overflow-hidden shrink-0 bg-card border border-border flex items-center justify-center">
                    {org.logoUrl ? (
                      <Image
                        src={org.logoUrl}
                        alt={org.name}
                        fill
                        sizes="28px"
                        className="object-cover"
                      />
                    ) : (
                      <span className="text-[10px] font-black text-muted-foreground">
                        {org.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  {org.slug ? (
                    <Link
                      href={`/league/${org.slug}`}
                      className="text-sm font-medium text-foreground hover:text-muted-foreground transition-colors truncate"
                    >
                      {org.name}
                    </Link>
                  ) : (
                    <span className="text-sm font-medium text-foreground truncate">
                      {org.name}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </IntelRow>
        )}

        {event.division && (
          <IntelRow label="Division">{event.division.name}</IntelRow>
        )}

        {event.parentEvent && (
          <IntelRow label="Parent Event">
            <Link
              href={`/event/${event.parentEvent.slug}`}
              className="font-medium text-foreground hover:text-muted-foreground underline underline-offset-4 decoration-border hover:decoration-foreground transition-colors"
            >
              {event.parentEvent.eventName}
            </Link>
          </IntelRow>
        )}

        {event.formattedDate && (
          <IntelRow label={event.isMultiDayParent ? "Dates" : "Date"}>
            <span>{event.formattedDate}</span>
          </IntelRow>
        )}

        {event.isMultiDayParent && event.childDays.length > 0 && (
          <IntelRow label="Schedule">
            <div className="flex flex-col gap-1.5">
              {event.childDays.map((day) => (
                <div
                  key={day.id}
                  className="flex flex-wrap items-baseline gap-x-2 text-xs"
                >
                  <Link
                    href={`/event/${day.slug}`}
                    className="font-semibold text-foreground hover:text-muted-foreground transition-colors"
                  >
                    {day.shortLabel}
                  </Link>
                  {day.date && (
                    <span className="text-muted-foreground font-mono">
                      {formatDate(day.date)}
                    </span>
                  )}
                  <span className="text-muted-foreground/70 font-mono">
                    · {day.battlesCount}{" "}
                    {day.battlesCount === 1 ? "battle" : "battles"}
                  </span>
                </div>
              ))}
            </div>
          </IntelRow>
        )}

        {event.venueName && <IntelRow label="Venue">{event.venueName}</IntelRow>}

        {event.address && <IntelRow label="Address">{event.address}</IntelRow>}

        {locationParts.length > 0 && (
          <IntelRow label="Location">{locationParts.join(", ")}</IntelRow>
        )}

        {event.googleMapsUrl && (
          <IntelRow label="Directions">
            <a
              href={event.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-foreground hover:text-muted-foreground underline underline-offset-4 decoration-border hover:decoration-foreground transition-colors"
            >
              <span>Open in Google Maps</span>
              <ExternalLink aria-hidden="true" className="w-3 h-3" />
            </a>
          </IntelRow>
        )}

        {seriesEditions.length >= 2 && (
          <IntelRow label="Series">
            <span>
              {event.seriesName || "Event Series"}
              {currentEditionNumber && (
                <span className="text-muted-foreground ml-1.5 text-xs font-mono">
                  (Edition {currentEditionNumber} of {seriesEditions.length})
                </span>
              )}
            </span>
          </IntelRow>
        )}

        {stats.tournaments.length > 0 && (
          <IntelRow label="Tournaments">
            <div className="flex flex-col gap-1.5">
              {stats.tournaments.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center gap-1.5 text-xs"
                >
                  <Trophy
                    solid
                    aria-hidden="true"
                    className={
                      t.hasFinals
                        ? "w-3 h-3 text-amber-400 shrink-0"
                        : "w-3 h-3 text-purple-400 shrink-0"
                    }
                  />
                  <Link
                    href={`/tournament/${t.slug}`}
                    className="font-semibold text-foreground hover:text-muted-foreground transition-colors"
                  >
                    {t.name}
                  </Link>
                  {t.stages.length > 0 && (
                    <span className="text-muted-foreground">
                      · {t.stages.join(", ")}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </IntelRow>
        )}

        {stats.hosts.length > 0 && (
          <IntelRow label={stats.hosts.length === 1 ? "Host" : "Hosts"}>
            <div className="flex flex-wrap gap-x-2 gap-y-1">
              {stats.hosts.map((host) =>
                host.slug ? (
                  <Link
                    key={host.key}
                    href={`/emcee/${host.slug}`}
                    className="text-foreground hover:text-muted-foreground border-b border-border hover:border-foreground transition-colors"
                  >
                    {host.name}
                  </Link>
                ) : (
                  <span key={host.key}>{host.name}</span>
                )
              )}
            </div>
          </IntelRow>
        )}

        {stats.totalBattles > 0 && (
          <IntelRow label="Card Totals">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span>
                <strong className="text-foreground font-semibold">
                  {stats.totalBattles}
                </strong>{" "}
                {stats.totalBattles === 1 ? "battle" : "battles"}
              </span>
              <span className="text-muted-foreground/50">·</span>
              <span>
                <strong className="text-foreground font-semibold">
                  {stats.uploadedBattles}/{stats.totalBattles}
                </strong>{" "}
                uploaded
              </span>
              {stats.uniqueEmceesCount > 0 && (
                <>
                  <span className="text-muted-foreground/50">·</span>
                  <span>
                    <strong className="text-foreground font-semibold">
                      {stats.uniqueEmceesCount}
                    </strong>{" "}
                    emcees
                  </span>
                </>
              )}
              {stats.uniqueJudgesCount > 0 && (
                <>
                  <span className="text-muted-foreground/50">·</span>
                  <span>
                    <strong className="text-foreground font-semibold">
                      {stats.uniqueJudgesCount}
                    </strong>{" "}
                    judges
                  </span>
                </>
              )}
              {stats.totalViews > 0 && (
                <>
                  <span className="text-muted-foreground/50">·</span>
                  <span>
                    <strong className="text-foreground font-semibold">
                      {formatViews(stats.totalViews)}
                    </strong>{" "}
                    views
                  </span>
                </>
              )}
              {stats.totalDurationSeconds > 0 && (
                <>
                  <span className="text-muted-foreground/50">·</span>
                  <span>
                    <strong className="text-foreground font-semibold">
                      {formatRuntimeSummary(stats.totalDurationSeconds)}
                    </strong>{" "}
                    runtime
                  </span>
                </>
              )}
            </div>
          </IntelRow>
        )}

        {event.poster?.credit && (
          <IntelRow label="Poster Credit">
            {event.poster.sourceUrl ? (
              <a
                href={event.poster.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-muted-foreground transition-colors"
              >
                <span>{event.poster.credit}</span>
                <ExternalLink aria-hidden="true" className="w-3 h-3" />
              </a>
            ) : (
              <span>{event.poster.credit}</span>
            )}
          </IntelRow>
        )}
      </div>
    </div>
  );
}
