"use client";

import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import Link from "next/link";
import { 
  Search, 
  ExternalLink, 
  ArrowLeft,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Target,
  FileText,
  Calendar,
  Mic2,
  Clock
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import Image from "next/image";

type TranscriptionRow = {
  id: string;
  video_id: string;
  assembly_id: string;
  confidence: number | null;
  language_code: string | null;
  created_at: string;
  youtube_videos: {
    title: string;
    youtube_id: string;
    thumbnail_url: string;
  };
};

export default function TranscriptionsPage() {
  const [headerActionsRoot, setHeaderActionsRoot] = useState<HTMLElement | null>(null);
  const [filter, setFilter] = useState("");
  const [sortBy, setSortBy] = useState<keyof TranscriptionRow>("created_at");
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  const pageSizeOptions = [50, 100, 200];

  useEffect(() => {
    setHeaderActionsRoot(document.getElementById("admin-header-actions"));
  }, []);

  const fetchTranscriptions = async (): Promise<TranscriptionRow[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("youtube_video_transcriptions")
      .select(`
        *,
        youtube_videos (
          youtube_title,
          youtube_id
        )
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;
    
    // Map back to the expected structure if needed
    return (data || []).map(t => ({
      ...t,
      youtube_videos: {
        title: t.youtube_videos?.youtube_title,
        youtube_id: t.youtube_videos?.youtube_id,
        thumbnail_url: `https://img.youtube.com/vi/${t.youtube_videos?.youtube_id}/mqdefault.jpg`
      }
    })) as TranscriptionRow[];
  };

  const { data: transcriptions = [], error, isLoading } = useSWR<TranscriptionRow[]>("admin-transcriptions", fetchTranscriptions, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
  });

  const handleHeaderSort = (column: keyof TranscriptionRow) => {
    if (sortBy === column) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(column);
      setSortAsc(false);
    }
    setPage(1);
  };

  const renderSortIndicator = (column: keyof TranscriptionRow) => {
    if (sortBy !== column) return <ArrowUpDown size={12} className="shrink-0 opacity-20" />;
    return sortAsc ? <ArrowUp size={12} className="text-red-400 shrink-0" /> : <ArrowDown size={12} className="text-red-400 shrink-0" />;
  };

  const filteredData = filter.trim() === "" 
    ? transcriptions 
    : transcriptions.filter(t => 
        (t.youtube_videos?.title && t.youtube_videos.title.toLowerCase().includes(filter.toLowerCase())) ||
        (t.assembly_id && t.assembly_id.toLowerCase().includes(filter.toLowerCase()))
      );

  const sortedData = [...filteredData].sort((a: any, b: any) => {
    const aVal = a[sortBy] ?? "";
    const bVal = b[sortBy] ?? "";
    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });

  const totalPages = Math.ceil(sortedData.length / pageSize) || 1;
  const currentPage = Math.min(page, totalPages);
  const paginatedData = sortedData.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap justify-end">
      <input
        type="text"
        value={filter}
        onChange={(e) => {
          setFilter(e.target.value);
          setPage(1);
        }}
        placeholder="Filter transcripts..."
        className="rounded border border-zinc-700 bg-zinc-900 text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-600 min-w-[200px] text-zinc-100"
      />
      <Link href="/admin/youtube-videos">
        <button
          type="button"
          className="bg-zinc-800 text-white px-3 py-1.5 rounded-md text-sm font-semibold hover:bg-zinc-700 transition-colors border border-zinc-700 flex items-center gap-2"
        >
          <ArrowLeft size={14} />
          Back to Videos
        </button>
      </Link>
    </div>
  );

  return (
    <TooltipProvider delayDuration={0}>
      <div className="w-full flex h-full flex-col">
        {headerActionsRoot && createPortal(headerActions, headerActionsRoot)}

        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[1200px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-zinc-800 text-zinc-400 text-xs uppercase font-bold sticky top-0 z-50 shadow-sm">
                <tr>
                  <th 
                    className="px-3 py-2 whitespace-nowrap sticky top-0 left-0 z-50 bg-zinc-800 min-w-[400px] w-[400px] text-xs border-r border-zinc-600/50 cursor-pointer hover:text-white transition-colors uppercase"
                    onClick={() => handleHeaderSort("youtube_videos" as any)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      Video / Battle {renderSortIndicator("youtube_videos" as any)}
                    </div>
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[150px] w-[150px] text-xs border-r border-zinc-600/50 uppercase">
                    Confidence
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[120px] w-[120px] text-xs border-r border-zinc-600/50 uppercase text-center">
                    Lang
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[200px] w-[200px] text-xs border-r border-zinc-600/50 uppercase">
                    Assembly ID
                  </th>
                  <th 
                    className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[180px] w-[180px] text-xs border-r border-zinc-600/50 cursor-pointer hover:text-white transition-colors uppercase"
                    onClick={() => handleHeaderSort("created_at")}
                  >
                    <div className="flex items-center justify-between gap-2">
                      Transcribed At {renderSortIndicator("created_at")}
                    </div>
                  </th>
                  <th className="px-3 py-2 whitespace-nowrap sticky top-0 z-40 bg-zinc-800 min-w-[100px] w-[100px] uppercase text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {isLoading ? (
                  Array.from({ length: 15 }).map((_, i) => (
                    <tr key={i} className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10">
                      <td className="sticky left-0 z-30 min-w-[400px] w-[400px] p-0">
                        <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950 border-r border-zinc-600/50">
                          <Skeleton className="h-8 aspect-video shrink-0 rounded bg-zinc-800" />
                          <Skeleton className="h-3 w-48 bg-zinc-800" />
                        </div>
                      </td>
                      <td className="p-0 relative border-r border-zinc-600/50"><div className="absolute inset-0 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950" /></td>
                      <td className="p-0 relative border-r border-zinc-600/50"><div className="absolute inset-0 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950" /></td>
                      <td className="p-0 relative border-r border-zinc-600/50"><div className="absolute inset-0 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950" /></td>
                      <td className="p-0 relative border-r border-zinc-600/50"><div className="absolute inset-0 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950" /></td>
                      <td className="p-0 relative"><div className="absolute inset-0 bg-zinc-900 group-odd:bg-zinc-900 group-even:bg-zinc-950" /></td>
                    </tr>
                  ))
                ) : paginatedData.map((t) => (
                  <tr key={t.id} className="group h-12 odd:bg-zinc-900/30 even:bg-zinc-900/10 hover:bg-zinc-800/50 transition-colors">
                    <td className="sticky left-0 z-30 min-w-[400px] w-[400px] p-0">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 text-xs group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors">
                        <div className="relative aspect-video h-8 shrink-0 rounded overflow-hidden bg-zinc-900 border border-zinc-700/50 flex items-center justify-center">
                          <Image
                            src={t.youtube_videos.thumbnail_url}
                            alt=""
                            fill
                            className="object-cover opacity-60 group-hover:opacity-100 transition-opacity"
                            unoptimized
                          />
                        </div>
                        <div className="flex min-w-0 flex-col flex-1">
                          <span className="truncate font-medium text-zinc-100 text-sm tracking-tight group-hover:text-red-400 transition-colors">
                            {t.youtube_videos.title || "—"}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[150px] w-[150px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors">
                        {t.confidence ? (
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                              <div 
                                className={cn(
                                  "h-full transition-all",
                                  t.confidence > 0.9 ? "bg-emerald-500" : t.confidence > 0.8 ? "bg-amber-500" : "bg-red-500"
                                )} 
                                style={{ width: `${t.confidence * 100}%` }} 
                              />
                            </div>
                            <span className="font-mono text-xs text-zinc-300">
                              {Math.round(t.confidence * 100)}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-zinc-600 font-mono italic">Processing...</span>
                        )}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[120px] w-[120px]">
                      <div className="absolute inset-0 flex items-center justify-center px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors">
                        <span className="px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-400 text-[10px] font-bold uppercase">
                          {t.language_code || "tl"}
                        </span>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[200px] w-[200px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors font-mono text-[10px] text-zinc-500">
                        {t.assembly_id}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-zinc-300 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 border-r border-zinc-600/50 transition-colors font-medium tabular-nums">
                        {format(new Date(t.created_at), "MMM d, yyyy HH:mm")}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[100px] w-[100px]">
                      <div className="absolute inset-0 flex items-center justify-center px-3 py-2 group-odd:bg-zinc-900 group-even:bg-zinc-950 group-hover:bg-zinc-800 transition-colors">
                        <Link href={`/admin/youtube-videos?id=${t.video_id}`}>
                          <button className="p-1.5 rounded-full hover:bg-zinc-700 text-zinc-400 hover:text-white transition-all" title="Manage Video">
                            <ExternalLink size={14} />
                          </button>
                        </Link>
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
            totalItems={sortedData.length}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </div>
      </div>
    </TooltipProvider>
  );
}
