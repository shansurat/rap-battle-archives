"use client";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface EmceeAccuracyBannerProps {
  showWinLoss?: boolean;
  sortBy?: string;
  winLossAccuracy?: string;
  missingRecords?: number;
  missingBattles?: string[];
}

export function EmceeAccuracyBanner({
  showWinLoss = false,
  sortBy = "name",
  winLossAccuracy,
  missingRecords,
  missingBattles = [],
}: EmceeAccuracyBannerProps) {
  const isWinLossMetric = ["win-loss", "wins", "losses", "win-rate"].includes(sortBy);
  const shouldShow = (showWinLoss || isWinLossMetric) && winLossAccuracy && winLossAccuracy !== "100.0";

  if (!shouldShow) return null;

  return (
    <div className="bg-muted/30 border-l-2 border-border text-muted-foreground px-3.5 py-2.5 text-xs leading-relaxed mb-6">
      <p>
        Win/Loss records are based on available judging data. Currently,{" "}
        <span className="text-foreground font-medium">{winLossAccuracy}%</span> of judged (non-promo) battles have results recorded.{" "}
        {missingRecords && missingRecords > 0 ? (
          <span>
            There are{" "}
            <TooltipProvider delayDuration={0}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="underline decoration-dotted decoration-muted-foreground/60 underline-offset-4 cursor-help text-foreground/90 hover:text-foreground transition-colors">
                    <span className="font-medium">{missingRecords}</span> judged battles
                  </span>
                </TooltipTrigger>
                <TooltipContent
                  side="top"
                  align="center"
                  className="max-w-[300px] bg-popover border-border text-popover-foreground p-3 shadow-lg"
                >
                  <p className="font-bold text-foreground text-xs mb-2 uppercase tracking-widest">
                    Missing Results
                  </p>
                  <ul className="text-xs space-y-1">
                    {missingBattles.slice(0, 10).map((b, i) => (
                      <li key={i} className="truncate">
                        · {b}
                      </li>
                    ))}
                    {missingBattles.length > 10 && (
                      <li className="text-muted-foreground italic mt-1">
                        ...and {missingBattles.length - 10} more
                      </li>
                    )}
                  </ul>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>{" "}
            that do not have any recorded results yet.
          </span>
        ) : null}
      </p>
      {isWinLossMetric && (
        <p className="mt-1 text-muted-foreground/80 text-[11px]">
          Emcees with 0 wins and 0 losses are hidden when sorting by win/loss metrics.
        </p>
      )}
    </div>
  );
}
