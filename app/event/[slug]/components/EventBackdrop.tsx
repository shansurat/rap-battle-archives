"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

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
  const [imgSrc, setImgSrc] = useState<string | null>(heroBackdropUrl);

  useEffect(() => {
    setImgSrc(heroBackdropUrl);
  }, [heroBackdropUrl]);

  return (
    <div className="relative md:absolute inset-x-0 top-0 z-0 w-full bg-black pointer-events-none flex justify-center transition-all duration-700 h-[220px] md:h-[520px]">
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
                  ? "object-center scale-110 blur-xl opacity-35 saturate-125"
                  : "object-center opacity-85"
              )}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (
                  img.naturalWidth === 120 &&
                  imgSrc === heroBackdropUrl &&
                  heroBackdropFallbackUrl
                ) {
                  setImgSrc(heroBackdropFallbackUrl);
                }
              }}
              onError={() => {
                if (imgSrc === heroBackdropUrl && heroBackdropFallbackUrl) {
                  setImgSrc(heroBackdropFallbackUrl);
                } else if (
                  heroBackdropFallbackUrl &&
                  imgSrc === heroBackdropFallbackUrl &&
                  heroBackdropFallbackUrl.includes("hqdefault")
                ) {
                  setImgSrc(
                    heroBackdropFallbackUrl.replace(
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

            {/* Physical 4-edge black fades mirroring /emcee/[slug] & /battle/[slug] */}
            <div className="hidden md:block absolute inset-x-0 top-0 h-[95px] bg-gradient-to-b from-black to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-[100px] md:h-[220px] bg-gradient-to-t from-black via-black/70 to-transparent" />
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
