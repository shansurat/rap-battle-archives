"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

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
  const [imgSrc, setImgSrc] = useState<string | null>(heroThumbnail);

  useEffect(() => {
    setImgSrc(heroThumbnail);
  }, [heroThumbnail]);

  return (
    <div
      className={cn(
        "relative md:absolute inset-x-0 top-0 z-0 w-full bg-black pointer-events-none flex justify-center transition-all duration-700",
        isWatchMode ? "h-[180px] md:h-[400px]" : "h-[220px] md:h-[490px]"
      )}
    >
      <div className="relative w-full max-w-[1300px] h-full overflow-hidden">
        {imgSrc ? (
          <>
            <Image
              src={imgSrc}
              alt=""
              aria-hidden="true"
              fill
              unoptimized
              className="object-cover object-center opacity-85 transition-opacity duration-1000 select-none"
              onLoad={(e) => {
                const img = e.currentTarget;
                if (
                  img.naturalWidth === 120 &&
                  imgSrc === heroThumbnail &&
                  heroThumbnailFallback
                ) {
                  setImgSrc(heroThumbnailFallback);
                }
              }}
              onError={() => {
                if (imgSrc === heroThumbnail && heroThumbnailFallback) {
                  setImgSrc(heroThumbnailFallback);
                } else if (
                  heroThumbnailFallback &&
                  imgSrc === heroThumbnailFallback &&
                  heroThumbnailFallback.includes("hqdefault")
                ) {
                  setImgSrc(
                    heroThumbnailFallback.replace(
                      "hqdefault.jpg",
                      "mqdefault.jpg"
                    )
                  );
                } else if (imgSrc?.includes("mqdefault")) {
                  setImgSrc(imgSrc.replace("mqdefault.jpg", "0.jpg"));
                } else {
                  setImgSrc(null);
                }
              }}
            />

            {/* Top fade keeping transparent navbar readable over bright thumbnails */}
            <div
              className="hidden md:block absolute inset-x-0 top-0 h-[105px]"
              style={{
                background:
                  "linear-gradient(to bottom, rgba(0, 0, 0, 0.92) 0%, rgba(0, 0, 0, 0.45) 55%, transparent 100%)",
              }}
            />

            {/* Deep multi-stop bottom scrim reaching solid #000000 cleanly at the title area */}
            <div
              className={cn(
                "absolute inset-x-0 bottom-0 transition-all duration-700",
                isWatchMode
                  ? "h-[150px] md:h-[320px]"
                  : "h-[145px] md:h-[280px]"
              )}
              style={{
                background:
                  "linear-gradient(to top, #000000 0%, #000000 20%, rgba(0, 0, 0, 0.92) 40%, rgba(0, 0, 0, 0.68) 64%, rgba(0, 0, 0, 0.24) 85%, transparent 100%)",
              }}
            />

            {/* Left & right edge vignettes */}
            <div
              className="hidden md:block absolute inset-y-0 left-0 w-[10%] md:w-[200px] lg:w-[300px]"
              style={{
                background:
                  "linear-gradient(to right, #000000 0%, transparent 100%)",
              }}
            />
            <div
              className="hidden md:block absolute inset-y-0 right-0 w-[10%] md:w-[200px] lg:w-[300px]"
              style={{
                background:
                  "linear-gradient(to left, #000000 0%, transparent 100%)",
              }}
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
