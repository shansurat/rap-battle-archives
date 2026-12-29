"use client";

import { useState } from "react";
import Image from "next/image";
import {
  ExternalLink,
  Maximize,
  Trophy,
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import {
  ImageLightbox,
  type LightboxItem,
} from "@/components/ui/image-lightbox";
import type {
  EmceeCareerStats,
  EmceeProfileData,
} from "../types";

interface EmceePortraitProps {
  profile: EmceeProfileData;
  isChampion: boolean;
}

export function EmceePortrait({ profile, isChampion }: EmceePortraitProps) {
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const initial = (profile.stageName || "?").charAt(0).toUpperCase();

  const lightboxItems: LightboxItem[] = profile.avatar.url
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

  return (
    <>
      <button
        type="button"
        disabled={!profile.avatar.url}
        onClick={() => profile.avatar.url && setIsLightboxOpen(true)}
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
          <>
            <Image
              src={profile.avatar.url}
              alt={profile.avatar.alt}
              fill
              priority
              sizes="(max-width: 768px) 120px, 230px"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 right-2 w-6 h-6 bg-black/75 border border-white/15 text-white/85 flex items-center justify-center rounded-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
            >
              <Maximize className="w-3 h-3" />
            </span>
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-neutral-900 to-black">
            <span className="font-black text-5xl tracking-tighter text-neutral-700">
              {initial}
            </span>
          </div>
        )}
      </button>

      {lightboxItems.length > 0 && (
        <ImageLightbox
          images={lightboxItems}
          isOpen={isLightboxOpen}
          onOpenChange={setIsLightboxOpen}
        />
      )}
    </>
  );
}

interface EmceeDossierPanelProps {
  profile: EmceeProfileData;
  stats: EmceeCareerStats;
  hasStatsTab: boolean;
  onNavigateTab: (tab: string) => void;
  onSelectBattlesFormat?: (format: string) => void;
  className?: string;
}

