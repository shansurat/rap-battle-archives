"use client";

import Image from "next/image";
import Link from "next/link";
import { Swords, Link2Off, ExternalLink } from "lucide-react";

export interface BattleListCardBattle {
  id: string;
  title: string;
  status?: string;
  youtube_id?: string | null;
  match_format?: string | null;
  battle_tags?: string[];
  participants?: {
    billedAs: string;
    teamSide?: string | null;
    isWinner?: boolean;
  }[];
}

interface BattleListCardProps {
  battle: BattleListCardBattle;
  onUnlink?: () => void;
  viewHref?: string;
}

function ParticipantDisplay({ participants }: { participants: BattleListCardBattle["participants"] }) {
  if (!participants || participants.length === 0) {
    return <span className="text-sm font-semibold text-zinc-400">No participants</span>;
  }

  // Group by teamSide
  const teams: Record<string, typeof participants> = {};
  for (const p of participants) {
    const side = p.teamSide || "unknown";
    if (!teams[side]) teams[side] = [];
    teams[side].push(p);
  }

  const teamArray = Object.entries(teams);

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-zinc-200">
      {teamArray.map(([, players], teamIdx) => (
        <span key={teamIdx} className="flex items-center gap-1.5">
          {teamIdx > 0 && (
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
              vs
            </span>
          )}
          {players!.map((p, playerIdx) => (
            <span key={`${teamIdx}-${playerIdx}`} className="flex items-center gap-1.5">
              {playerIdx > 0 && (
                <span className="text-xs font-bold tracking-widest text-zinc-600">/</span>
              )}
              <span className="text-sm font-semibold text-zinc-200">
                {p.billedAs || "Unknown"}
              </span>
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}

export function BattleListCard({ battle, onUnlink, viewHref }: BattleListCardProps) {
  return (
    <div className="flex items-center p-2.5 rounded-lg border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800/50 transition-colors">
      {/* Thumbnail */}
      <div className="relative w-24 h-16 shrink-0 rounded overflow-hidden mr-3 bg-zinc-950 border border-zinc-800">
        {battle.youtube_id ? (
          <Image
            src={`https://img.youtube.com/vi/${battle.youtube_id}/mqdefault.jpg`}
            alt={battle.title}
            fill
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-zinc-600 bg-zinc-900">
            <Swords size={18} />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
        <ParticipantDisplay participants={battle.participants} />

        <div className="flex flex-wrap items-center gap-1.5">
          {battle.match_format && (
            <span className="inline-flex items-center rounded border border-zinc-700 bg-zinc-900/80 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
              {battle.match_format}
            </span>
          )}
          {battle.battle_tags?.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center rounded border border-zinc-700 bg-zinc-900/80 px-1.5 py-0.5 text-[9px] font-semibold text-zinc-400"
            >
              {tag}
            </span>
          ))}
          {battle.status && (
            <span
              className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-widest ${
                battle.status === "published"
                  ? "bg-green-950/30 text-green-500 border border-green-900/50"
                  : "bg-zinc-800 text-zinc-500 border border-zinc-700"
              }`}
            >
              {battle.status}
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      {onUnlink && (
        <button
          type="button"
          onClick={onUnlink}
          className="ml-2 p-2 text-zinc-500 hover:text-red-500 hover:bg-zinc-950/50 rounded transition-all active:scale-95"
          title="Unlink battle"
        >
          <Link2Off size={14} />
        </button>
      )}
      {viewHref && (
        <Link
          href={viewHref}
          className="ml-1 p-2 text-zinc-500 hover:text-white rounded transition-all"
          title="View battle details"
        >
          <ExternalLink size={14} />
        </Link>
      )}
    </div>
  );
}
