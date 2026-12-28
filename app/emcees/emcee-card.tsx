"use client";

import { EmceeCardBase, type EmceeCardData } from "./emcee-card-shared";

export function EmceeCard({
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
      compact={false}
    />
  );
}
