"use client";

import { useState, memo, useMemo, useRef, useEffect } from "react";
import useSWR from "swr";
import {
  ListTree,
  Plus,
  Trash2,
  Clock,
  Play,
  Save,
  X,
  RefreshCw,
  Edit2,
  Mic2,
  Flag,
  Users,
  Tv2,
  MoreVertical,
  Loader2,
  Sparkles
} from "lucide-react";
import {
  getVideoChaptersAction,
  createVideoChapterAction,
  updateVideoChapterAction,
  deleteVideoChapterAction,
  magicLoadChaptersAction,
  deleteAllVideoChaptersAction,
  getChapterGenerationStatusAction
} from "@/app/admin/youtube-videos/actions";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ChaptersTabProps {
  videoId: string;
  youtubeId: string;
  currentTime?: number;
  onSeek?: (time: number) => void;
}

const CHAPTER_TYPES = [
  { value: "round", label: "Battle Round", icon: Mic2, color: "text-neutral-300", bg: "bg-white text-black/10" },
  { value: "coin_toss", label: "Coin Toss", icon: Flag, color: "text-blue-500", bg: "bg-blue-500/10" },
  { value: "judging", label: "Judging / Decision", icon: Users, color: "text-neutral-300", bg: "bg-white text-black/10" },
  { value: "interview", label: "Post-Battle Interview", icon: Tv2, color: "text-green-500", bg: "bg-green-500/10" },
  { value: "promo", label: "Promo / Intro", icon: Play, color: "text-neutral-500", bg: "bg-neutral-500/10" },
];

const formatSecondsToTimestamp = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  return `${m}:${s.toString().padStart(2, "0")}`;
};

const parseTimestampToSeconds = (timestamp: string) => {
  if (!timestamp) return 0;
  const parts = timestamp.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
};

const ChapterRow = memo(({
  chapter,
  isActive,
  onSeek,
  onEdit,
  onDelete,
  innerRef
}: {
  chapter: any,
  isActive: boolean,
  onSeek?: (time: number) => void,
  onEdit: (chapter: any) => void,
  onDelete: (id: string) => void,
  innerRef: (el: HTMLDivElement | null) => void
}) => {
  const typeInfo = CHAPTER_TYPES.find(t => t.value === chapter.chapter_type) || CHAPTER_TYPES[4];
  const startSeconds = parseTimestampToSeconds(chapter.timestamp_start);

  return (
    <div
      ref={innerRef}
      className={cn(
        "group flex items-center gap-4 py-2 transition-all duration-150 px-6 cursor-pointer border-l-2",
        isActive
          ? "opacity-100 bg-white/[0.06] border-l-purple-500 "
          : "opacity-60 hover:opacity-100 hover:bg-white/[0.03] border-l-transparent"
      )}
      onClick={() => onSeek?.(startSeconds)}
    >
      <span className={cn(
        "text-[10px] font-mono tabular-nums w-10 shrink-0 transition-colors text-center",
        isActive ? "text-neutral-300 font-bold" : "text-neutral-500"
      )}>
        {chapter.timestamp_start}
      </span>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={cn(
            "text-sm font-medium truncate transition-colors",
            isActive ? "text-white" : "text-neutral-300"
          )}>
            {chapter.chapter_title}
          </span>
          <div className={cn(
            "h-1 w-1 rounded-none shrink-0",
            isActive ? "bg-white text-black" : "bg-neutral-800"
          )} />
          <span className={cn(
            "text-[9px] font-bold uppercase tracking-widest transition-colors",
            isActive ? typeInfo.color : "text-neutral-600"
          )}>
            {typeInfo.label}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        <button
          onClick={(e) => { e.stopPropagation(); onEdit(chapter); }}
          className="p-1.5 hover:bg-neutral-800 text-neutral-500 hover:text-white rounded-none transition-colors"
          title="Edit"
        >
          <Edit2 size={12} />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(chapter.id); }}
          className="p-1.5 hover:bg-neutral-800 text-neutral-500 hover:text-neutral-300 rounded-none transition-colors"
          title="Delete"
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
});

ChapterRow.displayName = "ChapterRow";

