"use client";

import { cn } from "@/lib/utils";

interface Tab {
  id: string;
  label: string;
}

interface BattleTabsProps {
  tabs: Tab[];
  activeTab: string;
  changeTab: (tab: string) => void;
}

export function BattleTabs({ tabs, activeTab, changeTab }: BattleTabsProps) {
  return (
    <div className="sticky top-[49px] sm:top-[81px] z-30 pt-2 flex items-center gap-6 border-b border-border/60 pb-px mb-0 md:mb-6 overflow-x-auto bg-black px-4 sm:px-8 md:px-0 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => changeTab(tab.id)}
          className={cn(
            "relative pb-2 text-[11px] font-bold uppercase tracking-widest transition-colors whitespace-nowrap",
            activeTab === tab.id
              ? "text-foreground"
              : "text-muted-foreground hover:text-foreground",
            tab.id === "intel" && "ml-auto"
          )}
        >
          {tab.label}
          {activeTab === tab.id && (
            <div className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-foreground" />
          )}
        </button>
      ))}
    </div>
  );
}
