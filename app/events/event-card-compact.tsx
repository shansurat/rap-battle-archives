"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Calendar, MapPin, Trophy } from "@/components/ui/icons";
import { ImageLightbox, type LightboxItem } from "@/components/ui/image-lightbox";
import { MarqueeText } from "@/components/ui/marquee-text";
import { formatOrganizersLabel } from "@/lib/utils/event-organizers";
import { FallbackAvatar, formatViews } from "@/app/battles/cards/battle-card-shared";
import type { EventOrganizerRef, EventTournamentRef, MappedEvent } from "./data";

export type EventCompactMetric = "date" | "battles" | "views";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

interface UtcCalendarDay {
  year: number;
  month: number;
  day: number;
  dayIndex: number;
}

interface DateRun {
  start: UtcCalendarDay;
  end: UtcCalendarDay;
}

function parseUtcCalendarDay(raw: string | null | undefined): UtcCalendarDay | null {
  if (!raw) return null;
  const parsed = new Date(raw.replace(" ", "T"));
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getUTCFullYear();
  const month = parsed.getUTCMonth();
  const day = parsed.getUTCDate();
  const dayIndex = Math.floor(Date.UTC(year, month, day) / 86_400_000);
  return { year, month, day, dayIndex };
}

function formatDateRunBody(
  run: DateRun,
  { includeMonth, includeYear }: { includeMonth: boolean; includeYear: boolean }
): string {
  const { start, end } = run;
  if (start.dayIndex === end.dayIndex) {
    const monthPrefix = includeMonth ? `${SHORT_MONTHS[start.month]} ` : "";
    const yearSuffix = includeYear ? `, ${start.year}` : "";
    return `${monthPrefix}${start.day}${yearSuffix}`;
  }

  if (start.year === end.year && start.month === end.month) {
    const monthPrefix = includeMonth ? `${SHORT_MONTHS[start.month]} ` : "";
    const yearSuffix = includeYear ? `, ${start.year}` : "";
    return `${monthPrefix}${start.day}–${end.day}${yearSuffix}`;
  }

  if (start.year === end.year) {
    const yearSuffix = includeYear ? `, ${end.year}` : "";
    return `${SHORT_MONTHS[start.month]} ${start.day} – ${SHORT_MONTHS[end.month]} ${end.day}${yearSuffix}`;
  }

  return `${SHORT_MONTHS[start.month]} ${start.day}, ${start.year} – ${SHORT_MONTHS[end.month]} ${end.day}, ${end.year}`;
}

function joinWithAmpersand(parts: string[]): string {
  if (parts.length <= 1) return parts[0] || "";
  if (parts.length === 2) return `${parts[0]} & ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} & ${parts[parts.length - 1]}`;
}

/**
 * Formats one or more event dates cleanly:
 * - Consecutive days (1-day gap) become en-dash ranges (e.g. "Dec 19–20, 2026", "Nov 30 – Dec 1, 2026").
 * - Non-consecutive days across weeks/months are listed with "&" / "," (e.g. "Oct 25 & 31, 2026", "Aug 1, 8 & 15, 2026").
 */
export function formatEventDates(
  eventDates?: readonly string[] | null,
  fallbackDate?: string | null,
  fallbackEndDate?: string | null,
  yearInt?: number | null
): string | null {
  const rawList: Array<string | null | undefined> =
    Array.isArray(eventDates) && eventDates.length > 0
      ? [...eventDates]
      : [fallbackDate, fallbackEndDate];

  const byDayIndex = new Map<number, UtcCalendarDay>();
  for (const raw of rawList) {
    const day = parseUtcCalendarDay(raw);
    if (day && !byDayIndex.has(day.dayIndex)) {
      byDayIndex.set(day.dayIndex, day);
    }
  }

  const days = Array.from(byDayIndex.values()).sort(
    (a, b) => a.dayIndex - b.dayIndex
  );

  if (days.length === 0) {
    return yearInt ? String(yearInt) : null;
  }

  const runs: DateRun[] = [];
  for (const day of days) {
    const lastRun = runs[runs.length - 1];
    if (lastRun && day.dayIndex === lastRun.end.dayIndex + 1) {
      lastRun.end = day;
    } else {
      runs.push({ start: day, end: day });
    }
  }

  if (runs.length === 1) {
    return formatDateRunBody(runs[0], {
      includeMonth: true,
      includeYear: true,
    });
  }

  const allSameYear = days.every((d) => d.year === days[0].year);
  if (allSameYear) {
    const parts = runs.map((run, idx) => {
      const prevEndMonth = idx > 0 ? runs[idx - 1].end.month : -1;
      const includeMonth = idx === 0 || run.start.month !== prevEndMonth;
      return formatDateRunBody(run, {
        includeMonth,
        includeYear: false,
      });
    });
    return `${joinWithAmpersand(parts)}, ${days[0].year}`;
  }

  const parts = runs.map((run) =>
    formatDateRunBody(run, { includeMonth: true, includeYear: true })
  );
  return joinWithAmpersand(parts);
}

