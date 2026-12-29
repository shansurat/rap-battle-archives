"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, SquareUser } from "@/components/ui/icons";
import {
  HoverCard,
  HoverCardArrow,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { cn } from "@/lib/utils";
import type { BattleJudgeVoteItem } from "../types";
import { OrdinalText } from "./OrdinalText";

interface VerdictJudgeRowProps {
  judge: BattleJudgeVoteItem;
  isDissent?: boolean;
}

export function VerdictJudgeRow({
  judge,
  isDissent = false,
}: VerdictJudgeRowProps) {
  const foughtCompetitors = judge.foughtCompetitors || [];

  const judgingMilestoneNode: ReactNode = judge.isAnonymous
    ? null
    : judge.judgedOrdinal === 1
      ? "Judging Debut"
      : judge.judgedOrdinal && judge.judgedOrdinal > 1
        ? (
            <>
              <OrdinalText value={judge.judgedOrdinal} /> Judged
            </>
          )
        : judge.judgedCount > 0
          ? `${judge.judgedCount} Judged`
          : null;

  const secondaryRoleText = judge.isAnonymous
    ? null
    : judge.isEmcee && judge.foughtCount > 0
      ? `${judge.foughtCount} Fought`
      : !judge.isEmcee
        ? "Guest Judge"
        : null;

  const connectionText =
    foughtCompetitors.length === 1
      ? `Fought ${foughtCompetitors[0]}`
      : foughtCompetitors.length > 1
        ? `Fought ${foughtCompetitors.length} on stage`
        : null;

  const hasSubline = Boolean(
    judgingMilestoneNode || secondaryRoleText || connectionText
  );

  const rightStatLabel =
    !judge.isAnonymous && judge.majorityRate !== null
      ? `${judge.majorityRate}% maj`
      : !judge.isAnonymous &&
          judge.judgedCount > 0 &&
          (!judge.judgedOrdinal || judge.judgedCount > judge.judgedOrdinal)
        ? `${judge.judgedCount} career`
        : null;

  const hasHoverDetails =
    !judge.isAnonymous &&
    Boolean(
      judge.slug ||
        judge.judgedOrdinal ||
        judge.judgedCount > 0 ||
        judge.majorityRate !== null ||
        judge.foughtCount > 0 ||
        foughtCompetitors.length > 0
    );

  const rowInner = (
    <>
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div
          data-testid="verdict-judge-avatar"
          className="relative w-9 h-9 rounded-none overflow-hidden shrink-0 bg-neutral-950 border border-border/40 flex items-center justify-center"
        >
          {judge.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={judge.avatarUrl}
              alt={judge.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <SquareUser
              aria-hidden="true"
              className="w-4 h-4 text-muted-foreground/60"
            />
          )}
        </div>

        <div className="min-w-0 flex-1 flex flex-col gap-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[13px] font-bold text-foreground group-hover:text-white truncate transition-colors">
              {judge.name}
            </span>
          </div>

          {hasSubline && (
            <p
              data-testid="verdict-judge-subline"
              className="text-[11px] text-muted-foreground/85 truncate flex items-center gap-1.5"
            >
              {judgingMilestoneNode && (
                <span className="shrink-0">{judgingMilestoneNode}</span>
              )}
              {judgingMilestoneNode && secondaryRoleText && (
                <span
                  aria-hidden="true"
                  className="text-muted-foreground/40 shrink-0"
                >
                  ·
                </span>
              )}
              {secondaryRoleText && (
                <span className="text-muted-foreground/75 shrink-0 tabular-nums">
                  {secondaryRoleText}
                </span>
              )}
              {(judgingMilestoneNode || secondaryRoleText) && connectionText && (
                <span
                  aria-hidden="true"
                  className="text-muted-foreground/40 shrink-0"
                >
                  ·
                </span>
              )}
              {connectionText && (
                <span className="text-foreground/75 truncate">
                  {connectionText}
                </span>
              )}
            </p>
          )}
        </div>
      </div>

      {(isDissent || rightStatLabel) && (
        <div className="shrink-0 flex items-center gap-2.5 text-[10px] font-mono tabular-nums">
          {isDissent && (
            <span
              data-testid="verdict-judge-dissent"
              className="text-[9px] font-sans font-bold uppercase tracking-[0.14em] text-rose-400/80"
            >
              Dissent
            </span>
          )}
          {rightStatLabel && (
            <span className="text-muted-foreground/75">{rightStatLabel}</span>
          )}
        </div>
      )}
    </>
  );

  const rowElement = judge.slug ? (
    <Link
      href={`/emcee/${judge.slug}`}
      data-testid="verdict-judge-row"
      className="group py-2.5 px-1 flex items-center justify-between gap-3 hover:bg-card/55 transition-colors min-w-0"
    >
      {rowInner}
    </Link>
  ) : (
    <div
      data-testid="verdict-judge-row"
      className="py-2.5 px-1 flex items-center justify-between gap-3 min-w-0"
    >
      {rowInner}
    </div>
  );

  if (!hasHoverDetails) {
    return rowElement;
  }

  const hasKpiCells = Boolean(
    judgingMilestoneNode ||
      judge.judgedCount > 0 ||
      judge.majorityRate !== null ||
      (judge.isEmcee && judge.foughtCount > 0)
  );

  return (
    <HoverCard openDelay={220} closeDelay={120}>
      <HoverCardTrigger asChild>{rowElement}</HoverCardTrigger>
      <HoverCardContent
        data-testid="verdict-judge-hover-card"
        side="top"
        align="center"
        sideOffset={8}
        avoidCollisions
        collisionPadding={{ top: 100, left: 12, right: 12, bottom: 16 }}
        className="z-[60] w-72 p-0 bg-neutral-950 border border-neutral-700/90 rounded-none shadow-none"
        style={{
          filter:
            "drop-shadow(0 12px 28px rgba(0, 0, 0, 0.9)) drop-shadow(0 2px 4px rgba(0, 0, 0, 0.75))",
        }}
      >
        {/* 1. Header */}
        <div className="px-3.5 py-3 border-b border-border/40 flex items-center gap-3">
          <div className="relative w-10 h-10 rounded-none overflow-hidden shrink-0 bg-neutral-900 border border-border/50 flex items-center justify-center">
            {judge.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={judge.avatarUrl}
                alt={judge.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <SquareUser
                aria-hidden="true"
                className="w-4 h-4 text-muted-foreground/60"
              />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-sm font-black text-foreground tracking-tight truncate">
              {judge.name}
            </span>
            <span className="block text-[10px] font-mono text-muted-foreground/75 mt-0.5">
              {judge.isEmcee ? "Emcee & Judge" : "Guest Judge"}
            </span>
          </div>
        </div>

        {/* 2. 2-Column Judging KPI Strip */}
        {hasKpiCells && (
          <div
            className={cn(
              "grid gap-px bg-border/40 border-b border-border/40",
              (judge.majorityRate !== null ||
                (judge.isEmcee && judge.foughtCount > 0)) &&
                (judgingMilestoneNode || judge.judgedCount > 0)
                ? "grid-cols-2"
                : "grid-cols-1"
            )}
          >
            {(judgingMilestoneNode || judge.judgedCount > 0) && (
              <div className="bg-neutral-950 px-3.5 py-2.5 flex flex-col gap-0.5 min-w-0">
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">
                  Judging
                </span>
                <span className="text-xs font-black text-foreground leading-snug">
                  {judgingMilestoneNode || `${judge.judgedCount} Judged`}
                </span>
                {judge.judgedCount > 0 && (
                  <span className="text-[10px] font-mono text-muted-foreground/80 tabular-nums">
                    {judge.judgedCount} career judged
                  </span>
                )}
              </div>
            )}

            {judge.majorityRate !== null ? (
              <div className="bg-neutral-950 px-3.5 py-2.5 flex flex-col gap-0.5 min-w-0">
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">
                  Consensus
                </span>
                <span className="text-sm font-black font-mono text-foreground tabular-nums leading-tight">
                  {judge.majorityRate}%
                </span>
                <span className="text-[10px] font-mono text-muted-foreground/80 tabular-nums">
                  {judge.decidedJudgedCount} decided
                </span>
              </div>
            ) : judge.isEmcee && judge.foughtCount > 0 ? (
              <div className="bg-neutral-950 px-3.5 py-2.5 flex flex-col gap-0.5 min-w-0">
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">
                  As Emcee
                </span>
                <span className="text-sm font-black font-mono text-foreground tabular-nums leading-tight">
                  {judge.foughtCount}
                </span>
                <span className="text-[10px] font-mono text-muted-foreground/80">
                  {judge.foughtCount === 1 ? "battle fought" : "battles fought"}
                </span>
              </div>
            ) : null}
          </div>
        )}

        {/* 3. Context Rows (Competitor battles + Stage connection) */}
        {((judge.majorityRate !== null &&
          judge.isEmcee &&
          judge.foughtCount > 0) ||
          foughtCompetitors.length > 0) && (
          <div className="px-3.5 py-2.5 border-b border-border/40 space-y-1.5 text-[11px]">
            {judge.majorityRate !== null &&
              judge.isEmcee &&
              judge.foughtCount > 0 && (
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75 shrink-0">
                    As Emcee
                  </span>
                  <span className="font-mono text-foreground/90 tabular-nums text-right">
                    {judge.foughtCount}{" "}
                    {judge.foughtCount === 1
                      ? "battle fought"
                      : "battles fought"}
                  </span>
                </div>
              )}

            {foughtCompetitors.length > 0 && (
              <div
                data-testid="hover-judge-connection"
                className="flex items-baseline justify-between gap-3"
              >
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75 shrink-0">
                  History
                </span>
                <span className="text-foreground/90 text-right leading-snug">
                  Battled {foughtCompetitors.join(", ")}
                </span>
              </div>
            )}
          </div>
        )}

        {/* 4. Footer */}
        {judge.slug && (
          <Link
            href={`/emcee/${judge.slug}`}
            data-testid="hover-judge-profile-link"
            className="px-3.5 py-2 bg-neutral-950 hover:bg-neutral-900 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground transition-colors"
          >
            <span>View Emcee Profile</span>
            <ArrowUpRight aria-hidden="true" className="w-3 h-3" />
          </Link>
        )}

        <HoverCardArrow asChild width={12} height={7}>
          <svg
            aria-hidden="true"
            data-testid="verdict-judge-hover-caret"
            viewBox="0 0 12 7"
            className="block overflow-visible -mt-px"
          >
            <path d="M0 0 L12 0 L6 6.5 Z" className="fill-neutral-950" />
            <path
              d="M0.5 0.5 L6 6 L11.5 0.5"
              fill="none"
              className="stroke-neutral-700/90"
              strokeWidth="1"
            />
          </svg>
        </HoverCardArrow>
      </HoverCardContent>
    </HoverCard>
  );
}
