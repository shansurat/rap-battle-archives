"use client";

import { Fragment, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Calendar, MapPin, Trophy } from "@/components/ui/icons";
import { MarqueeText } from "@/components/ui/marquee-text";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import type { MappedLeague } from "./data";
import {
  formatOperatingStatusLabel,
  formatOrganizationTypeLabel,
  type LeagueSortBy,
} from "./filter-leagues";

function formatCountLabel(
  count: number,
  singular: string,
  plural: string
): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;
}

function MetadataDot() {
  return (
    <span
      aria-hidden="true"
      className="w-1 h-1 rounded-none bg-neutral-600 shrink-0"
    />
  );
}

export function LeagueCardCompact({
  league,
  sortBy = "battles",
}: {
  league: MappedLeague;
  sortBy?: LeagueSortBy;
}) {
  const [logoFit, setLogoFit] = useState<"cover" | "contain">("cover");

  const handleLogoLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (!naturalWidth || !naturalHeight) return;
    const ratio = naturalWidth / naturalHeight;
    setLogoFit(ratio >= 0.85 && ratio <= 1.18 ? "cover" : "contain");
  };

  const initial = (league.name || "?").charAt(0).toUpperCase();
  const isHiatus = league.operatingStatus === "hiatus";
  const isDefunct = league.operatingStatus === "defunct";
  const showStatusBadge = isHiatus || isDefunct;
  const statusLabel = formatOperatingStatusLabel(league.operatingStatus);
  const typeLabel = formatOrganizationTypeLabel(league.organizationType);
  const isNonLeague = league.organizationType !== "league";

  // Row 2: Identity at rest (Est. Year + Founder / Type, deprioritizing country)
  // Desktop hover cross-fades to Country / Aliases / Type not shown at rest
  const originItems: Array<{ key: string; node: ReactNode }> = [];
  const shownIdentityKeys = new Set<string>();

  if (league.yearEstablished) {
    shownIdentityKeys.add("year");
    originItems.push({
      key: "year",
      node: (
        <span className="inline-flex items-center gap-1 shrink-0 tabular-nums text-neutral-300">
          <Calendar
            aria-hidden="true"
            className="w-3 h-3 shrink-0 opacity-70"
          />
          <span>Est. {league.yearEstablished}</span>
        </span>
      ),
    });
  }

  if (league.founder) {
    shownIdentityKeys.add("founder");
    originItems.push({
      key: "founder",
      node: (
        <span className="truncate text-neutral-400">
          Founded by {league.founder}
        </span>
      ),
    });
  } else if (isNonLeague) {
    shownIdentityKeys.add("type");
    originItems.push({
      key: "type-origin",
      node: <span className="truncate text-neutral-400">{typeLabel}</span>,
    });
  } else if (originItems.length === 0 && league.aliases.length > 0) {
    shownIdentityKeys.add("aliases");
    originItems.push({
      key: "aliases-origin",
      node: (
        <span className="truncate text-neutral-400">
          AKA {league.aliases.slice(0, 2).join(", ")}
        </span>
      ),
    });
  } else if (originItems.length === 0 && league.country) {
    shownIdentityKeys.add("country");
    originItems.push({
      key: "country-fallback",
      node: (
        <span className="inline-flex items-center gap-1 min-w-0 text-neutral-400">
          <MapPin
            aria-hidden="true"
            className="w-3 h-3 shrink-0 opacity-65"
          />
          <span className="truncate">{league.country}</span>
        </span>
      ),
    });
  }

  const hoverIdentityItems: Array<{ key: string; node: ReactNode }> = [];
  if (!shownIdentityKeys.has("country") && league.country) {
    hoverIdentityItems.push({
      key: "hover-country",
      node: (
        <span className="inline-flex items-center gap-1 shrink-0 text-neutral-300">
          <MapPin
            aria-hidden="true"
            className="w-3 h-3 shrink-0 opacity-70"
          />
          <span>{league.country}</span>
        </span>
      ),
    });
  }
  if (!shownIdentityKeys.has("aliases") && league.aliases.length > 0) {
    hoverIdentityItems.push({
      key: "hover-aliases",
      node: (
        <span className="truncate text-neutral-400">
          AKA {league.aliases.slice(0, 2).join(", ")}
        </span>
      ),
    });
  } else if (!shownIdentityKeys.has("type") && isNonLeague) {
    hoverIdentityItems.push({
      key: "hover-type",
      node: <span className="truncate text-neutral-400">{typeLabel}</span>,
    });
  }

  const hasOriginRow = originItems.length > 0 || hoverIdentityItems.length > 0;
  const hasOriginHover = originItems.length > 0 && hoverIdentityItems.length > 0;

  // Row 3: Sort-aware Metrics (at rest + desktop hover cross-fade)
  const restStatItems: Array<{ key: string; node: ReactNode }> = [];
  const shownMetricKeys = new Set<string>();

  const pushBattles = () => {
    if (league.battlesCount <= 0 || shownMetricKeys.has("battles")) return;
    shownMetricKeys.add("battles");
    restStatItems.push({
      key: "battles",
      node: (
        <span className="shrink-0">
          {formatCountLabel(league.battlesCount, "battle", "battles")}
        </span>
      ),
    });
  };

  const pushEvents = () => {
    if (league.eventsCount <= 0 || shownMetricKeys.has("events")) return;
    shownMetricKeys.add("events");
    restStatItems.push({
      key: "events",
      node: (
        <span className="shrink-0">
          {formatCountLabel(league.eventsCount, "event", "events")}
        </span>
      ),
    });
  };

  const pushViews = () => {
    if (league.totalViews <= 0 || shownMetricKeys.has("views")) return;
    shownMetricKeys.add("views");
    restStatItems.push({
      key: "views",
      node: (
        <span className="shrink-0">{`${formatViews(league.totalViews)} views`}</span>
      ),
    });
  };

  const pushSubscribers = () => {
    if (league.subscriberCount <= 0 || shownMetricKeys.has("subscribers")) return;
    shownMetricKeys.add("subscribers");
    restStatItems.push({
      key: "subscribers",
      node: (
        <span className="shrink-0">{`${formatViews(league.subscriberCount)} subs`}</span>
      ),
    });
  };

  const pushTournaments = () => {
    if (league.tournamentsCount <= 0 || shownMetricKeys.has("tournaments")) return;
    shownMetricKeys.add("tournaments");
    restStatItems.push({
      key: "tournaments",
      node: (
        <span className="inline-flex items-center gap-1 shrink-0 text-amber-400/90">
          <Trophy solid aria-hidden="true" className="w-2.5 h-2.5 shrink-0" />
          <span>
            {formatCountLabel(
              league.tournamentsCount,
              "tournament",
              "tournaments"
            )}
          </span>
        </span>
      ),
    });
  };

  if (sortBy === "events") {
    pushEvents();
    pushBattles();
  } else if (sortBy === "views") {
    pushViews();
    pushBattles();
  } else if (sortBy === "subscribers") {
    pushSubscribers();
    pushBattles();
  } else if (sortBy === "tournaments") {
    pushTournaments();
    pushBattles();
  } else {
    pushBattles();
    pushEvents();
  }

  // Graceful fallback when primary counters are zero
  if (restStatItems.length === 0) {
    pushSubscribers();
    pushViews();
    pushTournaments();
  }
  if (restStatItems.length === 0) {
    restStatItems.push({
      key: "type-fallback",
      node: <span className="truncate text-neutral-400">{typeLabel}</span>,
    });
  }

  // Build complementary hover metrics
  const hoverStatItems: Array<{ key: string; node: ReactNode }> = [];

  if (!shownMetricKeys.has("views") && league.totalViews > 0) {
    hoverStatItems.push({
      key: "hover-views",
      node: (
        <span className="shrink-0 text-neutral-200">{`${formatViews(league.totalViews)} views`}</span>
      ),
    });
  }
  if (!shownMetricKeys.has("subscribers") && league.subscriberCount > 0) {
    hoverStatItems.push({
      key: "hover-subs",
      node: (
        <span className="shrink-0 text-neutral-300">{`${formatViews(league.subscriberCount)} subs`}</span>
      ),
    });
  }
  if (
    !shownMetricKeys.has("events") &&
    league.eventsCount > 0 &&
    hoverStatItems.length < 2
  ) {
    hoverStatItems.push({
      key: "hover-events",
      node: (
        <span className="shrink-0 text-neutral-300">
          {formatCountLabel(league.eventsCount, "event", "events")}
        </span>
      ),
    });
  }
  if (!shownMetricKeys.has("tournaments") && league.tournamentsCount > 0) {
    hoverStatItems.push({
      key: "hover-tournaments",
      node: (
        <span
          title={formatCountLabel(
            league.tournamentsCount,
            "tournament",
            "tournaments"
          )}
          className="inline-flex items-center gap-0.5 shrink-0 font-bold text-amber-400"
        >
          <Trophy solid aria-hidden="true" className="w-2.5 h-2.5 shrink-0" />
          <span>{league.tournamentsCount}</span>
        </span>
      ),
    });
  }

  const hasStatsHover = hoverStatItems.length > 0;

  return (
    <Link
      href={`/league/${league.slug}`}
      title={league.name}
      className="group block h-full outline-none focus-visible:ring-1 focus-visible:ring-ring"
    >
      <article
        data-testid="league-compact-card"
        className="relative h-full flex flex-row items-stretch bg-neutral-950 border border-neutral-900 hover:border-neutral-700 rounded-none transition-all duration-300 transform-gpu"
      >
        {/* Clipped Ambient Blurred Logo Backdrop */}
        {league.logoUrl && (
          <div
            aria-hidden="true"
            data-testid="league-compact-backdrop"
            className="absolute inset-0 overflow-hidden pointer-events-none"
          >
            <Image
              src={league.logoUrl}
              alt=""
              aria-hidden="true"
              fill
              sizes="360px"
              className="object-cover scale-125 blur-2xl saturate-150 brightness-[0.4] pointer-events-none select-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/45 via-black/65 to-black/85 pointer-events-none" />
          </div>
        )}

        {/* Inset Left 1:1 Square Logo */}
        <figure
          data-testid="league-compact-media"
          className="relative z-10 w-[76px] sm:w-[88px] shrink-0 pl-2.5 py-2.5 sm:pl-3 sm:py-3 flex items-center justify-center m-0"
        >
          <div className="relative w-full aspect-square flex items-center justify-center">
            {league.logoUrl ? (
              <div
                data-testid="league-compact-logo-frame"
                data-fit-mode={logoFit}
                className={cn(
                  "relative w-full h-full rounded-none overflow-hidden shadow-[0_6px_16px_rgba(0,0,0,0.75)]",
                  logoFit === "contain" && "bg-black/50 p-1.5"
                )}
              >
                <Image
                  src={league.logoUrl}
                  alt={league.logoAlt || league.name}
                  fill
                  sizes="88px"
                  onLoad={handleLogoLoad}
                  className={cn(
                    "transition-all duration-300 ease-out grayscale-[0.15] group-hover:grayscale-0 group-hover:brightness-110",
                    logoFit === "contain"
                      ? "object-contain p-1"
                      : "object-cover"
                  )}
                />
              </div>
            ) : (
              <div
                data-testid="league-logo-fallback"
                className="relative w-full h-full flex items-center justify-center bg-black/50 border border-neutral-800/80 rounded-none select-none"
              >
                <span className="font-black text-2xl sm:text-3xl tracking-tighter text-neutral-600 group-hover:text-neutral-400 transition-colors">
                  {initial}
                </span>
              </div>
            )}
          </div>
        </figure>

        {/* Right 3-Row Scannable Metadata Stack */}
        <div
          data-testid="league-compact-body"
          className="relative z-10 min-w-0 flex-1 py-2.5 px-3 sm:py-3 sm:px-3.5 flex flex-col justify-between gap-2"
        >
          <div className="min-w-0 flex flex-col gap-1">
            {/* Row 1: Name + Optional Non-Active Status */}
            <div className="flex items-center justify-between gap-2">
              <h2 className="min-w-0 flex-1 font-extrabold text-xs sm:text-sm leading-tight text-white group-hover:text-neutral-200 transition-colors overflow-hidden">
                <MarqueeText playOnGroupHover className="w-full">
                  {league.name}
                </MarqueeText>
              </h2>
              {showStatusBadge && (
                <span
                  data-testid="league-status-badge"
                  className={cn(
                    "shrink-0 text-[9px] font-bold uppercase tracking-wider",
                    isHiatus ? "text-amber-400/90" : "text-neutral-500"
                  )}
                >
                  {statusLabel}
                </span>
              )}
            </div>

            {/* Row 2: Country & Est. Year (hover cross-fade to Founder / Aliases / Type) */}
            {hasOriginRow && (
              <div
                data-testid="league-origin-row"
                className="relative h-[15px] flex items-center overflow-hidden text-[11px] leading-tight text-neutral-400"
              >
                {originItems.length > 0 && (
                  <div
                    data-testid="league-origin-rest"
                    className={cn(
                      "flex items-center gap-1.5 min-w-0 w-full whitespace-nowrap overflow-hidden",
                      hasOriginHover &&
                        "transition-opacity duration-200 sm:group-hover:opacity-0"
                    )}
                  >
                    {originItems.map((item, idx) => (
                      <Fragment key={item.key}>
                        {idx > 0 && <MetadataDot />}
                        {item.node}
                      </Fragment>
                    ))}
                  </div>
                )}

                {hasOriginHover && (
                  <div
                    data-testid="league-hover-identity"
                    className="hidden sm:flex items-center gap-1.5 absolute inset-0 opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap overflow-hidden"
                  >
                    {hoverIdentityItems.map((item, idx) => (
                      <Fragment key={item.key}>
                        {idx > 0 && <MetadataDot />}
                        {item.node}
                      </Fragment>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Row 3: Sort-Aware Stats (with Desktop Hover Reach Metrics Cross-Fade) */}
          <div className="relative h-[14px] flex items-center overflow-hidden pt-0.5">
            <div
              data-testid="league-metadata-row"
              className={cn(
                "flex items-center gap-1.5 min-w-0 w-full text-[10px] leading-none font-semibold uppercase tracking-wider text-neutral-300/90 whitespace-nowrap overflow-hidden",
                hasStatsHover &&
                  "transition-opacity duration-200 sm:group-hover:opacity-0"
              )}
            >
              {restStatItems.map((item, idx) => (
                <Fragment key={item.key}>
                  {idx > 0 && <MetadataDot />}
                  {item.node}
                </Fragment>
              ))}
            </div>

            {hasStatsHover && (
              <div
                data-testid="league-hover-stats"
                className="hidden sm:flex items-center gap-1.5 absolute inset-0 opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 text-[10px] leading-none font-semibold uppercase tracking-wider whitespace-nowrap overflow-hidden"
              >
                {hoverStatItems.map((item, idx) => (
                  <Fragment key={item.key}>
                    {idx > 0 && <MetadataDot />}
                    {item.node}
                  </Fragment>
                ))}
              </div>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
