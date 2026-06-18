"use client";

import Link from "next/link";
import Image from "next/image";
import { SquareUser, Trophy } from "@/components/ui/icons";

interface EmceesTabProps {
  teamList: any[][];
  winner?: string[] | null;
}

export function EmceesTab({
  teamList,
  winner
}: EmceesTabProps) {
  return (
    <div className="max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300 space-y-16">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
        {teamList.map((team: any, tIdx: number) => (
          <div key={tIdx} className="space-y-8">
            <div className="flex items-center gap-4 mb-2">
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-neutral-700">Team {tIdx + 1}</span>
              <div className="h-px flex-1 bg-neutral-900" />
            </div>
            {team.map((p: any, pIdx: number) => (
              <Link
                key={pIdx}
                href={`/emcee/${p.emcee?.slug}`}
                className="group relative block"
              >
                <div className="relative flex items-center gap-8 p-8 bg-black border border-neutral-900 rounded-none transition-all group-hover:border-neutral-700 group-hover:bg-neutral-900/50">
                  <div className="relative w-24 h-24 flex-shrink-0">
                    {p.emcee?.avatar?.storage_path ? (
                      <Image
                        src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${p.emcee.avatar.storage_path}`}
                        alt={p.emcee.stage_name}
                        fill
                        className="object-cover rounded-none transition-all duration-300"
                      />
                    ) : (
                      <div className="relative w-full h-full bg-neutral-900 rounded-none flex items-center justify-center border border-neutral-800">
                        <SquareUser className="w-10 h-10 text-neutral-800" />
                      </div>
                    )}
                    {winner && Array.isArray(winner) && winner.includes(p.team_side) && (
                      <div className="absolute -top-3 -right-3 bg-yellow-500 text-black p-2 rounded-none rotate-12 z-20">
                        <Trophy className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                  <div className="space-y-3">
                    <div className="text-3xl font-black tracking-tighter group-hover:text-neutral-300 transition-colors uppercase">
                      {p.emcee?.stage_name}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {p.battle_participant_crews?.map((c: any) => (
                        <span key={c.crew?.id} className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest bg-neutral-900 px-2 py-0.5 rounded-none">
                          {c.crew?.name}
                        </span>
                      ))}
                    </div>
                    {p.billed_as && (
                      <div className="text-[9px] font-black text-neutral-300/50 uppercase tracking-widest italic">
                        Billed as {p.billed_as}
                      </div>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
