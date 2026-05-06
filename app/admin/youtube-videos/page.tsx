"use client";

import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import type { MediaPlayerInstance } from "@vidstack/react";
import { useMediaState } from "@vidstack/react";
import {
  createYoutubeVideoAction,
  updateYoutubeVideoAction,
  deleteYoutubeVideoAction,
} from "./actions";
import YoutubeVideoForm from "@/components/admin/forms/youtube-video-form";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Eye,
  Plus,
  Trash2,
  Youtube,
  FileText,
  Play,
  Clock,
  Calendar,
  Info,
  SkipBack,
  SkipForward,
  Pause,
  Volume2,
  VolumeX
} from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { ArchivePlayer } from "@/components/global/archive-player";
import YoutubeVideoTranscriptionTab from "@/components/admin/sections/youtube-video-transcription-tab";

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
  const [editingVideo, setEditingVideo] = useState<VideoRow | null>(null);
  const [activeTab, setActiveTab] = useState<"details" | "transcription">("details");
  const [isPlayerMinimized, setIsPlayerMinimized] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const playerRef = useRef<MediaPlayerInstance>(null);
  
  const duration = useMediaState('duration', playerRef);
  const isPaused = useMediaState('paused', playerRef);
  const isMuted = useMediaState('muted', playerRef);

  const handleSeek = (seconds: number) => {
    if (playerRef.current) {
      playerRef.current.currentTime += seconds;
    }
  };

  const handleTogglePlay = () => {
    if (!playerRef.current) return;
    if (isPaused) {
      playerRef.current.play();
    } else {
      playerRef.current.pause();
    }
  };

  const handleToggleMute = () => {
    if (!playerRef.current) return;
    playerRef.current.muted = !isMuted;
  };
  
  const sortColumns: Array<{ label: string; value: keyof VideoRow }> = [
    { label: "Title", value: "youtube_title" },
    { label: "YouTube ID", value: "youtube_id" },
    { label: "Views", value: "view_count" },
    { label: "Duration", value: "duration_seconds" },
    { label: "Published At", value: "published_at" },
    { label: "Created At", value: "created_at" },
    { label: "Updated At", value: "updated_at" },
  ];

  const [sortBy, setSortBy] = useState<keyof VideoRow>("published_at");
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setHeaderActionsRoot(document.getElementById("admin-header-actions"));
  }, []);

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
    if (sortBy !== column) return <ArrowUpDown size={12} className="shrink-0 opacity-20" />;
    return sortAsc ? <ArrowUp size={12} className="text-red-400 shrink-0" /> : <ArrowDown size={12} className="text-red-400 shrink-0" />;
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
    } else {
      alert(result.error);
    }
  };

  // Live filter and sort
  let filteredVideos = filter.trim() === "" 
    ? videos 
    : videos.filter(v => 
        (v.youtube_title && v.youtube_title.toLowerCase().includes(filter.toLowerCase())) ||
        (v.youtube_id && v.youtube_id.toLowerCase().includes(filter.toLowerCase())) ||
        (v.id && v.id.toLowerCase().includes(filter.toLowerCase()))
      );

  filteredVideos = [...filteredVideos].sort((a, b) => {
    const aVal = a[sortBy] ?? "";
    const bVal = b[sortBy] ?? "";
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
        onClick={() => setIsAddOpen(true)}
        className="bg-red-600 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-red-500 transition-colors"
      >
        Add New Video
      </button>
    </div>
  );

  return (
    <div className="w-full flex h-full flex-col">
      {headerActionsRoot && createPortal(headerActions, headerActionsRoot)}

      <div className="flex flex-col flex-1 min-h-0">
        <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
          <table className="w-full min-w-[1400px] border-separate border-spacing-0 text-left text-xs table-fixed">
            <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold sticky top-0 z-50 shadow-sm">
              <tr>
                <th 
                  className={cn(
                    "px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 min-w-[320px] w-[320px] text-xs border-r border-zinc-600/50 cursor-pointer hover:text-white transition-colors uppercase",
                    renderColumnLabelColor("youtube_title")
                  )}
                  onClick={() => handleHeaderSort("youtube_title")}
                >
                  <div className="flex items-center justify-between gap-2">
                    Video Title {renderSortIndicator("youtube_title")}
                  </div>
                </th>
                <th 
                  className={cn(
                    "px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[120px] w-[120px] text-xs border-r border-zinc-600/50 cursor-pointer hover:text-white transition-colors uppercase",
                    renderColumnLabelColor("duration_seconds")
                  )}
                  onClick={() => handleHeaderSort("duration_seconds")}
                >
                  <div className="flex items-center justify-between gap-2">
                    Duration {renderSortIndicator("duration_seconds")}
                  </div>
                </th>
                <th className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[100px] w-[100px] text-xs border-r border-zinc-600/50 uppercase">
                  Audio
                </th>
                <th className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[100px] w-[100px] text-xs border-r border-zinc-600/50 uppercase">
                  Trans
                </th>
                <th 
                  className={cn(
                    "px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[120px] w-[120px] text-xs border-r border-zinc-600/50 cursor-pointer hover:text-white transition-colors uppercase",
                    renderColumnLabelColor("view_count")
                  )}
                  onClick={() => handleHeaderSort("view_count")}
                >
                  <div className="flex items-center justify-between gap-2">
                    Views {renderSortIndicator("view_count")}
                  </div>
                </th>
                <th 
                  className={cn(
                    "px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[150px] w-[150px] text-xs border-r border-zinc-600/50 cursor-pointer hover:text-white transition-colors uppercase",
                    renderColumnLabelColor("published_at")
                  )}
                  onClick={() => handleHeaderSort("published_at")}
                >
                  <div className="flex items-center justify-between gap-2">
                    Published {renderSortIndicator("published_at")}
                  </div>
                </th>
                <th className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] border-r border-zinc-600/50 uppercase">Created At</th>
                <th className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[160px] w-[160px] uppercase">Updated At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {isLoading ? (
                Array.from({ length: Math.max(pageSize, 16) }).map((_, i) => (
                  <tr key={i} className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10" style={{ opacity: Math.max(0.35, 1 - i * 0.08) }}>
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                        <Skeleton className="h-8 w-8 shrink-0 rounded bg-zinc-800" />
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
                  <td 
                    className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0 cursor-pointer"
                    onClick={() => setEditingVideo(video)}
                  >
                    <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 text-xs group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors">
                      <div className="relative h-8 w-8 shrink-0 rounded overflow-hidden bg-zinc-800 border border-zinc-700/50 flex items-center justify-center">
                        <Image
                          src={`https://img.youtube.com/vi/${video.youtube_id}/mqdefault.jpg`}
                          alt=""
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      </div>
                      <div className="flex min-w-0 flex-col flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-medium text-zinc-100 text-sm tracking-tight group-hover:text-red-400 group-hover:underline underline-offset-2 transition-all">
                            {video.youtube_title || "—"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[9px] text-zinc-500 font-mono uppercase tracking-tighter" title={video.id}>
                            {video.id}
                          </span>
                          <span className="text-[9px] text-zinc-700 font-mono">•</span>
                          <span className="truncate text-[9px] text-zinc-500 font-mono uppercase tracking-tighter" title={video.youtube_id}>
                            {video.youtube_id}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          window.open(`https://youtube.com/watch?v=${video.youtube_id}`, "_blank");
                        }}
                        className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-300 opacity-0 pointer-events-none transition-all group-hover:opacity-100 group-hover:pointer-events-auto hover:bg-zinc-700 hover:text-white"
                        title="Open in YouTube"
                      >
                        <ExternalLink size={13} />
                      </button>
                    </div>
                  </td>
                  <td className="z-0 p-0 relative min-w-[120px] w-[120px]">
                    <div className="absolute inset-0 flex items-center px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors font-medium tabular-nums">
                      {formatDuration(video.duration_seconds)}
                    </div>
                  </td>
                  <td className="z-0 p-0 relative min-w-[100px] w-[100px]">
                    <div className="absolute inset-0 flex items-center px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors">
                      {video.audio_storage_path ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black text-green-500 uppercase tracking-widest">
                          <span className="h-1 w-1 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]" />
                          Yes
                        </span>
                      ) : (
                        <span className="text-[10px] font-black text-zinc-700 uppercase tracking-widest">No</span>
                      )}
                    </div>
                  </td>
                  <td className="z-0 p-0 relative min-w-[100px] w-[100px]">
                    <div className="absolute inset-0 flex items-center px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors">
                      {video.youtube_video_transcriptions && video.youtube_video_transcriptions.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black text-green-500 uppercase tracking-widest">
                          <span className="h-1 w-1 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]" />
                          Yes
                        </span>
                      ) : (
                        <span className="text-[10px] font-black text-zinc-700 uppercase tracking-widest">No</span>
                      )}
                    </div>
                  </td>
                  <td className="z-0 p-0 relative min-w-[120px] w-[120px]">
                    <div className="absolute inset-0 flex items-center px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors font-medium">
                      <div className="flex items-center gap-1">
                        <Eye size={10} className="text-zinc-500" />
                        {formatViews(video.view_count)}
                      </div>
                    </div>
                  </td>
                  <td className="z-0 p-0 relative min-w-[150px] w-[150px]">
                    <div className="absolute inset-0 flex items-center px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors">
                      {formatHumanReadableDate(video.published_at)}
                    </div>
                  </td>
                  <td className="z-0 p-0 relative min-w-[160px] w-[160px]">
                    <div className="absolute inset-0 flex items-center px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors">
                      {formatHumanReadableDate(video.created_at)}
                    </div>
                  </td>
                  <td className="z-0 p-0 relative min-w-[160px] w-[160px]">
                    <div className="absolute inset-0 flex items-center px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 transition-colors">
                      {formatHumanReadableDate(video.updated_at)}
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
          totalItems={filteredVideos.length}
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
            <SheetHeader className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4">
              <div className="relative w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0 text-zinc-600">
                <Youtube size={20} />
              </div>
              <div>
                <SheetTitle className="text-zinc-100 mt-0">Add New Video</SheetTitle>
                <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600 uppercase">
                  Link a new YouTube video to the archive
                </SheetDescription>
              </div>
            </SheetHeader>
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <YoutubeVideoForm
                mode="add"
                action={async (fd) => {
                  const res = await createYoutubeVideoAction(fd);
                  if (res.ok) {
                    mutate();
                    setIsAddOpen(false);
                  } else {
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
            setActiveTab("details");
          }
        }}
      >
        <SheetContent side="right" className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-zinc-800 bg-zinc-950 p-0 text-zinc-100 sm:!max-w-none">
          <div className="flex h-full flex-col overflow-hidden">
            <SheetHeader
              className="border-b border-zinc-800 px-6 py-4 flex flex-row items-center gap-4"
              right={
                editingVideo?.youtube_id ? (
                  <Link
                    href={`https://youtube.com/watch?v=${editingVideo.youtube_id}`}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="rounded-full h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-zinc-800 text-zinc-400 hover:text-white shrink-0"
                    title="Open in YouTube"
                  >
                    <ExternalLink size={16} />
                  </Link>
                ) : null
              }
            >
              <div className="relative w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
                {editingVideo?.youtube_id ? (
                  <Image
                    src={`https://img.youtube.com/vi/${editingVideo.youtube_id}/mqdefault.jpg`}
                    alt=""
                    fill
                    className="object-cover"
                    unoptimized
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center text-sm font-semibold uppercase text-white"
                    style={{
                      backgroundColor: `hsl(${Math.abs((editingVideo?.youtube_title || "Video").split("").reduce((acc, char) => acc + char.charCodeAt(0), 0)) % 360}, 70%, 50%)`,
                    }}
                  >
                    {(editingVideo?.youtube_title || "V").charAt(0)}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-zinc-100 mt-0 truncate pr-4">
                  {editingVideo?.youtube_title || "Edit Video"}
                </SheetTitle>
                <SheetDescription className="font-mono text-[10px] tracking-[0.14em] text-zinc-600">
                  {editingVideo?.id || "—"}
                </SheetDescription>
              </div>

              <div className="ml-auto z-50 flex overflow-hidden border border-zinc-700 bg-zinc-900 rounded-md shadow-sm">
                <button
                  type="button"
                  onClick={() => setActiveTab("details")}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none transition-colors",
                    activeTab === "details"
                      ? "bg-zinc-800 text-red-500"
                      : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                  )}
                >
                  <FileText size={14} />
                  Details
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("transcription")}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1 text-xs font-semibold focus:outline-none transition-colors",
                    activeTab === "transcription"
                      ? "bg-zinc-800 text-red-500"
                      : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                  )}
                >
                  <Youtube size={14} />
                  Transcription
                </button>
              </div>
              
              {editingVideo && (
                <button
                  onClick={() => handleDelete(editingVideo.id)}
                  className="ml-2 p-2 text-zinc-500 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all flex items-center gap-2 text-xs font-bold uppercase tracking-wider"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </SheetHeader>

            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-zinc-950">
              {editingVideo && (
                <div className="flex flex-col h-full">
                  {/* Player Container */}
                  <div className={cn(
                    "w-full bg-black border-b border-zinc-900 transition-all duration-500 ease-in-out relative z-40 shadow-2xl",
                    isPlayerMinimized ? "h-16" : "p-6"
                  )}>
                    <div className={cn(
                      "transition-all duration-500 ease-in-out mx-auto relative",
                      isPlayerMinimized 
                        ? "w-full h-full flex items-center justify-between px-8" 
                        : "max-w-4xl aspect-video"
                    )}>
                      {/* The Player - Mounted but hidden when minimized */}
                      <div className={cn(
                        "transition-all duration-500 ease-in-out",
                        isPlayerMinimized 
                          ? "opacity-0 pointer-events-none absolute h-0 w-0" 
                          : "w-full h-full opacity-100"
                      )}>
                        <ArchivePlayer 
                          ref={playerRef}
                          youtubeId={editingVideo.youtube_id} 
                          title={editingVideo.youtube_title}
                          autoplay={false}
                          onTimeUpdate={(t) => setCurrentTime(t)}
                        />
                      </div>

                      {/* Minimized Controls */}
                      {isPlayerMinimized && (
                        <div className="flex-1 flex items-center justify-between">
                           <div className="flex items-center gap-4 min-w-0 mr-8">
                             <div className="h-8 w-8 rounded-lg bg-red-500/10 flex items-center justify-center text-red-500 shrink-0">
                               <Youtube size={16} />
                             </div>
                             <div className="flex flex-col min-w-0">
                               <span className="text-[10px] font-black text-zinc-100 uppercase tracking-tight truncate max-w-[200px]">
                                 {editingVideo.youtube_title}
                               </span>
                               <div className="flex items-center gap-2">
                                 <span className="text-[9px] font-mono text-zinc-600 tabular-nums">
                                   {Math.floor(currentTime / 60)}:{(currentTime % 60).toFixed(0).padStart(2, '0')}
                                 </span>
                                 <span className="text-[9px] font-mono text-zinc-800">/</span>
                                 <span className="text-[9px] font-mono text-zinc-600 tabular-nums">
                                   {Math.floor(duration / 60)}:{(duration % 60).toFixed(0).padStart(2, '0')}
                                 </span>
                               </div>
                             </div>
                           </div>

                           <div className="flex-1 max-w-xl px-8">
                             <Slider
                               value={[currentTime]}
                               max={duration || 100}
                               step={1}
                               onValueChange={(val) => {
                                 if (playerRef.current) {
                                   playerRef.current.currentTime = val[0];
                                 }
                               }}
                               className="py-4"
                             />
                           </div>

                           <div className="flex items-center gap-2">
                              <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg p-1 mr-4 shadow-inner">
                                <button
                                  onClick={handleTogglePlay}
                                  className="p-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-md transition-colors"
                                  title={isPaused ? "Play" : "Pause"}
                                >
                                  {isPaused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}
                                </button>
                                <button
                                  onClick={() => handleSeek(-10)}
                                  className="p-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-md transition-colors"
                                  title="Back 10s"
                                >
                                  <SkipBack size={14} />
                                </button>
                                <button
                                  onClick={() => handleSeek(10)}
                                  className="p-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-md transition-colors"
                                  title="Forward 10s"
                                >
                                  <SkipForward size={14} />
                                </button>
                                <div className="w-[1px] h-4 bg-zinc-800 mx-0.5" />
                                <button
                                  onClick={handleToggleMute}
                                  className="p-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-md transition-colors"
                                  title={isMuted ? "Unmute" : "Mute"}
                                >
                                  {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                                </button>
                              </div>
                              <button
                                onClick={() => setIsPlayerMinimized(false)}
                                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-[10px] font-bold text-white transition-all shadow-lg active:scale-95"
                              >
                                <ChevronDown size={14} className="rotate-180" />
                                Restore View
                              </button>
                           </div>
                        </div>
                      )}

                      {/* Expand Button (when not minimized) */}
                      {!isPlayerMinimized && (
                        <div className="absolute top-4 right-4 z-10">
                          <button
                            onClick={() => setIsPlayerMinimized(true)}
                            className="p-2 rounded-xl bg-black/60 hover:bg-black/90 text-white/50 hover:text-white backdrop-blur-md border border-white/10 transition-all group shadow-xl"
                            title="Minimize (Keep Playing)"
                          >
                            <ChevronDown size={18} className="group-hover:-translate-y-0.5 transition-transform" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Tab Content */}
                  <div className="flex-1 overflow-y-auto">
                    {activeTab === "details" ? (
                      <div className="p-8 space-y-12">
                        <section className="space-y-6">
                          <div className="border-b border-zinc-800 pb-2">
                            <h2 className="text-base font-semibold text-zinc-100">Video Metadata</h2>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-8">
                              <div className="space-y-2">
                                <Label className="text-sm font-semibold text-zinc-300">Video Title</Label>
                                <p className="text-lg font-bold text-white leading-tight tracking-tight">
                                  {editingVideo.youtube_title || "—"}
                                </p>
                              </div>
                              <div className="space-y-2">
                                <Label className="text-sm font-semibold text-zinc-300">YouTube Video ID</Label>
                                <p className="font-mono text-sm text-zinc-400 bg-zinc-900/50 px-3 py-1.5 rounded-md w-fit border border-zinc-800/50">
                                  {editingVideo.youtube_id}
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-x-6 gap-y-8">
                              <div className="space-y-2">
                                <Label className="text-sm font-semibold text-zinc-300">Duration</Label>
                                <div className="flex items-center gap-2.5 text-zinc-100 text-base font-semibold">
                                  <Clock size={16} className="text-zinc-500" />
                                  {formatDuration(editingVideo.duration_seconds)}
                                </div>
                              </div>
                              <div className="space-y-2">
                                <Label className="text-sm font-semibold text-zinc-300">Views</Label>
                                <div className="flex items-center gap-2.5 text-zinc-100 text-base font-semibold">
                                  <Eye size={16} className="text-zinc-500" />
                                  {formatViews(editingVideo.view_count)}
                                </div>
                              </div>
                              <div className="space-y-2">
                                <Label className="text-sm font-semibold text-zinc-300">Published</Label>
                                <div className="flex items-center gap-2.5 text-zinc-100 text-base font-semibold">
                                  <Calendar size={16} className="text-zinc-500" />
                                  {formatHumanReadableDate(editingVideo.published_at)}
                                </div>
                              </div>
                              <div className="space-y-2">
                                <Label className="text-sm font-semibold text-zinc-300">Last Sync</Label>
                                <div className="flex items-center gap-2.5 text-zinc-100 text-base font-semibold">
                                  <Clock size={16} className="text-zinc-500" />
                                  {editingVideo.updated_at ? new Date(editingVideo.updated_at).toLocaleDateString() : "—"}
                                </div>
                              </div>
                            </div>
                          </div>
                        </section>

                        <section className="space-y-6">
                          <div className="border-b border-zinc-800 pb-2">
                            <h2 className="text-base font-semibold text-zinc-100">System Information</h2>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-2">
                              <Label className="text-sm font-semibold text-zinc-300">Internal Database ID</Label>
                              <p className="font-mono text-xs text-zinc-500 break-all select-all hover:text-zinc-300 transition-colors">
                                {editingVideo.id}
                              </p>
                            </div>
                            <div className="space-y-2">
                              <Label className="text-sm font-semibold text-zinc-300">Record Created</Label>
                              <p className="text-sm font-medium text-zinc-400">
                                {formatHumanReadableDate(editingVideo.created_at)}
                              </p>
                            </div>
                          </div>
                        </section>

                        {/* Instruction Alert */}
                        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5 flex items-start gap-4 backdrop-blur-sm shadow-inner">
                          <div className="p-2 rounded-lg bg-zinc-800/80 text-zinc-400 mt-0.5 border border-zinc-700/50">
                            <Info size={18} />
                          </div>
                          <div className="space-y-1.5">
                            <h4 className="text-sm font-bold text-zinc-200 uppercase tracking-tight">API Managed Record</h4>
                            <p className="text-sm text-zinc-500 leading-relaxed max-w-2xl">
                              This video's metadata is synchronized directly with the YouTube API. To maintain data integrity, individual fields are read-only within this dashboard.
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="h-full flex flex-col">
                        <YoutubeVideoTranscriptionTab 
                          videoId={editingVideo.id} 
                          youtubeId={editingVideo.youtube_id} 
                          hasAudio={!!editingVideo.audio_storage_path}
                          currentTime={currentTime}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
