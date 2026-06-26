"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

interface BattleBackdropProps {
  heroThumbnail: string | null;
  heroThumbnailFallback?: string | null;
}

export function BattleBackdrop({
  heroThumbnail,
  heroThumbnailFallback,
}: BattleBackdropProps) {
  const [imgSrc, setImgSrc] = useState<string | null>(heroThumbnail);

  useEffect(() => {
    setImgSrc(heroThumbnail);
  }, [heroThumbnail]);

  if (!heroThumbnail) return null;

  return (
    <div className="absolute inset-x-0 top-0 z-0 h-[500px] md:h-[600px] w-full bg-black pointer-events-none">
      <div className="relative w-full max-w-[1440px] mx-auto h-full overflow-hidden">
        {imgSrc && (
          <Image
            src={imgSrc}
            alt="Battle Backdrop Thumbnail"
            fill
            unoptimized
            className="object-cover object-center opacity-70 transition-opacity duration-1000"
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth === 120 && imgSrc === heroThumbnail && heroThumbnailFallback) {
                setImgSrc(heroThumbnailFallback);
              }
            }}
            onError={() => {
              if (imgSrc === heroThumbnail && heroThumbnailFallback) {
                setImgSrc(heroThumbnailFallback);
              } else if (heroThumbnailFallback && imgSrc === heroThumbnailFallback && heroThumbnailFallback.includes("hqdefault")) {
                setImgSrc(heroThumbnailFallback.replace("hqdefault.jpg", "mqdefault.jpg"));
              } else if (imgSrc?.includes("mqdefault")) {
                setImgSrc(imgSrc.replace("mqdefault.jpg", "0.jpg"));
              }
            }}
          />
        )}
        {/* Letterboxd-style vignette fades */}
        {/* Deep bottom fade so content blends into black body */}
        <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black via-black/80 to-transparent" />
        {/* Side fades */}
        <div className="absolute inset-y-0 left-0 w-64 bg-gradient-to-r from-black via-black/50 to-transparent" />
        <div className="absolute inset-y-0 right-0 w-64 bg-gradient-to-l from-black via-black/50 to-transparent" />
        {/* Top fade */}
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black via-black/40 to-transparent" />
      </div>
    </div>
  );
}
