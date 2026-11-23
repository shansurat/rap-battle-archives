"use client";

import { cn } from "@/lib/utils";

export interface LeagueTabItem {
  id: string;
  label: string;
  count?: number;
}

interface LeagueTabsProps {
  tabs: LeagueTabItem[];
  activeTab: string;
  changeTab: (tab: string) => void;
}

export function LeagueTabs({ tabs, activeTab, changeTab }: LeagueTabsProps) {
  return (
    <div className="sticky top-[49px] sm:top-[81px] z-30 pt-2 flex items-center gap-6 border-b border-border/60 pb-px mb-0 md:mb-6 overflow-x-auto bg-black px-4 sm:px-8 md:px-0 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => changeTab(tab.id)}
            className={cn(
              "relative pb-2 text-[11px] font-bold uppercase tracking-widest transition-colors whitespace-nowrap flex items-center gap-1.5",
              isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              tab.id === "intel" && "ml-auto"
            )}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span
                className={cn(
                  "text-[9px] px-1.5 py-0.5 rounded-none font-mono font-semibold transition-colors",
                  isActive
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground"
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
