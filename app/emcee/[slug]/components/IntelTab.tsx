"use client";

import Link from "next/link";
import Image from "next/image";
import { ExternalLink, SquareUser, Trophy } from "@/components/ui/icons";
import { IntelRow } from "@/components/ui/intel-row";
import { formatDate } from "@/lib/utils";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import { formatActiveSpan, formatAgeFromDates } from "../stats";
import type { EmceeCareerStats, EmceeProfileData } from "../types";
import { MatchupText } from "./MatchupText";

interface IntelTabProps {
  profile: EmceeProfileData;
  stats: EmceeCareerStats;
}

function formatGenderLabel(raw: string): string {
  return raw
    .split(/[_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function formatTotalDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function IntelTab({ profile, stats }: IntelTabProps) {
  const activeSpan = formatActiveSpan(
    stats.activeYearStart,
    stats.activeYearEnd
  );
  const age = formatAgeFromDates(profile.birthdate, profile.deathDate);

  return (
    <div className="mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300 pb-12 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      <div className="flex flex-col md:max-w-xl lg:max-w-[640px] pt-2">
        {/* Identity */}
        <IntelRow label="Stage Name">{profile.stageName}</IntelRow>

        {profile.realName && (
          <IntelRow label="Real Name">{profile.realName}</IntelRow>
        )}

        {profile.aliases.length > 0 && (
          <IntelRow label="Aliases">{profile.aliases.join(", ")}</IntelRow>
        )}

        {profile.hometown && (
          <IntelRow label="Hometown">{profile.hometown}</IntelRow>
        )}

        {profile.birthdate && (
          <IntelRow label="Born">
            {formatDate(profile.birthdate)}
            {age !== null && !profile.deathDate && (
              <span className="text-muted-foreground ml-1.5">(Age {age})</span>
            )}
          </IntelRow>
        )}

        {profile.deathDate && (
          <IntelRow label="Died">
            {formatDate(profile.deathDate)}
            {age !== null && (
              <span className="text-muted-foreground ml-1.5">
                (Aged {age})
              </span>
            )}
          </IntelRow>
        )}

        {profile.genderIdentity && (
          <IntelRow label="Gender">
            {formatGenderLabel(profile.genderIdentity)}
          </IntelRow>
        )}

        {/* Career Totals */}
        {activeSpan && <IntelRow label="Active Years">{activeSpan}</IntelRow>}

        {stats.debutBattle && (
          <IntelRow label="First Recorded">
            <Link
              href={`/battle/${stats.debutBattle.slug}`}
              className="hover:text-muted-foreground transition-colors font-medium"
            >
              <MatchupText text={stats.debutBattle.matchupLabel} />
            </Link>
            {stats.debutBattle.effectiveDate && (
              <span className="text-muted-foreground ml-1.5 text-xs">
                ({formatDate(stats.debutBattle.effectiveDate)})
              </span>
            )}
          </IntelRow>
        )}

        {stats.topBattle && stats.topBattle.viewCount > 0 && (
          <IntelRow label="Most Viewed">
            <Link
              href={`/battle/${stats.topBattle.slug}`}
              className="hover:text-muted-foreground transition-colors font-medium"
            >
              <MatchupText text={stats.topBattle.matchupLabel} />
            </Link>
            <span className="text-muted-foreground ml-1.5 text-xs font-mono">
              ({formatViews(stats.topBattle.viewCount)} views)
            </span>
          </IntelRow>
        )}

        {stats.totalBattles > 0 && (
          <IntelRow label="Career Stats">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span>
                <strong className="text-foreground font-semibold">
                  {stats.totalBattles}
                </strong>{" "}
                {stats.totalBattles === 1 ? "battle" : "battles"}
              </span>
              {stats.totalViews > 0 && (
                <>
                  <span className="text-muted-foreground/50">·</span>
                  <span>
                    <strong className="text-foreground font-semibold">
                      {formatViews(stats.totalViews)}
                    </strong>{" "}
                    total views
                  </span>
                </>
              )}
              {stats.avgViews > 0 && (
                <>
                  <span className="text-muted-foreground/50">·</span>
                  <span>
                    <strong className="text-foreground font-semibold">
                      {formatViews(stats.avgViews)}
                    </strong>{" "}
                    avg/battle
                  </span>
                </>
              )}
              {stats.totalDurationSeconds > 0 && (
                <>
                  <span className="text-muted-foreground/50">·</span>
                  <span>
                    <strong className="text-foreground font-semibold">
                      {formatTotalDuration(stats.totalDurationSeconds)}
                    </strong>{" "}
                    on camera
                  </span>
                </>
              )}
            </div>
          </IntelRow>
        )}

        {stats.overallRecord.judgedCount > 0 && (
          <IntelRow label="Record">
            <div className="flex flex-col gap-1 text-xs">
              <div>
                <span className="text-muted-foreground mr-2">Overall:</span>
                <strong className="text-foreground font-mono">
                  {stats.overallRecord.wins}W–{stats.overallRecord.losses}L
                  {stats.overallRecord.draws > 0
                    ? `–${stats.overallRecord.draws}D`
                    : ""}
                </strong>
                {stats.overallRecord.winRate !== null && (
                  <span className="text-muted-foreground ml-1.5">
                    ({stats.overallRecord.winRate}% win rate)
                  </span>
                )}
              </div>
              {stats.solo1v1Record.judgedCount > 0 && (
                <div>
                  <span className="text-muted-foreground mr-2">1v1 Only:</span>
                  <strong className="text-foreground font-mono">
                    {stats.solo1v1Record.wins}W–{stats.solo1v1Record.losses}L
                    {stats.solo1v1Record.draws > 0
                      ? `–${stats.solo1v1Record.draws}D`
                      : ""}
                  </strong>
                  {stats.solo1v1Record.winRate !== null && (
                    <span className="text-muted-foreground ml-1.5">
                      ({stats.solo1v1Record.winRate}%)
                    </span>
                  )}
                </div>
              )}
            </div>
          </IntelRow>
        )}

        {/* Leagues */}
        {stats.leagueBreakdown.length > 0 && (
          <IntelRow label="Leagues">
            <div className="flex flex-col gap-3 mt-0.5">
              {stats.leagueBreakdown.map((league) => (
                <div
                  key={league.organizationId}
                  className="flex items-center gap-3 min-w-0"
                >
                  <div className="relative w-9 h-9 rounded-none overflow-hidden shrink-0 bg-card border border-border flex items-center justify-center">
                    {league.logoUrl ? (
                      <Image
                        src={league.logoUrl}
                        alt={league.name}
                        fill
                        sizes="36px"
                        className="object-cover"
                      />
                    ) : (
                      <span className="text-xs font-black text-muted-foreground">
                        {league.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    {league.slug ? (
                      <Link
                        href={`/league/${league.slug}`}
                        className="text-sm font-medium text-foreground hover:text-muted-foreground transition-colors truncate w-fit"
                      >
                        {league.name}
                      </Link>
                    ) : (
                      <span className="text-sm font-medium text-foreground truncate">
                        {league.name}
                      </span>
                    )}
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground flex-wrap">
                      {league.battlesCount > 0 && (
                        <span>
                          <strong className="text-foreground/90 font-semibold">
                            {league.battlesCount}
                          </strong>{" "}
                          {league.battlesCount === 1 ? "battle" : "battles"}
                        </span>
                      )}
                      {league.divisionName && (
                        <>
                          <span>·</span>
                          <span>{league.divisionName}</span>
                        </>
                      )}
                      {league.debutYear && (
                        <>
                          <span>·</span>
                          <span>Debut {league.debutYear}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </IntelRow>
        )}

        {/* Crews */}
        {profile.crews.length > 0 && (
          <IntelRow label="Crews">
            <div className="flex flex-wrap gap-2">
              {profile.crews.map((crew) =>
                crew.slug ? (
                  <Link
                    key={crew.id}
                    href={`/crew/${crew.slug}`}
                    className="text-xs font-medium text-foreground border-b border-border hover:border-foreground transition-colors"
                  >
                    {crew.name}
                    {!crew.isActiveMember && " (Former)"}
                  </Link>
                ) : (
                  <span key={crew.id} className="text-xs font-medium">
                    {crew.name}
                    {!crew.isActiveMember && " (Former)"}
                  </span>
                )
              )}
            </div>
          </IntelRow>
        )}

        {/* Frequent Opponents / Rematches */}
        {stats.frequentOpponents.length > 0 && (
          <IntelRow label="Rematches">
            <div className="flex flex-col gap-2.5 mt-0.5">
              {stats.frequentOpponents.slice(0, 8).map((opp) => {
                const span = formatActiveSpan(opp.firstYear, opp.lastYear);
                const record =
                  opp.wins + opp.losses + opp.draws > 0
                    ? `${opp.wins}W–${opp.losses}L${opp.draws > 0 ? `–${opp.draws}D` : ""}`
                    : null;
                const detailParts = [
                  `${opp.battlesCount} battles`,
                  record,
                  span,
                  opp.formats.length > 0 ? opp.formats.join(", ") : null,
                ].filter(Boolean);

                return (
                  <div
                    key={opp.emceeId || opp.stageName}
                    className="flex items-center gap-3 min-w-0"
                  >
                    <div className="relative w-8 h-8 rounded-none overflow-hidden shrink-0 bg-card border border-border flex items-center justify-center">
                      {opp.avatarUrl ? (
                        <Image
                          src={opp.avatarUrl}
                          alt={opp.stageName}
                          fill
                          sizes="32px"
                          className="object-cover"
                        />
                      ) : (
                        <SquareUser
                          size={13}
                          className="text-muted-foreground"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      {opp.slug ? (
                        <Link
                          href={`/emcee/${opp.slug}`}
                          className="text-sm font-medium text-foreground hover:text-muted-foreground transition-colors"
                        >
                          {opp.stageName}
                        </Link>
                      ) : (
                        <span className="text-sm font-medium text-foreground">
                          {opp.stageName}
                        </span>
                      )}
                      <span className="text-[11px] text-muted-foreground">
                        {detailParts.join(" · ")}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </IntelRow>
        )}

        {/* Tag-Team Partners */}
        {stats.tagTeamPartners.length > 0 && (
          <IntelRow label="Partners">
            <div className="flex flex-col gap-2.5 mt-0.5">
              {stats.tagTeamPartners.slice(0, 8).map((partner) => {
                const span = formatActiveSpan(
                  partner.firstYear,
                  partner.lastYear
                );
                const record =
                  partner.wins + partner.losses + partner.draws > 0
                    ? `${partner.wins}W–${partner.losses}L${partner.draws > 0 ? `–${partner.draws}D` : ""}`
                    : null;
                const detailParts = [
                  `${partner.battlesCount} ${partner.battlesCount === 1 ? "battle" : "battles"}`,
                  record,
                  span,
                  partner.formats.some((f) => f.trim().toLowerCase() !== "2v2")
                    ? partner.formats.join(", ")
                    : null,
                ].filter(Boolean);

                return (
                  <div
                    key={partner.emceeId || partner.stageName}
                    className="flex items-center gap-3 min-w-0"
                  >
                    <div className="relative w-8 h-8 rounded-none overflow-hidden shrink-0 bg-card border border-border flex items-center justify-center">
                      {partner.avatarUrl ? (
                        <Image
                          src={partner.avatarUrl}
                          alt={partner.stageName}
                          fill
                          sizes="32px"
                          className="object-cover"
                        />
                      ) : (
                        <SquareUser
                          size={13}
                          className="text-muted-foreground"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      {partner.slug ? (
                        <Link
                          href={`/emcee/${partner.slug}`}
                          className="text-sm font-medium text-foreground hover:text-muted-foreground transition-colors"
                        >
                          {partner.stageName}
                        </Link>
                      ) : (
                        <span className="text-sm font-medium text-foreground">
                          {partner.stageName}
                        </span>
                      )}
                      <span className="text-[11px] text-muted-foreground">
                        {detailParts.join(" · ")}
                      </span>
                      {partner.championshipsTogether.map((champ) => (
                        <Link
                          key={champ.tournamentId}
                          href={`/tournament/${champ.slug}`}
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-400/90 hover:text-amber-300 transition-colors"
                        >
                          <Trophy
                            solid
                            aria-hidden="true"
                            className="w-3 h-3 shrink-0"
                          />
                          <span>{champ.name}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </IntelRow>
        )}

        {/* Tags */}
        {profile.tags.length > 0 && (
          <IntelRow label="Tags">
            <div className="flex flex-wrap gap-1.5">
              {profile.tags.map((tag) => (
                <span
                  key={tag.id}
                  className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-muted/50 border border-border/50 text-muted-foreground rounded-none"
                >
                  {tag.name}
                </span>
              ))}
            </div>
          </IntelRow>
        )}

        {/* Socials */}
        {profile.socials.length > 0 && (
          <IntelRow label="Connect">
            <div className="flex flex-wrap gap-2">
              {profile.socials.map((social) => (
                <a
                  key={`${social.platform}-${social.url}`}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-border bg-card text-[11px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors rounded-none"
                >
                  <span>{social.platform}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          </IntelRow>
        )}

        {/* Portrait Credit */}
        {profile.avatar.credit && (
          <IntelRow label="Portrait Credit">
            {profile.avatar.sourceUrl ? (
              <a
                href={profile.avatar.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-muted-foreground transition-colors"
              >
                <span>{profile.avatar.credit}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span>{profile.avatar.credit}</span>
            )}
          </IntelRow>
        )}
      </div>
    </div>
  );
}
