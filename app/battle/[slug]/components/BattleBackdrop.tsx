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

  return (
    <div className="relative md:absolute inset-x-0 top-0 z-0 h-[220px] md:h-[575px] w-full bg-black pointer-events-none flex justify-center">
      <div className="relative w-full max-w-[1300px] h-full overflow-hidden">
        {imgSrc ? (
          <>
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
            {/* Physical Overlay Fades (Flawlessly hides edges against pure black background) */}
            <div className="hidden md:block absolute inset-x-0 top-0 h-[95px] bg-gradient-to-b from-black to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-[90px] md:h-[200px] bg-gradient-to-t from-black to-transparent" />
            <div
              className="hidden md:block absolute inset-y-0 left-0 w-[10%] md:w-[200px] lg:w-[300px]"
              style={{ background: 'linear-gradient(to right, #000000 0%, transparent 100%)' }}
            />
            <div
              className="hidden md:block absolute inset-y-0 right-0 w-[10%] md:w-[200px] lg:w-[300px]"
              style={{ background: 'linear-gradient(to left, #000000 0%, transparent 100%)' }}
            />
          </>
        ) : (
          /* Subtle Stage Spotlight Fallback */
          <div className="absolute inset-0 bg-black overflow-hidden">
            <div className="absolute top-[-150px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] rounded-full bg-amber-500/[0.03] blur-[130px]" />
            <div className="absolute top-[-100px] left-[40%] -translate-x-1/2 w-[600px] h-[300px] rounded-full bg-red-500/[0.015] blur-[110px]" />
          </div>
        )}
      </div>
    </div>
  );
}
