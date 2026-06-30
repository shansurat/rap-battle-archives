"use client";

import Link from "next/link";
import Image from "next/image";
import { formatMatchFormat } from "@/lib/utils";
import { BattleData, OrgStats } from "./types";
import { formatDate } from "./utils";
import { SquareUser } from "@/components/ui/icons";

interface IntelTabProps {
  battle: BattleData;
  orgStats: OrgStats;
  primaryVideo: any;
  teamList: any[][];
  judgments?: any[];
  judgeStats?: any;
  winnerDisplay?: any;
}

function IntelRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 py-2 sm:py-2.5 border-b border-border/30 last:border-0 min-w-0">
      <div className="w-full sm:w-[100px] md:w-[110px] shrink-0 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:mt-0.5">
        {label}
      </div>
      <div className="flex-1 text-[13px] text-foreground leading-relaxed min-w-0">
        {children}
      </div>
    </div>
  );
}

export function IntelTab({
  battle,
  isUploaded,
  videoParts = [],
  heroThumbnailFallback,
  orgStats = { battles: 0, events: 0, tournaments: 0 },
  judgments = [],
  judgeStats = {},
  winnerDisplay,
  scoreDisplay,
  teamList = []
}: any) {

  return (
    <div className="mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300 pb-20 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      <div className="flex flex-col md:max-w-xl lg:max-w-[600px] pt-2">

        {/* League */}
        {battle.event?.organization && (
          <IntelRow label="League">
            <div className="flex items-center gap-3">
              {battle.event.organization.logo?.storage_path && (
                <Link href={`/leagues/${battle.event.organization.slug}`} className="shrink-0 group">
                  <div className="relative w-10 h-10 rounded-sm overflow-hidden bg-card border border-border group-hover:border-foreground/30 transition-colors">
                    <Image
                      src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${battle.event.organization.logo.storage_path}`}
                      alt={battle.event.organization.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                </Link>
              )}
              <div className="flex flex-col gap-1">
                <Link href={`/leagues/${battle.event.organization.slug}`} className="hover:text-muted-foreground transition-colors font-medium w-fit">
                  {battle.event.organization.name}
                </Link>
                {orgStats && orgStats.battles > 0 && (
                  <div className="text-[11px] text-muted-foreground/80 leading-snug flex items-center gap-1.5 flex-wrap">
                    <span><strong className="text-foreground/90 font-semibold">{orgStats.battles}</strong> battles</span>
                    <div className="w-[3px] h-[3px] bg-white/40 shrink-0" />
                    <span><strong className="text-foreground/90 font-semibold">{orgStats.events}</strong> events</span>
                    {orgStats.tournaments > 0 && (
                      <>
                        <div className="w-[3px] h-[3px] bg-white/40 shrink-0" />
                        <span><strong className="text-foreground/90 font-semibold">{orgStats.tournaments}</strong> tournaments</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </IntelRow>
        )}

        {/* Event */}
        {battle.event && (
          <IntelRow label="Event">
            <div className="flex items-center gap-3">
              {(battle.event.logo?.storage_path || battle.event.parent_event?.logo?.storage_path) && (
                <Link href={`/events/${battle.event.slug}`} className="shrink-0 group">
                  <div className="relative w-10 h-10 rounded-none overflow-hidden bg-card border border-border group-hover:border-foreground/30 transition-colors">
                    <Image
                      src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${battle.event.logo?.storage_path || battle.event.parent_event?.logo?.storage_path}`}
                      alt={battle.event.event_name || "Official Event"}
                      fill
                      className="object-cover"
                    />
                  </div>
                </Link>
              )}
              <div className="flex flex-col gap-1">
                <Link href={`/events/${battle.event.slug}`} className="hover:text-muted-foreground transition-colors font-medium w-fit">
                  {battle.event.event_name || "Official Event"}
                </Link>
                {orgStats?.eventBattles !== undefined && orgStats.eventBattles > 0 && (
                  <div className="text-[11px] text-muted-foreground/80 leading-snug flex items-center gap-1.5 flex-wrap">
                    <span><strong className="text-foreground/90 font-semibold">{orgStats.eventBattles}</strong> battles</span>
                  </div>
                )}
              </div>
            </div>
          </IntelRow>
        )}

        {/* Tournament */}
        {battle.tournament && (
          <IntelRow label="Tournament">
            <div className="flex items-center gap-3">
              {battle.tournament.logo?.storage_path && (
                <Link href={`/tournaments/${battle.tournament.slug}`} className="shrink-0 group">
                  <div className="relative w-10 h-10 rounded-none overflow-hidden bg-card border border-border group-hover:border-foreground/30 transition-colors">
                    <Image
                      src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${battle.tournament.logo.storage_path}`}
                      alt={battle.tournament.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                </Link>
              )}
              <div className="flex flex-col gap-1">
                <Link href={`/tournaments/${battle.tournament.slug}`} className="hover:text-muted-foreground transition-colors font-medium w-fit">
                  {battle.tournament.name} {battle.tournament_stage && <span className="text-muted-foreground ml-1 font-normal">({battle.tournament_stage})</span>}
                </Link>
                {orgStats?.tournamentBattles !== undefined && orgStats.tournamentBattles > 0 && (
                  <div className="text-[11px] text-muted-foreground/80 leading-snug flex items-center gap-1.5 flex-wrap">
                    <span><strong className="text-foreground/90 font-semibold">{orgStats.tournamentBattles}</strong> battles</span>
                  </div>
                )}
              </div>
            </div>
          </IntelRow>
        )}

        {/* Date Held */}
        {battle.event?.date && (
          <IntelRow label="Date Held">
            {formatDate(battle.event.date)}
          </IntelRow>
        )}

        {/* Venue */}
        {(battle.event?.venue_name || battle.event?.parent_event?.venue_name) && (
          <IntelRow label="Venue">
            {battle.event?.venue_name || battle.event?.parent_event?.venue_name}
          </IntelRow>
        )}

        {/* Location */}
        {(battle.event?.city || battle.event?.parent_event?.city) && (
          <IntelRow label="Location">
            {battle.event?.city || battle.event?.parent_event?.city}
          </IntelRow>
        )}

        {/* Format */}
        <IntelRow label="Format">
          {formatMatchFormat(battle.match_format || "1v1")} <span className="text-muted-foreground ml-1">({battle.vocal_format?.replace('_', ' ') || "A Cappella"})</span>
        </IntelRow>

        {/* Host */}
        {(battle.host || battle.guest_host_name) && (
          <IntelRow label="Official Host">
            {battle.host?.stage_name || battle.guest_host_name}
          </IntelRow>
        )}

        {/* Language */}
        {battle.primary_language && (
          <IntelRow label="Language">
            {battle.primary_language}
          </IntelRow>
        )}

        {/* Result */}
        {winnerDisplay && (
          <IntelRow label="Result">
            <div className="font-bold text-foreground">
              {winnerDisplay} {scoreDisplay && <span className="text-muted-foreground ml-1">({scoreDisplay})</span>}
            </div>
          </IntelRow>
        )}

        {/* Judges Grouped */}
        {judgments && judgments.length > 0 && (() => {
          const groups: Record<string, any[]> = {};
          judgments.forEach((j: any) => {
            let votedText = "Tie";
            if (j.voted_for_team && j.voted_for_team !== "Tie") {
              const targetTeam = teamList.find((team: any) => team[0]?.team_side === j.voted_for_team);
              if (targetTeam) {
                votedText = targetTeam.map((p: any) => p.billed_as || p.emcee?.stage_name).join(" & ");
              } else {
                votedText = j.voted_for_team;
              }
            }
            if (!groups[votedText]) groups[votedText] = [];
            groups[votedText].push(j);
          });

          return Object.entries(groups).map(([voteText, groupJudgments], groupIdx) => {
            const labelText = voteText === "Tie" ? "Voted Tie" : `Voted ${voteText}`;
            return (
              <IntelRow key={groupIdx} label={labelText}>
                <div className="flex flex-col gap-3 mt-0.5">
                  {groupJudgments.map((j: any, i: number) => {
                    const judge = j.judge;
                    if (!judge) return null;
                    const stats = judgeStats?.[judge.id];
                    
                    const stageName = judge.emcee?.stage_name || judge.guest_name || "Unknown Judge";
                    const slug = judge.emcee?.slug || "";
                    const avatarPath = judge.emcee?.avatar?.storage_path;
                    const guestAvatarUrl = judge.guest_image_url;

                    return (
                      <div key={i} className="flex items-center gap-3 group min-w-0">
                        {slug ? (
                          <Link href={`/emcees/${slug}`} className="relative w-10 h-10 rounded-none overflow-hidden shrink-0 bg-card border border-border group-hover:border-foreground/40 transition-colors">
                            {avatarPath ? (
                              <Image src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${avatarPath}`} alt={stageName} fill className="object-cover" />
                            ) : guestAvatarUrl ? (
                              <img src={guestAvatarUrl} alt={stageName} className="absolute inset-0 w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full bg-neutral-800 flex items-center justify-center transition-colors">
                                <SquareUser size={14} className="text-neutral-500" />
                              </div>
                            )}
                          </Link>
                        ) : (
                          <div className="relative w-10 h-10 rounded-none overflow-hidden shrink-0 bg-card border border-border transition-colors">
                            {guestAvatarUrl ? (
                              <img src={guestAvatarUrl} alt={stageName} className="absolute inset-0 w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full bg-neutral-800 flex items-center justify-center transition-colors">
                                <SquareUser size={14} className="text-neutral-500" />
                              </div>
                            )}
                          </div>
                        )}
                        
                        <div className="flex flex-col gap-1 min-w-0">
                          {slug ? (
                            <Link href={`/emcees/${slug}`} className="text-[13px] sm:text-sm font-medium text-foreground/90 hover:text-foreground transition-colors truncate">
                              {stageName}
                            </Link>
                          ) : (
                            <span className="text-[13px] sm:text-sm font-medium truncate text-foreground/90">
                              {stageName}
                            </span>
                          )}
                          
                          {stats && (
                            <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-muted-foreground/80 leading-snug">
                              <span><strong className="text-foreground/90 font-semibold">{stats.fought}</strong> battles</span>
                              <div className="w-[3px] h-[3px] bg-white/40 shrink-0" />
                              <span><strong className="text-foreground/90 font-semibold">{stats.judged}</strong> judged</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </IntelRow>
            );
          });
        })()}

        {/* Video Releases Section */}
        {isUploaded && (
          <IntelRow label="Releases">
            <div className="flex flex-col gap-2.5 mt-1 sm:mt-0">
              {videoParts.map((part: any, idx: number) => {
                const video = part.youtube_video;
                if (!video) return null;

                const viewCountStr = video.view_count ? new Intl.NumberFormat('en-US').format(video.view_count) : "0";
                
                const formatDuration = (seconds: number) => {
                  if (!seconds) return "";
                  const h = Math.floor(seconds / 3600);
                  const m = Math.floor((seconds % 3600) / 60);
                  const s = seconds % 60;
                  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
                  return `${m}:${s.toString().padStart(2, '0')}`;
                };

                const dateStr = video.published_at 
                  ? new Date(video.published_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
                  : "";

                return (
                  <a 
                    key={video.id || idx}
                    href={`https://youtube.com/watch?v=${video.youtube_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 group w-fit min-w-0"
                  >
                    <div className="relative h-10 aspect-video rounded-sm overflow-hidden shrink-0 bg-card border border-border group-hover:border-foreground/40 transition-colors">
                      <img 
                        src={`https://img.youtube.com/vi/${video.youtube_id}/mqdefault.jpg`}
                        alt={video.youtube_title || "Video"}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="font-medium text-[13px] sm:text-sm text-foreground/90 group-hover:text-foreground transition-colors truncate">
                        {videoParts.length > 1 ? <span className="text-muted-foreground mr-1.5 font-normal">{part.part_label || `Part ${part.part_index || idx + 1}`}:</span> : null}
                        {video.youtube_title || "Official Video Release"}
                      </div>
                      
                      <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-muted-foreground/80 leading-snug">
                        {video.view_count > 0 && (
                          <>
                            <span><strong className="text-foreground/90 font-semibold">{viewCountStr}</strong> views</span>
                            <div className="w-[3px] h-[3px] bg-white/40 shrink-0" />
                          </>
                        )}
                        {video.duration_seconds > 0 && (
                          <>
                            <span><strong className="text-foreground/90 font-semibold">{formatDuration(video.duration_seconds)}</strong></span>
                            {dateStr && <div className="w-[3px] h-[3px] bg-white/40 shrink-0" />}
                          </>
                        )}
                        {dateStr && <span>{dateStr}</span>}
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
          </IntelRow>
        )}

      </div>
    </div>
  );
}
