"use client";

import { Info } from "@/components/ui/icons";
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
    <div className="bg-primary/10 border border-primary/20 text-primary px-4 py-3 rounded-none text-xs mb-[-1rem] flex gap-2">
      <Info className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
      <div className="flex-1">
        <strong>Note:</strong> Win/Loss records are based on available judging data. Currently,{" "}
        <strong>{winLossAccuracy}%</strong> of judged (non-promo) battles have results recorded.{" "}
        {missingRecords && missingRecords > 0 ? (
          <span className="inline-block">
            There are{" "}
            <TooltipProvider delayDuration={0}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="underline decoration-dotted underline-offset-4 cursor-help opacity-90 hover:opacity-100 transition-opacity">
                    <strong>{missingRecords}</strong> judged battles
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
                        • {b}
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
        {isWinLossMetric && (
          <span className="block mt-1 opacity-80 text-[11px]">
            Emcees with 0 wins and 0 losses are hidden when sorting by win/loss metrics.
          </span>
        )}
      </div>
    </div>
  );
}
