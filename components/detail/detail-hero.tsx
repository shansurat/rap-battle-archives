"use client";

import { Fragment, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface DetailEyebrowOrg {
  id: string;
  name: string;
  slug: string | null;
  logoUrl: string | null;
}

interface DetailEyebrowOrganizersProps {
  organizers?: DetailEyebrowOrg[];
  suffix?: string | null;
  fallbackText?: string | null;
  className?: string;
}

/**
 * Standardized borderless eyebrow shared across /battle, /event, and /emcee heroes:
 * `[14px logo] LEAGUE NAME  ·  SECONDARY CONTEXT` — zero rectangular box chrome.
 */
export function DetailEyebrowOrganizers({
  organizers = [],
  suffix,
  fallbackText,
  className,
}: DetailEyebrowOrganizersProps) {
  const hasOrgs = organizers.length > 0;
  const trimmedSuffix = suffix?.trim() || null;
  const trimmedFallback = fallbackText?.trim() || null;

  if (!hasOrgs && !trimmedSuffix && !trimmedFallback) {
    return null;
  }

  return (
    <div
      data-testid="detail-hero-eyebrow"
      className={cn(
        "flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground",
        className
      )}
    >
      {hasOrgs ? (
        organizers.map((org, idx) => (
          <Fragment key={org.id}>
            {idx > 0 && (
              <span
                aria-hidden="true"
                className="text-muted-foreground/50 font-black px-0.5"
              >
                ×
              </span>
            )}
            {org.slug ? (
              <Link
                href={`/league/${org.slug}`}
                className="inline-flex items-center gap-1.5 text-foreground/85 hover:text-white transition-colors"
              >
                {org.logoUrl && (
                  <span className="relative w-3.5 h-3.5 shrink-0 overflow-hidden">
                    <Image
                      src={org.logoUrl}
                      alt={org.name}
                      fill
                      sizes="14px"
                      className="object-contain"
                    />
                  </span>
                )}
                <span>{org.name}</span>
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-foreground/85">
                {org.logoUrl && (
                  <span className="relative w-3.5 h-3.5 shrink-0 overflow-hidden">
                    <Image
                      src={org.logoUrl}
                      alt={org.name}
                      fill
                      sizes="14px"
                      className="object-contain"
                    />
                  </span>
                )}
                <span>{org.name}</span>
              </span>
            )}
          </Fragment>
        ))
      ) : trimmedFallback ? (
        <span className="text-foreground/80">{trimmedFallback}</span>
      ) : null}

      {trimmedSuffix && (
        <>
          {(hasOrgs || trimmedFallback) && (
            <span aria-hidden="true" className="text-muted-foreground/45">
              ·
            </span>
          )}
          <span className="text-muted-foreground/80">{trimmedSuffix}</span>
        </>
      )}
    </div>
  );
}

interface DetailHeroHeaderProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  temporal?: string | number | null;
  temporalTestId?: string;
  context?: ReactNode;
  extra?: ReactNode;
  className?: string;
}

/**
 * Standardized 4-slot editorial desktop hero header:
 * 1. Borderless eyebrow (logo + league / origin)
 * 2. Title + plain muted inline temporal anchor (NO fake underline)
 * 3. Secondary context line (real clickable links + subtle metadata)
 * 4. Optional contextual banner / switcher
 */
export function DetailHeroHeader({
  eyebrow,
  title,
  temporal,
  temporalTestId,
  context,
  extra,
  className,
}: DetailHeroHeaderProps) {
  return (
    <header className={cn("mb-5", className)}>
      {eyebrow && <div className="mb-2">{eyebrow}</div>}

      <div className="leading-[1.3]">
        <h1 className="inline text-3xl lg:text-4xl font-black text-foreground tracking-tighter drop-shadow-md mr-3">
          {title}
        </h1>

        {temporal !== null && temporal !== undefined && temporal !== "" && (
          <span
            data-testid={temporalTestId}
            className="inline-block text-sm lg:text-base font-medium text-muted-foreground/80 align-baseline tabular-nums"
          >
            {temporal}
          </span>
        )}
      </div>

      {context && (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-[13px] text-muted-foreground">
          {context}
        </div>
      )}

      {extra}
    </header>
  );
}
