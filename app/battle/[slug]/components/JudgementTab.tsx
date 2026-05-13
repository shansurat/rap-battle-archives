"use client";

import { Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

interface JudgementTabProps {
  scoreDisplay: string | null;
  judgments: any[];
  battle: any;
}

export function JudgementTab({
  scoreDisplay,
  judgments,
  battle
}: JudgementTabProps) {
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
          <h3 className="text-sm font-black uppercase tracking-[0.3em] text-zinc-600 px-2">Individual Ballots</h3>
          {judgments.length > 0 ? (
            <div className="space-y-4">
              {judgments.map((j: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between p-6 bg-zinc-950/50 border border-zinc-900 rounded-lg group hover:border-zinc-700 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-zinc-900 flex items-center justify-center border border-zinc-800 text-[10px] font-bold text-zinc-500 uppercase">
                      {idx + 1}
                    </div>
                    <span className="text-sm font-black text-zinc-300 uppercase tracking-tight">
                      {j.judge?.emcee?.stage_name || j.judge?.guest_name || "Official Judge"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest">Voted For</span>
                    <span className="text-xs font-black text-red-500 uppercase tracking-widest bg-red-500/5 px-3 py-1 rounded border border-red-500/10">
                      Team {j.voted_for_team}
                    </span>
                  </div>
                </div>
              ))}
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
