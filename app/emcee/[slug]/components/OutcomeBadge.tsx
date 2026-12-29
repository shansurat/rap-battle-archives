import { cn } from "@/lib/utils";
import { OUTCOME_STYLES } from "@/lib/utils/outcome-styles";
import type { EmceeBattleOutcome } from "../types";

interface OutcomePresentation {
  dotClass: string;
  label: string;
  labelClass: string;
  isShortCode?: boolean;
}

const OUTCOME_PRESENTATION: Partial<
  Record<EmceeBattleOutcome, OutcomePresentation>
> = {
  win: {
    dotClass: OUTCOME_STYLES.win.dotClass,
    label: OUTCOME_STYLES.win.shortCode,
    labelClass: OUTCOME_STYLES.win.tooltipMetaClass,
    isShortCode: true,
  },
  loss: {
    dotClass: OUTCOME_STYLES.loss.dotClass,
    label: OUTCOME_STYLES.loss.shortCode,
    labelClass: OUTCOME_STYLES.loss.tooltipMetaClass,
    isShortCode: true,
  },
  draw: {
    dotClass: OUTCOME_STYLES.draw.dotClass,
    label: OUTCOME_STYLES.draw.shortCode,
    labelClass: OUTCOME_STYLES.draw.tooltipMetaClass,
    isShortCode: true,
  },
  upcoming: {
    dotClass: OUTCOME_STYLES.upcoming.dotClass,
    label: OUTCOME_STYLES.upcoming.label,
    labelClass: OUTCOME_STYLES.upcoming.tooltipMetaClass,
  },
  promo: {
    dotClass: OUTCOME_STYLES.promo.dotClass,
    label: OUTCOME_STYLES.promo.label,
    labelClass: "text-neutral-400",
  },
  tryout: {
    dotClass: OUTCOME_STYLES.tryout.dotClass,
    label: OUTCOME_STYLES.tryout.label,
    labelClass: "text-neutral-400",
  },
  unofficial: {
    dotClass: OUTCOME_STYLES.unjudged.dotClass,
    label: "Unofficial",
    labelClass: "text-neutral-500",
  },
};

export function OutcomeBadge({
  outcome,
  scoreLabel,
}: {
  outcome: EmceeBattleOutcome;
  scoreLabel?: string | null;
}) {
  const config = OUTCOME_PRESENTATION[outcome];
  if (!config) return null;

  const showScore =
    Boolean(scoreLabel) &&
    (outcome === "win" || outcome === "loss" || outcome === "draw");

  return (
    <span
      data-testid="outcome-badge"
      data-outcome={outcome}
      className="inline-flex items-center gap-1.5 leading-none shrink-0 select-none"
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-block w-1.5 h-1.5 rounded-none shrink-0",
          config.dotClass
        )}
      />
      <span
        className={cn(
          "text-[10px] font-black uppercase tracking-[0.12em]",
          config.isShortCode && "inline-block w-2.5 text-center tracking-normal",
          config.labelClass
        )}
      >
        {config.label}
      </span>
      {showScore && (
        <span className="font-mono text-[11px] font-medium text-neutral-400 tabular-nums">
          {scoreLabel}
        </span>
      )}
    </span>
  );
}
