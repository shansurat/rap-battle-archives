"use client";

import { cn } from "@/lib/utils";

export interface BattleTabItem {
  id: string;
  label: string;
  count?: number;
}

interface BattleTabsProps {
  tabs: BattleTabItem[];
  activeTab: string;
  changeTab: (tab: string) => void;
}

export function BattleTabs({ tabs, activeTab, changeTab }: BattleTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Battle sections"
      className="sticky top-[49px] sm:top-[81px] z-30 pt-2 flex items-center gap-6 border-b border-border/60 pb-px mb-0 md:mb-6 overflow-x-auto bg-black px-4 sm:px-8 md:px-0 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => changeTab(tab.id)}
            className={cn(
              "relative pb-2 text-[11px] font-bold uppercase tracking-widest transition-colors whitespace-nowrap inline-flex items-center gap-1.5 outline-none focus-visible:text-foreground",
              isActive
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground",
              tab.id === "intel" && "ml-auto"
            )}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" && tab.count > 0 && (
              <span
                className={cn(
                  "text-[10px] font-mono tabular-nums",
                  isActive ? "text-foreground/75" : "text-muted-foreground/60"
                )}
              >
                {tab.count}
              </span>
            )}
            {isActive && (
              <div className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-foreground" />
            )}
          </button>
        );
      })}
    </div>
  );
}
