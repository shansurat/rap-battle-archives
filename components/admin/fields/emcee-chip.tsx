"use client";

import Image from "next/image";
import { X } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

type EmceeChipProps = {
  stageName: string;
  avatarUrl?: string | null;
  onRemove?: () => void;
  className?: string;
};

const avatarColors = [
  "bg-white text-black/25 text-purple-100",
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
        "group flex items-center gap-2 pl-1 pr-1.5 py-1 rounded-none border border-neutral-800 bg-neutral-900/50 hover:bg-neutral-800/80 transition-all",
        className
      )}
    >
      {/* Avatar */}
      {avatarUrl ? (
        <div className="relative h-5 w-5 shrink-0 overflow-hidden rounded-none">
          <Image
            src={avatarUrl}
            alt={stageName}
            fill
            className="object-cover"
          />
        </div>
      ) : (
        <div className={cn(
          "h-5 w-5 shrink-0 flex items-center justify-center rounded-none text-[8px] font-bold",
          getFallbackClasses(stageName)
        )}>
          {getInitial(stageName)}
        </div>
      )}

      {/* Name */}
      <span className="text-[11px] font-medium text-neutral-300 group-hover:text-neutral-100 truncate max-w-[120px]">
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
          className="h-4 w-4 flex items-center justify-center rounded-none hover:bg-white text-black/20 text-neutral-500 hover:text-neutral-400 transition-colors"
        >
          <X className="h-2.5 w-2.5" />
        </button>
      )}
    </div>
  );
}
