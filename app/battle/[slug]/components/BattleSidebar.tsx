"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import {
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Maximize,
  Play,
} from "@/components/ui/icons";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import {
  ImageLightbox,
  type LightboxItem,
} from "@/components/ui/image-lightbox";
import { cn, formatDate, formatMatchFormat } from "@/lib/utils";
import { OUTCOME_STYLES } from "@/lib/utils/outcome-styles";
import {
  formatDurationCompact,
  formatSecondsClock,
  isTournamentFinalsStage,
} from "../stats";
import type { BattleDetailModel } from "../types";

interface BattlePosterFrameProps {
  battle: BattleDetailModel;
}

export function BattlePosterFrame({ battle }: BattlePosterFrameProps) {
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const isFinals = isTournamentFinalsStage(battle.tournament?.stage);
  const displaySrc =
    battle.mainPoster?.url ||
    battle.fallbackPoster?.url ||
    battle.heroThumbnail ||
    null;
  const displayAlt =
    battle.mainPoster?.alt ||
    battle.fallbackPoster?.alt ||
    battle.matchupLabel;

  const lightboxItems: LightboxItem[] =
    battle.posters.length > 0
      ? battle.posters.map((p) => ({
          src: p.url,
          alt: p.alt,
          caption: p.caption || battle.matchupLabel,
          credit: p.credit,
          sourceUrl: p.sourceUrl,
          isMain: p.isMain,
        }))
      : battle.fallbackPoster?.url
        ? [
            {
              src: battle.fallbackPoster.url,
              alt: battle.fallbackPoster.alt,
              caption:
                battle.fallbackPoster.caption ||
                battle.event?.eventName ||
                battle.matchupLabel,
              credit: battle.fallbackPoster.credit,
              sourceUrl: battle.fallbackPoster.sourceUrl,
              isMain: true,
            },
          ]
        : [];

  const mainPosterIdx = Math.max(
    0,
    battle.posters.findIndex((p) => p.isMain)
  );
  const canZoom = Boolean(displaySrc && lightboxItems.length > 0);

  return (
    <>
      <button
        type="button"
        disabled={!canZoom}
        onClick={() => canZoom && setIsLightboxOpen(true)}
        aria-label={
          canZoom
            ? `View ${battle.matchupLabel} poster`
            : `${battle.matchupLabel} poster unavailable`
        }
        data-testid="battle-poster-frame"
        className={cn(
          "relative block w-full bg-neutral-950 border rounded-none overflow-hidden shadow-2xl z-20 select-none group text-left",
          !displaySrc && "aspect-[3/4]",
          isFinals
            ? "border-amber-500/45 hover:border-amber-400/80"
            : "border-border hover:border-neutral-600",
          canZoom ? "cursor-zoom-in" : "cursor-default"
        )}
      >
        {displaySrc ? (
          <>
            {/* Natural uncropped aspect ratio matching battle posters of any orientation */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={displaySrc}
              alt={displayAlt}
              className="w-full h-auto block transition-transform duration-300 group-hover:scale-[1.02]"
            />
            {canZoom && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 right-2 w-6 h-6 bg-black/75 border border-white/15 text-white/85 flex items-center justify-center rounded-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
              >
                <Maximize className="w-3 h-3" />
              </span>
            )}
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-neutral-900 to-black p-4 text-center">
            <Calendar
              aria-hidden="true"
              className="w-8 h-8 text-muted-foreground/40 mb-2"
            />
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">
              No Poster
            </span>
          </div>
        )}
      </button>

      {lightboxItems.length > 0 && (
        <ImageLightbox
          images={lightboxItems}
          isOpen={isLightboxOpen}
          onOpenChange={setIsLightboxOpen}
          initialIndex={battle.posters.length > 0 ? mainPosterIdx : 0}
        />
      )}
    </>
  );
}

interface BattlePrimaryActionsProps {
  battle: BattleDetailModel;
  onWatch: () => void;
  compact?: boolean;
  className?: string;
}

