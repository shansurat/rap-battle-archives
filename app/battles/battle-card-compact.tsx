import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Eye, Clock, Trophy, Flame, Activity, Gavel, PlayIcon } from "@/components/ui/icons";
import { MarqueeText } from "@/components/ui/marquee-text";

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatViews(count: number) {
  if (count >= 1000000) {
    return (count / 1000000).toFixed(1) + 'M';
  }
  if (count >= 1000) {
    return (count / 1000).toFixed(1) + 'K';
  }
  return count.toString();
}

function groupParticipantsByTeam(participants: any[]) {
  const teamMap: Record<string, any[]> = {};
  participants.forEach((p) => {
    const side = p.teamSide || p.team_side || '';
    if (!teamMap[side]) teamMap[side] = [];
    teamMap[side].push(p);
  });
  return teamMap;
}

export function BattleCardCompact({ battle, participantsWithLabels }: { battle: any, participantsWithLabels: any }) {
  return (
    <Link href={`/battle/${battle.slug}`} className="block group h-full">
      <article className="group relative h-full flex flex-col gap-2 bg-black border border-neutral-900 rounded-none overflow-hidden transition-all duration-300 hover:border-neutral-700/50 transform-gpu">
        
        
        
        {/* Thumbnail */}
        <figure className="relative aspect-video w-full overflow-hidden bg-neutral-900">
          {battle.thumbnailUrl ? (
            <Image
              src={battle.thumbnailUrl}
              alt={battle.title}
              fill
              className={cn(
                "absolute inset-0 w-full h-full transition-all duration-300 ease-out group-hover:opacity-80 grayscale-[0.5] group-hover:grayscale-0",
                battle.isPoster 
                  ? "object-cover scale-100 " 
                  : "object-cover scale-[1.4] group-hover:scale-[1.50]"
              )}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-neutral-700">No Signal</span>
            </div>
          )}
          
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-transparent pointer-events-none" />
        </figure>

        <div className="flex flex-col flex-1 p-2 pt-0 -mt-12 z-10 gap-1">
          <div className="flex items-end justify-between gap-2 h-[40px] overflow-hidden">
            <h2 className="text-sm font-bold leading-tight text-white group-hover:text-neutral-300 transition-colors flex-1 overflow-hidden w-full flex">
              <MarqueeText 
                className="w-full"
                separator={<span className="text-[10px] font-black uppercase text-neutral-500 italic opacity-60">vs</span>}
              >
                {(() => {
                  const teamMap = groupParticipantsByTeam(participantsWithLabels);
                  const teams = Object.values(teamMap);
                  if (teams.length < 2) {
                    return battle.title;
                  }
                  return teams.map((team: any[], tIdx: number) => (
                    <span key={tIdx}>
                      {tIdx > 0 && (
                        <>
                          {" "}
                          <span className="text-[10px] font-black uppercase text-neutral-500 px-1 italic opacity-60">vs</span>
                          {" "}
                        </>
                      )}
                      {team.map((p: any, pIdx: number) => (
                        <span key={pIdx}>
                          {pIdx > 0 && (
                            <>
                              <span className="text-[10px] font-black uppercase text-neutral-500 px-1 italic opacity-60">/</span>
                              <wbr />
                            </>
                          )}
                          {p.billedAs || p.billed_as || p.emceeName || p.emcee_name || "TBD"}
                          {(p.isUnofficial || p.is_unofficial) && (
                            <span className="text-neutral-500 font-bold tracking-widest uppercase text-[0.6em] ml-1.5 align-middle border border-neutral-800 rounded-none px-1 py-0.5 bg-neutral-900">
                              Unofficial
                            </span>
                          )}
                        </span>
                      ))}
                    </span>
                  ));
                })()}
              </MarqueeText>
            </h2>
            <div 
              className={cn(
                "p-1 -mb-[2px] rounded-none bg-black/40 backdrop-blur-md  transition-opacity opacity-80 group-hover:opacity-100 shrink-0",
                battle.battleClass === "tournament"
                  ? "text-neutral-400"
                  : battle.battleClass === "promo"
                    ? "text-violet-400"
                    : battle.battleClass === "tryout"
                      ? "text-amber-400"
                      : "text-emerald-400"
              )}
              title={battle.battleClass === "non_tournament_judged" ? "Judged" : battle.battleClass ? battle.battleClass.replace(/_/g, " ") : "Judged"}
            >
              {battle.battleClass === "tournament" ? <Trophy className="w-3 h-3" /> :
               battle.battleClass === "promo" ? <Flame className="w-3 h-3" /> :
               battle.battleClass === "tryout" ? <Activity className="w-3 h-3" /> :
               <Gavel className="w-3 h-3" />}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-medium text-neutral-500">
            {battle.viewCount > 0 && (
              <div className="flex items-center gap-1 shrink-0">
                <PlayIcon variant="lineal" className="w-3 h-3 text-neutral-600" />
                <span>{formatViews(battle.viewCount)}</span>
              </div>
            )}
            
            {battle.youtubePublishedAt && (
              <div className="flex items-center gap-1 shrink-0">
                <Clock className="w-3 h-3 text-neutral-600" />
                <span>{formatDate(battle.youtubePublishedAt)}</span>
              </div>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
