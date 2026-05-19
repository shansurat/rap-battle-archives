"use client";

import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import useSWR from "swr";
import {
  createYoutubeVideoAction,
  deleteYoutubeVideoAction,
  getYoutubeVideosCountEstimateAction,
} from "./actions";
import { BatchManagerSheet } from "@/components/admin/modals/batch-manager-sheet";
import YoutubeVideoForm from "@/components/admin/forms/youtube-video-form";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Eye,
  Youtube,
  History,
  FileText,
  RefreshCw,
} from "lucide-react";
import { format } from "date-fns";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { VideoManagementSheet } from "@/components/admin/sections/video-management-sheet";

type VideoRow = {
  id: string;
  youtube_id: string;
  youtube_title: string;
  duration_seconds: number | null;
  view_count: number;
  published_at: string | null;
  audio_storage_path: string | null;
  youtube_video_transcriptions?: Array<{ id: string }>;
  created_at?: string;
  updated_at?: string;
};

const formatViews = (views: number) => {
  if (views >= 1000000) return (views / 1000000).toFixed(1) + "M";
  if (views >= 1000) return (views / 1000).toFixed(1) + "K";
  return views.toString();
};

const formatDuration = (seconds: number | null) => {
  if (!seconds) return "0:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  return `${m}:${s.toString().padStart(2, "0")}`;
};

