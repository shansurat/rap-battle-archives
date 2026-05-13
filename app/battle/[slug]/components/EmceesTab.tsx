"use client";

import Link from "next/link";
import Image from "next/image";
import { User, Trophy } from "lucide-react";

interface EmceesTabProps {
  teamList: any[][];
}

export function EmceesTab({
  teamList
}: EmceesTabProps) {
  return (
    <div className="max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-16">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
        {teamList.map((team: any, tIdx: number) => (
          <div key={tIdx} className="space-y-8">
            <div className="flex items-center gap-4 mb-2">
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-700">Team {tIdx + 1}</span>
              <div className="h-px flex-1 bg-zinc-900" />
            </div>
            {team.map((p: any, pIdx: number) => (
              <Link
                key={pIdx}
                href={`/emcee/${p.emcee?.slug}`}
                className="group relative block"
              >
                <div className="relative flex items-center gap-8 p-8 bg-zinc-950 border border-zinc-900 rounded-lg transition-all group-hover:border-zinc-700 group-hover:bg-zinc-900/50">
                  <div className="relative w-24 h-24 flex-shrink-0">
                    {p.emcee?.avatar?.storage_path ? (
                      <Image
                        src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${p.emcee.avatar.storage_path}`}
                        alt={p.emcee.stage_name}
                        fill
                        className="object-cover rounded-full transition-all duration-700"
                      />
                    ) : (
                      <div className="relative w-full h-full bg-zinc-900 rounded-full flex items-center justify-center border border-zinc-800">
                        <User className="w-10 h-10 text-zinc-800" />
                      </div>
                    )}
                    {p.is_winner && (
                      <div className="absolute -top-3 -right-3 bg-yellow-500 text-black p-2 rounded-md shadow-2xl rotate-12 z-20">
                        <Trophy className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                  <div className="space-y-3">
                    <div className="text-3xl font-black tracking-tighter group-hover:text-red-500 transition-colors uppercase">
                      {p.emcee?.stage_name}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {p.battle_participant_crews?.map((c: any) => (
                        <span key={c.crew?.id} className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest bg-zinc-900 px-2 py-0.5 rounded">
                          {c.crew?.name}
                        </span>
                      ))}
                    </div>
                    {p.billed_as && (
                      <div className="text-[9px] font-black text-red-500/50 uppercase tracking-widest italic">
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
