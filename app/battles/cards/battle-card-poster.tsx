"use client";

import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { groupParticipantsByTeam } from "./battle-card-shared";

export function BattleCardPoster({ battle, participantsWithLabels }: { battle: any, participantsWithLabels: any }) {
  const hasPoster = !!battle.posterUrl;
  const isTournament = battle.battleClass === "tournament";

  const titleContent = (() => {
    const teamMap = groupParticipantsByTeam(participantsWithLabels);
    const teams = Object.values(teamMap);
    if (teams.length < 2) {
      return battle.title;
    }
    return teams.map((team: any[], tIdx: number) => (
      <span key={tIdx} className="block">
        {tIdx > 0 && (
          <span className="block text-[10px] font-black uppercase text-neutral-600 italic opacity-80 my-0.5">vs</span>
        )}
        <span className="block leading-tight">
          {team.map((p: any, pIdx: number) => (
            <span key={pIdx}>
              {pIdx > 0 && (
                <span className="text-[10px] font-black uppercase text-neutral-600 px-1 italic opacity-80">/</span>
              )}
              {p.billedAs || p.billed_as || p.emceeName || p.emcee_name || ""}
            </span>
          ))}
        </span>
      </span>
    ));
  })();

  return (
    <Link href={`/battle/${battle.slug}`} className="block group h-full">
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
            className="absolute inset-0 w-full h-full object-cover transition-all duration-300 ease-out group-hover:brightness-110"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center bg-black">
            <h2 className="text-xs sm:text-sm font-bold text-neutral-300 break-words overflow-hidden">
              {titleContent}
            </h2>
            {battle.yearInt && (
              <span className="mt-3 text-[10px] font-bold text-neutral-600">{battle.yearInt}</span>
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
  );
}
