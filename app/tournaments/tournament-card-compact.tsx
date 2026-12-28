"use client";

import { Fragment, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Calendar, Maximize, Trophy } from "@/components/ui/icons";
import { ImageLightbox, type LightboxItem } from "@/components/ui/image-lightbox";
import { MarqueeText } from "@/components/ui/marquee-text";
import { FallbackAvatar, formatViews } from "@/app/battles/cards/battle-card-shared";
import type { MappedTournament } from "./data";
import { isOngoingTournament } from "./filter-tournaments";

export type TournamentCompactMetric = "year" | "battles" | "views";

type BannerFitMode = "cover" | "narrow" | "ultra-wide";

function formatBattlesLabel(count: number): string {
  return `${count} ${count === 1 ? "battle" : "battles"}`;
}

const ICON_WRAPPER_BASE_CLASS =
  "group/icon relative block shrink-0 w-7 h-7 sm:w-8 sm:h-8 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70";
const ICON_IMAGE_BOX_CLASS =
  "relative block w-full h-full overflow-hidden rounded-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] transition-[filter] duration-150";
const ICON_LINK_HOVER_CLASS = "group-hover/icon:brightness-110";

function TournamentEntityTooltip({ label }: { label: string }) {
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
          data-testid="tournament-tooltip-caret"
          className="absolute w-2.5 h-2.5 bg-neutral-800 border-solid border-neutral-700 right-[9px] sm:right-[11px]"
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

function MetadataDot() {
  return (
    <span
      aria-hidden="true"
      className="w-1 h-1 rounded-none bg-neutral-600 shrink-0"
    />
  );
}

export function TournamentCardCompact({
  tournament,
  useTournamentLogo = false,
  metric = "year",
  currentYear,
}: {
  tournament: MappedTournament;
  useTournamentLogo?: boolean;
  metric?: TournamentCompactMetric;
  currentYear?: number;
}) {
  const [bannerFit, setBannerFit] = useState<BannerFitMode>("cover");
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const isOngoing = isOngoingTournament(tournament, currentYear);

  const showLogoAsHero =
    (useTournamentLogo && Boolean(tournament.logoUrl)) ||
    (!tournament.posterUrl && Boolean(tournament.logoUrl));
  const displayPoster = !showLogoAsHero ? tournament.posterUrl : null;
  const displayLogo = showLogoAsHero ? tournament.logoUrl : null;

  const handlePosterLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (!naturalWidth || !naturalHeight) return;
    const ratio = naturalWidth / naturalHeight;
    if (ratio >= 1.82 && ratio <= 2.18) {
      setBannerFit("cover");
    } else if (ratio < 1.82) {
      setBannerFit("narrow");
    } else {
      setBannerFit("ultra-wide");
    }
  };

  const lightboxImages: LightboxItem[] =
    Array.isArray(tournament.posters) && tournament.posters.length > 0
      ? tournament.posters.map((p) => ({
          src: p.url,
          alt: p.alt,
          caption: p.caption,
          credit: p.credit,
          sourceUrl: p.sourceUrl,
          isMain: p.isMain,
        }))
      : tournament.posterUrl
        ? [
            {
              src: tournament.posterUrl,
              alt: tournament.posterAlt || tournament.name,
              caption: tournament.name,
              isMain: true,
            },
          ]
        : [];

  const canOpenLightbox = Boolean(displayPoster && lightboxImages.length > 0);
  const posterButtonLabel = `View ${tournament.name} poster`;

  const hasChampion = Boolean(tournament.championNames);
  const uploadedCount = Math.min(
    tournament.uploadedBattlesCount ?? 0,
    tournament.battlesCount
  );
  const allUploaded =
    tournament.battlesCount > 0 && uploadedCount >= tournament.battlesCount;
  const uploadStatusLabel = `${uploadedCount}/${tournament.battlesCount} uploaded`;

  const showViewsAtRest = metric === "views" && tournament.totalViews > 0;
  const showBattlesAtRest = metric === "battles" && tournament.battlesCount > 0;

  // Build Row 2 Rest items
  const restItems: Array<{ key: string; node: ReactNode }> = [];

  if (showViewsAtRest) {
    restItems.push({
      key: "views",
      node: (
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-neutral-300">
          {`${formatViews(tournament.totalViews)} views`}
        </span>
      ),
    });
  } else if (showBattlesAtRest) {
    restItems.push({
      key: "battles",
      node: (
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-neutral-300">
          {formatBattlesLabel(tournament.battlesCount)}
        </span>
      ),
    });
  } else if (tournament.yearInt) {
    restItems.push({
      key: "year",
      node: (
        <span
          data-testid="tournament-year-row"
          className={cn(
            "inline-flex items-center gap-1 shrink-0 font-medium",
            isOngoing ? "text-amber-400/90" : "text-neutral-300"
          )}
        >
          <Calendar
            aria-hidden="true"
            className="w-3 h-3 shrink-0 opacity-75"
          />
          <span className="tabular-nums">{tournament.yearInt}</span>
        </span>
      ),
    });
  }

  if (hasChampion) {
    restItems.push({
      key: "champion",
      node: (
        <span
          data-testid="tournament-champion-row"
          className="inline-flex items-center gap-1 min-w-0 text-neutral-200"
        >
          <Trophy
            solid
            aria-hidden="true"
            className="w-3 h-3 shrink-0 text-amber-400"
          />
          <span
            data-testid="tournament-champion-name"
            className="truncate font-medium"
          >
            {tournament.championNames}
          </span>
        </span>
      ),
    });
  } else if (!showBattlesAtRest && tournament.battlesCount > 0) {
    restItems.push({
      key: "battles-fallback",
      node: (
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
          {formatBattlesLabel(tournament.battlesCount)}
        </span>
      ),
    });
  } else if (restItems.length === 0 && tournament.organizationName) {
    restItems.push({
      key: "league-fallback",
      node: (
        <span className="truncate text-neutral-400">
          {tournament.organizationName}
        </span>
      ),
    });
  }

  // Build Row 2 Desktop Hover items (views + upload progress + 2nd runner-up)
  const hoverItems: Array<{ key: string; node: ReactNode }> = [];

  if (showViewsAtRest && tournament.yearInt) {
    hoverItems.push({
      key: "hover-year",
      node: (
        <span className="inline-flex items-center gap-1 shrink-0 font-medium text-neutral-300">
          <Calendar
            aria-hidden="true"
            className="w-3 h-3 shrink-0 opacity-75"
          />
          <span className="tabular-nums">{tournament.yearInt}</span>
        </span>
      ),
    });
  } else if (!showViewsAtRest && tournament.totalViews > 0) {
    hoverItems.push({
      key: "hover-views",
      node: (
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-neutral-200">
          {`${formatViews(tournament.totalViews)} views`}
        </span>
      ),
    });
  }

  if (tournament.battlesCount > 0) {
    hoverItems.push({
      key: "hover-uploaded",
      node: (
        <span
          className={cn(
            "shrink-0 text-[10px] font-semibold uppercase tracking-wider",
            allUploaded
              ? "text-emerald-400/90"
              : uploadedCount > 0
                ? "text-neutral-300"
                : "text-neutral-400"
          )}
        >
          {uploadStatusLabel}
        </span>
      ),
    });
  }

  if (tournament.runnerUpNames) {
    hoverItems.push({
      key: "hover-runner-up",
      node: (
        <span
          data-testid="tournament-hover-runner-up"
          className="truncate font-medium text-neutral-300"
        >
          {`2nd ${tournament.runnerUpNames}`}
        </span>
      ),
    });
  }

  const hasHoverRow = hoverItems.length > 0;

  const hasLeagueIcon = Boolean(
    tournament.organizationName || tournament.organizationLogo
  );
  const leagueLabel = tournament.organizationName || "League";

  const borderClass = isOngoing
    ? "border-amber-500/40 hover:border-amber-400/80"
    : "border-neutral-900 hover:border-neutral-700";

  const bannerSizes =
    "(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw";

  return (
    <>
      <article
        data-testid="tournament-compact-card"
        className={cn(
          "group relative h-full flex flex-col bg-neutral-950 border rounded-none transition-all duration-300 hover:z-30 focus-within:z-30 transform-gpu",
          borderClass
        )}
      >
        {/* Stretched Card Link (keeps quick-zoom lightbox button & league link as valid siblings) */}
        <Link
          href={`/tournament/${tournament.slug}`}
          aria-label={tournament.name || "View tournament"}
          className="absolute inset-0 z-10"
        />

        {/* Quick-Zoom Lightbox Button */}
        {canOpenLightbox && (
          <button
            type="button"
            data-testid="tournament-lightbox-button"
            aria-label={posterButtonLabel}
            title={posterButtonLabel}
            onClick={() => setIsLightboxOpen(true)}
            className="absolute top-2 right-2 z-30 flex items-center justify-center w-7 h-7 bg-black/75 border border-white/15 text-neutral-300 hover:text-white hover:border-white/40 hover:bg-black/90 rounded-none transition-all duration-200 cursor-zoom-in sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/70"
          >
            <Maximize aria-hidden="true" className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Top Unobstructed Widescreen 2:1 Bracket Banner */}
        <figure
          data-testid="tournament-compact-media"
          className="relative aspect-[2/1] w-full shrink-0 overflow-hidden bg-black border-b border-white/10 m-0 pointer-events-none"
        >
          {displayPoster ? (
            bannerFit === "cover" ? (
              <div
                data-testid="tournament-compact-poster-frame"
                data-fit-mode="cover"
                className="relative w-full h-full"
              >
                <Image
                  src={displayPoster}
                  alt={tournament.posterAlt || tournament.name}
                  fill
                  sizes={bannerSizes}
                  onLoad={handlePosterLoad}
                  className="object-cover transition-all duration-300 ease-out grayscale-[0.15] group-hover:grayscale-0 group-hover:brightness-105"
                />
              </div>
            ) : (
              <>
                <Image
                  src={displayPoster}
                  alt=""
                  aria-hidden="true"
                  data-testid="tournament-banner-backdrop"
                  fill
                  sizes={bannerSizes}
                  className="object-cover scale-125 blur-2xl saturate-150 brightness-[0.3] pointer-events-none select-none"
                />
                <div
                  aria-hidden="true"
                  data-testid="tournament-banner-vignette"
                  className={cn(
                    "absolute inset-0 pointer-events-none",
                    bannerFit === "narrow"
                      ? "bg-gradient-to-r from-black/70 via-transparent to-black/70"
                      : "bg-gradient-to-b from-black/70 via-transparent to-black/70"
                  )}
                />
                <div className="absolute inset-0 z-10 flex items-center justify-center">
                  <div
                    data-testid="tournament-compact-poster-frame"
                    data-fit-mode={bannerFit}
                    className={cn(
                      "relative overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.75)]",
                      bannerFit === "narrow" ? "h-full" : "w-full"
                    )}
                  >
                    <Image
                      src={displayPoster}
                      alt={tournament.posterAlt || tournament.name}
                      width={1200}
                      height={600}
                      sizes={bannerSizes}
                      onLoad={handlePosterLoad}
                      className={cn(
                        "block transition-all duration-300 ease-out grayscale-[0.15] group-hover:grayscale-0 group-hover:brightness-105",
                        bannerFit === "narrow"
                          ? "h-full w-auto"
                          : "w-full h-auto"
                      )}
                    />
                  </div>
                </div>
              </>
            )
          ) : displayLogo ? (
            <div
              data-testid="tournament-logo-backdrop"
              className="relative w-full h-full flex items-center justify-center overflow-hidden bg-neutral-950"
            >
              <Image
                src={displayLogo}
                alt=""
                aria-hidden="true"
                fill
                sizes={bannerSizes}
                className="object-cover scale-150 blur-2xl saturate-150 brightness-[0.28] pointer-events-none select-none"
              />
              <div className="absolute inset-0 bg-black/45 pointer-events-none" />
              <div className="relative z-10 w-full h-full p-5 sm:p-6 flex items-center justify-center">
                <div className="relative w-full h-full">
                  <Image
                    src={displayLogo}
                    alt={tournament.logoAlt || tournament.name}
                    fill
                    sizes={bannerSizes}
                    className="object-contain grayscale-[0.15] group-hover:grayscale-0 transition-all duration-300 ease-out group-hover:scale-[1.03]"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div
              data-testid="tournament-fallback-backdrop"
              className="relative w-full h-full flex items-center justify-center bg-neutral-950"
            >
              <Trophy
                aria-hidden="true"
                className="w-8 h-8 text-neutral-700 group-hover:text-neutral-500 transition-colors"
              />
            </div>
          )}
        </figure>

        {/* Tight 2-Row Matte Dark Details Footer + Vertically Centered League Icon */}
        <div
          data-testid="tournament-compact-body"
          className="relative z-20 flex-1 flex items-center justify-between gap-3 py-2.5 px-3 sm:py-3 sm:px-3.5 bg-neutral-950 pointer-events-none"
        >
          <div className="min-w-0 flex-1 flex flex-col gap-1">
            {/* Row 1: Title + Optional Ongoing Badge */}
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="min-w-0 flex-1 font-extrabold text-xs sm:text-sm leading-tight text-white group-hover:text-neutral-200 transition-colors overflow-hidden">
                <MarqueeText playOnGroupHover className="w-full">
                  {tournament.name}
                </MarqueeText>
              </h2>
              {isOngoing && (
                <span
                  data-testid="tournament-ongoing-badge"
                  className="shrink-0 text-[9px] font-bold uppercase tracking-wider text-amber-400"
                >
                  Ongoing
                </span>
              )}
            </div>

            {/* Row 2: Year & Champion (cross-fades on desktop hover to Views, Upload Progress & Runner-Up) */}
            {(restItems.length > 0 || hasHoverRow) && (
              <div className="relative h-[16px] flex items-center overflow-hidden text-[11px] leading-tight">
                <div
                  data-testid="tournament-metadata-row"
                  className={cn(
                    "flex items-center gap-1.5 min-w-0 w-full whitespace-nowrap overflow-hidden",
                    hasHoverRow &&
                      "transition-opacity duration-200 sm:group-hover:opacity-0"
                  )}
                >
                  {restItems.map((item, idx) => (
                    <Fragment key={item.key}>
                      {idx > 0 && <MetadataDot />}
                      {item.node}
                    </Fragment>
                  ))}
                </div>

                {hasHoverRow && (
                  <div
                    data-testid="tournament-hover-stats"
                    className="hidden sm:flex items-center gap-1.5 min-w-0 w-full absolute inset-0 opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap overflow-hidden"
                  >
                    {hoverItems.map((item, idx) => (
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

          {hasLeagueIcon && (
            <div
              data-testid="tournament-entity-icons"
              className="relative z-30 shrink-0 flex items-center pointer-events-auto"
            >
              <div
                data-testid="tournament-league-icon"
                className="flex items-center shrink-0"
              >
                {(() => {
                  const innerImage = (
                    <span
                      className={cn(
                        ICON_IMAGE_BOX_CLASS,
                        tournament.organizationSlug && ICON_LINK_HOVER_CLASS
                      )}
                    >
                      {tournament.organizationLogo ? (
                        <Image
                          src={tournament.organizationLogo}
                          alt={leagueLabel}
                          fill
                          sizes="32px"
                          className="object-cover"
                        />
                      ) : (
                        <FallbackAvatar
                          name={leagueLabel}
                          className="w-full h-full text-[10px] border-0"
                        />
                      )}
                    </span>
                  );

                  const tooltip = (
                    <TournamentEntityTooltip label={leagueLabel} />
                  );

                  return tournament.organizationSlug ? (
                    <Link
                      href={`/league/${tournament.organizationSlug}`}
                      aria-label={leagueLabel}
                      className={ICON_WRAPPER_BASE_CLASS}
                    >
                      {innerImage}
                      {tooltip}
                    </Link>
                  ) : (
                    <div className={ICON_WRAPPER_BASE_CLASS}>
                      {innerImage}
                      {tooltip}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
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
