"use client";

import { DetailBackdrop } from "@/components/detail";

interface BattleBackdropProps {
  heroThumbnail: string | null;
  heroThumbnailFallback?: string | null;
  isWatchMode?: boolean;
}

export function BattleBackdrop({
  heroThumbnail,
  heroThumbnailFallback,
  isWatchMode = false,
}: BattleBackdropProps) {
  return (
    <DetailBackdrop
      src={heroThumbnail}
      fallbackSrc={heroThumbnailFallback}
      compact={isWatchMode}
    />
  );
}
