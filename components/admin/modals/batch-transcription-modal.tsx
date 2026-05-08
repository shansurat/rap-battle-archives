"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  Youtube, 
  Play,
  Pause,
  RotateCcw
} from "lucide-react";
import { startTranscriptionAction, checkTranscriptionStatusAction } from "@/app/admin/youtube-videos/actions";
import { cn } from "@/lib/utils";

type TaskStatus = "pending" | "processing" | "transcribing" | "completed" | "error";

type TranscriptionTask = {
  id: string;
  youtube_id: string;
  title: string;
  status: TaskStatus;
  error?: string;
  assemblyId?: string;
};

type BatchTranscriptionModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: TranscriptionTask[];
  onComplete?: () => void;
};

export function BatchTranscriptionModal({
  open,
  onOpenChange,
  tasks: initialTasks,
  onComplete
}: BatchTranscriptionModalProps) {
  const [tasks, setTasks] = useState<TranscriptionTask[]>(initialTasks);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentTaskIndex, setCurrentTaskIndex] = useState(-1);

  // Initialize tasks when modal opens
  useEffect(() => {
    if (open && tasks.length === 0 && initialTasks.length > 0) {
      setTasks(initialTasks);
    }
  }, [open, initialTasks, tasks.length]);

  const updateTask = useCallback((id: string, updates: Partial<TranscriptionTask>) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  }, []);

  const processNextTask = useCallback(async () => {
    const nextIndex = tasks.findIndex(t => t.status === "pending");
    if (nextIndex === -1) {
      setIsProcessing(false);
      onComplete?.();
      return;
    }

    setCurrentTaskIndex(nextIndex);
    const task = tasks[nextIndex];
    updateTask(task.id, { status: "processing" });

    try {
      // 1. Start Transcription
      const startRes = await startTranscriptionAction(task.id, task.youtube_id);
      if (!startRes.ok) {
        throw new Error(startRes.error || "Failed to start");
      }
      
      const assemblyId = startRes.id;
      if (!assemblyId) {
        throw new Error("No assembly ID returned from transcription start");
      }
      updateTask(task.id, { status: "transcribing", assemblyId });

      // 2. Poll Status
      let isDone = false;
      while (!isDone) {
        await new Promise(r => setTimeout(r, 5000)); // Poll every 5s
        const statusRes = await checkTranscriptionStatusAction(assemblyId, task.id);
        
        if (!statusRes.ok) {
          throw new Error(statusRes.error || "Status check failed");
        }

        if (statusRes.status === "completed") {
          updateTask(task.id, { status: "completed" });
          isDone = true;
        } else if (statusRes.status === "error") {
          throw new Error("AssemblyAI reported an error");
        }
      }
    } catch (err: any) {
      updateTask(task.id, { status: "error", error: err.message });
    }

    // Continue to next
    setCurrentTaskIndex(-1);
  }, [tasks, updateTask, onComplete]);

  useEffect(() => {
    if (isProcessing && currentTaskIndex === -1) {
      processNextTask();
    }
  }, [isProcessing, currentTaskIndex, processNextTask]);

  const completedCount = tasks.filter(t => t.status === "completed").length;
  const errorCount = tasks.filter(t => t.status === "error").length;
  const progress = tasks.length > 0 ? ((completedCount + errorCount) / tasks.length) * 100 : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] bg-zinc-950 border-zinc-800 text-white p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2 border-b border-zinc-800">
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-xl flex items-center gap-2">
                Batch Transcription
                {isProcessing && <Loader2 className="w-4 h-4 animate-spin text-red-500" />}
              </DialogTitle>
              <DialogDescription className="text-zinc-500 mt-1">
                Processing {tasks.length} videos without transcripts
              </DialogDescription>
            </div>
            {!isProcessing && tasks.some(t => t.status === "pending") && (
              <Button 
                onClick={() => setIsProcessing(true)} 
                className="bg-red-600 hover:bg-red-500"
              >
                <Play className="w-4 h-4 mr-2" />
                Start Batch
              </Button>
            )}
            {isProcessing && (
              <Button 
                variant="outline" 
                onClick={() => setIsProcessing(false)}
                className="border-zinc-800 hover:bg-zinc-900"
              >
                <Pause className="w-4 h-4 mr-2" />
                Pause
              </Button>
            )}
          </div>
          
          <div className="mt-6 space-y-2">
            <div className="flex justify-between text-xs font-mono text-zinc-500">
              <span>PROGRESS</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-1.5 bg-zinc-900" />
            <div className="flex gap-4 text-[10px] uppercase tracking-wider font-bold">
              <span className="text-emerald-500">{completedCount} Completed</span>
              <span className="text-red-500">{errorCount} Failed</span>
              <span className="text-zinc-600">{tasks.length - completedCount - errorCount} Remaining</span>
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="h-[400px] p-6">
          <div className="space-y-3">
            {tasks.map((task, idx) => (
              <div 
                key={task.id}
                className={cn(
                  "flex items-center gap-4 p-3 rounded-lg border transition-all",
                  task.status === "processing" || task.status === "transcribing" 
                    ? "bg-red-500/5 border-red-500/20" 
                    : "bg-zinc-900/50 border-zinc-800/50"
                )}
              >
                <div className="relative w-12 aspect-video rounded bg-zinc-800 overflow-hidden shrink-0 border border-zinc-700/50">
                  <img 
                    src={`https://img.youtube.com/vi/${task.youtube_id}/default.jpg`} 
                    alt="" 
                    className="w-full h-full object-cover opacity-60"
                  />
                  {(task.status === "processing" || task.status === "transcribing") && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                    </div>
                  )}
                </div>

                <div className="flex-grow min-w-0">
                  <p className="text-sm font-medium truncate text-zinc-200">
                    {task.title}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={cn(
                      "text-[10px] uppercase font-bold tracking-tight",
                      task.status === "pending" && "text-zinc-600",
                      task.status === "processing" && "text-red-400",
                      task.status === "transcribing" && "text-amber-400",
                      task.status === "completed" && "text-emerald-500",
                      task.status === "error" && "text-red-600"
                    )}>
                      {task.status}
                    </span>
                    {task.error && (
                      <span className="text-[10px] text-red-500/60 truncate italic">
                        — {task.error}
                      </span>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  {task.status === "completed" && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                  {task.status === "error" && <AlertCircle className="w-5 h-5 text-red-600" />}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        <div className="p-4 border-t border-zinc-800 flex justify-end gap-3">
          <Button 
            variant="ghost" 
            onClick={() => onOpenChange(false)}
            className="text-zinc-400 hover:text-white"
          >
            Close
          </Button>
          {(completedCount > 0 || errorCount > 0) && !isProcessing && (
            <Button 
              variant="outline" 
              onClick={() => {
                setTasks(prev => prev.map(t => t.status === "error" ? { ...t, status: "pending", error: undefined } : t));
              }}
              className="border-zinc-800 hover:bg-zinc-900"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Retry Failed
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
