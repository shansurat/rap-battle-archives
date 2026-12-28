"use client";

import Link from "next/link";
import Image from "next/image";
import { ArchivePosterTooltip } from "@/components/archive";
import { cn } from "@/lib/utils";
import { groupParticipantsByTeam } from "./battle-card-shared";

export function BattleCardPoster({
  battle,
  participantsWithLabels,
  dense = false,
}: {
  battle: any;
  participantsWithLabels: any;
  dense?: boolean;
}) {
  const hasPoster = !!battle.posterUrl;
  const isTournament = battle.battleClass === "tournament";
  const posterSizes = dense
    ? "(max-width: 640px) 33vw, (max-width: 1024px) 25vw, (max-width: 1280px) 17vw, 13vw"
    : "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw";

  const titleContent = (() => {
    const teamMap = groupParticipantsByTeam(participantsWithLabels);
    const teams = Object.values(teamMap);
    if (teams.length < 2) {
      return battle.title;
    }
    return teams.map((team: any[], tIdx: number) => (
      <span key={tIdx} className="block">
        {tIdx > 0 && (
          <span
            className={cn(
              "block font-black uppercase text-neutral-600 italic opacity-80 my-0.5",
              dense ? "text-[8px]" : "text-[10px]"
            )}
          >
            vs
          </span>
        )}
        <span className="block leading-tight">
          {team.map((p: any, pIdx: number) => (
            <span key={pIdx}>
              {pIdx > 0 && (
                <span
                  className={cn(
                    "font-black uppercase text-neutral-600 px-1 italic opacity-80",
                    dense ? "text-[8px]" : "text-[10px]"
                  )}
                >
                  /
                </span>
              )}
              {p.billedAs || p.billed_as || p.emceeName || p.emcee_name || ""}
            </span>
          ))}
        </span>
      </span>
    ));
  })();

  return (
    <ArchivePosterTooltip
      label={battle.title}
      meta={battle.yearInt ? String(battle.yearInt) : null}
    >
      <Link
        href={`/battle/${battle.slug}`}
        aria-label={battle.title}
        className="block group h-full"
      >
      <article
        className={cn(
          "group relative w-full aspect-[4/5] flex flex-col bg-neutral-900 border rounded-none overflow-hidden transition-all duration-300 transform-gpu",
          isTournament
            ? "border-purple-500/40 hover:border-purple-400/80"
            : "border-neutral-800 hover:border-neutral-500"
        )}
      >
        {hasPoster ? (
          <Image
            src={battle.posterUrl}
            alt={battle.title}
            fill
            sizes={posterSizes}
            className="absolute inset-0 w-full h-full object-cover transition-all duration-300 ease-out group-hover:brightness-110"
          />
        ) : (
          <div
            data-testid="poster-fallback-container"
            className={cn(
              "absolute inset-0 flex flex-col items-center justify-center text-center bg-black",
              dense ? "p-2" : "p-3"
            )}
          >
            <h2
              className={cn(
                "font-bold text-neutral-300 break-words overflow-hidden",
                dense ? "text-[10px] sm:text-xs" : "text-xs sm:text-sm"
              )}
            >
              {titleContent}
            </h2>
            {battle.yearInt && (
              <span
                className={cn(
                  "font-bold text-neutral-600",
                  dense ? "mt-1.5 text-[9px]" : "mt-3 text-[10px]"
                )}
              >
                {battle.yearInt}
              </span>
            )}
          </div>
        )}

        {/* Subtle inner ring overlay */}
        <div
          className={cn(
            "absolute inset-0 pointer-events-none ring-1 ring-inset transition-all duration-300",
            isTournament
              ? "ring-purple-500/15 group-hover:ring-purple-400/30"
              : "ring-white/5 group-hover:ring-white/20"
          )}
        />
      </article>
      </Link>
    </ArchivePosterTooltip>
  );
}
