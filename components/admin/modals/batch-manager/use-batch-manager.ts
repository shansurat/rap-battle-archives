"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { toast } from "sonner";
import {
  getMissingTranscriptionsAction,
  getOrphanedAudioAction,
  getMissingChaptersAction,
  clearChapterStatusesAction,
  getAllVideosAction,
  getUnlinkedVideosForBattlesAction,
  quickCreateAndLinkBattleUnmatchedAction,
} from "@/app/admin/youtube-videos/actions";
import type {
  BatchMode,
  BatchSortOption,
  TranscribeSortOption,
  TranscribeLeagueOption,
  BatchStats,
  BatchTask,
  TaskStatus,
} from "./types";
import { runBattlesBatch } from "./runners/run-battles-batch";
import { runTranscribeBatch } from "./runners/run-transcribe-batch";
import { runChaptersBatch } from "./runners/run-chapters-batch";
import { runCleanupBatch } from "./runners/run-cleanup-batch";
import { runSyncBatch } from "./runners/run-sync-batch";
import {
  buildTranscribeLeagueOptions,
  filterAndSortTranscribeTasks,
  mapMissingTranscriptionToTask,
} from "./transcribe-utils";

interface UseBatchManagerProps {
  open: boolean;
  initialMode?: BatchMode;
  onComplete?: () => void;
}

