"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

interface LeagueBackdropProps {
  heroBanner: string | null;
  heroBannerFallback?: string | null;
}

export function LeagueBackdrop({
  heroBanner,
  heroBannerFallback,
}: LeagueBackdropProps) {
  const [imgSrc, setImgSrc] = useState<string | null>(heroBanner);

  useEffect(() => {
    setImgSrc(heroBanner);
  }, [heroBanner]);

  return (
    <div className="relative md:absolute inset-x-0 top-0 z-0 w-full bg-black pointer-events-none flex justify-center transition-all duration-700 h-[220px] md:h-[480px]">
      <div className="relative w-full max-w-[1300px] h-full overflow-hidden">
        {imgSrc ? (
          <>
            <Image
              src={imgSrc}
              alt="League Backdrop"
              fill
              unoptimized
              className="object-cover object-center opacity-40 transition-opacity duration-1000"
              onError={() => {
                if (imgSrc === heroBanner && heroBannerFallback) {
                  setImgSrc(heroBannerFallback);
                } else {
                  setImgSrc(null);
                }
              }}
            />
            {/* Physical Overlay Fades for seamless blending against pure black */}
            <div className="hidden md:block absolute inset-x-0 top-0 h-[95px] bg-gradient-to-b from-black to-transparent" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black to-transparent transition-all duration-700 h-[100px] md:h-[220px]" />
            <div
              className="hidden md:block absolute inset-y-0 left-0 w-[10%] md:w-[200px] lg:w-[300px]"
              style={{ background: "linear-gradient(to right, #000000 0%, transparent 100%)" }}
            />
            <div
              className="hidden md:block absolute inset-y-0 right-0 w-[10%] md:w-[200px] lg:w-[300px]"
              style={{ background: "linear-gradient(to left, #000000 0%, transparent 100%)" }}
            />
          </>
        ) : (
          /* Subtle Stage Spotlight Fallback matching Battle Page */
          <div className="absolute inset-0 bg-black overflow-hidden">
            <div className="absolute top-[-150px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] rounded-full bg-amber-500/[0.03] blur-[130px]" />
            <div className="absolute top-[-100px] left-[40%] -translate-x-1/2 w-[600px] h-[300px] rounded-full bg-red-500/[0.015] blur-[110px]" />
          </div>
        )}
      </div>
    </div>
  );
}
