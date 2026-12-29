"use client";

import Image from "next/image";
import Link from "next/link";
import { Gavel, Mic2, SquareUser, Users } from "@/components/ui/icons";
import { FallbackAvatar } from "@/app/battles/cards/battle-card-shared";
import { cn } from "@/lib/utils";
import type {
  EventHostSummary,
  EventJudgeSummary,
  EventRosterMember,
  EventRosterOutcome,
} from "../types";

function RosterOutcomeBadge({ outcome }: { outcome: EventRosterOutcome }) {
  if (outcome === "win") {
    return (
      <span className="inline-flex items-center gap-1.5 leading-none shrink-0 select-none">
        <span
          aria-hidden="true"
          className="inline-block w-1.5 h-1.5 rounded-none bg-emerald-500 shrink-0"
        />
        <span className="text-[10px] font-black uppercase text-emerald-400">
          W
        </span>
      </span>
    );
  }
  if (outcome === "loss") {
    return (
      <span className="inline-flex items-center gap-1.5 leading-none shrink-0 select-none">
        <span
          aria-hidden="true"
          className="inline-block w-1.5 h-1.5 rounded-none bg-red-500 shrink-0"
        />
        <span className="text-[10px] font-black uppercase text-red-400">
          L
        </span>
      </span>
    );
  }
  if (outcome === "draw") {
    return (
      <span className="inline-flex items-center gap-1.5 leading-none shrink-0 select-none">
        <span
          aria-hidden="true"
          className="inline-block w-1.5 h-1.5 rounded-none bg-sky-400 shrink-0"
        />
        <span className="text-[10px] font-black uppercase text-sky-300">
          D
        </span>
      </span>
    );
  }
  return null;
}

interface LineupTabProps {
  roster: EventRosterMember[];
  judges: EventJudgeSummary[];
  hosts: EventHostSummary[];
  showResults: boolean;
}

