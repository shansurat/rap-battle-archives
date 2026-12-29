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
      heightClass="h-[160px] md:h-[340px]"
      scrimHeightClass="h-[110px] md:h-[200px]"
    />
  );
}
