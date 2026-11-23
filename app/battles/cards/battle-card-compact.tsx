"use client";

import Link from "next/link";
import Image from "next/image";
import { cn, formatDate } from "@/lib/utils";
import { Trophy, Flame, Activity, Gavel, PlayIcon } from "@/components/ui/icons";
import { MarqueeText } from "@/components/ui/marquee-text";
import { ContenderMatchupFallback, formatViews, groupParticipantsByTeam } from "./battle-card-shared";

export function BattleCardCompact({
  battle,
  participantsWithLabels,
  useCoverImage = false
}: {
  battle: any;
  participantsWithLabels: any;
  useCoverImage?: boolean;
}) {
  const effectiveParticipants =
    (participantsWithLabels && participantsWithLabels.length > 0)
      ? participantsWithLabels
      : (battle.participants || []);

  const hasVideo = !!battle.youtubeId || (
    typeof battle.thumbnailUrl === "string" &&
    (battle.thumbnailUrl.includes("img.youtube.com") || battle.thumbnailUrl.includes("i.ytimg.com"))
  );
  const isCustomCover = useCoverImage && !!battle.coverImageUrl;

  // In compact view, do not use the poster by default when there is no video yet.
  // Instead, leave displayThumbnail null so ContenderMatchupFallback (split avatar) renders.
  const displayThumbnail = isCustomCover
    ? battle.coverImageUrl
    : (hasVideo ? battle.thumbnailUrl : null);

  const titleContent = (() => {
    const teamMap = groupParticipantsByTeam(effectiveParticipants);
    const teams = Object.values(teamMap);
    if (teams.length < 2) {
      return battle.title;
    }
    return teams.map((team: any[], tIdx: number) => (
      <span key={tIdx}>
        {tIdx > 0 && (
          <>
            {" "}
            <span className="text-[10px] font-black uppercase text-neutral-400 px-1 italic opacity-80">vs</span>
            {" "}
          </>
        )}
        {team.map((p: any, pIdx: number) => (
          <span key={pIdx}>
            {pIdx > 0 && (
              <>
                <span className="text-[10px] font-black uppercase text-neutral-400 px-1 italic opacity-80">/</span>
                <wbr />
              </>
            )}
            {p.billedAs || p.billed_as || p.emceeName || p.emcee_name || ""}
            {(p.isUnofficial || p.is_unofficial) && (
              <span className="text-neutral-400 font-bold tracking-widest uppercase text-[0.6em] ml-1 align-middle border border-neutral-700 rounded-none px-1 py-0.5 bg-black/60">
                Unofficial
              </span>
            )}
          </span>
        ))}
      </span>
    ));
  })();

  return (
    <Link href={`/battle/${battle.slug}`} className="block group h-full">
      <article className="group relative h-full flex flex-col bg-black border border-neutral-900 rounded-none overflow-hidden transition-all duration-300 hover:border-neutral-700 transform-gpu">
        {/* Thumbnail with Compact Dark Gradient Overlay */}
        <figure className="relative aspect-video w-full overflow-hidden bg-neutral-950 m-0">
          {displayThumbnail ? (
            <Image
              src={displayThumbnail}
              alt={battle.title}
              fill
              className={cn(
                "absolute inset-0 w-full h-full transition-all duration-300 ease-out group-hover:opacity-90 grayscale-[0.3] group-hover:grayscale-0",
                battle.isPoster || isCustomCover
                  ? "object-cover scale-100"
                  : "object-cover scale-[1.15] group-hover:scale-[1.22]"
              )}
            />
          ) : (
            <ContenderMatchupFallback participantsWithLabels={effectiveParticipants} title={battle.title} compact />
          )}

          {/* Compact Subtle Dark Gradient Overlay */}
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black via-black/60 to-transparent pointer-events-none z-10" />

          {/* Title & Metadata Overlay inside the gradient */}
          <div className="absolute bottom-2 left-2.5 right-2.5 z-20 flex flex-col gap-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs sm:text-sm font-extrabold leading-tight text-white group-hover:text-neutral-200 transition-colors flex-1 overflow-hidden">
                <MarqueeText
                  className="w-full"
                  separator={<span className="text-[10px] font-black uppercase text-neutral-400 italic opacity-80">vs</span>}
                >
                  {titleContent}
                </MarqueeText>
              </h2>

              {/* Battle Class Icon Badge */}
              <div
                className={cn(
                  "p-1 rounded-none bg-black/70 border border-neutral-800 backdrop-blur-md shrink-0",
                  battle.battleClass === "tournament"
                    ? "text-purple-400"
                    : battle.battleClass === "promo"
                      ? "text-violet-400"
                      : battle.battleClass === "tryout"
                        ? "text-amber-400"
                        : "text-emerald-400"
                )}
                title={battle.battleClass === "non_tournament_judged" ? "Judged" : battle.battleClass ? battle.battleClass.replace(/_/g, " ") : "Judged"}
              >
                {battle.battleClass === "tournament" ? <Trophy className="w-3 h-3" /> :
                  battle.battleClass === "promo" ? <Flame className="w-3 h-3" /> :
                    battle.battleClass === "tryout" ? <Activity className="w-3 h-3" /> :
                      <Gavel className="w-3 h-3" />}
              </div>
            </div>

            {/* Metadata (Views & Date) Directly Under Title */}
            {(() => {
              const isUpcoming = battle.eventDate && new Date(battle.eventDate).getTime() > Date.now();
              const isUnreleased = !battle.youtubeId;

              if (isUpcoming) {
                return (
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                    <span>Upcoming</span>
                    {battle.eventDate && (
                      <>
                        <div className="w-1 h-1 rounded-none bg-amber-400 shrink-0" />
                        <span>{formatDate(battle.eventDate)}</span>
                      </>
                    )}
                  </div>
                );
              }

              if (isUnreleased) {
                return (
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                    <span>Unreleased</span>
                    {(battle.eventDate || battle.yearInt) && (
                      <>
                        <div className="w-1 h-1 rounded-none bg-neutral-500 shrink-0" />
                        <span>{battle.eventDate ? formatDate(battle.eventDate) : battle.yearInt}</span>
                      </>
                    )}
                  </div>
                );
              }

              return (
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                  {battle.viewCount > 0 && (
                    <span>{formatViews(battle.viewCount)} views</span>
                  )}
                  {battle.viewCount > 0 && (battle.youtubePublishedAt || battle.eventDate || battle.yearInt) && (
                    <div className="w-1 h-1 rounded-none bg-neutral-400 shrink-0" />
                  )}
                  {battle.youtubePublishedAt ? (
                    <span>{formatDate(battle.youtubePublishedAt)}</span>
                  ) : battle.eventDate ? (
                    <span>{formatDate(battle.eventDate)}</span>
                  ) : battle.yearInt ? (
                    <span>{battle.yearInt}</span>
                  ) : null}
                </div>
              );
            })()}
          </div>
        </figure>
      </article>
    </Link>
  );
}
