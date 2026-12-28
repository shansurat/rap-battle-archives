"use client";

import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import { toast } from "sonner";
import {
  createYoutubeChannelAction,
  updateYoutubeChannelAction,
  deleteYoutubeChannelAction,
  refreshYoutubeChannelDetailsAction,
  toggleChannelAutomationAction,
} from "./actions";
import YoutubeChannelForm, {
  type LoadedYoutubeChannelPreview,
} from "@/components/admin/forms/youtube-channel-form";
import YoutubeChannelMissingBattlesTab from "@/components/admin/sections/youtube-channel-missing-battles-tab";
import AdminTableFooter from "@/components/admin/admin-table-footer";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { LoadingState } from "@/components/ui/loading-state";
import {
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  RefreshCw,
  Video,
  Trash2,
  Pencil,
} from "@/components/ui/icons";
import { format } from "date-fns";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import Image from "next/image";
import { cn } from "@/lib/utils";

type ChannelRow = {
  id: string;
  channel_id: string;
  channel_title: string;
  channel_handle: string | null;
  description: string | null;
  thumbnail_url: string | null;
  view_count: number;
  subscriber_count: number;
  video_count: number;
  battle_video_count: number;
  published_at: string | null;
  status: string;
  auto_discover?: boolean;
  auto_create_battles?: boolean;
  auto_transcribe_battles?: boolean;
  created_at: string;
  updated_at: string;
  organization_id: string | null;
  organization?: {
    id: string;
    name: string | null;
    logo_image?: {
      public_url: string;
    } | null;
  } | null;
};

const formatNumber = (num: number) => {
  return num.toLocaleString();
};

