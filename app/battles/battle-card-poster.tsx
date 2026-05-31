import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";

function groupParticipantsByTeam(participants: any[]) {
  const teamMap: Record<string, any[]> = {};
  participants.forEach((p) => {
    const side = p.teamSide || p.team_side || '';
    if (!teamMap[side]) teamMap[side] = [];
    teamMap[side].push(p);
  });
  return teamMap;
}

export function BattleCardPoster({ battle, participantsWithLabels }: { battle: any, participantsWithLabels: any }) {
  const hasPoster = !!battle.posterUrl;

  const titleContent = (() => {
    const teamMap = groupParticipantsByTeam(participantsWithLabels);
    const teams = Object.values(teamMap);
    if (teams.length < 2) {
      return battle.title;
    }
    return teams.map((team: any[], tIdx: number) => (
      <span key={tIdx} className="block">
        {tIdx > 0 && (
          <span className="block text-[10px] font-black uppercase text-zinc-600 italic opacity-80 my-0.5">vs</span>
        )}
        <span className="block leading-tight">
          {team.map((p: any, pIdx: number) => (
            <span key={pIdx}>
              {pIdx > 0 && (
                <span className="text-[10px] font-black uppercase text-zinc-600 px-1 italic opacity-80">/</span>
              )}
              {p.billedAs || p.billed_as || p.emceeName || p.emcee_name || "TBD"}
            </span>
          ))}
        </span>
      </span>
    ));
  })();

  return (
    <Link href={`/battle/${battle.slug}`} className="block group h-full">
      <article className="group relative w-full aspect-[2/3] flex flex-col bg-zinc-900 border border-zinc-800 rounded-sm overflow-hidden transition-all duration-300 hover:border-zinc-500 hover:shadow-[0_0_15px_rgba(255,255,255,0.1)] transform-gpu">
        
        {hasPoster ? (
          <Image
            src={battle.posterUrl}
            alt={battle.title}
            fill
            className="absolute inset-0 w-full h-full object-cover transition-all duration-300 ease-out group-hover:brightness-110"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center bg-zinc-950">
            <h2 className="text-xs sm:text-sm font-bold text-zinc-300 drop-shadow-sm break-words overflow-hidden">
              {titleContent}
            </h2>
            {battle.yearInt && (
              <span className="mt-3 text-[10px] font-bold text-zinc-600">{battle.yearInt}</span>
            )}
          </div>
        )}
        
        {/* Subtle inner ring overlay */}
        <div className="absolute inset-0 pointer-events-none ring-1 ring-inset ring-white/5 group-hover:ring-white/20 transition-all duration-300" />
      </article>
    </Link>
  );
}
