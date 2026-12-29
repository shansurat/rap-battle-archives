export type OutcomeStyleBucket =
  | "win"
  | "loss"
  | "draw"
  | "promo"
  | "tryout"
  | "upcoming"
  | "unjudged";

export interface OutcomeStyleConfig {
  bucket: OutcomeStyleBucket;
  label: string;
  shortCode: string;
  squareClass: string;
  squareTextClass: string;
  dotClass: string;
  tooltipMetaClass: string;
}

export const OUTCOME_STYLES: Record<OutcomeStyleBucket, OutcomeStyleConfig> = {
  win: {
    bucket: "win",
    label: "Win",
    shortCode: "W",
    squareClass: "bg-emerald-500 border border-emerald-400/35",
    squareTextClass: "text-neutral-950",
    dotClass: "bg-emerald-500",
    tooltipMetaClass: "text-emerald-400",
  },
  loss: {
    bucket: "loss",
    label: "Loss",
    shortCode: "L",
    squareClass: "bg-red-500 border border-red-400/30",
    squareTextClass: "text-neutral-950",
    dotClass: "bg-red-500",
    tooltipMetaClass: "text-red-400",
  },
  draw: {
    bucket: "draw",
    label: "Draw",
    shortCode: "D",
    squareClass: "bg-sky-400 border border-sky-300/35",
    squareTextClass: "text-neutral-950",
    dotClass: "bg-sky-400",
    tooltipMetaClass: "text-sky-300",
  },
  promo: {
    bucket: "promo",
    label: "Promo",
    shortCode: "P",
    squareClass: "bg-indigo-400 border border-indigo-300/35",
    squareTextClass: "text-neutral-950",
    dotClass: "bg-indigo-400",
    tooltipMetaClass: "text-indigo-300",
  },
  tryout: {
    bucket: "tryout",
    label: "Tryout",
    shortCode: "T",
    squareClass: "bg-slate-400 border border-slate-300/35",
    squareTextClass: "text-neutral-950",
    dotClass: "bg-slate-400",
    tooltipMetaClass: "text-slate-300",
  },
  upcoming: {
    bucket: "upcoming",
    label: "Upcoming",
    shortCode: "U",
    squareClass: "bg-transparent border border-neutral-300/85",
    squareTextClass: "text-neutral-200",
    dotClass: "border border-neutral-300/85 bg-transparent",
    tooltipMetaClass: "text-neutral-200",
  },
  unjudged: {
    bucket: "unjudged",
    label: "Unjudged",
    shortCode: "–",
    squareClass: "bg-neutral-700 border border-neutral-600/40",
    squareTextClass: "text-neutral-200",
    dotClass: "bg-neutral-500",
    tooltipMetaClass: "text-neutral-300",
  },
};

export function toOutcomeStyleBucket(outcome: string): OutcomeStyleBucket {
  if (
    outcome === "win" ||
    outcome === "loss" ||
    outcome === "draw" ||
    outcome === "promo" ||
    outcome === "tryout" ||
    outcome === "upcoming" ||
    outcome === "unjudged"
  ) {
    return outcome;
  }
  return "unjudged";
}
