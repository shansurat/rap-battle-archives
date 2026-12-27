"use client";

import { memo } from "react";
import Link from "next/link";
import Image from "next/image";

import { cn, formatDate, formatMatchFormat } from "@/lib/utils";
import { SquarePlay, Gavel, AlignLeft, LayoutGrid, PlayIcon } from "@/components/ui/icons";
import { motion, AnimatePresence } from "framer-motion";
import { useBattleView } from "../battle-view-context";
import { MarqueeText } from "@/components/ui/marquee-text";
import { FallbackAvatar, OpponentSplitCollage, formatViews, groupParticipantsByTeam } from "./battle-card-shared";
import { formatOrganizersLabel } from "@/lib/utils/event-organizers";

const BattleCardInner = memo(function BattleCardInner({
  battle,
  participantsWithLabels,
  isExpanded,
  onToggle,
  useCoverImage = false
}: {
  battle: any;
  participantsWithLabels: any;
  isExpanded: boolean;
  onToggle: (view: "detailed" | "logo") => void;
  useCoverImage?: boolean;
}) {
  const view = isExpanded ? "detailed" : "logo";
  const battleOrganizers: Array<{ id?: string; name: string; logo?: string | null }> =
    Array.isArray(battle.organizations) && battle.organizations.length > 0
      ? battle.organizations
      : battle.organizationName
        ? [{ name: battle.organizationName, logo: battle.organizationLogo || null }]
        : [];
  const orgDisplayLabel =
    battleOrganizers.length > 1
      ? formatOrganizersLabel(battleOrganizers)
      : battleOrganizers[0]?.name || battle.organizationName || "";
  const displayThumbnail = (useCoverImage && battle.coverImageUrl)
    ? battle.coverImageUrl
    : battle.thumbnailUrl;
  const isCustomCover = useCoverImage && !!battle.coverImageUrl;

  const titleContent = (() => {
    const teamMap = groupParticipantsByTeam(participantsWithLabels);
    const teams = Object.values(teamMap);
    if (teams.length < 2) {
      return battle.title;
    }
    return teams.map((team: any[], tIdx: number) => (
      <span key={tIdx}>
        {tIdx > 0 && (
          <>
            {" "}
            <span className="text-[12px] font-black uppercase tracking-normal text-neutral-500 px-1.5 italic opacity-60">vs</span>
            {" "}
          </>
        )}
        {team.map((p: any, pIdx: number) => (
          <span key={pIdx}>
            {pIdx > 0 && (
              <>
                <span className="text-[12px] font-black uppercase tracking-normal text-neutral-500 px-1.5 italic opacity-60">/</span>
                <wbr />
              </>
            )}
            <span className={cn((p.isUnofficial || p.is_unofficial) && "text-neutral-400")}>
              {p.billedAs || p.billed_as || p.emceeName || p.emcee_name || ""}
              {(p.isUnofficial || p.is_unofficial) && (
                <span className="text-neutral-500 font-bold tracking-widest uppercase text-[0.6em] ml-1.5 align-middle border border-neutral-800 rounded-none px-1 py-0.5 bg-neutral-900">
                  Unofficial
                </span>
              )}
            </span>
          </span>
        ))}
      </span>
    ));
  })();

  return (
    <Link href={`/battle/${battle.slug}`} className="block group h-full">
      <article
        className={cn(
          "group relative h-full flex flex-col bg-black border rounded-none transition-all duration-300 transform-gpu overflow-hidden",
          battle.battleClass === "tournament"
            ? "border-purple-500/40 hover:border-purple-400/80"
            : "border-neutral-950",
          isExpanded ? "shadow-2xl h-auto" : "min-h-[150px] max-h-[360px]"
        )}
      >
        <figure className="relative aspect-video w-full overflow-hidden m-0">
          {displayThumbnail ? (
            <Image
              src={displayThumbnail}
              alt={battle.title}
              fill
              className={cn(
                "absolute inset-0 w-full h-full transition-all duration-300 ease-out group-hover:opacity-80 grayscale-[0.5] group-hover:grayscale-0",
                battle.isPoster || isCustomCover
                  ? "object-cover scale-100"
                  : "object-cover scale-[1.2] group-hover:scale-[1.3]"
              )}
            />
          ) : (
            <OpponentSplitCollage participantsWithLabels={participantsWithLabels} title={battle.title} />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent pointer-events-none" />
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggle(isExpanded ? "logo" : "detailed");
            }}
            className="absolute top-2 right-2 z-20 p-1.5 rounded-sm transition-all duration-300 opacity-0 group-hover:opacity-100"
            title={isExpanded ? "Show logos only" : "Show detailed list"}
          >
            {isExpanded ? <LayoutGrid className="w-4 h-4 text-white" /> : <AlignLeft className="w-4 h-4 text-white" />}
          </button>
        </figure>

        <div className="flex flex-col flex-1 p-3 gap-3 pt-0 -mt-8 z-10">
          <div className="space-y-1 pt-1.5">
            <div className="flex w-full">
              <h2 className="text-xl font-black tracking-normal text-white w-full leading-[25px]">
                <div className={cn("w-full overflow-hidden", isExpanded ? "hidden" : "block")}>
                  <MarqueeText
                    className="w-full"
                    separator={<span className="text-[12px] font-black uppercase tracking-normal text-neutral-500 italic opacity-60">vs</span>}
                  >
                    {titleContent}
                  </MarqueeText>
                </div>
                <div className={cn("w-full whitespace-normal", isExpanded ? "block" : "hidden")}>
                  {titleContent}
                </div>
              </h2>
            </div>
            <div className="flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.15em] text-neutral-500">
              {battle.viewCount > 0 && (
                <div className="flex items-center gap-1">
                  <PlayIcon variant="lineal" className="w-3 h-3 text-neutral-700" />
                  <span>{formatViews(battle.viewCount)}</span>
                </div>
              )}
              {battle.viewCount > 0 && (battle.eventDate || battle.yearInt) && (
                <div className="h-1 w-1 rounded-none bg-neutral-800" />
              )}
              {battle.eventDate ? (
                <span>{formatDate(battle.eventDate)}</span>
              ) : battle.yearInt ? (
                <span>{battle.yearInt}</span>
              ) : null}
            </div>
          </div>

          <motion.div
            initial={false}
            animate={{ height: view === "logo" ? 52 : "auto" }}
            transition={{ duration: view === "logo" ? 0 : 0.5, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="min-h-0">
              <motion.div layout className={cn("flex", view === "logo" ? "flex-row items-center gap-2" : "flex-col items-start gap-3")}>
                {battleOrganizers.length > 0 && (
                  <motion.div layout="position" className={cn("flex items-center", view === "logo" ? "gap-0" : "gap-3 text-neutral-400")} title={view === "logo" ? orgDisplayLabel : undefined}>
                    {battleOrganizers.length === 1 ? (
                      <motion.div layout="position" className="shrink-0 w-12 h-12 relative overflow-hidden rounded-none">
                        {battleOrganizers[0].logo ? (
                          <Image src={battleOrganizers[0].logo} alt={orgDisplayLabel} fill className="w-full h-full rounded-none object-cover bg-neutral-900 border border-neutral-800" />
                        ) : (
                          <FallbackAvatar name={orgDisplayLabel} className="w-full h-full text-base" />
                        )}
                      </motion.div>
                    ) : (
                      <motion.div layout="position" className="shrink-0 h-12 flex items-center -space-x-3">
                        {battleOrganizers.slice(0, 3).map((org, idx) => (
                          <div
                            key={org.id || org.name || idx}
                            style={{ zIndex: 10 - idx }}
                            className="w-11 h-11 relative overflow-hidden rounded-none border border-neutral-800 bg-neutral-900"
                          >
                            {org.logo ? (
                              <Image src={org.logo} alt={org.name} fill className="w-full h-full rounded-none object-cover" />
                            ) : (
                              <FallbackAvatar name={org.name} className="w-full h-full text-xs" />
                            )}
                          </div>
                        ))}
                      </motion.div>
                    )}
                    <motion.div
                      layout="position"
                      initial={false}
                      animate={{
                        width: view === "logo" ? 0 : "auto",
                        opacity: view === "logo" ? 0 : 1
                      }}
                      className="overflow-hidden whitespace-nowrap"
                    >
                      <span className="text-xs font-semibold truncate leading-none">{orgDisplayLabel}</span>
                    </motion.div>
                  </motion.div>
                )}

                {battle.tournamentName && (
                  <motion.div layout="position" className={cn("flex items-center", view === "logo" ? "gap-0" : "gap-3 text-neutral-400")} title={view === "logo" ? battle.tournamentName : undefined}>
                    <motion.div layout="position" className="shrink-0 w-12 h-12 relative overflow-hidden rounded-none">
                      {battle.tournamentLogo ? (
                        <Image src={battle.tournamentLogo} alt={battle.tournamentName} fill className="w-full h-full rounded-none object-cover bg-neutral-900 border border-neutral-800" />
                      ) : (
                        <FallbackAvatar name={battle.tournamentName} className="w-full h-full text-base" />
                      )}
                    </motion.div>
                    <motion.div
                      layout="position"
                      initial={false}
                      animate={{
                        width: view === "logo" ? 0 : "auto",
                        opacity: view === "logo" ? 0 : 1
                      }}
                      className="overflow-hidden whitespace-nowrap"
                    >
                      <div className="flex flex-col gap-1 justify-center">
                        <span className="text-xs font-semibold truncate leading-none">{battle.tournamentName}</span>
                        <span className="text-[10px] font-medium text-neutral-500 truncate leading-none uppercase tracking-wide">
                          {battle.tournamentStage || "Pending"}
                        </span>
                      </div>
                    </motion.div>
                  </motion.div>
                )}

                {battle.eventName && (
                  <motion.div layout="position" className={cn("flex items-center", view === "logo" ? "gap-0" : "gap-3 text-neutral-400")} title={view === "logo" ? battle.eventName : undefined}>
                    <motion.div layout="position" className="shrink-0 w-12 h-12 relative overflow-hidden rounded-none">
                      {battle.eventLogo ? (
                        <Image src={battle.eventLogo} alt={battle.eventName} fill className="w-full h-full rounded-none object-cover bg-neutral-900 border border-neutral-800" />
                      ) : (
                        <FallbackAvatar name={battle.eventName} className="w-full h-full text-base" />
                      )}
                    </motion.div>
                    <motion.div
                      layout="position"
                      initial={false}
                      animate={{
                        width: view === "logo" ? 0 : "auto",
                        opacity: view === "logo" ? 0 : 1
                      }}
                      className="overflow-hidden whitespace-nowrap"
                    >
                      <div className="flex flex-col gap-1 justify-center">
                        <span className="text-xs font-semibold truncate leading-none">{battle.eventName}</span>
                        {(battle.eventVenue || battle.eventCity) && (
                          <span className="text-[10px] font-medium text-neutral-500 truncate leading-none uppercase tracking-wide">
                            {battle.eventVenue ? battle.eventVenue : battle.eventCity}
                          </span>
                        )}
                      </div>
                    </motion.div>
                  </motion.div>
                )}

                <motion.div
                  layout="position"
                  initial={false}
                  animate={{
                    height: (!battle.youtubePublishedAt || view === "logo") ? 0 : "auto",
                    opacity: view === "logo" ? 0 : 1,
                    marginTop: view === "logo" ? 0 : 4
                  }}
                  className="overflow-hidden whitespace-nowrap"
                >
                  <div className="flex items-center gap-3 text-neutral-400">
                    <SquarePlay className="w-3.5 h-3.5 text-neutral-700 flex-shrink-0" />
                    <span className="truncate text-xs font-semibold leading-none">Published at {battle.youtubePublishedAt ? formatDate(battle.youtubePublishedAt) : ""}</span>
                  </div>
                </motion.div>
              </motion.div>
            </div>
          </motion.div>
          <AnimatePresence>
            {isExpanded && (
              <motion.div
                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                animate={{
                  opacity: 1,
                  height: "auto",
                  marginTop: "auto",
                  transition: { delay: 0.5, duration: 0.3, ease: "easeOut" }
                }}
                exit={{ opacity: 0, height: 0, marginTop: 0, transition: { duration: 0 } }}
                className="flex items-center gap-2 overflow-hidden pt-2"
              >
                <div
                  className={cn(
                    "flex items-center gap-1.5 rounded-none border px-2 py-1 text-[9px] font-black uppercase tracking-[0.15em] leading-none",
                    battle.battleClass === "tournament"
                      ? "bg-purple-500/10 text-purple-300 border-purple-500/25"
                      : battle.battleClass === "promo"
                        ? "bg-violet-500/10 text-violet-300 border-violet-500/20"
                        : battle.battleClass === "tryout"
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          : "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"
                  )}
                >
                  <span>{battle.battleClass === "non_tournament_judged" ? "Judged" : battle.battleClass ? battle.battleClass.replace(/_/g, " ") : "Judged"}</span>
                  {battle.judgeCount > 0 && (
                    <>
                      <span className="opacity-40">•</span>
                      <span className="flex items-center gap-1">
                        <Gavel className="w-2.5 h-2.5" />
                        {battle.judgeCount}
                      </span>
                    </>
                  )}
                </div>
                {battle.battleFormat && (
                  <span className="rounded-none border border-neutral-800 bg-neutral-900/50 px-2 py-1 text-[9px] font-black uppercase tracking-[0.15em] leading-none text-neutral-500">
                    {formatMatchFormat(battle.battleFormat)}
                  </span>
                )}

              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </article>
    </Link>
  );
}, (prev, next) => {
  return prev.isExpanded === next.isExpanded && prev.battle.id === next.battle.id && prev.useCoverImage === next.useCoverImage;
});

export function BattleCard({ battle, participantsWithLabels, useCoverImage }: { battle: any, participantsWithLabels: any, useCoverImage?: boolean }) {
  const { expandedId, setExpandedId } = useBattleView();
  const isExpanded = expandedId === battle.id;

  const handleToggle = (newView: "detailed" | "logo") => {
    if (newView === "detailed") setExpandedId(battle.id);
    else setExpandedId(null);
  };

  return (
    <div key={battle.id} className="relative block break-inside-avoid">
      {isExpanded && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-40 transition-opacity"
          onClick={() => setExpandedId(null)}
          aria-hidden="true"
        />
      )}
      {isExpanded && (
        <div className="opacity-0 pointer-events-none select-none" aria-hidden="true">
          <BattleCardInner
            battle={battle}
            participantsWithLabels={participantsWithLabels}
            isExpanded={false}
            onToggle={() => { }}
            useCoverImage={useCoverImage}
          />
        </div>
      )}
      <div className={cn(isExpanded ? "absolute top-0 left-0 w-full z-50 shadow-[0_0_50px_rgba(0,0,0,0.8)] transition-all duration-300 origin-top" : "h-full")}>
        <BattleCardInner
          battle={battle}
          participantsWithLabels={participantsWithLabels}
          isExpanded={isExpanded}
          onToggle={handleToggle}
          useCoverImage={useCoverImage}
        />
      </div>
    </div>
  );
}
