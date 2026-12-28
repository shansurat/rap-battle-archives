"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";

export function FallbackAvatar({ name, className = "w-12 h-12 text-base" }: { name: string, className?: string }) {
  if (!name) return null;
  const initial = name.charAt(0).toUpperCase();
  const hash = name.split("").reduce((acc, char) => char.charCodeAt(0) + ((acc << 5) - acc), 0);
  const colors = [
    "bg-purple-500/20 text-purple-300 border-purple-500/20",
    "bg-blue-500/20 text-blue-500 border-blue-500/20",
    "bg-green-500/20 text-green-500 border-green-500/20",
    "bg-amber-500/20 text-amber-500 border-amber-500/20",
    "bg-violet-500/20 text-violet-500 border-violet-500/20",
    "bg-pink-500/20 text-pink-500 border-pink-500/20",
    "bg-cyan-500/20 text-cyan-500 border-cyan-500/20",
  ];
  const color = colors[Math.abs(hash) % colors.length];

  return (
    <div className={cn("flex items-center justify-center rounded-none border font-black shrink-0", color, className)}>
      {initial}
    </div>
  );
}

export function formatViews(count: number) {
  if (count >= 1_000_000_000) {
    return (count / 1_000_000_000).toFixed(1) + 'B';
  }
  if (count >= 1000000) {
    return (count / 1000000).toFixed(1) + 'M';
  }
  if (count >= 1000) {
    return (count / 1000).toFixed(1) + 'K';
  }
  return count.toString();
}

export function groupParticipantsByTeam(participants: any[]) {
  const teamMap: Record<string, any[]> = {};
  (participants || []).forEach((p) => {
    const side = p.teamSide || p.team_side || '';
    if (!teamMap[side]) teamMap[side] = [];
    teamMap[side].push(p);
  });
  return teamMap;
}

export function extractAvatarUrl(p: any): string | null {
  if (!p) return null;

  if (typeof p.emceeAvatar === "string" && p.emceeAvatar) return p.emceeAvatar;
  if (typeof p.avatarUrl === "string" && p.avatarUrl) return p.avatarUrl;
  if (typeof p.avatar_url === "string" && p.avatar_url) return p.avatar_url;

  const emcee = p.emcee || p;
  if (typeof emcee.avatar_url === "string" && emcee.avatar_url) return emcee.avatar_url;
  if (typeof emcee.avatarUrl === "string" && emcee.avatarUrl) return emcee.avatarUrl;

  const imgObj = emcee.images || emcee.avatar_image || emcee.avatar;
  if (imgObj) {
    if (Array.isArray(imgObj) && imgObj.length > 0) {
      return imgObj[0]?.public_url || imgObj[0]?.url || null;
    }
    if (typeof imgObj.public_url === "string") return imgObj.public_url;
    if (typeof imgObj.url === "string") return imgObj.url;
  }
  return null;
}

export function OpponentSplitCollage({
  participantsWithLabels,
  title,
  compact,
}: {
  participantsWithLabels?: any[];
  title?: string;
  compact?: boolean;
}) {
  const teamMap = groupParticipantsByTeam(participantsWithLabels || []);
  const teams = Object.values(teamMap);

  let teamA = teams[0] || [];
  let teamB = teams[1] || [];

  // If participants don't have explicit team_side tags and are grouped together, split them 1v1
  if (teams.length < 2 && teamA.length >= 2) {
    teamB = [teamA[1]];
    teamA = [teamA[0]];
  }

  const emceeA = teamA[0] || null;
  const emceeB = teamB[0] || null;

  let defaultNameA = "Contender A";
  let defaultNameB = "Contender B";
  if (title && title.includes(" vs ")) {
    const titleParts = title.split(/\s+vs\s+/i);
    if (titleParts[0]) defaultNameA = titleParts[0].trim();
    if (titleParts[1]) defaultNameB = titleParts[1].trim();
  }

  const nameA = emceeA ? (emceeA.billedAs || emceeA.billed_as || emceeA.emceeName || emceeA.emcee_name || defaultNameA) : defaultNameA;
  const nameB = emceeB ? (emceeB.billedAs || emceeB.billed_as || emceeB.emceeName || emceeB.emcee_name || defaultNameB) : defaultNameB;

  const avatarA = extractAvatarUrl(emceeA);
  const avatarB = extractAvatarUrl(emceeB);
  const fallbackTextSize = compact ? "text-2xl sm:text-3xl" : "text-4xl sm:text-5xl";

  return (
    <div className="absolute inset-0 bg-neutral-950 overflow-hidden select-none border-b border-neutral-900 group">
      {/* Side A (Diagonal Left) — container covers left 58%, diagonal clips the right edge */}
      <div
        className="absolute inset-y-0 left-0 overflow-hidden bg-neutral-900/90"
        style={{ width: "58%", clipPath: "polygon(0 0, 100% 0, 70% 100%, 0 100%)" }}
      >
        {avatarA ? (
          <Image
            src={avatarA}
            alt={nameA}
            fill
            className="object-cover object-center grayscale-[0.25] group-hover:grayscale-0 group-hover:scale-105 transition-all duration-500 ease-out"
          />
        ) : (
          <div className={cn("absolute inset-0 flex items-center justify-center bg-gradient-to-br from-neutral-900 to-black text-neutral-800 font-black tracking-tighter select-none", fallbackTextSize)} style={{ paddingRight: "20%" }}>
            {nameA ? nameA.charAt(0).toUpperCase() : "A"}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-black/20 via-transparent to-black/25 pointer-events-none" />
      </div>

      {/* Side B (Diagonal Right) — container covers right 58%, diagonal clips the left edge */}
      <div
        className="absolute inset-y-0 right-0 overflow-hidden bg-neutral-900/90"
        style={{ width: "58%", clipPath: "polygon(30% 0, 100% 0, 100% 100%, 0 100%)" }}
      >
        {avatarB ? (
          <Image
            src={avatarB}
            alt={nameB}
            fill
            className="object-cover object-center grayscale-[0.25] group-hover:grayscale-0 group-hover:scale-105 transition-all duration-500 ease-out"
          />
        ) : (
          <div className={cn("absolute inset-0 flex items-center justify-center bg-gradient-to-bl from-neutral-900 to-black text-neutral-800 font-black tracking-tighter select-none", fallbackTextSize)} style={{ paddingLeft: "20%" }}>
            {nameB ? nameB.charAt(0).toUpperCase() : "B"}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-l from-black/20 via-transparent to-black/25 pointer-events-none" />
      </div>

      {/* Soft Bottom Gradient Fade */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none z-10" />
    </div>
  );
}

export const ContenderMatchupFallback = OpponentSplitCollage;
