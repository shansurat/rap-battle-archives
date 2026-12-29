import { cn } from "@/lib/utils";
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
    dotClass: "bg-emerald-500",
    label: "W",
    labelClass: "text-emerald-400",
    isShortCode: true,
  },
  loss: {
    dotClass: "bg-red-500",
    label: "L",
    labelClass: "text-red-400",
    isShortCode: true,
  },
  draw: {
    dotClass: "bg-sky-400",
    label: "D",
    labelClass: "text-sky-300",
    isShortCode: true,
  },
  upcoming: {
    dotClass: "border border-amber-400/85 bg-transparent",
    label: "Upcoming",
    labelClass: "text-amber-400",
  },
  promo: {
    dotClass: "bg-violet-400/85",
    label: "Promo",
    labelClass: "text-neutral-400",
  },
  tryout: {
    dotClass: "bg-amber-500/85",
    label: "Tryout",
    labelClass: "text-neutral-400",
  },
  unofficial: {
    dotClass: "bg-neutral-500",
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
