"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Trophy } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { formatAgeFromDates, groupCareerFirsts } from "../stats";
import type { EmceeCareerFirst, EmceeProfileData } from "../types";
import { MatchupText, OpponentMatchupText } from "./MatchupText";
import { OutcomeBadge } from "./OutcomeBadge";

const INITIAL_VISIBLE_COUNT = 6;

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatFirstDate(
  effectiveDate: string | null,
  yearInt: number | null
): string | null {
  if (effectiveDate) {
    const parsed = new Date(effectiveDate.replace(" ", "T"));
    if (!Number.isNaN(parsed.getTime())) {
      return `${SHORT_MONTHS[parsed.getUTCMonth()]} ${parsed.getUTCFullYear()}`;
    }
  }
  if (yearInt && yearInt > 0) {
    return String(yearInt);
  }
  return null;
}

function computeAgeAtEvent(
  birthdate: string | null,
  effectiveDate: string | null
): number | null {
  if (!birthdate || !effectiveDate) return null;
  const eventDate = new Date(effectiveDate.replace(" ", "T"));
  if (Number.isNaN(eventDate.getTime())) return null;
  const age = formatAgeFromDates(birthdate, null, eventDate);
  if (age === null || age < 10 || age > 100) return null;
  return age;
}

interface CareerFirstsSectionProps {
  profile: EmceeProfileData;
  firsts: EmceeCareerFirst[];
}

export function CareerFirstsSection({
  profile,
  firsts,
}: CareerFirstsSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const grouped = useMemo(() => groupCareerFirsts(firsts), [firsts]);

  if (grouped.length < 2) {
    return null;
  }

  const hasOverflow = grouped.length > INITIAL_VISIBLE_COUNT;
  const visibleGroups =
    hasOverflow && !isExpanded
      ? grouped.slice(0, INITIAL_VISIBLE_COUNT)
      : grouped;

  return (
    <section
      data-testid="emcee-career-firsts"
      className="flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
          Firsts
        </h2>
        {hasOverflow && (
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
          >
            {isExpanded ? "Show fewer" : `Show all ${grouped.length}`}
          </button>
        )}
      </div>

      <div className="flex flex-col divide-y divide-border/30 border-y border-border/30">
        {visibleGroups.map((group) => {
          const dateLabel = formatFirstDate(group.effectiveDate, group.yearInt);
          const ageAtEvent = computeAgeAtEvent(
            profile.birthdate,
            group.effectiveDate
          );

          const metaSubParts: string[] = [];
          if (group.careerBattleNumber != null) {
            metaSubParts.push(`Battle #${group.careerBattleNumber}`);
          }
          if (ageAtEvent !== null) {
            metaSubParts.push(`Age ${ageAtEvent}`);
          }

          const contextParts: string[] = [];
          if (group.contextLabel) {
            contextParts.push(group.contextLabel);
          }
          for (const note of group.detailNotes) {
            if (
              note &&
              note.toLowerCase() !== (group.contextLabel || "").toLowerCase() &&
              !contextParts.includes(note)
            ) {
              contextParts.push(note);
            }
          }
          const contextLine = contextParts.join(" · ");

          return (
            <Link
              key={group.key}
              href={group.href}
              data-testid="career-first-row"
              data-target-type={group.targetType}
              className="group flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4 py-3 -mx-2 px-2 hover:bg-card/40 transition-colors"
            >
              {/* Date & career sequence */}
              <div className="flex items-baseline sm:flex-col sm:w-28 shrink-0 gap-2 sm:gap-0.5 font-mono tabular-nums">
                {dateLabel && (
                  <span className="text-[11px] font-semibold text-foreground/85">
                    {dateLabel}
                  </span>
                )}
                {metaSubParts.length > 0 && (
                  <span className="text-[10px] text-muted-foreground">
                    {metaSubParts.join(" · ")}
                  </span>
                )}
              </div>

              {/* Labels, matchup / tournament title, context */}
              <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  {group.labels.map((label, idx) => (
                    <span
                      key={label}
                      className={cn(
                        "inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.18em]",
                        group.targetType === "tournament"
                          ? "text-amber-400/90"
                          : "text-muted-foreground"
                      )}
                    >
                      {idx > 0 && (
                        <span
                          aria-hidden="true"
                          className="text-muted-foreground/45"
                        >
                          ·
                        </span>
                      )}
                      <span>{label}</span>
                    </span>
                  ))}
                </div>

                <p className="text-sm font-extrabold text-foreground group-hover:text-white truncate transition-colors">
                  {group.targetType === "battle" ? (
                    <OpponentMatchupText
                      opponentsLabel={group.opponentsLabel || group.title}
                      teammatesLabel={group.teammatesLabel}
                      billedAs={group.billedAs}
                      primaryStageName={profile.stageName}
                    />
                  ) : group.targetType === "tournament" ? (
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <Trophy
                        solid
                        aria-hidden="true"
                        className="w-3.5 h-3.5 text-amber-400/85 shrink-0"
                      />
                      <span className="truncate">{group.title}</span>
                    </span>
                  ) : (
                    <MatchupText text={group.title} />
                  )}
                </p>

                {contextLine && (
                  <p className="text-[11px] text-muted-foreground truncate">
                    {contextLine}
                  </p>
                )}
              </div>

              {/* Trailing Outcome / Role Badge */}
              <div className="flex items-center sm:justify-end shrink-0 mt-0.5 sm:mt-0">
                {group.targetType === "battle" && group.outcome ? (
                  <OutcomeBadge
                    outcome={group.outcome}
                    scoreLabel={group.scoreLabel}
                  />
                ) : group.targetType === "tournament" ? (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-amber-400/90 leading-none shrink-0">
                    <Trophy
                      solid
                      aria-hidden="true"
                      className="w-2.5 h-2.5 shrink-0"
                    />
                    <span>Title</span>
                  </span>
                ) : group.targetType === "judged" ? (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground leading-none shrink-0">
                    <span
                      aria-hidden="true"
                      className="inline-block w-1.5 h-1.5 rounded-none bg-neutral-500 shrink-0"
                    />
                    <span>Judged</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground leading-none shrink-0">
                    <span
                      aria-hidden="true"
                      className="inline-block w-1.5 h-1.5 rounded-none bg-neutral-500 shrink-0"
                    />
                    <span>Hosted</span>
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
