"use client";

import { createContext, useContext, type ReactElement, type ReactNode } from "react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

const HasPosterTooltipProviderContext = createContext(false);

export function ArchivePosterTooltipProvider({
  delayDuration = 120,
  skipDelayDuration = 250,
  children,
}: {
  delayDuration?: number;
  skipDelayDuration?: number;
  children: ReactNode;
}) {
  return (
    <HasPosterTooltipProviderContext.Provider value={true}>
      <TooltipPrimitive.Provider
        delayDuration={delayDuration}
        skipDelayDuration={skipDelayDuration}
        disableHoverableContent
      >
        {children}
      </TooltipPrimitive.Provider>
    </HasPosterTooltipProviderContext.Provider>
  );
}

export interface ArchivePosterTooltipProps {
  label: ReactNode;
  meta?: ReactNode;
  side?: "top" | "bottom";
  children: ReactElement;
}

export function ArchivePosterTooltip({
  label,
  meta,
  side = "top",
  children,
}: ArchivePosterTooltipProps) {
  const hasProvider = useContext(HasPosterTooltipProviderContext);

  const tooltip = (
    <TooltipPrimitive.Root disableHoverableContent>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          align="center"
          sideOffset={8}
          avoidCollisions
          collisionPadding={{ top: 140, left: 12, right: 12, bottom: 16 }}
          data-testid="poster-pulso-tooltip"
          className={cn(
            "z-[60] pointer-events-none select-none bg-neutral-800 border border-neutral-700 rounded-none px-2.5 py-1.5 font-sans text-[12px] font-semibold leading-none tracking-[0.01em] text-white whitespace-nowrap max-w-[min(360px,calc(100vw-24px))] flex items-center gap-1.5",
            "animate-in fade-in-0 duration-100 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
          )}
          style={{
            filter:
              "drop-shadow(0 6px 14px rgba(0, 0, 0, 0.85)) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.7))",
          }}
        >
          <span className="truncate">{label}</span>
          {meta && (
            <span className="shrink-0 font-medium text-neutral-400">
              {meta}
            </span>
          )}
          <TooltipPrimitive.Arrow asChild width={12} height={7}>
            <svg
              aria-hidden="true"
              data-testid="poster-tooltip-caret"
              viewBox="0 0 12 7"
              className="block overflow-visible -mt-px"
            >
              <path d="M0 0 L12 0 L6 6.5 Z" className="fill-neutral-800" />
              <path
                d="M0.5 0.5 L6 6 L11.5 0.5"
                fill="none"
                className="stroke-neutral-700"
                strokeWidth="1"
              />
            </svg>
          </TooltipPrimitive.Arrow>
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );

  if (hasProvider) {
    return tooltip;
  }

  return (
    <TooltipPrimitive.Provider delayDuration={0} disableHoverableContent>
      {tooltip}
    </TooltipPrimitive.Provider>
  );
}
