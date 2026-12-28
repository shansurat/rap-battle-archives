"use client";

import { Fragment } from "react";
import Link from "next/link";
import Image from "next/image";
import { cn, formatDate } from "@/lib/utils";
import { Calendar } from "@/components/ui/icons";
import { MarqueeText } from "@/components/ui/marquee-text";
import { formatOrganizersLabel } from "@/lib/utils/event-organizers";
import { FallbackAvatar, formatViews } from "@/app/battles/cards/battle-card-shared";
import type { EventOrganizerRef, MappedEvent } from "./data";

export type EventDenseMetric = "date" | "battles" | "views";

export interface EventMetadataItem {
  key: string;
  label: string;
  className: string;
  isDate?: boolean;
  desktopOnly?: boolean;
}

export interface EventHoverItem {
  key: string;
  label: string;
  className: string;
}

function formatDateLabel(event: MappedEvent): string | null {
  if (event.date) return formatDate(event.date);
  if (event.yearInt) return String(event.yearInt);
  return null;
}

function formatBattlesLabel(count: number): string {
  return `${count} ${count === 1 ? "battle" : "battles"}`;
}

export function resolveDenseEventMetadata(
  event: MappedEvent,
  {
    metric,
    isUpcoming,
  }: {
    metric: EventDenseMetric;
    isUpcoming: boolean;
  }
): {
  metadataItems: EventMetadataItem[];
  hoverItems: EventHoverItem[];
} {
  const metadataItems: EventMetadataItem[] = [];
  const hoverItems: EventHoverItem[] = [];

  const hoverPrimary =
    event.city ||
    event.venueName ||
    event.seriesName ||
    event.organizationName ||
    null;
  if (hoverPrimary) {
    hoverItems.push({
      key: "location",
      label: hoverPrimary,
      className: "truncate text-neutral-300",
    });
  }

  const dateLabel = formatDateLabel(event);

  if (isUpcoming) {
    metadataItems.push({
      key: "status",
      label: "Upcoming",
      className: "shrink-0 font-bold text-amber-400",
    });
    if (dateLabel) {
      metadataItems.push({
        key: "date",
        label: dateLabel,
        isDate: true,
        desktopOnly: true,
        className: "hidden sm:inline-flex items-center gap-1 min-w-0 text-amber-400/80",
      });
    }
    return { metadataItems, hoverItems };
  }

  if (metric === "views" && event.totalViews > 0) {
    metadataItems.push({
      key: "views",
      label: `${formatViews(event.totalViews)} views`,
      className: "shrink-0 text-neutral-400",
    });
    if (event.yearInt) {
      metadataItems.push({
        key: "year",
        label: String(event.yearInt),
        desktopOnly: true,
        className: "hidden sm:inline shrink-0 text-neutral-500",
      });
    }
    return { metadataItems, hoverItems };
  }

  if (metric === "battles" && event.battlesCount > 0) {
    metadataItems.push({
      key: "battles",
      label: formatBattlesLabel(event.battlesCount),
      className: "shrink-0 text-neutral-400",
    });
    if (event.yearInt) {
      metadataItems.push({
        key: "year",
        label: String(event.yearInt),
        desktopOnly: true,
        className: "hidden sm:inline shrink-0 text-neutral-500",
      });
    }
    return { metadataItems, hoverItems };
  }

  if (dateLabel) {
    metadataItems.push({
      key: "date",
      label: dateLabel,
      isDate: true,
      className: "inline-flex items-center gap-1 min-w-0 text-neutral-400",
    });
  } else if (event.battlesCount > 0) {
    metadataItems.push({
      key: "battles",
      label: formatBattlesLabel(event.battlesCount),
      className: "shrink-0 text-neutral-400",
    });
  }

  return { metadataItems, hoverItems };
}

const ICON_WRAPPER_BASE_CLASS =
  "group/icon relative block shrink-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70";
const ICON_IMAGE_BOX_CLASS =
  "relative block w-full h-full overflow-hidden rounded-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] transition-[filter] duration-150";
const ICON_LINK_HOVER_CLASS = "group-hover/icon:brightness-110";