function formatBattlesLabel(count: number): string {
  return `${count} ${count === 1 ? "battle" : "battles"}`;
}

function formatLocationLabel(event: MappedEvent): string | null {
  return event.venueName?.trim() || null;
}

function formatHoverLocationLabel(
  event: MappedEvent,
  defaultLocation: string | null
): string | null {
  const address = event.address?.trim() || "";
  const city = event.city?.trim() || "";
  const country = event.country?.trim() || "";

  let candidate = "";
  if (address) {
    if (city && !address.toLowerCase().includes(city.toLowerCase())) {
      candidate = `${address}, ${city}`;
    } else {
      candidate = address;
    }
  } else {
    candidate = [city, country].filter(Boolean).join(", ");
  }

  if (!candidate) return null;
  if (
    defaultLocation &&
    candidate.toLowerCase() === defaultLocation.toLowerCase()
  ) {
    return null;
  }
  return candidate;
}

const ICON_WRAPPER_BASE_CLASS =
  "group/icon relative block shrink-0 w-6 h-6 sm:w-7 sm:h-7 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70";
const ICON_IMAGE_BOX_CLASS =
  "relative block w-full h-full overflow-hidden rounded-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] transition-[filter] duration-150";
const ICON_LINK_HOVER_CLASS = "group-hover/icon:brightness-110";

function EventEntityTooltip({ label }: { label: string }) {
  return (
    <div
      role="tooltip"
      className="pointer-events-none select-none absolute top-full right-0 mt-2.5 z-40 opacity-0 group-hover/icon:opacity-100 group-focus-visible/icon:opacity-100 transition-opacity duration-150"
      style={{
        filter:
          "drop-shadow(0 6px 14px rgba(0, 0, 0, 0.85)) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.7))",
      }}
    >
      <div className="relative bg-neutral-800 border border-neutral-700 rounded-none px-2.5 py-1.5 font-sans text-[12px] font-semibold leading-none tracking-[0.01em] text-white whitespace-nowrap min-w-[36px] max-w-[240px] text-center">
        <div className="relative z-10 truncate">{label}</div>
        <div
          aria-hidden="true"
          data-testid="event-tooltip-caret"
          className="absolute w-2.5 h-2.5 bg-neutral-800 border-solid border-neutral-700 right-[7px] sm:right-[9px]"
          style={{
            top: "-5.5px",
            transform: "rotate(45deg)",
            borderTopWidth: "1px",
            borderLeftWidth: "1px",
            borderBottomWidth: "0px",
            borderRightWidth: "0px",
          }}
        />
      </div>
    </div>
  );
}