const YoutubeVideoChaptersTab = ({ videoId, youtubeId, currentTime = 0, onSeek }: ChaptersTabProps) => {
  const { data: chaptersData, mutate } = useSWR(
    videoId ? `chapters-${videoId}` : null,
    () => getVideoChaptersAction(videoId)
  );

  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isMagicLoading, setIsMagicLoading] = useState(false);
  const [confirmMagic, setConfirmMagic] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [magicSource, setMagicSource] = useState<'utterances' | 'youtube'>('utterances');
  const [formData, setFormData] = useState({
    chapter_title: "",
    chapter_type: "round",
    timestamp_start: "0:00",
    timestamp_end: ""
  });

  const chapters = (chaptersData?.ok ? chaptersData.data : []) as any[];
  const chapterRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Active chapter tracking
  const activeChapterId = useMemo(() => {
    if (!chapters.length) return null;
    
    // Sort chapters by start time
    const sorted = [...chapters].sort((a, b) => 
      parseTimestampToSeconds(a.timestamp_start) - parseTimestampToSeconds(b.timestamp_start)
    );

    let active = null;
    for (let i = 0; i < sorted.length; i++) {
      const start = parseTimestampToSeconds(sorted[i].timestamp_start);
      const end = sorted[i].timestamp_end 
        ? parseTimestampToSeconds(sorted[i].timestamp_end) 
        : (sorted[i+1] ? parseTimestampToSeconds(sorted[i+1].timestamp_start) : Infinity);

      if (currentTime >= start && currentTime < end) {
        active = sorted[i].id;
        break;
      }
    }
    return active;
  }, [currentTime, chapters]);

  // Auto-scroll logic
  useEffect(() => {
    if (activeChapterId && !isAdding) {
      chapterRefs.current[activeChapterId]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeChapterId, isAdding]);

  const handleCaptureStart = () => {
    setFormData(prev => ({ ...prev, timestamp_start: formatSecondsToTimestamp(currentTime) }));
  };

  const handleCaptureEnd = () => {
    setFormData(prev => ({ ...prev, timestamp_end: formatSecondsToTimestamp(currentTime) }));
  };

  const handleSave = async () => {
    if (!formData.chapter_title || !formData.timestamp_start) {
      toast.error("Title and Start Time are required");
      return;
    }

    setIsSaving(true);
    const payload = new FormData();
    payload.append("video_id", videoId);
    payload.append("chapter_title", formData.chapter_title);
    payload.append("chapter_type", formData.chapter_type);
    payload.append("timestamp_start", formData.timestamp_start);
    payload.append("timestamp_end", formData.timestamp_end);

    try {
      let result;
      if (editingId) {
        payload.append("id", editingId);
        result = await updateVideoChapterAction(payload);
      } else {
        result = await createVideoChapterAction(payload);
      }

      if (result.ok) {
        toast.success(editingId ? "Chapter updated" : "Chapter created");
        setIsAdding(false);
        setEditingId(null);
        setFormData({ chapter_title: "", chapter_type: "round", timestamp_start: "0:00", timestamp_end: "" });
        mutate();
      } else {
        toast.error(result.error);
      }
    } catch (err) {
      toast.error("Failed to save chapter");
    } finally {
      setIsSaving(false);
    }
  };

  const handleMagicLoad = async () => {
    if (!confirmMagic) {
      setConfirmMagic(true);
      setTimeout(() => setConfirmMagic(false), 3000);
      return;
    }
    setConfirmMagic(false);
    setIsMagicLoading(true);
    try {
      const result = await magicLoadChaptersAction(videoId, magicSource);
      if (result.ok) {
        let finished = false;
        while (!finished && isMountedRef.current) {
          await new Promise(resolve => setTimeout(resolve, 3000));
          if (!isMountedRef.current) break;

          const statusRes = await getChapterGenerationStatusAction(videoId);
          if (statusRes.ok) {
            if (statusRes.status === "completed") {
              if (isMountedRef.current) {
                toast.success("Magic Load successful! Chapters generated.");
                mutate();
              }
              finished = true;
            } else if (statusRes.status === "error") {
              if (isMountedRef.current) {
                toast.error(statusRes.error || "AI failed to identify chapters.");
              }
              finished = true;
            }
          } else {
            if (isMountedRef.current) {
              toast.error(statusRes.error || "Failed to check status.");
            }
            finished = true;
          }
        }
      } else {
        toast.error(result.error);
      }
    } catch (err) {
      toast.error("Magic Load failed. Check console for details.");
    } finally {
      if (isMountedRef.current) {
        setIsMagicLoading(false);
      }
    }
  };


  const handleDeleteAll = async () => {
    if (!confirmDeleteAll) {
      setConfirmDeleteAll(true);
      // Auto-reset after 3s if user doesn't confirm
      setTimeout(() => setConfirmDeleteAll(false), 3000);
      return;
    }
    setConfirmDeleteAll(false);
    setIsDeletingAll(true);
    try {
      const result = await deleteAllVideoChaptersAction(videoId);
      if (result.ok) {
        toast.success("All chapters deleted.");
        mutate();
      } else {
        console.error("[handleDeleteAll] server error:", result.error);
        toast.error(result.error);
      }
    } catch (err) {
      console.error("[handleDeleteAll] caught:", err);
      toast.error("Failed to delete all chapters.");
    } finally {
      setIsDeletingAll(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this chapter? This cannot be undone.")) return;
    try {
      const result = await deleteVideoChapterAction(id);
      if (result.ok) {
        toast.success("Chapter deleted");
        mutate();
      } else {
        toast.error(result.error);
      }
    } catch (err) {
      toast.error("Failed to delete chapter");
    }
  };

  const handleEdit = (chapter: any) => {
    setEditingId(chapter.id);
    setFormData({
      chapter_title: chapter.chapter_title,
      chapter_type: chapter.chapter_type,
      timestamp_start: chapter.timestamp_start,
      timestamp_end: chapter.timestamp_end || ""
    });
    setIsAdding(true);
  };

  return (
    <div className="flex flex-col h-full bg-black">
      {/* Transcription Bar Style Guideline (Strict) */}
      <div className="flex shrink-0 items-center justify-between border-b border-neutral-900 bg-black/90 px-6 py-3 backdrop-blur-md sticky top-0 z-50">
        <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-neutral-100">Chapters</h3>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            {!isAdding ? (
              <>
                <div className="h-4 w-[1px] bg-neutral-800/50 mx-1" />
                <button
                  onClick={handleMagicLoad}
                  disabled={isMagicLoading}
                  className={cn(
                    "flex items-center gap-1.5 rounded-none h-8 transition-all shrink-0",
                    isMagicLoading 
                      ? "px-4 bg-white text-black/20 text-neutral-400 border border-purple-500/30" 
                      : confirmMagic
                        ? "px-4 bg-white text-black text-white -[0_0_20px_rgba(147,51,234,0.4)]"
                        : "w-8 justify-center opacity-40 hover:opacity-100 hover:bg-purple-900/30 text-neutral-400 hover:text-purple-300"
                  )}
                  title={isMagicLoading ? "Analyzing..." : confirmMagic ? "Click again to confirm AI Generation" : "Generate AI Chapters via Transcript"}
                >
                  {isMagicLoading ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span className="text-[9px] font-black uppercase tracking-widest animate-pulse">Analyzing</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} />
                      {confirmMagic && <span className="text-[9px] font-black uppercase tracking-widest">Magic?</span>}
                    </>
                  )}
                </button>
                <div className="h-4 w-[1px] bg-neutral-800/50 mx-1" />
                <button
                  onClick={() => mutate()}
                  className="rounded-none h-8 w-8 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white shrink-0"
                  title="Refresh Timeline"
                >
                  <RefreshCw size={14} />
                </button>
                {chapters.length > 0 && (
                  <button
                    onClick={handleDeleteAll}
                    disabled={isDeletingAll}
                    className={cn(
                      "flex items-center gap-1.5 rounded-none h-8 transition-all shrink-0 disabled:opacity-20",
                      confirmDeleteAll
                        ? "px-3 bg-white text-black text-white text-[9px] font-black uppercase tracking-widest"
                        : "w-8 justify-center opacity-40 hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-300"
                    )}
                    title={confirmDeleteAll ? "Click again to confirm" : "Delete All Chapters"}
                  >
                    {isDeletingAll
                      ? <Loader2 size={14} className="animate-spin" />
                      : <Trash2 size={14} />
                    }
                    {confirmDeleteAll && !isDeletingAll && <span>Sure?</span>}
                  </button>
                )}
                <button
                  onClick={() => {
                    setIsAdding(true);
                    setEditingId(null);
                    setFormData({ chapter_title: "", chapter_type: "round", timestamp_start: formatSecondsToTimestamp(currentTime), timestamp_end: "" });
                  }}
                  className="flex items-center gap-2 px-5 py-2 rounded-none bg-white text-black hover:bg-white text-[10px] font-black uppercase tracking-widest text-white transition-all -[0_0_20px_rgba(220,38,38,0.2)]"
                >
                  <Plus size={14} />
                  Add
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsAdding(false)}
                  className="flex items-center gap-2 px-4 py-2 rounded-none hover:bg-neutral-900 text-[10px] font-black uppercase tracking-widest text-neutral-500 transition-all"
                >
                  <X size={12} />
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex items-center gap-2 px-5 py-2 rounded-none bg-white text-black hover:bg-neutral-200 text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-50"
                >
                  {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  Save
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden bg-black/50 custom-scrollbar">
        {isAdding && (
          <div className="p-8 border-b border-neutral-900 bg-neutral-900/20 animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-6">
                <div className="space-y-2">
                  <Label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest ml-1">Segment Title</Label>
                  <Input
                    value={formData.chapter_title}
                    onChange={(e) => setFormData(prev => ({ ...prev, chapter_title: e.target.value }))}
                    placeholder="e.g. Round 1"
                    className="bg-black border-neutral-800 focus:border-purple-500/50 transition-all rounded-none h-10 text-xs"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest ml-1">Category</Label>
                  <Select
                    value={formData.chapter_type}
                    onValueChange={(val) => setFormData(prev => ({ ...prev, chapter_type: val }))}
                  >
                    <SelectTrigger className="bg-black border-neutral-800 rounded-none h-10 text-xs">
                      <SelectValue placeholder="Type" />
                    </SelectTrigger>
                    <SelectContent className="bg-neutral-900 border-neutral-800">
                      {CHAPTER_TYPES.map(type => (
                        <SelectItem key={type.value} value={type.value} className="focus:bg-neutral-800 text-xs">
                          <div className="flex items-center gap-2">
                            <type.icon size={12} className={type.color} />
                            <span>{type.label}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest ml-1 flex items-center justify-between">
                    Start
                    <button onClick={handleCaptureStart} className="text-[8px] text-neutral-300 font-bold hover:underline tracking-tight">SYNC PLAYHEAD</button>
                  </Label>
                  <Input
                    value={formData.timestamp_start}
                    onChange={(e) => setFormData(prev => ({ ...prev, timestamp_start: e.target.value }))}
                    className="bg-black border-neutral-800 font-mono text-center rounded-none h-10 text-xs"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest ml-1 flex items-center justify-between">
                    End
                    <button onClick={handleCaptureEnd} className="text-[8px] text-neutral-300 font-bold hover:underline tracking-tight">SYNC PLAYHEAD</button>
                  </Label>
                  <Input
                    value={formData.timestamp_end}
                    onChange={(e) => setFormData(prev => ({ ...prev, timestamp_end: e.target.value }))}
                    className="bg-black border-neutral-800 font-mono text-center rounded-none h-10 text-xs"
                    placeholder="Auto"
                  />
                </div>
                <div className="col-span-2 pt-4">
                  <p className="text-[9px] text-neutral-600 font-medium mb-4 italic">
                    Note: Leaving 'End' empty will automatically set it to the start of the next segment.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="py-2">
          {chapters.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-32 opacity-20">
              <div className="h-12 w-12 rounded-none bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-700 mb-4">
                <ListTree size={24} />
              </div>
              <h4 className="text-sm font-bold text-neutral-400 mb-1">No Chapters</h4>
              <p className="text-xs text-neutral-600 max-w-[240px]">
                Define rounds, decisions, and interviews to help users navigate the battle.
              </p>
            </div>
          ) : (
            chapters.map((chapter) => (
              <ChapterRow
                key={chapter.id}
                chapter={chapter}
                isActive={activeChapterId === chapter.id}
                onSeek={onSeek}
                onEdit={handleEdit}
                onDelete={handleDelete}
                innerRef={(el) => { if (el) chapterRefs.current[chapter.id] = el; }}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default YoutubeVideoChaptersTab;
