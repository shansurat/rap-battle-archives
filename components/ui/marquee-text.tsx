"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface MarqueeTextProps {
  children: React.ReactNode;
  className?: string;
  velocity?: number; // pixels per second
  separator?: React.ReactNode;
  playOnGroupHover?: boolean;
}

export function MarqueeText({
  children,
  className,
  velocity = 30,
  separator,
  playOnGroupHover = false,
}: MarqueeTextProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [duration, setDuration] = useState("0s");

  useEffect(() => {
    const checkOverflow = () => {
      if (containerRef.current && contentRef.current) {
        const containerWidth = containerRef.current.clientWidth;
        const contentWidth = contentRef.current.scrollWidth;
        const overflowing = contentWidth > containerWidth;
        
        if (overflowing) {
          const calculatedDuration = contentWidth / velocity;
          setDuration(`${calculatedDuration}s`);
        }
        
        setIsOverflowing(overflowing);
      }
    };

    checkOverflow();

    const resizeObserver = new ResizeObserver(() => {
      checkOverflow();
    });

    if (containerRef.current) resizeObserver.observe(containerRef.current);
    if (contentRef.current) resizeObserver.observe(contentRef.current);

    return () => resizeObserver.disconnect();
  }, [children, velocity]);

  const maskGradient = !isOverflowing
    ? "none"
    : playOnGroupHover
      ? "linear-gradient(to right, black 0%, black 85%, transparent 100%)"
      : "linear-gradient(to right, transparent, black 5%, black 95%, transparent)";

  return (
    <div
      ref={containerRef}
      className={cn("relative overflow-hidden whitespace-nowrap w-full", className)}
      style={{
        maskImage: maskGradient,
        WebkitMaskImage: maskGradient,
      }}
    >
      <div
        className={cn(
          "flex w-max items-center",
          isOverflowing
            ? playOnGroupHover
              ? "group-hover:animate-marquee"
              : "animate-marquee"
            : ""
        )}
        style={isOverflowing ? { animationDuration: duration } : undefined}
      >
        <div className="flex items-center">
          <div ref={contentRef} className="inline-block w-max">{children}</div>
          {isOverflowing && separator && (
            <div className="ml-2 mr-2 flex shrink-0 items-center">{separator}</div>
          )}
        </div>
        {isOverflowing && (
          <div className="flex items-center">
            <div className="inline-block w-max">{children}</div>
            {separator && (
              <div className="ml-2 mr-2 flex shrink-0 items-center">{separator}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
