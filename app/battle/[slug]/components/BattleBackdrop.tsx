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
    <div className="absolute inset-x-0 top-0 z-0 h-[500px] md:h-[625px] w-full bg-background pointer-events-none flex justify-center">
      <div className="relative w-full max-w-[1600px] h-full overflow-hidden">
        {imgSrc && (
          <Image
            src={imgSrc}
            alt="Battle Backdrop Thumbnail"
            fill
            unoptimized
            className="object-cover object-center transition-opacity duration-1000"
            // style={{
            //   WebkitMaskImage: 'linear-gradient(to right, transparent 0px, black 20px, black calc(100% - 20px), transparent 100%)',
            //   maskImage: 'linear-gradient(to right, transparent 0px, black 20px, black calc(100% - 20px), transparent 100%)'
            // }}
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

        {/* Dimmer overlay to darken the opaque image without making edges translucent */}
        {/* <div className="absolute inset-0 bg-background/20" /> */}

        {/* Physical Overlay Fades (Flawlessly hides edges against bg-background) */}
        <div className="absolute inset-x-0 top-0 h-[95px] bg-gradient-to-b from-background to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-[200px] bg-gradient-to-t from-background to-transparent" />
        <div
          className="absolute inset-y-0 left-0 w-[400px]"
          style={{ background: 'linear-gradient(to right, hsl(var(--background)) 0px, hsl(var(--background)) 150px, transparent 100%)' }}
        />
        <div
          className="absolute inset-y-0 right-0 w-[400px]"
          style={{ background: 'linear-gradient(to left, hsl(var(--background)) 0px, hsl(var(--background)) 150px, transparent 100%)' }}
        />
      </div>
    </div>
  );
}
