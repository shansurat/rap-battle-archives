"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  scanChannelMissingBattlesPageAction,
  importChannelVideosChunkAction,
  finalizeChannelImportAction,
  type ScannedMissingVideo,
} from "@/app/admin/youtube-channels/actions";
import type { RowImportState, ScanProgress, ImportStats } from "./types";

const CHUNK_SIZE = 10;
const INTER_CHUNK_DELAY_MS = 250; // Pacing for Neo4j & view-count Postgres triggers

interface UseChannelImporterOptions {
  dbChannelId: string;
  youtubeChannelId: string;
  defaultAutoCreateBattles: boolean;
  onChannelUpdated?: () => void;
}

const INITIAL_SCAN_PROGRESS: ScanProgress = {
  pagesScanned: 0,
  uploadsChecked: 0,
  validBattlesFound: 0,
  skippedShorts: 0,
  backfilledLinks: 0,
  isScanning: false,
  isComplete: false,
  nextPageToken: null,
};

const INITIAL_IMPORT_STATS: ImportStats = {
  totalQueued: 0,
  processed: 0,
  importedOnly: 0,
  linked: 0,
  createdDraft: 0,
  needsReview: 0,
  skipped: 0,
  failed: 0,
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function useChannelImporter({
  dbChannelId,
  youtubeChannelId,
  defaultAutoCreateBattles,
  onChannelUpdated,
}: UseChannelImporterOptions) {
  const [videos, setVideos] = useState<ScannedMissingVideo[]>([]);
  const [scanProgress, setScanProgress] = useState<ScanProgress>(INITIAL_SCAN_PROGRESS);
  const [scanError, setScanError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [autoCreateBattles, setAutoCreateBattles] = useState<boolean>(defaultAutoCreateBattles);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [rowStates, setRowStates] = useState<Record<string, RowImportState>>({});
  const [isImporting, setIsImporting] = useState(false);
  const [isHalted, setIsHalted] = useState(false);
  const [importStats, setImportStats] = useState<ImportStats>(INITIAL_IMPORT_STATS);

  const scanAbortRef = useRef(false);
  const importHaltRef = useRef(false);
  const onChannelUpdatedRef = useRef(onChannelUpdated);
  onChannelUpdatedRef.current = onChannelUpdated;
  const seenVideoIdsRef = useRef<Set<string>>(new Set());
  const scanTotalsRef = useRef({
    pagesScanned: 0,
    uploadsChecked: 0,
    validBattlesFound: 0,
    skippedShorts: 0,
    backfilledLinks: 0,
  });

  // Sync default autoCreateBattles when switching between channels
  useEffect(() => {
    setAutoCreateBattles(defaultAutoCreateBattles);
  }, [defaultAutoCreateBattles, dbChannelId]);

  const runScanLoop = useCallback(
    async (startToken: string | null, resetState: boolean) => {
      scanAbortRef.current = false;
      setScanError(null);

      if (resetState) {
        seenVideoIdsRef.current = new Set();
        scanTotalsRef.current = {
          pagesScanned: 0,
          uploadsChecked: 0,
          validBattlesFound: 0,
          skippedShorts: 0,
          backfilledLinks: 0,
        };
        setVideos([]);
        setSelectedIds(new Set());
        setRowStates({});
        setImportStats(INITIAL_IMPORT_STATS);
        setIsHalted(false);
      }

      setScanProgress((prev) => ({
        ...(resetState ? INITIAL_SCAN_PROGRESS : prev),
        isScanning: true,
        isComplete: false,
      }));

      let token: string | null = startToken;

      try {
        while (!scanAbortRef.current) {
          const res = await scanChannelMissingBattlesPageAction(
            dbChannelId,
            youtubeChannelId,
            token || undefined
          );

          if (scanAbortRef.current) break;

          if (!res.ok) {
            setScanError(res.error || "Failed to scan channel uploads.");
            setScanProgress((prev) => ({ ...prev, isScanning: false, nextPageToken: token }));
            return;
          }

          // Deduplicate in case playlist shifts while paginating
          const freshVideos: ScannedMissingVideo[] = [];
          for (const v of res.missingVideos) {
            if (!seenVideoIdsRef.current.has(v.youtubeId)) {
              seenVideoIdsRef.current.add(v.youtubeId);
              freshVideos.push(v);
            }
          }

          if (freshVideos.length > 0) {
            setVideos((prev) => [...prev, ...freshVideos]);
          }

          scanTotalsRef.current.pagesScanned += 1;
          scanTotalsRef.current.uploadsChecked += res.scannedOnPage;
          scanTotalsRef.current.validBattlesFound += res.validBattlesOnPage;
          scanTotalsRef.current.skippedShorts += res.skippedShortsOnPage;
          scanTotalsRef.current.backfilledLinks += res.backfilledLinksOnPage;

          token = res.nextPageToken;
          const isComplete = !token;

          setScanProgress({
            ...scanTotalsRef.current,
            isScanning: !isComplete && !scanAbortRef.current,
            isComplete,
            nextPageToken: token,
          });

          if (isComplete) {
            // Update verified battle_video_count in DB once the full channel scan finishes
            await finalizeChannelImportAction(dbChannelId, {
              battleVideoCount: scanTotalsRef.current.validBattlesFound,
              revalidate: false,
            });
            onChannelUpdatedRef.current?.();
            break;
          }
        }
      } catch (err: unknown) {
        if (!scanAbortRef.current) {
          const message = err instanceof Error ? err.message : "Unexpected error scanning channel.";
          setScanError(message);
        }
      } finally {
        setScanProgress((prev) => ({ ...prev, isScanning: false }));
      }
    },
    [dbChannelId, youtubeChannelId]
  );

  // Auto-start full channel scan when channel changes
  useEffect(() => {
    runScanLoop(null, true);
    return () => {
      scanAbortRef.current = true;
      importHaltRef.current = true;
    };
  }, [runScanLoop]);

  const stopScan = useCallback(() => {
    scanAbortRef.current = true;
    setScanProgress((prev) => ({ ...prev, isScanning: false }));
  }, []);

  const continueScan = useCallback(() => {
    if (scanProgress.isScanning || !scanProgress.nextPageToken) return;
    runScanLoop(scanProgress.nextPageToken, false);
  }, [scanProgress.isScanning, scanProgress.nextPageToken, runScanLoop]);

  const rescanAll = useCallback(() => {
    if (isImporting) return;
    runScanLoop(null, true);
  }, [isImporting, runScanLoop]);

  // Available years extracted from scanned videos (descending)
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const v of videos) {
      if (v.publishedAt) {
        const y = new Date(v.publishedAt).getFullYear();
        if (!Number.isNaN(y)) years.add(String(y));
      }
    }
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [videos]);

  // Filtered videos for display
  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((v) => {
      if (yearFilter !== "all") {
        const y = v.publishedAt ? String(new Date(v.publishedAt).getFullYear()) : "";
        if (y !== yearFilter) return false;
      }
      if (q && !v.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [videos, searchQuery, yearFilter]);

  const isRowDone = useCallback(
    (youtubeId: string) => {
      const st = rowStates[youtubeId]?.status;
      return (
        st === "imported" ||
        st === "linked" ||
        st === "created_draft" ||
        st === "needs_review" ||
        st === "skipped"
      );
    },
    [rowStates]
  );

  const toggleSelect = useCallback((youtubeId: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(youtubeId);
      else next.delete(youtubeId);
      return next;
    });
  }, []);

  const selectableFilteredIds = useMemo(
    () =>
      filteredVideos
        .filter((v) => !isRowDone(v.youtubeId) && rowStates[v.youtubeId]?.status !== "importing")
        .map((v) => v.youtubeId),
    [filteredVideos, isRowDone, rowStates]
  );

  const selectAllFiltered = useCallback(
    (checked: boolean) => {
      if (checked) {
        setSelectedIds((prev) => {
          const next = new Set(prev);
          selectableFilteredIds.forEach((id) => next.add(id));
          return next;
        });
      } else {
        setSelectedIds((prev) => {
          const next = new Set(prev);
          selectableFilteredIds.forEach((id) => next.delete(id));
          return next;
        });
      }
    },
    [selectableFilteredIds]
  );

  const applyChunkResults = useCallback(
    (
      chunk: ScannedMissingVideo[],
      results: Array<{
        youtubeId: string;
        videoId: string | null;
        battleStatus?: "linked" | "created_draft" | "needs_review" | "skipped" | "failed";
        battleId?: string | null;
        reason?: string;
        unmatchedNames?: string[];
        error?: string;
      }>,
      withAutoBattles: boolean
    ) => {
      const resultMap = new Map(results.map((r) => [r.youtubeId, r]));

      let deltaImportedOnly = 0;
      let deltaLinked = 0;
      let deltaDraft = 0;
      let deltaReview = 0;
      let deltaSkipped = 0;
      let deltaFailed = 0;

      const completedIds: string[] = [];

      setRowStates((prev) => {
        const next = { ...prev };
        for (const v of chunk) {
          const res = resultMap.get(v.youtubeId);
          if (!res || res.error || !res.videoId) {
            deltaFailed++;
            next[v.youtubeId] = {
              status: "failed",
              error: res?.error || "Failed to insert video.",
            };
            continue;
          }

          if (!withAutoBattles || !res.battleStatus) {
            deltaImportedOnly++;
            completedIds.push(v.youtubeId);
            next[v.youtubeId] = {
              status: "imported",
              videoId: res.videoId,
            };
          } else {
            if (res.battleStatus === "linked") deltaLinked++;
            else if (res.battleStatus === "created_draft") deltaDraft++;
            else if (res.battleStatus === "needs_review") deltaReview++;
            else if (res.battleStatus === "skipped") deltaSkipped++;
            else if (res.battleStatus === "failed") deltaFailed++;

            if (res.battleStatus !== "failed") {
              completedIds.push(v.youtubeId);
            }

            next[v.youtubeId] = {
              status: res.battleStatus,
              videoId: res.videoId,
              battleId: res.battleId,
              reason: res.reason,
              unmatchedNames: res.unmatchedNames,
              error: res.battleStatus === "failed" ? res.reason : undefined,
            };
          }
        }
        return next;
      });

      if (completedIds.length > 0) {
        setSelectedIds((prev) => {
          const next = new Set(prev);
          completedIds.forEach((id) => next.delete(id));
          return next;
        });
      }

      setImportStats((prev) => ({
        ...prev,
        processed: prev.processed + chunk.length,
        importedOnly: prev.importedOnly + deltaImportedOnly,
        linked: prev.linked + deltaLinked,
        createdDraft: prev.createdDraft + deltaDraft,
        needsReview: prev.needsReview + deltaReview,
        skipped: prev.skipped + deltaSkipped,
        failed: prev.failed + deltaFailed,
      }));
    },
    []
  );

  // Import a single video immediately
  const importSingle = useCallback(
    async (video: ScannedMissingVideo) => {
      if (isImporting || isRowDone(video.youtubeId)) return;

      setRowStates((prev) => ({
        ...prev,
        [video.youtubeId]: { status: "importing" },
      }));

      try {
        const res = await importChannelVideosChunkAction(dbChannelId, [video], {
          autoCreateBattle: autoCreateBattles,
        });

        if (!res.ok) {
          setRowStates((prev) => ({
            ...prev,
            [video.youtubeId]: { status: "failed", error: res.error },
          }));
          return;
        }

        applyChunkResults([video], res.results, autoCreateBattles);
        await finalizeChannelImportAction(dbChannelId, { revalidate: true });
        onChannelUpdatedRef.current?.();
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Failed to import video.";
        setRowStates((prev) => ({
          ...prev,
          [video.youtubeId]: { status: "failed", error: message },
        }));
      }
    },
    [dbChannelId, autoCreateBattles, isImporting, isRowDone, applyChunkResults]
  );

  // Import all selected videos in oldest-first 10-video chunks with 250ms pacing
  const importSelected = useCallback(async () => {
    const queue = videos
      .filter((v) => selectedIds.has(v.youtubeId) && !isRowDone(v.youtubeId))
      .sort((a, b) => {
        const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
        const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
        return ta - tb; // Oldest-first so Part 1 creates before Part 2 links
      });

    if (queue.length === 0 || isImporting) return;

    importHaltRef.current = false;
    setIsImporting(true);
    setIsHalted(false);
    setImportStats((prev) => ({
      ...prev,
      totalQueued: prev.processed + queue.length,
    }));

    let importedAny = false;

    try {
      for (let i = 0; i < queue.length; i += CHUNK_SIZE) {
        if (importHaltRef.current) {
          setIsHalted(true);
          break;
        }

        const chunk = queue.slice(i, i + CHUNK_SIZE);

        setRowStates((prev) => {
          const next = { ...prev };
          for (const v of chunk) {
            next[v.youtubeId] = { status: "importing" };
          }
          return next;
        });

        const res = await importChannelVideosChunkAction(dbChannelId, chunk, {
          autoCreateBattle: autoCreateBattles,
        });

        if (!res.ok) {
          setRowStates((prev) => {
            const next = { ...prev };
            for (const v of chunk) {
              next[v.youtubeId] = { status: "failed", error: res.error };
            }
            return next;
          });
          setImportStats((prev) => ({
            ...prev,
            processed: prev.processed + chunk.length,
            failed: prev.failed + chunk.length,
          }));
        } else {
          importedAny = true;
          applyChunkResults(chunk, res.results, autoCreateBattles);
        }

        // Brief pacing delay between chunks to avoid overwhelming Postgres->Neo4j webhooks
        if (i + CHUNK_SIZE < queue.length && !importHaltRef.current) {
          await sleep(INTER_CHUNK_DELAY_MS);
        }
      }
    } finally {
      if (importedAny) {
        await finalizeChannelImportAction(dbChannelId, { revalidate: true });
        onChannelUpdatedRef.current?.();
      }
      setIsImporting(false);
    }
  }, [
    videos,
    selectedIds,
    isRowDone,
    isImporting,
    dbChannelId,
    autoCreateBattles,
    applyChunkResults,
  ]);

  const haltImport = useCallback(() => {
    importHaltRef.current = true;
  }, []);

  const remainingSelectedCount = useMemo(() => {
    let count = 0;
    selectedIds.forEach((id) => {
      if (!isRowDone(id)) count++;
    });
    return count;
  }, [selectedIds, isRowDone]);

  const totalUnimportedCount = useMemo(
    () => videos.filter((v) => !isRowDone(v.youtubeId)).length,
    [videos, isRowDone]
  );

  return {
    videos,
    filteredVideos,
    scanProgress,
    scanError,
    stopScan,
    continueScan,
    rescanAll,
    searchQuery,
    setSearchQuery,
    yearFilter,
    setYearFilter,
    availableYears,
    autoCreateBattles,
    setAutoCreateBattles,
    selectedIds,
    selectableFilteredIds,
    toggleSelect,
    selectAllFiltered,
    rowStates,
    isImporting,
    isHalted,
    importStats,
    remainingSelectedCount,
    totalUnimportedCount,
    importSingle,
    importSelected,
    haltImport,
  };
}