export function BattlePrimaryActions({
  battle,
  onWatch,
  compact = false,
  className,
}: BattlePrimaryActionsProps) {
  const [copied, setCopied] = useState(false);
  const primaryYoutubeId = battle.videoParts[0]?.youtubeId || null;

  const handleCopyLink = async () => {
    try {
      const url =
        typeof window !== "undefined"
          ? window.location.href
          : `/battle/${battle.slug}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Battle link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Unable to copy link");
    }
  };

  if (compact) {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        {battle.isUploaded ? (
          <button
            type="button"
            onClick={onWatch}
            className="inline-flex items-center justify-center gap-1.5 bg-red-600 hover:bg-red-700 text-white font-bold py-1.5 px-3 rounded-none text-[10px] uppercase tracking-widest transition-colors"
          >
            <Play aria-hidden="true" className="w-3 h-3 fill-current" />
            <span>Watch</span>
            {battle.totalDurationSeconds > 0 && (
              <span className="font-mono opacity-80">
                · {formatDurationCompact(battle.totalDurationSeconds)}
              </span>
            )}
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 bg-muted/25 border border-border/40 text-muted-foreground/70 py-1.5 px-3 rounded-none text-[10px] font-bold uppercase tracking-widest">
            <Play aria-hidden="true" className="w-3 h-3" />
            <span>{battle.isUpcoming ? "Upcoming" : "Unreleased"}</span>
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {battle.isUploaded ? (
        <button
          type="button"
          data-testid="sidebar-watch-btn"
          onClick={onWatch}
          className="w-full flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-black py-2.5 px-4 rounded-none text-[10px] uppercase tracking-[0.18em] transition-colors cursor-pointer"
        >
          <Play aria-hidden="true" className="w-3 h-3 fill-current" />
          <span>Watch Battle</span>
          {battle.totalDurationSeconds > 0 && (
            <span className="font-mono font-bold opacity-85">
              · {formatDurationCompact(battle.totalDurationSeconds)}
            </span>
          )}
        </button>
      ) : (
        <div
          data-testid="sidebar-watch-pending"
          className="w-full flex items-center justify-center gap-2 bg-card/40 border border-border/40 text-muted-foreground/70 py-2.5 px-4 rounded-none text-[10px] font-bold uppercase tracking-[0.18em] select-none"
        >
          <Play aria-hidden="true" className="w-3 h-3" />
          <span>{battle.isUpcoming ? "Upcoming" : "Unreleased"}</span>
        </div>
      )}

      <div
        className={cn(
          "grid gap-px bg-border/40 border border-border/40 rounded-none overflow-hidden",
          primaryYoutubeId ? "grid-cols-2" : "grid-cols-1"
        )}
      >
        {primaryYoutubeId && (
          <a
            href={`https://youtube.com/watch?v=${primaryYoutubeId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-card/50 hover:bg-card px-2.5 py-2 inline-flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
          >
            <span>YouTube</span>
            <ExternalLink aria-hidden="true" className="w-2.5 h-2.5 shrink-0" />
          </a>
        )}
        <button
          type="button"
          data-testid="sidebar-copy-link-btn"
          onClick={handleCopyLink}
          className="bg-card/50 hover:bg-card px-2.5 py-2 inline-flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check aria-hidden="true" className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy aria-hidden="true" className="w-2.5 h-2.5 shrink-0" />
              <span>Copy Link</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

interface BattleDossierPanelProps {
  battle: BattleDetailModel;
  showResults: boolean;
  onJumpToVerdict: () => void;
  className?: string;
}

interface SidebarOutcomeKpi {
  value: string;
  label: string;
  tone: string;
  sizeClass: string;
  interactive: boolean;
  ariaLabel: string | null;
  isFormat: boolean;
}

function resolveSidebarOutcomeKpi(
  battle: BattleDetailModel,
  showResults: boolean
): SidebarOutcomeKpi {
  const { decision } = battle;
  const matchFmtNorm = (battle.matchFormat || "").trim().toLowerCase();
  const hasSpecialtyFormat = Boolean(matchFmtNorm && matchFmtNorm !== "1v1");
  const vocalFmtNorm = (battle.vocalFormat || "").trim().toLowerCase();
  const hasSpecialtyVocal = Boolean(
    vocalFmtNorm && vocalFmtNorm !== "a_cappella"
  );

  if (!showResults && decision.isDecided) {
    return {
      value: "Hidden",
      label: "Decision",
      tone: "text-muted-foreground",
      sizeClass: "text-sm",
      interactive: true,
      ariaLabel: "Jump to official verdict (Hidden)",
      isFormat: false,
    };
  }

  if (decision.scoreLabel) {
    const tone =
      decision.kind === "unanimous" || decision.kind === "clear-split"
        ? "text-emerald-400"
        : decision.kind === "close-1-vote"
          ? "text-amber-400"
          : decision.kind === "draw"
            ? "text-sky-300"
            : "text-foreground";
    return {
      value: decision.scoreLabel,
      label: decision.kind === "draw" ? "Draw" : "Decision",
      tone,
      sizeClass: "text-lg",
      interactive: true,
      ariaLabel: `Jump to official verdict (${decision.scoreLabel})`,
      isFormat: false,
    };
  }

  if (decision.kind === "promo") {
    return {
      value: "Promo",
      label: "Type",
      tone: "text-foreground",
      sizeClass: "text-sm",
      interactive: true,
      ariaLabel: "Jump to promotional match details",
      isFormat: false,
    };
  }

  if (decision.kind === "tryout") {
    return {
      value: "Tryout",
      label: "Type",
      tone: OUTCOME_STYLES.tryout.tooltipMetaClass,
      sizeClass: "text-sm",
      interactive: true,
      ariaLabel: "Jump to tryout match details",
      isFormat: false,
    };
  }

  if (decision.kind === "upcoming") {
    return {
      value: "Upcoming",
      label: "Status",
      tone: OUTCOME_STYLES.upcoming.tooltipMetaClass,
      sizeClass: "text-sm",
      interactive: false,
      ariaLabel: null,
      isFormat: false,
    };
  }

  if (decision.kind === "decided-unscored") {
    const shortWinner =
      decision.winnerLabel && decision.winnerLabel.length <= 11
        ? decision.winnerLabel
        : null;
    return {
      value: shortWinner || "Decided",
      label: shortWinner ? "Winner" : "Result",
      tone: "text-emerald-400",
      sizeClass: "text-sm",
      interactive: true,
      ariaLabel: shortWinner
        ? `Jump to official verdict (${shortWinner} won)`
        : "Jump to official verdict (Decided)",
      isFormat: false,
    };
  }

  if (decision.kind === "draw") {
    return {
      value: "Draw",
      label: "Result",
      tone: "text-sky-300",
      sizeClass: "text-lg",
      interactive: true,
      ariaLabel: "Jump to official verdict (Draw)",
      isFormat: false,
    };
  }

  if (decision.kind === "no-show") {
    return {
      value: "Default",
      label: "Result",
      tone: "text-foreground",
      sizeClass: "text-sm",
      interactive: true,
      ariaLabel: "Jump to official verdict (Won by Default)",
      isFormat: false,
    };
  }

  if (hasSpecialtyFormat) {
    const fmtLabel = formatMatchFormat(battle.matchFormat);
    return {
      value: fmtLabel,
      label: "Format",
      tone: "text-foreground",
      sizeClass: fmtLabel.length <= 5 ? "text-lg" : "text-sm",
      interactive: false,
      ariaLabel: null,
      isFormat: true,
    };
  }

  if (hasSpecialtyVocal) {
    return {
      value: formatMatchFormat(battle.vocalFormat),
      label: "Style",
      tone: "text-foreground",
      sizeClass: "text-sm",
      interactive: false,
      ariaLabel: null,
      isFormat: false,
    };
  }

  return {
    value: "Unjudged",
    label: "Status",
    tone: "text-muted-foreground",
    sizeClass: "text-sm",
    interactive: true,
    ariaLabel: "Jump to battle status (Unjudged)",
    isFormat: false,
  };
}

export function BattleDossierPanel({
  battle,
  showResults,
  onJumpToVerdict,
  className,
}: BattleDossierPanelProps) {
  const outcomeKpi = resolveSidebarOutcomeKpi(battle, showResults);
  const matchFmtNorm = (battle.matchFormat || "").trim().toLowerCase();
  const hasSpecialtyFormat = Boolean(matchFmtNorm && matchFmtNorm !== "1v1");
  const specialtyFormatLabel = hasSpecialtyFormat
    ? formatMatchFormat(battle.matchFormat)
    : null;

  const locationLabel =
    battle.event?.city ||
    battle.event?.venueName ||
    battle.event?.country ||
    null;

  const hasDetailRows = Boolean(
    battle.event ||
      battle.heldDateDisplay ||
      battle.youtubePublishedAt ||
      locationLabel ||
      battle.host
  );

  const kpiCellBase =
    "bg-card/60 px-3.5 py-2.5 flex flex-col items-start justify-center gap-0.5 text-left transition-colors min-w-0";
  const interactiveCell =
    "hover:bg-card cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-foreground";

  const viewsCellInner = (
    <>
      <span
        data-testid="sidebar-battle-views"
        className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
      >
        {battle.viewCount > 0 ? formatViews(battle.viewCount) : "—"}
      </span>
      <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
        Views
      </span>
    </>
  );

  return (
    <TooltipPrimitive.Provider delayDuration={150}>
      <div
        data-testid="battle-quick-stats"
        className={cn(
          "border border-border/40 bg-card/40 rounded-none overflow-hidden",
          className
        )}
      >
        {/* Unified KPI Hairline Grid (2x2 when uploaded, 1x2 when unreleased) */}
        <div className="grid grid-cols-2 gap-px bg-border/40">
          {battle.isUploaded && (
            <>
              {battle.viewsUpdatedAt && battle.viewCount > 0 ? (
                <TooltipPrimitive.Root>
                  <TooltipPrimitive.Trigger asChild>
                    <div className={cn(kpiCellBase, "cursor-default")}>
                      {viewsCellInner}
                    </div>
                  </TooltipPrimitive.Trigger>
                  <TooltipPrimitive.Portal>
                    <TooltipPrimitive.Content
                      side="bottom"
                      sideOffset={6}
                      className="z-[60] bg-neutral-900 border border-neutral-700/90 text-neutral-200 rounded-none text-[10px] font-medium px-2.5 py-1.5 shadow-xl"
                    >
                      Updated{" "}
                      {formatDistanceToNow(new Date(battle.viewsUpdatedAt))} ago
                    </TooltipPrimitive.Content>
                  </TooltipPrimitive.Portal>
                </TooltipPrimitive.Root>
              ) : (
                <div className={kpiCellBase}>{viewsCellInner}</div>
              )}

              <div className={kpiCellBase}>
                <span
                  data-testid="sidebar-battle-duration"
                  className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
                >
                  {battle.totalDurationSeconds > 0
                    ? formatSecondsClock(battle.totalDurationSeconds)
                    : "—"}
                </span>
                <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
                  Duration
                </span>
              </div>
            </>
          )}

          {outcomeKpi.interactive ? (
            <button
              type="button"
              onClick={onJumpToVerdict}
              aria-label={outcomeKpi.ariaLabel || `View ${outcomeKpi.label}`}
              className={cn(kpiCellBase, interactiveCell)}
            >
              <span
                data-testid="sidebar-battle-verdict"
                className={cn(
                  "font-black tracking-tight tabular-nums leading-tight truncate max-w-full",
                  outcomeKpi.sizeClass,
                  outcomeKpi.tone
                )}
              >
                {outcomeKpi.value}
              </span>
              <span
                data-testid="sidebar-battle-verdict-label"
                className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold"
              >
                {outcomeKpi.label}
              </span>
            </button>
          ) : (
            <div className={kpiCellBase}>
              <span
                data-testid="sidebar-battle-verdict"
                className={cn(
                  "font-black tracking-tight tabular-nums leading-tight truncate max-w-full",
                  outcomeKpi.sizeClass,
                  outcomeKpi.tone
                )}
              >
                {outcomeKpi.value}
              </span>
              <span
                data-testid="sidebar-battle-verdict-label"
                className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold"
              >
                {outcomeKpi.label}
              </span>
            </div>
          )}

          {battle.judges.length > 0 ? (
            <button
              type="button"
              onClick={onJumpToVerdict}
              aria-label={`View ${battle.judges.length} judges`}
              className={cn(kpiCellBase, interactiveCell)}
            >
              <span
                data-testid="sidebar-battle-judges"
                className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
              >
                {battle.judges.length}
              </span>
              <span
                data-testid="sidebar-battle-secondary-label"
                className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold"
              >
                {battle.judges.length === 1 ? "Judge" : "Judges"}
              </span>
            </button>
          ) : specialtyFormatLabel && !outcomeKpi.isFormat ? (
            <div className={kpiCellBase}>
              <span
                data-testid="sidebar-battle-judges"
                className={cn(
                  "font-black text-foreground tracking-tight tabular-nums leading-tight truncate max-w-full",
                  specialtyFormatLabel.length <= 5 ? "text-lg" : "text-sm"
                )}
              >
                {specialtyFormatLabel}
              </span>
              <span
                data-testid="sidebar-battle-secondary-label"
                className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold"
              >
                Format
              </span>
            </div>
          ) : battle.event && battle.orgStats.eventBattles > 0 ? (
            <Link
              href={`/event/${battle.event.slug}`}
              aria-label={`View full ${battle.event.eventName} card (${battle.orgStats.eventBattles} battles)`}
              className={cn(kpiCellBase, interactiveCell)}
            >
              <span
                data-testid="sidebar-battle-judges"
                className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
              >
                {battle.orgStats.eventBattles}
              </span>
              <span
                data-testid="sidebar-battle-secondary-label"
                className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold"
              >
                On Card
              </span>
            </Link>
          ) : (
            <div className={kpiCellBase}>
              <span
                data-testid="sidebar-battle-judges"
                className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
              >
                {battle.participants.length}
              </span>
              <span
                data-testid="sidebar-battle-secondary-label"
                className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold"
              >
                Emcees
              </span>
            </div>
          )}
        </div>

        {/* Integrated Hairline Spec Rows */}
        {hasDetailRows && (
          <div className="border-t border-border/40 divide-y divide-border/35 bg-card/30">
            {battle.event && (
              <Link
                href={`/event/${battle.event.slug}`}
                className="w-full px-3.5 py-2 flex items-center justify-between gap-3 text-left hover:bg-card transition-colors"
              >
                <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold shrink-0">
                  Event
                </span>
                <span
                  title={battle.event.eventName}
                  className="text-xs font-bold text-foreground/95 tracking-tight text-right truncate"
                >
                  {battle.event.eventName}
                </span>
              </Link>
            )}

            {battle.heldDateDisplay && (
              <div className="px-3.5 py-2 flex items-center justify-between gap-3">
                <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold shrink-0">
                  Held
                </span>
                <span
                  data-testid="sidebar-battle-held"
                  className="text-xs font-bold text-foreground/95 tracking-tight tabular-nums text-right truncate"
                >
                  {battle.heldDateDisplay}
                </span>
              </div>
            )}

            {battle.youtubePublishedAt && (
              <div className="px-3.5 py-2 flex items-center justify-between gap-3">
                <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold shrink-0">
                  Released
                </span>
                <span className="text-xs font-bold text-foreground/95 tracking-tight tabular-nums text-right truncate">
                  {formatDate(battle.youtubePublishedAt)}
                </span>
              </div>
            )}

            {locationLabel && (
              <div className="px-3.5 py-2 flex items-center justify-between gap-3">
                <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold shrink-0">
                  Location
                </span>
                <span
                  title={locationLabel}
                  className="text-xs font-bold text-foreground/95 tracking-tight text-right truncate"
                >
                  {locationLabel}
                </span>
              </div>
            )}

            {battle.host && (
              <div className="px-3.5 py-2 flex items-center justify-between gap-3">
                <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold shrink-0">
                  Host
                </span>
                {battle.host.slug ? (
                  <Link
                    href={`/emcee/${battle.host.slug}`}
                    className="text-xs font-bold text-foreground/95 hover:underline underline-offset-4 tracking-tight text-right truncate"
                  >
                    {battle.host.name}
                  </Link>
                ) : (
                  <span className="text-xs font-bold text-foreground/95 tracking-tight text-right truncate">
                    {battle.host.name}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </TooltipPrimitive.Provider>
  );
}

export function BattleMetaTags({
  battle,
  className,
}: {
  battle: BattleDetailModel;
  className?: string;
}) {
  const tags: Array<{ label: string; dotClass?: string; textClass?: string }> =
    [];

  if (battle.matchFormat) {
    tags.push({ label: formatMatchFormat(battle.matchFormat) });
  }
  if (battle.vocalFormat) {
    tags.push({ label: formatMatchFormat(battle.vocalFormat) });
  }
  if (battle.primaryLanguage) {
    tags.push({ label: battle.primaryLanguage });
  }
  if (battle.tournament) {
    const isFinals = isTournamentFinalsStage(battle.tournament.stage);
    tags.push({
      label: isFinals ? "Finals" : "Tournament",
      dotClass: isFinals ? "bg-amber-400" : "bg-purple-400",
      textClass: isFinals ? "text-amber-400" : "text-purple-300",
    });
  }
  if (battle.isPromo) {
    tags.push({
      label: "Promo",
      dotClass: OUTCOME_STYLES.promo.dotClass,
      textClass: "text-neutral-300",
    });
  }
  if (battle.isTryout) {
    tags.push({
      label: "Tryout",
      dotClass: OUTCOME_STYLES.tryout.dotClass,
      textClass: "text-neutral-300",
    });
  }

  if (tags.length === 0) return null;

  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {tags.map((t) => (
        <span
          key={t.label}
          className={cn(
            "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-none border border-border/50 bg-transparent text-[9px] font-bold uppercase tracking-[0.14em]",
            t.textClass || "text-muted-foreground"
          )}
        >
          {t.dotClass && (
            <span
              aria-hidden="true"
              className={cn(
                "inline-block w-1.5 h-1.5 rounded-none shrink-0",
                t.dotClass
              )}
            />
          )}
          <span>{t.label}</span>
        </span>
      ))}
    </div>
  );
}
