"use client";

import { useMemo, useState } from "react";
import { DetailHeroHeader } from "@/components/detail";
import { cn } from "@/lib/utils";
import {
  EmceeDossierPanel,
  EmceePortrait,
  EmceeSocialLinks,
  EmceeTagsStrip,
} from "./components/EmceeSidebar";
import { EmceeTabs, type EmceeTabItem } from "./components/EmceeTabs";
import { OverviewTab } from "./components/OverviewTab";
import { BattlesTab } from "./components/BattlesTab";
import { StatsTab } from "./components/StatsTab";
import { TournamentsTab } from "./components/TournamentsTab";
import { JudgingTab } from "./components/JudgingTab";
import { HostingTab } from "./components/HostingTab";
import { IntelTab } from "./components/IntelTab";
import {
  buildNaturalCareerSynopsis,
  formatActiveSpan,
  hasEmceeStatsTabContent,
} from "./stats";
import type { EmceePagePayload } from "./types";

export function EmceeContent({ data }: { data: EmceePagePayload }) {
  const {
    profile,
    battles,
    judgedBattles,
    hostedBattles,
    stats,
  } = data;

  const [activeTab, setActiveTab] = useState("overview");
  const [selectedBattlesYear, setSelectedBattlesYear] = useState<string>("any");
  const [selectedBattlesFormat, setSelectedBattlesFormat] =
    useState<string>("any");
  const [selectedBattlesLeague, setSelectedBattlesLeague] =
    useState<string>("any");
  const [isBioExpanded, setIsBioExpanded] = useState(false);

  const isChampion = stats.championships.length > 0;
  const activeSpan = formatActiveSpan(
    stats.activeYearStart,
    stats.activeYearEnd
  );

  const hasStatsTab = useMemo(() => hasEmceeStatsTabContent(stats), [stats]);

  const tabs: EmceeTabItem[] = useMemo(() => {
    return [
      { id: "overview", label: "Overview" },
      ...(battles.length > 0
        ? [{ id: "battles", label: "Battles", count: battles.length }]
        : []),
      ...(hasStatsTab ? [{ id: "stats", label: "Stats" }] : []),
      ...(stats.tournamentRuns.length > 0
        ? [
            {
              id: "tournaments",
              label: "Tournaments",
              count: stats.tournamentRuns.length,
            },
          ]
        : []),
      ...(judgedBattles.length > 0
        ? [{ id: "judging", label: "Judged", count: judgedBattles.length }]
        : []),
      ...(hostedBattles.length > 0
        ? [{ id: "hosting", label: "Hosted", count: hostedBattles.length }]
        : []),
      { id: "intel", label: "Full Details" },
    ];
  }, [
    battles.length,
    hasStatsTab,
    stats.tournamentRuns.length,
    judgedBattles.length,
    hostedBattles.length,
  ]);

  const bioParagraphs = useMemo(() => {
    if (!profile.bioMarkdown) return [];
    return profile.bioMarkdown
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [profile.bioMarkdown]);

  const fallbackSynopsis = useMemo(
    () => buildNaturalCareerSynopsis(profile, stats),
    [profile, stats]
  );

  const hasExpandableBio =
    bioParagraphs.length > 1 || (bioParagraphs[0]?.length ?? 0) > 220;
  const visibleBioParagraphs =
    bioParagraphs.length > 0
      ? isBioExpanded
        ? bioParagraphs
        : [bioParagraphs[0]]
      : [fallbackSynopsis];

  const handleSelectYearFromOverview = (year: string) => {
    setSelectedBattlesYear(year);
    setSelectedBattlesFormat("any");
    setSelectedBattlesLeague("any");
    setActiveTab("battles");
  };

  const handleSelectLeagueFromOverview = (leagueName: string) => {
    setSelectedBattlesYear("any");
    setSelectedBattlesFormat("any");
    setSelectedBattlesLeague(leagueName);
    setActiveTab("battles");
  };

  const handleNavigateFromSidebar = (nextTab: string) => {
    if (nextTab === "battles") {
      setSelectedBattlesYear("any");
      setSelectedBattlesFormat("any");
      setSelectedBattlesLeague("any");
    }
    setActiveTab(nextTab);
  };

  const handleSelectFormatFromSidebar = (nextFormat: string) => {
    setSelectedBattlesYear("any");
    setSelectedBattlesFormat(nextFormat);
    setSelectedBattlesLeague("any");
    setActiveTab("battles");
  };

  const bioBlockChunk = (className: string) => (
    <div data-testid="emcee-hero-bio" className={className}>
      <div
        className={cn(
          "space-y-3",
          hasExpandableBio && !isBioExpanded && "line-clamp-3"
        )}
      >
        {visibleBioParagraphs.map((paragraph, idx) => (
          <p key={idx}>{paragraph}</p>
        ))}
      </div>
      {hasExpandableBio && (
        <button
          type="button"
          onClick={() => setIsBioExpanded((prev) => !prev)}
          className="mt-2 text-[10px] font-bold uppercase tracking-widest text-foreground/80 hover:text-foreground border-b border-border hover:border-foreground transition-colors"
        >
          {isBioExpanded ? "Show less" : "Read more"}
        </button>
      )}
    </div>
  );

  const tabsAreaChunk = (
    <>
      <EmceeTabs
        tabs={tabs}
        activeTab={activeTab}
        onChangeTab={(nextTab) => {
          if (nextTab === "battles" && activeTab !== "battles") {
            setSelectedBattlesYear("any");
            setSelectedBattlesFormat("any");
            setSelectedBattlesLeague("any");
          }
          setActiveTab(nextTab);
        }}
      />
      <div className="transition-all duration-300 ease-in-out">
        {activeTab === "overview" && (
          <OverviewTab
            profile={profile}
            battles={battles}
            stats={stats}
            onSelectYear={handleSelectYearFromOverview}
            onSelectLeague={handleSelectLeagueFromOverview}
            onViewAllTournaments={() => setActiveTab("tournaments")}
            onViewFullStats={
              hasStatsTab ? () => setActiveTab("stats") : undefined
            }
          />
        )}
        {activeTab === "battles" && (
          <BattlesTab
            battles={battles}
            stageName={profile.stageName}
            initialYear={selectedBattlesYear}
            onYearChange={setSelectedBattlesYear}
            initialFormat={selectedBattlesFormat}
            onFormatChange={setSelectedBattlesFormat}
            initialLeague={selectedBattlesLeague}
            onLeagueChange={setSelectedBattlesLeague}
          />
        )}
        {activeTab === "stats" && (
          <StatsTab
            profile={profile}
            stats={stats}
            onSelectYear={handleSelectYearFromOverview}
          />
        )}
        {activeTab === "tournaments" && (
          <TournamentsTab
            runs={stats.tournamentRuns}
            stageName={profile.stageName}
            stageBreakdown={stats.tournamentStageBreakdown}
          />
        )}
        {activeTab === "judging" && (
          <JudgingTab
            judgedBattles={judgedBattles}
            judgingStats={stats.judgingStats}
          />
        )}
        {activeTab === "hosting" && (
          <HostingTab hostedBattles={hostedBattles} />
        )}
        {activeTab === "intel" && <IntelTab profile={profile} stats={stats} />}
      </div>
    </>
  );

  const emceeIdentityLine =
    profile.realName || profile.aliases.length > 0
      ? [
          profile.realName,
          profile.aliases.length > 0
            ? `AKA ${profile.aliases.join(", ")}`
            : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : null;

  const mobileSubMeta = [activeSpan, profile.hometown]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background">
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-8 relative z-10 pt-6 md:pt-8 pb-16 transition-all duration-300">
        {/* Mobile Layout */}
        <div className="flex flex-col md:hidden relative z-20">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <h1 className="text-2xl font-black text-foreground tracking-tighter leading-[1.1]">
                {profile.stageName}
              </h1>
              {(profile.realName || profile.aliases.length > 0) && (
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  {[
                    profile.realName,
                    profile.aliases.length > 0
                      ? `AKA ${profile.aliases.slice(0, 2).join(", ")}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {mobileSubMeta && (
                <div className="mt-0.5 text-muted-foreground/80 text-xs font-medium tabular-nums truncate">
                  {mobileSubMeta}
                </div>
              )}
            </div>

            <div className="w-[100px] shrink-0 z-20">
              <EmceePortrait profile={profile} isChampion={isChampion} />
            </div>
          </div>

          {bioBlockChunk("mt-5 text-[13px] text-muted-foreground/90 leading-relaxed")}

          <div className="mt-6 -mx-4 sm:-mx-8">{tabsAreaChunk}</div>

          <div className="mt-8 border-t border-border/40 pt-6 flex flex-col gap-3">
            <EmceeDossierPanel
              profile={profile}
              stats={stats}
              hasStatsTab={hasStatsTab}
              onNavigateTab={handleNavigateFromSidebar}
              onSelectBattlesFormat={handleSelectFormatFromSidebar}
            />
            <EmceeTagsStrip tags={profile.tags} />
            <EmceeSocialLinks socials={profile.socials} />
          </div>
        </div>

        {/* Desktop 2-Column Editorial Layout */}
        <div className="hidden md:flex flex-row gap-6 lg:gap-8">
          <aside
            data-testid="emcee-desktop-sidebar"
            className="w-[230px] shrink-0 flex flex-col md:sticky md:top-24 self-start animate-in fade-in duration-300"
          >
            <EmceePortrait profile={profile} isChampion={isChampion} />
            <EmceeDossierPanel
              profile={profile}
              stats={stats}
              hasStatsTab={hasStatsTab}
              onNavigateTab={handleNavigateFromSidebar}
              onSelectBattlesFormat={handleSelectFormatFromSidebar}
              className="mt-3"
            />
            <EmceeTagsStrip tags={profile.tags} className="mt-3" />
            <EmceeSocialLinks socials={profile.socials} className="mt-3" />
          </aside>

          <div className="flex-1 min-w-0 flex flex-col z-10">
            <DetailHeroHeader
              title={profile.stageName}
              temporal={activeSpan}
              temporalTestId="emcee-hero-span"
              context={emceeIdentityLine ? <span>{emceeIdentityLine}</span> : null}
              className="mb-4"
            />

            {bioBlockChunk(
              "text-sm lg:text-[15px] text-muted-foreground leading-relaxed max-w-3xl mb-5"
            )}

            {tabsAreaChunk}
          </div>
        </div>
      </main>
    </div>
  );
}
