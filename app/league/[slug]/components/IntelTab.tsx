"use client";

import { IntelRow } from "@/components/ui/intel-row";
import { formatViews } from "@/lib/utils";
import { ExternalLink } from "@/components/ui/icons";
import { LeagueData, LeagueStats } from "./types";

interface IntelTabProps {
  league: LeagueData;
  stats: LeagueStats;
}

export function IntelTab({ league, stats }: IntelTabProps) {
  const socials = Object.entries(league.socials || {});

  return (
    <div className="mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300 pb-20 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      <div className="flex flex-col md:max-w-xl lg:max-w-[650px] pt-2">
        {/* Organization Name */}
        <IntelRow label="Name">
          <span className="font-semibold text-foreground">{league.name}</span>
        </IntelRow>

        {/* Slug */}
        <IntelRow label="Slug">
          <code className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded-none text-foreground/90">
            {league.slug}
          </code>
        </IntelRow>

        {/* Aliases */}
        {league.aliases && league.aliases.length > 0 && (
          <IntelRow label="Aliases">
            <span className="text-muted-foreground">
              {league.aliases.join(", ")}
            </span>
          </IntelRow>
        )}

        {/* Founder */}
        {league.founder && (
          <IntelRow label="Founder">
            <span className="font-semibold text-foreground">{league.founder}</span>
          </IntelRow>
        )}

        {/* Country */}
        {league.country && (
          <IntelRow label="Country">
            <span className="text-foreground">{league.country}</span>
          </IntelRow>
        )}

        {/* Established */}
        {league.year_established && (
          <IntelRow label="Established">
            <span className="text-foreground">{league.year_established}</span>
          </IntelRow>
        )}

        {/* Operating Status */}
        <IntelRow label="Operating">
          <span className="uppercase text-xs font-bold tracking-wider text-foreground">
            {league.operating_status || "Active"}
          </span>
        </IntelRow>

        {/* Type */}
        <IntelRow label="Type">
          <span className="uppercase text-xs font-bold tracking-wider text-muted-foreground">
            {league.organization_type || "League"}
          </span>
        </IntelRow>

        {/* Total Statistics */}
        <IntelRow label="Archive">
          <div className="text-[11px] text-muted-foreground/90 leading-snug flex items-center gap-1.5 flex-wrap">
            <span>
              <strong className="text-foreground font-semibold">
                {stats.totalBattles}
              </strong>{" "}
              battles
            </span>
            <div className="w-[3px] h-[3px] bg-border shrink-0" />
            <span>
              <strong className="text-foreground font-semibold">
                {stats.totalEvents}
              </strong>{" "}
              events
            </span>
            {stats.totalTournaments > 0 && (
              <>
                <div className="w-[3px] h-[3px] bg-border shrink-0" />
                <span>
                  <strong className="text-foreground font-semibold">
                    {stats.totalTournaments}
                  </strong>{" "}
                  tournaments
                </span>
              </>
            )}
            <div className="w-[3px] h-[3px] bg-border shrink-0" />
            <span>
              <strong className="text-foreground font-semibold">
                {stats.totalEmcees}
              </strong>{" "}
              emcees
            </span>
            {stats.totalViews > 0 && (
              <>
                <div className="w-[3px] h-[3px] bg-border shrink-0" />
                <span>
                  <strong className="text-foreground font-semibold">
                    {formatViews(stats.totalViews)}
                  </strong>{" "}
                  total views
                </span>
              </>
            )}
          </div>
        </IntelRow>

        {/* YouTube Channel Stats (if linked) */}
        {league.youtubeChannel && (
          <IntelRow label="YouTube">
            <div className="flex flex-col gap-1">
              <span className="font-semibold text-foreground">
                {league.youtubeChannel.channel_title}
              </span>
              <div className="text-[11px] text-muted-foreground/80 flex items-center gap-2 flex-wrap">
                {typeof league.youtubeChannel.subscriber_count === "number" && (
                  <span>
                    {formatViews(league.youtubeChannel.subscriber_count)} subscribers
                  </span>
                )}
                {typeof league.youtubeChannel.video_count === "number" && (
                  <>
                    <span>•</span>
                    <span>
                      {league.youtubeChannel.video_count.toLocaleString()} videos
                    </span>
                  </>
                )}
                {typeof league.youtubeChannel.view_count === "number" && (
                  <>
                    <span>•</span>
                    <span>
                      {formatViews(league.youtubeChannel.view_count)} views
                    </span>
                  </>
                )}
              </div>
            </div>
          </IntelRow>
        )}

        {/* Divisions */}
        {league.divisions && league.divisions.length > 0 && (
          <IntelRow label="Divisions">
            <div className="flex flex-wrap gap-1.5">
              {league.divisions.map((d) => (
                <span
                  key={d.id}
                  className="bg-muted px-2 py-0.5 text-xs font-semibold text-foreground rounded-none"
                >
                  {d.name}
                </span>
              ))}
            </div>
          </IntelRow>
        )}

        {/* Socials / Links */}
        {socials.length > 0 && (
          <IntelRow label="Socials">
            <div className="flex flex-wrap gap-2">
              {socials.map(([platform, url]) => (
                <a
                  key={platform}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-foreground/80 hover:text-foreground underline underline-offset-4"
                >
                  <span className="capitalize">{platform}</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              ))}
            </div>
          </IntelRow>
        )}

        {/* ID */}
        <IntelRow label="ID">
          <code className="text-[11px] font-mono text-muted-foreground select-all">
            {league.id}
          </code>
        </IntelRow>
      </div>
    </div>
  );
}