export function EventCardCompact({
  event,
  useEventLogo = false,
  metric = "date",
  nowMs,
}: {
  event: MappedEvent;
  useEventLogo?: boolean;
  metric?: EventCompactMetric;
  nowMs?: number;
}) {
  const [posterFit, setPosterFit] = useState<"wide" | "tall" | "cover">("wide");
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const referenceNow = nowMs ?? Date.now();
  const isUpcoming = Boolean((event.endDateMs || event.dateMs) > referenceNow);
  const isTournament = Boolean(event.hasTournament);

  const showLogoAsHero =
    (useEventLogo && Boolean(event.logoUrl)) ||
    (!event.posterUrl && Boolean(event.logoUrl));
  const displayPoster = !showLogoAsHero ? event.posterUrl : null;
  const displayLogo = showLogoAsHero ? event.logoUrl : null;
  const backdropImageUrl = displayPoster || displayLogo;

  const handlePosterLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (!naturalWidth || !naturalHeight) return;
    const ratio = naturalWidth / naturalHeight;
    if (ratio >= 0.68 && ratio <= 0.92) {
      setPosterFit("cover");
    } else if (ratio < 0.68) {
      setPosterFit("tall");
    } else {
      setPosterFit("wide");
    }
  };

  const organizers: EventOrganizerRef[] =
    Array.isArray(event.organizations) && event.organizations.length > 0
      ? event.organizations
      : event.organizationName || event.organizationLogo
        ? [
            {
              id: event.organizationName || "org",
              name: event.organizationName || "",
              slug: event.organizationSlug || null,
              logo: event.organizationLogo || null,
            },
          ]
        : [];

  const orgDisplayLabel =
    organizers.length > 1
      ? formatOrganizersLabel(organizers)
      : organizers[0]?.name || event.organizationName || "";

  const visibleOrganizers = organizers.slice(0, 3);
  const shownLogos = new Set<string>(
    visibleOrganizers
      .map((o) => o.logo)
      .filter((logo): logo is string => Boolean(logo))
  );

  const visibleTournaments: EventTournamentRef[] = [];
  for (const t of event.tournaments || []) {
    if (!t.logo || shownLogos.has(t.logo)) continue;
    shownLogos.add(t.logo);
    visibleTournaments.push(t);
    if (visibleTournaments.length >= 2) break;
  }

  const hasEntityIcons =
    visibleOrganizers.length > 0 || visibleTournaments.length > 0;

  const lightboxImages: LightboxItem[] =
    Array.isArray(event.posters) && event.posters.length > 0
      ? event.posters.map((p) => ({
          src: p.url,
          alt: p.alt,
          caption: p.caption,
          credit: p.credit,
          sourceUrl: p.sourceUrl,
          isMain: p.isMain,
        }))
      : event.posterUrl
        ? [
            {
              src: event.posterUrl,
              alt: event.posterAlt || event.eventName,
              caption: event.eventName,
              isMain: true,
            },
          ]
        : [];

  const canOpenLightbox = Boolean(displayPoster && lightboxImages.length > 0);
  const posterButtonLabel =
    lightboxImages.length > 1
      ? `View ${event.eventName} posters (${lightboxImages.length})`
      : `View ${event.eventName} poster`;

  const dateLabel = formatEventDates(
    event.eventDates,
    event.date,
    event.endDate,
    event.yearInt
  );
  const locationLabel = formatLocationLabel(event);
  const hoverLocationLabel = formatHoverLocationLabel(event, locationLabel);
  const hasLocationHover = Boolean(locationLabel && hoverLocationLabel);

  let primaryStat: string | null = null;
  if (metric === "battles" && event.battlesCount > 0) {
    primaryStat = formatBattlesLabel(event.battlesCount);
  } else if (event.totalViews > 0) {
    primaryStat = `${formatViews(event.totalViews)} views`;
  } else if (event.battlesCount > 0) {
    primaryStat = formatBattlesLabel(event.battlesCount);
  } else if (!isTournament && orgDisplayLabel) {
    primaryStat = orgDisplayLabel;
  }

  const uploadedCount = Math.min(
    event.uploadedBattlesCount ?? 0,
    event.battlesCount
  );
  const hasStatsHover = event.battlesCount > 0;
  const allUploaded =
    event.battlesCount > 0 && uploadedCount >= event.battlesCount;
  const uploadStatusLabel = `${uploadedCount}/${event.battlesCount} uploaded`;

  const tournamentBadgeTitle =
    event.tournamentBattlesCount > 0
      ? `${event.tournamentBattlesCount} tournament ${event.tournamentBattlesCount === 1 ? "battle" : "battles"}`
      : "Includes tournament battle";

  const borderClass = isUpcoming
    ? "border-amber-500/40 hover:border-amber-400/80"
    : isTournament
      ? "border-purple-500/40 hover:border-purple-400/80"
      : "border-neutral-900 hover:border-neutral-700";

  return (
    <>
      <article
        data-testid="event-compact-card"
        className={cn(
          "group relative h-full flex flex-row items-stretch bg-neutral-950 border rounded-none transition-all duration-300 hover:z-30 focus-within:z-30 transform-gpu",
          borderClass
        )}
      >
        {/* Clipped Unified Full-Card Blurred Poster Backdrop (keeps <article> free of overflow-hidden so tooltips never clip) */}
        {backdropImageUrl && (
          <div
            aria-hidden="true"
            data-testid="event-compact-backdrop"
            className="absolute inset-0 overflow-hidden pointer-events-none"
          >
            <Image
              src={backdropImageUrl}
              alt=""
              aria-hidden="true"
              fill
              sizes="360px"
              className="object-cover scale-125 blur-2xl saturate-150 brightness-50 pointer-events-none select-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-black/60 to-black/80 pointer-events-none" />
          </div>
        )}

        {/* Stretched Card Link (keeps poster lightbox button & league/tournament links as valid siblings) */}
        <Link
          href={`/event/${event.slug}`}
          aria-label={event.eventName || "View event"}
          className="absolute inset-0 z-10"
        />

        {/* Inset Left Borderless Poster / Logo Thumbnail floating cleanly over the single unified backdrop */}
        <figure
          data-testid="event-compact-media"
          className="relative z-20 w-[88px] sm:w-[100px] shrink-0 pl-2.5 py-2.5 sm:pl-3 sm:py-3 flex items-center justify-center m-0 pointer-events-none"
        >
          <div className="relative w-full aspect-[4/5] flex items-center justify-center">
            {displayPoster ? (
              posterFit === "cover" ? (
                <button
                  type="button"
                  data-testid="event-compact-poster-frame"
                  data-fit-mode="cover"
                  aria-label={posterButtonLabel}
                  title={posterButtonLabel}
                  onClick={() => canOpenLightbox && setIsLightboxOpen(true)}
                  className="relative w-full h-full p-0 m-0 bg-transparent border-0 rounded-none overflow-hidden shadow-[0_6px_16px_rgba(0,0,0,0.75)] pointer-events-auto cursor-zoom-in focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70"
                >
                  <Image
                    src={displayPoster}
                    alt={event.posterAlt || event.eventName}
                    fill
                    sizes="96px"
                    onLoad={handlePosterLoad}
                    className="object-cover transition-all duration-300 ease-out grayscale-[0.2] group-hover:grayscale-0 hover:brightness-110"
                  />
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="event-compact-poster-frame"
                  data-fit-mode={posterFit}
                  aria-label={posterButtonLabel}
                  title={posterButtonLabel}
                  onClick={() => canOpenLightbox && setIsLightboxOpen(true)}
                  className={cn(
                    "relative p-0 m-0 bg-transparent border-0 rounded-none overflow-hidden shadow-[0_6px_16px_rgba(0,0,0,0.75)] pointer-events-auto cursor-zoom-in focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70",
                    posterFit === "tall" ? "h-full" : "w-full"
                  )}
                >
                  <Image
                    src={displayPoster}
                    alt={event.posterAlt || event.eventName}
                    width={200}
                    height={250}
                    sizes="96px"
                    onLoad={handlePosterLoad}
                    className={cn(
                      "block transition-all duration-300 ease-out grayscale-[0.2] group-hover:grayscale-0 hover:brightness-110",
                      posterFit === "tall" ? "h-full w-auto" : "w-full h-auto"
                    )}
                  />
                </button>
              )
            ) : displayLogo ? (
              <div
                data-testid="event-logo-backdrop"
                className="relative w-full h-full flex items-center justify-center bg-black/50 rounded-none p-2.5 shadow-[0_6px_16px_rgba(0,0,0,0.65)]"
              >
                <div className="relative w-full h-full">
                  <Image
                    src={displayLogo}
                    alt={event.logoAlt || event.eventName}
                    fill
                    sizes="96px"
                    className="object-contain grayscale-[0.2] group-hover:grayscale-0 transition-all duration-300 ease-out group-hover:scale-[1.04]"
                  />
                </div>
              </div>
            ) : (
              <div
                data-testid="event-fallback-backdrop"
                className="relative w-full h-full flex items-center justify-center bg-black/40 rounded-none"
              >
                <Calendar
                  aria-hidden="true"
                  className="w-6 h-6 text-neutral-700 group-hover:text-neutral-500 transition-colors"
                />
              </div>
            )}
          </div>
        </figure>

      {/* Right Metadata Stack */}
      <div
        data-testid="event-compact-body"
        className="relative z-20 min-w-0 flex-1 py-2.5 px-3 sm:py-3 sm:px-3.5 flex flex-col justify-between gap-2 pointer-events-none"
      >
        <div className="min-w-0 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="min-w-0 flex-1 font-extrabold text-xs sm:text-sm leading-tight text-white group-hover:text-neutral-200 transition-colors overflow-hidden">
              <MarqueeText playOnGroupHover className="w-full">
                {event.eventName}
              </MarqueeText>
            </h2>
            {isUpcoming && (
              <span
                data-testid="event-upcoming-badge"
                className="shrink-0 text-[9px] font-bold uppercase tracking-wider text-amber-400"
              >
                Upcoming
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1 text-[11px] leading-tight">
            {dateLabel && (
              <div
                data-testid="event-primary-date"
                className={cn(
                  "flex items-center gap-1.5 min-w-0 font-medium",
                  isUpcoming ? "text-amber-400/90" : "text-neutral-200"
                )}
              >
                <Calendar
                  aria-hidden="true"
                  className="w-3 h-3 shrink-0 opacity-75"
                />
                <span className="truncate">{dateLabel}</span>
              </div>
            )}

            {locationLabel && (
              <div
                data-testid="event-location-row"
                className="flex items-center gap-1.5 min-w-0 text-neutral-400"
              >
                <MapPin
                  aria-hidden="true"
                  className="w-3 h-3 shrink-0 opacity-65"
                />
                <div className="relative flex-1 min-w-0 h-[14px] flex items-center overflow-hidden">
                  <span
                    className={cn(
                      "truncate w-full",
                      hasLocationHover &&
                        "transition-opacity duration-200 sm:group-hover:opacity-0"
                    )}
                  >
                    {locationLabel}
                  </span>
                  {hasLocationHover && (
                    <span
                      data-testid="event-hover-location"
                      className="hidden sm:block truncate w-full absolute inset-0 opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 text-neutral-300"
                    >
                      {hoverLocationLabel}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Stats (with Desktop Hover Upload Progress Cross-Fade) + Entity Icons */}
        <div className="flex items-end justify-between gap-2 pt-1">
          <div className="relative flex-1 min-w-0 h-[14px] flex items-center overflow-hidden">
            <div
              data-testid="event-metadata-row"
              className={cn(
                "flex items-center gap-1.5 min-w-0 w-full text-[10px] leading-none font-semibold uppercase tracking-wider text-neutral-300/90 whitespace-nowrap overflow-hidden",
                hasStatsHover &&
                  "transition-opacity duration-200 sm:group-hover:opacity-0"
              )}
            >
              {primaryStat && <span className="shrink-0">{primaryStat}</span>}

              {isTournament && (
                <>
                  {primaryStat && (
                    <span
                      aria-hidden="true"
                      className="w-1 h-1 rounded-none bg-neutral-600 shrink-0"
                    />
                  )}
                  <span
                    data-testid="event-tournament-indicator"
                    title={tournamentBadgeTitle}
                    aria-label={tournamentBadgeTitle}
                    className="inline-flex items-center gap-0.5 shrink-0 font-bold text-purple-400"
                  >
                    <Trophy
                      solid
                      aria-hidden="true"
                      className="w-2.5 h-2.5 shrink-0"
                    />
                    {event.tournamentBattlesCount > 0 && (
                      <span>{event.tournamentBattlesCount}</span>
                    )}
                  </span>
                </>
              )}
            </div>

            {hasStatsHover && (
              <div
                data-testid="event-hover-stats"
                className="hidden sm:flex items-center gap-1.5 absolute inset-0 opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 text-[10px] leading-none font-semibold uppercase tracking-wider whitespace-nowrap overflow-hidden"
              >
                <span
                  className={cn(
                    "shrink-0",
                    allUploaded
                      ? "text-emerald-400/90"
                      : uploadedCount > 0
                        ? "text-neutral-200"
                        : "text-neutral-400"
                  )}
                >
                  {uploadStatusLabel}
                </span>
                {isTournament && (
                  <>
                    <span
                      aria-hidden="true"
                      className="w-1 h-1 rounded-none bg-neutral-600 shrink-0"
                    />
                    <span className="inline-flex items-center gap-0.5 shrink-0 font-bold text-purple-400">
                      <Trophy
                        solid
                        aria-hidden="true"
                        className="w-2.5 h-2.5 shrink-0"
                      />
                      {event.tournamentBattlesCount > 0 && (
                        <span>{event.tournamentBattlesCount}</span>
                      )}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {hasEntityIcons && (
            <div
              data-testid="event-entity-icons"
              className="relative z-30 shrink-0 flex items-center gap-1.5 pointer-events-auto"
            >
              {visibleOrganizers.length > 0 && (
                <div
                  data-testid="event-league-icon"
                  className="flex items-center gap-1 shrink-0"
                >
                  {visibleOrganizers.map((org, idx) => {
                    const label = org.name || orgDisplayLabel || "League";
                    const innerImage = (
                      <span
                        className={cn(
                          ICON_IMAGE_BOX_CLASS,
                          org.slug && ICON_LINK_HOVER_CLASS
                        )}
                      >
                        {org.logo ? (
                          <Image
                            src={org.logo}
                            alt={label}
                            fill
                            sizes="28px"
                            className="object-cover"
                          />
                        ) : (
                          <FallbackAvatar
                            name={label}
                            className="w-full h-full text-[10px] border-0"
                          />
                        )}
                      </span>
                    );

                    const tooltip = <EventEntityTooltip label={label} />;

                    return org.slug ? (
                      <Link
                        key={org.id || org.name || idx}
                        href={`/league/${org.slug}`}
                        aria-label={label}
                        className={ICON_WRAPPER_BASE_CLASS}
                      >
                        {innerImage}
                        {tooltip}
                      </Link>
                    ) : (
                      <div
                        key={org.id || org.name || idx}
                        className={ICON_WRAPPER_BASE_CLASS}
                      >
                        {innerImage}
                        {tooltip}
                      </div>
                    );
                  })}
                </div>
              )}

              {visibleTournaments.map((t) => {
                const innerImage = (
                  <span
                    className={cn(
                      ICON_IMAGE_BOX_CLASS,
                      t.slug && ICON_LINK_HOVER_CLASS
                    )}
                  >
                    <Image
                      src={t.logo!}
                      alt={t.name}
                      fill
                      sizes="28px"
                      className="object-cover"
                    />
                  </span>
                );
                const tooltip = <EventEntityTooltip label={t.name} />;

                return t.slug ? (
                  <Link
                    key={t.id}
                    data-testid="event-tournament-icon"
                    href={`/tournament/${t.slug}`}
                    aria-label={t.name}
                    className={ICON_WRAPPER_BASE_CLASS}
                  >
                    {innerImage}
                    {tooltip}
                  </Link>
                ) : (
                  <div
                    key={t.id}
                    data-testid="event-tournament-icon"
                    className={ICON_WRAPPER_BASE_CLASS}
                  >
                    {innerImage}
                    {tooltip}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      </article>

      {isLightboxOpen && lightboxImages.length > 0 && (
        <ImageLightbox
          images={lightboxImages}
          isOpen={isLightboxOpen}
          onOpenChange={setIsLightboxOpen}
        />
      )}
    </>
  );
}
