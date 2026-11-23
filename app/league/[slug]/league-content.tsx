"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  MapPin,
  Calendar,
  Users,
  ExternalLink,
  ChevronLeft,
  Play,
} from "@/components/ui/icons";
import { cn, formatViews } from "@/lib/utils";
import { LeagueBackdrop } from "./components/LeagueBackdrop";
import { LeagueTabs, LeagueTabItem } from "./components/LeagueTabs";
import { OverviewTab } from "./components/OverviewTab";
import { BattlesTab } from "./components/BattlesTab";
import { EventsTab } from "./components/EventsTab";
import { TournamentsTab } from "./components/TournamentsTab";
import { RosterTab } from "./components/RosterTab";
import { IntelTab } from "./components/IntelTab";
import {
  LeagueData,
  LeagueBattle,
  LeagueEvent,
  LeagueTournament,
  LeagueEmcee,
  LeagueStats,
} from "./components/types";

interface LeagueContentProps {
  league: LeagueData;
  battles: LeagueBattle[];
  events: LeagueEvent[];
  tournaments: LeagueTournament[];
  emcees: LeagueEmcee[];
  stats: LeagueStats;
}

export function LeagueContent({
  league,
  battles,
  events,
  tournaments,
  emcees,
  stats,
}: LeagueContentProps) {
  const [activeTab, setActiveTab] = useState("overview");

  // Determine hero banner from cover image or latest event's poster
  const heroBanner = useMemo(() => {
    if (league.coverUrl) return league.coverUrl;
    if (events.length > 0 && events[0]?.posterUrl) return events[0].posterUrl;
    if (battles.length > 0 && (battles[0]?.coverUrl || battles[0]?.posterUrl)) {
      return battles[0].coverUrl || battles[0].posterUrl || null;
    }
    return null;
  }, [league.coverUrl, events, battles]);

  // Dynamic tabs configuration
  const tabs: LeagueTabItem[] = useMemo(() => {
    return [
      { id: "overview", label: "Overview" },
      { id: "battles", label: "Battles", count: stats.totalBattles },
      { id: "events", label: "Events", count: stats.totalEvents },
      ...(stats.totalTournaments > 0
        ? [{ id: "tournaments", label: "Tournaments", count: stats.totalTournaments }]
        : []),
      { id: "roster", label: "Roster", count: stats.totalEmcees },
      { id: "intel", label: "Intel" },
    ];
  }, [stats]);

  const socials = useMemo(() => {
    return Object.entries(league.socials || {}).map(([platform, url]) => ({
      platform,
      url,
    }));
  }, [league.socials]);

  // Social link helpers for YouTube and others
  const youtubeUrl = useMemo(() => {
    const ytSocial = socials.find((s) => s.platform.toLowerCase() === "youtube");
    if (ytSocial) return ytSocial.url;
    if (league.youtubeChannel?.channel_id) {
      return `https://youtube.com/channel/${league.youtubeChannel.channel_id}`;
    }
    return null;
  }, [socials, league.youtubeChannel]);

  // Quick stats card elements (Left Column)
  const quickStatsGridChunk = (
    <div className="grid grid-cols-2 gap-2.5 mt-4">
      {/* Total Battles */}
      <div className="bg-card/50 border border-border/40 rounded-none p-3 flex flex-col items-center justify-center gap-1">
        <span className="text-xl font-black text-foreground tracking-tight">
          {stats.totalBattles}
        </span>
        <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">
          Battles
        </span>
      </div>

      {/* Total Views */}
      <div className="bg-card/50 border border-border/40 rounded-none p-3 flex flex-col items-center justify-center gap-1">
        <span className="text-xl font-black text-foreground tracking-tight">
          {stats.totalViews > 0 ? formatViews(stats.totalViews) : "—"}
        </span>
        <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">
          Views
        </span>
      </div>

      {/* Total Events */}
      <div className="bg-card/50 border border-border/40 rounded-none p-3 flex flex-col items-center justify-center gap-1">
        <span className="text-xl font-black text-foreground tracking-tight">
          {stats.totalEvents}
        </span>
        <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">
          Events
        </span>
      </div>

      {/* Total Emcees */}
      <div className="bg-card/50 border border-border/40 rounded-none p-3 flex flex-col items-center justify-center gap-1">
        <span className="text-xl font-black text-foreground tracking-tight">
          {stats.totalEmcees}
        </span>
        <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">
          Emcees
        </span>
      </div>

      {/* Country Row */}
      {league.country && (
        <div className="bg-card/50 border border-border/40 rounded-none p-2.5 col-span-2 flex items-center justify-between px-3.5">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
            Country
          </span>
          <span className="text-xs font-black text-foreground tracking-tight">
            {league.country}
          </span>
        </div>
      )}

      {/* Established Year Row */}
      {league.year_established && (
        <div className="bg-card/50 border border-border/40 rounded-none p-2.5 col-span-2 flex items-center justify-between px-3.5">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
            Established
          </span>
          <span className="text-xs font-black text-foreground tracking-tight">
            {league.year_established}
          </span>
        </div>
      )}
    </div>
  );

  // Badges element (Operating Status, Country, Year)
  const badgesWrapChunk = (
    <div className="flex flex-wrap gap-1.5 mt-4">
      {/* Operating Status Badge */}
      <span
        className={cn(
          "px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-none border",
          league.operating_status === "active" || !league.operating_status
            ? "bg-green-500/10 text-green-400 border-green-500/20"
            : "bg-muted text-muted-foreground border-border/40"
        )}
      >
        {league.operating_status === "active" || !league.operating_status
          ? "Active League"
          : league.operating_status}
      </span>

      {league.country && (
        <span className="bg-muted/40 text-muted-foreground border border-border/40 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-none">
          {league.country}
        </span>
      )}

      {league.year_established && (
        <span className="bg-muted/40 text-muted-foreground border border-border/40 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-none">
          est. {league.year_established}
        </span>
      )}
    </div>
  );

  // Action / External Channel buttons
  const actionButtonsChunk = (
    <div className="flex flex-col gap-2 mt-4">
      {youtubeUrl && (
        <a
          href={youtubeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 px-4 rounded-none text-[10px] uppercase tracking-wider transition-colors shadow-lg shadow-red-600/10"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          Watch on YouTube
        </a>
      )}

      {socials.filter((s) => s.platform.toLowerCase() !== "youtube").length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1">
          {socials
            .filter((s) => s.platform.toLowerCase() !== "youtube")
            .map((s) => (
              <a
                key={s.platform}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-[70px] inline-flex items-center justify-center gap-1 py-1.5 px-2 border border-border bg-card text-[9px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors rounded-none"
              >
                <span>{s.platform}</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            ))}
        </div>
      )}
    </div>
  );

  // Logo element
  const logoElementChunk = (
    <div className="relative w-full aspect-square bg-card border border-border rounded-none flex items-center justify-center overflow-hidden shadow-2xl z-20">
      {league.logoUrl ? (
        <Image
          src={league.logoUrl}
          alt={league.logoAlt || league.name}
          fill
          priority
          sizes="(max-width: 768px) 120px, 230px"
          className="object-cover"
        />
      ) : (
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          No Logo
        </span>
      )}
    </div>
  );

  // Tabs content area
  const tabContentAreaChunk = (
    <>
      <LeagueTabs tabs={tabs} activeTab={activeTab} changeTab={setActiveTab} />

      <div className="transition-all duration-300 ease-in-out">
        {activeTab === "overview" && (
          <OverviewTab
            league={league}
            battles={battles}
            events={events}
            tournaments={tournaments}
            emcees={emcees}
            stats={stats}
            onViewAllBattles={() => setActiveTab("battles")}
            onViewAllEvents={() => setActiveTab("events")}
          />
        )}

        {activeTab === "battles" && <BattlesTab battles={battles} />}

        {activeTab === "events" && <EventsTab events={events} />}

        {activeTab === "tournaments" && (
          <TournamentsTab tournaments={tournaments} />
        )}

        {activeTab === "roster" && <RosterTab emcees={emcees} />}

        {activeTab === "intel" && (
          <IntelTab league={league} stats={stats} />
        )}
      </div>
    </>
  );

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background">
      {/* Atmospheric Stage / Banner Backdrop */}
      <LeagueBackdrop heroBanner={heroBanner} />

      <main
        className={cn(
          "w-full max-w-7xl mx-auto px-4 sm:px-8 relative z-10 pb-16 transition-all duration-300",
          heroBanner ? "-mt-[40px] md:mt-0 md:pt-[330px]" : "pt-6 md:pt-24"
        )}
      >
        {/* Navigation Breadcrumb */}
        <div className="mb-6">
          <Link
            href="/leagues"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Back to Leagues
          </Link>
        </div>

        {/* --- MOBILE LAYOUT --- */}
        <div className="flex flex-col md:hidden relative z-20">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 flex flex-col justify-start">
              <h1 className="text-2xl xs:text-3xl font-black text-foreground tracking-tighter uppercase leading-tight mb-1">
                {league.name}
              </h1>

              <div className="text-muted-foreground text-[10px] font-bold tracking-wider uppercase mt-1">
                {league.country && <span>{league.country}</span>}
                {league.country && league.year_established && <span> • </span>}
                {league.year_established && (
                  <span>Est. {league.year_established}</span>
                )}
              </div>

              {league.founder && (
                <div className="text-foreground/90 text-xs font-semibold mt-1">
                  Founded by {league.founder}
                </div>
              )}
            </div>

            {/* Logo on Mobile */}
            <div className="w-[100px] xs:w-[110px] shrink-0 shadow-2xl rounded-none overflow-hidden border border-border bg-card">
              {logoElementChunk}
            </div>
          </div>

          {/* Description */}
          {league.description && (
            <p className="mt-4 text-xs text-muted-foreground leading-relaxed line-clamp-3">
              {league.description}
            </p>
          )}

          {/* Action Button */}
          {youtubeUrl && (
            <div className="mt-4">
              <a
                href={youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-3 rounded-none text-[9px] uppercase tracking-wider transition-colors shadow-lg shadow-red-600/10"
              >
                <Play className="w-3 h-3 fill-current" />
                Watch on YouTube
              </a>
            </div>
          )}

          {/* Tabs Area */}
          <div className="mt-6 -mx-4 sm:-mx-8 md:mx-0">
            {tabContentAreaChunk}
          </div>

          {/* Mobile Footer Stats */}
          <div className="mt-8 border-t border-border/30 pt-6">
            <div className="mb-4">{badgesWrapChunk}</div>
            {quickStatsGridChunk}
          </div>
        </div>

        {/* --- DESKTOP LAYOUT --- */}
        <div className="hidden md:flex flex-row gap-8 lg:gap-10">
          {/* Left Column: Logo, Stats & Socials */}
          <aside className="w-[230px] lg:w-[250px] shrink-0 flex flex-col gap-4 md:sticky md:top-24 self-start animate-in fade-in duration-300">
            {logoElementChunk}
            {badgesWrapChunk}
            {quickStatsGridChunk}
            {actionButtonsChunk}
          </aside>

          {/* Right Column: Title, Synopsis & Tabs */}
          <section className="flex-1 flex flex-col z-10 min-w-0">
            {/* Title & Metadata */}
            <div className="mb-6 leading-tight">
              <h1 className="text-3xl md:text-5xl font-black text-foreground tracking-tighter uppercase mr-3">
                {league.name}
              </h1>

              <div className="mt-2 text-sm text-muted-foreground flex items-center gap-2 flex-wrap">
                {league.founder && (
                  <span>
                    Founded by{" "}
                    <strong className="text-foreground font-semibold">
                      {league.founder}
                    </strong>
                  </span>
                )}
                {league.founder && (league.country || league.year_established) && (
                  <span>•</span>
                )}
                {league.country && <span>{league.country}</span>}
                {league.country && league.year_established && <span>•</span>}
                {league.year_established && (
                  <span>Est. {league.year_established}</span>
                )}
              </div>

              {/* Aliases */}
              {league.aliases && league.aliases.length > 0 && (
                <div className="mt-1.5 text-xs text-muted-foreground/80 font-mono">
                  AKA: {league.aliases.join(", ")}
                </div>
              )}
            </div>

            {/* Synopsis / Description */}
            {league.description && (
              <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl mb-8 animate-in fade-in duration-300">
                {league.description}
              </p>
            )}

            {/* Tabs & Tab Content */}
            {tabContentAreaChunk}
          </section>
        </div>
      </main>
    </div>
  );
}
