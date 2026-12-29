"use client";

import { Fragment } from "react";
import Link from "next/link";
import Image from "next/image";
import { cn, formatDate, formatMatchFormat } from "@/lib/utils";
import { Calendar, SquarePlay } from "@/components/ui/icons";
import { MarqueeText } from "@/components/ui/marquee-text";
import { formatOrganizersLabel } from "@/lib/utils/event-organizers";
import {
  ContenderMatchupFallback,
  FallbackAvatar,
  formatViews,
  groupParticipantsByTeam,
} from "./battle-card-shared";

export interface CompactOrganizerBadge {
  id?: string;
  name: string;
  slug: string | null;
  logo: string | null;
}

export interface CompactEntityBadges {
  organizers: CompactOrganizerBadge[];
  orgDisplayLabel: string;
  event: { name: string; slug: string | null; logo: string } | null;
  tournament: {
    name: string;
    slug: string | null;
    stage: string | null;
    logo: string;
    label: string;
  } | null;
}

export interface CompactMetadataTag {
  key: "format" | "type";
  label: string;
  colorClass: string;
}

export interface CompactMetadataTagsResult {
  isTournament: boolean;
  tags: CompactMetadataTag[];
}

export type CompactDateContext = "event" | "published";

export type CompactDenseMetric = "event" | "published" | "views";

export interface CompactMetadataItem {
  key: string;
  label: string;
  className: string;
  dateKind?: "event" | "published";
  desktopOnly?: boolean;
}

export interface CompactHoverItem {
  key: string;
  label: string;
  className: string;
}

export interface CompactDateInfo {
  primary: { kind: "event" | "published"; label: string } | null;
  secondaryHoverLabel: string | null;
}

function extractYearLabel(dateString?: string | null): string | null {
  if (!dateString) return null;
  const safeDateString =
    typeof dateString === "string" ? dateString.replace(" ", "T") : dateString;
  const parsed = new Date(safeDateString);
  if (Number.isNaN(parsed.getTime())) return null;
  return String(parsed.getUTCFullYear());
}

export function resolveDenseMetadata(
  battle: any,
  {
    metric,
    isUpcoming,
    isUnreleased,
    dateInfo,
  }: {
    metric: CompactDenseMetric;
    isUpcoming: boolean;
    isUnreleased: boolean;
    dateInfo: CompactDateInfo;
  }
): {
  metadataItems: CompactMetadataItem[];
  hoverItems: CompactHoverItem[];
} {
  const metadataItems: CompactMetadataItem[] = [];
  const hoverItems: CompactHoverItem[] = [];

  if (battle.eventName) {
    hoverItems.push({
      key: "event",
      label: battle.eventName,
      className: "truncate text-neutral-300",
    });
  }

  if (isUpcoming) {
    metadataItems.push({
      key: "status",
      label: "Upcoming",
      className: "shrink-0 font-bold text-amber-400",
    });
    if (dateInfo.primary) {
      metadataItems.push({
        key: "date",
        label: dateInfo.primary.label,
        dateKind: dateInfo.primary.kind,
        desktopOnly: true,
        className: "hidden sm:inline-flex items-center gap-1 min-w-0 text-amber-400/80",
      });
    }
    return { metadataItems, hoverItems };
  }

  if (isUnreleased) {
    metadataItems.push({
      key: "status",
      label: "Unreleased",
      className: "shrink-0 font-bold text-neutral-500",
    });
    if (dateInfo.primary) {
      metadataItems.push({
        key: "date",
        label: dateInfo.primary.label,
        dateKind: dateInfo.primary.kind,
        desktopOnly: true,
        className: "hidden sm:inline-flex items-center gap-1 min-w-0 text-neutral-500",
      });
    }
    return { metadataItems, hoverItems };
  }

  if (metric === "views" && battle.viewCount > 0) {
    metadataItems.push({
      key: "views",
      label: `${formatViews(battle.viewCount)} views`,
      className: "shrink-0 text-neutral-400",
    });

    const yearLabel =
      (battle.yearInt ? String(battle.yearInt) : null) ||
      extractYearLabel(battle.eventDate) ||
      extractYearLabel(battle.youtubePublishedAt);

    if (yearLabel) {
      metadataItems.push({
        key: "year",
        label: yearLabel,
        desktopOnly: true,
        className: "hidden sm:inline shrink-0 text-neutral-500",
      });
    }
    return { metadataItems, hoverItems };
  }

  if (dateInfo.primary) {
    metadataItems.push({
      key: "date",
      label: dateInfo.primary.label,
      dateKind: dateInfo.primary.kind,
      className: "inline-flex items-center gap-1 min-w-0 text-neutral-400",
    });
  } else if (battle.viewCount > 0) {
    metadataItems.push({
      key: "views",
      label: `${formatViews(battle.viewCount)} views`,
      className: "shrink-0 text-neutral-400",
    });
  }

  return { metadataItems, hoverItems };
}