export function LineupTab({
  roster,
  judges,
  hosts,
  showResults,
}: LineupTabProps) {
  if (roster.length === 0 && judges.length === 0 && hosts.length === 0) {
    return (
      <div className="px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
        <div className="flex flex-col items-center justify-center p-12 border border-border/50 bg-card/40 rounded-none text-center">
          <Users className="w-7 h-7 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-bold uppercase tracking-wider text-foreground">
            No Lineup Recorded Yet
          </p>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            Performing emcees, judges, and hosts will appear here once battles
            are linked to this event.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="event-lineup-tab"
      className="flex flex-col gap-10 px-4 sm:px-8 md:px-0 pt-6 md:pt-0 pb-8"
    >
      {/* 1. Emcees on the Card */}
      {roster.length > 0 && (
        <section
          data-testid="event-roster-section"
          className="flex flex-col gap-3.5"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
              Emcees on the Card
            </h2>
            <span className="text-[10px] font-mono tabular-nums text-muted-foreground/75">
              {roster.length} {roster.length === 1 ? "emcee" : "emcees"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-border/40 border border-border/40 rounded-none overflow-hidden">
            {roster.map((member) => {
              const primaryBattle = member.battles[0];
              const multipleBattles = member.battles.length > 1;
              const showAlias =
                Boolean(member.billedAs) &&
                member.billedAs!.toLowerCase() !==
                  member.stageName.toLowerCase();

              const recordText = multipleBattles
                ? `${member.battles.length} battles` +
                  (showResults &&
                  member.winsCount + member.lossesCount + member.drawsCount > 0
                    ? ` · ${member.winsCount}W–${member.lossesCount}L${
                        member.drawsCount > 0 ? `–${member.drawsCount}D` : ""
                      }`
                    : "")
                : null;

              const inner = (
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="relative w-10 h-10 rounded-none overflow-hidden shrink-0 bg-neutral-950 border border-border/50">
                    {member.avatarUrl ? (
                      <Image
                        src={member.avatarUrl}
                        alt={member.stageName}
                        fill
                        sizes="40px"
                        className="object-cover"
                      />
                    ) : (
                      <FallbackAvatar
                        name={member.stageName}
                        className="w-full h-full border-none text-xs"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-sm font-bold text-foreground truncate">
                        {member.stageName}
                      </span>
                      {showAlias && (
                        <span className="text-[10px] text-muted-foreground truncate">
                          ({member.billedAs})
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                      {multipleBattles
                        ? recordText
                        : primaryBattle?.dayLabel
                          ? `${primaryBattle.dayLabel} · ${primaryBattle.matchupLabel}`
                          : primaryBattle?.matchupLabel}
                    </p>
                  </div>
                </div>
              );

              const trailing =
                showResults && !multipleBattles && primaryBattle ? (
                  <RosterOutcomeBadge outcome={primaryBattle.outcome} />
                ) : null;

              return member.slug ? (
                <Link
                  key={member.key}
                  href={`/emcee/${member.slug}`}
                  className="group bg-card/50 hover:bg-card px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-colors min-w-0"
                >
                  {inner}
                  {trailing}
                </Link>
              ) : (
                <div
                  key={member.key}
                  className="bg-card/50 px-3.5 py-2.5 flex items-center justify-between gap-2.5 min-w-0"
                >
                  {inner}
                  {trailing}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Judges Panel */}
      {judges.length > 0 && (
        <section
          data-testid="event-judges-section"
          className="flex flex-col gap-3.5"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground inline-flex items-center gap-2">
              <Gavel aria-hidden="true" className="w-3.5 h-3.5" />
              <span>Judges Panel</span>
            </h2>
            <span className="text-[10px] font-mono tabular-nums text-muted-foreground/75">
              {judges.length} {judges.length === 1 ? "judge" : "judges"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-border/40 border border-border/40 rounded-none overflow-hidden">
            {judges.map((judge) => {
              const inner = (
                <>
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="relative w-8 h-8 rounded-none overflow-hidden shrink-0 bg-neutral-950 border border-border/50 flex items-center justify-center">
                      {judge.avatarUrl ? (
                        <Image
                          src={judge.avatarUrl}
                          alt={judge.name}
                          fill
                          sizes="32px"
                          className="object-cover"
                        />
                      ) : (
                        <SquareUser
                          aria-hidden="true"
                          className="w-3.5 h-3.5 text-muted-foreground"
                        />
                      )}
                    </div>
                    <span className="text-xs font-bold text-foreground truncate">
                      {judge.name}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-muted-foreground shrink-0">
                    {judge.battlesJudgedCount}{" "}
                    {judge.battlesJudgedCount === 1 ? "battle" : "battles"}
                  </span>
                </>
              );

              return judge.slug ? (
                <Link
                  key={judge.key}
                  href={`/emcee/${judge.slug}`}
                  className={cn(
                    "bg-card/50 hover:bg-card px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors min-w-0"
                  )}
                >
                  {inner}
                </Link>
              ) : (
                <div
                  key={judge.key}
                  className="bg-card/50 px-3.5 py-2.5 flex items-center justify-between gap-3 min-w-0"
                >
                  {inner}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Hosts */}
      {hosts.length > 0 && (
        <section
          data-testid="event-hosts-section"
          className="flex flex-col gap-3.5"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground inline-flex items-center gap-2">
              <Mic2 aria-hidden="true" className="w-3.5 h-3.5" />
              <span>{hosts.length === 1 ? "Host" : "Hosts"}</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-border/40 border border-border/40 rounded-none overflow-hidden">
            {hosts.map((host) => {
              const inner = (
                <>
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="relative w-8 h-8 rounded-none overflow-hidden shrink-0 bg-neutral-950 border border-border/50 flex items-center justify-center">
                      {host.avatarUrl ? (
                        <Image
                          src={host.avatarUrl}
                          alt={host.name}
                          fill
                          sizes="32px"
                          className="object-cover"
                        />
                      ) : (
                        <SquareUser
                          aria-hidden="true"
                          className="w-3.5 h-3.5 text-muted-foreground"
                        />
                      )}
                    </div>
                    <span className="text-xs font-bold text-foreground truncate">
                      {host.name}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-muted-foreground shrink-0">
                    {host.battlesHostedCount}{" "}
                    {host.battlesHostedCount === 1 ? "battle" : "battles"}
                  </span>
                </>
              );

              return host.slug ? (
                <Link
                  key={host.key}
                  href={`/emcee/${host.slug}`}
                  className="bg-card/50 hover:bg-card px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors min-w-0"
                >
                  {inner}
                </Link>
              ) : (
                <div
                  key={host.key}
                  className="bg-card/50 px-3.5 py-2.5 flex items-center justify-between gap-3 min-w-0"
                >
                  {inner}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
