"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  Play,
  Square,
  RotateCcw,
  Database,
  Cloud,
  X,
} from "lucide-react";
import { 
  startTranscriptionAction, 
  batchCheckStatusesAction, 
  getMissingTranscriptionsAction 
} from "@/app/admin/youtube-videos/actions";
import { cn } from "@/lib/utils";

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
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete?: () => void;
};

export function BatchTranscriptionModal({ open, onOpenChange, onComplete }: Props) {
  const [tasks, setTasks] = useState<TranscriptionTask[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const stopRef = useRef(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Fetch missing transcriptions when modal opens
  useEffect(() => {
    if (!open) return;
    setIsLoading(true);
    getMissingTranscriptionsAction().then((res) => {
      if (res.ok && res.data) {
        setTasks(res.data.map((v: any) => ({
          id: v.id,
          youtube_id: v.youtube_id,
          title: v.youtube_title || v.youtube_id,
          status: "pending" as TaskStatus,
        })));
      }
      setIsLoading(false);
    });
  }, [open]);

  // Reset when closing (if not processing)
  useEffect(() => {
    if (!open && !isProcessing) {
      setTasks([]);
      if (pollRef.current) clearInterval(pollRef.current);
    }
  }, [open, isProcessing]);

  // Cleanup interval on unmount
  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  const updateTask = useCallback((id: string, updates: Partial<TranscriptionTask>) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  }, []);

  // Batch poll: check ALL transcribing tasks in one server call
  const pollActiveJobs = useCallback(async () => {
    // Get current tasks snapshot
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

  // AssemblyAI free tier: max 5 concurrent transcriptions
  const MAX_CONCURRENT = 5;

  const getActiveCount = async (): Promise<number> => {
    const current = await new Promise<TranscriptionTask[]>(resolve => {
      setTasks(prev => { resolve(prev); return prev; });
    });
    return current.filter(t => t.status === "transcribing").length;
  };

  const waitForSlot = async () => {
    while ((await getActiveCount()) >= MAX_CONCURRENT) {
      await new Promise(r => setTimeout(r, 2000));
    }
  };

  const runBatch = useCallback(async () => {
    stopRef.current = false;
    setIsProcessing(true);

    // Start the batch poller — checks ALL active transcriptions every 6s in a single call
    pollRef.current = setInterval(() => {
      pollActiveJobs();
    }, 6000);

    // Get current task list
    const snapshot = await new Promise<TranscriptionTask[]>(resolve => {
      setTasks(prev => { resolve(prev); return prev; });
    });

    // Worker Pool Pattern for True Concurrency
    const taskQueue = [...snapshot].filter(t => t.status === "pending");
    let queueIndex = 0;

    const worker = async (workerId: number) => {
      console.log(`[Batch] Worker ${workerId} started`);
      
      while (queueIndex < taskQueue.length && !stopRef.current) {
        const task = taskQueue[queueIndex++];
        if (!task) continue;

        console.log(`[Batch] Worker ${workerId} picking up task: ${task.title}`);

        try {
          updateTask(task.id, { status: "processing", subStatus: "Checking storage & preparing audio..." });

          // Start transcription (RapidAPI download + AAI submission)
          // Note: This call is the "long" one because of the download/upload cycle.
          const startRes = (await startTranscriptionAction(task.id, task.youtube_id)) as any;
          
          if (!startRes.ok) throw new Error(startRes.error || "Failed to start");
          if (!startRes.id) throw new Error("No assembly ID returned");

          const src = startRes.source === "supabase" ? "supabase" : "rapidapi";
          const srcLabel = src === "supabase" ? "Cached Audio Found" : "Fresh Download via RapidAPI";
          const waitHint = src === "rapidapi" ? " (this took ~45s)" : "";

          updateTask(task.id, {
            status: "transcribing",
            assemblyId: startRes.id,
            source: src,
            subStatus: `${srcLabel}${waitHint} → Transcribing`,
          });

        } catch (err: any) {
          console.error(`[Batch] Worker ${workerId} failed for ${task.id}:`, err);
          updateTask(task.id, { status: "error", error: err.message, subStatus: "Failed" });
        }
      }
      console.log(`[Batch] Worker ${workerId} finished`);
    };

    // Launch exactly 5 workers in parallel
    const workers = Array.from({ length: Math.min(MAX_CONCURRENT, taskQueue.length) })
      .map((_, i) => worker(i + 1));
    
    // Wait for all submission workers to finish their loops
    await Promise.all(workers);

    // Wait for ALL already-submitted transcribing jobs to finish (even after stop).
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

    // Cleanup
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
    setIsProcessing(false);
    if (!stopRef.current) onComplete?.();
  }, [updateTask, onComplete, pollActiveJobs]);

  const handleStop = () => {
    stopRef.current = true;
    // Don't clear the poller or set isProcessing=false yet.
    // The loop will finish the current video, then waitForCompletion
    // will keep running until all submitted jobs are done.
  };

  const handleRetry = () => {
    setTasks(prev => prev.map(t =>
      t.status === "error" ? { ...t, status: "pending" as TaskStatus, error: undefined, subStatus: undefined } : t
    ));
  };

  const completed = tasks.filter(t => t.status === "completed").length;
  const failed = tasks.filter(t => t.status === "error").length;
  const pending = tasks.filter(t => t.status === "pending").length;
  const active = tasks.filter(t => t.status === "transcribing" || t.status === "processing").length;
  const pct = tasks.length > 0 ? Math.round(((completed + failed) / tasks.length) * 100) : 0;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={() => { if (!isProcessing) onOpenChange(false); }}
      />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-[640px] mx-4 bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl flex flex-col max-h-[80vh]">
        
        {/* Header */}
        <div className="p-5 border-b border-zinc-800 shrink-0">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Batch Transcription
                {isProcessing && <Loader2 className="w-4 h-4 animate-spin text-red-500" />}
              </h2>
              <p className="text-sm text-zinc-500 mt-0.5">
                {isLoading
                  ? "Scanning for missing transcriptions..."
                  : `${tasks.length} video${tasks.length !== 1 ? "s" : ""} without transcriptions`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => { if (!isProcessing) onOpenChange(false); }}
              disabled={isProcessing}
              className="p-1.5 rounded-md text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors disabled:opacity-30"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Progress */}
          {tasks.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-zinc-500">
                <span>Progress</span>
                <span>{pct}%</span>
              </div>
              <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-red-600 transition-all duration-500 rounded-full"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex gap-3 text-[10px] uppercase tracking-wider font-bold">
                  <span className="text-emerald-500">{completed} done</span>
                  <span className="text-red-500">{failed} failed</span>
                  <span className="text-amber-400">{active} active</span>
                  <span className="text-zinc-600">{pending} pending</span>
                </div>
                <div className="flex items-center gap-2">
                  {failed > 0 && !isProcessing && (
                    <button
                      type="button"
                      onClick={handleRetry}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-semibold text-zinc-300 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Retry
                    </button>
                  )}
                  {!isProcessing && !isLoading && pending > 0 && (
                    <button
                      type="button"
                      onClick={runBatch}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-bold text-white bg-red-600 hover:bg-red-500 transition-colors"
                    >
                      <Play className="w-3 h-3" />
                      {completed > 0 || failed > 0 ? "Resume" : "Start"}
                    </button>
                  )}
                  {isProcessing && (
                    <button
                      type="button"
                      onClick={handleStop}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-bold text-red-400 bg-red-950/60 border border-red-900/40 hover:bg-red-900/50 transition-colors"
                    >
                      <Square className="w-3 h-3" />
                      Stop
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Task List */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <div className="p-4 space-y-1.5">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center gap-3 py-20 text-zinc-500">
                <Loader2 className="w-5 h-5 animate-spin" />
                <p className="text-xs">Scanning...</p>
              </div>
            ) : tasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-20">
                <CheckCircle2 className="w-7 h-7 text-emerald-500" />
                <p className="text-sm font-medium text-zinc-300">All videos are transcribed!</p>
              </div>
            ) : (
              tasks.map((task) => (
                <div
                  key={task.id}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all",
                    task.status === "processing" || task.status === "transcribing"
                      ? "bg-red-500/5 border-red-500/20"
                      : task.status === "completed"
                      ? "bg-emerald-500/5 border-emerald-900/20"
                      : task.status === "error"
                      ? "bg-red-950/20 border-red-900/30"
                      : "bg-zinc-900/40 border-zinc-800/50"
                  )}
                >
                  <div className="relative w-10 aspect-video rounded overflow-hidden bg-zinc-800 shrink-0 border border-zinc-700/40">
                    <img
                      src={`https://img.youtube.com/vi/${task.youtube_id}/default.jpg`}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                    {(task.status === "processing" || task.status === "transcribing") && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                        <Loader2 className="w-3 h-3 animate-spin text-white" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate text-zinc-200">{task.title}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className={cn(
                        "text-[9px] uppercase font-black tracking-wide",
                        task.status === "pending" && "text-zinc-600",
                        task.status === "processing" && "text-red-400",
                        task.status === "transcribing" && "text-amber-400",
                        task.status === "completed" && "text-emerald-500",
                        task.status === "error" && "text-red-500",
                      )}>
                        {task.status}
                      </span>
                      {task.source && (
                        <span className="flex items-center gap-0.5 text-[9px] text-zinc-600">
                          •
                          {task.source === "supabase" ? (
                            <><Database className="w-2.5 h-2.5" /> cached</>
                          ) : (
                            <><Cloud className="w-2.5 h-2.5" /> api</>
                          )}
                        </span>
                      )}
                    </div>
                    {task.subStatus && (
                      <p className="text-[9px] text-zinc-500 truncate mt-0.5 italic">{task.subStatus}</p>
                    )}
                    {task.error && (
                      <p className="text-[9px] text-red-500/70 truncate mt-0.5">{task.error}</p>
                    )}
                  </div>

                  <div className="shrink-0">
                    {task.status === "completed" && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                    {task.status === "error" && <AlertCircle className="w-4 h-4 text-red-500" />}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
