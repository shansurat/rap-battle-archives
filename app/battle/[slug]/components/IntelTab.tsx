"use client";

import Image from "next/image";
import Link from "next/link";
import { ExternalLink, SquareUser } from "@/components/ui/icons";
import { IntelRow } from "@/components/ui/intel-row";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatDate, formatMatchFormat } from "@/lib/utils";
import { formatSecondsClock } from "../stats";
import type { BattleDetailModel } from "../types";
import { OrdinalText } from "./OrdinalText";

interface IntelTabProps {
  battle: BattleDetailModel;
  showResults: boolean;
}

export function IntelTab({ battle, showResults }: IntelTabProps) {
  const { organizers, event, tournament, division, host, decision, orgStats } =
    battle;

  const locationParts = [event?.city, event?.country].filter(Boolean);
  const eventLogoOrPoster = event?.logoUrl || event?.poster?.url || null;
  const mainPosterCredit =
    battle.mainPoster?.credit || battle.fallbackPoster?.credit || null;
  const mainPosterSourceUrl =
    battle.mainPoster?.sourceUrl || battle.fallbackPoster?.sourceUrl || null;

  return (
    <div
      data-testid="battle-intel-tab"
      className="mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300 pb-20 px-4 sm:px-8 md:px-0 pt-6 md:pt-0"
    >
      <div className="flex flex-col md:max-w-xl lg:max-w-[640px] pt-2">
        {/* League(s) */}
        {organizers.length > 0 && (
          <IntelRow label={organizers.length > 1 ? "Leagues" : "League"}>
            <div className="flex flex-col gap-3">
              {organizers.map((org) => {
                const stats =
                  orgStats.byId[org.id] ||
                  (organizers.length === 1 ? orgStats : null);

                return (
                  <div key={org.id} className="flex items-center gap-3">
                    {org.logoUrl &&
                      (org.slug ? (
                        <Link
                          href={`/league/${org.slug}`}
                          className="shrink-0 group"
                        >
                          <div className="relative w-10 h-10 rounded-none overflow-hidden bg-card border border-border group-hover:border-foreground/40 transition-colors">
                            <Image
                              src={org.logoUrl}
                              alt={org.name}
                              fill
                              sizes="40px"
                              className="object-cover"
                            />
                          </div>
                        </Link>
                      ) : (
                        <div className="relative w-10 h-10 rounded-none overflow-hidden bg-card border border-border shrink-0">
                          <Image
                            src={org.logoUrl}
                            alt={org.name}
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        </div>
                      ))}
                    <div className="flex flex-col gap-0.5">
                      {org.slug ? (
                        <Link
                          href={`/league/${org.slug}`}
                          className="hover:text-muted-foreground transition-colors font-medium w-fit"
                        >
                          {org.name}
                        </Link>
                      ) : (
                        <span className="font-medium w-fit">{org.name}</span>
                      )}
                      {stats && stats.battles > 0 && (
                        <div className="text-[11px] text-muted-foreground/80 leading-snug flex items-center gap-1.5 flex-wrap">
                          <span>
                            <strong className="text-foreground/90 font-semibold">
                              {stats.battles.toLocaleString()}
                            </strong>{" "}
                            battles
                          </span>
                          <span>·</span>
                          <span>
                            <strong className="text-foreground/90 font-semibold">
                              {stats.events.toLocaleString()}
                            </strong>{" "}
                            events
                          </span>
                          {stats.tournaments > 0 && (
                            <>
                              <span>·</span>
                              <span>
                                <strong className="text-foreground/90 font-semibold">
                                  {stats.tournaments}
                                </strong>{" "}
                                {stats.tournaments === 1
                                  ? "tournament"
                                  : "tournaments"}
                              </span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </IntelRow>
        )}

        {/* Event (FIXED link: /event/[slug]) */}
        {event && (
          <IntelRow label="Event">
            <div className="flex items-center gap-3">
              {eventLogoOrPoster && (
                <Link href={`/event/${event.slug}`} className="shrink-0 group">
                  <div className="relative w-10 h-10 rounded-none overflow-hidden bg-card border border-border group-hover:border-foreground/40 transition-colors">
                    <Image
                      src={eventLogoOrPoster}
                      alt={event.eventName}
                      fill
                      sizes="40px"
                      className="object-cover"
                    />
                  </div>
                </Link>
              )}
              <div className="flex flex-col gap-0.5">
                <Link
                  href={`/event/${event.slug}`}
                  data-testid="intel-event-link"
                  className="hover:text-muted-foreground transition-colors font-medium w-fit"
                >
                  {event.eventName}
                </Link>
                {orgStats.eventBattles > 0 && (
                  <span className="text-[11px] text-muted-foreground/80">
                    <strong className="text-foreground/90 font-semibold">
                      {orgStats.eventBattles}
                    </strong>{" "}
                    {orgStats.eventBattles === 1 ? "battle" : "battles"} on card
                  </span>
                )}
              </div>
            </div>
          </IntelRow>
        )}

        {event?.parentEvent && (
          <IntelRow label="Parent Event">
            <Link
              href={`/event/${event.parentEvent.slug}`}
              className="hover:text-muted-foreground transition-colors font-medium underline underline-offset-4 decoration-border hover:decoration-foreground"
            >
              {event.parentEvent.eventName}
            </Link>
          </IntelRow>
        )}

        {/* Tournament (FIXED link: /tournament/[slug]) */}
        {tournament && (
          <IntelRow label="Tournament">
            <div className="flex items-center gap-3">
              {tournament.logoUrl && (
                <Link
                  href={`/tournament/${tournament.slug}`}
                  className="shrink-0 group"
                >
                  <div className="relative w-10 h-10 rounded-none overflow-hidden bg-card border border-border group-hover:border-foreground/40 transition-colors">
                    <Image
                      src={tournament.logoUrl}
                      alt={tournament.name}
                      fill
                      sizes="40px"
                      className="object-cover"
                    />
                  </div>
                </Link>
              )}
              <div className="flex flex-col gap-0.5">
                <Link
                  href={`/tournament/${tournament.slug}`}
                  data-testid="intel-tournament-link"
                  className="hover:text-muted-foreground transition-colors font-medium w-fit"
                >
                  {tournament.name}
                  {tournament.stage && (
                    <span className="text-muted-foreground ml-1.5 font-normal">
                      ({tournament.stage})
                    </span>
                  )}
                </Link>
                {orgStats.tournamentBattles > 0 && (
                  <span className="text-[11px] text-muted-foreground/80">
                    <strong className="text-foreground/90 font-semibold">
                      {orgStats.tournamentBattles}
                    </strong>{" "}
                    tournament battles
                  </span>
                )}
              </div>
            </div>
          </IntelRow>
        )}

        {division && <IntelRow label="Division">{division.name}</IntelRow>}

        {/* Emcees */}
        {battle.teams.length > 0 && (
          <IntelRow label="Emcees">
            <div className="flex flex-col gap-3 mt-0.5">
              {battle.teams.map((team, tIdx) => (
                <div key={tIdx} className="flex flex-col gap-2.5">
                  {team.map((p) => {
                    const leagueOrd = p.snapshot.leagueBattleOrdinal;
                    const overallOrd = p.snapshot.overallBattleOrdinal;

                    return (
                      <div
                        key={p.id}
                        className="flex items-center gap-3 group min-w-0"
                      >
                        {p.slug ? (
                          <Link
                            href={`/emcee/${p.slug}`}
                            className="relative w-9 h-9 rounded-none overflow-hidden shrink-0 bg-card border border-border group-hover:border-foreground/40 transition-colors flex items-center justify-center"
                          >
                            {p.avatarUrl ? (
                              <Image
                                src={p.avatarUrl}
                                alt={p.displayName}
                                fill
                                sizes="36px"
                                className="object-cover"
                              />
                            ) : (
                              <SquareUser
                                size={14}
                                className="text-neutral-500"
                              />
                            )}
                          </Link>
                        ) : (
                          <div className="relative w-9 h-9 rounded-none overflow-hidden shrink-0 bg-card border border-border flex items-center justify-center">
                            <SquareUser
                              size={14}
                              className="text-neutral-500"
                            />
                          </div>
                        )}

                        <div className="flex flex-col gap-0.5 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {p.slug ? (
                              <Link
                                href={`/emcee/${p.slug}`}
                                className="text-[13px] sm:text-sm font-medium text-foreground/95 hover:text-white transition-colors truncate"
                              >
                                {p.displayName}
                              </Link>
                            ) : (
                              <span className="text-[13px] sm:text-sm font-medium text-foreground/95 truncate">
                                {p.displayName}
                              </span>
                            )}

                            {leagueOrd && leagueOrd > 0 && (
                              <TooltipProvider delayDuration={200}>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span className="text-[11px] text-muted-foreground/75 cursor-help select-none">
                                      · <OrdinalText value={leagueOrd} /> league
                                      battle
                                      {overallOrd && overallOrd > 0 ? (
                                        <>
                                          , <OrdinalText value={overallOrd} />{" "}
                                          recorded
                                        </>
                                      ) : null}
                                    </span>
                                  </TooltipTrigger>
                                  <TooltipContent
                                    side="right"
                                    sideOffset={8}
                                    className="bg-neutral-900 border border-neutral-700 text-neutral-300 shadow-xl rounded-none text-[10px] font-medium px-2.5 py-1.5"
                                  >
                                    <p>
                                      Tryout matches are excluded from career
                                      battle counts.
                                    </p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            )}
                          </div>

                          {p.crews.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {p.crews.map((c) =>
                                c.slug ? (
                                  <Link
                                    key={c.id}
                                    href={`/crew/${c.slug}`}
                                    className="text-[10px] text-muted-foreground hover:text-foreground underline underline-offset-2 decoration-border"
                                  >
                                    {c.name}
                                  </Link>
                                ) : (
                                  <span
                                    key={c.id}
                                    className="text-[10px] text-muted-foreground"
                                  >
                                    {c.name}
                                  </span>
                                )
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {tIdx < battle.teams.length - 1 && (
                    <div className="text-[10px] font-medium italic lowercase text-muted-foreground/50 pl-1">
                      vs
                    </div>
                  )}
                </div>
              ))}
            </div>
          </IntelRow>
        )}

        {/* Date Held (UTC formatted, never created_at) */}
        {battle.heldDateDisplay && (
          <IntelRow label="Date Held">{battle.heldDateDisplay}</IntelRow>
        )}

        {event?.venueName && <IntelRow label="Venue">{event.venueName}</IntelRow>}
        {event?.address && <IntelRow label="Address">{event.address}</IntelRow>}
        {locationParts.length > 0 && (
          <IntelRow label="Location">{locationParts.join(", ")}</IntelRow>
        )}
        {event?.googleMapsUrl && (
          <IntelRow label="Directions">
            <a
              href={event.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-muted-foreground underline underline-offset-4 decoration-border hover:decoration-foreground transition-colors"
            >
              <span>Open in Google Maps</span>
              <ExternalLink aria-hidden="true" className="w-3 h-3" />
            </a>
          </IntelRow>
        )}

        {/* Format */}
        <IntelRow label="Format">
          {formatMatchFormat(battle.matchFormat || "1v1")}
          {battle.vocalFormat && (
            <span className="text-muted-foreground ml-1.5">
              ({formatMatchFormat(battle.vocalFormat)})
            </span>
          )}
        </IntelRow>

        {/* Host (FIXED: clickable /emcee/[slug]) */}
        {host && (
          <IntelRow label="Official Host">
            {host.slug ? (
              <Link
                href={`/emcee/${host.slug}`}
                data-testid="intel-host-link"
                className="hover:text-muted-foreground transition-colors font-medium underline underline-offset-4 decoration-border hover:decoration-foreground"
              >
                {host.name}
              </Link>
            ) : (
              <span>{host.name}</span>
            )}
          </IntelRow>
        )}

        {battle.primaryLanguage && (
          <IntelRow label="Language">{battle.primaryLanguage}</IntelRow>
        )}

        {/* Result (respects Spoiler toggle) */}
        <IntelRow label="Result">
          {!showResults && decision.isDecided ? (
            <span className="text-muted-foreground italic">
              Hidden (spoiler-safe mode)
            </span>
          ) : (
            <div className="font-bold text-foreground">
              {decision.winnerLabel || decision.headlineLabel}
              {decision.scoreLabel && (
                <span className="text-muted-foreground ml-1.5 font-mono font-semibold">
                  ({decision.scoreLabel} · {decision.badgeLabel})
                </span>
              )}
            </div>
          )}
        </IntelRow>

        {/* Judges Grouped (respects Spoiler toggle) */}
        {showResults &&
          battle.judges.length > 0 &&
          decision.teamBreakdowns
            .filter((tb) => tb.judges.length > 0)
            .map((tb) => (
              <IntelRow key={tb.teamSide} label={`Voted ${tb.teamLabel}`}>
                <div className="flex flex-col gap-2.5 mt-0.5">
                  {tb.judges.map((j) => (
                    <div key={j.id} className="flex items-center gap-3 min-w-0">
                      <div className="relative w-8 h-8 rounded-none overflow-hidden shrink-0 bg-card border border-border flex items-center justify-center">
                        {j.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={j.avatarUrl}
                            alt={j.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <SquareUser size={13} className="text-neutral-500" />
                        )}
                      </div>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        {j.slug ? (
                          <Link
                            href={`/emcee/${j.slug}`}
                            className="text-xs sm:text-sm font-medium text-foreground/95 hover:text-white transition-colors truncate"
                          >
                            {j.name}
                          </Link>
                        ) : (
                          <span className="text-xs sm:text-sm font-medium text-foreground/95 truncate">
                            {j.name}
                          </span>
                        )}
                        {(j.foughtCount > 0 || j.judgedCount > 0) && (
                          <span className="text-[11px] text-muted-foreground/80">
                            {j.isEmcee ? `${j.foughtCount} battles · ` : ""}
                            {j.judgedCount} judged
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </IntelRow>
            ))}

        {showResults && decision.drawJudges.length > 0 && (
          <IntelRow label="Voted Draw">
            <div className="flex flex-col gap-2 mt-0.5">
              {decision.drawJudges.map((j) =>
                j.slug ? (
                  <Link
                    key={j.id}
                    href={`/emcee/${j.slug}`}
                    className="text-xs sm:text-sm font-medium text-foreground/95 hover:text-white transition-colors w-fit"
                  >
                    {j.name}
                  </Link>
                ) : (
                  <span key={j.id} className="text-xs sm:text-sm font-medium">
                    {j.name}
                  </span>
                )
              )}
            </div>
          </IntelRow>
        )}

        {/* Video Releases */}
        {battle.videoParts.length > 0 && (
          <IntelRow label="Releases">
            <div className="flex flex-col gap-2.5 mt-1 sm:mt-0">
              {battle.videoParts.map((part, idx) => (
                <a
                  key={part.id || idx}
                  href={`https://youtube.com/watch?v=${part.youtubeId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 group w-fit max-w-full min-w-0"
                >
                  <div className="relative h-10 aspect-video rounded-none overflow-hidden shrink-0 bg-card border border-border group-hover:border-foreground/40 transition-colors">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://img.youtube.com/vi/${part.youtubeId}/mqdefault.jpg`}
                      alt={part.youtubeTitle || "Video"}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="font-medium text-[13px] sm:text-sm text-foreground/95 group-hover:text-white transition-colors truncate">
                      {battle.videoParts.length > 1 && (
                        <span className="text-muted-foreground mr-1.5 font-normal">
                          {part.partLabel || `Part ${part.partIndex}`}:
                        </span>
                      )}
                      {part.youtubeTitle || "Official Video Release"}
                    </div>

                    <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-muted-foreground/80 font-mono tabular-nums">
                      {part.viewCount > 0 && (
                        <span>{part.viewCount.toLocaleString()} views</span>
                      )}
                      {part.durationSeconds > 0 && (
                        <>
                          {part.viewCount > 0 && <span>·</span>}
                          <span>
                            {formatSecondsClock(part.durationSeconds)}
                          </span>
                        </>
                      )}
                      {part.publishedAt && (
                        <>
                          {(part.viewCount > 0 || part.durationSeconds > 0) && (
                            <span>·</span>
                          )}
                          <span>{formatDate(part.publishedAt)}</span>
                        </>
                      )}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </IntelRow>
        )}

        {/* Poster Credit */}
        {mainPosterCredit && (
          <IntelRow label="Poster Credit">
            {mainPosterSourceUrl ? (
              <a
                href={mainPosterSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-muted-foreground transition-colors"
              >
                <span>{mainPosterCredit}</span>
                <ExternalLink aria-hidden="true" className="w-3 h-3" />
              </a>
            ) : (
              <span>{mainPosterCredit}</span>
            )}
          </IntelRow>
        )}
      </div>
    </div>
  );
}
