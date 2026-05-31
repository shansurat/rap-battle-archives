"use client";

import { memo, useState } from "react";
import Link from "next/link";
import Image from "next/image";

import { cn } from "@/lib/utils";
import { Calendar, Trophy, Eye, Shield, ArrowRight, Youtube, Gavel, AlignLeft, LayoutGrid } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useBattleView } from "./battle-view-context";
import { MarqueeText } from "@/components/ui/marquee-text";

export function FallbackAvatar({ name, className = "w-12 h-12 text-base" }: { name: string, className?: string }) {
  if (!name) return null;
  const initial = name.charAt(0).toUpperCase();
  const hash = name.split("").reduce((acc, char) => char.charCodeAt(0) + ((acc << 5) - acc), 0);
  const colors = [
    "bg-red-500/20 text-red-500 border-red-500/20",
    "bg-blue-500/20 text-blue-500 border-blue-500/20",
    "bg-green-500/20 text-green-500 border-green-500/20",
    "bg-amber-500/20 text-amber-500 border-amber-500/20",
    "bg-violet-500/20 text-violet-500 border-violet-500/20",
    "bg-pink-500/20 text-pink-500 border-pink-500/20",
    "bg-cyan-500/20 text-cyan-500 border-cyan-500/20",
  ];
  const color = colors[Math.abs(hash) % colors.length];

  return (
    <div className={cn("flex items-center justify-center rounded-full border font-black shrink-0 shadow-sm", color, className)}>
      {initial}
    </div>
  );
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "long",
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

const BattleCardInner = memo(function BattleCardInner({
  battle,
  participantsWithLabels,
  isExpanded,
  onToggle
}: {
  battle: any;
  participantsWithLabels: any;
  isExpanded: boolean;
  onToggle: (view: "detailed" | "logo") => void;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const view = (isExpanded || isHovered) ? "detailed" : "logo";

  const titleContent = (() => {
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
            <span className="text-[12px] font-black uppercase tracking-normal text-zinc-500 px-1.5 italic opacity-60">vs</span>
            {" "}
          </>
        )}
        {team.map((p: any, pIdx: number) => (
          <span key={pIdx}>
            {pIdx > 0 && (
              <span className="text-[12px] font-black uppercase tracking-normal text-zinc-500 px-1.5 italic opacity-60">/</span>
            )}
            {p.billedAs || p.billed_as || p.emceeName || p.emcee_name || "TBD"}
          </span>
        ))}
      </span>
    ));
  })();

  return (
    <div key={battle.id} className="block break-inside-avoid">
      <Link href={`/battle/${battle.slug}`} className="block group h-full">
        <article
          className="group relative h-full flex flex-col bg-zinc-950 border border-zinc-900 rounded-sm overflow-hidden transition-all duration-500 hover:border-red-900/50 hover:shadow-[0_20px_50px_-20px_rgba(220,38,38,0.15)] transform-gpu"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >

          <figure className="relative aspect-video w-full overflow-hidden m-0">
            {battle.thumbnailUrl ? (
              <Image
                src={battle.thumbnailUrl}
                alt={battle.title}
                fill
                className={cn(
                  "absolute inset-0 w-full h-full transition-all duration-700 ease-out group-hover:opacity-80 grayscale-[0.5] group-hover:grayscale-0",
                  battle.isPoster
                    ? "object-cover scale-100 group-hover:scale-105"
                    : "object-cover scale-[1.4] group-hover:scale-[1.50]"
                )}
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-zinc-900">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-700">No Signal</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/60 to-transparent pointer-events-none" />
          </figure>

          <div className="flex flex-col flex-1 p-5 gap-5 pt-0 -mt-8 z-10">
            <div className="space-y-2">
              <div className="flex w-full">
                <h2 className="text-xl font-black tracking-normal text-white w-full leading-[25px]">
                  <div className="w-full group-hover:hidden overflow-hidden block">
                    <MarqueeText
                      className="w-full"
                      separator={<span className="text-[12px] font-black uppercase tracking-normal text-zinc-500 italic opacity-60">vs</span>}
                    >
                      {titleContent}
                    </MarqueeText>
                  </div>
                  <div className="hidden group-hover:block w-full whitespace-normal">
                    {titleContent}
                  </div>
                </h2>
              </div>
              <div className="flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-500">
                {battle.eventDate && (
                  <span>{formatDate(battle.eventDate)}</span>
                )}
                {battle.viewCount > 0 && (
                  <>
                    <div className="h-1 w-1 rounded-full bg-zinc-800" />
                    <div className="flex items-center gap-1">
                      <Eye className="w-3 h-3 text-zinc-700" />
                      <span>{formatViews(battle.viewCount)}</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            <motion.div
              initial={false}
              animate={{ height: view === "logo" ? 52 : "auto" }}
              transition={{ duration: 0.5, ease: "easeInOut" }}
              className="overflow-hidden"
            >
              <div className="min-h-0">
                <motion.div layout className={cn("flex", view === "logo" ? "flex-row items-center gap-2 mb-1" : "flex-col items-start gap-3")}>
                      {battle.organizationName && (
                        <motion.div layout="position" className={cn("flex items-center", view === "logo" ? "gap-0" : "gap-3 text-zinc-400")} title={view === "logo" ? battle.organizationName : undefined}>
                          <motion.div layout="position" className="shrink-0 w-12 h-12 relative overflow-hidden rounded-full">
                            {battle.organizationLogo ? (
                              <Image src={battle.organizationLogo} alt={battle.organizationName} fill className="w-full h-full rounded-full object-cover shadow-sm bg-zinc-900 border border-zinc-800" />
                            ) : (
                              <FallbackAvatar name={battle.organizationName} className="w-full h-full text-base" />
                            )}
                          </motion.div>
                          <motion.div
                            layout="position"
                            initial={false}
                            animate={{
                              width: view === "logo" ? 0 : "auto",
                              opacity: view === "logo" ? 0 : 1
                            }}
                            className="overflow-hidden whitespace-nowrap"
                          >
                            <span className="text-xs font-semibold truncate leading-none">{battle.organizationName}</span>
                          </motion.div>
                        </motion.div>
                      )}

                      {battle.tournamentName && (
                        <motion.div layout="position" className={cn("flex items-center", view === "logo" ? "gap-0" : "gap-3 text-zinc-400")} title={view === "logo" ? battle.tournamentName : undefined}>
                          <motion.div layout="position" className="shrink-0 w-12 h-12 relative overflow-hidden rounded-full">
                            {battle.tournamentLogo ? (
                              <Image src={battle.tournamentLogo} alt={battle.tournamentName} fill className="w-full h-full rounded-full object-cover shadow-sm bg-zinc-900 border border-zinc-800" />
                            ) : (
                              <FallbackAvatar name={battle.tournamentName} className="w-full h-full text-base" />
                            )}
                          </motion.div>
                          <motion.div
                            layout="position"
                            initial={false}
                            animate={{
                              width: view === "logo" ? 0 : "auto",
                              opacity: view === "logo" ? 0 : 1
                            }}
                            className="overflow-hidden whitespace-nowrap"
                          >
                            <div className="flex flex-col gap-1 justify-center">
                              <span className="text-xs font-semibold truncate leading-none">{battle.tournamentName}</span>
                              <span className="text-[10px] font-medium text-zinc-500 truncate leading-none uppercase tracking-wide">
                                {battle.tournamentStage || "Pending"}
                              </span>
                            </div>
                          </motion.div>
                        </motion.div>
                      )}

                      {battle.eventName && (
                        <motion.div layout="position" className={cn("flex items-center", view === "logo" ? "gap-0" : "gap-3 text-zinc-400")} title={view === "logo" ? battle.eventName : undefined}>
                          <motion.div layout="position" className="shrink-0 w-12 h-12 relative overflow-hidden rounded-full">
                            {battle.eventLogo ? (
                              <Image src={battle.eventLogo} alt={battle.eventName} fill className="w-full h-full rounded-full object-cover shadow-sm bg-zinc-900 border border-zinc-800" />
                            ) : (
                              <FallbackAvatar name={battle.eventName} className="w-full h-full text-base" />
                            )}
                          </motion.div>
                          <motion.div
                            layout="position"
                            initial={false}
                            animate={{
                              width: view === "logo" ? 0 : "auto",
                              opacity: view === "logo" ? 0 : 1
                            }}
                            className="overflow-hidden whitespace-nowrap"
                          >
                            <div className="flex flex-col gap-1 justify-center">
                              <span className="text-xs font-semibold truncate leading-none">{battle.eventName}</span>
                              {(battle.eventVenue || battle.eventCity) && (
                                <span className="text-[10px] font-medium text-zinc-500 truncate leading-none uppercase tracking-wide">
                                  {battle.eventVenue ? battle.eventVenue : battle.eventCity}
                                </span>
                              )}
                            </div>
                          </motion.div>
                        </motion.div>
                      )}

                      <motion.div
                        layout="position"
                        initial={false}
                        animate={{
                          height: (!battle.youtubePublishedAt || view === "logo") ? 0 : "auto",
                          opacity: view === "logo" ? 0 : 1,
                          marginTop: view === "logo" ? 0 : 4
                        }}
                        className="overflow-hidden whitespace-nowrap"
                      >
                        <div className="flex items-center gap-3 text-zinc-400">
                          <Youtube className="w-3.5 h-3.5 text-zinc-700 flex-shrink-0" />
                          <span className="truncate text-xs font-semibold leading-none">Published at {battle.youtubePublishedAt ? formatDate(battle.youtubePublishedAt) : ""}</span>
                        </div>
                      </motion.div>
                    </motion.div>
              </div>
            </motion.div>
            <AnimatePresence>
              {isHovered && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ 
                    opacity: 1, 
                    height: "auto", 
                    marginTop: "auto",
                    transition: { delay: 0.5, duration: 0.3, ease: "easeOut" } 
                  }}
                  exit={{ opacity: 0, height: 0, marginTop: 0, transition: { duration: 0.2 } }}
                  className="flex items-center gap-2 overflow-hidden pt-2"
                >
              <div
                className={cn(
                  "flex items-center gap-1.5 rounded-sm border px-2 py-1 text-[9px] font-black uppercase tracking-[0.15em] leading-none",
                  battle.battleClass === "tournament"
                    ? "bg-red-500/10 text-red-400 border-red-500/20"
                    : battle.battleClass === "promo"
                      ? "bg-violet-500/10 text-violet-300 border-violet-500/20"
                      : battle.battleClass === "tryout"
                        ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                        : "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"
                )}
              >
                <span>{battle.battleClass === "non_tournament_judged" ? "Judged" : battle.battleClass ? battle.battleClass.replace(/_/g, " ") : "Judged"}</span>
                {battle.judgeCount > 0 && (
                  <>
                    <span className="opacity-40">•</span>
                    <span className="flex items-center gap-1">
                      <Gavel className="w-2.5 h-2.5" />
                      {battle.judgeCount}
                    </span>
                  </>
                )}
              </div>
              {battle.battleFormat && (
                <span className="rounded-sm border border-zinc-800 bg-zinc-900/50 px-2 py-1 text-[9px] font-black uppercase tracking-[0.15em] leading-none text-zinc-500">
                  {battle.battleFormat}
                </span>
              )}

                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="px-5 py-3.5 bg-zinc-900/30 border-t border-zinc-900 flex items-center justify-between group-hover:bg-red-950/10 transition-colors">
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 group-hover:text-red-500 transition-colors">View Battle</span>
            <ArrowRight className="size-4 text-zinc-700 group-hover:text-red-500 group-hover:translate-x-1 transition-all" />
          </div>

          {/* Decorative corner element on hover */}
          <div className="absolute top-0 right-0 w-24 h-24 bg-red-600/5 blur-[40px] opacity-0 group-hover:opacity-100 transition-opacity" />
        </article>
      </Link>
    </div>
  );
}, (prev, next) => {
  // Only re-render if THIS card's expansion state changed, avoiding accidental layout animations when other cards resize
  return prev.isExpanded === next.isExpanded && prev.battle.id === next.battle.id;
});

export function BattleCard({ battle, participantsWithLabels }: { battle: any, participantsWithLabels: any }) {
  const { expandedId, setExpandedId } = useBattleView();
  const isExpanded = expandedId === battle.id;

  const handleToggle = (newView: "detailed" | "logo") => {
    if (newView === "detailed") setExpandedId(battle.id);
    else setExpandedId(null);
  };

  return (
    <BattleCardInner
      battle={battle}
      participantsWithLabels={participantsWithLabels}
      isExpanded={isExpanded}
      onToggle={handleToggle}
    />
  );
}
