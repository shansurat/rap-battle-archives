"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Calendar, Trophy, Eye, Shield, User, MapPin,
  Captions, Share2, Youtube, Info, ListChecks, ArrowRight,
  Play, Pause, Volume2, VolumeX, Maximize, RotateCcw, RotateCw,
  AudioLines
} from "lucide-react";
import { type MediaPlayerInstance } from "@vidstack/react";
import { cn } from "@/lib/utils";
import { ArchivePlayer } from "@/components/global/archive-player";

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatViews(count: number) {
  if (count >= 1000000) {
    return (count / 1000000).toFixed(1) + 'M Plays';
  }
  if (count >= 1000) {
    return (count / 1000).toFixed(1) + 'K Plays';
  }
  return count.toLocaleString() + ' Plays';
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function BattleContent({
  battle,
  teamList,
  judgments,
  transcriptions,
  rawTranscription,
  scoreDisplay,
  videoParts,
  primaryVideo,
  heroThumbnail,
  orgStats = { battles: 0, events: 0, tournaments: 0 }
}: any) {
  const playerRef = useRef<MediaPlayerInstance>(null);
  const [playerState, setPlayerState] = useState({
    paused: true,
    currentTime: 0,
    duration: 0,
    muted: false,
    volume: 1
  });
  const [showFeedback, setShowFeedback] = useState<'play' | 'pause' | null>(null);
  const [isImmersionMode, setIsImmersionMode] = useState(false);
  const [isWordSyncEnabled, setIsWordSyncEnabled] = useState(false);

  const handleTimeUpdate = (time: number) => {
    if (!playerRef.current) return;
    setPlayerState({
      currentTime: time,
      duration: playerRef.current.duration,
      paused: playerRef.current.paused,
      muted: playerRef.current.muted,
      volume: playerRef.current.volume
    });
  };

  const [activeTab, setActiveTab] = useState("intel");

  useEffect(() => {
    const saved = localStorage.getItem("battle_active_tab");
    if (saved) setActiveTab(saved);
  }, []);

  const changeTab = (tab: string) => {
    setActiveTab(tab);
    localStorage.setItem("battle_active_tab", tab);
  };
  const [isSticky, setIsSticky] = useState(false);
  const [isDraggingVolume, setIsDraggingVolume] = useState(false);
  const [isDraggingProgress, setIsDraggingProgress] = useState(false);
  const volumeSliderRef = useRef<HTMLDivElement>(null);
  const progressSliderRef = useRef<HTMLDivElement>(null);

  const handleVolumeChange = (e: React.MouseEvent | MouseEvent) => {
    if (!playerRef.current || !volumeSliderRef.current) return;
    const rect = volumeSliderRef.current.getBoundingClientRect();
    const x = (e as MouseEvent).clientX - rect.left;
    const vol = Math.max(0, Math.min(1, x / rect.width));
    playerRef.current.volume = vol;
    playerRef.current.muted = false;
  };

  const handleProgressChange = (e: React.MouseEvent | MouseEvent) => {
    if (!playerRef.current || !progressSliderRef.current) return;
    const rect = progressSliderRef.current.getBoundingClientRect();
    const x = (e as MouseEvent).clientX - rect.left;
    const percentage = x / rect.width;
    playerRef.current.currentTime = percentage * playerState.duration;
  };

  useEffect(() => {
    if (!isDraggingVolume) return;
    const onMouseMove = (e: MouseEvent) => handleVolumeChange(e);
    const onMouseUp = () => setIsDraggingVolume(false);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [isDraggingVolume]);

  useEffect(() => {
    if (!isDraggingProgress) return;
    const onMouseMove = (e: MouseEvent) => handleProgressChange(e);
    const onMouseUp = () => setIsDraggingProgress(false);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [isDraggingProgress]);

  const volumeSliderCallback = useCallback((node: HTMLDivElement | null) => {
    if (node) {
      // @ts-ignore
      volumeSliderRef.current = node;
      const handleWheel = (e: WheelEvent) => {
        if (!playerRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        const delta = e.deltaY > 0 ? -0.05 : 0.05;
        const newVol = Math.max(0, Math.min(1, playerRef.current.volume + delta));
        playerRef.current.volume = newVol;
        playerRef.current.muted = false;
      };
      node.addEventListener("wheel", handleWheel, { passive: false });
    }
  }, []);

  const getPhoneticSuffix = (str: string) => {
    const text = str.toLowerCase().replace(/[^a-z]/g, "");
    if (!text) return "";
    const vowels = ['a', 'e', 'i', 'o', 'u'];
    let lastVowelIndex = -1;
    for (let i = text.length - 1; i >= 0; i--) {
      if (vowels.includes(text[i])) {
        lastVowelIndex = i;
        break;
      }
    }
    if (lastVowelIndex === -1) return text.slice(-2);
    // Return suffix from last vowel (e.g., "battle" -> "le", "spit" -> "it")
    return text.slice(lastVowelIndex);
  };

  // Transcription Logic (Ported from Admin)
  const processedLines = useMemo(() => {
    const words = rawTranscription?.words;
    if (!words || !Array.isArray(words)) return [];

    const allLines: any[] = [];
    let currentLine: any[] = [];
    const speakerHistory: Record<string, number[]> = {};
    const rhymeHistory: Record<string, string[]> = {};
    
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const nextWord = words[i + 1];
      currentLine.push(word);

      const linkers = [
        'ng', 'sa', 'ang', 'mga', 'ay', 'at', 'ng', 'sa', 'ni', 'kay',
        'the', 'a', 'an', 'and', 'or', 'but', 'of', 'for', 'with', 'in', 'on', 'to'
      ];
      const wordText = word.text.trim().toLowerCase().replace(/[,.!?]$/, "");
      const isLinker = linkers.includes(wordText);

      const duration = (word.end - currentLine[0].start) / 1000;
      const wps = currentLine.length / (duration || 1);
      const isFastFlow = wps > 4.5;
      
      const gap = nextWord ? (nextWord.start - word.end) : 0;
      const isTerminalPunctuation = /[.!?]$/.test(word.text.trim());
      const isCommaPause = /[,]$/.test(word.text.trim()) && gap > 150;
      
      // Bar-Scheme Awareness: Track speaker rhythm
      const history = speakerHistory[word.speaker] || [];
      const avgBarDur = history.length > 0 ? history.reduce((a, b) => a + b, 0) / history.length : 0;
      const isApproachingSymmetry = avgBarDur > 0 && duration >= (avgBarDur * 0.85);
      const isSymmetrySplit = isApproachingSymmetry && gap > 120 && !isLinker;

      // Rhyme Detection: Check if current word rhymes with recent line endings
      const recentRhymes = rhymeHistory[word.speaker] || [];
      const currentSuffix = getPhoneticSuffix(word.text);
      const isRhymeMatch = currentSuffix.length >= 2 && recentRhymes.includes(currentSuffix);
      const isRhymeSplit = isRhymeMatch && currentLine.length >= 6 && gap > 100 && !isLinker;

      // Dynamic threshold: fast flows need tighter gap detection
      const breathThreshold = isFastFlow ? 180 : 350;
      const isBreathPause = gap > breathThreshold;
      
      const isTooLong = currentLine.length >= 10;
      const isWayTooLong = currentLine.length >= 14;
      
      // Eager split for dense flows: if we have 8+ words and a decent pause, take it
      const isEagerSplit = currentLine.length >= 8 && gap > 150 && !isLinker;

      const isShortLine = currentLine.length < 3;
      const isTinyGap = gap < 150;
      const isSpeakerChange = nextWord && nextWord.speaker !== word.speaker;

      const nextHasPunctuation = nextWord && /[.!?]$/.test(nextWord.text.trim());
      const shouldIncludeNext = nextHasPunctuation && currentLine.length < 12;

      let shouldSplit =
        isSpeakerChange ||
        (isTerminalPunctuation && !shouldIncludeNext) ||
        isCommaPause ||
        isBreathPause ||
        isSymmetrySplit ||
        isRhymeSplit ||
        isEagerSplit ||
        (isTooLong && !isLinker) ||
        isWayTooLong ||
        i === words.length - 1;

      if (isShortLine && isTinyGap && !isBreathPause && !isSpeakerChange && i !== words.length - 1) {
        shouldSplit = false;
      }

      if (shouldSplit) {
        const formattedWords = currentLine.map((w, idx) => {
          if (idx === 0) {
            return { ...w, text: w.text.charAt(0).toUpperCase() + w.text.slice(1) };
          }
          return w;
        });

        // Update speaker history for rhythm detection
        const lineDuration = (formattedWords[formattedWords.length - 1].end - formattedWords[0].start) / 1000;
        if (!speakerHistory[formattedWords[0].speaker]) speakerHistory[formattedWords[0].speaker] = [];
        speakerHistory[formattedWords[0].speaker].push(lineDuration);
        if (speakerHistory[formattedWords[0].speaker].length > 4) speakerHistory[formattedWords[0].speaker].shift();

        // Update rhyme history
        const lastWord = formattedWords[formattedWords.length - 1].text;
        const lastSuffix = getPhoneticSuffix(lastWord);
        if (lastSuffix.length >= 2) {
          if (!rhymeHistory[formattedWords[0].speaker]) rhymeHistory[formattedWords[0].speaker] = [];
          rhymeHistory[formattedWords[0].speaker].push(lastSuffix);
          if (rhymeHistory[formattedWords[0].speaker].length > 4) rhymeHistory[formattedWords[0].speaker].shift();
        }

        allLines.push({
          id: `line-${allLines.length}`,
          start: formattedWords[0].start,
          end: formattedWords[formattedWords.length - 1].end,
          text: formattedWords.map(w => w.text).join(" "),
          speaker: formattedWords[0].speaker,
          words: formattedWords,
          wordsCount: formattedWords.length,
          isFirstInUtterance: allLines.length === 0 || allLines[allLines.length - 1].speaker !== formattedWords[0].speaker
        });
        currentLine = [];
      }
    }

    const mergedLines: any[] = [];
    for (let i = 0; i < allLines.length; i++) {
      const current = allLines[i];
      const next = allLines[i + 1];

      if (
        next &&
        current.speaker === next.speaker &&
        (current.wordsCount + next.wordsCount) <= 10 &&
        (next.start - current.end) < 250
      ) {
        allLines[i + 1] = {
          ...next,
          start: current.start,
          text: current.text + (/[.!?]$/.test(current.text) ? " " : ", ") + next.text.charAt(0).toLowerCase() + next.text.slice(1),
          words: [...current.words, ...next.words],
          wordsCount: current.wordsCount + next.wordsCount,
          isFirstInUtterance: current.isFirstInUtterance
        };
      } else {
        mergedLines.push(current);
      }
    }

    return mergedLines;
  }, [rawTranscription]);

  const activeLineIndex = useMemo(() => {
    if (processedLines.length === 0) return -1;
    const ms = playerState.currentTime * 1000;
    return processedLines.findIndex((line: any) =>
      ms >= line.start && ms <= line.end
    );
  }, [processedLines, playerState.currentTime]);

  const feedRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (activeLineIndex !== -1 && feedRef.current) {
      const activeEl = feedRef.current.children[activeLineIndex] as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [activeLineIndex]);

  useEffect(() => {
    if (activeTab !== "watch") return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!playerRef.current) return;

      switch (e.key) {
        case "ArrowRight":
          e.preventDefault();
          playerRef.current.currentTime += 5;
          break;
        case "ArrowLeft":
          e.preventDefault();
          playerRef.current.currentTime -= 5;
          break;
        case " ":
          e.preventDefault();
          if (playerRef.current.paused) playerRef.current.play();
          else playerRef.current.pause();
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTab]);

  useEffect(() => {
    const handleScroll = () => {
      setIsSticky(window.scrollY > 450);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const tabs = [
    { id: "intel", label: "Intel", icon: Info },
    { id: "watch", label: "Watch", icon: Youtube },
    { id: "emcees", label: "Emcees", icon: User },
    { id: "lyrics", label: "Lyrics", icon: Captions },
    { id: "judgement", label: "Judgement", icon: ListChecks },
  ];

  return (
    <div className="flex flex-col min-h-screen">
      {/* Cinematic Hero Section (Integrated with Tabs) */}
      <header className="relative w-full overflow-hidden bg-zinc-950 pt-20 pb-0 md:pt-32 border-b border-zinc-900">
        {/* Background Atmosphere */}
        {heroThumbnail && (
          <div className="absolute inset-0 z-0">
            <img
              src={heroThumbnail}
              alt=""
              className="w-full h-full object-cover opacity-20 blur-3xl scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/80 to-transparent" />
          </div>
        )}

        <div className="container relative z-10 mx-auto max-w-7xl px-6 sm:px-8">
          <nav className="mb-12 md:mb-20">
            <Link
              href="/battles"
              className="group inline-flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.3em] text-zinc-600 hover:text-white transition-all"
            >
              <span className="text-sm group-hover:-translate-x-1 transition-transform">←</span>
              <span>Archive</span>
            </Link>
          </nav>

          <div className="flex flex-col items-center text-center">
            {/* Primary Status Badge */}
            {(battle.is_promo || battle.tournament) && (
              <div className="mb-8">
                <span className={cn(
                  "px-5 py-2 rounded-md text-[9px] font-black uppercase tracking-[0.2em] backdrop-blur-md border",
                  battle.is_promo ? "bg-red-600/10 text-red-500 border-red-500/20" : "bg-yellow-500/10 text-yellow-500 border-yellow-500/20"
                )}>
                  {battle.is_promo ? "Promo Battle" : (battle.tournament?.name || "Tournament")}
                </span>
              </div>
            )}

            {/* Dynamic Matchup Title */}
            <div className="relative mb-10">
              <h1 className="text-4xl md:text-7xl lg:text-8xl font-black tracking-tighter leading-[0.85] uppercase text-white max-w-5xl mx-auto drop-shadow-2xl">
                {teamList.map((team: any, idx: number) => (
                  <span key={idx} className="block lg:inline">
                    {idx > 0 && <span className="text-red-600 mx-4 lg:mx-8 block lg:inline-block">VS</span>}
                    <span className="inline-block transition-transform hover:scale-105 duration-500 cursor-default">
                      {team.map((p: any) => p.emcee?.stage_name).join(" & ")}
                    </span>
                  </span>
                ))}
              </h1>
            </div>

            {/* Context Subheader */}
            <div className="flex flex-wrap justify-center items-center gap-4 text-[10px] md:text-[11px] font-black uppercase tracking-[0.3em] text-zinc-500 mb-16 md:mb-24">
              {battle.event?.organization && (
                <Link
                  href={`/leagues/${battle.event.organization.slug}`}
                  className="hover:text-red-500 transition-colors"
                >
                  {battle.event.organization.name}
                </Link>
              )}
              {(battle.event?.organization && battle.event) && (
                <span className="text-zinc-800 font-normal select-none">//</span>
              )}
              {battle.event && (
                <span className="text-zinc-400">{battle.event.event_name}</span>
              )}
            </div>

            {/* Streamlined Metadata Bar */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 md:gap-12 w-full max-w-4xl p-8 rounded-t-lg border-x border-t border-zinc-800 bg-zinc-900/30 backdrop-blur-md">
              <div className="flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Broadcast Date</span>
                <span className="text-sm font-bold text-zinc-200">
                  {battle.effective_date ? formatDate(battle.effective_date) : (battle.event?.date ? formatDate(battle.event.date) : "TBA")}
                </span>
              </div>
              <div className="flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Total Views</span>
                <span className="text-sm font-bold text-zinc-200">{(battle.view_count || 0).toLocaleString()}</span>
              </div>
              <div className="flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Official Score</span>
                <span className={cn("text-sm font-bold", scoreDisplay ? "text-yellow-500" : "text-zinc-500")}>
                  {scoreDisplay || "Unjudged"}
                </span>
              </div>
              <div className="flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Lyrics Status</span>
                <div className="flex items-center gap-2">
                  <div className={cn("w-1.5 h-1.5 rounded-full", (transcriptions.length > 0 || rawTranscription) ? "bg-green-500 animate-pulse" : "bg-zinc-800")} />
                  <span className={cn("text-sm font-bold", (transcriptions.length > 0 || rawTranscription) ? "text-zinc-200" : "text-zinc-500")}>
                    {(transcriptions.length > 0 || rawTranscription) ? (transcriptions.length > 0 ? "Transcribed" : "AI Raw") : "Pending"}
                  </span>
                </div>
              </div>
              <div className="hidden lg:flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Vocal Style</span>
                <span className="text-sm font-bold text-zinc-200 truncate">{battle.vocal_format?.replace('_', ' ') || "A Cappella"}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Connected Tabs Navigation */}
      <div className="sticky top-[64px] z-50 bg-zinc-950/80 backdrop-blur-xl border-y border-zinc-900">
        <div className="container mx-auto max-w-7xl px-6 sm:px-8">
          <div className="flex items-center w-full">
            {/* Sticky Title (Shows only when sticky) */}
            <div className={cn(
              "flex items-center gap-4 transition-all duration-700 ease-in-out overflow-hidden shrink-0",
              isSticky ? "max-w-[400px] opacity-100" : "max-w-0 opacity-0"
            )}>
              <div className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center border border-zinc-800 shrink-0">
                <Shield className="w-4 h-4 text-zinc-600" />
              </div>
              <span className="text-xs font-black uppercase tracking-tighter text-white truncate max-w-[300px] whitespace-nowrap">
                {battle.name}
              </span>
            </div>

            {/* Left Spacer (Always grows) */}
            <div className="flex-1" />

            {/* Tabs List */}
            <div className="flex items-center shrink-0">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => changeTab(tab.id)}
                  className={cn(
                    "relative flex items-center gap-3 px-10 py-6 text-[10px] font-black uppercase tracking-[0.3em] transition-all",
                    activeTab === tab.id
                      ? "text-red-500"
                      : "text-zinc-600 hover:text-zinc-400"
                  )}
                >
                  <tab.icon className={cn("w-4 h-4", activeTab === tab.id ? "text-red-600" : "text-zinc-800")} />
                  <span className="hidden sm:inline">{tab.label}</span>
                  {activeTab === tab.id && (
                    <div className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-red-600 shadow-[0_0_20px_rgba(220,38,38,0.8)]" />
                  )}
                </button>
              ))}
            </div>

            {/* Right Spacer (Grows only when NOT sticky) */}
            <div className={cn(
              "transition-all duration-700 ease-in-out",
              isSticky ? "flex-[0.0001] opacity-0" : "flex-1 opacity-100"
            )} />
          </div>
        </div>
      </div>

      <main className="container mx-auto max-w-7xl px-6 sm:px-8 py-20 flex-1">
        {/* Tab Content */}
        <div className="transition-all duration-500 ease-in-out">

          {activeTab === "watch" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* Left Column: Video Entry */}
              <div className={cn(
                "space-y-16 transition-all duration-700 ease-in-out",
                !isImmersionMode ? "lg:col-span-8" : "lg:col-span-12"
              )}>
                <section className="space-y-8">
                  {primaryVideo ? (
                    <div className={cn(
                      "transition-all duration-700 ease-in-out",
                      !isImmersionMode ? "space-y-6" : "space-y-4"
                    )}>
                      <div className="relative group">
                        <div className="absolute -inset-1 bg-gradient-to-r from-red-600 to-zinc-800 rounded-lg blur opacity-10 group-hover:opacity-20 transition duration-1000"></div>
                        <div
                          className={cn(
                            "relative w-full bg-black rounded-lg overflow-hidden border border-zinc-800 shadow-2xl shadow-red-900/5 cursor-pointer transition-all duration-700 ease-in-out",
                            !isImmersionMode ? "aspect-video" : "aspect-[21/10] max-h-[50vh]"
                          )}
                          onClick={() => {
                            if (!playerRef.current) return;
                            if (playerRef.current.paused) {
                              playerRef.current.play();
                              setShowFeedback('play');
                            } else {
                              playerRef.current.pause();
                              setShowFeedback('pause');
                            }
                            setTimeout(() => setShowFeedback(null), 250);
                          }}
                        >
                          <ArchivePlayer
                            ref={playerRef}
                            youtubeId={primaryVideo.youtube_id}
                            title={battle.name}
                            className="w-full h-full"
                            showDefaultLayout={false}
                            onTimeUpdate={handleTimeUpdate}
                          />

                          {/* Rapid Feedback Overlay */}
                          {showFeedback && (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10 animate-in fade-in zoom-in animate-out fade-out zoom-out fill-mode-forwards duration-200">
                              <div className="w-20 h-20 rounded-full bg-black/40 backdrop-blur-sm border border-white/10 flex items-center justify-center">
                                {showFeedback === 'play' ? (
                                  <Play className="w-8 h-8 text-white fill-current translate-x-1" />
                                ) : (
                                  <Pause className="w-8 h-8 text-white fill-current" />
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Floating Transcription Line (Immersion Mode) */}
                      {isImmersionMode && (
                        <div className="flex flex-col items-center justify-center py-8 min-h-[120px] transition-all duration-500">
                          {activeLineIndex !== -1 ? (
                            <div className="text-xl font-mono font-bold tracking-tight text-center flex flex-wrap justify-center gap-x-[0.3em] animate-in fade-in slide-in-from-bottom-2 duration-300">
                              {processedLines[activeLineIndex].words.map((word: any, i: number) => {
                                const ms = playerState.currentTime * 1000;
                                const isWordActive = ms >= word.start;
                                return (
                                  <span
                                    key={i}
                                    className={cn(
                                      "transition-all duration-200",
                                      isWordSyncEnabled
                                        ? (isWordActive ? "text-white scale-105" : "text-zinc-600")
                                        : "text-inherit"
                                    )}
                                  >
                                    {word.text}
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="flex flex-col items-center gap-4 opacity-20">
                              <div className="flex gap-1">
                                <div className="w-1 h-1 rounded-full bg-zinc-500 animate-pulse" />
                                <div className="w-1 h-1 rounded-full bg-zinc-500 animate-pulse [animation-delay:0.2s]" />
                                <div className="w-1 h-1 rounded-full bg-zinc-500 animate-pulse [animation-delay:0.4s]" />
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Custom Console Deck */}
                      <div className="bg-zinc-950 border border-zinc-900 rounded-xl p-6 shadow-2xl space-y-6">
                        {/* Progress Bar */}
                        <div
                          ref={progressSliderRef}
                          className="group/progress relative h-1.5 w-full bg-zinc-900 rounded-full cursor-pointer overflow-hidden"
                          onMouseDown={(e) => {
                            setIsDraggingProgress(true);
                            handleProgressChange(e);
                          }}
                        >
                          <div
                            className="absolute h-full bg-red-600 transition-all duration-150"
                            style={{ width: `${(playerState.currentTime / (playerState.duration || 1)) * 100}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-5">
                            <div className="flex items-center gap-3">
                              <button
                                onClick={() => playerRef.current ? playerRef.current.currentTime -= 5 : null}
                                className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-500 hover:text-white hover:bg-zinc-900 transition-all"
                                title="Rewind 5s"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => playerRef.current?.paused ? playerRef.current.play() : playerRef.current?.pause()}
                                className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 transition-transform active:scale-95 shadow-xl shadow-white/5"
                              >
                                {playerState.paused ? <Play className="w-5 h-5 fill-current translate-x-0.5" /> : <Pause className="w-5 h-5 fill-current" />}
                              </button>

                              <button
                                onClick={() => playerRef.current ? playerRef.current.currentTime += 5 : null}
                                className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-500 hover:text-white hover:bg-zinc-900 transition-all"
                                title="Forward 5s"
                              >
                                <RotateCw className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-4 text-[12px] font-mono font-black tracking-widest text-zinc-500">
                                <span className="text-white">{formatTime(playerState.currentTime)}</span>
                                <span className="text-zinc-800">/</span>
                                <span>{formatTime(playerState.duration)}</span>
                              </div>
                              <span className="text-[11px] font-medium tracking-tight text-zinc-400 truncate max-w-[300px]">
                                {battle.name}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-6">
                            <div className="flex items-center gap-2">
                              <button 
                                onClick={() => setIsImmersionMode(!isImmersionMode)}
                                className={cn(
                                  "w-10 h-10 rounded-full flex items-center justify-center transition-all border",
                                  isImmersionMode 
                                    ? "bg-red-600/10 border-red-500/20 text-red-500 shadow-[0_0_15px_rgba(220,38,38,0.1)]" 
                                    : "bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-white"
                                )}
                                title={isImmersionMode ? "Exit Immersion Mode" : "Enter Immersion Mode"}
                              >
                                <Captions className="w-4 h-4" />
                              </button>

                              <button 
                                onClick={() => setIsWordSyncEnabled(!isWordSyncEnabled)}
                                className={cn(
                                  "w-10 h-10 rounded-full flex items-center justify-center transition-all border",
                                  isWordSyncEnabled 
                                    ? "bg-red-600/10 border-red-500/20 text-red-500 shadow-[0_0_15px_rgba(220,38,38,0.1)]" 
                                    : "bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-white"
                                )}
                                title={isWordSyncEnabled ? "Disable Word Sync" : "Enable Word Sync"}
                              >
                                <AudioLines className="w-4 h-4" />
                              </button>

                              <div className="w-px h-4 bg-zinc-900 mx-2" />

                              <div className="flex items-center gap-4">
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => playerRef.current ? playerRef.current.muted = !playerRef.current.muted : null}
                                    className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-500 hover:text-white hover:bg-zinc-900 transition-all"
                                  >
                                    {playerState.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                                  </button>

                                  {/* Volume Slider */}
                                  <div
                                    ref={volumeSliderCallback}
                                    className="w-24 hidden sm:flex group/volume items-center py-4 -my-4 cursor-pointer"
                                    onMouseDown={(e) => {
                                      setIsDraggingVolume(true);
                                      handleVolumeChange(e);
                                    }}
                                  >
                                    <div className="relative h-1 w-full bg-zinc-900 rounded-full overflow-hidden">
                                      <div
                                        className="absolute h-full bg-zinc-600 transition-all duration-150 group-hover/volume:bg-white"
                                        style={{ width: `${playerState.muted ? 0 : playerState.volume * 100}%` }}
                                      />
                                    </div>
                                  </div>
                                </div>

                                <button
                                  onClick={() => playerRef.current?.enterFullscreen()}
                                  className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-500 hover:text-white hover:bg-zinc-900 transition-all"
                                >
                                  <Maximize className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="aspect-video w-full bg-zinc-900 rounded-lg flex flex-col items-center justify-center border border-dashed border-zinc-800">
                      <Youtube className="w-16 h-16 text-zinc-800 mb-6" />
                      <p className="text-zinc-600 font-black uppercase tracking-widest text-xs">Footage Pending</p>
                    </div>
                  )}

                  {videoParts.length > 1 && (
                    <div className="flex flex-wrap justify-center gap-3 pt-12">
                      {videoParts.map((part: any, idx: number) => (
                        <button
                          key={idx}
                          className={cn(
                            "px-6 py-3 rounded-md border text-[10px] font-black uppercase tracking-widest transition-all",
                            idx === 0 ? "bg-red-600 text-white border-red-500 shadow-lg shadow-red-900/20" : "bg-zinc-900/50 border-zinc-800 text-zinc-500 hover:text-white"
                          )}
                        >
                          Part {part.part_index || idx + 1}: {part.part_label || "Watch"}
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Right Column: Transcription Feed */}
              {!isImmersionMode && (
                <div className="lg:col-span-4 animate-in fade-in slide-in-from-right-8 duration-500">
                  <div className="h-[600px] bg-zinc-950 rounded-xl border border-zinc-900 overflow-hidden flex flex-col sticky top-32 shadow-2xl">

                    {/* Scrollable Content */}
                    <div
                      ref={feedRef}
                      className="flex-1 overflow-y-auto p-0 scrollbar-hide mask-fade-edges"
                    >
                      {processedLines.length > 0 ? (
                        processedLines.map((line: any, idx: number) => {
                          const isActive = activeLineIndex === idx;
                          const ms = playerState.currentTime * 1000;

                          return (
                            <div
                              key={idx}
                              onClick={() => {
                                if (playerRef.current) {
                                  playerRef.current.currentTime = line.start / 1000;
                                  playerRef.current.play();
                                }
                              }}
                              className={cn(
                                "group cursor-pointer transition-all duration-300 py-4 px-8 border-l-2",
                                isActive
                                  ? "bg-zinc-900/50 border-l-red-600 opacity-100"
                                  : "bg-transparent border-l-transparent opacity-30 hover:opacity-100 hover:bg-zinc-900/20"
                              )}
                            >
                              <div className="flex items-center justify-between gap-4 mb-2">
                                <span className={cn(
                                  "text-[9px] font-mono font-black tracking-widest transition-colors",
                                  isActive ? "text-red-600" : "text-zinc-700"
                                )}>
                                  {formatTime(line.start / 1000)}
                                </span>
                                {line.isFirstInUtterance && (
                                  <span className={cn(
                                    "text-[9px] font-black uppercase tracking-[0.2em]",
                                    isActive
                                      ? (line.speaker === 'A' ? "text-red-400" : "text-blue-400")
                                      : "text-zinc-800"
                                  )}>
                                    Speaker {line.speaker}
                                  </span>
                                )}
                              </div>
                              <div className={cn(
                                "text-sm font-mono leading-relaxed transition-colors flex flex-wrap gap-x-[0.3em]",
                                isActive ? "text-zinc-100" : "text-zinc-500"
                              )}>
                                {line.words.map((word: any, i: number) => {
                                  const isWordActive = isActive && ms >= word.start;
                                  return (
                                    <span
                                      key={i}
                                      className={cn(
                                        "transition-colors duration-200",
                                        isWordSyncEnabled
                                          ? (isWordActive ? "text-red-500 font-bold" : "text-inherit")
                                          : "text-inherit"
                                      )}
                                    >
                                      {word.text}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center">
                          <div className="w-16 h-16 rounded-full bg-zinc-900 flex items-center justify-center mb-6 border border-zinc-800">
                            <Captions className="w-6 h-6 text-zinc-700" />
                          </div>
                          <h4 className="text-[11px] font-black uppercase tracking-widest text-zinc-500 mb-2">Lyric Processing</h4>
                          <p className="text-[10px] text-zinc-700 leading-relaxed max-w-[200px] uppercase font-black tracking-tighter">
                            Synchronized bar detection is active. Awaiting playback trigger to initialize feed.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* EMCEES TAB */}
          {activeTab === "emcees" && (
            <div className="max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-16">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                {teamList.map((team: any, tIdx: number) => (
                  <div key={tIdx} className="space-y-8">
                    <div className="flex items-center gap-4 mb-2">
                      <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-700">Team {tIdx + 1}</span>
                      <div className="h-px flex-1 bg-zinc-900" />
                    </div>
                    {team.map((p: any, pIdx: number) => (
                      <Link
                        key={pIdx}
                        href={`/emcee/${p.emcee?.slug}`}
                        className="group relative block"
                      >
                        <div className="relative flex items-center gap-8 p-8 bg-zinc-950 border border-zinc-900 rounded-lg transition-all group-hover:border-zinc-700 group-hover:bg-zinc-900/50">
                          <div className="relative w-24 h-24 flex-shrink-0">
                            {p.emcee?.avatar?.storage_path ? (
                              <img
                                src={`https://wsrv.nl/?url=https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${p.emcee.avatar.storage_path}&w=300&h=300&fit=cover`}
                                alt={p.emcee.stage_name}
                                className="relative w-full h-full object-cover rounded-full transition-all duration-700"
                              />
                            ) : (
                              <div className="relative w-full h-full bg-zinc-900 rounded-full flex items-center justify-center border border-zinc-800">
                                <User className="w-10 h-10 text-zinc-800" />
                              </div>
                            )}
                            {p.is_winner && (
                              <div className="absolute -top-3 -right-3 bg-yellow-500 text-black p-2 rounded-md shadow-2xl rotate-12 z-20">
                                <Trophy className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                          <div className="space-y-3">
                            <div className="text-3xl font-black tracking-tighter group-hover:text-red-500 transition-colors uppercase">
                              {p.emcee?.stage_name}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {p.battle_participant_crews?.map((c: any) => (
                                <span key={c.crew?.id} className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest bg-zinc-900 px-2 py-0.5 rounded">
                                  {c.crew?.name}
                                </span>
                              ))}
                            </div>
                            {p.billed_as && (
                              <div className="text-[9px] font-black text-red-500/50 uppercase tracking-widest italic">
                                Billed as {p.billed_as}
                              </div>
                            )}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* LYRICS TAB */}
          {activeTab === "lyrics" && (
            <div className="max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
              <section className="space-y-10">
                <div className="flex items-center justify-between gap-4 mb-12">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-md bg-zinc-900 border border-zinc-800">
                      <Captions className="w-6 h-6 text-red-600" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black tracking-tight uppercase italic">Verbatim Transcript</h2>
                      <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">Authorized lyrical log</p>
                    </div>
                  </div>
                </div>

                {(transcriptions.length > 0 || rawTranscription) ? (
                  <div className="space-y-12 p-12 bg-zinc-950 border border-zinc-900 rounded-lg shadow-2xl">
                    {transcriptions.length > 0 ? (
                      transcriptions.map((t: any, idx: number) => (
                        <div key={idx} className="space-y-6 border-l-2 border-zinc-900 pl-10 relative">
                          <div className="absolute left-[-5px] top-0 w-2 h-2 rounded-full bg-red-600" />
                          <div className="flex items-center justify-between mb-4">
                            <span className="text-xs font-black text-red-600 uppercase tracking-[0.3em]">{t.round_name || "Round"}</span>
                            {t.is_rebuttal && (
                              <span className="text-[10px] font-black text-yellow-500 uppercase tracking-widest italic bg-yellow-500/10 px-3 py-1 rounded">Rebuttal</span>
                            )}
                          </div>
                          <p className="text-zinc-300 font-mono text-lg leading-[1.8] whitespace-pre-wrap">
                            {t.lyrics}
                          </p>
                        </div>
                      ))
                    ) : (
                      <div className="space-y-8">
                        <div className="flex items-center gap-3 pb-6 border-b border-zinc-900">
                          <div className="p-2 rounded bg-red-600/10 border border-red-500/20">
                            <Shield className="w-3 h-3 text-red-500" />
                          </div>
                          <span className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Automated Raw Transcript</span>
                        </div>
                        <p className="text-zinc-400 font-mono text-base leading-[2] whitespace-pre-wrap italic opacity-80">
                          {rawTranscription.full_text}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center p-32 bg-zinc-950 border border-dashed border-zinc-900 rounded-lg text-center shadow-inner">
                    <Captions className="w-16 h-16 text-zinc-900 mb-8" />
                    <h3 className="text-lg font-black uppercase tracking-widest text-zinc-700 mb-4">Transcription in Progress</h3>
                    <p className="text-sm text-zinc-800 max-w-sm mx-auto font-bold uppercase tracking-wider">The bars for this match are currently being logged by our team.</p>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* JUDGEMENT TAB */}
          {activeTab === "judgement" && (
            <div className="max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-12">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
                <div className="md:col-span-5 space-y-8">
                  <div className="p-10 bg-zinc-900/30 border border-zinc-800 rounded-lg text-center backdrop-blur-sm">
                    <Trophy className="w-12 h-12 text-yellow-500 mx-auto mb-6" />
                    <div className="text-[10px] font-black text-zinc-600 uppercase tracking-widest mb-2">Final Verdict</div>
                    <div className="text-6xl font-black tracking-tighter text-white mb-6">
                      {scoreDisplay || "N/A"}
                    </div>
                    {judgments.length > 0 && (
                      <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                        Decision by {judgments.length} Registered Judges
                      </p>
                    )}
                  </div>

                  {battle.tournament && (
                    <div className="p-8 bg-red-950/10 border border-red-900/20 rounded-lg">
                      <div className="flex items-center gap-5">
                        <div className="p-4 bg-red-600 rounded-md shadow-lg shadow-red-900/40">
                          <Trophy className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <div className="text-sm font-black tracking-tighter uppercase text-white">{battle.tournament.name}</div>
                          <div className="text-[10px] font-bold text-red-500 uppercase tracking-widest mt-1">
                            {battle.tournament_stage || "Official Bracket"}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="md:col-span-7 space-y-8">
                  <h3 className="text-sm font-black uppercase tracking-[0.3em] text-zinc-600 px-2">Individual Ballots</h3>
                  {judgments.length > 0 ? (
                    <div className="space-y-4">
                      {judgments.map((j: any, idx: number) => (
                        <div key={idx} className="flex items-center justify-between p-6 bg-zinc-950/50 border border-zinc-900 rounded-lg group hover:border-zinc-700 transition-colors">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-zinc-900 flex items-center justify-center border border-zinc-800 text-[10px] font-bold text-zinc-500 uppercase">
                              {idx + 1}
                            </div>
                            <span className="text-sm font-black text-zinc-300 uppercase tracking-tight">
                              {j.judge?.emcee?.stage_name || j.judge?.guest_name || "Official Judge"}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest">Voted For</span>
                            <span className="text-xs font-black text-red-500 uppercase tracking-widest bg-red-500/5 px-3 py-1 rounded border border-red-500/10">
                              Team {j.voted_for_team}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-16 bg-zinc-950 border border-dashed border-zinc-900 rounded-lg text-center">
                      <p className="text-xs font-black text-zinc-700 uppercase tracking-widest italic">No Ballots Recorded for this Match</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* INTEL TAB */}
          {activeTab === "intel" && (
            <div className="mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-20">

                {/* Main Content Sections */}
                <div className="lg:col-span-9 space-y-16">
                  {/* Organization Section */}
                  <section id="league" className="space-y-10 group/league">
                    <div className="flex items-center gap-4">
                      <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-zinc-800">League</h4>
                      <div className="h-px flex-1 bg-zinc-900/50" />
                    </div>
                    <div className="relative flex items-center justify-between gap-8">
                      <div className="flex items-center gap-8">
                        <div className="w-24 h-24 bg-zinc-900/50 rounded-full flex items-center justify-center overflow-hidden border border-zinc-900 shrink-0 relative">
                          {battle.event?.organization?.logo?.storage_path ? (
                            <img
                              src={`https://wsrv.nl/?url=https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${battle.event.organization.logo.storage_path}&w=200&h=200&fit=contain`}
                              alt={battle.event.organization.name}
                              className="w-full h-full object-cover opacity-100"
                            />
                          ) : (
                            <Shield className="w-10 h-10 text-zinc-800" />
                          )}
                        </div>
                        <div className="space-y-6 flex-1">
                          <div>
                            <Link href={`/leagues/${battle.event?.organization?.slug}`}>
                              <h3 className="text-4xl font-black tracking-tight text-white leading-none hover:text-red-500 transition-colors">
                                {battle.event?.organization?.name}
                              </h3>
                            </Link>
                            <div className="flex items-center gap-6 mt-4 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">
                              <span className="flex items-center gap-2">
                                <Shield className="w-3.5 h-3.5 text-zinc-400" />
                                {orgStats.battles} Battles
                              </span>
                              <span className="flex items-center gap-2">
                                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                                {orgStats.events} Events
                              </span>
                              <span className="flex items-center gap-2">
                                <Trophy className="w-3.5 h-3.5 text-zinc-400" />
                                {orgStats.tournaments} Tournaments
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <Link
                        href={`/leagues/${battle.event?.organization?.slug}`}
                        className="opacity-0 translate-x-4 group-hover/league:opacity-100 group-hover/league:translate-x-0 transition-all duration-300 ease-out p-4 rounded-full bg-zinc-900/50 border border-zinc-900 hover:border-zinc-700 hover:bg-zinc-800 text-zinc-500 hover:text-white"
                      >
                        <ArrowRight className="w-6 h-6" />
                      </Link>
                    </div>
                  </section>

                  {/* Tournament Section */}
                  {battle.tournament && (
                    <section id="tournament" className="space-y-10 group/tournament">
                      <div className="flex items-center gap-4">
                        <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-zinc-800">Tournament</h4>
                        <div className="h-px flex-1 bg-zinc-900/50" />
                      </div>
                      <div className="relative flex items-center justify-between gap-8">
                        <div className="flex items-center gap-8">
                          <div className="w-24 h-24 bg-zinc-900/50 rounded-full flex items-center justify-center overflow-hidden border border-zinc-900 shrink-0 relative">
                            {battle.tournament.logo?.storage_path ? (
                              <img
                                src={`https://wsrv.nl/?url=https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${battle.tournament.logo.storage_path}&w=200&h=200&fit=contain`}
                                alt={battle.tournament.name}
                                className="w-full h-full object-cover opacity-100"
                              />
                            ) : (
                              <Trophy className="w-10 h-10 text-zinc-800" />
                            )}
                          </div>
                          <div className="space-y-6 flex-1">
                            <div>
                              <Link href={`/tournaments/${battle.tournament.slug}`}>
                                <h3 className="text-4xl font-black tracking-tight text-white leading-none hover:text-red-500 transition-colors">
                                  {battle.tournament.name}
                                </h3>
                              </Link>
                              <div className="flex items-center gap-6 mt-4 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">
                                {battle.tournament_stage && (
                                  <span className="flex items-center gap-2 text-red-600/80">
                                    <Info className="w-3.5 h-3.5" />
                                    {battle.tournament_stage}
                                  </span>
                                )}
                                <span className="flex items-center gap-2">
                                  <Shield className="w-3.5 h-3.5 text-zinc-400" />
                                  {orgStats.tournamentBattles} Battles
                                </span>
                                <span className="flex items-center gap-2">
                                  <User className="w-3.5 h-3.5 text-zinc-400" />
                                  {orgStats.tournamentEmcees} Emcees
                                </span>
                                <span className="flex items-center gap-2">
                                  <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                                  {battle.tournament.year}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <Link
                          href={`/tournaments/${battle.tournament.slug}`}
                          className="opacity-0 translate-x-4 group-hover/tournament:opacity-100 group-hover/tournament:translate-x-0 transition-all duration-300 ease-out p-4 rounded-full bg-zinc-900/50 border border-zinc-900 hover:border-zinc-700 hover:bg-zinc-800 text-zinc-500 hover:text-white"
                        >
                          <ArrowRight className="w-6 h-6" />
                        </Link>
                      </div>
                    </section>
                  )}

                  {/* Event & Venue Section */}
                  <section id="event" className="space-y-10 group/event">
                    <div className="flex items-center gap-4">
                      <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-zinc-800">Event Details</h4>
                      <div className="h-px flex-1 bg-zinc-900/50" />
                    </div>
                    <div className="relative flex items-center justify-between gap-8">
                      <div className="flex items-center gap-8">
                        <div className="w-24 h-24 bg-zinc-900/50 rounded-full flex items-center justify-center border border-zinc-900 shrink-0">
                          <Calendar className="w-10 h-10 text-zinc-800" />
                        </div>
                        <div className="space-y-6 flex-1">
                          <div>
                            <Link href={`/events/${battle.event?.slug}`}>
                              <h3 className="text-4xl font-black tracking-tight text-white leading-none hover:text-red-500 transition-colors">
                                {battle.event?.event_name || "Official Event"}
                              </h3>
                            </Link>
                            <div className="flex items-center gap-6 mt-4 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">
                              <span className="flex items-center gap-2">
                                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                                {battle.event?.date ? formatDate(battle.event.date) : "Pending"}
                              </span>
                              <span className="flex items-center gap-2">
                                <MapPin className="w-3.5 h-3.5" />
                                {battle.event?.venue_name || "Official Venue"}, {battle.event?.city}
                              </span>
                              <span className="flex items-center gap-2">
                                <Shield className="w-3.5 h-3.5 text-zinc-400" />
                                {orgStats.eventBattles} Battles
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <Link
                        href={`/events/${battle.event?.slug}`}
                        className="opacity-0 translate-x-4 group-hover/event:opacity-100 group-hover/event:translate-x-0 transition-all duration-300 ease-out p-4 rounded-full bg-zinc-900/50 border border-zinc-900 hover:border-zinc-700 hover:bg-zinc-800 text-zinc-500 hover:text-white"
                      >
                        <ArrowRight className="w-6 h-6" />
                      </Link>
                    </div>
                  </section>

                  {/* Media Section */}
                  <section id="video" className="space-y-10 group/video">
                    <div className="flex items-center gap-4">
                      <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-zinc-800">Video Information</h4>
                      <div className="h-px flex-1 bg-zinc-900/50" />
                    </div>
                    <div className="relative flex items-center justify-between gap-8">
                      <div className="flex items-center gap-8">
                        <div className="w-24 h-24 bg-zinc-900/50 rounded-full flex items-center justify-center border border-zinc-900 shrink-0">
                          <Youtube className="w-10 h-10 text-zinc-800" />
                        </div>
                        <div className="space-y-6 flex-1">
                          <div>
                            <h3 className="text-4xl font-black tracking-tight text-white leading-none">Media Registry</h3>
                            <div className="text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 mt-4">
                              Source: YouTube Content Delivery Network
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-10 pt-4">
                            <div className="space-y-2">
                              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Total Views</span>
                              <div className="text-[14px] font-bold text-zinc-200">
                                {formatViews(primaryVideo?.view_count || 0).replace(' Plays', '')} Views
                              </div>
                            </div>
                            <div className="space-y-2">
                              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Duration</span>
                              <div className="text-[14px] font-bold text-zinc-200">
                                {Math.floor((primaryVideo?.duration_seconds || 0) / 60)}m {((primaryVideo?.duration_seconds || 0) % 60)}s
                              </div>
                            </div>
                            <div className="space-y-2">
                              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Source ID</span>
                              <div className="text-[12px] font-mono font-bold text-zinc-400">
                                {primaryVideo?.youtube_id}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      <a
                        href={`https://youtube.com/watch?v=${primaryVideo?.youtube_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="opacity-0 translate-x-4 group-hover/video:opacity-100 group-hover/video:translate-x-0 transition-all duration-300 ease-out p-4 rounded-full bg-zinc-900/50 border border-zinc-900 hover:border-zinc-700 hover:bg-zinc-800 text-zinc-500 hover:text-white"
                      >
                        <ArrowRight className="w-6 h-6" />
                      </a>
                    </div>
                  </section>

                  {/* Technical Profile */}
                  <section id="specs" className="space-y-10">
                    <div className="flex items-center gap-4">
                      <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-zinc-800">Match Specifications</h4>
                      <div className="h-px flex-1 bg-zinc-900/50" />
                    </div>
                    <div className="flex items-center gap-8">
                      <div className="w-24 h-24 bg-zinc-900/50 rounded-full flex items-center justify-center border border-zinc-900 shrink-0">
                        <ListChecks className="w-10 h-10 text-zinc-800" />
                      </div>
                      <div className="space-y-6 flex-1">
                        <div>
                          <h3 className="text-4xl font-black tracking-tight text-white leading-none">Technical Profile</h3>
                          <div className="text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 mt-4">
                            Format: Standard {battle.battle_format || "1v1"} Matchup
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-10 pt-4">
                          <div className="space-y-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Vocal Type</span>
                            <div className="text-[14px] font-bold text-zinc-200">
                              {battle.vocal_format?.replace('_', ' ') || "A Cappella"}
                            </div>
                          </div>
                          <div className="space-y-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Official Host</span>
                            <div className="text-[14px] font-bold text-zinc-200">
                              {battle.host?.stage_name || battle.guest_host_name || "Pending"}
                            </div>
                          </div>
                          <div className="space-y-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Language</span>
                            <div className="text-[14px] font-bold text-zinc-200">
                              {battle.primary_language || "Tagalog"}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>

                </div>

                {/* Sidebar Bookmarks */}
                <div className="lg:col-span-3">
                  <div className="sticky top-[150px] space-y-16">
                    <nav className="flex flex-col gap-6 pl-6 border-l border-zinc-900/50">
                      {[
                        { id: "league", label: "League" },
                        ...(battle.tournament ? [{ id: "tournament", label: "Tournament" }] : []),
                        { id: "event", label: "Event Details" },
                        { id: "video", label: "Video Information" },
                        { id: "specs", label: "Specifications" }
                      ].map((link) => (
                        <a
                          key={link.id}
                          href={`#${link.id}`}
                          className="group flex items-center gap-4 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 hover:text-zinc-200 transition-colors"
                        >
                          <div className="w-1.5 h-1.5 rounded-full bg-zinc-800 group-hover:bg-red-500 transition-colors" />
                          {link.label}
                        </a>
                      ))}
                    </nav>

                    <div className="pl-6 space-y-8">
                      <div className="space-y-2">
                        <span className="text-[8px] font-black uppercase tracking-widest text-zinc-700">Battle ID</span>
                        <div className="text-[10px] font-mono text-zinc-600 select-all leading-tight">{battle.id}</div>
                      </div>
                      <div className="pt-6">
                        <div className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-900/30 border border-zinc-900 rounded-full">
                          <Shield className="w-3 h-3 text-zinc-800" />
                          <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest">Verified</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
