"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Clock, Eye, EyeOff, Trophy } from "@/components/ui/icons";
import {
  DETAIL_MAIN_NO_BACKDROP_CLASS,
  DETAIL_MAIN_OFFSET_CLASS,
  DetailEyebrowOrganizers,
  DetailHeroHeader,
} from "@/components/detail";
import { cn, formatDate } from "@/lib/utils";
import {
  processTranscriptionWords,
  processYoutubeTranscriptionWords,
} from "@/lib/utils/transcription";
import { BattleBackdrop } from "./components/BattleBackdrop";
import {
  BattleDossierPanel,
  BattleMetaTags,
  BattlePosterFrame,
  BattlePrimaryActions,
} from "./components/BattleSidebar";
import { BattleTabs, type BattleTabItem } from "./components/BattleTabs";
import { OverviewTab } from "./components/OverviewTab";
import { WatchTab } from "./components/WatchTab";
import { PostersTab } from "./components/PostersTab";
import { IntelTab } from "./components/IntelTab";
import type { PlayerState } from "./components/types";
import { buildBattleSynopsis, isTournamentFinalsStage } from "./stats";
import type { BattlePagePayload } from "./types";

function CountdownTimer({
  targetDate,
  className,
}: {
  targetDate: string;
  className?: string;
}) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isOver: boolean;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0, isOver: false });

  useEffect(() => {
    const target = new Date(targetDate.replace(" ", "T")).getTime();
    if (Number.isNaN(target)) return;

    const calculateTimeLeft = () => {
      const difference = target - Date.now();
      if (difference <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isOver: true });
        return true;
      }

      setTimeLeft({
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((difference / 1000 / 60) % 60),
        seconds: Math.floor((difference / 1000) % 60),
        isOver: false,
      });
      return false;
    };

    calculateTimeLeft();
    const interval = setInterval(() => {
      if (calculateTimeLeft()) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [targetDate]);

  if (timeLeft.isOver) {
    return (
      <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
        Event Live / Pending Release
      </span>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 text-lg font-black font-mono tabular-nums select-none",
        className
      )}
    >
      <span>{timeLeft.days.toString().padStart(2, "0")}</span>
      <span className="text-[10px] font-bold mr-1 opacity-70">d</span>
      <span>{timeLeft.hours.toString().padStart(2, "0")}</span>
      <span className="text-[10px] font-bold mr-1 opacity-70">h</span>
      <span>{timeLeft.minutes.toString().padStart(2, "0")}</span>
      <span className="text-[10px] font-bold mr-1 opacity-70">m</span>
      <span>{timeLeft.seconds.toString().padStart(2, "0")}</span>
      <span className="text-[10px] font-bold opacity-70">s</span>
    </div>
  );
}

