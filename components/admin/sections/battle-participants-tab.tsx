"use client";

import { createClient } from "@/lib/supabase/client";
import useSWR from "swr";
import { LoadingState } from "@/components/ui/loading-state";
import Link from "next/link";
import { Users, ExternalLink, Trophy, Shield, Minus, Plus, Search } from "@/components/ui/icons";
import { useState } from "react";
import Image from "next/image";

interface BattleParticipantsTabProps {
  battleId: string;
}

export default function BattleParticipantsTab({
  battleId,
}: BattleParticipantsTabProps) {
  const fetchBattleParticipants = async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("battle_participants")
      .select(`
        id,
        emcee_id,
        team_side,
        billed_as,
        representing_organization:organizations(id, name, slug, logo:logo_id(public_url)),
        emcee:emcees(id, stage_name, slug, avatar:avatar_id(public_url)),
        battle:battles!inner(winner)
      `)
      .eq("battle_id", battleId)
      .order("team_side", { ascending: true });

    if (error) throw error;
    return data;
  };

  const {
    data: participants,
    error,
    isLoading,
  } = useSWR(
    battleId ? `battle-participants-${battleId}` : null,
    fetchBattleParticipants
  );

  if (isLoading) {
    return (
      <div className="space-y-3 p-6">
        {[1, 2, 3].map((i) => (
          <LoadingState key={i} message="Loading Data..." />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-center text-neutral-400">
        <p className="text-sm">Error loading participants: {error.message}</p>
      </div>
    );
  }

  if (!participants || participants.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-none border border-neutral-800 bg-neutral-900">
          <Users className="text-neutral-600" size={24} />
        </div>
        <h3 className="font-medium text-neutral-300">No participants found</h3>
        <p className="mt-1 text-sm text-neutral-500">
          Add emcees to this battle in the Details tab or via the quick-add.
        </p>
      </div>
    );
  }

  const sides = Array.from(new Set(participants.map(p => p.team_side))).sort();

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex shrink-0 items-center justify-between border-b border-neutral-800 bg-black/50 px-6 py-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-neutral-100">
          <Users size={16} className="text-neutral-500" />
          {participants.length} {participants.length === 1 ? "Participant" : "Participants"}
        </h3>
        <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">
                {sides.length} Sides
            </span>
        </div>
      </div>

      <div className="flex-1 space-y-8 overflow-y-auto p-6">
        {sides.map((side) => (
          <div key={side} className="space-y-3">
            <div className="flex items-center gap-2">
                <div className="h-px flex-1 bg-neutral-800/50" />
                <span className="font-mono text-[10px] font-black text-neutral-600 uppercase tracking-widest px-2">
                    Side {side}
                </span>
                <div className="h-px flex-1 bg-neutral-800/50" />
            </div>

            <div className="grid gap-3">
                {participants
                    .filter(p => p.team_side === side)
                    .map((participant: any) => (
                    <div
                        key={participant.id}
                        className="group flex items-center justify-between gap-4 rounded-none border border-neutral-800 bg-neutral-900/30 p-3 transition-all duration-300 hover:bg-neutral-800/40"
                    >
                        <div className="flex items-center gap-4">
                            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-none border border-neutral-800 bg-black">
                                {participant.emcee?.avatar?.public_url ? (
                                    <Image
                                        src={participant.emcee.avatar.public_url}
                                        alt={participant.emcee.stage_name}
                                        fill
                                        className="object-cover transition-transform duration-300"
                                    />
                                ) : (
                                    <div 
                                        className="flex h-full w-full items-center justify-center text-sm font-bold text-neutral-600"
                                        style={{
                                            backgroundColor: `hsl(${Math.abs((participant.emcee?.stage_name || "??").split("").reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0)) % 360}, 40%, 20%)`,
                                            color: `hsl(${Math.abs((participant.emcee?.stage_name || "??").split("").reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0)) % 360}, 70%, 80%)`
                                        }}
                                    >
                                        {(participant.emcee?.stage_name || "?").charAt(0).toUpperCase()}
                                    </div>
                                )}
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <h4 className="text-sm font-bold text-neutral-100 transition-colors group-hover:text-white">
                                        {participant.billed_as || participant.emcee?.stage_name || "Unknown Emcee"}
                                    </h4>
                                    {Array.isArray(participant.battle?.winner) && participant.battle?.winner.includes(participant.team_side) && (
                                        <Trophy size={12} className="text-yellow-500 animate-pulse" />
                                    )}
                                </div>
                                <div className="mt-0.5 flex items-center gap-3">
                                    {participant.representing_organization && (
                                        <div className="flex items-center gap-1.5 text-[10px] text-neutral-500">
                                            <Shield size={10} className="text-neutral-600" />
                                            <span>{participant.representing_organization.name}</span>
                                        </div>
                                    )}
                                    <span className="font-mono text-[9px] text-neutral-600 uppercase">
                                        {participant.emcee?.id || "—"}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {participant.emcee?.slug && (
                                <Link
                              href={`/emcee/${participant.emcee.slug}`}
                                    target="_blank"
                                    className="rounded-none p-2 text-neutral-500 opacity-0 transition-all hover:bg-neutral-800 hover:text-white group-hover:opacity-100"
                                    title="View public profile"
                                >
                                    <ExternalLink size={14} />
                                </Link>
                          )}
                        </div>
                    </div>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