export function EmceeDossierPanel({
  profile,
  stats,
  hasStatsTab,
  onNavigateTab,
  onSelectBattlesFormat,
  className,
}: EmceeDossierPanelProps) {
  const isChampion = stats.championships.length > 0;
  const hasBattles = stats.totalBattles > 0;
  const hasWins = stats.overallRecord.wins > 0;
  const hasViews = stats.totalViews > 0;
  const hasLeagues = stats.leagueBreakdown.length > 0;
  const hasTournaments = stats.tournamentRuns.length > 0;
  const totalJudged = stats.judgingStats.totalJudged;
  const twoVsTwoCount = stats.twoVsTwoCount;
  const hostedCount = stats.hostedCount;

  // When an emcee has 0 wins, Battles replaces Wins in Box 1 and Leagues moves into Box 3,
  // so only render Leagues in the spec rows below when Wins occupies Box 1.
  const showLeaguesSpecRow = hasWins && hasLeagues;
  const hasDetailRows =
    showLeaguesSpecRow || hasTournaments || Boolean(profile.hometown);

  const kpiCellBase =
    "bg-card/60 px-3.5 py-2.5 flex flex-col items-start justify-center gap-0.5 text-left transition-colors min-w-0";
  const interactiveCell =
    "hover:bg-card cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-foreground";

  const winsCell = hasStatsTab ? (
    <button
      type="button"
      onClick={() => onNavigateTab("stats")}
      aria-label={`View stats (${stats.overallRecord.wins} ${stats.overallRecord.wins === 1 ? "win" : "wins"})`}
      className={cn(kpiCellBase, interactiveCell)}
    >
      <span
        data-testid="sidebar-wins-count"
        className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
      >
        {stats.overallRecord.wins}
      </span>
      <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
        {stats.overallRecord.wins === 1 ? "Win" : "Wins"}
      </span>
    </button>
  ) : (
    <div className={kpiCellBase}>
      <span
        data-testid="sidebar-wins-count"
        className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
      >
        {stats.overallRecord.wins}
      </span>
      <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
        {stats.overallRecord.wins === 1 ? "Win" : "Wins"}
      </span>
    </div>
  );

  const viewsCell =
    hasStatsTab && hasViews ? (
      <button
        type="button"
        onClick={() => onNavigateTab("stats")}
        aria-label={`View viewership stats (${formatViews(stats.totalViews)} total views)`}
        className={cn(kpiCellBase, interactiveCell)}
      >
        <span
          data-testid="sidebar-views-count"
          className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
        >
          {formatViews(stats.totalViews)}
        </span>
        <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
          Views
        </span>
      </button>
    ) : (
      <div className={kpiCellBase}>
        <span
          data-testid="sidebar-views-count"
          className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
        >
          {hasViews ? formatViews(stats.totalViews) : "—"}
        </span>
        <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
          Views
        </span>
      </div>
    );

  const battlesCell = hasBattles ? (
    <button
      type="button"
      onClick={() => onNavigateTab("battles")}
      aria-label={`View all ${stats.totalBattles} ${stats.totalBattles === 1 ? "battle" : "battles"}`}
      className={cn(kpiCellBase, interactiveCell)}
    >
      <span
        data-testid="sidebar-battles-count"
        className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
      >
        {stats.totalBattles}
      </span>
      <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
        {stats.totalBattles === 1 ? "Battle" : "Battles"}
      </span>
    </button>
  ) : (
    <div className={kpiCellBase}>
      <span
        data-testid="sidebar-battles-count"
        className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
      >
        {stats.totalBattles}
      </span>
      <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
        Battles
      </span>
    </div>
  );

  const leaguesCell = (
    <div className={kpiCellBase}>
      <span
        data-testid="sidebar-leagues-count"
        className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
      >
        {stats.leagueBreakdown.length}
      </span>
      <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
        {stats.leagueBreakdown.length === 1 ? "League" : "Leagues"}
      </span>
    </div>
  );

  return (
    <div
      data-testid="emcee-quick-stats"
      className={cn(
        "border border-border/40 bg-card/40 rounded-none overflow-hidden",
        className
      )}
    >
      {/* Unified 2x2 KPI Hairline Grid: Wins | Views | Battles | Titles (0 wins -> Battles | Views | Leagues | Titles) */}
      <div
        data-testid="sidebar-kpi-grid"
        className="grid grid-cols-2 gap-px bg-border/40"
      >
        {hasWins ? winsCell : battlesCell}

        {viewsCell}

        {hasWins ? battlesCell : leaguesCell}

        {isChampion ? (
          hasTournaments ? (
            <button
              type="button"
              onClick={() => onNavigateTab("tournaments")}
              aria-label={`View tournaments (${stats.championships.length} ${stats.championships.length === 1 ? "title" : "titles"})`}
              className={cn(kpiCellBase, interactiveCell)}
            >
              <span
                data-testid="sidebar-titles-count"
                className="text-lg font-black tracking-tight tabular-nums inline-flex items-center gap-1 leading-tight text-amber-400"
              >
                <Trophy
                  solid
                  aria-hidden="true"
                  className="w-3.5 h-3.5 shrink-0"
                />
                <span>{stats.championships.length}</span>
              </span>
              <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
                {stats.championships.length === 1 ? "Title" : "Titles"}
              </span>
            </button>
          ) : (
            <div className={kpiCellBase}>
              <span
                data-testid="sidebar-titles-count"
                className="text-lg font-black tracking-tight tabular-nums inline-flex items-center gap-1 leading-tight text-amber-400"
              >
                <Trophy
                  solid
                  aria-hidden="true"
                  className="w-3.5 h-3.5 shrink-0"
                />
                <span>{stats.championships.length}</span>
              </span>
              <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
                {stats.championships.length === 1 ? "Title" : "Titles"}
              </span>
            </div>
          )
        ) : totalJudged > 0 ? (
          <button
            type="button"
            onClick={() => onNavigateTab("judging")}
            aria-label={`View ${totalJudged} judged ${totalJudged === 1 ? "battle" : "battles"}`}
            className={cn(kpiCellBase, interactiveCell)}
          >
            <span
              data-testid="sidebar-judged-count"
              className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
            >
              {totalJudged}
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
              Judged
            </span>
          </button>
        ) : twoVsTwoCount > 0 ? (
          <button
            type="button"
            onClick={() =>
              onSelectBattlesFormat
                ? onSelectBattlesFormat("2v2")
                : onNavigateTab("battles")
            }
            aria-label={`View ${twoVsTwoCount} 2v2 ${twoVsTwoCount === 1 ? "battle" : "battles"}`}
            className={cn(kpiCellBase, interactiveCell)}
          >
            <span
              data-testid="sidebar-2v2-count"
              className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
            >
              {twoVsTwoCount}
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
              {twoVsTwoCount === 1 ? "2v2 Battle" : "2v2 Battles"}
            </span>
          </button>
        ) : hostedCount > 0 ? (
          <button
            type="button"
            onClick={() => onNavigateTab("hosting")}
            aria-label={`View ${hostedCount} hosted ${hostedCount === 1 ? "battle" : "battles"}`}
            className={cn(kpiCellBase, interactiveCell)}
          >
            <span
              data-testid="sidebar-hosted-count"
              className="text-lg font-black text-foreground tracking-tight tabular-nums leading-tight"
            >
              {hostedCount}
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
              Hosted
            </span>
          </button>
        ) : hasTournaments ? (
          <button
            type="button"
            onClick={() => onNavigateTab("tournaments")}
            aria-label="View tournaments (0 titles)"
            className={cn(kpiCellBase, interactiveCell)}
          >
            <span
              data-testid="sidebar-titles-count"
              className="text-lg font-black tracking-tight tabular-nums leading-tight text-foreground"
            >
              0
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
              Titles
            </span>
          </button>
        ) : (
          <div className={kpiCellBase}>
            <span
              data-testid="sidebar-titles-count"
              className="text-lg font-black tracking-tight tabular-nums leading-tight text-foreground"
            >
              0
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold">
              Titles
            </span>
          </div>
        )}
      </div>

      {/* Integrated Key-Value Spec Rows */}
      {hasDetailRows && (
        <div
          data-testid="sidebar-spec-rows"
          className="border-t border-border/40 divide-y divide-border/35 bg-card/30"
        >
          {showLeaguesSpecRow && (
            <div className="px-3.5 py-2 flex items-center justify-between gap-3">
              <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold shrink-0">
                Leagues
              </span>
              <span
                data-testid="sidebar-leagues-count"
                className="text-xs font-black text-foreground tracking-tight tabular-nums"
              >
                {stats.leagueBreakdown.length}
              </span>
            </div>
          )}

          {hasTournaments && (
            <button
              type="button"
              data-testid="sidebar-tournaments-joined"
              onClick={() => onNavigateTab("tournaments")}
              aria-label={`View ${stats.tournamentRuns.length} tournaments joined`}
              className={cn(
                "w-full px-3.5 py-2 flex items-center justify-between gap-3 text-left transition-colors",
                interactiveCell
              )}
            >
              <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold shrink-0">
                Tournaments Joined
              </span>
              <span className="text-xs font-black text-foreground tracking-tight tabular-nums">
                {stats.tournamentRuns.length}
              </span>
            </button>
          )}

          {profile.hometown && (
            <div className="px-3.5 py-2 flex items-center justify-between gap-3">
              <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-bold shrink-0">
                Hometown
              </span>
              <span className="text-xs font-bold text-foreground/95 tracking-tight truncate">
                {profile.hometown}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function EmceeTagsStrip({
  tags,
  className,
}: {
  tags: EmceeProfileData["tags"];
  className?: string;
}) {
  if (tags.length === 0) return null;

  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {tags.slice(0, 6).map((tag) => (
        <span
          key={tag.id}
          className="bg-muted/35 text-muted-foreground border border-border/40 px-2 py-0.5 rounded-none text-[9px] font-bold uppercase tracking-[0.14em]"
        >
          {tag.name}
        </span>
      ))}
    </div>
  );
}

export function EmceeSocialLinks({
  socials,
  className,
}: {
  socials: EmceeProfileData["socials"];
  className?: string;
}) {
  if (socials.length === 0) return null;

  return (
    <div
      data-testid="emcee-sidebar-socials"
      className={cn(
        "grid gap-px bg-border/40 border border-border/40 rounded-none overflow-hidden",
        socials.length === 1 ? "grid-cols-1" : "grid-cols-2",
        className
      )}
    >
      {socials.map((s) => (
        <a
          key={`${s.platform}-${s.url}`}
          href={s.url}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "bg-card/50 hover:bg-card px-3 py-2 inline-flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors min-w-0",
            socials.length > 2 && "last:odd:col-span-2"
          )}
        >
          <span className="truncate">{s.platform}</span>
          <ExternalLink aria-hidden="true" className="w-2.5 h-2.5 shrink-0" />
        </a>
      ))}
    </div>
  );
}
