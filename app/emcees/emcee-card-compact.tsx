"use client";

import { EmceeCardBase, type EmceeCardData } from "./emcee-card-shared";

export function EmceeCardCompact({
  emcee,
  showWinLoss = false,
  sortBy = "name",
}: {
  emcee: EmceeCardData;
  showWinLoss?: boolean;
  sortBy?: string;
}) {
  return (
    <EmceeCardBase
      emcee={emcee}
      showWinLoss={showWinLoss}
      sortBy={sortBy}
      compact={true}
    />
  );
}
