"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ExternalLink, Play, Trophy } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import {
  ImageLightbox,
  type LightboxItem,
} from "@/components/ui/image-lightbox";
import { EmceeBackdrop } from "./components/EmceeBackdrop";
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
    heroBackdropUrl,
    heroBackdropFallbackUrl,
    heroBackdropIsPortrait,
  } = data;

  const [activeTab, setActiveTab] = useState("overview");
  const [selectedBattlesYear, setSelectedBattlesYear] = useState<string>("any");
  const [isAvatarLightboxOpen, setIsAvatarLightboxOpen] = useState(false);
  const [isBioExpanded, setIsBioExpanded] = useState(false);

  const isChampion = stats.championships.length > 0;
  const activeSpan = formatActiveSpan(
    stats.activeYearStart,
    stats.activeYearEnd
  );
  const initial = (profile.stageName || "?").charAt(0).toUpperCase();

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

  const topUploadedBattle =
    battles.find((b) => b.isUploaded && b.id === stats.topBattle?.id) ??
    [...battles]
      .filter((b) => b.isUploaded)
      .sort((a, b) => b.viewCount - a.viewCount)[0] ??
    null;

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

  const avatarLightboxItems: LightboxItem[] = profile.avatar.url
    ? [
        {
          src: profile.avatar.url,
          alt: profile.avatar.alt,
          caption: profile.avatar.caption || profile.stageName,
          credit: profile.avatar.credit,
          sourceUrl: profile.avatar.sourceUrl,
          isMain: true,
        },
      ]
    : [];

  const handleSelectYearFromOverview = (year: string) => {
    setSelectedBattlesYear(year);
    setActiveTab("battles");
  };

  const portraitChunk = (
    <>
      <button
        type="button"
        disabled={!profile.avatar.url}
        onClick={() => profile.avatar.url && setIsAvatarLightboxOpen(true)}
        aria-label={
          profile.avatar.url
            ? `View ${profile.stageName} portrait`
            : `${profile.stageName} portrait unavailable`
        }
        className={cn(
          "relative block w-full aspect-[4/5] bg-neutral-950 border rounded-none overflow-hidden shadow-2xl z-20 select-none group text-left",
          isChampion
            ? "border-amber-500/45 hover:border-amber-400/80"
            : "border-border hover:border-neutral-600",
          profile.avatar.url ? "cursor-zoom-in" : "cursor-default"
        )}
      >
        {profile.avatar.url ? (
          <Image
            src={profile.avatar.url}
            alt={profile.avatar.alt}
            fill
            priority
            sizes="(max-width: 768px) 120px, 230px"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-neutral-900 to-black">
            <span className="font-black text-5xl tracking-tighter text-neutral-700">
              {initial}
            </span>
          </div>
        )}
      </button>

      {avatarLightboxItems.length > 0 && (
        <ImageLightbox
          images={avatarLightboxItems}
          isOpen={isAvatarLightboxOpen}
          onOpenChange={setIsAvatarLightboxOpen}
        />
      )}
    </>
  );

  // Left Sticky Sidebar: 2x2 priority squares (Battles, Wins, Leagues, Titles) + compact rows
  const quickStatsGridChunk = (
    <div
      data-testid="emcee-quick-stats"
      className="grid grid-cols-2 gap-2.5 mt-4"
    >
      <div className="bg-card/50 border border-border/40 rounded-none p-3 flex flex-col items-center justify-center gap-1">
        <span
          data-testid="sidebar-battles-count"
          className="text-xl font-black text-foreground tracking-tight tabular-nums leading-tight"
        >
          {stats.totalBattles}
        </span>
        <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">
          {stats.totalBattles === 1 ? "Battle" : "Battles"}
        </span>
      </div>

      <div className="bg-card/50 border border-border/40 rounded-none p-3 flex flex-col items-center justify-center gap-1">
        <span
          data-testid="sidebar-wins-count"
          className="text-xl font-black text-foreground tracking-tight tabular-nums leading-tight"
        >
          {stats.overallRecord.wins}
        </span>
        <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">
          {stats.overallRecord.wins === 1 ? "Win" : "Wins"}
        </span>
      </div>

      <div className="bg-card/50 border border-border/40 rounded-none p-3 flex flex-col items-center justify-center gap-1">
        <span
          data-testid="sidebar-leagues-count"
          className="text-xl font-black text-foreground tracking-tight tabular-nums leading-tight"
        >
          {stats.leagueBreakdown.length}
        </span>
        <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">
          {stats.leagueBreakdown.length === 1 ? "League" : "Leagues"}
        </span>
      </div>

      <div className="bg-card/50 border border-border/40 rounded-none p-3 flex flex-col items-center justify-center gap-1">
        <span
          data-testid="sidebar-titles-count"
          className={cn(
            "text-xl font-black tracking-tight tabular-nums inline-flex items-center gap-1 leading-tight",
            isChampion ? "text-amber-400" : "text-foreground"
          )}
        >
          {isChampion && (
            <Trophy solid aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{stats.championships.length}</span>
        </span>
        <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">
          {stats.championships.length === 1 ? "Title" : "Titles"}
        </span>
      </div>

      {stats.totalViews > 0 && (
        <div className="bg-card/50 border border-border/40 rounded-none p-2.5 col-span-2 flex items-center justify-between gap-3 px-3.5">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
            Total Views
          </span>
          <span className="text-xs font-black text-foreground tracking-tight tabular-nums">
            {formatViews(stats.totalViews)}
          </span>
        </div>
      )}

      {stats.tournamentRuns.length > 0 && (
        <div
          data-testid="sidebar-tournaments-joined"
          className="bg-card/50 border border-border/40 rounded-none p-2.5 col-span-2 flex items-center justify-between gap-3 px-3.5"
        >
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
            Tournaments Joined
          </span>
          <span className="text-xs font-black text-foreground tracking-tight tabular-nums">
            {stats.tournamentRuns.length}
          </span>
        </div>
      )}

      {profile.hometown && (
        <div className="bg-card/50 border border-border/40 rounded-none p-2.5 col-span-2 flex items-center justify-between gap-3 px-3.5">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
            Hometown
          </span>
          <span className="text-xs font-black text-foreground tracking-tight truncate">
            {profile.hometown}
          </span>
        </div>
      )}
    </div>
  );

  const badgesChunk =
    profile.tags.length > 0 ? (
      <div className="flex flex-wrap gap-1.5 mt-3">
        {profile.tags.slice(0, 6).map((tag) => (
          <span
            key={tag.id}
            className="bg-muted/40 text-muted-foreground border border-border/40 px-2 py-0.5 rounded-none text-[9px] font-bold uppercase tracking-wider"
          >
            {tag.name}
          </span>
        ))}
      </div>
    ) : null;

  const primaryActionChunk = topUploadedBattle ? (
    <Link
      href={`/battle/${topUploadedBattle.slug}`}
      className="w-full flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-none text-[10px] uppercase tracking-wider transition-colors shadow-lg shadow-red-600/10"
    >
      <Play className="w-3 h-3 fill-current" />
      <span>Watch Top Battle</span>
    </Link>
  ) : null;

  const socialsChunk =
    profile.socials.length > 0 ? (
      <div className="flex flex-wrap gap-1.5 mt-3">
        {profile.socials.map((s) => (
          <a
            key={`${s.platform}-${s.url}`}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-card/60 border border-border/50 hover:border-foreground/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors rounded-none"
          >
            <span>{s.platform}</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
        ))}
      </div>
    ) : null;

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

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background">
      <EmceeBackdrop
        heroBackdropUrl={heroBackdropUrl}
        heroBackdropFallbackUrl={heroBackdropFallbackUrl}
        isPortraitFallback={heroBackdropIsPortrait}
      />

      <main
        className={cn(
          "w-full max-w-7xl mx-auto px-4 sm:px-8 relative z-10 pb-16 transition-all duration-300",
          heroBackdropUrl ? "-mt-[40px] md:mt-0 md:pt-[340px]" : "pt-6 md:pt-28"
        )}
      >
        {/* Mobile Layout */}
        <div className="flex flex-col md:hidden relative z-20">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0 flex flex-col gap-2.5">
              <div>
                <h1 className="text-2xl font-black text-foreground tracking-tighter drop-shadow-md leading-[1.1]">
                  {profile.stageName}
                </h1>
                {(profile.realName || profile.aliases.length > 0) && (
                  <p className="text-xs text-muted-foreground mt-1 truncate">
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
                {(activeSpan || profile.hometown) && (
                  <div className="mt-1.5 text-muted-foreground/80 text-[10px] font-bold tracking-[0.14em] uppercase">
                    {[activeSpan, profile.hometown].filter(Boolean).join(" · ")}
                  </div>
                )}
              </div>

              {topUploadedBattle && (
                <div className="w-fit mt-1">
                  <Link
                    href={`/battle/${topUploadedBattle.slug}`}
                    className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white font-bold py-1.5 px-3 rounded-none text-[9px] uppercase tracking-wider transition-colors"
                  >
                    <Play className="w-2.5 h-2.5 fill-current" />
                    <span>Watch Top Battle</span>
                  </Link>
                </div>
              )}
            </div>

            <div className="w-[100px] shrink-0 z-20">{portraitChunk}</div>
          </div>

          {bioBlockChunk("mt-5 text-[13px] text-muted-foreground/90 leading-relaxed")}

          <div className="mt-6 -mx-4 sm:-mx-8">{tabsAreaChunk}</div>

          <div className="mt-8 border-t border-border/40 pt-6">
            {badgesChunk}
            {quickStatsGridChunk}
            {socialsChunk}
          </div>
        </div>

        {/* Desktop 2-Column Editorial Layout */}
        <div className="hidden md:flex flex-row gap-6 lg:gap-8">
          <aside className="w-[230px] shrink-0 flex flex-col md:sticky md:top-24 self-start animate-in fade-in duration-300">
            {portraitChunk}
            {quickStatsGridChunk}
            {badgesChunk}
            {primaryActionChunk && (
              <div className="mt-4">{primaryActionChunk}</div>
            )}
            {socialsChunk}
          </aside>

          <div className="flex-1 min-w-0 flex flex-col z-10">
            <header className="mb-5">
              <div className="leading-[1.4]">
                <h1 className="inline text-3xl lg:text-4xl font-black text-foreground tracking-tighter drop-shadow-md mr-3">
                  {profile.stageName}
                </h1>

                {activeSpan && (
                  <span className="inline-block text-sm lg:text-base font-normal text-muted-foreground border-b border-border align-baseline tabular-nums">
                    {activeSpan}
                  </span>
                )}
              </div>

              {(profile.realName || profile.aliases.length > 0) && (
                <p className="mt-2 text-xs sm:text-sm text-muted-foreground">
                  {[
                    profile.realName,
                    profile.aliases.length > 0
                      ? `AKA ${profile.aliases.join(", ")}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </header>

            {bioBlockChunk(
              "text-sm lg:text-[15px] text-muted-foreground leading-relaxed max-w-3xl mb-8"
            )}

            {tabsAreaChunk}
          </div>
        </div>
      </main>
    </div>
  );
}
