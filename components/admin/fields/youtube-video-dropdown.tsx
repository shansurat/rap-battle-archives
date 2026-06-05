"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { Check, ChevronDown, SquarePlay, Eye, Calendar, Clock, X, Swords, Loader2 } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import Image from "next/image";

type VideoOption = {
  id: string;
  youtube_id: string;
  youtube_title: string;
  view_count: number;
  published_at: string | null;
  duration_seconds: number | null;
  battle_youtube_parts?: any[];
};

type YoutubeVideoDropdownProps = {
  id?: string;
  value: string;
  onValueChange?: (videoId: string) => void;
  onSelect?: (video: VideoOption) => void;
  ariaInvalid?: boolean;
  placeholder?: string;
  triggerClassName?: string;
};

export default function YoutubeVideoDropdown({
  id = "youtube_video_id",
  value,
  onValueChange,
  onSelect,
  ariaInvalid,
  placeholder = "Select YouTube video...",
  triggerClassName,
}: YoutubeVideoDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  const { data, isLoading: loading } = useYoutubeVideoOptions(debouncedSearch, value);
  const rawVideoOptions = data?.videos || [];
  const dbTotalCount = data?.totalCount || 0;

  const videoOptions = useMemo(() => {
    return rawVideoOptions;
  }, [rawVideoOptions]);

  const filteredVideoOptions = useMemo(() => {
    const query = search.trim().toLowerCase();

    let filtered = videoOptions;
    if (query) {
      filtered = videoOptions.filter((video: VideoOption) =>
        video.youtube_title.toLowerCase().includes(query) ||
        video.youtube_id.toLowerCase().includes(query)
      );
    }

    if (value) {
      return [...filtered].sort((a, b) => {
        if (a.id === value) return -1;
        if (b.id === value) return 1;
        return 0;
      });
    }

    return filtered;
  }, [videoOptions, search, value]);

  const visibleVideoOptions = useMemo(
    () => filteredVideoOptions.slice(0, 5),
    [filteredVideoOptions],
  );

  const [selectedVideo, setSelectedVideo] = useState<VideoOption | null>(null);

  useEffect(() => {
    if (!value) {
      setSelectedVideo(null);
      return;
    }
    const found = videoOptions.find((v: VideoOption) => v.id === value);
    if (found) {
      setSelectedVideo(found);
      return;
    }
    if (selectedVideo && selectedVideo.id === value) {
      return;
    }
    const supabase = createClient();
    supabase
      .from("youtube_videos")
      .select("id, youtube_id, youtube_title, view_count, published_at, duration_seconds, battle_youtube_parts!youtube_video_id(id)")
      .eq("id", value)
      .single()
      .then(({ data }) => {
        if (data) {
          setSelectedVideo(data as VideoOption);
        }
      });
  }, [value, videoOptions, selectedVideo]);

  const formatViews = (views: number) => {
    return new Intl.NumberFormat("en-US", { notation: "compact" }).format(views);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const isTriggerLoading = loading && !search.trim();
  const isTyping = search.trim() !== debouncedSearch.trim();
  const isSearching = isTyping || loading;

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          setSearch("");
          setHoveredId(null);
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={ariaInvalid}
          disabled={isTriggerLoading}
          className={cn(
            "h-11 w-full justify-between border-neutral-800 bg-neutral-900 text-white hover:bg-neutral-800 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed",
            triggerClassName
          )}
        >
          {selectedVideo ? (
            <span className="flex min-w-0 items-center gap-2 text-left">
              <div className="relative h-6 w-10 shrink-0 overflow-hidden rounded-none bg-black">
                 <Image 
                    src={`https://img.youtube.com/vi/${selectedVideo.youtube_id}/mqdefault.jpg`}
                    alt=""
                    fill
                    className="object-cover"
                 />
              </div>
              <span className="truncate text-xs">{selectedVideo.youtube_title}</span>
            </span>
          ) : (
            <span className="flex items-center gap-2 truncate text-neutral-400">
              {isTriggerLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-500" />
                  <span>Loading videos...</span>
                </>
              ) : (
                placeholder
              )}
            </span>
          )}
          <span className="ml-2 flex items-center gap-1">
            {value && (
              <span
                role="button"
                tabIndex={0}
                className="inline-flex h-6 w-6 items-center justify-center rounded-none text-neutral-500 opacity-70 transition-colors hover:text-neutral-400 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onValueChange) onValueChange("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    e.stopPropagation();
                    if (onValueChange) onValueChange("");
                  }
                }}
              >
                <X className="h-4 w-4" />
              </span>
            )}
            <ChevronDown className="h-4 w-4 shrink-0 text-neutral-500 opacity-70" />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="z-[130] w-[var(--radix-popper-anchor-width)] min-w-[var(--radix-popper-anchor-width)] p-0"
      >
        <Command key={open ? "open" : "closed"} shouldFilter={false}>
          <CommandInput
            placeholder="Search YouTube videos..."
            value={search}
            onValueChange={setSearch}
            className="h-11 border-0 px-0 ring-0 focus:outline-none focus-visible:outline-none"
          />
          <div className="px-3 py-1.5 bg-black border-b border-neutral-800 text-[10px] font-mono text-neutral-500 flex justify-between items-center">
            <span>
              {search.trim() ? (
                <>
                  Showing <span className="text-neutral-300 font-bold">{visibleVideoOptions.length}</span> of{" "}
                  <span className="text-neutral-300 font-semibold">{dbTotalCount}</span> matching
                </>
              ) : (
                <>
                  Showing <span className="text-neutral-300 font-bold">{visibleVideoOptions.length}</span> of{" "}
                  <span className="text-neutral-300 font-bold">{videoOptions.length}</span> recent
                </>
              )}
            </span>
            <span className="flex items-center gap-1.5 text-neutral-600">
              {loading && <Loader2 className="h-3 w-3 animate-spin text-neutral-300" />}
              <span>
                Total: <span className="font-bold text-neutral-400">{dbTotalCount}</span>
              </span>
            </span>
          </div>
          <CommandList 
            onMouseLeave={() => setHoveredId(null)}
            onWheel={(e) => e.stopPropagation()}
          >
            {isSearching && filteredVideoOptions.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-neutral-500">
                <Loader2 className="h-5 w-5 animate-spin text-neutral-300" />
                <span>Searching database...</span>
              </div>
            ) : (
              <>
                {!isSearching && <CommandEmpty>No videos found.</CommandEmpty>}
                <CommandGroup className="[&_[cmdk-group-items]]:space-y-1">
                  {visibleVideoOptions.map((video: VideoOption) => (
                    <CommandItem
                      key={video.id}
                      value={video.youtube_title}
                      onMouseEnter={() => setHoveredId(video.id)}
                      className={cn(
                        "flex cursor-pointer transition-colors p-2",
                        "data-[selected=true]:bg-transparent data-[selected=true]:text-neutral-100",
                        value === video.id || hoveredId === video.id
                          ? "!bg-neutral-800 !text-white"
                          : "text-neutral-100 hover:text-white",
                      )}
                      onSelect={() => {
                        if (onSelect) onSelect(video);
                        if (onValueChange) onValueChange(video.id);
                        setOpen(false);
                      }}
                    >
                      <div className="flex w-full items-start gap-3">
                        <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-none border border-neutral-700 bg-black">
                          <Image 
                            src={`https://img.youtube.com/vi/${video.youtube_id}/mqdefault.jpg`}
                            alt=""
                            fill
                            className="object-cover"
                          />
                        </div>
                        <div className="flex flex-1 flex-col justify-between min-w-0 h-full">
                          <span className="text-sm font-medium leading-tight">
                            {video.youtube_title}
                          </span>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-neutral-500">
                            <span className="flex items-center gap-1">
                              <Eye size={10} /> {formatViews(video.view_count)}
                            </span>
                            {video.duration_seconds && (
                              <span className="flex items-center gap-1">
                                <Clock size={10} /> {formatDuration(video.duration_seconds)}
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <Swords size={10} /> {video.battle_youtube_parts?.length || 0}
                            </span>
                          </div>
                        </div>
                        {value === video.id && <Check className="h-4 w-4 shrink-0 text-neutral-300" />}
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export function useYoutubeVideoOptions(search: string = "", selectedId?: string) {
  return useSWR(
    ["dropdown-youtube-video-options", search, selectedId],
    async () => {
      const supabase = createClient();
      
      let query = supabase
        .from("youtube_videos")
        .select(
          "id, youtube_id, youtube_title, view_count, published_at, duration_seconds, battle_youtube_parts!youtube_video_id(id)",
          { count: "exact" }
        );

      if (search.trim()) {
        query = query.or(`youtube_title.ilike.%${search}%,youtube_id.ilike.%${search}%`);
      }

      const { data: recentVideos, error, count } = await query
        .order("published_at", { ascending: false })
        .limit(100);

      if (error || !recentVideos) {
        return { videos: [], totalCount: 0 };
      }

      const videos = [...recentVideos];

      if (selectedId && !videos.some(v => v.id === selectedId)) {
        const { data: selectedVideo } = await supabase
          .from("youtube_videos")
          .select("id, youtube_id, youtube_title, view_count, published_at, duration_seconds, battle_youtube_parts!youtube_video_id(id)")
          .eq("id", selectedId)
          .single();

        if (selectedVideo) {
          videos.unshift(selectedVideo);
        }
      }

      return {
        videos: videos as VideoOption[],
        totalCount: count ?? videos.length
      };
    },
    { revalidateOnFocus: false, dedupingInterval: 300000 }
  );
}
