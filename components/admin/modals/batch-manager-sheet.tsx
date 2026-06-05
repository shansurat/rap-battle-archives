"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { 
  Loader2, 
  CheckSquare, 
  AlertCircle, 
  Play,
  Square,
  RotateCcw,
  Database,
  Cloud,
  Sparkles, 
  Activity, 
  FileText, 
  Trash2,
  RefreshCw
} from "@/components/ui/icons";
import { 
  startTranscriptionAction, 
  batchCheckStatusesAction, 
  getMissingTranscriptionsAction,
  getOrphanedAudioAction,
  cleanupOrphanedAudioAction,
  getMissingChaptersAction,
  magicLoadChaptersAction,
  getChapterGenerationStatusAction,
  clearChapterStatusesAction,
  getAllVideosAction
} from "@/app/admin/youtube-videos/actions";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";

type TaskStatus = "pending" | "processing" | "transcribing" | "completed" | "error";

type TranscriptionTask = {
  id: string;
  youtube_id: string;
  title: string;
  status: TaskStatus;
  subStatus?: string;
  error?: string;
  assemblyId?: string;
  source?: "supabase" | "rapidapi";
  hasTranscription?: boolean;
  published_at?: string;
  view_count?: number;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete?: () => void;
};

export function BatchManagerSheet({ open, onOpenChange, onComplete }: Props) {
  const [mode, setMode] = useState<"transcribe" | "cleanup" | "chapters" | "sync">("transcribe");
  const [tasks, setTasks] = useState<TranscriptionTask[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isHalted, setIsHalted] = useState(false);
  const stopRef = useRef(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [chapterSortBy, setChapterSortBy] = useState<"date_desc" | "date_asc" | "views_desc" | "views_asc">("date_desc");

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setTasks([]);
    try {
      if (mode === "transcribe") {
        const res = await getMissingTranscriptionsAction();
        if (res.ok && res.data) {
          setTasks(res.data.map((v: any) => ({
            id: v.id,
            youtube_id: v.youtube_id,
            title: v.youtube_title || v.youtube_id,
            status: "pending" as TaskStatus,
          })));
        }
      } else if (mode === "cleanup") {
        const res = await getOrphanedAudioAction();
        if (res.ok && res.data) {
          setTasks(res.data.map((v: any) => ({
            id: v.id,
            youtube_id: v.youtube_id,
            title: v.youtube_title || v.youtube_id,
            status: "pending" as TaskStatus,
          })));
        }
      } else if (mode === "chapters") {
        const res = await getMissingChaptersAction();
        if (res.ok && res.data) {
          setTasks(res.data.map((v: any) => {
            let status: TaskStatus = "pending";
            if (v.chapter_status === "processing") {
              status = "processing";
            } else if (v.chapter_status === "completed") {
              status = "completed";
            } else if (v.chapter_status === "error") {
              status = "error";
            }
            return {
              id: v.id,
              youtube_id: v.youtube_id,
              title: v.youtube_title || v.youtube_id,
              status,
              error: v.chapter_error || undefined,
              subStatus: v.chapter_status === "processing" ? "AI is analyzing transcript..." : undefined,
              hasTranscription: v.youtube_video_transcriptions && v.youtube_video_transcriptions.length > 0,
              published_at: v.published_at,
              view_count: v.view_count
            };
          }));
        }
      } else if (mode === "sync") {
        const res = await getAllVideosAction();
        if (res.ok && res.data) {
          setTasks(res.data.map((v: any) => ({
            id: v.id,
            youtube_id: v.youtube_id,
            title: v.youtube_title || v.youtube_id,
            status: "pending" as TaskStatus,
          })));
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    if (open) {
      setIsHalted(false);
      fetchData();
    }
  }, [open, fetchData]);

  useEffect(() => {
    if (!open && !isProcessing) {
      setTasks([]);
      setIsHalted(false);
      if (pollRef.current) clearInterval(pollRef.current);
    }
  }, [open, isProcessing]);

  const sortedTasks = useMemo(() => {
    if (mode !== "chapters") return tasks;
    return [...tasks].sort((a, b) => {
      if (chapterSortBy === "date_desc") {
        return new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime();
      }
      if (chapterSortBy === "date_asc") {
        return new Date(a.published_at || 0).getTime() - new Date(b.published_at || 0).getTime();
      }
      if (chapterSortBy === "views_desc") {
        return (Number(b.view_count) || 0) - (Number(a.view_count) || 0);
      }
      if (chapterSortBy === "views_asc") {
        return (Number(a.view_count) || 0) - (Number(b.view_count) || 0);
      }
      return 0;
    });
  }, [tasks, mode, chapterSortBy]);

  useEffect(() => {
    setIsHalted(false);
  }, [mode]);

  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  const updateTask = useCallback((id: string, updates: Partial<TranscriptionTask>) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  }, []);

  const pollActiveJobs = useCallback(async () => {
    const currentTasks = await new Promise<TranscriptionTask[]>(resolve => {
      setTasks(prev => { resolve(prev); return prev; });
    });

    const active = currentTasks.filter(t => t.status === "transcribing" && t.assemblyId);
    if (active.length === 0) return;

    const items = active.map(t => ({ assemblyId: t.assemblyId!, recordId: t.id }));
    const res = await batchCheckStatusesAction(items);

    if (!res.ok) return;

    for (const task of active) {
      const result = res.results[task.assemblyId!];
      if (!result) continue;

      if (result.status === "completed") {
        updateTask(task.id, { status: "completed", subStatus: "Done — audio cleaned up" });
      } else if (result.status === "error") {
        updateTask(task.id, { status: "error", error: result.error || "AAI error", subStatus: "Failed" });
      } else {
        updateTask(task.id, { subStatus: `AssemblyAI: ${result.status}` });
      }
    }
  }, [updateTask]);

  const MAX_CONCURRENT = 5;

  const runCleanupMode = useCallback(async () => {
    stopRef.current = false;
    setIsProcessing(true);

    const pendingTasks = tasks.filter(t => t.status === "pending");
    
    for (const task of pendingTasks) {
      if (stopRef.current) break;
      updateTask(task.id, { status: "processing", subStatus: "Deleting orphaned file..." });
      
      const res = await cleanupOrphanedAudioAction([task.id]);
      if (res.ok && res.success > 0) {
        updateTask(task.id, { status: "completed", subStatus: "Storage cleaned" });
      } else {
        updateTask(task.id, { status: "error", error: res.errors?.[0] || "Delete failed" });
      }
    }

    setIsProcessing(false);
    if (!stopRef.current) onComplete?.();
  }, [tasks, updateTask, onComplete]);

  const runChapterBatch = useCallback(async () => {
    stopRef.current = false;
    setIsHalted(false);
    setIsProcessing(true);

    const activeTasks = sortedTasks.filter((t: TranscriptionTask) => t.status === "pending" || t.status === "processing");
    
    const worker = async () => {
      while (activeTasks.length > 0 && !stopRef.current) {
        const task = activeTasks.shift();
        if (!task) break;
        
        if (mode === 'chapters' && !task.hasTranscription) {
          updateTask(task.id, { status: "error", error: "Missing transcription. Go to 'Transcribe' tab first." });
          continue;
        }

        const alreadyStarted = task.status === "processing";

        if (!alreadyStarted) {
          updateTask(task.id, { status: "processing", subStatus: "AI is analyzing transcript..." });
          
          try {
            const res = await magicLoadChaptersAction(task.id, 'utterances');
            if (!res.ok) {
              updateTask(task.id, { status: "error", error: res.error || "AI failed" });
              
              const errMsg = res.error || "";
              if (errMsg.includes('429') || errMsg.toLowerCase().includes('quota') || errMsg.toLowerCase().includes('rate limit') || errMsg.toLowerCase().includes('exhausted')) {
                stopRef.current = true;
                setIsHalted(true);
              }
              continue;
            }
          } catch (err: any) {
            updateTask(task.id, { status: "error", error: err.message });
            
            // If rate limited or quota exceeded, stop the whole batch
            if (err.message?.includes('429') || err.message?.toLowerCase().includes('quota') || err.message?.toLowerCase().includes('rate limit') || err.message?.toLowerCase().includes('exhausted')) {
              stopRef.current = true;
              setIsHalted(true);
            }
            continue;
          }
        }
        
        try {
          let finished = false;
          while (!finished && !stopRef.current) {
            const statusRes = await getChapterGenerationStatusAction(task.id);
            if (statusRes.ok) {
              if (statusRes.status === "completed") {
                updateTask(task.id, { status: "completed", subStatus: "Chapters Generated" });
                finished = true;
              } else if (statusRes.status === "error") {
                updateTask(task.id, { status: "error", error: statusRes.error || "AI failed", subStatus: "Failed" });
                
                const errMsg = statusRes.error || "";
                if (errMsg.includes('429') || errMsg.toLowerCase().includes('quota') || errMsg.toLowerCase().includes('rate limit') || errMsg.toLowerCase().includes('exhausted')) {
                  stopRef.current = true;
                  setIsHalted(true);
                }
                finished = true;
              } else {
                updateTask(task.id, { status: "processing", subStatus: "AI is analyzing transcript..." });
              }
            } else {
              updateTask(task.id, { status: "error", error: statusRes.error || "Failed to check status", subStatus: "Failed" });
              finished = true;
            }

            if (!finished && !stopRef.current) {
              await new Promise(resolve => setTimeout(resolve, 3000));
            }
          }
        } catch (err: any) {
          updateTask(task.id, { status: "error", error: err.message });
        }
      }
    };

    // Run 1 worker for serial processing as requested
    await worker();
    
    setIsProcessing(false);
    if (!stopRef.current) onComplete?.();
  }, [tasks, sortedTasks, updateTask, onComplete, mode]);

  const runSyncBatch = useCallback(async () => {
    stopRef.current = false;
    setIsProcessing(true);

    const pendingTasks = tasks.filter(t => t.status === "pending");
    const BATCH_SIZE = 50;
    let index = 0;

    while (index < pendingTasks.length && !stopRef.current) {
      const chunk = pendingTasks.slice(index, index + BATCH_SIZE);
      index += BATCH_SIZE;

      // Update statuses to processing
      chunk.forEach(t => updateTask(t.id, { status: "processing", subStatus: "Syncing metadata..." }));

      try {
        const response = await fetch("/api/videos/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ videoIds: chunk.map(t => t.id) }),
        });

        const result = await response.json();
        if (response.ok && result.results) {
          chunk.forEach(t => updateTask(t.id, { status: "completed", subStatus: "Synced" }));
        } else {
          chunk.forEach(t => updateTask(t.id, { status: "error", error: result.error || "Sync failed", subStatus: "Failed" }));
        }
      } catch (err: any) {
        chunk.forEach(t => updateTask(t.id, { status: "error", error: err.message, subStatus: "Failed" }));
      }

      // Small delay between chunks
      if (!stopRef.current && index < pendingTasks.length) {
        await new Promise(r => setTimeout(r, 1000));
      }
    }

    setIsProcessing(false);
    if (!stopRef.current) onComplete?.();
  }, [tasks, updateTask, onComplete]);

  // Auto-resume chapters batch if there are active processing tasks
  useEffect(() => {
    if (mode === "chapters" && !isProcessing && !isHalted && tasks.some(t => t.status === "processing")) {
      runChapterBatch();
    }
  }, [mode, isProcessing, isHalted, tasks, runChapterBatch]);

  const runBatch = useCallback(async () => {
    if (mode === "cleanup") return runCleanupMode();
    if (mode === "chapters") return runChapterBatch();
    if (mode === "sync") return runSyncBatch();

    stopRef.current = false;
    setIsProcessing(true);

    pollRef.current = setInterval(() => {
      pollActiveJobs();
    }, 6000);

    const snapshot = await new Promise<TranscriptionTask[]>(resolve => {
      setTasks(prev => { resolve(prev); return prev; });
    });

    const taskQueue = [...snapshot].filter(t => t.status === "pending");
    let queueIndex = 0;

    const worker = async (workerId: number) => {
      while (queueIndex < taskQueue.length && !stopRef.current) {
        const task = taskQueue[queueIndex++];
        if (!task) continue;

        try {
          updateTask(task.id, { status: "processing", subStatus: "Preparing audio..." });
          const startRes = (await startTranscriptionAction(task.id, task.youtube_id)) as any;
          
          if (!startRes.ok) throw new Error(startRes.error || "Failed to start");
          if (!startRes.id) throw new Error("No assembly ID returned");

          const src = startRes.source === "supabase" ? "supabase" : "rapidapi";
          const srcLabel = src === "supabase" ? "Cached Audio" : "Fresh Download";
          
          updateTask(task.id, {
            status: "transcribing",
            assemblyId: startRes.id,
            source: src,
            subStatus: `${srcLabel} → Transcribing`,
          });
        } catch (err: any) {
          updateTask(task.id, { status: "error", error: err.message, subStatus: "Failed" });
        }
      }
    };

    const workers = Array.from({ length: Math.min(MAX_CONCURRENT, taskQueue.length) })
      .map((_, i) => worker(i + 1));
    
    await Promise.all(workers);

    const waitForCompletion = async () => {
      while (true) {
        await new Promise(r => setTimeout(r, 4000));
        const current = await new Promise<TranscriptionTask[]>(resolve => {
          setTasks(prev => { resolve(prev); return prev; });
        });
        const stillActive = current.some(t => t.status === "transcribing" || t.status === "processing");
        if (!stillActive) break;
      }
    };

    await waitForCompletion();

    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
    setIsProcessing(false);
    if (!stopRef.current) onComplete?.();
  }, [mode, tasks, updateTask, onComplete, pollActiveJobs, runCleanupMode, runSyncBatch, runChapterBatch]);

  const handleStop = () => { 
    stopRef.current = true; 
    setIsHalted(true);
  };
  const handleRetry = async () => {
    const failedTaskIds = tasks.filter(t => t.status === "error").map(t => t.id);
    if (failedTaskIds.length === 0) return;

    setTasks(prev => prev.map(t =>
      t.status === "error" ? { ...t, status: "pending" as TaskStatus, error: undefined, subStatus: undefined } : t
    ));

    try {
      await clearChapterStatusesAction(failedTaskIds);
    } catch (err) {
      console.error("Failed to clear retry statuses on server:", err);
    }
  };



  const completed = tasks.filter(t => t.status === "completed").length;
  const failed = tasks.filter(t => t.status === "error").length;
  const pending = tasks.filter(t => t.status === "pending").length;
  const active = tasks.filter(t => t.status === "transcribing" || t.status === "processing").length;
  const pct = tasks.length > 0 ? Math.round(((completed + failed) / tasks.length) * 100) : 0;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-neutral-800 bg-black p-0 text-neutral-100 sm:!max-w-none flex flex-col overflow-hidden">
        
        {/* Header - Matching Emcee Sheet Template */}
        <SheetHeader className="border-b border-neutral-800 px-6 py-4 flex flex-row items-center gap-4 shrink-0">
          {/* <div className="relative w-12 h-12 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0 text-neutral-600">
            {isProcessing ? (
              <Loader2 className="size-6 animate-spin text-neutral-300" />
            ) : mode === "transcribe" ? (
              <Activity className="size-6 text-neutral-400" />
            ) : mode === "sync" ? (
              <RefreshCw className="size-6 text-neutral-400" />
            ) : mode === "chapters" ? (
              <Sparkles className="size-6 text-neutral-400" />
            ) : (
              <Trash2 className="size-6 text-neutral-400" />
            )}
          </div> */}
          <div className="flex-1 min-w-0">
            <SheetTitle className="text-neutral-100 mt-0 text-xl font-bold">
              Batch Manager
            </SheetTitle>
            {/* <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-neutral-600 uppercase">
              {mode === "transcribe" ? "Automated Pipeline" : mode === "cleanup" ? "Storage Maintenance" : mode === "chapters" ? "AI Chapter Analysis" : "Metadata Sync"}
            </SheetDescription> */}
          </div>
        </SheetHeader>

        {/* Tab Navigation - Matching Standard Pattern */}
        <div className="flex border-b border-neutral-800 bg-black overflow-hidden relative shrink-0">
          <button
            type="button"
            onClick={() => !isProcessing && setMode("transcribe")}
            disabled={isProcessing}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 transition-all",
              mode === "transcribe" 
                ? "bg-neutral-900/50 text-neutral-300 border-b-2 border-b-purple-500" 
                : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900 disabled:opacity-30"
            )}
          >
            <FileText size={14} className={mode === "transcribe" ? "text-neutral-300" : "text-neutral-600"} />
            Transcribe
          </button>
          <button
            type="button"
            onClick={() => !isProcessing && setMode("chapters")}
            disabled={isProcessing}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 transition-all",
              mode === "chapters" 
                ? "bg-neutral-900/50 text-neutral-300 border-b-2 border-b-purple-500" 
                : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900 disabled:opacity-30"
            )}
          >
            <Sparkles size={14} className={mode === "chapters" ? "text-neutral-300" : "text-neutral-600"} />
            Chapters
          </button>
          <button
            type="button"
            onClick={() => !isProcessing && setMode("cleanup")}
            disabled={isProcessing}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 transition-all",
              mode === "cleanup" 
                ? "bg-neutral-900/50 text-neutral-300 border-b-2 border-b-purple-500" 
                : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900 disabled:opacity-30"
            )}
          >
            <Trash2 size={14} className={mode === "cleanup" ? "text-neutral-300" : "text-neutral-600"} />
            Cleanup
          </button>
          <button
            type="button"
            onClick={() => !isProcessing && setMode("sync")}
            disabled={isProcessing}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 transition-all",
              mode === "sync" 
                ? "bg-neutral-900/50 text-neutral-300 border-b-2 border-b-purple-500" 
                : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900 disabled:opacity-30"
            )}
          >
            <RefreshCw size={14} className={mode === "sync" ? "text-neutral-300" : "text-neutral-600"} />
            Sync
          </button>
        </div>

        {/* Loading/Status Info - Subtle Bar */}
        {!isLoading && tasks.length > 0 && (
          <div className="px-6 py-2 bg-neutral-900/30 border-b border-neutral-800/50 flex justify-between items-center shrink-0">
             <p className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
               Targeting {tasks.length} items for {mode}
             </p>

             {mode === "chapters" && (
                <div className="flex items-center gap-2">
                   <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">Sort By:</span>
                   <select 
                     className="bg-neutral-900 border border-neutral-800 text-[9px] font-mono font-bold text-neutral-400 py-1 px-2 rounded-none outline-none"
                     value={chapterSortBy}
                     onChange={(e) => setChapterSortBy(e.target.value as any)}
                     disabled={isProcessing}
                   >
                     <option value="date_desc">Newest First</option>
                     <option value="date_asc">Oldest First</option>
                     <option value="views_desc">Most Views</option>
                     <option value="views_asc">Least Views</option>
                   </select>
                </div>
             )}

             <p className="text-[9px] font-mono text-neutral-400 tabular-nums uppercase">
               Mode: {mode}
             </p>
          </div>
        )}

        {/* Task List */}
        <div className="flex-1 overflow-y-auto min-h-0 bg-black">
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-3">
            {isLoading ? (
              <div className="col-span-full flex flex-col items-center justify-center gap-4 py-32 text-neutral-500">
                <Loader2 className="size-8 animate-spin text-neutral-700" />
                <p className="text-xs uppercase tracking-[0.2em] font-black text-neutral-700">Syncing with Database</p>
              </div>
            ) : tasks.length === 0 ? (
              <div className="col-span-full flex flex-col items-center justify-center gap-4 py-32 text-center">
                <div className="size-16 rounded-none bg-emerald-500/5 border border-emerald-500/10 flex items-center justify-center mb-2">
                   <CheckSquare className="size-8 text-emerald-500/50" />
                </div>
                <div>
                  <p className="text-lg font-black text-white uppercase tracking-tighter">Everything Optimized</p>
                  <p className="text-sm text-neutral-500 mt-1 max-w-[280px] mx-auto">
                    {mode === "transcribe" 
                      ? "All videos in your archive have been successfully transcribed." 
                      : mode === "chapters"
                      ? "Every video in your archive has a complete chapter timeline."
                      : mode === "sync"
                      ? "All videos have been successfully synced with YouTube."
                      : "No orphaned audio files found. Storage is at 100% efficiency."}
                  </p>
                </div>
              </div>
            ) : (
              sortedTasks.map((task: TranscriptionTask) => (
                <div
                  key={task.id}
                  className={cn(
                    "flex items-center gap-4 px-4 py-4 rounded-none border transition-all duration-300 group",
                    task.status === "processing" || task.status === "transcribing"
                      ? "bg-neutral-900 border-neutral-700 ring-1 ring-neutral-700/50"
                      : task.status === "completed"
                      ? "bg-emerald-500/5 border-emerald-900/20"
                      : task.status === "error"
                      ? "bg-neutral-900/50 border-neutral-800"
                      : "bg-neutral-900/40 border-neutral-800/80 hover:border-neutral-700"
                  )}
                >
                  <div className="relative size-12 rounded-none overflow-hidden bg-black shrink-0 border border-neutral-800">
                    <img
                      src={`https://img.youtube.com/vi/${task.youtube_id}/default.jpg`}
                      alt=""
                      className="w-full h-full object-cover grayscale opacity-40 group-hover:opacity-60 transition-opacity"
                    />
                    {(task.status === "processing" || task.status === "transcribing") && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                         <Loader2 className="size-4 animate-spin text-white" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-black truncate text-neutral-100 tracking-tight mb-1">{task.title}</p>
                    <div className="flex items-center gap-2">
                      <span className={cn(
                        "text-[9px] uppercase font-black tracking-widest px-1.5 py-0.5 rounded-none",
                        task.status === "pending" && "bg-neutral-800 text-neutral-500",
                        task.status === "processing" && "bg-amber-500/10 text-amber-500",
                        task.status === "transcribing" && "bg-amber-500/10 text-amber-400",
                        task.status === "completed" && "bg-emerald-500/10 text-emerald-500",
                        task.status === "error" && "bg-white text-black/10 text-neutral-300",
                      )}>
                        {task.status === "processing" && mode === "cleanup" ? "deleting" : task.status}
                      </span>
                      {task.subStatus && (
                        <span className="text-[9px] text-neutral-600 truncate font-mono">/ {task.subStatus}</span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    {task.status === "completed" && <CheckSquare className="size-5 text-emerald-500" />}
                    {task.status === "error" && <AlertCircle className="size-5 text-neutral-300" />}
                    {mode === 'chapters' && task.status === 'pending' && !task.hasTranscription && (
                      <AlertCircle className="size-5 text-neutral-700" />
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Footer - Standard Action Bar */}
        <div className="p-6 border-t border-neutral-800 bg-black/80 backdrop-blur-xl shrink-0">
          <div className="flex items-center justify-between gap-8">
            <div className="flex-1 min-w-0">
              {tasks.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-[0.2em] text-neutral-500">
                    <span>Process Status</span>
                    <span className="text-neutral-300 tabular-nums">{pct}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-neutral-900 rounded-none overflow-hidden border border-neutral-800/50">
                    <div
                      className={cn(
                        "h-full transition-all duration-300 ease-out -[0_0_10px_rgba(0,0,0,0.3)]",
                        mode === "cleanup" ? "bg-emerald-500" : "bg-white text-black"
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex gap-4 text-[9px] font-bold uppercase tracking-wider opacity-60">
                    <span className="flex items-center gap-1.5 text-emerald-500">
                      <div className="size-1 rounded-none bg-emerald-500" /> {completed} DONE
                    </span>
                    <span className="flex items-center gap-1.5 text-neutral-300">
                       <div className="size-1 rounded-none bg-white text-black" /> {failed} FAIL
                    </span>
                    <span className="flex items-center gap-1.5 text-neutral-500">
                       <div className="size-1 rounded-none bg-neutral-800" /> {pending} WAIT
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              {failed > 0 && !isProcessing && (
                <button
                  onClick={handleRetry}
                  className="flex items-center justify-center h-10 px-4 rounded-none bg-neutral-900 border border-neutral-800 text-neutral-500 hover:text-white hover:bg-neutral-800 transition-all"
                  title="Retry Failed"
                >
                  <RotateCcw className="size-4" />
                </button>
              )}



              {!isProcessing && pending > 0 && (
                <button
                  onClick={runBatch}
                  className={cn(
                    "flex items-center gap-2.5 h-10 px-6 rounded-none text-[10px] font-black text-white transition-all   uppercase tracking-widest",
                    mode === "cleanup" 
                      ? "bg-emerald-600 hover:bg-emerald-500 -emerald-900/20" 
                      : "bg-white text-black hover:bg-white text-black -purple-900/20"
                  )}
                >
                  <Play className="size-3 fill-current" />
                  {completed > 0 || failed > 0 ? "Resume" : mode === "cleanup" ? "Execute Purge" : mode === "chapters" ? "Magic Chapters" : mode === "sync" ? "Sync All" : "Start"}
                </button>
              )}
              
              {isProcessing && (
                <button
                  onClick={handleStop}
                  className="flex items-center gap-2.5 h-10 px-6 rounded-none text-[10px] font-black text-neutral-400 bg-neutral-900 border border-neutral-800/20 hover:bg-purple-900/40 transition-all uppercase tracking-widest"
                >
                  <Square className="size-3 fill-current" />
                  Halt
                </button>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