export default function YoutubeChannelsAdminPage() {
  const [headerActionsRoot, setHeaderActionsRoot] = useState<HTMLElement | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<ChannelRow | null>(null);
  const [loadedChannelDetails, setLoadedChannelDetails] =
    useState<LoadedYoutubeChannelPreview | null>(null);

  const [sheetTab, setSheetTab] = useState<"details" | "missing">("details");

  useEffect(() => {
    if (!editingChannel) {
      setSheetTab("details");
    }
  }, [editingChannel]);

  useEffect(() => {
    if (!isAddOpen) {
      setLoadedChannelDetails(null);
    }
  }, [isAddOpen]);

  const sortColumns: Array<{ label: string; value: keyof ChannelRow }> = [
    { label: "Title", value: "channel_title" },
    { label: "Handle", value: "channel_handle" },
    { label: "Subscribers", value: "subscriber_count" },
    { label: "Videos", value: "video_count" },
    { label: "Battle Videos", value: "battle_video_count" },
    { label: "Views", value: "view_count" },
    { label: "Published At", value: "published_at" },
    { label: "Added At", value: "created_at" },
    { label: "Last Updated At", value: "updated_at" },
  ];

  const [sortBy, setSortBy] = useState<keyof ChannelRow>("subscriber_count");
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState("");
  const pageSizeOptions = [50, 100, 200];
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  const [isRefreshing, setIsRefreshing] = useState<string | null>(null);

  const [supabase] = useState(() => createClient());

  const fetchChannels = async (): Promise<ChannelRow[]> => {
    const { data, error } = await supabase
      .from("youtube_channels")
      .select("*, organization:organizations(id, name, logo_image:logo_id(public_url))")
      .order("subscriber_count", { ascending: false });

    if (error) throw error;
    return data as ChannelRow[];
  };

  const { data: channels = [], error, isLoading, mutate } = useSWR<ChannelRow[]>("admin-youtube-channels", fetchChannels, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    keepPreviousData: true,
  });

  useEffect(() => {
    setHeaderActionsRoot(document.getElementById("admin-header-actions"));

    const channel = supabase
      .channel(`youtube_channels_changes_${Math.random()}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'youtube_channels'
        },
        () => {
          console.log("Realtime update detected (youtube_channels), mutating...");
          mutate();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [mutate, supabase]);

  const handleHeaderSort = (column: keyof ChannelRow) => {
    if (sortBy === column) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(column);
      setSortAsc(true);
    }
    setPage(1);
  };

  const renderSortIndicator = (column: keyof ChannelRow) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={14} />;
    }

    return sortAsc ? (
      <ArrowUp size={14} className="text-neutral-300" />
    ) : (
      <ArrowDown size={14} className="text-neutral-300" />
    );
  };

  const renderColumnLabelColor = (column: keyof ChannelRow) => {
    if (sortBy === column) return "text-neutral-400";
    return "";
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this channel?")) return;
    const result = await deleteYoutubeChannelAction(id);
    if (result.ok) {
      toast.success("Channel deleted");
      mutate();
    } else {
      toast.error(result.error);
    }
  };

  const handleRefresh = async (id: string, channelId: string) => {
    setIsRefreshing(id);
    const result = await refreshYoutubeChannelDetailsAction(id, channelId);
    setIsRefreshing(null);
    if (result.ok) {
      if (result.data) {
        setEditingChannel((prev) =>
          prev && prev.id === id
            ? { ...prev, ...result.data, organization: prev.organization }
            : prev
        );
      }
      toast.success("Synced latest details from YouTube");
      mutate();
    } else {
      toast.error(result.error);
    }
  };

  const handleToggleAutomation = async (
    id: string,
    field: "auto_discover" | "auto_create_battles" | "auto_transcribe_battles",
    nextVal: boolean
  ) => {
    const result = await toggleChannelAutomationAction(id, field, nextVal);
    if (result.ok) {
      mutate();
    } else {
      toast.error(result.error);
    }
  };

  let filteredChannels = filter.trim() === ""
    ? channels
    : channels.filter(c =>
        (c.channel_title && c.channel_title.toLowerCase().includes(filter.toLowerCase())) ||
        (c.channel_handle && c.channel_handle.toLowerCase().includes(filter.toLowerCase())) ||
        (c.channel_id && c.channel_id.toLowerCase().includes(filter.toLowerCase())) ||
        (c.id && c.id.toLowerCase().includes(filter.toLowerCase()))
      );

  filteredChannels = [...filteredChannels].sort((a, b) => {
    let aVal: any = a[sortBy];
    let bVal: any = b[sortBy];

    aVal = aVal ?? "";
    bVal = bVal ?? "";

    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });

  const totalPages = Math.ceil(filteredChannels.length / pageSize) || 1;
  const currentPage = Math.min(page, totalPages);
  const paginatedChannels = filteredChannels.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap justify-end">
      <div className="relative" ref={sortDropdownRef}>
        <button
          type="button"
          className="rounded-none border border-neutral-700 bg-neutral-900 text-sm px-3 py-1.5 flex items-center justify-between min-w-[220px] hover:bg-neutral-800 transition-colors"
          onClick={() => setSortDropdownOpen(!sortDropdownOpen)}
        >
          <span className="truncate">{sortColumns.find(opt => opt.value === sortBy)?.label}</span>
          <span className="ml-4 flex items-center gap-2">
            <span className={cn(
              "px-2 py-0.5 rounded-none text-xs border border-neutral-700",
              sortAsc ? "bg-neutral-800 text-neutral-200" : "bg-neutral-900 text-neutral-400"
            )}>
              {sortAsc ? "Asc" : "Desc"}
            </span>
            <ChevronDown size={16} />
          </span>
        </button>
        {sortDropdownOpen && (
          <div className="absolute right-0 mt-1 w-full bg-neutral-900 border border-neutral-700 rounded-none z-50 overflow-hidden">
            {sortColumns.map(opt => (
              <button
                key={opt.value}
                type="button"
                className={cn(
                  "w-full text-left px-3 py-2 text-sm hover:bg-neutral-800 transition-colors",
                  sortBy === opt.value ? "bg-neutral-800 text-white font-semibold" : "text-neutral-400"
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
          </div>
        )}
      </div>

      <div className="relative w-[240px]">
        <input
          type="text"
          placeholder="Filter channels..."
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage(1);
          }}
          className="w-full bg-neutral-900 border border-neutral-700 rounded-none text-sm px-3 py-1.5 text-white placeholder-neutral-500 focus:outline-none focus:border-neutral-600"
        />
      </div>

      <button
        type="button"
        onClick={() => setIsAddOpen(true)}
        className="bg-white text-black px-3 py-1.5 rounded-none text-sm font-semibold hover:bg-white/95 transition-colors"
      >
        Add New Channel
      </button>
    </div>
  );

  return (
    <TooltipProvider delayDuration={0}>
      <div className="w-full flex h-full flex-col">
        {headerActionsRoot && createPortal(headerActions, headerActionsRoot)}

        <div className="flex flex-col flex-1 min-h-0">
          <div className="bg-neutral-900 border border-neutral-800 overflow-auto flex-1 min-h-0 relative">
            <table className="w-full min-w-[1560px] border-separate border-spacing-0 text-left text-xs table-fixed">
              <thead className="bg-neutral-800 text-neutral-400 text-xs uppercase font-bold sticky top-0 z-50">
                <tr>
                  <th
                    className="sticky left-0 top-0 z-50 min-w-[320px] w-[320px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors uppercase font-bold text-xs"
                    onClick={() => handleHeaderSort("channel_title")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("channel_title")}>Channel</span>
                      {renderSortIndicator("channel_title")}
                    </div>
                  </th>
                  <th className="sticky top-0 z-40 min-w-[180px] w-[180px] bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors uppercase font-bold text-xs">
                    League
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[120px] w-[120px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("subscriber_count")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("subscriber_count")}>Subscribers</span>
                      {renderSortIndicator("subscriber_count")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[100px] w-[100px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("video_count")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("video_count")}>Videos</span>
                      {renderSortIndicator("video_count")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[100px] w-[100px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("battle_video_count")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("battle_video_count")}>Battles</span>
                      {renderSortIndicator("battle_video_count")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[120px] w-[120px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("view_count")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("view_count")}>Total Views</span>
                      {renderSortIndicator("view_count")}
                    </div>
                  </th>
                  <th className="sticky top-0 z-40 min-w-[100px] w-[100px] bg-neutral-800 p-2.5 border-r border-neutral-600/50">
                    Status
                  </th>
                  <th className="sticky top-0 z-40 min-w-[250px] w-[250px] bg-neutral-800 p-2.5 border-r border-neutral-600/50">
                    Automation
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("published_at")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("published_at")}>Published At</span>
                      {renderSortIndicator("published_at")}
                    </div>
                  </th>
                  <th
                    className="sticky top-0 z-40 min-w-[180px] w-[180px] cursor-pointer whitespace-nowrap bg-neutral-800 p-2.5 border-r border-neutral-600/50 hover:text-white transition-colors"
                    onClick={() => handleHeaderSort("updated_at")}
                  >
                    <div className="flex w-full items-center justify-between gap-2 uppercase">
                      <span className={renderColumnLabelColor("updated_at")}>Last Synced</span>
                      {renderSortIndicator("updated_at")}
                    </div>
                  </th>
                  <th className="sticky top-0 z-40 min-w-[120px] w-[120px] bg-neutral-800 p-2.5">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="p-0 border-none">
                      <div className="flex items-center justify-center min-h-[300px] w-full bg-neutral-900 absolute inset-0 z-50">
                        <LoadingState message="Loading YouTube Channels..." />
                      </div>
                    </td>
                  </tr>
                ) : paginatedChannels.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-neutral-500 font-medium bg-neutral-900/30">
                      No channels found. Click &quot;Add New Channel&quot; to get started.
                    </td>
                  </tr>
                ) : paginatedChannels.map((channel) => (
                  <tr
                    key={channel.id}
                    className="group h-12 odd:bg-neutral-900/30 even:bg-neutral-900/10 hover:bg-neutral-800/50 transition-colors"
                  >
                    <td className="sticky left-0 z-30 min-w-[320px] w-[320px] p-0">
                      <div className="absolute inset-0 flex items-center gap-3 border-r border-neutral-600/50 px-3 py-2 text-xs text-neutral-200 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800">
                        <div className="relative h-8 w-8 shrink-0 rounded-full overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center">
                          {channel.thumbnail_url ? (
                            <Image
                              src={channel.thumbnail_url}
                              alt=""
                              fill
                              className="object-cover"
                              unoptimized
                            />
                          ) : (
                            <Video className="h-4 w-4 text-neutral-500" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="block max-w-full truncate text-left text-sm font-medium underline-offset-2 transition-colors group-hover:underline hover:text-neutral-300 focus-visible:text-neutral-300"
                            onClick={() => setEditingChannel(channel)}
                            title={channel.channel_title}
                          >
                            {channel.channel_title}
                          </button>
                          <div className="flex items-center gap-1.5 truncate text-[9px] font-mono font-light text-neutral-500">
                            <span title={channel.id}>{channel.id}</span>
                            <span className="text-neutral-700">•</span>
                            <span title={channel.channel_handle || ""}>{channel.channel_handle || "—"}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (channel.channel_handle) {
                              window.open(`https://youtube.com/${channel.channel_handle}`, "_blank");
                            } else {
                              window.open(`https://youtube.com/channel/${channel.channel_id}`, "_blank");
                            }
                          }}
                          className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-neutral-500 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 hover:text-neutral-300 transition-all focus:opacity-100"
                          aria-label={`Open YouTube channel ${channel.channel_id}`}
                          title="Open on YouTube"
                        >
                          <ExternalLink size={13} />
                        </button>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center gap-2 px-3 py-2 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50 transition-colors font-medium">
                        {channel.organization ? (
                          <>
                            {channel.organization.logo_image?.public_url ? (
                              <div className="relative h-6 w-6 shrink-0 overflow-hidden bg-transparent">
                                <Image
                                  src={channel.organization.logo_image.public_url}
                                  alt=""
                                  fill
                                  className="object-contain"
                                />
                              </div>
                            ) : (
                              <div className="h-6 w-6 shrink-0 bg-neutral-800 border border-neutral-700 flex items-center justify-center text-[8px] font-bold text-neutral-400">
                                {channel.organization.name?.charAt(0).toUpperCase() || "L"}
                              </div>
                            )}
                            <span className="truncate">{channel.organization.name}</span>
                          </>
                        ) : (
                          <span className="text-neutral-500">—</span>
                        )}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[120px] w-[120px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50 transition-colors font-medium tabular-nums">
                        {formatNumber(channel.subscriber_count)}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[100px] w-[100px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50 transition-colors font-medium tabular-nums">
                        {formatNumber(channel.video_count)}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[100px] w-[100px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50 transition-colors font-medium tabular-nums">
                        {formatNumber(channel.battle_video_count)}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[120px] w-[120px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50 transition-colors font-medium tabular-nums">
                        {formatNumber(channel.view_count)}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[100px] w-[100px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50 transition-colors font-medium">
                        <span className={cn(
                          "inline-flex items-center gap-1.5 px-2 py-0.5 text-[9px] uppercase tracking-wider font-bold border",
                          channel.status === "active"
                            ? "bg-green-950/20 text-green-400 border-green-900/50"
                            : "bg-neutral-950 text-neutral-500 border-neutral-800"
                        )}>
                          {channel.status}
                        </span>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[250px] w-[250px]">
                      <div className="absolute inset-0 flex items-center gap-1.5 px-3 py-2 text-xs group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50 transition-colors">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleAutomation(
                              channel.id,
                              "auto_discover",
                              !channel.auto_discover
                            )
                          }
                          className={cn(
                            "px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider border rounded-none transition-colors",
                            channel.auto_discover
                              ? "bg-purple-500/15 text-purple-300 border-purple-500/40"
                              : "bg-neutral-950 text-neutral-600 border-neutral-800 hover:text-neutral-400"
                          )}
                          title="Toggle scheduled video discovery for this channel"
                        >
                          Discover
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleAutomation(
                              channel.id,
                              "auto_create_battles",
                              !channel.auto_create_battles
                            )
                          }
                          className={cn(
                            "px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider border rounded-none transition-colors",
                            channel.auto_create_battles
                              ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/40"
                              : "bg-neutral-950 text-neutral-600 border-neutral-800 hover:text-neutral-400"
                          )}
                          title="Toggle automatic battle linking & draft creation for new videos"
                        >
                          Battles
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleAutomation(
                              channel.id,
                              "auto_transcribe_battles",
                              !channel.auto_transcribe_battles
                            )
                          }
                          className={cn(
                            "px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider border rounded-none transition-colors",
                            channel.auto_transcribe_battles
                              ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                              : "bg-neutral-950 text-neutral-600 border-neutral-800 hover:text-neutral-400"
                          )}
                          title="Toggle automatic transcription & chapter generation for linked battles"
                        >
                          Transcribe
                        </button>
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50 transition-colors font-medium tabular-nums">
                        {channel.published_at ? format(new Date(channel.published_at), "MMM d, yyyy") : "—"}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[180px] w-[180px]">
                      <div className="absolute inset-0 flex items-center px-3 py-2 text-xs text-neutral-300 group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 border-r border-neutral-600/50 transition-colors font-medium tabular-nums">
                        {format(new Date(channel.updated_at), "MMM d, yyyy h:mm a")}
                      </div>
                    </td>
                    <td className="z-0 p-0 relative min-w-[120px] w-[120px]">
                      <div className="absolute inset-0 flex items-center gap-1.5 px-3 py-2 text-xs group-odd:bg-neutral-900 group-even:bg-black group-hover:bg-neutral-800 transition-colors font-medium">
                        <button
                          onClick={() => handleRefresh(channel.id, channel.channel_id)}
                          disabled={isRefreshing === channel.id}
                          className="p-1 hover:bg-neutral-700 text-neutral-400 hover:text-white rounded-none disabled:opacity-50"
                          title="Refresh Stats"
                        >
                          <RefreshCw size={14} className={cn(isRefreshing === channel.id && "animate-spin")} />
                        </button>
                        <button
                          onClick={() => setEditingChannel(channel)}
                          className="p-1 hover:bg-neutral-700 text-neutral-400 hover:text-white rounded-none"
                          title="Edit Channel"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(channel.id)}
                          className="p-1 hover:bg-neutral-700 text-neutral-400 hover:text-red-400 rounded-none"
                          title="Delete Channel"
                        >
                          <Trash2 size={14} />
                        </button>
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
            totalItems={filteredChannels.length}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </div>

        <Sheet open={isAddOpen} onOpenChange={setIsAddOpen}>
          <SheetContent side="right" className="h-dvh !w-[min(96vw,520px)] !max-w-none gap-0 border-l border-neutral-800 bg-black p-0 text-neutral-100">
            <div className="flex h-full flex-col overflow-hidden">
              <SheetHeader className="bg-neutral-950 border-b border-neutral-900 px-6 py-4 items-center shrink-0">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-11 w-11 relative overflow-hidden rounded-none bg-neutral-900 border border-neutral-800 flex items-center justify-center shrink-0">
                    {loadedChannelDetails?.thumbnail_url ? (
                      <Image
                        src={loadedChannelDetails.thumbnail_url}
                        alt={loadedChannelDetails.title}
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <Video className="h-5 w-5 text-neutral-600" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <SheetTitle className="text-neutral-100 mt-0 text-lg font-bold tracking-tight truncate">
                      {loadedChannelDetails ? loadedChannelDetails.title : "Add YouTube Channel"}
                    </SheetTitle>
                    <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-wider mt-0.5">
                      {loadedChannelDetails ? (
                        <span>
                          {loadedChannelDetails.handle ? `${loadedChannelDetails.handle} · ` : ""}
                          {loadedChannelDetails.channel_id}
                        </span>
                      ) : (
                        <span className="font-sans tracking-normal text-neutral-500">
                          Track a new YouTube channel in the archive
                        </span>
                      )}
                    </SheetDescription>
                  </div>
                </div>
              </SheetHeader>
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <YoutubeChannelForm
                  mode="add"
                  onDetailsLoaded={setLoadedChannelDetails}
                  action={async (fd) => {
                    const res = await createYoutubeChannelAction(fd);
                    if (res.ok) {
                      toast.success("Channel added");
                      mutate();
                      setIsAddOpen(false);
                    } else {
                      toast.error(res.error);
                    }
                  }}
                  onClose={() => setIsAddOpen(false)}
                />
              </div>
            </div>
          </SheetContent>
        </Sheet>

        <Sheet open={!!editingChannel} onOpenChange={(open) => !open && setEditingChannel(null)}>
          <SheetContent
            side="right"
            className={cn(
              "h-dvh !max-w-none gap-0 border-l border-neutral-800 bg-black p-0 text-neutral-100 transition-[width] duration-200",
              sheetTab === "missing" ? "!w-[min(96vw,860px)]" : "!w-[min(96vw,520px)]"
            )}
          >
            {editingChannel && (
              <div className="flex h-full flex-col overflow-hidden">
                <SheetHeader
                  className="bg-neutral-950 border-b border-neutral-900 px-6 py-4 items-center shrink-0"
                  right={
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          handleRefresh(editingChannel.id, editingChannel.channel_id)
                        }
                        disabled={isRefreshing === editingChannel.id}
                        title="Sync from YouTube"
                        aria-label="Sync from YouTube"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-white disabled:opacity-50"
                      >
                        <RefreshCw
                          size={16}
                          className={cn(
                            isRefreshing === editingChannel.id && "animate-spin"
                          )}
                        />
                      </button>
                      <a
                        href={`https://www.youtube.com/${
                          editingChannel.channel_handle ||
                          `channel/${editingChannel.channel_id}`
                        }`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open on YouTube"
                        aria-label="Open on YouTube"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-white"
                      >
                        <ExternalLink size={16} />
                      </a>
                    </div>
                  }
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="h-11 w-11 relative overflow-hidden rounded-none bg-neutral-900 border border-neutral-800 flex items-center justify-center shrink-0">
                      {editingChannel.thumbnail_url ? (
                        <Image
                          src={editingChannel.thumbnail_url}
                          alt={editingChannel.channel_title}
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <Video className="h-5 w-5 text-neutral-600" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <SheetTitle className="text-neutral-100 mt-0 text-lg font-bold tracking-tight truncate">
                        {editingChannel.channel_title}
                      </SheetTitle>
                      <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-wider mt-0.5">
                        {editingChannel.channel_handle
                          ? `${editingChannel.channel_handle} · `
                          : ""}
                        {editingChannel.channel_id}
                      </SheetDescription>
                    </div>
                  </div>
                </SheetHeader>
                <div className="flex border-b border-neutral-800 bg-black overflow-hidden relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setSheetTab("details")}
                    className={cn(
                      "flex flex-1 items-center justify-center gap-2 py-3 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none focus-visible:outline-none transition-all",
                      sheetTab === "details"
                        ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500"
                        : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"
                    )}
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheetTab("missing")}
                    className={cn(
                      "flex flex-1 items-center justify-center gap-2 py-3 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 focus:outline-none focus-visible:outline-none transition-all",
                      sheetTab === "missing"
                        ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500"
                        : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"
                    )}
                  >
                    Missing Battles
                  </button>
                </div>
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  {sheetTab === "details" ? (
                    <YoutubeChannelForm
                      key={editingChannel.id}
                      mode="edit"
                      initialValues={{
                        id: editingChannel.id,
                        channel_id: editingChannel.channel_id,
                        channel_title: editingChannel.channel_title,
                        channel_handle: editingChannel.channel_handle,
                        description: editingChannel.description,
                        thumbnail_url: editingChannel.thumbnail_url,
                        view_count: editingChannel.view_count,
                        subscriber_count: editingChannel.subscriber_count,
                        video_count: editingChannel.video_count,
                        battle_video_count: editingChannel.battle_video_count,
                        published_at: editingChannel.published_at,
                        updated_at: editingChannel.updated_at,
                        status: editingChannel.status,
                        organization_id: editingChannel.organization_id,
                        auto_discover: Boolean(editingChannel.auto_discover),
                        auto_create_battles: Boolean(editingChannel.auto_create_battles),
                        auto_transcribe_battles: Boolean(editingChannel.auto_transcribe_battles),
                      }}
                      onSync={() =>
                        handleRefresh(editingChannel.id, editingChannel.channel_id)
                      }
                      isSyncing={isRefreshing === editingChannel.id}
                      action={async (fd) => {
                        const res = await updateYoutubeChannelAction(fd);
                        if (res.ok) {
                          toast.success("Channel settings saved");
                          mutate();
                          setEditingChannel(null);
                        } else {
                          toast.error(res.error);
                        }
                      }}
                      onClose={() => setEditingChannel(null)}
                    />
                  ) : (
                    <YoutubeChannelMissingBattlesTab
                      dbChannelId={editingChannel.id}
                      youtubeChannelId={editingChannel.channel_id}
                      autoDiscover={Boolean(editingChannel.auto_discover)}
                      autoCreateBattles={Boolean(editingChannel.auto_create_battles)}
                      onChannelUpdated={() => mutate()}
                    />
                  )}
                </div>
              </div>
            )}
          </SheetContent>
        </Sheet>
      </div>
    </TooltipProvider>
  );
}