export function resolveCompactDates(
  battle: any,
  dateContext: CompactDateContext = "event",
  isUpcoming = false,
  isUnreleased = false
): CompactDateInfo {
  const eventDateLabel = battle.eventDate
    ? formatDate(battle.eventDate)
    : battle.yearInt
      ? String(battle.yearInt)
      : null;
  const publishedDateLabel =
    !isUpcoming && !isUnreleased && battle.youtubePublishedAt
      ? formatDate(battle.youtubePublishedAt)
      : null;

  if (isUpcoming || isUnreleased) {
    return {
      primary: eventDateLabel ? { kind: "event", label: eventDateLabel } : null,
      secondaryHoverLabel: null,
    };
  }

  if (dateContext === "published") {
    if (publishedDateLabel) {
      return {
        primary: { kind: "published", label: publishedDateLabel },
        secondaryHoverLabel:
          eventDateLabel && eventDateLabel !== publishedDateLabel
            ? `Held ${eventDateLabel}`
            : null,
      };
    }
    return {
      primary: eventDateLabel ? { kind: "event", label: eventDateLabel } : null,
      secondaryHoverLabel: null,
    };
  }

  if (eventDateLabel) {
    return {
      primary: { kind: "event", label: eventDateLabel },
      secondaryHoverLabel:
        publishedDateLabel && publishedDateLabel !== eventDateLabel
          ? `Uploaded ${publishedDateLabel}`
          : null,
    };
  }

  return {
    primary: publishedDateLabel
      ? { kind: "published", label: publishedDateLabel }
      : null,
    secondaryHoverLabel: null,
  };
}

export function resolveCompactMetadataTags(
  battle: any
): CompactMetadataTagsResult {
  const tags: CompactMetadataTag[] = [];

  const rawFormat =
    typeof battle.battleFormat === "string" ? battle.battleFormat.trim() : "";
  if (rawFormat && rawFormat.toLowerCase() !== "1v1") {
    tags.push({
      key: "format",
      label: formatMatchFormat(rawFormat),
      colorClass: "text-neutral-200",
    });
  }

  const rawClass =
    typeof battle.battleClass === "string" ? battle.battleClass.trim() : "";
  const isTournament = rawClass === "tournament";

  if (isTournament) {
    const rawStage =
      typeof battle.tournamentStage === "string"
        ? battle.tournamentStage.trim()
        : "";
    tags.push({
      key: "type",
      label: rawStage || "Tournament",
      colorClass: "text-purple-400",
    });
  } else if (rawClass === "promo_tryout") {
    tags.push({
      key: "type",
      label: "Promo Tryout",
      colorClass: "text-indigo-300",
    });
  } else if (rawClass === "promo") {
    tags.push({
      key: "type",
      label: "Promo",
      colorClass: "text-indigo-400",
    });
  } else if (rawClass === "tryout") {
    tags.push({
      key: "type",
      label: "Tryout",
      colorClass: "text-slate-400",
    });
  }

  return { isTournament, tags };
}

export function resolveCompactEntityBadges(battle: any): CompactEntityBadges {
  const rawOrgs: CompactOrganizerBadge[] =
    Array.isArray(battle.organizations) && battle.organizations.length > 0
      ? battle.organizations
          .filter((org: any) => org && (org.name || org.logo))
          .map((org: any) => ({
            id: org.id,
            name: org.name || "",
            slug: org.slug || null,
            logo: org.logo || null,
          }))
      : battle.organizationName || battle.organizationLogo
        ? [
            {
              name: battle.organizationName || "",
              slug: battle.organizationSlug || null,
              logo: battle.organizationLogo || null,
            },
          ]
        : [];

  const orgDisplayLabel =
    rawOrgs.length > 1
      ? formatOrganizersLabel(rawOrgs)
      : rawOrgs[0]?.name || battle.organizationName || "";

  const shownLogos = new Set<string>(
    rawOrgs
      .slice(0, 3)
      .map((org) => org.logo)
      .filter((logo): logo is string => Boolean(logo))
  );

  const event =
    battle.eventLogo && !shownLogos.has(battle.eventLogo)
      ? {
          name: battle.eventName || "Event",
          slug: battle.eventSlug || null,
          logo: battle.eventLogo as string,
        }
      : null;

  if (event) {
    shownLogos.add(event.logo);
  }

  const tournament =
    battle.tournamentLogo && !shownLogos.has(battle.tournamentLogo)
      ? {
          name: battle.tournamentName || "Tournament",
          slug: battle.tournamentSlug || null,
          stage: battle.tournamentStage || null,
          logo: battle.tournamentLogo as string,
          label: battle.tournamentStage
            ? `${battle.tournamentName || "Tournament"} • ${battle.tournamentStage}`
            : battle.tournamentName || "Tournament",
        }
      : null;

  return {
    organizers: rawOrgs,
    orgDisplayLabel,
    event,
    tournament,
  };
}