export function BattleContent({ data }: { data: BattlePagePayload }) {
  const { battle, watchVideoParts, processedLines } = data;

  const [activeTab, setActiveTab] = useState("overview");
  const [showResults, setShowResults] = useState(true);
  const [pendingSeekSeconds, setPendingSeekSeconds] = useState<number | null>(
    null
  );

  // WatchTab playback & transcript state
  const ytPlayerRef = useRef<{
    currentTime: number;
    play: () => void;
    pause: () => void;
    destroy?: () => void;
  } | null>(null);
  const [playerState, setPlayerState] = useState<PlayerState>({
    paused: true,
    currentTime: 0,
    duration: 0,
    muted: false,
    volume: 1,
    isBuffering: true,
  });
  const [showFeedback, setShowFeedback] = useState<"play" | "pause" | null>(
    null
  );
  const [isImmersionMode, setIsImmersionMode] = useState(false);
  const [isWordSyncEnabled, setIsWordSyncEnabled] = useState(false);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [isSwitching, setIsSwitching] = useState(false);
  const currentTimeRef = useRef(0);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setIsImmersionMode(true);
      setIsWordSyncEnabled(true);
    }
  }, []);

  const activeVideoPart =
    watchVideoParts[activeVideoIndex] || watchVideoParts[0] || null;
  const activeVideoRaw = activeVideoPart?.youtube_video;
  const activeVideo = Array.isArray(activeVideoRaw)
    ? activeVideoRaw[0]
    : activeVideoRaw;

  const currentProcessedLines = useMemo(() => {
    let lines =
      activeVideoIndex === 0 && Array.isArray(processedLines)
        ? processedLines
        : [];
    const rawYT = activeVideo?.youtube_video_transcriptions;
    const raw = Array.isArray(rawYT) ? rawYT[0] : rawYT;

    if (raw?.words && Array.isArray(raw.words) && lines.length === 0) {
      try {
        const wordsArr = raw.words as Array<{ isLineBreak?: unknown }>;
        const isYoutube = wordsArr.some((w) => w.isLineBreak !== undefined);
        const dynamicLines = isYoutube
          ? processYoutubeTranscriptionWords(wordsArr as never)
          : processTranscriptionWords(wordsArr as never);
        if (dynamicLines.length > 0) {
          lines = dynamicLines;
        }
      } catch (e) {
        console.error("Error processing dynamic transcription:", e);
      }
    }
    return lines;
  }, [activeVideoIndex, processedLines, activeVideo]);

  const activeLineIndex = useMemo(() => {
    if (currentProcessedLines.length === 0) return -1;
    const ms = playerState.currentTime * 1000;
    const typedLines = currentProcessedLines as Array<{
      start: number;
      end: number;
    }>;
    const exactIdx = typedLines.findIndex(
      (line) => ms >= line.start && ms <= line.end
    );
    if (exactIdx !== -1) return exactIdx;
    for (let i = typedLines.length - 1; i >= 0; i--) {
      if (ms > typedLines[i].end) return i;
    }
    return -1;
  }, [currentProcessedLines, playerState.currentTime]);

  const handleTimeUpdate = useCallback((time: number) => {
    currentTimeRef.current = time;
    setPlayerState((prev) => ({ ...prev, currentTime: time }));
  }, []);

  useEffect(() => {
    return () => {
      if (ytPlayerRef.current && typeof ytPlayerRef.current.destroy === "function") {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore teardown errors
        }
        ytPlayerRef.current = null;
      }
    };
  }, [activeTab, activeVideo?.youtube_id]);

  const tabs: BattleTabItem[] = useMemo(() => {
    return [
      { id: "overview", label: "Overview" },
      ...(battle.isUploaded ? [{ id: "watch", label: "Watch" }] : []),
      ...(battle.posters.length > 0
        ? [{ id: "posters", label: "Posters", count: battle.posters.length }]
        : []),
      { id: "intel", label: "Full Details" },
    ];
  }, [battle.isUploaded, battle.posters.length]);

  const handleJumpToVerdict = useCallback(() => {
    setActiveTab("overview");
    if (typeof window !== "undefined") {
      requestAnimationFrame(() => {
        const el = document.getElementById("battle-verdict");
        el?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }, []);

  const handleJumpToTimestamp = useCallback((seconds: number) => {
    setActiveVideoIndex(0);
    setPendingSeekSeconds(seconds);
    setActiveTab("watch");
  }, []);

  const handleConsumedPendingSeek = useCallback(() => {
    setPendingSeekSeconds(null);
  }, []);

  const matchupTitle = useMemo(() => {
    if (battle.teams.length === 0) {
      return <span>{battle.matchupLabel}</span>;
    }
    return (
      <>
        {battle.teams.map((team, tIdx) => (
          <Fragment key={tIdx}>
            {tIdx > 0 && (
              <>
                {" "}
                <span className="text-muted-foreground/60 font-medium italic lowercase">
                  vs
                </span>{" "}
              </>
            )}
            {team.map((p, pIdx) => (
              <Fragment key={p.id || pIdx}>
                {pIdx > 0 && (
                  <>
                    {" "}
                    <span className="text-muted-foreground/60 font-light">
                      /
                    </span>{" "}
                  </>
                )}
                <span className="whitespace-nowrap">{p.displayName}</span>
              </Fragment>
            ))}
          </Fragment>
        ))}
      </>
    );
  }, [battle.teams, battle.matchupLabel]);

  const synopsisText = useMemo(
    () => buildBattleSynopsis(battle, { includeOutcome: showResults }),
    [battle, showResults]
  );

  const spoilerToggleChunk = battle.decision.isDecided ? (
    <button
      type="button"
      data-testid="hero-toggle-spoilers-btn"
      onClick={() => setShowResults((prev) => !prev)}
      aria-pressed={!showResults}
      className={cn(
        "inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest transition-colors cursor-pointer",
        showResults
          ? "text-muted-foreground hover:text-foreground"
          : "text-amber-400 hover:text-amber-300"
      )}
    >
      {showResults ? (
        <>
          <EyeOff aria-hidden="true" className="w-3 h-3" />
          <span>Hide Spoilers</span>
        </>
      ) : (
        <>
          <Eye aria-hidden="true" className="w-3 h-3" />
          <span>Show Results</span>
        </>
      )}
    </button>
  ) : null;

  const upcomingBannerChunk =
    battle.isUpcoming && battle.heldDate ? (
      <div
        data-testid="battle-upcoming-banner"
        className="mb-6 border border-amber-500/35 bg-amber-500/[0.06] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-none"
      >
        <div className="flex items-center gap-3 min-w-0">
          <Clock
            aria-hidden="true"
            className="w-4 h-4 text-amber-400 shrink-0"
          />
          <div className="min-w-0">
            <span className="block text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">
              Upcoming Matchup
            </span>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              Scheduled for {formatDate(battle.heldDate, { month: "long" })}
              {battle.event?.venueName ? ` · ${battle.event.venueName}` : ""}
            </p>
          </div>
        </div>
        <CountdownTimer
          targetDate={battle.heldDate}
          className="text-amber-300 shrink-0"
        />
      </div>
    ) : null;

  const tabsAreaChunk = (
    <>
      <BattleTabs tabs={tabs} activeTab={activeTab} changeTab={setActiveTab} />
      <div className="transition-all duration-300 ease-in-out">
        {activeTab === "overview" && (
          <OverviewTab
            battle={battle}
            showResults={showResults}
            onToggleResults={() => setShowResults((prev) => !prev)}
            onJumpToTimestamp={handleJumpToTimestamp}
          />
        )}

        {activeTab === "watch" && (
          <WatchTab
            battle={battle}
            activeVideo={activeVideo}
            videoParts={watchVideoParts}
            activeVideoIndex={activeVideoIndex}
            setActiveVideoIndex={setActiveVideoIndex}
            ytPlayerRef={ytPlayerRef}
            playerState={playerState}
            handleTimeUpdate={handleTimeUpdate}
            showFeedback={showFeedback}
            setShowFeedback={setShowFeedback}
            isImmersionMode={isImmersionMode}
            setIsImmersionMode={setIsImmersionMode}
            isWordSyncEnabled={isWordSyncEnabled}
            setIsWordSyncEnabled={setIsWordSyncEnabled}
            currentProcessedLines={currentProcessedLines}
            activeLineIndex={activeLineIndex}
            feedRef={feedRef}
            isSwitching={isSwitching}
            setIsSwitching={setIsSwitching}
            pendingSeekSeconds={pendingSeekSeconds}
            onConsumedPendingSeek={handleConsumedPendingSeek}
          />
        )}

        {activeTab === "posters" && (
          <PostersTab
            posters={battle.posters}
            matchupLabel={battle.matchupLabel}
          />
        )}

        {activeTab === "intel" && (
          <IntelTab battle={battle} showResults={showResults} />
        )}
      </div>
    </>
  );

  const isWatchMode = activeTab === "watch";

  const battleEyebrow = (
    <DetailEyebrowOrganizers
      organizers={battle.organizers}
      suffix={battle.division?.name}
      fallbackText="Independent"
    />
  );

  const battleContextLine =
    battle.event || battle.tournament ? (
      <>
        {battle.event && (
          <Link
            href={`/event/${battle.event.slug}`}
            className="text-foreground/85 hover:text-white transition-colors"
          >
            {battle.event.eventName}
          </Link>
        )}
        {battle.event && battle.tournament && (
          <span aria-hidden="true" className="text-muted-foreground/45">
            ·
          </span>
        )}
        {battle.tournament && (
          <Link
            href={`/tournament/${battle.tournament.slug}`}
            className={cn(
              "inline-flex items-center gap-1 font-medium transition-colors",
              isTournamentFinalsStage(battle.tournament.stage)
                ? "text-amber-400/90 hover:text-amber-300"
                : "text-purple-300/90 hover:text-purple-200"
            )}
          >
            <Trophy solid aria-hidden="true" className="w-3 h-3 shrink-0" />
            <span>
              {battle.tournament.name}
              {battle.tournament.stage ? ` · ${battle.tournament.stage}` : ""}
            </span>
          </Link>
        )}
      </>
    ) : null;

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background">
      <BattleBackdrop
        heroThumbnail={battle.heroThumbnail}
        heroThumbnailFallback={battle.heroThumbnailFallback}
        isWatchMode={isWatchMode}
      />

      <main
        className={cn(
          "w-full max-w-7xl mx-auto px-4 sm:px-8 relative z-10 pb-16 transition-all duration-300",
          battle.heroThumbnail
            ? DETAIL_MAIN_OFFSET_CLASS
            : DETAIL_MAIN_NO_BACKDROP_CLASS
        )}
      >
        {/* Mobile Layout */}
        <div className="flex flex-col md:hidden relative z-20">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0 flex flex-col gap-2">
              {battleEyebrow}

              <div>
                <h1 className="text-[22px] font-black text-foreground tracking-tighter drop-shadow-md leading-[1.15]">
                  {matchupTitle}
                </h1>
                {(battle.year || battle.event) && (
                  <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
                    {battle.year && (
                      <span className="tabular-nums font-medium">
                        {battle.year}
                      </span>
                    )}
                    {battle.year && battle.event && (
                      <span aria-hidden="true" className="text-muted-foreground/45">
                        ·
                      </span>
                    )}
                    {battle.event && (
                      <Link
                        href={`/event/${battle.event.slug}`}
                        className="text-foreground/85 hover:text-white truncate transition-colors"
                      >
                        {battle.event.eventName}
                      </Link>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-0.5">
                <BattlePrimaryActions
                  battle={battle}
                  onWatch={() => setActiveTab("watch")}
                  compact
                />
                {spoilerToggleChunk}
              </div>
            </div>

            <div className="w-[100px] shrink-0 z-20">
              <BattlePosterFrame battle={battle} />
            </div>
          </div>

          {!isWatchMode && (
            <>
              <p
                data-testid="battle-hero-synopsis-mobile"
                className="mt-5 text-[13px] text-muted-foreground/90 leading-relaxed"
              >
                {synopsisText}
              </p>
              <div className="mt-4">{upcomingBannerChunk}</div>
            </>
          )}

          <div className="mt-5 -mx-4 sm:-mx-8">{tabsAreaChunk}</div>

          {!isWatchMode && (
            <div className="mt-8 border-t border-border/40 pt-6 flex flex-col gap-3">
              <BattleDossierPanel
                battle={battle}
                showResults={showResults}
                onJumpToVerdict={handleJumpToVerdict}
              />
              <BattleMetaTags battle={battle} />
            </div>
          )}
        </div>

        {/* Desktop 2-Column Editorial Layout (matching /emcee/[slug] & /event/[slug]) */}
        <div className="hidden md:flex flex-row gap-6 lg:gap-8">
          {!isWatchMode && (
            <aside
              data-testid="battle-desktop-sidebar"
              className="w-[230px] shrink-0 flex flex-col md:sticky md:top-24 self-start animate-in fade-in duration-300"
            >
              <BattlePosterFrame battle={battle} />
              <BattleDossierPanel
                battle={battle}
                showResults={showResults}
                onJumpToVerdict={handleJumpToVerdict}
                className="mt-3"
              />
              <BattleMetaTags battle={battle} className="mt-3" />
              <BattlePrimaryActions
                battle={battle}
                onWatch={() => setActiveTab("watch")}
                className="mt-3"
              />
            </aside>
          )}

          <div className="flex-1 min-w-0 flex flex-col z-10">
            <DetailHeroHeader
              eyebrow={battleEyebrow}
              title={matchupTitle}
              temporal={battle.year}
              temporalTestId="battle-hero-year"
              context={battleContextLine}
              className={isWatchMode ? "mb-5" : "mb-4"}
            />

            {!isWatchMode && (
              <div className="mb-7 flex flex-wrap items-baseline justify-between gap-3 max-w-3xl">
                <p
                  data-testid="battle-hero-synopsis"
                  className="text-sm lg:text-[15px] text-muted-foreground leading-relaxed flex-1 min-w-[260px]"
                >
                  {synopsisText}
                </p>
                {spoilerToggleChunk}
              </div>
            )}

            {!isWatchMode && upcomingBannerChunk}

            {tabsAreaChunk}
          </div>
        </div>
      </main>
    </div>
  );
}
