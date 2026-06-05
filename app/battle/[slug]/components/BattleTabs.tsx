"use client";

import { Shield, LucideIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

interface Tab {
  id: string;
  label: string;
  icon: LucideIcon;
}

interface BattleTabsProps {
  tabs: Tab[];
  activeTab: string;
  changeTab: (tab: string) => void;
  isSticky: boolean;
  battleName: string;
}

export function BattleTabs({
  tabs,
  activeTab,
  changeTab,
  isSticky,
  battleName
}: BattleTabsProps) {
  return (
    <div className="sticky top-[64px] z-50 bg-black/80 backdrop-blur-xl border-b border-neutral-900">
      <div className="container mx-auto max-w-7xl px-6 sm:px-8">
        <div className="flex items-center w-full">
          {/* Sticky Title (Shows only when sticky) */}
          <div className={cn(
            "flex items-center gap-4 transition-all duration-300 ease-in-out overflow-hidden shrink-0",
            isSticky ? "max-w-[400px] opacity-100" : "max-w-0 opacity-0"
          )}>
            <div className="w-8 h-8 rounded-none bg-neutral-900 flex items-center justify-center border border-neutral-800 shrink-0">
              <Shield className="w-4 h-4 text-neutral-600" />
            </div>
            <span className="text-xs font-black uppercase tracking-tighter text-white truncate max-w-[300px] whitespace-nowrap">
              {battleName}
            </span>
          </div>

          {/* Left Spacer (Always grows) */}
          <div className="flex-1" />

          {/* Tabs List */}
          <div className="flex items-center shrink-0">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => changeTab(tab.id)}
                className={cn(
                  "relative flex items-center gap-3 px-10 py-6 text-[10px] font-black uppercase tracking-[0.3em] transition-all",
                  activeTab === tab.id
                    ? "text-neutral-300"
                    : "text-neutral-600 hover:text-neutral-400"
                )}
              >
                <tab.icon className={cn("w-4 h-4", activeTab === tab.id ? "text-neutral-300" : "text-neutral-800")} />
                <span className="hidden sm:inline-flex items-center gap-1.5">
                  <span>{tab.label}</span>
                  {tab.id === "watch" && (
                    <span className="px-1.5 py-0.5 text-[7px] font-black tracking-normal border border-purple-500/30 bg-white text-black/10 text-neutral-400 rounded-none uppercase leading-none">
                      beta
                    </span>
                  )}
                </span>
                {activeTab === tab.id && (
                  <div className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-white text-black -[0_0_20px_rgba(220,38,38,0.8)]" />
                )}
              </button>
            ))}
          </div>

          {/* Right Spacer (Grows only when NOT sticky) */}
          <div className={cn(
            "transition-all duration-300 ease-in-out",
            isSticky ? "flex-[0.0001] opacity-0" : "flex-1 opacity-100"
          )} />
        </div>
      </div>
    </div>
  );
}
