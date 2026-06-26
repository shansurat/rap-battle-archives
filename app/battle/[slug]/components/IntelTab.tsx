"use client";

import Link from "next/link";
import Image from "next/image";
import { formatMatchFormat } from "@/lib/utils";
import { BattleData, OrgStats } from "./types";
import { formatDate } from "./utils";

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
  const isUploaded = videoParts.length > 0;

  return (
    <div className="mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300 pb-20">
      <div className="flex flex-col gap-10 max-w-3xl pt-2">

        {/* Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-y-8 gap-x-12">
          {/* League */}
          {battle.event?.organization && (
            <div className="space-y-1">
              <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground border-b border-border/50 pb-1 mb-2">League</div>
              <Link href={`/leagues/${battle.event.organization.slug}`} className="text-sm font-normal text-foreground hover:text-muted-foreground transition-colors flex flex-col gap-3 group">
                {battle.event.organization.logo?.storage_path && (
                  <div className="relative w-20 h-20 rounded-none overflow-hidden shrink-0 border border-border bg-card group-hover:border-foreground/30 transition-colors">
                    <Image
                      src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${battle.event.organization.logo.storage_path}`}
                      alt={battle.event.organization.name}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                )}
                <span>{battle.event.organization.name}</span>
              </Link>
            </div>
          )}

          {/* Tournament */}
          {battle.tournament && (
            <div className="space-y-1">
              <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground border-b border-border/50 pb-1 mb-2">Tournament</div>
              <Link href={`/tournaments/${battle.tournament.slug}`} className="text-sm font-normal text-foreground hover:text-muted-foreground transition-colors flex flex-col gap-3 group">
                {battle.tournament.logo?.storage_path && (
                  <div className="relative w-20 h-20 rounded-none overflow-hidden shrink-0 border border-border bg-card group-hover:border-foreground/30 transition-colors">
                    <Image
                      src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${battle.tournament.logo.storage_path}`}
                      alt={battle.tournament.name}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                )}
                <span>{battle.tournament.name} {battle.tournament_stage && `— ${battle.tournament_stage}`}</span>
              </Link>
            </div>
          )}

          {/* Event */}
          {battle.event && (
            <div className="space-y-1">
              <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground border-b border-border/50 pb-1 mb-2">Event</div>
              <Link href={`/events/${battle.event.slug}`} className="text-sm font-normal text-foreground hover:text-muted-foreground transition-colors flex flex-col gap-3 group">
                {(battle.event.logo?.storage_path || battle.event.parent_event?.logo?.storage_path) && (
                  <div className="relative w-20 h-20 rounded-none overflow-hidden shrink-0 border border-border bg-card group-hover:border-foreground/30 transition-colors">
                    <Image
                      src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${battle.event.logo?.storage_path || battle.event.parent_event?.logo?.storage_path}`}
                      alt={battle.event.event_name}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                )}
                <span>{battle.event.event_name || "Official Event"}</span>
              </Link>
            </div>
          )}

          {/* Date */}
          {battle.event?.date && (
            <div className="space-y-1">
              <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground border-b border-border/50 pb-1 mb-2">Date</div>
              <div className="text-sm font-normal text-foreground">
                {formatDate(battle.event.date)}
              </div>
            </div>
          )}

          {/* Location */}
          {(battle.event?.venue_name || battle.event?.city) && (
            <div className="space-y-1">
              <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground border-b border-border/50 pb-1 mb-2">Location</div>
              <div className="text-sm font-normal text-foreground">
                {[battle.event.venue_name, battle.event.city].filter(Boolean).join(", ")}
              </div>
            </div>
          )}

          {/* Format */}
          <div className="space-y-1">
            <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground border-b border-border/50 pb-1 mb-2">Format</div>
            <div className="text-sm font-normal text-foreground">
              {formatMatchFormat(battle.match_format || "1v1")} ({battle.vocal_format?.replace('_', ' ') || "A Cappella"})
            </div>
          </div>

          {/* Host */}
          {(battle.host || battle.guest_host_name) && (
            <div className="space-y-1">
              <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground border-b border-border/50 pb-1 mb-2">Official Host</div>
              <div className="text-sm font-normal text-foreground">
                {battle.host?.stage_name || battle.guest_host_name}
              </div>
            </div>
          )}

          {/* Language */}
          {battle.primary_language && (
            <div className="space-y-1">
              <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground border-b border-border/50 pb-1 mb-2">Language</div>
              <div className="text-sm font-normal text-foreground">
                {battle.primary_language}
              </div>
            </div>
          )}
        </div>

        {/* Video Releases Section */}
        {isUploaded && (
          <div className="mt-4">
            <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground border-b border-border/50 pb-1 mb-4">Video Releases</div>
            <div className="space-y-4">
              {videoParts.map((part: any, idx: number) => {
                const video = part.youtube_video;
                if (!video) return null;

                const viewCount = video.view_count ? 
                  (video.view_count > 1000000 
                    ? `${(video.view_count / 1000000).toFixed(1)}M` 
                    : `${(video.view_count / 1000).toFixed(0)}K`) 
                  : "0";

                return (
                  <div key={video.id || idx} className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 group">
                    <a
                      href={`https://youtube.com/watch?v=${video.youtube_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-normal text-foreground hover:text-muted-foreground transition-colors truncate"
                    >
                      {videoParts.length > 1 ? <span className="text-muted-foreground mr-1">{part.part_label || `Part ${part.part_index || idx + 1}`}:</span> : null}
                      {video.youtube_title || "Official Video Release"}
                    </a>
                    <div className="text-xs text-muted-foreground shrink-0 flex items-center gap-2 font-mono">
                      {viewCount} views
                      {video.published_at && (
                        <>
                          <span className="opacity-50">•</span>
                          <span>{new Date(video.published_at).getFullYear()}</span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
