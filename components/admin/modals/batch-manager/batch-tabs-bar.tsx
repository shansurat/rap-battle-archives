"use client";

import { FileText, RefreshCw, Sparkles, Trash2 } from "@/components/ui/icons";
import { Swords, UserCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BatchMode } from "./types";

interface BatchTabsBarProps {
  mode: BatchMode;
  isProcessing: boolean;
  onSelectMode: (mode: BatchMode) => void;
}

const TABS: Array<{
  id: BatchMode;
  label: string;
  icon: "battles" | "review" | "transcribe" | "chapters" | "cleanup" | "sync";
}> = [
  { id: "battles", label: "Battles", icon: "battles" },
  { id: "review", label: "Review", icon: "review" },
  { id: "transcribe", label: "Transcribe", icon: "transcribe" },
  { id: "chapters", label: "Chapters", icon: "chapters" },
  { id: "cleanup", label: "Cleanup", icon: "cleanup" },
  { id: "sync", label: "Sync", icon: "sync" },
];

export function BatchTabsBar({ mode, isProcessing, onSelectMode }: BatchTabsBarProps) {
  const renderIcon = (icon: (typeof TABS)[number]["icon"], active: boolean) => {
    const cls = active ? "text-neutral-200" : "text-neutral-600";
    switch (icon) {
      case "battles":
        return <Swords size={14} className={cls} />;
      case "review":
        return <UserCheck size={14} className={cls} />;
      case "transcribe":
        return <FileText size={14} className={cls} />;
      case "chapters":
        return <Sparkles size={14} className={cls} />;
      case "cleanup":
        return <Trash2 size={14} className={cls} />;
      case "sync":
        return <RefreshCw size={14} className={cls} />;
    }
  };

  return (
    <div className="flex border-b border-neutral-800 bg-black overflow-hidden relative shrink-0">
      {TABS.map((tab, idx) => {
        const active = mode === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => !isProcessing && onSelectMode(tab.id)}
            disabled={isProcessing}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 transition-all",
              idx > 0 && "border-l border-neutral-800",
              active
                ? "bg-neutral-900/50 text-neutral-200 border-b border-b-purple-500"
                : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900 disabled:opacity-30"
            )}
          >
            {renderIcon(tab.icon, active)}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
