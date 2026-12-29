"use client";

import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Trophy } from "@/components/ui/icons";
import { MarqueeText } from "@/components/ui/marquee-text";
import { isWinLossSort } from "./filter-emcees";

export interface EmceeCrewRef {
  id?: string;
  name?: string | null;
  slug?: string | null;
}

export interface EmceeCardData {
  id?: string;
  slug?: string | null;
  stageName: string;
  avatarUrl?: string | null;
  avatarAlt?: string | null;
  crews?: EmceeCrewRef[] | null;
  hometown?: string | null;
  aliases?: string[] | null;
  battlesCount?: number | null;
  tournamentsCount?: number | null;
  tournamentsWon?: number | null;
  totalViews?: number | null;
  wins?: number | null;
  losses?: number | null;
  draws?: number | null;
}

export interface EmceeMetadataToken {
  key: string;
  label: string;
  className: string;
  isTrophy?: boolean;
  desktopOnly?: boolean;
}

export interface EmceeHoverToken {
  key: string;
  label: string;
  className: string;
}

export function formatEmceeViews(count: number): string {
  if (count >= 1_000_000_000) {
    return `${(count / 1_000_000_000).toFixed(1)}B`;
  }
  if (count >= 1000000) {
    return `${(count / 1000000).toFixed(1)}M`;
  }
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}K`;
  }
  return count.toString();
}

export function formatWinLossRecord(wins: number, losses: number): string {
  return `${wins}W–${losses}L`;
}

export function resolveEmceeCardMetadata(
  emcee: EmceeCardData,
  {
    showWinLoss = false,
    sortBy = "name",
    compact = false,
  }: {
    showWinLoss?: boolean;
    sortBy?: string;
    compact?: boolean;
  } = {}
): {
  isChampion: boolean;
  metadataItems: EmceeMetadataToken[];
  hoverItems: EmceeHoverToken[];
} {
  const battlesCount = emcee.battlesCount || 0;
  const tournamentsCount = emcee.tournamentsCount || 0;
  const tournamentsWon = emcee.tournamentsWon || 0;
  const totalViews = emcee.totalViews || 0;
  const wins = emcee.wins || 0;
  const losses = emcee.losses || 0;
  const isChampion = tournamentsWon > 0;
  const effectiveWinLoss = showWinLoss || isWinLossSort(sortBy);

  const crewNames = Array.isArray(emcee.crews)
    ? emcee.crews
        .map((c) => (typeof c?.name === "string" ? c.name.trim() : ""))
        .filter(Boolean)
    : [];
  const crewLabel = crewNames.join(" • ");
  const hometown =
    typeof emcee.hometown === "string" ? emcee.hometown.trim() : "";
  const aliases = Array.isArray(emcee.aliases)
    ? emcee.aliases
        .map((a) => (typeof a === "string" ? a.trim() : ""))
        .filter(Boolean)
    : [];
  const aliasLabel = aliases.length > 0 ? `AKA ${aliases.slice(0, 2).join(", ")}` : "";

  const hoverItems: EmceeHoverToken[] = [];
  if (compact) {
    const primaryIdentity = crewLabel || hometown || aliasLabel;
    if (primaryIdentity) {
      hoverItems.push({
        key: crewLabel ? "crew" : hometown ? "hometown" : "alias",
        label: primaryIdentity,
        className: "truncate text-neutral-300",
      });
    }
  } else {
    if (crewLabel) {
      hoverItems.push({
        key: "crew",
        label: crewLabel,
        className: "truncate text-neutral-300",
      });
      if (hometown) {
        hoverItems.push({
          key: "hometown",
          label: hometown,
          className: "shrink-0 text-neutral-400",
        });
      } else if (aliasLabel) {
        hoverItems.push({
          key: "alias",
          label: aliasLabel,
          className: "truncate text-neutral-400",
        });
      }
    } else if (hometown) {
      hoverItems.push({
        key: "hometown",
        label: hometown,
        className: "truncate text-neutral-300",
      });
      if (aliasLabel) {
        hoverItems.push({
          key: "alias",
          label: aliasLabel,
          className: "truncate text-neutral-400",
        });
      }
    } else if (aliasLabel) {
      hoverItems.push({
        key: "alias",
        label: aliasLabel,
        className: "truncate text-neutral-300",
      });
    }
  }

  const metadataItems: EmceeMetadataToken[] = [];
  const battlesLabel = `${battlesCount} ${battlesCount === 1 ? "battle" : "battles"}`;
  const tournamentsLabel = `${tournamentsCount} ${tournamentsCount === 1 ? "tournament" : "tournaments"}`;
  const recordLabel = formatWinLossRecord(wins, losses);
  const winRateLabel =
    wins + losses > 0 ? `${Math.round((wins / (wins + losses)) * 100)}%` : "0%";

  const pushChampionToken = (desktopOnly = false) => {
    if (!isChampion) return;
    metadataItems.push({
      key: "trophy",
      label: String(tournamentsWon),
      isTrophy: true,
      desktopOnly,
      className: cn(
        "items-center gap-0.5 shrink-0 font-bold text-amber-400",
        desktopOnly ? "hidden sm:inline-flex" : "inline-flex"
      ),
    });
  };

  if (compact) {
    if (sortBy === "win-rate") {
      metadataItems.push({
        key: "win-rate",
        label: winRateLabel,
        className: "shrink-0 font-bold text-neutral-200",
      });
      metadataItems.push({
        key: "record",
        label: recordLabel,
        desktopOnly: true,
        className: "hidden sm:inline shrink-0 text-neutral-400",
      });
    } else if (effectiveWinLoss) {
      metadataItems.push({
        key: "record",
        label: recordLabel,
        className: "shrink-0 font-bold text-neutral-200",
      });
      metadataItems.push({
        key: "battles",
        label: battlesLabel,
        desktopOnly: true,
        className: "hidden sm:inline shrink-0 text-neutral-400",
      });
    } else if (sortBy === "views") {
      metadataItems.push({
        key: "views",
        label: `${formatEmceeViews(totalViews)} views`,
        className: "shrink-0 text-neutral-400",
      });
      metadataItems.push({
        key: "battles",
        label: battlesLabel,
        desktopOnly: true,
        className: "hidden sm:inline shrink-0 text-neutral-400",
      });
    } else if (sortBy === "tournaments") {
      metadataItems.push({
        key: "tournaments",
        label: tournamentsLabel,
        className: "shrink-0 text-neutral-400",
      });
      metadataItems.push({
        key: "battles",
        label: battlesLabel,
        desktopOnly: true,
        className: "hidden sm:inline shrink-0 text-neutral-400",
      });
    } else if (sortBy === "tournaments-won") {
      const titlesLabel = `${tournamentsWon} ${tournamentsWon === 1 ? "title" : "titles"}`;
      metadataItems.push({
        key: "titles",
        label: titlesLabel,
        isTrophy: isChampion,
        className: cn(
          "inline-flex items-center gap-0.5 shrink-0 font-bold",
          isChampion ? "text-amber-400" : "text-neutral-400"
        ),
      });
      metadataItems.push({
        key: "battles",
        label: battlesLabel,
        desktopOnly: true,
        className: "hidden sm:inline shrink-0 text-neutral-400",
      });
    } else {
      pushChampionToken(true);
      metadataItems.push({
        key: "battles",
        label: battlesLabel,
        className: "shrink-0 text-neutral-400",
      });
      if (totalViews > 0) {
        metadataItems.push({
          key: "views",
          label: formatEmceeViews(totalViews),
          desktopOnly: true,
          className: "hidden sm:inline shrink-0 text-neutral-400",
        });
      }
    }
  } else if (sortBy === "tournaments-won") {
    const titlesLabel = `${tournamentsWon} ${tournamentsWon === 1 ? "title" : "titles"}`;
    metadataItems.push({
      key: "titles",
      label: titlesLabel,
      isTrophy: isChampion,
      className: cn(
        "inline-flex items-center gap-0.5 shrink-0 font-bold",
        isChampion ? "text-amber-400" : "text-neutral-400"
      ),
    });
    metadataItems.push({
      key: "battles",
      label: battlesLabel,
      className: "shrink-0 text-neutral-400",
    });
  } else {
    pushChampionToken(false);

    if (sortBy === "win-rate") {
      metadataItems.push({
        key: "win-rate",
        label: winRateLabel,
        className: "shrink-0 font-bold text-neutral-200",
      });
      metadataItems.push({
        key: "record",
        label: recordLabel,
        className: "shrink-0 text-neutral-400",
      });
      metadataItems.push({
        key: "battles",
        label: battlesLabel,
        desktopOnly: true,
        className: "hidden sm:inline shrink-0 text-neutral-400",
      });
    } else if (effectiveWinLoss) {
      metadataItems.push({
        key: "record",
        label: recordLabel,
        className: "shrink-0 font-bold text-neutral-200",
      });
      metadataItems.push({
        key: "battles",
        label: battlesLabel,
        className: "shrink-0 text-neutral-400",
      });
    } else if (sortBy === "views") {
      metadataItems.push({
        key: "views",
        label: `${formatEmceeViews(totalViews)} views`,
        className: "shrink-0 text-neutral-400",
      });
      metadataItems.push({
        key: "battles",
        label: battlesLabel,
        className: "shrink-0 text-neutral-400",
      });
    } else if (sortBy === "tournaments") {
      metadataItems.push({
        key: "tournaments",
        label: tournamentsLabel,
        className: "shrink-0 text-neutral-400",
      });
      metadataItems.push({
        key: "battles",
        label: battlesLabel,
        desktopOnly: true,
        className: "hidden sm:inline shrink-0 text-neutral-400",
      });
    } else {
      metadataItems.push({
        key: "battles",
        label: battlesLabel,
        className: "shrink-0 text-neutral-400",
      });
      if (totalViews > 0) {
        metadataItems.push({
          key: "views",
          label: formatEmceeViews(totalViews),
          className: "shrink-0 text-neutral-400",
        });
      }
    }
  }

  return { isChampion, metadataItems, hoverItems };
}

export function resolveEmceeAvatarTooltipMeta(
  emcee: EmceeCardData,
  {
    showWinLoss = false,
    sortBy = "name",
  }: {
    showWinLoss?: boolean;
    sortBy?: string;
  } = {}
): ReactNode {
  const battlesCount = emcee.battlesCount || 0;
  const tournamentsCount = emcee.tournamentsCount || 0;
  const tournamentsWon = emcee.tournamentsWon || 0;
  const totalViews = emcee.totalViews || 0;
  const wins = emcee.wins || 0;
  const losses = emcee.losses || 0;
  const isChampion = tournamentsWon > 0;
  const effectiveWinLoss = showWinLoss || isWinLossSort(sortBy);

  const battlesLabel = `${battlesCount} ${battlesCount === 1 ? "battle" : "battles"}`;
  const recordLabel = formatWinLossRecord(wins, losses);
  const winRateLabel =
    wins + losses > 0 ? `${Math.round((wins / (wins + losses)) * 100)}%` : "0%";

  if (sortBy === "tournaments-won") {
    const titlesLabel = `${tournamentsWon} ${tournamentsWon === 1 ? "title" : "titles"}`;
    return (
      <span className="inline-flex items-center gap-1.5">
        <span
          className={cn(
            "inline-flex items-center gap-0.5 font-semibold",
            isChampion ? "text-amber-400" : "text-neutral-300"
          )}
        >
          {isChampion && (
            <Trophy solid aria-hidden="true" className="w-3 h-3 shrink-0" />
          )}
          <span>{titlesLabel}</span>
        </span>
        <span aria-hidden="true" className="text-neutral-600">
          ·
        </span>
        <span>{battlesLabel}</span>
      </span>
    );
  }

  let primaryText: string;
  if (sortBy === "win-rate") {
    primaryText = `${winRateLabel} · ${recordLabel} · ${battlesLabel}`;
  } else if (effectiveWinLoss) {
    primaryText = `${recordLabel} · ${battlesLabel}`;
  } else if (sortBy === "views") {
    primaryText = `${formatEmceeViews(totalViews)} views · ${battlesLabel}`;
  } else if (sortBy === "tournaments") {
    const tournamentsLabel = `${tournamentsCount} ${tournamentsCount === 1 ? "tournament" : "tournaments"}`;
    primaryText = `${tournamentsLabel} · ${battlesLabel}`;
  } else {
    primaryText = battlesLabel;
  }

  if (isChampion) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-flex items-center gap-0.5 font-semibold text-amber-400">
          <Trophy solid aria-hidden="true" className="w-3 h-3 shrink-0" />
          <span>{tournamentsWon}</span>
        </span>
        <span aria-hidden="true" className="text-neutral-600">
          ·
        </span>
        <span>{primaryText}</span>
      </span>
    );
  }

  return primaryText;
}

export function EmceeCardBase({
  emcee,
  showWinLoss = false,
  sortBy = "name",
  compact = false,
}: {
  emcee: EmceeCardData;
  showWinLoss?: boolean;
  sortBy?: string;
  compact?: boolean;
}) {
  const { isChampion, metadataItems, hoverItems } = resolveEmceeCardMetadata(
    emcee,
    { showWinLoss, sortBy, compact }
  );
  const hasHoverLine = hoverItems.length > 0;
  const imageSizes = compact
    ? "(max-width: 640px) 33vw, (max-width: 1024px) 25vw, (max-width: 1280px) 20vw, 17vw"
    : "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw";
  const initial = (emcee.stageName || "?").charAt(0).toUpperCase();

  return (
    <Link
      href={emcee.slug ? `/emcee/${emcee.slug}` : "#"}
      aria-label={emcee.stageName}
      className="group block h-full outline-none focus-visible:ring-1 focus-visible:ring-ring"
    >
      <article
        className={cn(
          "relative w-full overflow-hidden rounded-none border bg-black transition-all duration-300 transform-gpu",
          compact ? "aspect-square" : "aspect-[4/5]",
          isChampion
            ? "border-amber-500/40 hover:border-amber-400/80"
            : "border-neutral-900 hover:border-neutral-700"
        )}
      >
        <figure className="relative w-full h-full overflow-hidden bg-neutral-950 m-0">
          {emcee.avatarUrl ? (
            <Image
              src={emcee.avatarUrl}
              alt={emcee.avatarAlt || emcee.stageName}
              fill
              sizes={imageSizes}
              className="object-cover grayscale-[0.3] group-hover:grayscale-0 scale-100 group-hover:scale-[1.04] transition-all duration-300 ease-out"
            />
          ) : (
            <div
              data-testid="emcee-avatar-fallback"
              className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-neutral-900 to-black select-none"
            >
              <span
                className={cn(
                  "font-black tracking-tighter text-neutral-800",
                  compact ? "text-3xl sm:text-4xl" : "text-4xl sm:text-5xl"
                )}
              >
                {initial}
              </span>
            </div>
          )}

          {/* Bottom-only subtle gradient keeps portrait faces bright */}
          <div
            data-testid="emcee-bottom-gradient"
            className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none z-10"
          />
        </figure>

        {/* Bottom 2-line content overlay */}
        <div
          data-testid="emcee-bottom-bar"
          className={cn(
            "absolute z-20 flex flex-col justify-center gap-[2px] sm:gap-0.5 pointer-events-none",
            compact
              ? "bottom-2 left-2 right-2"
              : "bottom-2.5 left-2.5 right-2.5 sm:bottom-3 sm:left-3 sm:right-3"
          )}
        >
          <h2
            className={cn(
              "font-extrabold text-white group-hover:text-neutral-200 transition-colors w-full overflow-hidden",
              compact
                ? "text-xs leading-[1.1]"
                : "text-sm sm:text-base leading-[1.15]"
            )}
          >
            <MarqueeText
              playOnGroupHover
              className="w-full"
              separator={
                <span
                  aria-hidden="true"
                  className="inline-block w-1 h-1 rounded-none bg-neutral-500"
                />
              }
            >
              {emcee.stageName}
            </MarqueeText>
          </h2>

          {/* Sort-aware metadata row with optional desktop hover cross-fade */}
          <div className="relative h-[12px] flex items-center overflow-hidden">
            <div
              data-testid="emcee-metadata-row"
              className={cn(
                "flex items-center gap-1.5 leading-none whitespace-nowrap overflow-hidden font-semibold uppercase tracking-wider w-full",
                compact ? "text-[9px] sm:text-[10px]" : "text-[10px]",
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
                        (item.desktopOnly ||
                          metadataItems[idx - 1]?.desktopOnly) &&
                          "hidden sm:block"
                      )}
                    />
                  )}
                  <span className={item.className}>
                    {item.isTrophy && (
                      <Trophy
                        solid
                        aria-hidden="true"
                        className="w-2.5 h-2.5 shrink-0"
                      />
                    )}
                    <span>{item.label}</span>
                  </span>
                </Fragment>
              ))}
            </div>

            {hasHoverLine && (
              <div
                data-testid="emcee-hover-meta"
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
      </article>
    </Link>
  );
}
