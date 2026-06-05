"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Trophy, Swords, Gavel, LayoutGrid, List } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface JudgementTabProps {
  scoreDisplay: string | null;
  judgments: any[];
  battle: any;
  judgeStats?: Record<string, { fought: number; judged: number }>;
}

export function JudgementTab({
  scoreDisplay,
  judgments,
  battle,
  judgeStats
}: JudgementTabProps) {
  const [viewMode, setViewMode] = useState<"ballots" | "grouped">("ballots");

  const teams = useMemo(() => {
    const participants = battle?.battle_participants || [];
    return participants.reduce((acc: Record<string, any[]>, p: any) => {
      const side = String(p.team_side || "1");
      if (!acc[side]) acc[side] = [];
      acc[side].push(p);
      return acc;
    }, {});
  }, [battle?.battle_participants]);

  return (
    <div className="max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300 space-y-12">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
        <div className="md:col-span-5 space-y-8">
          <div className="p-10 bg-neutral-900/30 border border-neutral-800 rounded-none text-center backdrop-blur-sm">
            <Trophy className="w-12 h-12 text-yellow-500 mx-auto mb-6" />
            <div className="text-[10px] font-black text-neutral-600 uppercase tracking-widest mb-2">Final Verdict</div>
            <div className="text-6xl font-black tracking-tighter text-white mb-6">
              {scoreDisplay || "N/A"}
            </div>
            {judgments.length > 0 && (
              <p className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">
                Decision by {judgments.length} Registered Judges
              </p>
            )}
          </div>

          {battle.tournament && (
            <div className="p-8 bg-neutral-900/50 border border-neutral-800/20 rounded-none">
              <div className="flex items-center gap-5">
                <div className="p-4 bg-white text-black rounded-none -purple-900/40">
                  <Trophy className="w-6 h-6 text-white" />
                </div>
                <div>
                  <div className="text-sm font-black tracking-tighter uppercase text-white">{battle.tournament.name}</div>
                  <div className="text-[10px] font-bold text-neutral-300 uppercase tracking-widest mt-1">
                    {battle.tournament_stage || "Official Bracket"}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="md:col-span-7 space-y-8">
          <div className="flex items-center justify-between px-2">
            <h3 className="text-sm font-black uppercase tracking-[0.3em] text-neutral-600">
              {judgments.length} {judgments.length === 1 ? "Judge" : "Judges"}
            </h3>
            {judgments.length > 0 && (
              <button
                onClick={() => setViewMode(prev => prev === "ballots" ? "grouped" : "ballots")}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-neutral-500 hover:text-white border border-neutral-800 hover:border-neutral-700 bg-black/50 rounded-none transition-all focus:outline-none cursor-pointer"
                title={viewMode === "ballots" ? "Show Grouped View" : "Show List View"}
              >
                {viewMode === "ballots" ? (
                  <>
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Grouped</span>
                  </>
                ) : (
                  <>
                    <List className="w-3.5 h-3.5" />
                    <span>List</span>
                  </>
                )}
              </button>
            )}
          </div>
          {judgments.length > 0 ? (
            viewMode === "ballots" ? (
              <div className="space-y-4">
                {judgments.map((j: any, idx: number) => {
                  const stats = judgeStats?.[j.judge?.id] || { fought: 0, judged: 0 };
                  const isEmcee = !!j.judge?.emcee;
                  const displayName = j.judge?.emcee?.stage_name || j.judge?.guest_name || "Official Judge";
                  
                  const votedTeam = teams[String(j.voted_for_team)];
                  const votedForText = votedTeam && votedTeam.length > 0
                    ? votedTeam.map((p: any) => p.emcee?.stage_name || p.billed_as || "Unknown").join(" / ")
                    : `Team ${j.voted_for_team}`;
                  
                  return (
                    <div key={idx} className="flex items-center justify-between p-6 bg-black/50 border border-neutral-900 rounded-none group hover:border-neutral-700 transition-colors">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-none bg-neutral-900 flex items-center justify-center border border-neutral-800 text-[10px] font-bold text-neutral-500 select-none">
                          {idx + 1}
                        </div>
                        <div className="flex flex-col gap-0.5">
                          {isEmcee && j.judge.emcee.slug ? (
                            <Link
                              href={`/emcee/${j.judge.emcee.slug}`}
                              className="text-sm font-black text-neutral-200 hover:text-neutral-300 transition-colors tracking-tight"
                            >
                              {displayName}
                            </Link>
                          ) : (
                            <span className="text-sm font-black text-neutral-200 tracking-tight">
                              {displayName}
                            </span>
                          )}
                          <div className="flex items-center gap-4 text-xs font-bold font-mono text-neutral-500 mt-1 select-none">
                            {isEmcee && (
                              <div className="flex items-center gap-1.5" title={`${stats.fought} ${stats.fought === 1 ? "battle" : "battles"} fought`}>
                                <Swords className="w-3.5 h-3.5 text-neutral-600" />
                                <span>{stats.fought}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-1.5" title={`${stats.judged} ${stats.judged === 1 ? "battle" : "battles"} judged`}>
                              <Gavel className="w-3.5 h-3.5 text-neutral-600" />
                              <span>{stats.judged}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[9px] font-black text-neutral-600 uppercase tracking-widest">Voted For</span>
                        <div className="flex items-center gap-2">
                          {votedTeam && votedTeam.length > 0 && (
                            <div className="flex items-center -space-x-2 mr-1">
                              {votedTeam.map((p: any, pIdx: number) => {
                                const avatarPath = p.emcee?.avatar?.storage_path;
                                const displayName = p.emcee?.stage_name || p.billed_as || "Unknown";
                                return (
                                  <div key={pIdx} className="relative w-7 h-7 rounded-none overflow-hidden border border-neutral-900 bg-neutral-900 shrink-0" title={displayName}>
                                    {avatarPath ? (
                                      <Image
                                        src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${avatarPath}`}
                                        alt={displayName}
                                        fill
                                        className="object-cover"
                                        unoptimized
                                      />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center bg-neutral-800 text-neutral-500 text-[10px] font-black uppercase">
                                        {displayName.charAt(0)}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          <span className="text-sm font-black text-neutral-300 tracking-tight">
                            {votedForText}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-12 animate-in fade-in duration-300">
                {Object.keys(teams).sort().map((side) => {
                  const teamParticipants = teams[side];
                  const teamName = teamParticipants.map((p: any) => p.emcee?.stage_name || p.billed_as || "Unknown").join(" / ");
                  const judgesForSide = judgments.filter((j: any) => String(j.voted_for_team) === side);
                  
                  return (
                    <div key={side} className="space-y-6">
                      <div className="text-[10px] font-black uppercase tracking-widest text-neutral-500 border-b border-neutral-900 pb-3 px-2">
                        {judgesForSide.length} voted for <span className="text-neutral-300 normal-case ml-1 font-bold text-sm tracking-tight">{teamName}</span>
                      </div>
                      
                      {judgesForSide.length > 0 ? (
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-y-8 gap-x-6 px-2">
                          {judgesForSide.map((j: any, jIdx: number) => {
                            const judgeName = j.judge?.emcee?.stage_name || j.judge?.guest_name || "Official Judge";
                            const avatarPath = j.judge?.emcee?.avatar?.storage_path;
                            const guestImg = j.judge?.guest_image_url;
                            const isEmcee = !!j.judge?.emcee;
                            const stats = judgeStats?.[j.judge?.id] || { fought: 0, judged: 0 };
                            
                            return (
                              <div key={jIdx} className="flex flex-col items-center gap-3 group">
                                {isEmcee && j.judge.emcee.slug ? (
                                  <Link
                                    href={`/emcee/${j.judge.emcee.slug}`}
                                    className="relative w-16 h-16 rounded-none overflow-hidden border border-neutral-800 hover:border-neutral-600 bg-neutral-900 shrink-0 transition-all cursor-pointer"
                                  >
                                    {avatarPath ? (
                                      <Image
                                        src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${avatarPath}`}
                                        alt={judgeName}
                                        fill
                                        className="object-cover"
                                        unoptimized
                                      />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center bg-neutral-800 text-neutral-400 text-lg font-black uppercase">
                                        {judgeName.charAt(0)}
                                      </div>
                                    )}
                                  </Link>
                                ) : (
                                  <div className="relative w-16 h-16 rounded-none overflow-hidden border border-neutral-800 bg-neutral-900 shrink-0">
                                    {guestImg ? (
                                      <Image
                                        src={guestImg}
                                        alt={judgeName}
                                        fill
                                        className="object-cover"
                                        unoptimized
                                      />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center bg-neutral-850 text-neutral-400 text-lg font-black uppercase">
                                        {judgeName.charAt(0)}
                                      </div>
                                    )}
                                  </div>
                                )}
                                <div className="flex flex-col items-center text-center">
                                  {isEmcee && j.judge.emcee.slug ? (
                                    <Link
                                      href={`/emcee/${j.judge.emcee.slug}`}
                                      className="text-xs font-bold text-neutral-300 hover:text-neutral-300 transition-colors tracking-tight line-clamp-1"
                                    >
                                      {judgeName}
                                    </Link>
                                  ) : (
                                    <span className="text-xs font-bold text-neutral-300 tracking-tight line-clamp-1">
                                      {judgeName}
                                    </span>
                                  )}
                                  <div className="flex items-center gap-2.5 text-[10px] font-bold font-mono text-neutral-500 mt-1 select-none">
                                    {isEmcee && (
                                      <div className="flex items-center gap-1" title={`${stats.fought} ${stats.fought === 1 ? "battle" : "battles"} fought`}>
                                        <Swords className="w-3 h-3 text-neutral-600" />
                                        <span>{stats.fought}</span>
                                      </div>
                                    )}
                                    <div className="flex items-center gap-1" title={`${stats.judged} ${stats.judged === 1 ? "battle" : "battles"} judged`}>
                                      <Gavel className="w-3 h-3 text-neutral-600" />
                                      <span>{stats.judged}</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="px-2 py-6 bg-neutral-900/10 rounded-none border border-neutral-900 border-dashed text-center">
                          <span className="text-[10px] font-black text-neutral-700 uppercase tracking-widest italic">
                            No Votes Recorded
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <div className="p-16 bg-black border border-dashed border-neutral-900 rounded-none text-center">
              <p className="text-xs font-black text-neutral-700 uppercase tracking-widest italic">No Ballots Recorded for this Match</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
