"use client";

import Link from "next/link";
import Image from "next/image";
import { Shield, Calendar, Trophy, SquareUser, MapPin, SquarePlay, ListChecks, Info, ArrowRight, Clock, PlayIcon } from "@/components/ui/icons";
import { cn, formatMatchFormat } from "@/lib/utils";
import { BattleData, OrgStats } from "./types";
import { formatDate, formatViews } from "./utils";

interface IntelTabProps {
  battle: BattleData;
  orgStats: OrgStats;
  primaryVideo: any;
  teamList: any[][];
}

export function IntelTab({
  battle,
  orgStats,
  primaryVideo,
  teamList
}: IntelTabProps) {
  const videoParts = [...(battle.battle_youtube_parts || [])].sort(
    (a: any, b: any) => (a.part_index || 0) - (b.part_index || 0)
  );

  const totalViews = videoParts.reduce(
    (acc: number, part: any) => acc + (part.youtube_video?.view_count || 0),
    0
  );

  return (
    <div className="mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300 pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-20">

        {/* Main Content Sections */}
        <div className="lg:col-span-9 space-y-16">
          {/* SEO Optimized Context */}
          <section className="space-y-4 pt-2">
            <h2 className="sr-only">About this Battle</h2>
            <p className="text-neutral-400 text-lg md:text-xl leading-relaxed font-medium">
              Watch the full rap battle between <strong className="text-white">
                {teamList.map(team => team.map((p: any) => p.emcee?.stage_name || p.billed_as).join(" / ")).join(" vs ")}
              </strong>
              {battle.event?.organization?.name ? ` at the ${battle.event.organization.name}` : ""}
              {battle.event?.event_name ? ` ${battle.event.event_name} event` : ""}
              {battle.event?.date ? ` on ${formatDate(battle.event.date)}` : ""}.
              {!battle.is_promo && !battle.is_tryout ? " Check out the official judge decisions, full video, and synced lyrics below." : ""}
            </p>
          </section>

          {/* Organization Section */}
          <section id="league" className="space-y-10 group/league">
            <div className="flex items-center gap-4">
              <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-neutral-800">League</h4>
              <div className="h-px flex-1 bg-neutral-900/50" />
            </div>
            <div className="relative flex items-center justify-between gap-8">
              <div className="flex items-center gap-8">
                <div className="w-24 h-24 bg-neutral-900/50 rounded-none flex items-center justify-center overflow-hidden border border-neutral-900 shrink-0 relative">
                  {battle.event?.organization?.logo?.storage_path ? (
                    <Image
                      src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${battle.event.organization.logo.storage_path}`}
                      alt={battle.event.organization.name}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <Shield className="w-10 h-10 text-neutral-800" />
                  )}
                </div>
                <div className="space-y-6 flex-1">
                  <div>
                    <Link href={`/leagues/${battle.event?.organization?.slug}`}>
                      <h3 className="text-4xl font-black tracking-tight text-white leading-none hover:text-neutral-300 transition-colors">
                        {battle.event?.organization?.name}
                      </h3>
                    </Link>
                    <div className="flex items-center gap-6 mt-4 text-[10px] font-black uppercase tracking-[0.2em] text-neutral-500">
                      <span className="flex items-center gap-2">
                        <Shield className="w-3.5 h-3.5 text-neutral-400" />
                        {orgStats.battles} Battles
                      </span>
                      <span className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                        {orgStats.events} Events
                      </span>
                      <span className="flex items-center gap-2">
                        <Trophy className="w-3.5 h-3.5 text-neutral-400" />
                        {orgStats.tournaments} Tournaments
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <Link
                href={`/leagues/${battle.event?.organization?.slug}`}
                className="opacity-0 translate-x-4 group-hover/league:opacity-100 group-hover/league:translate-x-0 transition-all duration-300 ease-out p-4 rounded-none bg-neutral-900/50 border border-neutral-900 hover:border-neutral-700 hover:bg-neutral-800 text-neutral-500 hover:text-white"
              >
                <ArrowRight className="w-6 h-6" />
              </Link>
            </div>
          </section>

          {/* Tournament Section */}
          {battle.tournament && (
            <section id="tournament" className="space-y-10 group/tournament">
              <div className="flex items-center gap-4">
                <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-neutral-800">Tournament</h4>
                <div className="h-px flex-1 bg-neutral-900/50" />
              </div>
              <div className="relative flex items-center justify-between gap-8">
                <div className="flex items-center gap-8">
                  <div className="w-24 h-24 bg-neutral-900/50 rounded-none flex items-center justify-center overflow-hidden border border-neutral-900 shrink-0 relative">
                    {battle.tournament.logo?.storage_path ? (
                      <Image
                        src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${battle.tournament.logo.storage_path}`}
                        alt={battle.tournament.name}
                        fill
                        className="object-cover"
                      />
                    ) : (
                      <Trophy className="w-10 h-10 text-neutral-800" />
                    )}
                  </div>
                  <div className="space-y-6 flex-1">
                    <div>
                      <Link href={`/tournaments/${battle.tournament.slug}`}>
                        <h3 className="text-4xl font-black tracking-tight text-white leading-none hover:text-neutral-300 transition-colors">
                          {battle.tournament.name}
                        </h3>
                      </Link>
                      <div className="flex items-center gap-6 mt-4 text-[10px] font-black uppercase tracking-[0.2em] text-neutral-500">
                        {battle.tournament_stage && (
                          <span className="flex items-center gap-2 text-neutral-300/80">
                            <Info className="w-3.5 h-3.5" />
                            {battle.tournament_stage}
                          </span>
                        )}
                        <span className="flex items-center gap-2">
                          <Shield className="w-3.5 h-3.5 text-neutral-400" />
                          {orgStats.tournamentBattles} Battles
                        </span>
                        <span className="flex items-center gap-2">
                          <SquareUser className="w-3.5 h-3.5 text-neutral-400" />
                          {orgStats.tournamentEmcees} Emcees
                        </span>
                        <span className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                          {battle.tournament.year}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <Link
                  href={`/tournaments/${battle.tournament.slug}`}
                  className="opacity-0 translate-x-4 group-hover/tournament:opacity-100 group-hover/tournament:translate-x-0 transition-all duration-300 ease-out p-4 rounded-none bg-neutral-900/50 border border-neutral-900 hover:border-neutral-700 hover:bg-neutral-800 text-neutral-500 hover:text-white"
                >
                  <ArrowRight className="w-6 h-6" />
                </Link>
              </div>
            </section>
          )}

          {/* Event & Venue Section */}
          <section id="event" className="space-y-10 group/event">
            <div className="flex items-center gap-4">
              <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-neutral-800">Event Details</h4>
              <div className="h-px flex-1 bg-neutral-900/50" />
            </div>
            <div className="relative flex items-center justify-between gap-8">
              <div className="flex items-center gap-8">
                <div className="w-24 h-24 bg-neutral-900/50 rounded-none flex items-center justify-center border border-neutral-900 shrink-0">
                  <Calendar className="w-10 h-10 text-neutral-800" />
                </div>
                <div className="space-y-6 flex-1">
                  <div>
                    <Link href={`/events/${battle.event?.slug}`}>
                      <h3 className="text-4xl font-black tracking-tight text-white leading-none hover:text-neutral-300 transition-colors">
                        {battle.event?.event_name || "Official Event"}
                      </h3>
                    </Link>
                    <div className="flex items-center gap-6 mt-4 text-[10px] font-black uppercase tracking-[0.2em] text-neutral-500">
                      <span className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                        {battle.event?.date ? formatDate(battle.event.date) : "Pending"}
                      </span>
                      <span className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5" />
                        {battle.event?.venue_name || "Official Venue"}, {battle.event?.city}
                      </span>
                      <span className="flex items-center gap-2">
                        <Shield className="w-3.5 h-3.5 text-neutral-400" />
                        {orgStats.eventBattles} Battles
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <Link
                href={`/events/${battle.event?.slug}`}
                className="opacity-0 translate-x-4 group-hover/event:opacity-100 group-hover/event:translate-x-0 transition-all duration-300 ease-out p-4 rounded-none bg-neutral-900/50 border border-neutral-900 hover:border-neutral-700 hover:bg-neutral-800 text-neutral-500 hover:text-white"
              >
                <ArrowRight className="w-6 h-6" />
              </Link>
            </div>
          </section>

          {/* Media Section */}
          <section id="video" className="space-y-10 group/video">
            <div className="flex items-center gap-4">
              <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-neutral-800">Video Information</h4>
              <div className="h-px flex-1 bg-neutral-900/50" />
            </div>

            <div className="space-y-12">
              {videoParts.map((part: any, idx: number) => {
                const video = part.youtube_video;
                if (!video) return null;

                return (
                  <div
                    key={video.id || idx}
                    className="relative flex items-center justify-between gap-8 group/videoitem"
                  >
                    <div className="flex items-center gap-8">
                      {/* Widescreen YouTube Thumbnail Container */}
                      <div className="relative w-36 h-20 rounded-none overflow-hidden border border-neutral-900 bg-black shrink-0 group-hover/videoitem:border-neutral-800/80 transition-colors duration-300">
                        <Image
                          src={`https://img.youtube.com/vi/${video.youtube_id}/hqdefault.jpg`}
                          alt={video.youtube_title || `Part ${part.part_index || idx + 1}`}
                          fill
                          className="object-cover group-hover/videoitem:scale-105 transition-transform duration-300"
                          unoptimized
                        />
                      </div>

                      {/* Video details */}
                      <div className="space-y-6 flex-1">
                        <div>
                          <a
                            href={`https://youtube.com/watch?v=${video.youtube_id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <h3 className="text-xl md:text-2xl font-black tracking-tight text-white leading-tight hover:text-neutral-300 transition-colors">
                              {video.youtube_title || "Official Video Release"}
                            </h3>
                          </a>
                          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-4 text-[10px] font-black uppercase tracking-[0.2em] text-neutral-500">
                            {videoParts.length > 1 && (
                              <span className="text-neutral-400 font-black">
                                {part.part_label || `Part ${part.part_index || idx + 1}`}
                              </span>
                            )}
                            <span className="flex items-center gap-2">
                              <PlayIcon variant="lineal" className="w-3.5 h-3.5 text-neutral-300" />
                              {video.view_count ? video.view_count.toLocaleString() : "0"} Views
                            </span>
                            {video.duration_seconds && (
                              <span className="flex items-center gap-2">
                                <Clock className="w-3.5 h-3.5 text-neutral-400" />
                                {Math.floor(video.duration_seconds / 60)}m {video.duration_seconds % 60}s
                              </span>
                            )}
                            {video.published_at && (
                              <span className="flex items-center gap-2">
                                <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                                {new Date(video.published_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                              </span>
                            )}
                            <span className="flex items-center gap-2 normal-case tracking-normal">
                              <Info className="w-3.5 h-3.5 text-neutral-400" />
                              {video.youtube_id}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <a
                      href={`https://youtube.com/watch?v=${video.youtube_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="opacity-0 translate-x-4 group-hover/videoitem:opacity-100 group-hover/videoitem:translate-x-0 transition-all duration-300 ease-out p-4 rounded-none bg-neutral-900/50 border border-neutral-900 hover:border-neutral-700 hover:bg-neutral-800 text-neutral-500 hover:text-white shrink-0"
                    >
                      <ArrowRight className="w-6 h-6" />
                    </a>
                  </div>
                );
              })}

              {/* Total Views Summary Row (rendered only if 2 or more videos) */}
              {videoParts.length >= 2 && (
                <div className="relative flex items-center justify-between gap-8 group/totals">
                  <div className="flex items-center gap-8">
                    {/* Summary Details */}
                    <div className="space-y-6 flex-1">
                      <div>
                        <h3 className="text-xl md:text-2xl font-black tracking-tight text-white leading-tight">
                          Total Views
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-4 text-[10px] font-black uppercase tracking-[0.2em] text-neutral-500">
                          <span className="flex items-center gap-2">
                            <PlayIcon variant="lineal" className="w-3.5 h-3.5 text-neutral-300" />
                            {totalViews.toLocaleString()} Views
                          </span>
                          <span className="flex items-center gap-2 normal-case tracking-normal">
                            <Info className="w-3.5 h-3.5 text-neutral-400" />
                            Aggregated across {videoParts.length} video releases
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Technical Profile */}
          <section id="specs" className="space-y-10">
            <div className="flex items-center gap-4">
              <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-neutral-800">Match Specifications</h4>
              <div className="h-px flex-1 bg-neutral-900/50" />
            </div>
            <div className="flex items-center gap-8">
              <div className="w-24 h-24 bg-neutral-900/50 rounded-none flex items-center justify-center border border-neutral-900 shrink-0">
                <ListChecks className="w-10 h-10 text-neutral-800" />
              </div>
              <div className="space-y-6 flex-1">
                <div>
                  <h3 className="text-4xl font-black tracking-tight text-white leading-none">Technical Profile</h3>
                  <div className="text-[11px] font-black uppercase tracking-[0.2em] text-neutral-500 mt-4">
                    Format: {formatMatchFormat(battle.match_format || "1v1")} Matchup
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-10 pt-4">
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-neutral-600">Vocal Type</span>
                    <div className="text-[14px] font-bold text-neutral-200">
                      {battle.vocal_format?.replace('_', ' ') || "A Cappella"}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-neutral-600">Official Host</span>
                    <div className="text-[14px] font-bold text-neutral-200">
                      {battle.host?.stage_name || battle.guest_host_name || "Pending"}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-neutral-600">Language</span>
                    <div className="text-[14px] font-bold text-neutral-200">
                      {battle.primary_language || "Tagalog"}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Related Battles Links */}
          {teamList.flat().some((p: any) => p.emcee?.slug) && (
            <section id="related" className="space-y-6 pt-10">
              <div className="flex items-center gap-4">
                <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-neutral-800">Emcee Profiles</h4>
                <div className="h-px flex-1 bg-neutral-900/50" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {teamList.flat().filter((p: any) => p.emcee?.slug).map((p: any) => (
                  <Link
                    key={p.emcee.slug}
                    href={`/emcee/${p.emcee.slug}`}
                    className="flex items-center justify-between p-6 bg-neutral-900/30 border border-neutral-900 hover:border-neutral-700 transition-colors group"
                  >
                    <span className="text-sm font-bold text-neutral-300 group-hover:text-white transition-colors">
                      More from {p.emcee.stage_name}
                    </span>
                    <ArrowRight className="w-5 h-5 text-neutral-600 group-hover:text-neutral-300 transition-colors" />
                  </Link>
                ))}
              </div>
            </section>
          )}

        </div>

        {/* Sidebar Bookmarks */}
        <div className="lg:col-span-3">
          <div className="sticky top-[150px] space-y-16">
            <nav className="flex flex-col gap-6 pl-6 border-l border-neutral-900/50">
              {[
                { id: "league", label: "League" },
                ...(battle.tournament ? [{ id: "tournament", label: "Tournament" }] : []),
                { id: "event", label: "Event Details" },
                { id: "video", label: "Video Information" },
                { id: "specs", label: "Specifications" },
                ...(teamList.flat().some((p: any) => p.emcee?.slug) ? [{ id: "related", label: "Related Profiles" }] : [])
              ].map((link) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  className="group flex items-center gap-4 text-[10px] font-black uppercase tracking-[0.2em] text-neutral-600 hover:text-neutral-200 transition-colors"
                >
                  <div className="w-1.5 h-1.5 rounded-none bg-neutral-800 group-hover:bg-white text-black transition-colors" />
                  {link.label}
                </a>
              ))}
            </nav>

            <div className="pl-6 space-y-8">
              <div className="space-y-2">
                <span className="text-[8px] font-black uppercase tracking-widest text-neutral-700">Battle ID</span>
                <div className="text-[10px] font-mono text-neutral-600 select-all leading-tight">{battle.id}</div>
              </div>
              <div className="pt-6">
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-900/30 border border-neutral-900 rounded-none">
                  <Shield className="w-3 h-3 text-neutral-800" />
                  <span className="text-[9px] font-black text-neutral-600 uppercase tracking-widest">Verified</span>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
