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
  Trash2,
  FileText,
} from "lucide-react";
import { 
  startTranscriptionAction, 
  batchCheckStatusesAction, 
  getMissingTranscriptionsAction,
  getOrphanedAudioAction,
  cleanupOrphanedAudioAction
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
  const [mode, setMode] = useState<"transcribe" | "cleanup">("transcribe");
  const [tasks, setTasks] = useState<TranscriptionTask[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const stopRef = useRef(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Fetch data based on mode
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
      } else {
        const res = await getOrphanedAudioAction();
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
    if (open) fetchData();
  }, [open, fetchData]);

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

  // Batch poll logic for transcription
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

  const runBatch = useCallback(async () => {
    if (mode === "cleanup") return runCleanupMode();

    stopRef.current = false;
    setIsProcessing(true);

    // Start the batch poller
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

    // Wait for all transcribing jobs to finish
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
  }, [mode, tasks, updateTask, onComplete, pollActiveJobs, runCleanupMode]);

  const handleStop = () => { stopRef.current = true; };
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
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => { if (!isProcessing) onOpenChange(false); }} />

      <div className="relative z-10 w-full max-w-[640px] mx-4 bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl flex flex-col max-h-[80vh]">
        
        {/* Header */}
        <div className="p-5 border-b border-zinc-800 shrink-0">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Batch Manager
                {isProcessing && <Loader2 className="w-4 h-4 animate-spin text-red-500" />}
              </h2>
              
              {/* Tab Switcher */}
              <div className="flex bg-zinc-900/50 p-1 rounded-lg border border-zinc-800/50 mt-3 w-fit">
                <button
                  onClick={() => !isProcessing && setMode("transcribe")}
                  disabled={isProcessing}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-md text-[11px] font-bold transition-all",
                    mode === "transcribe" 
                      ? "bg-zinc-800 text-white shadow-sm" 
                      : "text-zinc-500 hover:text-zinc-300 disabled:opacity-30"
                  )}
                >
                  <FileText className="w-3 h-3" />
                  Transcribe
                </button>
                <button
                  onClick={() => !isProcessing && setMode("cleanup")}
                  disabled={isProcessing}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-md text-[11px] font-bold transition-all",
                    mode === "cleanup" 
                      ? "bg-zinc-800 text-white shadow-sm" 
                      : "text-zinc-500 hover:text-zinc-300 disabled:opacity-30"
                  )}
                >
                  <Trash2 className="w-3 h-3" />
                  Audio Cleaner
                </button>
              </div>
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

          {/* Status Label */}
          <div className="mb-4">
             <p className="text-xs text-zinc-500">
                {isLoading ? "Scanning..." : mode === "transcribe" 
                  ? `${tasks.length} videos missing transcriptions`
                  : `${tasks.length} orphaned audio files found`}
              </p>
          </div>

          {/* Progress Bar */}
          {tasks.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-zinc-500">
                <span>{mode === "cleanup" ? "Cleanup Progress" : "Transcription Progress"}</span>
                <span>{pct}%</span>
              </div>
              <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                <div
                  className={cn(
                    "h-full transition-all duration-500 rounded-full",
                    mode === "cleanup" ? "bg-emerald-600" : "bg-red-600"
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex gap-3 text-[10px] uppercase tracking-wider font-bold">
                  <span className="text-emerald-500">{completed} done</span>
                  <span className="text-red-500">{failed} failed</span>
                  {mode === "transcribe" && <span className="text-amber-400">{active} active</span>}
                  <span className="text-zinc-600">{pending} pending</span>
                </div>
                <div className="flex items-center gap-2">
                  {!isProcessing && !isLoading && pending > 0 && (
                    <button
                      type="button"
                      onClick={runBatch}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-bold text-white transition-colors",
                        mode === "cleanup" ? "bg-emerald-600 hover:bg-emerald-500" : "bg-red-600 hover:bg-red-500"
                      )}
                    >
                      <Play className="w-3 h-3" />
                      {completed > 0 || failed > 0 ? "Resume" : mode === "cleanup" ? "Clean All" : "Start Batch"}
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
                <p className="text-xs uppercase tracking-widest font-black">Scanning Database</p>
              </div>
            ) : tasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-20">
                <CheckCircle2 className="w-7 h-7 text-emerald-500" />
                <p className="text-sm font-medium text-zinc-300">
                  {mode === "transcribe" ? "All videos are transcribed!" : "Storage is perfectly clean!"}
                </p>
              </div>
            ) : (
              tasks.map((task) => (
                <div
                  key={task.id}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all",
                    task.status === "processing" || task.status === "transcribing"
                      ? "bg-zinc-800/50 border-zinc-700"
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
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate text-zinc-200">{task.title}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className={cn(
                        "text-[9px] uppercase font-black tracking-wide",
                        task.status === "pending" && "text-zinc-600",
                        task.status === "processing" && "text-amber-400",
                        task.status === "transcribing" && "text-amber-400",
                        task.status === "completed" && "text-emerald-500",
                        task.status === "error" && "text-red-500",
                      )}>
                        {task.status === "processing" && mode === "cleanup" ? "deleting..." : task.status}
                      </span>
                    </div>
                    {task.subStatus && (
                      <p className="text-[9px] text-zinc-500 truncate mt-0.5 italic">{task.subStatus}</p>
                    )}
                  </div>

                  <div className="shrink-0">
                    {task.status === "completed" && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                    {task.status === "error" && <AlertCircle className="w-4 h-4 text-red-500" />}
                    {(task.status === "processing" || task.status === "transcribing") && <Loader2 className="w-4 h-4 animate-spin text-zinc-600" />}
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
