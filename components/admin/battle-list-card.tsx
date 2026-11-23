"use client";

import Image from "next/image";
import Link from "next/link";
import { Swords, Link2Off, ExternalLink, Trophy } from "@/components/ui/icons";

export interface BattleListCardBattle {
  id: string;
  title: string;
  status?: string;
  stage?: string | null;
  subtitle?: string | null;
  is_winner?: boolean;
  youtube_id?: string | null;
  cover_image?: { public_url: string } | null;
  poster?: { public_url: string } | null;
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
    return <span className="text-sm font-semibold text-neutral-400">No participants</span>;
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
    <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-neutral-200">
      {teamArray.map(([, players], teamIdx) => (
        <span key={teamIdx} className="flex items-center gap-1.5">
          {teamIdx > 0 && (
            <span className="text-[10px] font-black uppercase tracking-widest text-neutral-500">
              vs
            </span>
          )}
          {players!.map((p, playerIdx) => (
            <span key={`${teamIdx}-${playerIdx}`} className="flex items-center gap-1.5">
              {playerIdx > 0 && (
                <span className="text-xs font-bold tracking-widest text-neutral-600">/</span>
              )}
              <span className="text-sm font-semibold text-neutral-200">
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
    <div className="flex items-center p-2.5 rounded-none border border-neutral-800 bg-neutral-900/50 hover:bg-neutral-800/50 transition-colors">
      <div className="relative w-24 h-16 shrink-0 rounded-none overflow-hidden mr-3 bg-black border border-neutral-800">
        {battle.youtube_id ? (
          <Image
            src={`https://img.youtube.com/vi/${battle.youtube_id}/mqdefault.jpg`}
            alt={battle.title}
            fill
            className="object-cover"
          />
        ) : battle.cover_image?.public_url ? (
          <Image
            src={battle.cover_image.public_url}
            alt={battle.title}
            fill
            className="object-cover"
          />
        ) : battle.poster?.public_url ? (
          <Image
            src={battle.poster.public_url}
            alt={battle.title}
            fill
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-neutral-600 bg-neutral-900">
            <Swords size={18} />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
        <ParticipantDisplay participants={battle.participants} />

        {battle.subtitle && (
          <p className="text-[11px] text-neutral-400 truncate">
            {battle.subtitle}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {battle.is_winner && (
            <span className="inline-flex items-center gap-1 rounded-none border border-yellow-900/50 bg-yellow-950/30 px-1.5 py-0.5 text-[9px] font-semibold text-yellow-400">
              <Trophy size={10} />
              Winner
            </span>
          )}
          {battle.stage && (
            <span className="inline-flex items-center rounded-none border border-purple-900/50 bg-purple-950/30 px-1.5 py-0.5 text-[9px] font-semibold text-purple-400">
              {battle.stage}
            </span>
          )}
          {battle.match_format && (
            <span className="inline-flex items-center rounded-none border border-neutral-700 bg-neutral-900/80 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-neutral-400">
              {battle.match_format}
            </span>
          )}
          {battle.battle_tags?.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center rounded-none border border-neutral-700 bg-neutral-900/80 px-1.5 py-0.5 text-[9px] font-semibold text-neutral-400"
            >
              {tag}
            </span>
          ))}
          {battle.status && (
            <span
              className={`text-[9px] px-1.5 py-0.5 rounded-none font-bold uppercase tracking-widest ${
                battle.status === "published"
                  ? "bg-green-950/30 text-green-500 border border-green-900/50"
                  : "bg-neutral-800 text-neutral-500 border border-neutral-700"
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
          className="ml-2 p-2 text-neutral-500 hover:text-neutral-300 hover:bg-black/50 rounded-none transition-all"
          title="Unlink battle"
        >
          <Link2Off size={14} />
        </button>
      )}
      {viewHref && (
        <Link
          href={viewHref}
          className="ml-1 p-2 text-neutral-500 hover:text-white rounded-none transition-all"
          title="View battle details"
        >
          <ExternalLink size={14} />
        </Link>
      )}
    </div>
  );
}