function EventEntityTooltip({
  label,
  dense = false,
}: {
  label: string;
  dense?: boolean;
}) {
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
          className={cn(
            "absolute w-2.5 h-2.5 bg-neutral-800 border-solid border-neutral-700",
            dense
              ? "right-[7px] sm:right-[9px]"
              : "right-[11px] sm:right-[13px]"
          )}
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
  dense = false,
  denseMetric = "date",
  nowMs,
}: {
  event: MappedEvent;
  useEventLogo?: boolean;
  dense?: boolean;
  denseMetric?: EventDenseMetric;
  nowMs?: number;
}) {
  const referenceNow = nowMs ?? Date.now();
  const isUpcoming = Boolean(event.dateMs && event.dateMs > referenceNow);

  const showLogoAsHero =
    (useEventLogo && Boolean(event.logoUrl)) ||
    (!event.posterUrl && Boolean(event.logoUrl));
  const displayPoster = !showLogoAsHero ? event.posterUrl : null;
  const displayLogo = showLogoAsHero ? event.logoUrl : null;

  const thumbnailSizes = dense
    ? "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
    : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw";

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

  const visibleOrganizers = dense
    ? organizers.slice(0, 1)
    : organizers.slice(0, 3);

  const shownLogos = new Set<string>(
    visibleOrganizers
      .map((o) => o.logo)
      .filter((logo): logo is string => Boolean(logo))
  );

  const visibleEventLogo =
    !dense &&
    !showLogoAsHero &&
    event.logoUrl &&
    !shownLogos.has(event.logoUrl)
      ? event.logoUrl
      : null;

  const hasEntityIcons =
    visibleOrganizers.length > 0 || Boolean(visibleEventLogo);

  const iconWrapperClass = cn(
    ICON_WRAPPER_BASE_CLASS,
    dense ? "w-6 h-6 sm:w-7 sm:h-7" : "w-8 h-8 sm:w-9 sm:h-9"
  );

  let metadataItems: EventMetadataItem[] = [];
  let hoverItems: EventHoverItem[] = [];

  if (dense) {
    const resolvedDense = resolveDenseEventMetadata(event, {
      metric: denseMetric,
      isUpcoming,
    });
    metadataItems = resolvedDense.metadataItems;
    hoverItems = resolvedDense.hoverItems;
  } else {
    const dateLabel = formatDateLabel(event);

    if (event.venueName && event.city) {
      hoverItems.push({
        key: "venue",
        label: event.venueName,
        className: "truncate text-neutral-300",
      });
      hoverItems.push({
        key: "city",
        label: event.city,
        className: "shrink-0 text-neutral-400",
      });
    } else if (event.city || event.venueName) {
      hoverItems.push({
        key: "location",
        label: event.city || event.venueName || "",
        className: "truncate text-neutral-300",
      });
      if (event.country && event.city) {
        hoverItems.push({
          key: "country",
          label: event.country,
          className: "shrink-0 text-neutral-400",
        });
      }
    } else if (event.seriesName) {
      hoverItems.push({
        key: "series",
        label: event.seriesName,
        className: "truncate text-neutral-300",
      });
    } else if (orgDisplayLabel) {
      hoverItems.push({
        key: "org",
        label: orgDisplayLabel,
        className: "truncate text-neutral-300",
      });
    }

    if (isUpcoming) {
      metadataItems.push({
        key: "status",
        label: "Upcoming",
        className: "shrink-0 font-bold text-amber-400",
      });
    }

    if (denseMetric === "views" && event.totalViews > 0) {
      metadataItems.push({
        key: "views",
        label: `${formatViews(event.totalViews)} views`,
        className: "shrink-0 text-neutral-400",
      });
    } else if (event.battlesCount > 0) {
      metadataItems.push({
        key: "battles",
        label: formatBattlesLabel(event.battlesCount),
        className: "shrink-0 text-neutral-400",
      });
    }

    if (dateLabel) {
      metadataItems.push({
        key: "date",
        label: dateLabel,
        isDate: true,
        className: cn(
          "inline-flex items-center gap-1 min-w-0",
          isUpcoming ? "text-amber-400/80" : "text-neutral-400"
        ),
      });
    }
  }

  const hasHoverLine = hoverItems.length > 0;

  return (
    <article
      className={cn(
        "group relative h-full flex flex-col bg-black border rounded-none transition-all duration-300 hover:z-30 focus-within:z-30 transform-gpu",
        isUpcoming
          ? "border-amber-500/40 hover:border-amber-400/80"
          : "border-neutral-900 hover:border-neutral-700"
      )}
    >
      {/* Stretched Card Link (keeps league/event icon links as valid siblings) */}
      <Link
        href={`/event/${event.slug}`}
        aria-label={event.eventName || "View event"}
        className="absolute inset-0 z-10"
      />

      {/* Visual Container */}
      <figure className="relative aspect-video w-full overflow-hidden bg-neutral-950 m-0">
        {displayPoster ? (
          <Image
            src={displayPoster}
            alt={event.posterAlt || event.eventName}
            fill
            sizes={thumbnailSizes}
            className="absolute inset-0 w-full h-full object-cover object-center transition-all duration-300 ease-out group-hover:opacity-90 grayscale-[0.3] group-hover:grayscale-0 scale-100 group-hover:scale-[1.05]"
          />
        ) : displayLogo ? (
          <div
            data-testid="event-logo-backdrop"
            className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-neutral-900/90 to-black p-6 pb-10"
          >
            <div className="relative w-full h-full max-w-[68%]">
              <Image
                src={displayLogo}
                alt={event.logoAlt || event.eventName}
                fill
                sizes={thumbnailSizes}
                className="object-contain grayscale-[0.2] group-hover:grayscale-0 transition-all duration-300 ease-out group-hover:scale-[1.05]"
              />
            </div>
          </div>
        ) : (
          <div
            data-testid="event-fallback-backdrop"
            className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-neutral-900/70 to-black"
          >
            <Calendar
              aria-hidden="true"
              className="w-8 h-8 text-neutral-800 group-hover:text-neutral-700 transition-colors"
            />
          </div>
        )}

        {/* Bottom Dark Gradient Overlay */}
        <div
          data-testid="event-bottom-gradient"
          className={cn(
            "absolute inset-x-0 bottom-0 bg-gradient-to-t pointer-events-none z-10",
            dense
              ? "h-1/2 from-black/90 via-black/45 to-transparent"
              : "h-3/5 from-black/95 via-black/60 to-transparent"
          )}
        />
      </figure>

      {/* Bottom Overlay: sibling of <figure> so underneath tooltips are never clipped */}
      <div
        data-testid="event-compact-bottom-bar"
        className={cn(
          "absolute z-20 flex items-center justify-between gap-2 pointer-events-none",
          dense ? "bottom-2 left-2 right-2" : "bottom-2.5 left-2.5 right-2.5"
        )}
      >
        <div className="min-w-0 flex-1 flex flex-col justify-center gap-[1px] sm:gap-0.5">
          <h2
            className={cn(
              "font-extrabold leading-[1.1] text-white group-hover:text-neutral-200 transition-colors w-full overflow-hidden",
              dense ? "text-xs" : "text-xs sm:text-sm"
            )}
          >
            <MarqueeText playOnGroupHover className="w-full">
              {event.eventName}
            </MarqueeText>
          </h2>

          <div className="relative h-[11px] flex items-center overflow-hidden">
            <div
              data-testid="event-metadata-row"
              className={cn(
                "flex items-center gap-1.5 leading-none whitespace-nowrap overflow-hidden font-semibold uppercase tracking-wider w-full",
                dense ? "text-[9px] sm:text-[10px]" : "text-[10px]",
                hasHoverLine &&
                  "transition-opacity duration-200 sm:group-hover:opacity-0"
              )}
            >
              {metadataItems.map((item, idx) => (
                <Fragment key={item.key}>
                  {idx > 0 && (
                    <div
                      className={cn(
                        "w-1 h-1 rounded-none bg-neutral-600 shrink-0",
                        (item.desktopOnly || metadataItems[idx - 1]?.desktopOnly) &&
                          "hidden sm:block"
                      )}
                    />
                  )}
                  {item.isDate ? (
                    <span
                      data-testid="event-primary-date"
                      className={item.className}
                    >
                      <Calendar
                        aria-hidden="true"
                        className="w-2.5 h-2.5 shrink-0 opacity-75"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                  ) : (
                    <span className={item.className}>{item.label}</span>
                  )}
                </Fragment>
              ))}
            </div>

            {hasHoverLine && (
              <div
                data-testid="event-hover-meta"
                className="hidden sm:flex items-center gap-1.5 absolute inset-0 opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 text-[10px] leading-none whitespace-nowrap overflow-hidden font-semibold uppercase tracking-wider"
              >
                {hoverItems.map((item, idx) => (
                  <Fragment key={item.key}>
                    {idx > 0 && (
                      <div className="w-1 h-1 rounded-none bg-neutral-600 shrink-0" />
                    )}
                    <span className={item.className}>{item.label}</span>
                  </Fragment>
                ))}
              </div>
            )}
          </div>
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
                          sizes="36px"
                          className="object-cover"
                        />
                      ) : (
                        <FallbackAvatar
                          name={label}
                          className="w-full h-full text-xs sm:text-sm border-0"
                        />
                      )}
                    </span>
                  );

                  const tooltip = (
                    <EventEntityTooltip label={label} dense={dense} />
                  );

                  return org.slug ? (
                    <Link
                      key={org.id || org.name || idx}
                      href={`/league/${org.slug}`}
                      aria-label={label}
                      className={iconWrapperClass}
                    >
                      {innerImage}
                      {tooltip}
                    </Link>
                  ) : (
                    <div
                      key={org.id || org.name || idx}
                      className={iconWrapperClass}
                    >
                      {innerImage}
                      {tooltip}
                    </div>
                  );
                })}
              </div>
            )}

            {visibleEventLogo && (
              <div
                data-testid="event-logo-icon"
                className={iconWrapperClass}
              >
                <span className={ICON_IMAGE_BOX_CLASS}>
                  <Image
                    src={visibleEventLogo}
                    alt={`${event.eventName} logo`}
                    fill
                    sizes="36px"
                    className="object-cover"
                  />
                </span>
                <EventEntityTooltip
                  label={event.seriesName || event.eventName}
                  dense={dense}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
