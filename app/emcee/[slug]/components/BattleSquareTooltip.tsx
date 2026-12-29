"use client";

import {
  createContext,
  useContext,
  type ReactElement,
  type ReactNode,
} from "react";
import Image from "next/image";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { Trophy } from "@/components/ui/icons";
import { cn, formatDate } from "@/lib/utils";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import type { EmceeBattleItem, EmceeBattleOutcome } from "../types";
import { MatchupText } from "./MatchupText";

export type ContribBucket =
  | "win"
  | "loss"
  | "draw"
  | "promo"
  | "tryout"
  | "upcoming"
  | "unjudged";

export interface OutcomeStyleConfig {
  bucket: ContribBucket;
  label: string;
  shortCode: string;
  squareClass: string;
  dotClass: string;
  tooltipMetaClass: string;
}

export const OUTCOME_STYLES: Record<ContribBucket, OutcomeStyleConfig> = {
  win: {
    bucket: "win",
    label: "Win",
    shortCode: "W",
    squareClass: "bg-emerald-500 border border-emerald-400/35",
    dotClass: "bg-emerald-500",
    tooltipMetaClass: "text-emerald-400",
  },
  loss: {
    bucket: "loss",
    label: "Loss",
    shortCode: "L",
    squareClass: "bg-red-500/85 border border-red-400/30",
    dotClass: "bg-red-500",
    tooltipMetaClass: "text-red-400",
  },
  draw: {
    bucket: "draw",
    label: "Draw",
    shortCode: "D",
    squareClass: "bg-sky-400/85 border border-sky-300/35",
    dotClass: "bg-sky-400",
    tooltipMetaClass: "text-sky-300",
  },
  promo: {
    bucket: "promo",
    label: "Promo",
    shortCode: "P",
    squareClass: "bg-violet-500/85 border border-violet-400/35",
    dotClass: "bg-violet-500",
    tooltipMetaClass: "text-violet-300",
  },
  tryout: {
    bucket: "tryout",
    label: "Tryout",
    shortCode: "T",
    squareClass: "bg-amber-500/80 border border-amber-400/35",
    dotClass: "bg-amber-500",
    tooltipMetaClass: "text-amber-300",
  },
  upcoming: {
    bucket: "upcoming",
    label: "Upcoming",
    shortCode: "U",
    squareClass: "bg-amber-500/20 border border-amber-400/80",
    dotClass: "bg-amber-400",
    tooltipMetaClass: "text-amber-400",
  },
  unjudged: {
    bucket: "unjudged",
    label: "Unjudged",
    shortCode: "–",
    squareClass: "bg-neutral-600/85 border border-neutral-500/30",
    dotClass: "bg-neutral-500",
    tooltipMetaClass: "text-neutral-300",
  },
};

export function toContribBucket(outcome: EmceeBattleOutcome): ContribBucket {
  if (outcome === "unofficial") return "unjudged";
  return outcome;
}

const HasBattleTooltipProviderContext = createContext(false);

export function BattleTooltipProvider({
  delayDuration = 60,
  skipDelayDuration = 300,
  children,
}: {
  delayDuration?: number;
  skipDelayDuration?: number;
  children: ReactNode;
}) {
  return (
    <HasBattleTooltipProviderContext.Provider value={true}>
      <TooltipPrimitive.Provider
        delayDuration={delayDuration}
        skipDelayDuration={skipDelayDuration}
        disableHoverableContent
      >
        {children}
      </TooltipPrimitive.Provider>
    </HasBattleTooltipProviderContext.Provider>
  );
}

interface BattleSquareTooltipProps {
  battle: EmceeBattleItem;
  side?: "top" | "bottom";
  emphasizeViews?: boolean;
  children: ReactElement;
}

