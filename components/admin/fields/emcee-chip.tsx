"use client";

import Image from "next/image";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

type EmceeChipProps = {
  stageName: string;
  avatarUrl?: string | null;
  onRemove?: () => void;
  className?: string;
};

const avatarColors = [
  "bg-red-600/25 text-red-100",
  "bg-orange-600/25 text-orange-100",
  "bg-amber-600/25 text-amber-100",
  "bg-emerald-600/25 text-emerald-100",
  "bg-cyan-600/25 text-cyan-100",
  "bg-blue-600/25 text-blue-100",
  "bg-violet-600/25 text-violet-100",
  "bg-fuchsia-600/25 text-fuchsia-100",
];

const getFallbackClasses = (seed: string) => {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return avatarColors[hash % avatarColors.length];
};

const getInitial = (name: string) => {
  return name.trim().charAt(0).toUpperCase() || "E";
};

export default function EmceeChip({
  stageName,
  avatarUrl,
  onRemove,
  className,
}: EmceeChipProps) {
  return (
    <div
      className={cn(
        "group flex items-center gap-2 pl-1 pr-1.5 py-1 rounded-full border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800/80 transition-all",
        className
      )}
    >
      {/* Avatar */}
      {avatarUrl ? (
        <div className="relative h-5 w-5 shrink-0 overflow-hidden rounded-full">
          <Image
            src={avatarUrl}
            alt={stageName}
            fill
            className="object-cover"
          />
        </div>
      ) : (
        <div className={cn(
          "h-5 w-5 shrink-0 flex items-center justify-center rounded-full text-[8px] font-bold",
          getFallbackClasses(stageName)
        )}>
          {getInitial(stageName)}
        </div>
      )}

      {/* Name */}
      <span className="text-[11px] font-medium text-zinc-300 group-hover:text-zinc-100 truncate max-w-[120px]">
        {stageName}
      </span>

      {/* Remove Button */}
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onRemove();
          }}
          className="h-4 w-4 flex items-center justify-center rounded-full hover:bg-red-500/20 text-zinc-500 hover:text-red-400 transition-colors"
        >
          <X className="h-2.5 w-2.5" />
        </button>
      )}
    </div>
  );
}
