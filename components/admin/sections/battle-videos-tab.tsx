"use client";

import { createClient } from "@/lib/supabase/client";
import useSWR from "swr";
import { Skeleton } from "@/components/ui/skeleton";
import { SquarePlay, ExternalLink, Play, Clock, Eye, Calendar, Hash } from "lucide-react";
import Image from "next/image";

interface BattleVideosTabProps {
  battleId: string;
}

export default function BattleVideosTab({
  battleId,
}: BattleVideosTabProps) {
  const fetchBattleVideos = async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("battle_youtube_parts")
      .select(`
        id,
        part_index,
        part_label,
        timestamp_start,
        timestamp_end,
        youtube_video:youtube_videos(
          id,
          youtube_id,
          youtube_title,
          view_count,
          published_at,
          duration_seconds,
          status
        )
      `)
      .eq("battle_id", battleId)
      .order("part_index", { ascending: true });

    if (error) throw error;
    return data;
  };

  const {
    data: videos,
    error,
    isLoading,
  } = useSWR(
    battleId ? `battle-videos-${battleId}` : null,
    fetchBattleVideos
  );

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const formatViews = (views: number) => {
    return new Intl.NumberFormat("en-US", { notation: "compact" }).format(views);
  };

  if (isLoading) {
    return (
      <div className="space-y-4 p-6">
        {[1, 2].map((i) => (
          <Skeleton
            key={i}
            className="h-32 w-full rounded-none border border-neutral-800 bg-neutral-900/50"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-center text-neutral-400">
        <p className="text-sm">Error loading videos: {error.message}</p>
      </div>
    );
  }

  if (!videos || videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-none border border-neutral-800 bg-neutral-900">
          <SquarePlay className="text-neutral-600" size={24} />
        </div>
        <h3 className="font-medium text-neutral-300">No videos linked</h3>
        <p className="mt-1 text-sm text-neutral-500">
          Link YouTube parts to this battle to make it viewable on the platform.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex shrink-0 items-center justify-between border-b border-neutral-800 bg-black/50 px-6 py-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-neutral-100">
          <SquarePlay size={16} className="text-neutral-500" />
          {videos.length} {videos.length === 1 ? "Video Part" : "Video Parts"}
        </h3>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-6">
        {videos.map((videoPart: any) => (
          <div
            key={videoPart.id}
            className="group relative flex flex-col gap-4 rounded-none border border-neutral-800 bg-neutral-900/30 p-4 transition-all duration-300 hover:bg-neutral-800/40"
          >
            <div className="flex gap-4">
              <div className="relative aspect-video w-40 shrink-0 overflow-hidden rounded-none border border-neutral-800 bg-black">
                {videoPart.youtube_video?.youtube_id ? (
                  <>
                    <Image
                      src={`https://img.youtube.com/vi/${videoPart.youtube_video.youtube_id}/mqdefault.jpg`}
                      alt={videoPart.youtube_video.youtube_title || "YouTube Thumbnail"}
                      fill
                      className="object-cover transition-transform duration-300"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                      <div className="flex h-10 w-10 items-center justify-center rounded-none bg-white text-black text-white -purple-600/20">
                        <Play size={18} fill="currentColor" />
                      </div>
                    </div>
                    {videoPart.youtube_video.duration_seconds && (
                      <div className="absolute bottom-1.5 right-1.5 rounded-none bg-black/80 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                        {formatDuration(videoPart.youtube_video.duration_seconds)}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-neutral-900 text-neutral-600">
                    <SquarePlay size={24} />
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between min-w-0">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <span className="flex h-5 items-center justify-center rounded-none bg-neutral-800 px-1.5 font-mono text-[10px] font-black text-neutral-400">
                            PART {videoPart.part_index}
                        </span>
                        {videoPart.part_label && (
                             <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-tight">
                             — {videoPart.part_label}
                         </span>
                        )}
                    </div>
                    <a
                      href={`https://youtube.com/watch?v=${videoPart.youtube_video?.youtube_id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-none p-1.5 text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-white"
                    >
                      <ExternalLink size={14} />
                    </a>
                  </div>
                  <h4 className="mt-2 line-clamp-2 text-sm font-bold leading-tight text-neutral-100 group-hover:text-white">
                    {videoPart.youtube_video?.youtube_title || "Untitled Video"}
                  </h4>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-neutral-800/50 pt-3">
                  <div className="flex items-center gap-1.5 text-[10px] text-neutral-500">
                    <Eye size={12} className="text-neutral-600" />
                    <span>{videoPart.youtube_video?.view_count ? formatViews(videoPart.youtube_video.view_count) : "0"} views</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-neutral-500">
                    <Calendar size={12} className="text-neutral-600" />
                    <span>
                        {videoPart.youtube_video?.published_at 
                            ? new Date(videoPart.youtube_video.published_at).toLocaleDateString("en-US", { month: "short", year: "numeric" })
                            : "—"}
                    </span>
                  </div>
                   <div className="flex items-center gap-1.5 text-[10px] text-neutral-500">
                    <Hash size={12} className="text-neutral-600" />
                    <span className="font-mono">{videoPart.youtube_video?.id || "—"}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