export function BattleSquareTooltip({
  battle,
  side = "top",
  emphasizeViews = false,
  children,
}: BattleSquareTooltipProps) {
  const hasProvider = useContext(HasBattleTooltipProviderContext);
  const bucket = toContribBucket(battle.outcome);
  const style = OUTCOME_STYLES[bucket];

  const isDecided =
    battle.outcome === "win" ||
    battle.outcome === "loss" ||
    battle.outcome === "draw";

  const outcomeLabel =
    battle.outcome === "unofficial"
      ? "Unofficial"
      : battle.scoreLabel && isDecided
        ? `${style.label} ${battle.scoreLabel}`
        : style.label;

  const decisionQualifier =
    battle.outcome === "win"
      ? battle.isUnanimous
        ? "Unanimous"
        : battle.isSplit
          ? "Split"
          : null
      : null;

  const tournamentLabel = battle.tournament
    ? [battle.tournament.name, battle.tournament.stage]
        .filter(Boolean)
        .join(" · ")
    : null;

  const dateStr = battle.effectiveDate
    ? formatDate(battle.effectiveDate)
    : battle.yearInt
      ? String(battle.yearInt)
      : null;

  const viewsStr =
    battle.viewCount > 0 ? `${formatViews(battle.viewCount)} views` : null;

  const leagueLogoUrl =
    battle.primaryLeagueLogoUrl ||
    battle.tournament?.organizationLogoUrl ||
    null;
  const leagueName =
    battle.primaryLeagueName ||
    battle.tournament?.organizationName ||
    "League";

  const contextParts = [
    battle.eventName || battle.primaryLeagueName,
    dateStr,
    !emphasizeViews ? viewsStr : null,
  ].filter(Boolean);

  const tooltip = (
    <TooltipPrimitive.Root disableHoverableContent>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          align="center"
          sideOffset={8}
          avoidCollisions
          collisionPadding={{ top: 140, left: 12, right: 12, bottom: 16 }}
          data-testid="battle-activity-tooltip"
          className={cn(
            "z-[60] pointer-events-none select-none w-max max-w-[min(300px,calc(100vw-24px))] bg-neutral-900 border border-neutral-700/90 rounded-none px-3 py-2 font-sans text-left flex flex-col gap-1",
            "animate-in fade-in-0 duration-100 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
          )}
          style={{
            filter:
              "drop-shadow(0 8px 18px rgba(0, 0, 0, 0.85)) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.75))",
          }}
        >
          {/* Top Header: Matchup + Outcome on Left, League Logo on Right */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 flex flex-col gap-1">
              {/* Row 1: Full Matchup (wraps cleanly for 2v2/3v3) */}
              <div className="text-[12px] font-bold text-white leading-snug whitespace-normal break-words">
                <MatchupText text={battle.matchupLabel} />
              </div>

              {/* Row 2: Outcome + Score / Decision Qualifier (or Views highlight) */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-tight">
                {emphasizeViews && viewsStr && (
                  <span className="font-bold text-white tabular-nums">
                    {viewsStr}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "inline-block w-1.5 h-1.5 rounded-none shrink-0",
                      style.dotClass
                    )}
                  />
                  <span className={cn("font-semibold", style.tooltipMetaClass)}>
                    {outcomeLabel}
                  </span>
                  {decisionQualifier && (
                    <span className="text-neutral-400 font-normal">
                      ({decisionQualifier})
                    </span>
                  )}
                </span>
              </div>
            </div>

            {leagueLogoUrl && (
              <div
                data-testid="battle-tooltip-league-logo"
                className="relative w-8 h-8 shrink-0 overflow-hidden rounded-none border border-neutral-800 bg-neutral-950"
              >
                <Image
                  src={leagueLogoUrl}
                  alt={leagueName}
                  fill
                  sizes="32px"
                  className="object-cover"
                />
              </div>
            )}
          </div>

          {/* Optional Tournament Stage Row */}
          {tournamentLabel && (
            <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-400/95 leading-tight whitespace-normal break-words">
              <Trophy solid aria-hidden="true" className="w-2.5 h-2.5 shrink-0" />
              <span>{tournamentLabel}</span>
            </div>
          )}

          {/* Row 3: Event · Date · Views */}
          {contextParts.length > 0 && (
            <div className="text-[10px] font-medium text-neutral-400 leading-tight whitespace-normal break-words">
              {contextParts.join(" · ")}
            </div>
          )}

          <TooltipPrimitive.Arrow asChild width={12} height={7}>
            <svg
              aria-hidden="true"
              data-testid="battle-tooltip-caret"
              viewBox="0 0 12 7"
              className="block overflow-visible -mt-px"
            >
              <path d="M0 0 L12 0 L6 6.5 Z" className="fill-neutral-900" />
              <path
                d="M0.5 0.5 L6 6 L11.5 0.5"
                fill="none"
                className="stroke-neutral-700/90"
                strokeWidth="1"
              />
            </svg>
          </TooltipPrimitive.Arrow>
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );

  if (hasProvider) {
    return tooltip;
  }

  return (
    <TooltipPrimitive.Provider
      delayDuration={60}
      skipDelayDuration={300}
      disableHoverableContent
    >
      {tooltip}
    </TooltipPrimitive.Provider>
  );
}
