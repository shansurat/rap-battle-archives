"use client";

import Link from "next/link";
import Image from "next/image";
import {
  Calendar,
  MapPin,
  Users,
  Swords,
  Trophy,
  ExternalLink,
  Play,
  Eye,
  Clock,
  Shield,
  ArrowRight,
} from "@/components/ui/icons";
import { formatViews, formatDate } from "@/lib/utils";
import {
  LeagueData,
  LeagueBattle,
  LeagueEvent,
  LeagueTournament,
  LeagueEmcee,
  LeagueStats,
} from "./types";

interface OverviewTabProps {
  league: LeagueData;
  battles: LeagueBattle[];
  events: LeagueEvent[];
  tournaments: LeagueTournament[];
  emcees: LeagueEmcee[];
  stats: LeagueStats;
  onViewAllBattles: () => void;
  onViewAllEvents: () => void;
}

export function OverviewTab({
  league,
  battles,
  events,
  tournaments,
  emcees,
  stats,
  onViewAllBattles,
  onViewAllEvents,
}: OverviewTabProps) {
  // Sort battles by view count for featured top battles
  const topBattles = [...battles]
    .sort((a, b) => (b.view_count || 0) - (a.view_count || 0))
    .slice(0, 4);

  // Latest events (first 4 events, already ordered chronologically)
  const recentEvents = events.slice(0, 4);

  return (
    <div className="flex flex-col gap-12 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      {/* Key Details Matrix */}
      <section>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-card/60 border border-border/40 p-5 rounded-none">
          {league.founder && (
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 border border-border bg-card flex items-center justify-center shrink-0 text-muted-foreground rounded-none">
                <Users className="w-4 h-4 text-muted-foreground" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                  Founder
                </span>
                <span className="text-sm font-bold text-foreground truncate">
                  {league.founder}
                </span>
              </div>
            </div>
          )}

          {league.country && (
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 border border-border bg-card flex items-center justify-center shrink-0 text-muted-foreground rounded-none">
                <MapPin className="w-4 h-4 text-muted-foreground" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                  Country
                </span>
                <span className="text-sm font-bold text-foreground truncate">
                  {league.country}
                </span>
              </div>
            </div>
          )}

          {league.year_established && (
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 border border-border bg-card flex items-center justify-center shrink-0 text-muted-foreground rounded-none">
                <Calendar className="w-4 h-4 text-muted-foreground" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                  Established
                </span>
                <span className="text-sm font-bold text-foreground truncate">
                  {league.year_established}
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 border border-border bg-card flex items-center justify-center shrink-0 text-muted-foreground rounded-none">
              <Shield className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                Operating Status
              </span>
              <span className="text-sm font-bold text-foreground uppercase tracking-wide truncate">
                {league.operating_status || "Active"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* YouTube Channel Spotlight (if linked) */}
      {league.youtubeChannel && (
        <section className="bg-card/40 border border-border/40 p-6 rounded-none">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-red-600/10 border border-red-600/20 text-red-500 flex items-center justify-center shrink-0 rounded-none">
                <Play className="w-5 h-5 fill-current" />
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
                  Official YouTube Channel
                </span>
                <h3 className="text-base md:text-lg font-black text-foreground uppercase tracking-tight">
                  {league.youtubeChannel.channel_title}
                </h3>
                {league.youtubeChannel.channel_handle && (
                  <span className="text-xs text-muted-foreground font-mono">
                    {league.youtubeChannel.channel_handle}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-6 self-start sm:self-center border-t sm:border-t-0 sm:border-l border-border/40 pt-3 sm:pt-0 sm:pl-6">
              {typeof league.youtubeChannel.subscriber_count === "number" && (
                <div className="flex flex-col">
                  <span className="text-base font-black text-foreground">
                    {formatViews(league.youtubeChannel.subscriber_count)}
                  </span>
                  <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
                    Subscribers
                  </span>
                </div>
              )}
              {typeof league.youtubeChannel.video_count === "number" && (
                <div className="flex flex-col">
                  <span className="text-base font-black text-foreground">
                    {league.youtubeChannel.video_count.toLocaleString()}
                  </span>
                  <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
                    Videos
                  </span>
                </div>
              )}
              {league.youtubeChannel.channel_id && (
                <a
                  href={`https://youtube.com/channel/${league.youtubeChannel.channel_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-border bg-card text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors rounded-none"
                >
                  Visit <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Top / Featured Battles */}
      {topBattles.length > 0 && (
        <section className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Swords className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-black uppercase tracking-wider text-foreground">
                Top Battles
              </h2>
            </div>
            {battles.length > 4 && (
              <button
                onClick={onViewAllBattles}
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
              >
                View all ({battles.length}) <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {topBattles.map((battle) => {
              const matchupText =
                battle.participants && battle.participants.length > 0
                  ? battle.participants
                      .map((p) => p.billed_as || p.emcee?.stage_name || "Unknown")
                      .join(" vs ")
                  : battle.name || battle.slug;

              return (
                <Link
                  key={battle.id}
                  href={`/battle/${battle.slug}`}
                  className="group flex flex-col border border-border bg-card hover:bg-accent/30 hover:border-foreground/30 transition-all rounded-none overflow-hidden"
                >
                  {/* Thumbnail */}
                  <div className="relative aspect-video w-full bg-muted overflow-hidden">
                    {battle.coverUrl || battle.posterUrl ? (
                      <Image
                        src={battle.coverUrl || battle.posterUrl!}
                        alt={matchupText}
                        fill
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex items-center justify-center w-full h-full text-xs font-bold uppercase text-muted-foreground">
                        No Preview
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    
                    {/* Duration / Views overlay */}
                    <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[10px] font-mono font-bold text-white">
                      {battle.view_count > 0 ? (
                        <span className="flex items-center gap-1 bg-black/60 px-1.5 py-0.5 rounded-none backdrop-blur-sm">
                          <Eye className="w-3 h-3" />
                          {formatViews(battle.view_count)} views
                        </span>
                      ) : <span />}
                      {battle.duration_seconds && battle.duration_seconds > 0 ? (
                        <span className="bg-black/60 px-1.5 py-0.5 rounded-none backdrop-blur-sm">
                          {Math.floor(battle.duration_seconds / 60)}m
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-4 flex flex-col gap-2">
                    <h3 className="text-sm font-black uppercase tracking-tight text-foreground line-clamp-1 group-hover:text-foreground">
                      {matchupText}
                    </h3>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                      {battle.event?.event_name && (
                        <span className="truncate max-w-[150px]">
                          {battle.event.event_name}
                        </span>
                      )}
                      {battle.event?.date && (
                        <>
                          <span>•</span>
                          <span>{formatDate(battle.event.date)}</span>
                        </>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Recent Events */}
      {recentEvents.length > 0 && (
        <section className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-black uppercase tracking-wider text-foreground">
                Recent Events
              </h2>
            </div>
            {events.length > 4 && (
              <button
                onClick={onViewAllEvents}
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
              >
                View all ({events.length}) <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentEvents.map((event) => (
              <Link
                key={event.id}
                href={`/event/${event.slug}`}
                className="group flex flex-col border border-border bg-card hover:bg-accent/30 hover:border-foreground/30 transition-all rounded-none overflow-hidden"
              >
                <div className="relative aspect-[3/4] w-full bg-muted overflow-hidden">
                  {event.posterUrl ? (
                    <Image
                      src={event.posterUrl}
                      alt={event.event_name}
                      fill
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex items-center justify-center w-full h-full text-xs font-bold uppercase text-muted-foreground">
                      No Poster
                    </div>
                  )}
                  {event.battlesCount > 0 && (
                    <div className="absolute top-2 right-2 bg-black/80 backdrop-blur-sm text-[10px] font-mono font-bold text-white px-2 py-0.5 border border-white/10 rounded-none">
                      {event.battlesCount} Battles
                    </div>
                  )}
                  {event.coOrganizers && event.coOrganizers.length > 0 && (
                    <div className="absolute bottom-2 left-2 bg-black/80 backdrop-blur-sm text-[10px] font-bold uppercase tracking-wider text-neutral-200 px-2 py-0.5 border border-white/15 rounded-none truncate max-w-[calc(100%-1rem)]">
                      × {event.coOrganizers.map((o) => o.name).join(" × ")}
                    </div>
                  )}
                </div>

                <div className="p-3 flex flex-col gap-1">
                  <h3 className="text-sm font-black uppercase tracking-tight text-foreground line-clamp-1 group-hover:text-foreground">
                    {event.event_name}
                  </h3>
                  {event.date && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {formatDate(event.date)}
                    </span>
                  )}
                  {event.venue_name && (
                    <span className="text-[10px] text-muted-foreground/80 truncate">
                      {event.venue_name}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Divisions Section */}
      {league.divisions && league.divisions.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-sm font-black uppercase tracking-wider text-foreground">
              Divisions
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {league.divisions.map((division) => (
              <div
                key={division.id}
                className="p-4 border border-border bg-card rounded-none flex flex-col gap-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-foreground">
                    {division.name}
                  </span>
                  {division.status && (
                    <span className="text-[9px] uppercase tracking-widest text-muted-foreground bg-muted px-1.5 py-0.5 rounded-none font-bold">
                      {division.status}
                    </span>
                  )}
                </div>
                {division.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                    {division.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