const ICON_WRAPPER_BASE_CLASS =
  "group/icon relative block shrink-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70";
const ICON_IMAGE_BOX_CLASS =
  "relative block w-full h-full overflow-hidden rounded-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] transition-[filter] duration-150";
const ICON_LINK_HOVER_CLASS = "group-hover/icon:brightness-110";

function CompactEntityTooltip({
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
          data-testid="compact-tooltip-caret"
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

export function BattleCardCompact({
  battle,
  participantsWithLabels,
  useCoverImage = false,
  dense = false,
  dateContext = "event",
  denseMetric,
}: {
  battle: any;
  participantsWithLabels: any;
  useCoverImage?: boolean;
  dense?: boolean;
  dateContext?: CompactDateContext;
  denseMetric?: CompactDenseMetric;
}) {
  const effectiveParticipants =
    participantsWithLabels && participantsWithLabels.length > 0
      ? participantsWithLabels
      : battle.participants || [];

  const hasVideo =
    !!battle.youtubeId ||
    (typeof battle.thumbnailUrl === "string" &&
      (battle.thumbnailUrl.includes("img.youtube.com") ||
        battle.thumbnailUrl.includes("i.ytimg.com")));
  const isCustomCover = useCoverImage && !!battle.coverImageUrl;

  // In compact view, do not use the poster by default when there is no video yet.
  // Instead, leave displayThumbnail null so ContenderMatchupFallback (split avatar) renders.
  const displayThumbnail = isCustomCover
    ? battle.coverImageUrl
    : hasVideo
      ? battle.thumbnailUrl
      : null;

  const isHqDefault =
    typeof displayThumbnail === "string" &&
    displayThumbnail.includes("/hqdefault.jpg");
  const thumbnailSizes = dense
    ? "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
    : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw";

  const { isTournament, tags: exceptionTags } =
    resolveCompactMetadataTags(battle);
  const { organizers, orgDisplayLabel, event, tournament } =
    resolveCompactEntityBadges(battle);

  const visibleOrganizers = dense
    ? organizers.slice(0, 1)
    : organizers.slice(0, 3);
  const visibleEvent = dense ? null : event;
  const visibleTournament = dense ? null : tournament;
  const hasEntityIcons =
    visibleOrganizers.length > 0 ||
    Boolean(visibleEvent) ||
    Boolean(visibleTournament);
  const iconWrapperClass = cn(
    ICON_WRAPPER_BASE_CLASS,
    dense ? "w-6 h-6 sm:w-7 sm:h-7" : "w-8 h-8 sm:w-9 sm:h-9"
  );

  const isUpcoming = Boolean(
    battle.eventDate && new Date(battle.eventDate).getTime() > Date.now()
  );
  const isUnreleased = !battle.youtubeId;

  const dateInfo = resolveCompactDates(
    battle,
    dateContext,
    isUpcoming,
    isUnreleased
  );

  let hoverItems: CompactHoverItem[] = [];
  let metadataItems: CompactMetadataItem[] = [];

  if (dense) {
    const resolvedDense = resolveDenseMetadata(battle, {
      metric: denseMetric ?? dateContext,
      isUpcoming,
      isUnreleased,
      dateInfo,
    });
    metadataItems = resolvedDense.metadataItems;
    hoverItems = resolvedDense.hoverItems;
  } else {
    if (dateInfo.secondaryHoverLabel) {
      if (battle.eventName) {
        hoverItems.push({
          key: "event",
          label: battle.eventName,
          className: "truncate text-neutral-300",
        });
      }
      hoverItems.push({
        key: "secondary-date",
        label: dateInfo.secondaryHoverLabel,
        className: "shrink-0 text-neutral-400",
      });
    } else if (battle.eventName) {
      hoverItems.push({
        key: "event",
        label: battle.eventName,
        className: "truncate text-neutral-300",
      });
      if (battle.eventCity) {
        hoverItems.push({
          key: "city",
          label: battle.eventCity,
          className: "shrink-0 text-neutral-400",
        });
      }
    }

    if (isUpcoming) {
      metadataItems.push({
        key: "status",
        label: "Upcoming",
        className: "shrink-0 font-bold text-amber-400",
      });
    } else if (isUnreleased) {
      metadataItems.push({
        key: "status",
        label: "Unreleased",
        className: "shrink-0 font-bold text-neutral-500",
      });
    }

    for (const tag of exceptionTags) {
      metadataItems.push({
        key: tag.key,
        label: tag.label,
        className: cn("shrink-0 font-bold", tag.colorClass),
      });
    }

    if (!isUpcoming && !isUnreleased && battle.viewCount > 0) {
      metadataItems.push({
        key: "views",
        label: `${formatViews(battle.viewCount)} views`,
        className: "shrink-0 text-neutral-400",
      });
    }

    if (dateInfo.primary) {
      metadataItems.push({
        key: "date",
        label: dateInfo.primary.label,
        dateKind: dateInfo.primary.kind,
        className: cn(
          "inline-flex items-center gap-1 min-w-0",
          isUpcoming
            ? "text-amber-400/80"
            : isUnreleased
              ? "text-neutral-500"
              : "text-neutral-400"
        ),
      });
    }
  }
  const hasHoverLine = hoverItems.length > 0;

  const titleContent = (() => {
    const teamMap = groupParticipantsByTeam(effectiveParticipants);
    const teams = Object.values(teamMap);
    if (teams.length < 2) {
      return battle.title;
    }
    return teams.map((team: any[], tIdx: number) => (
      <span key={tIdx}>
        {tIdx > 0 && (
          <>
            {" "}
            <span className="text-[10px] font-black uppercase text-neutral-400 px-1 italic opacity-80">
              vs
            </span>{" "}
          </>
        )}
        {team.map((p: any, pIdx: number) => (
          <span key={pIdx}>
            {pIdx > 0 && (
              <>
                <span className="text-[10px] font-black uppercase text-neutral-400 px-1 italic opacity-80">
                  /
                </span>
                <wbr />
              </>
            )}
            {p.billedAs || p.billed_as || p.emceeName || p.emcee_name || ""}
            {(p.isUnofficial || p.is_unofficial) && (
              <span className="text-neutral-400 font-bold tracking-widest uppercase text-[0.6em] ml-1 align-middle border border-neutral-700 rounded-none px-1 py-0.5 bg-black/60">
                Unofficial
              </span>
            )}
          </span>
        ))}
      </span>
    ));
  })();

  return (
    <article
      className={cn(
        "group relative h-full flex flex-col bg-black border rounded-none transition-all duration-300 hover:z-30 focus-within:z-30 transform-gpu",
        isTournament
          ? "border-purple-500/40 hover:border-purple-400/80"
          : "border-neutral-900 hover:border-neutral-700"
      )}
    >
      {/* Stretched Card Link (keeps entity icon links as valid siblings rather than nested <a>) */}
      <Link
        href={`/battle/${battle.slug}`}
        aria-label={battle.title || "View battle"}
        className="absolute inset-0 z-10"
      />

      {/* Unobstructed Thumbnail with Bottom Gradient Overlay */}
      <figure className="relative aspect-video w-full overflow-hidden bg-neutral-950 m-0">
        {displayThumbnail ? (
          <Image
            src={displayThumbnail}
            alt={battle.title}
            fill
            sizes={thumbnailSizes}
            className={cn(
              "absolute inset-0 w-full h-full transition-all duration-300 ease-out group-hover:opacity-90 grayscale-[0.3] group-hover:grayscale-0 object-cover",
              isHqDefault && !isCustomCover && !battle.isPoster
                ? "scale-[1.34] group-hover:scale-[1.40]"
                : "scale-100 group-hover:scale-[1.05]"
            )}
          />
        ) : (
          <ContenderMatchupFallback
            participantsWithLabels={effectiveParticipants}
            title={battle.title}
            compact
          />
        )}

        {/* Compact Subtle Dark Gradient Overlay */}
        <div
          data-testid="compact-bottom-gradient"
          className={cn(
            "absolute inset-x-0 bottom-0 bg-gradient-to-t pointer-events-none z-10",
            dense
              ? "h-1/2 from-black/90 via-black/45 to-transparent"
              : "h-3/5 from-black/95 via-black/60 to-transparent"
          )}
        />
      </figure>

      {/* Bottom Overlay: sibling of <figure> so underneath tooltips are never clipped by figure overflow-hidden */}
      <div
        data-testid="compact-bottom-bar"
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
            <MarqueeText
              playOnGroupHover
              className="w-full"
              separator={
                <span className="text-[10px] font-black uppercase text-neutral-400 italic opacity-80">
                  vs
                </span>
              }
            >
              {titleContent}
            </MarqueeText>
          </h2>

          {/* Inline Exception Tags + Metadata with Optional Desktop Hover Event/Secondary Date Cross-Fade */}
          <div className="relative h-[11px] flex items-center overflow-hidden">
            <div
              data-testid="compact-metadata-row"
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
                  {item.dateKind ? (
                    <span
                      data-testid="compact-primary-date"
                      data-date-kind={item.dateKind}
                      className={item.className}
                    >
                      {item.dateKind === "published" ? (
                        <SquarePlay
                          aria-hidden="true"
                          className="w-2.5 h-2.5 shrink-0 opacity-75"
                        />
                      ) : (
                        <Calendar
                          aria-hidden="true"
                          className="w-2.5 h-2.5 shrink-0 opacity-75"
                        />
                      )}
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
                data-testid="compact-hover-event"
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
            data-testid="compact-entity-icons"
            className="relative z-30 shrink-0 flex items-center gap-1.5 pointer-events-auto"
          >
            {/* League / Organization Logo(s) */}
            {visibleOrganizers.length > 0 && (
              <div
                data-testid="compact-league-icon"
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
                    <CompactEntityTooltip label={label} dense={dense} />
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

            {/* Event Logo (shown when logo exists and not dense) */}
            {visibleEvent &&
              (visibleEvent.slug ? (
                <Link
                  data-testid="compact-event-icon"
                  href={`/event/${visibleEvent.slug}`}
                  aria-label={visibleEvent.name}
                  className={iconWrapperClass}
                >
                  <span
                    className={cn(
                      ICON_IMAGE_BOX_CLASS,
                      ICON_LINK_HOVER_CLASS
                    )}
                  >
                    <Image
                      src={visibleEvent.logo}
                      alt={visibleEvent.name}
                      fill
                      sizes="36px"
                      className="object-cover"
                    />
                  </span>
                  <CompactEntityTooltip
                    label={visibleEvent.name}
                    dense={dense}
                  />
                </Link>
              ) : (
                <div
                  data-testid="compact-event-icon"
                  className={iconWrapperClass}
                >
                  <span className={ICON_IMAGE_BOX_CLASS}>
                    <Image
                      src={visibleEvent.logo}
                      alt={visibleEvent.name}
                      fill
                      sizes="36px"
                      className="object-cover"
                    />
                  </span>
                  <CompactEntityTooltip
                    label={visibleEvent.name}
                    dense={dense}
                  />
                </div>
              ))}

            {/* Tournament Logo (shown when logo exists and not dense) */}
            {visibleTournament &&
              (visibleTournament.slug ? (
                <Link
                  data-testid="compact-tournament-icon"
                  href={`/tournament/${visibleTournament.slug}`}
                  aria-label={visibleTournament.label}
                  className={iconWrapperClass}
                >
                  <span
                    className={cn(
                      ICON_IMAGE_BOX_CLASS,
                      ICON_LINK_HOVER_CLASS
                    )}
                  >
                    <Image
                      src={visibleTournament.logo}
                      alt={visibleTournament.name}
                      fill
                      sizes="36px"
                      className="object-cover"
                    />
                  </span>
                  <CompactEntityTooltip
                    label={visibleTournament.label}
                    dense={dense}
                  />
                </Link>
              ) : (
                <div
                  data-testid="compact-tournament-icon"
                  className={iconWrapperClass}
                >
                  <span className={ICON_IMAGE_BOX_CLASS}>
                    <Image
                      src={visibleTournament.logo}
                      alt={visibleTournament.name}
                      fill
                      sizes="36px"
                      className="object-cover"
                    />
                  </span>
                  <CompactEntityTooltip
                    label={visibleTournament.label}
                    dense={dense}
                  />
                </div>
              ))}
          </div>
        )}
      </div>
    </article>
  );
}
