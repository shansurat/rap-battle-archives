import type { EmceeBattleOutcome } from "../types";

export function OutcomeBadge({
  outcome,
  scoreLabel,
}: {
  outcome: EmceeBattleOutcome;
  scoreLabel?: string | null;
}) {
  if (outcome === "win") {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 rounded-none shrink-0">
        <span>W</span>
        {scoreLabel && (
          <span className="font-mono font-bold text-emerald-300/90">
            {scoreLabel}
          </span>
        )}
      </span>
    );
  }
  if (outcome === "loss") {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-red-500/15 text-red-400 border border-red-500/30 rounded-none shrink-0">
        <span>L</span>
        {scoreLabel && (
          <span className="font-mono font-bold text-red-300/80">
            {scoreLabel}
          </span>
        )}
      </span>
    );
  }
  if (outcome === "draw") {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-neutral-700/40 text-neutral-200 border border-neutral-600/50 rounded-none shrink-0">
        <span>Draw</span>
        {scoreLabel && <span className="font-mono">{scoreLabel}</span>}
      </span>
    );
  }
  if (outcome === "upcoming") {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30 rounded-none shrink-0">
        Upcoming
      </span>
    );
  }
  if (outcome === "promo") {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-neutral-800/80 text-neutral-300 border border-neutral-700/70 rounded-none shrink-0">
        Promo
      </span>
    );
  }
  if (outcome === "tryout") {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-blue-500/15 text-blue-300 border border-blue-500/30 rounded-none shrink-0">
        Tryout
      </span>
    );
  }
  if (outcome === "unofficial") {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-neutral-800/80 text-neutral-400 border border-neutral-700/60 rounded-none shrink-0">
        Unofficial
      </span>
    );
  }
  return null;
}