const formatHumanReadableDate = (dateString: string | null | undefined) => {
  if (!dateString) return "—";
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

export default function YoutubeVideosAdminPage() {
  const [headerActionsRoot, setHeaderActionsRoot] = useState<HTMLElement | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [loadedVideoDetails, setLoadedVideoDetails] = useState<{ title: string; youtube_id: string } | null>(null);

  useEffect(() => {
    if (!isAddOpen) {
      setLoadedVideoDetails(null);
    }
  }, [isAddOpen]);

  const [editingVideo, setEditingVideo] = useState<VideoRow | null>(null);
  
  // Batch Transcription State
  const [isBatchOpen, setIsBatchOpen] = useState(false);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ current: number; total: number } | null>(null);
  
  const sortColumns: Array<{ label: string; value: keyof VideoRow }> = [
    { label: "Title", value: "youtube_title" },
    { label: "YouTube ID", value: "youtube_id" },
    { label: "Views", value: "view_count" },
    { label: "Duration", value: "duration_seconds" },
    { label: "Published At", value: "published_at" },
    { label: "Added At", value: "created_at" },
    { label: "Last Updated At", value: "updated_at" },
    { label: "Transcribed", value: "youtube_video_transcriptions" as any },
  ];

  const [sortBy, setSortBy] = useState<keyof VideoRow>("published_at");
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const { data: estimateData } = useSWR("youtube-videos-count-estimate", getYoutubeVideosCountEstimateAction);
  const totalRecords = estimateData?.ok ? estimateData.count : 0;
  const [page, setPage] = useState(1);
  const [initialTab, setInitialTab] = useState<"details" | "transcription" | "chapters">("details");

  const fetchVideos = async (): Promise<VideoRow[]> => {
    const supabase = createClient();
    let allData: any[] = [];
    const FETCH_CHUNK_SIZE = 1000;
    let from = 0;
    let to = FETCH_CHUNK_SIZE - 1;
    let hasMore = true;

    while (hasMore) {
      const { data, error } = await supabase
        .from("youtube_videos")
        .select("*, youtube_video_transcriptions(id)")
        .order("published_at", { ascending: false })
        .range(from, to);

      if (error) throw error;

      if (data && data.length > 0) {
        allData = [...allData, ...data];
        if (data.length < FETCH_CHUNK_SIZE) {
          hasMore = false;
        } else {
          from += FETCH_CHUNK_SIZE;
          to += FETCH_CHUNK_SIZE;
        }
      } else {
        hasMore = false;
      }
    }

    return allData as VideoRow[];
  };

  const { data: videos = [], error, isLoading, mutate } = useSWR<VideoRow[]>("admin-youtube-videos", fetchVideos, {

    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    keepPreviousData: true,
  });

  useEffect(() => {
    setHeaderActionsRoot(document.getElementById("admin-header-actions"));

    // Set up Realtime subscription
    const supabase = createClient();
    const channel = supabase
      .channel('youtube_videos_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'youtube_videos'
        },
        () => {
          console.log("Realtime update detected, mutating videos...");
          mutate();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [mutate]);


  const handleHeaderSort = (column: keyof VideoRow) => {
    if (sortBy === column) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(column);
      setSortAsc(true);
    }
    setPage(1);
  };

  const renderSortIndicator = (column: keyof VideoRow) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={14} />;
    }

    return sortAsc ? (
      <ArrowUp size={14} className="text-red-500" />
    ) : (
      <ArrowDown size={14} className="text-red-500" />
    );
  };

  const renderColumnLabelColor = (column: keyof VideoRow) => {
    if (sortBy === column) return "text-red-400";
    return "";
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this video?")) return;
    const result = await deleteYoutubeVideoAction(id);
    if (result.ok) {
      mutate();
      setEditingVideo(null);
    } else {
      alert(result.error);
    }
  };

  let filteredVideos = filter.trim() === "" 
    ? videos 
    : videos.filter(v => 
        (v.youtube_title && v.youtube_title.toLowerCase().includes(filter.toLowerCase())) ||
        (v.youtube_id && v.youtube_id.toLowerCase().includes(filter.toLowerCase())) ||
        (v.id && v.id.toLowerCase().includes(filter.toLowerCase()))
      );

  filteredVideos = [...filteredVideos].sort((a, b) => {
    let aVal: any = a[sortBy];
    let bVal: any = b[sortBy];

    // Special handling for transcription status sorting
    if (sortBy === ("youtube_video_transcriptions" as any)) {
      const aHas = a.youtube_video_transcriptions && (Array.isArray(a.youtube_video_transcriptions) ? a.youtube_video_transcriptions.length > 0 : true);
      const bHas = b.youtube_video_transcriptions && (Array.isArray(b.youtube_video_transcriptions) ? b.youtube_video_transcriptions.length > 0 : true);
      aVal = aHas ? 1 : 0;
      bVal = bHas ? 1 : 0;
    } else {
      aVal = aVal ?? "";
      bVal = bVal ?? "";
    }

    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });

  const totalPages = Math.ceil(filteredVideos.length / pageSize) || 1;
  const currentPage = Math.min(page, totalPages);
  const paginatedVideos = filteredVideos.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap justify-end">
      <div className="relative" ref={sortDropdownRef}>
        <button
          type="button"
          className="rounded border border-zinc-700 bg-zinc-900 text-sm px-3 py-1.5 flex items-center justify-between min-w-[220px] hover:bg-zinc-800 transition-colors"
          onClick={() => setSortDropdownOpen(!sortDropdownOpen)}
        >
          <span className="truncate">{sortColumns.find(opt => opt.value === sortBy)?.label}</span>
          <span className="ml-4 flex items-center gap-2">
            <span className={cn(
              "px-2 py-0.5 rounded text-xs border border-zinc-700",
              sortAsc ? "bg-zinc-800 text-zinc-200" : "bg-zinc-900 text-zinc-400"
            )}>
              {sortAsc ? "Asc" : "Desc"}
            </span>
            <ChevronDown size={16} />
          </span>
        </button>
        {sortDropdownOpen && (
          <div className="absolute right-0 mt-1 w-full bg-zinc-900 border border-zinc-700 rounded shadow-lg z-50 overflow-hidden">
            {sortColumns.map(opt => (
              <button
                key={opt.value}
                className={cn(
                  "w-full text-left px-3 py-2 text-sm hover:bg-zinc-800 transition-colors",
                  sortBy === opt.value ? "bg-zinc-800 text-red-500 font-semibold" : "text-zinc-200"
                )}
                onClick={() => {
                  setSortBy(opt.value);
                  setSortDropdownOpen(false);
                  setPage(1);
                }}
              >
                {opt.label}
              </button>
            ))}
            <div className="border-t border-zinc-800 mt-1 flex items-center justify-between px-3 py-2">
              <span className="text-xs text-zinc-400">Sort direction</span>
              <button
                className={cn(
                  "rounded border border-zinc-700 px-2 py-0.5 text-xs ml-2",
                  sortAsc ? "bg-zinc-800 text-zinc-200" : "bg-zinc-900 text-zinc-400"
                )}
                onClick={() => {
                  setSortAsc(!sortAsc);
                  setPage(1);
                }}
              >
                {sortAsc ? "Asc" : "Desc"}
              </button>
            </div>
          </div>
        )}
      </div>
      <input
        type="text"
        value={filter}
        onChange={(e) => {
          setFilter(e.target.value);
          setPage(1);
        }}
        placeholder="Filter videos..."
        className="rounded border border-zinc-700 bg-zinc-900 text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-600 min-w-[180px] text-zinc-100"
      />
      <button
        type="button"
        onClick={() => setIsBatchOpen(true)}
        className="bg-zinc-800 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-zinc-700 transition-colors border border-zinc-700"
      >
        Batch Pipeline
      </button>

      {syncProgress && (
        <div className="flex items-center gap-3 bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5 min-w-[200px] text-[10px] tracking-tight">
          <div className="flex-1 min-w-[120px]">
            <div className="flex justify-between text-[9px] font-black uppercase text-zinc-500 mb-1">
              <span>Syncing</span>
              <span className="text-zinc-300 tabular-nums font-mono">{syncProgress.current} / {syncProgress.total}</span>
            </div>
            <div className="w-full h-1 bg-zinc-800 rounded-full overflow-hidden">
              <div 
                className="h-full bg-red-600 transition-all duration-300"
                style={{ width: `${(syncProgress.current / syncProgress.total) * 100}%` }}
              />
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        disabled={isSyncingAll}
        onClick={async () => {
          if (!videos || videos.length === 0) {
            alert("No videos available to sync.");
            return;
          }
          if (!confirm(`Are you sure you want to sync ALL ${videos.length} videos? This will consume YouTube API quota.`)) return;
          
          setIsSyncingAll(true);
          setSyncProgress({ current: 0, total: videos.length });
          
          try {
            const BATCH_SIZE = 50;
            const videoIds = videos.map(v => v.id);
            let updatedCount = 0;
            let failedCount = 0;

            for (let i = 0; i < videoIds.length; i += BATCH_SIZE) {
              const chunk = videoIds.slice(i, i + BATCH_SIZE);
              
              const response = await fetch("/api/videos/sync", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ videoIds: chunk }),
              });

              const result = await response.json();
              if (response.ok && result.results) {
                updatedCount += result.results.updated;
                failedCount += result.results.failed;
                setSyncProgress({ current: Math.min(i + BATCH_SIZE, videoIds.length), total: videoIds.length });
              } else {
                console.error("Batch sync failed:", result.error);
                failedCount += chunk.length;
                setSyncProgress({ current: Math.min(i + BATCH_SIZE, videoIds.length), total: videoIds.length });
              }
            }
            
            alert(`Sync completed: ${updatedCount} updated, ${failedCount} failed.`);
            mutate();
          } catch (err) {
            console.error(err);
            alert("An error occurred during sync");
          } finally {
            setIsSyncingAll(false);
            setSyncProgress(null);
          }
        }}
        className="bg-zinc-800 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-zinc-700 transition-colors border border-zinc-700 flex items-center gap-2"
      >
        <RefreshCw size={14} className={cn(isSyncingAll && "animate-spin")} />
        {isSyncingAll ? "Syncing..." : "Sync All"}
      </button>

      <button
        type="button"
        onClick={() => setIsAddOpen(true)}
        className="bg-red-600 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-red-500 transition-colors"
      >
        Add New Video
      </button>
    </div>
  );

  return (
    <TooltipProvider delayDuration={0}>
      <div className="w-full flex h-full flex-col">
      {headerActionsRoot && createPortal(headerActions, headerActionsRoot)}

      <div className="flex flex-col flex-1 min-h-0">
        <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
          <table className="w-full min-w-[1580px] border-separate border-spacing-0 text-left text-xs table-fixed">
            <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold sticky top-0 z-50 shadow-sm">
              <tr>
                <th 
                  className="sticky left-0 top-0 z-50 min-w-[320px] w-[320px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white transition-colors uppercase font-bold text-xs text-zinc-400"
                  onClick={() => handleHeaderSort("youtube_title")}
                >
                  <div className="flex w-full items-center justify-between gap-2 uppercase">
                    <span className={renderColumnLabelColor("youtube_title")}>Video</span>
                    {renderSortIndicator("youtube_title")}
                  </div>
                </th>
                <th 
                  className="sticky top-0 z-40 min-w-[120px] w-[120px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white transition-colors"
                  onClick={() => handleHeaderSort("duration_seconds")}
                >
                  <div className="flex w-full items-center justify-between gap-2 uppercase">
                    <span className={renderColumnLabelColor("duration_seconds")}>Duration</span>
                    {renderSortIndicator("duration_seconds")}
                  </div>
                </th>
                <th 
                  className="sticky top-0 z-40 min-w-[100px] w-[100px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white transition-colors"
                  onClick={() => handleHeaderSort("youtube_video_transcriptions" as any)}
                >
                  <div className="flex w-full items-center justify-between gap-2 uppercase">
                    <span className={renderColumnLabelColor("youtube_video_transcriptions" as any)}>Trans</span>
                    {renderSortIndicator("youtube_video_transcriptions" as any)}
                  </div>
                </th>
                <th 
                  className="sticky top-0 z-40 min-w-[120px] w-[120px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white transition-colors"
                  onClick={() => handleHeaderSort("view_count")}
                >
                  <div className="flex w-full items-center justify-between gap-2 uppercase">
                    <span className={renderColumnLabelColor("view_count")}>Views</span>
                    {renderSortIndicator("view_count")}
                  </div>
                </th>
                <th 
                  className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white transition-colors"
                  onClick={() => handleHeaderSort("published_at")}
                >
                  <div className="flex w-full items-center justify-between gap-2 uppercase">
                    <span className={renderColumnLabelColor("published_at")}>Published At</span>
                    {renderSortIndicator("published_at")}
                  </div>
                </th>
                <th 
                  className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 border-r border-zinc-600/50 hover:text-white transition-colors"
                  onClick={() => handleHeaderSort("created_at")}
                >
                  <div className="flex w-full items-center justify-between gap-2 uppercase">
                    <span className={renderColumnLabelColor("created_at")}>Added At</span>
                    {renderSortIndicator("created_at")}
                  </div>
                </th>
                <th 
                  className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-zinc-800 p-2.5 hover:text-white transition-colors"
                  onClick={() => handleHeaderSort("updated_at")}
                >
                  <div className="flex w-full items-center justify-between gap-2 uppercase">
                    <span className={renderColumnLabelColor("updated_at")}>Last Updated At</span>
                    {renderSortIndicator("updated_at")}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {isLoading ? (
                Array.from({ length: Math.max(pageSize, 16) }).map((_, i) => (
                  <tr key={i} className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10" style={{ opacity: Math.max(0.35, 1 - i * 0.08) }}>
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50 transition-colors">
                        <Skeleton className="h-8 aspect-video shrink-0 rounded bg-zinc-800" />
                        <div className="flex min-w-0 flex-col gap-1">
                          <Skeleton className="h-3 w-40 bg-zinc-800" />
                          <Skeleton className="h-2 w-24 bg-zinc-800" />
                        </div>
                      </div>
                    </td>
                    <td className="p-0 relative border-r border-zinc-600/50"><div className="absolute inset-0 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950" /></td>
                    <td className="p-0 relative border-r border-zinc-600/50"><div className="absolute inset-0 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950" /></td>
                    <td className="p-0 relative border-r border-zinc-600/50"><div className="absolute inset-0 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950" /></td>
                    <td className="p-0 relative border-r border-zinc-600/50"><div className="absolute inset-0 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950" /></td>
                    <td className="p-0 relative border-r border-zinc-600/50"><div className="absolute inset-0 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950" /></td>
                    <td className="p-0 relative"><div className="absolute inset-0 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950" /></td>
                  </tr>
                ))
              ) : paginatedVideos.map((video) => (
                <tr 
                  key={video.id} 
                  className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50 transition-colors"
                >
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 border-r border-zinc-600/50 px-3 py-2 text-xs text-zinc-200 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800">
                      <div className="relative aspect-video h-8 shrink-0 rounded overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shadow-sm">
                        <Image
                          src={`https://img.youtube.com/vi/${video.youtube_id}/mqdefault.jpg`}
                          alt=""
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-red-500 focus-visible:text-red-500"
                          onClick={() => {
                            setInitialTab("details");
                            setEditingVideo(video);
                          }}
                          title={video.youtube_title || "Video"}
                        >
                          {video.youtube_title || <span className="text-zinc-500">—</span>}
                        </button>
                        <div className="flex items-center gap-1.5 truncate text-[9px] font-mono font-light text-zinc-500">
                          <span title={video.id}>{video.id}</span>
                          <span className="text-zinc-700">•</span>
                          <span title={video.youtube_id}>{video.youtube_id}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          window.open(`https://youtube.com/watch?v=${video.youtube_id}`, "_blank");
                        }}
                        className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 opacity-0 group-hover:opacity-100 hover:bg-zinc-700 hover:text-zinc-300 transition-all focus:opacity-100"
                        aria-label={`Open YouTube video ${video.youtube_id}`}
                        title="Open in YouTube"
                      >
                        <ExternalLink size={13} />
                      </button>
                    </div>
                  </td>
                  <td className="z-0 p-0 relative min-w-[120px] w-[120px]">
                    <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors font-medium tabular-nums">
                      {formatDuration(video.duration_seconds)}
                    </div>
                  </td>
                  <td className="z-0 p-0 relative min-w-[100px] w-[100px]">
                    <div className="absolute inset-0 flex items-center px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors">
                      <div className="flex-1 flex items-center gap-2">
                        {video.youtube_video_transcriptions && (Array.isArray(video.youtube_video_transcriptions) ? video.youtube_video_transcriptions.length > 0 : true) ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black text-green-500 uppercase tracking-widest">
                            <span className="h-1 w-1 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]" />
                            Yes
                          </span>
                        ) : (
                          <span className="text-[10px] font-black text-zinc-700 uppercase tracking-widest">No</span>
                        )}
                      </div>
                      
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setInitialTab("transcription");
                          setEditingVideo(video);
                        }}
                        className="opacity-0 group-hover:opacity-100 transition-all p-1.5 hover:bg-zinc-700 rounded-md text-zinc-400 hover:text-white"
                        title="Open Transcription"
                      >
                        <FileText size={14} />
                      </button>
                    </div>
                  </td>
                  <td className="z-0 p-0 relative min-w-[120px] w-[120px]">
                    {video.updated_at ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors font-medium tabular-nums cursor-default">
                            {formatViews(video.view_count)}
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="left" align="center" sideOffset={10} className="bg-zinc-950 border border-zinc-800 text-zinc-400 text-[10px] py-1 px-2">
                          {format(new Date(video.updated_at), "MMM d, yyyy h:mm a")}
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors font-medium tabular-nums">
                        {formatViews(video.view_count)}
                      </div>
                    )}
                  </td>
                  <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                    <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors font-medium tabular-nums">
                      {video.published_at ? format(new Date(video.published_at), "MMM d, yyyy h:mm a") : <span className="text-zinc-500">—</span>}
                    </div>
                  </td>
                  <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                    <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors font-medium tabular-nums">
                      {video.created_at ? format(new Date(video.created_at), "MMM d, yyyy h:mm a") : <span className="text-zinc-500">—</span>}
                    </div>
                  </td>
                  <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                    <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 transition-colors font-medium tabular-nums">
                      {video.updated_at ? format(new Date(video.updated_at), "MMM d, yyyy h:mm a") : <span className="text-zinc-500">—</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <AdminTableFooter 
          page={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          pageSizeOptions={pageSizeOptions}
          totalItems={totalRecords || filteredVideos.length}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
        />
      </div>

      <Sheet open={isAddOpen} onOpenChange={setIsAddOpen}>
        <SheetContent side="right" className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 sm:!max-w-none">
          <div className="flex h-full flex-col overflow-hidden">
            <SheetHeader className="px-6 py-4 border-b border-zinc-800 items-center shrink-0">
              <div className="flex flex-row items-center gap-4 text-left w-full">
                <div className="relative w-16 aspect-video rounded-md overflow-hidden bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 shadow-inner">
                  {loadedVideoDetails ? (
                    <Image
                      src={`https://img.youtube.com/vi/${loadedVideoDetails.youtube_id}/mqdefault.jpg`}
                      alt=""
                      fill
                      className="object-cover animate-in fade-in duration-300"
                      unoptimized
                    />
                  ) : (
                    <Youtube className="h-5 w-5 text-zinc-700" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <SheetTitle className="text-zinc-100 mt-0 text-xl font-bold tracking-tight truncate">
                    {loadedVideoDetails ? loadedVideoDetails.title : "Add New Video"}
                  </SheetTitle>
                  <div className="flex items-center gap-2 mt-0.5 min-w-0">
                    <SheetDescription className="text-zinc-400 truncate text-[10px] font-mono tracking-widest flex items-center gap-2">
                      {loadedVideoDetails ? (
                        <span>{loadedVideoDetails.youtube_id}</span>
                      ) : (
                        <span className="font-sans tracking-normal text-zinc-500">Link a new YouTube video to the archive</span>
                      )}
                    </SheetDescription>
                  </div>
                </div>
              </div>
            </SheetHeader>
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <YoutubeVideoForm
                mode="add"
                onDetailsLoaded={setLoadedVideoDetails}
                onOpenExisting={async (existingId) => {
                  setIsAddOpen(false);
                  const existingVideo = videos.find(v => v.id === existingId);
                  if (existingVideo) {
                    setEditingVideo(existingVideo);
                  } else {
                    const supabase = createClient();
                    const { data } = await supabase
                      .from("youtube_videos")
                      .select("*, youtube_video_transcriptions(id)")
                      .eq("id", existingId)
                      .single();
                    if (data) {
                      setEditingVideo(data as any);
                    }
                  }
                }}
                action={async (fd) => {
                  const res = await createYoutubeVideoAction(fd);
                  if (res.ok && res.id) {
                    mutate();
                    setIsAddOpen(false);
                    
                    // Instantly fetch and open the newly created video in edit mode
                    const supabase = createClient();
                    const { data } = await supabase
                      .from("youtube_videos")
                      .select("*, youtube_video_transcriptions(id)")
                      .eq("id", res.id)
                      .single();
                    if (data) {
                      setEditingVideo(data as any);
                    }
                  } else if (!res.ok) {
                    alert(res.error);
                  }
                }}
                onClose={() => setIsAddOpen(false)}
              />
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet 
        open={!!editingVideo} 
        onOpenChange={(open) => {
          if (!open) {
            setEditingVideo(null);
            setInitialTab("details");
          }
        }}
      >
        <SheetContent side="right" className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 sm:!max-w-none">
          {editingVideo && (
            <VideoManagementSheet 
              video={editingVideo} 
              onDelete={handleDelete}
              onRefresh={mutate}
              initialTab={initialTab}
            />
          )}
        </SheetContent>
      </Sheet>

      <BatchManagerSheet 
        open={isBatchOpen}
        onOpenChange={setIsBatchOpen}
        onComplete={() => {
          mutate(); // Refresh the table
        }}
      />
    </div>
    </TooltipProvider>
  );
}
