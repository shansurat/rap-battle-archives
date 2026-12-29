"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

export const DETAIL_MAIN_OFFSET_CLASS = "-mt-[40px] md:mt-0 md:pt-[355px]";
export const DETAIL_MAIN_NO_BACKDROP_CLASS = "pt-6 md:pt-28";

export interface DetailBackdropProps {
  src: string | null;
  fallbackSrc?: string | null;
  isPortraitFallback?: boolean;
  portraitObjectPosition?: "top" | "center";
  compact?: boolean;
  heightClass?: string;
  scrimHeightClass?: string;
}

export function DetailBackdrop({
  src,
  fallbackSrc,
  isPortraitFallback = false,
  portraitObjectPosition = "center",
  compact = false,
  heightClass,
  scrimHeightClass,
}: DetailBackdropProps) {
  const [imgSrc, setImgSrc] = useState<string | null>(src);

  useEffect(() => {
    setImgSrc(src);
  }, [src]);

  return (
    <div
      className={cn(
        "relative md:absolute inset-x-0 top-0 z-0 w-full bg-black pointer-events-none flex justify-center transition-all duration-700",
        heightClass ?? (compact ? "h-[180px] md:h-[400px]" : "h-[220px] md:h-[490px]")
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
              className={cn(
                "object-cover transition-opacity duration-1000 select-none",
                isPortraitFallback
                  ? cn(
                      portraitObjectPosition === "top"
                        ? "object-top"
                        : "object-center",
                      "scale-110 blur-xl opacity-35 saturate-125"
                    )
                  : "object-center opacity-85"
              )}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (
                  img.naturalWidth === 120 &&
                  imgSrc === src &&
                  fallbackSrc
                ) {
                  setImgSrc(fallbackSrc);
                }
              }}
              onError={() => {
                if (imgSrc === src && fallbackSrc) {
                  setImgSrc(fallbackSrc);
                } else if (
                  fallbackSrc &&
                  imgSrc === fallbackSrc &&
                  fallbackSrc.includes("hqdefault")
                ) {
                  setImgSrc(
                    fallbackSrc.replace("hqdefault.jpg", "mqdefault.jpg")
                  );
                } else if (imgSrc?.includes("mqdefault")) {
                  setImgSrc(imgSrc.replace("mqdefault.jpg", "0.jpg"));
                } else {
                  setImgSrc(null);
                }
              }}
            />

            {/* Top navbar scrim keeping transparent header links crisp */}
            <div
              className="hidden md:block absolute inset-x-0 top-0 h-[105px]"
              style={{
                background:
                  "linear-gradient(to bottom, rgba(0, 0, 0, 0.92) 0%, rgba(0, 0, 0, 0.45) 55%, transparent 100%)",
              }}
            />

            {/* Deep 6-stop bottom scrim reaching solid #000000 at the title baseline */}
            <div
              className={cn(
                "absolute inset-x-0 bottom-0 transition-all duration-700",
                scrimHeightClass ??
                  (compact
                    ? "h-[140px] md:h-[300px]"
                    : "h-[125px] md:h-[225px]")
              )}
              style={{
                background:
                  "linear-gradient(to top, #000000 0%, #000000 10%, rgba(0, 0, 0, 0.88) 32%, rgba(0, 0, 0, 0.56) 58%, rgba(0, 0, 0, 0.18) 82%, transparent 100%)",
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
          <div className="absolute inset-0 bg-black overflow-hidden">
            <div className="absolute top-[-150px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] rounded-full bg-amber-500/[0.03] blur-[130px]" />
            <div className="absolute top-[-100px] left-[40%] -translate-x-1/2 w-[600px] h-[300px] rounded-full bg-red-500/[0.015] blur-[110px]" />
          </div>
        )}
      </div>
    </div>
  );
}
