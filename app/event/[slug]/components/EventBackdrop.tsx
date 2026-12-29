"use client";

import { DetailBackdrop } from "@/components/detail";

interface EventBackdropProps {
  heroBackdropUrl: string | null;
  heroBackdropFallbackUrl?: string | null;
  isPortraitFallback?: boolean;
}

export function EventBackdrop({
  heroBackdropUrl,
  heroBackdropFallbackUrl,
  isPortraitFallback = false,
}: EventBackdropProps) {
  return (
    <DetailBackdrop
      src={heroBackdropUrl}
      fallbackSrc={heroBackdropFallbackUrl}
      isPortraitFallback={isPortraitFallback}
      portraitObjectPosition="center"
    />
  );
}
