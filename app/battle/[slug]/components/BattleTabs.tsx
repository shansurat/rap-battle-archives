"use client";

import { Shield, LucideIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

import { Fragment } from "react";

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
  teamList?: any[][];
  heroThumbnail?: string | null;
  heroThumbnailFallback?: string | null;
}

export function BattleTabs({
  tabs,
  activeTab,
  changeTab,
  isSticky,
  battleName,
  teamList,
  heroThumbnail,
  heroThumbnailFallback
}: BattleTabsProps) {
  return (
    <div className="sticky top-[64px] z-50 bg-black/80 backdrop-blur-xl border-b border-neutral-900">
      <div className="container mx-auto max-w-7xl px-6 sm:px-8">
        <div className="flex items-center w-full">
          {/* Sticky Title (Shows only when sticky) */}
          <div className={cn(
            "flex items-center gap-4 transition-all duration-300 ease-in-out overflow-hidden shrink-0",
            isSticky ? "max-w-[200px] md:max-w-[400px] opacity-100" : "max-w-0 opacity-0"
          )}>
            {heroThumbnail ? (
              <img 
                src={heroThumbnail} 
                className="w-8 h-8 rounded-none object-cover border border-neutral-800 shrink-0" 
                alt="Battle thumbnail"
                onError={(e) => {
                  if (heroThumbnailFallback && e.currentTarget.src !== heroThumbnailFallback) {
                    e.currentTarget.src = heroThumbnailFallback;
                  } else {
                    e.currentTarget.style.display = 'none';
                  }
                }}
              />
            ) : null}
            <div className="flex items-center gap-1.5 md:gap-2 text-xs font-black tracking-tighter text-white truncate max-w-[140px] md:max-w-[300px] whitespace-nowrap">
              {teamList ? (
                teamList.map((team, idx) => (
                  <Fragment key={idx}>
                    {idx > 0 && (
                      <span className="text-white/40 italic select-none uppercase tracking-tight text-[10px]">vs</span>
                    )}
                    <span className="flex items-center gap-1">
                      {team.map((p: any, pIdx: number) => (
                        <Fragment key={pIdx}>
                          {pIdx > 0 && (
                            <span className="text-white/30 font-black italic select-none">/</span>
                          )}
                          <span>{p.emcee?.stage_name || p.billed_as || "Unknown"}</span>
                        </Fragment>
                      ))}
                    </span>
                  </Fragment>
                ))
              ) : (
                <span>{battleName}</span>
              )}
            </div>
          </div>

          {/* Left Spacer (Always grows) */}
          <div className="flex-1" />

          {/* Tabs List */}
          <div className="flex items-center overflow-x-auto max-w-full [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => changeTab(tab.id)}
                className={cn(
                  "relative flex items-center gap-2 sm:gap-3 px-6 sm:px-10 py-5 sm:py-6 text-[10px] font-black uppercase tracking-[0.3em] transition-all whitespace-nowrap",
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