export function useBatchManager({ open, initialMode, onComplete }: UseBatchManagerProps) {
  const [mode, setMode] = useState<BatchMode>(initialMode || "battles");
  const [tasks, setTasks] = useState<BatchTask[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isHalted, setIsHalted] = useState(false);
  const [quickDraftingId, setQuickDraftingId] = useState<string | null>(null);

  useEffect(() => {
    if (open && initialMode) {
      setMode(initialMode);
    }
  }, [open, initialMode]);

  // Mode-specific sort & filter options
  const [onlyBattleTitles, setOnlyBattleTitles] = useState(true);
  const [battlesSortBy, setBattlesSortBy] = useState<BatchSortOption>("date_asc");
  const [battlesLeague, setBattlesLeague] = useState<string>("all");
  const [chapterSortBy, setChapterSortBy] = useState<BatchSortOption>("date_desc");

  // Transcribe mode filter, search, sort & pagination options
  const [transcribeSortBy, setTranscribeSortBy] = useState<TranscribeSortOption>("views_desc");
  const [transcribeLeague, setTranscribeLeague] = useState<string>("all");
  const [transcribeSearch, setTranscribeSearch] = useState<string>("");
  const [transcribePage, setTranscribePage] = useState<number>(1);
  const [transcribePageSize, setTranscribePageSize] = useState<number | "all">(25);

  const stopRef = useRef(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isProcessingRef = useRef(false);
  const sessionTokenRef = useRef(0);

  const fetchData = useCallback(async () => {
    const token = ++sessionTokenRef.current;

    if (mode === "review") {
      setTasks([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setTasks([]);
    try {
      if (mode === "battles") {
        const res = await getUnlinkedVideosForBattlesAction();
        if (token !== sessionTokenRef.current) return;
        if (res.ok && res.data) {
          setTasks(
            res.data.map((v) => ({
              id: v.id,
              youtube_id: v.youtube_id,
              title: v.youtube_title || v.youtube_id,
              status: "pending" as TaskStatus,
              isLikelyBattle: v.isLikelyBattle,
              autoBattleStatus: v.auto_battle_status ?? null,
              leagueId: v.leagueId,
              leagueName: v.leagueName,
              channelTitle: v.channelTitle,
              published_at: v.published_at,
              view_count: v.view_count,
            }))
          );
        }
      } else if (mode === "transcribe") {
        const res = await getMissingTranscriptionsAction();
        if (token !== sessionTokenRef.current) return;
        if (res.ok && res.data) {
          setTasks(res.data.map(mapMissingTranscriptionToTask));
        }
      } else if (mode === "cleanup") {
        const res = await getOrphanedAudioAction();
        if (token !== sessionTokenRef.current) return;
        if (res.ok && res.data) {
          setTasks(
            res.data.map((v: any) => ({
              id: v.id,
              youtube_id: v.youtube_id,
              title: v.youtube_title || v.youtube_id,
              status: "pending" as TaskStatus,
            }))
          );
        }
      } else if (mode === "chapters") {
        const res = await getMissingChaptersAction();
        if (token !== sessionTokenRef.current) return;
        if (res.ok && res.data) {
          setTasks(
            res.data.map((v: any) => {
              let status: TaskStatus = "pending";
              if (v.chapter_status === "processing") status = "processing";
              else if (v.chapter_status === "completed") status = "completed";
              else if (v.chapter_status === "error") status = "error";
              return {
                id: v.id,
                youtube_id: v.youtube_id,
                title: v.youtube_title || v.youtube_id,
                status,
                error: v.chapter_error || undefined,
                subStatus:
                  v.chapter_status === "processing" ? "AI is analyzing transcript..." : undefined,
                hasTranscription:
                  v.youtube_video_transcriptions && v.youtube_video_transcriptions.length > 0,
                published_at: v.published_at,
                view_count: v.view_count,
              };
            })
          );
        }
      } else if (mode === "sync") {
        const res = await getAllVideosAction();
        if (token !== sessionTokenRef.current) return;
        if (res.ok && res.data) {
          setTasks(
            res.data.map((v: any) => ({
              id: v.id,
              youtube_id: v.youtube_id,
              title: v.youtube_title || v.youtube_id,
              status: "pending" as TaskStatus,
            }))
          );
        }
      }
    } finally {
      if (token === sessionTokenRef.current) {
        setIsLoading(false);
      }
    }
  }, [mode]);

  useEffect(() => {
    if (open && !isProcessingRef.current) {
      setIsHalted(false);
      fetchData();
    }
  }, [open, fetchData]);

  useEffect(() => {
    if (!open && !isProcessing) {
      sessionTokenRef.current++;
      setTasks([]);
      setIsHalted(false);
      setTranscribeSearch("");
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    }
  }, [open, isProcessing]);

  useEffect(() => {
    setIsHalted(false);
  }, [mode]);

  useEffect(() => {
    return () => {
      stopRef.current = true;
      sessionTokenRef.current++;
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const updateTask = useCallback((id: string, updates: Partial<BatchTask>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));
  }, []);

  const getLatestTasks = useCallback(() => {
    return new Promise<BatchTask[]>((resolve) => {
      setTasks((prev) => {
        resolve(prev);
        return prev;
      });
    });
  }, []);

  // Transcribe mode memoized leagues, filtered tasks, and pagination
  const availableTranscribeLeagues: TranscribeLeagueOption[] = useMemo(() => {
    if (mode !== "transcribe") return [];
    return buildTranscribeLeagueOptions(tasks);
  }, [mode, tasks]);

  const availableBattlesLeagues: TranscribeLeagueOption[] = useMemo(() => {
    if (mode !== "battles") return [];
    const counts = new Map<string, { id: string; name: string; count: number }>();
    for (const t of tasks) {
      if (
        onlyBattleTitles &&
        t.status === "pending" &&
        (t.isLikelyBattle === false || t.autoBattleStatus === "skipped")
      ) {
        continue;
      }
      const id = t.leagueId || "__unassigned__";
      const name = t.leagueName || t.channelTitle || "Unassigned Channel";
      const existing = counts.get(id);
      if (existing) existing.count++;
      else counts.set(id, { id, name, count: 1 });
    }
    return Array.from(counts.values()).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name)
    );
  }, [mode, tasks, onlyBattleTitles]);

  useEffect(() => {
    if (
      mode === "battles" &&
      battlesLeague !== "all" &&
      availableBattlesLeagues.length > 0 &&
      !availableBattlesLeagues.some((l) => l.id === battlesLeague)
    ) {
      setBattlesLeague("all");
    }
  }, [mode, battlesLeague, availableBattlesLeagues]);

  const filteredTranscribeTasks = useMemo(() => {
    if (mode !== "transcribe") return tasks;
    return filterAndSortTranscribeTasks(tasks, {
      league: transcribeLeague,
      search: transcribeSearch,
      sortBy: transcribeSortBy,
    });
  }, [mode, tasks, transcribeLeague, transcribeSearch, transcribeSortBy]);

  const transcribeTotalPages = useMemo(() => {
    if (transcribePageSize === "all") return 1;
    return Math.max(1, Math.ceil(filteredTranscribeTasks.length / transcribePageSize));
  }, [filteredTranscribeTasks.length, transcribePageSize]);

  // Reset page if it exceeds total pages
  useEffect(() => {
    if (transcribePage > transcribeTotalPages) {
      setTranscribePage(1);
    }
  }, [transcribePage, transcribeTotalPages]);

  const paginatedTranscribeTasks = useMemo(() => {
    if (mode !== "transcribe" || transcribePageSize === "all") {
      return filteredTranscribeTasks;
    }
    const startIndex = (transcribePage - 1) * transcribePageSize;
    return filteredTranscribeTasks.slice(startIndex, startIndex + transcribePageSize);
  }, [mode, filteredTranscribeTasks, transcribePage, transcribePageSize]);

  const visibleTasks = useMemo(() => {
    if (mode === "transcribe") {
      return paginatedTranscribeTasks;
    }

    let list = tasks;

    if (mode === "battles") {
      if (battlesLeague !== "all") {
        list = list.filter((t) => (t.leagueId || "__unassigned__") === battlesLeague);
      }
      if (onlyBattleTitles) {
        list = list.filter(
          (t) =>
            (t.isLikelyBattle !== false && t.autoBattleStatus !== "skipped") ||
            t.status !== "pending"
        );
      }
    }

    if (mode === "chapters" || mode === "battles") {
      const sortBy = mode === "chapters" ? chapterSortBy : battlesSortBy;
      return [...list].sort((a, b) => {
        if (sortBy === "date_desc") {
          return new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime();
        }
        if (sortBy === "date_asc") {
          return new Date(a.published_at || 0).getTime() - new Date(b.published_at || 0).getTime();
        }
        if (sortBy === "views_desc") {
          return (Number(b.view_count) || 0) - (Number(a.view_count) || 0);
        }
        if (sortBy === "views_asc") {
          return (Number(a.view_count) || 0) - (Number(b.view_count) || 0);
        }
        return 0;
      });
    }

    return list;
  }, [
    tasks,
    mode,
    paginatedTranscribeTasks,
    onlyBattleTitles,
    chapterSortBy,
    battlesSortBy,
  ]);

  const runBatch = useCallback(async () => {
    const runToken = sessionTokenRef.current;
    const safeUpdateTask: typeof updateTask = (id, updates) => {
      if (runToken !== sessionTokenRef.current) return;
      updateTask(id, updates);
    };

    stopRef.current = false;
    isProcessingRef.current = true;
    setIsHalted(false);
    setIsProcessing(true);

    try {
      if (mode === "battles") {
        await runBattlesBatch({
          tasks: visibleTasks,
          force: !onlyBattleTitles,
          stopRef,
          updateTask: safeUpdateTask,
        });
      } else if (mode === "cleanup") {
        await runCleanupBatch({ tasks: visibleTasks, stopRef, updateTask: safeUpdateTask });
      } else if (mode === "chapters") {
        await runChaptersBatch({
          tasks: visibleTasks,
          stopRef,
          onQuotaHalt: () => setIsHalted(true),
          updateTask: safeUpdateTask,
        });
      } else if (mode === "sync") {
        await runSyncBatch({ tasks: visibleTasks, stopRef, updateTask: safeUpdateTask });
      } else {
        await runTranscribeBatch({
          targetTasks: visibleTasks,
          getLatestTasks,
          stopRef,
          pollRef,
          updateTask: safeUpdateTask,
        });
      }
    } finally {
      isProcessingRef.current = false;
      setIsProcessing(false);
      if (!stopRef.current || mode === "battles") {
        onComplete?.();
      }
    }
  }, [mode, visibleTasks, onlyBattleTitles, updateTask, getLatestTasks, onComplete]);

  // Auto-resume chapters batch if there are active processing tasks on open
  useEffect(() => {
    if (
      open &&
      mode === "chapters" &&
      !isProcessing &&
      !isHalted &&
      tasks.some((t) => t.status === "processing")
    ) {
      runBatch();
    }
  }, [open, mode, isProcessing, isHalted, tasks, runBatch]);

  const handleStop = useCallback(() => {
    stopRef.current = true;
    setIsHalted(true);
  }, []);

  const handleRetry = useCallback(async () => {
    const failedTaskIds = visibleTasks.filter((t) => t.status === "error").map((t) => t.id);
    if (failedTaskIds.length === 0) return;

    const failedSet = new Set(failedTaskIds);
    setTasks((prev) =>
      prev.map((t) =>
        failedSet.has(t.id)
          ? {
            ...t,
            status: "pending" as TaskStatus,
            error: undefined,
            subStatus: undefined,
            battleOutcome: undefined,
            forceIngest: mode === "battles" ? true : t.forceIngest,
          }
          : t
      )
    );

    if (mode === "chapters") {
      try {
        await clearChapterStatusesAction(failedTaskIds);
      } catch (err) {
        console.error("Failed to clear retry statuses on server:", err);
      }
    }
  }, [visibleTasks, mode]);

  const handleQuickDraftBattle = useCallback(
    async (videoId: string, battleId: string) => {
      setQuickDraftingId(videoId);
      try {
        const res = await quickCreateAndLinkBattleUnmatchedAction(videoId, battleId);
        if (!res.ok) {
          toast.error(res.error || "Failed to create draft emcee(s).");
          return;
        }
        const namesLabel =
          res.createdNames && res.createdNames.length > 0
            ? `Linked: ${res.createdNames.join(", ")}`
            : "All emcees linked";
        updateTask(videoId, {
          battleOutcome: "created_draft",
          subStatus: namesLabel,
        });
        toast.success(namesLabel);
        onComplete?.();
      } finally {
        setQuickDraftingId(null);
      }
    },
    [updateTask, onComplete]
  );

  const stats: BatchStats = useMemo(() => {
    const total = visibleTasks.length;
    const completed = visibleTasks.filter((t) => t.status === "completed").length;
    const failed = visibleTasks.filter((t) => t.status === "error").length;
    const pending = visibleTasks.filter((t) => t.status === "pending").length;
    const active = visibleTasks.filter(
      (t) => t.status === "transcribing" || t.status === "processing"
    ).length;
    const pct = total > 0 ? Math.round(((completed + failed) / total) * 100) : 0;

    const linked = visibleTasks.filter((t) => t.battleOutcome === "linked").length;
    const drafts = visibleTasks.filter((t) => t.battleOutcome === "created_draft").length;
    const needsReview = visibleTasks.filter((t) => t.battleOutcome === "needs_review").length;
    const skipped = visibleTasks.filter((t) => t.battleOutcome === "skipped").length;

    return { total, completed, failed, pending, active, pct, linked, drafts, needsReview, skipped };
  }, [visibleTasks]);

  const hiddenNonBattleCount = useMemo(() => {
    if (mode !== "battles") return 0;
    return tasks.filter((t) => {
      if (battlesLeague !== "all" && (t.leagueId || "__unassigned__") !== battlesLeague) {
        return false;
      }
      return t.isLikelyBattle === false || t.autoBattleStatus === "skipped";
    }).length;
  }, [mode, tasks, battlesLeague]);

  return {
    mode,
    setMode,
    tasks,
    visibleTasks,
    isLoading,
    isProcessing,
    isHalted,
    onlyBattleTitles,
    setOnlyBattleTitles,
    battlesSortBy,
    setBattlesSortBy,
    chapterSortBy,
    setChapterSortBy,
    transcribeSortBy,
    setTranscribeSortBy,
    transcribeLeague,
    setTranscribeLeague,
    transcribeSearch,
    setTranscribeSearch,
    availableTranscribeLeagues,
    transcribePage,
    setTranscribePage,
    transcribePageSize,
    setTranscribePageSize,
    transcribeTotalPages,
    totalTranscribeCount: tasks.length,
    filteredTranscribeCount: filteredTranscribeTasks.length,
    hiddenNonBattleCount,
    stats,
    runBatch,
    handleStop,
    handleRetry,
    quickDraftingId,
    handleQuickDraftBattle,
    refetch: fetchData,
    battlesLeague,
    setBattlesLeague,
    availableBattlesLeagues,
  };
}
