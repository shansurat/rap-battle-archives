"use client";

import { DetailBackdrop } from "@/components/detail";

interface EmceeBackdropProps {
  heroBackdropUrl: string | null;
  heroBackdropFallbackUrl?: string | null;
  isPortraitFallback?: boolean;
}

export function EmceeBackdrop({
  heroBackdropUrl,
  heroBackdropFallbackUrl,
  isPortraitFallback = false,
}: EmceeBackdropProps) {
  return (
    <DetailBackdrop
      src={heroBackdropUrl}
      fallbackSrc={heroBackdropFallbackUrl}
      isPortraitFallback={isPortraitFallback}
      portraitObjectPosition="top"
    />
  );
}
