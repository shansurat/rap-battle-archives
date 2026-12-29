"use client";

import Link from "next/link";
import Image from "next/image";
import { ArchivePosterTooltip } from "@/components/archive";
import { cn } from "@/lib/utils";
import {
  resolveEmceeAvatarTooltipMeta,
  type EmceeCardData,
} from "./emcee-card-shared";

export function EmceeCardAvatar({
  emcee,
  showWinLoss = false,
  sortBy = "name",
}: {
  emcee: EmceeCardData;
  showWinLoss?: boolean;
  sortBy?: string;
}) {
  const isChampion = (emcee.tournamentsWon || 0) > 0;
  const initial = (emcee.stageName || "?").charAt(0).toUpperCase();
  const tooltipMeta = resolveEmceeAvatarTooltipMeta(emcee, {
    showWinLoss,
    sortBy,
  });

  return (
    <ArchivePosterTooltip label={emcee.stageName} meta={tooltipMeta}>
      <Link
        href={emcee.slug ? `/emcee/${emcee.slug}` : "#"}
        aria-label={emcee.stageName}
        data-testid="emcee-avatar-card"
        className="group block h-full outline-none focus-visible:ring-1 focus-visible:ring-ring"
      >
        <article
          className={cn(
            "relative w-full aspect-square overflow-hidden rounded-none border bg-neutral-950 transition-all duration-300 transform-gpu",
            isChampion
              ? "border-amber-500/40 group-hover:border-amber-400/80"
              : "border-neutral-900 group-hover:border-neutral-600"
          )}
        >
          {emcee.avatarUrl ? (
            <Image
              src={emcee.avatarUrl}
              alt={emcee.avatarAlt || emcee.stageName}
              fill
              sizes="(max-width: 640px) 25vw, (max-width: 1024px) 17vw, (max-width: 1280px) 13vw, 10vw"
              className="object-cover grayscale-[0.3] group-hover:grayscale-0 scale-100 group-hover:scale-[1.04] transition-all duration-300 ease-out"
            />
          ) : (
            <div
              data-testid="emcee-avatar-fallback"
              className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 px-1.5 text-center bg-gradient-to-br from-neutral-900 to-black select-none"
            >
              <span className="font-black text-xl sm:text-2xl tracking-tighter text-neutral-700 group-hover:text-neutral-500 transition-colors leading-none">
                {initial}
              </span>
              <span className="text-[9px] font-bold text-neutral-400 group-hover:text-neutral-200 transition-colors truncate max-w-full leading-tight">
                {emcee.stageName}
              </span>
            </div>
          )}

          {/* Subtle inner ring overlay */}
          <div
            aria-hidden="true"
            className={cn(
              "absolute inset-0 pointer-events-none ring-1 ring-inset transition-all duration-300",
              isChampion
                ? "ring-amber-500/15 group-hover:ring-amber-400/30"
                : "ring-white/5 group-hover:ring-white/20"
            )}
          />
        </article>
      </Link>
    </ArchivePosterTooltip>
  );
}
