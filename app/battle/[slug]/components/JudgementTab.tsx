"use client";

import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { Trophy, Swords, Gavel } from "lucide-react";
import { cn } from "@/lib/utils";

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
    <div className="max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-12">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
        <div className="md:col-span-5 space-y-8">
          <div className="p-10 bg-zinc-900/30 border border-zinc-800 rounded-lg text-center backdrop-blur-sm">
            <Trophy className="w-12 h-12 text-yellow-500 mx-auto mb-6" />
            <div className="text-[10px] font-black text-zinc-600 uppercase tracking-widest mb-2">Final Verdict</div>
            <div className="text-6xl font-black tracking-tighter text-white mb-6">
              {scoreDisplay || "N/A"}
            </div>
            {judgments.length > 0 && (
              <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                Decision by {judgments.length} Registered Judges
              </p>
            )}
          </div>

          {battle.tournament && (
            <div className="p-8 bg-red-950/10 border border-red-900/20 rounded-lg">
              <div className="flex items-center gap-5">
                <div className="p-4 bg-red-600 rounded-md shadow-lg shadow-red-900/40">
                  <Trophy className="w-6 h-6 text-white" />
                </div>
                <div>
                  <div className="text-sm font-black tracking-tighter uppercase text-white">{battle.tournament.name}</div>
                  <div className="text-[10px] font-bold text-red-500 uppercase tracking-widest mt-1">
                    {battle.tournament_stage || "Official Bracket"}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="md:col-span-7 space-y-8">
          <h3 className="text-sm font-black uppercase tracking-[0.3em] text-zinc-600 px-2">
            {judgments.length} {judgments.length === 1 ? "Judge" : "Judges"}
          </h3>
          {judgments.length > 0 ? (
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
                  <div key={idx} className="flex items-center justify-between p-6 bg-zinc-950/50 border border-zinc-900 rounded-lg group hover:border-zinc-700 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-zinc-900 flex items-center justify-center border border-zinc-800 text-[10px] font-bold text-zinc-500 select-none">
                        {idx + 1}
                      </div>
                      <div className="flex flex-col gap-0.5">
                        {isEmcee && j.judge.emcee.slug ? (
                          <Link
                            href={`/emcee/${j.judge.emcee.slug}`}
                            className="text-sm font-black text-zinc-200 hover:text-red-500 transition-colors tracking-tight"
                          >
                            {displayName}
                          </Link>
                        ) : (
                          <span className="text-sm font-black text-zinc-200 tracking-tight">
                            {displayName}
                          </span>
                        )}
                        <div className="flex items-center gap-4 text-xs font-bold font-mono text-zinc-500 mt-1 select-none">
                          {isEmcee && (
                            <div className="flex items-center gap-1.5" title={`${stats.fought} ${stats.fought === 1 ? "battle" : "battles"} fought`}>
                              <Swords className="w-3.5 h-3.5 text-zinc-600" />
                              <span>{stats.fought}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-1.5" title={`${stats.judged} ${stats.judged === 1 ? "battle" : "battles"} judged`}>
                            <Gavel className="w-3.5 h-3.5 text-zinc-600" />
                            <span>{stats.judged}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest">Voted For</span>
                      <div className="flex items-center gap-2">
                        {votedTeam && votedTeam.length > 0 && (
                          <div className="flex items-center -space-x-2 mr-1">
                            {votedTeam.map((p: any, pIdx: number) => {
                              const avatarPath = p.emcee?.avatar?.storage_path;
                              const displayName = p.emcee?.stage_name || p.billed_as || "Unknown";
                              return (
                                <div key={pIdx} className="relative w-7 h-7 rounded-full overflow-hidden border border-zinc-900 bg-zinc-900 shadow-sm shrink-0" title={displayName}>
                                  {avatarPath ? (
                                    <Image
                                      src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${avatarPath}`}
                                      alt={displayName}
                                      fill
                                      className="object-cover"
                                      unoptimized
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center bg-zinc-800 text-zinc-500 text-[10px] font-black uppercase">
                                      {displayName.charAt(0)}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                        <span className="text-sm font-black text-red-500 tracking-tight">
                          {votedForText}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-16 bg-zinc-950 border border-dashed border-zinc-900 rounded-lg text-center">
              <p className="text-xs font-black text-zinc-700 uppercase tracking-widest italic">No Ballots Recorded for this Match</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
