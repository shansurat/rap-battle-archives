"use client";

import React, { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn, formatDate } from "@/lib/utils";
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  RefreshCw,
  Video,
} from "@/components/ui/icons";
import { fetchYoutubeChannelDetailsAction } from "@/app/admin/youtube-channels/actions";
import LeagueDropdown from "@/components/admin/fields/organization-dropdown";

export type YoutubeChannelFormMode = "add" | "edit";

export interface YoutubeChannelFormInitialValues {
  id?: string;
  channel_id?: string;
  channel_title?: string;
  channel_handle?: string | null;
  description?: string | null;
  thumbnail_url?: string | null;
  view_count?: number;
  subscriber_count?: number;
  video_count?: number;
  battle_video_count?: number;
  published_at?: string | null;
  updated_at?: string | null;
  status?: string;
  organization_id?: string | null;
  auto_discover?: boolean;
  auto_create_battles?: boolean;
  auto_transcribe_battles?: boolean;
}

export interface LoadedYoutubeChannelPreview {
  title: string;
  channel_id: string;
  handle?: string | null;
  thumbnail_url?: string | null;
}

interface YoutubeChannelSnapshot {
  channelId: string;
  title: string;
  handle: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  subscriberCount: number;
  viewCount: number;
  videoCount: number;
  battleVideoCount?: number;
  publishedAt: string | null;
  updatedAt?: string | null;
}

interface YoutubeChannelFormProps {
  action: (formData: FormData) => void | Promise<void>;
  mode?: YoutubeChannelFormMode;
  initialValues?: YoutubeChannelFormInitialValues;
  onClose?: () => void;
  onDetailsLoaded?: (details: LoadedYoutubeChannelPreview | null) => void;
  onSync?: () => void | Promise<void>;
  isSyncing?: boolean;
}

export function formatCompactChannelMetric(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return "0";
  if (count >= 1_000_000_000) {
    return `${(count / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}B`;
  }
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  }
  return count.toLocaleString();
}

export default function YoutubeChannelForm({
  action,
  mode = "add",
  initialValues = {},
  onClose,
  onDetailsLoaded,
  onSync,
  isSyncing = false,
}: YoutubeChannelFormProps) {
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [hasLoadedDetails, setHasLoadedDetails] = useState(mode === "edit");
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [loadedData, setLoadedData] = useState<YoutubeChannelSnapshot | null>(
    null
  );
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  React.useEffect(() => {
    if (!onDetailsLoaded) return;
    if (loadedData) {
      onDetailsLoaded({
        title: loadedData.title,
        channel_id: loadedData.channelId,
        handle: loadedData.handle,
        thumbnail_url: loadedData.thumbnailUrl,
      });
    } else {
      onDetailsLoaded(null);
    }
  }, [loadedData, onDetailsLoaded]);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    control,
    formState: { errors, isValid, isDirty, isSubmitting },
  } = useForm<{
    channel_id: string;
    status: "active" | "inactive";
    organization_id: string;
    auto_discover: boolean;
    auto_create_battles: boolean;
    auto_transcribe_battles: boolean;
  }>({
    mode: "onChange",
    defaultValues: {
      channel_id: initialValues.channel_id || "",
      status: initialValues.status === "inactive" ? "inactive" : "active",
      organization_id: initialValues.organization_id || "",
      auto_discover: Boolean(initialValues.auto_discover),
      auto_create_battles: Boolean(initialValues.auto_create_battles),
      auto_transcribe_battles: Boolean(initialValues.auto_transcribe_battles),
    },
  });

  const channelIdValue = watch("channel_id");
  const statusValue = watch("status");
  const autoDiscoverValue = watch("auto_discover");

  React.useEffect(() => {
    if (mode === "add" && loadedData && channelIdValue !== loadedData.channelId) {
      setHasLoadedDetails(false);
      setLoadedData(null);
    }
  }, [channelIdValue, loadedData, mode]);

  const handleLoadDetails = async () => {
    if (!channelIdValue) {
      setDetailsError("Please enter a YouTube Channel ID or Handle first.");
      return;
    }

    setIsLoadingDetails(true);
    setDetailsError(null);

    try {
      const res = await fetchYoutubeChannelDetailsAction(channelIdValue);
      if (res.ok && res.data) {
        const fetched: YoutubeChannelSnapshot = {
          channelId: res.data.channelId,
          title: res.data.title,
          handle: res.data.handle || null,
          description: res.data.description || null,
          thumbnailUrl: res.data.thumbnailUrl || null,
          subscriberCount: Number(res.data.subscriberCount) || 0,
          viewCount: Number(res.data.viewCount) || 0,
          videoCount: Number(res.data.videoCount) || 0,
          publishedAt: res.data.publishedAt || null,
        };
        setValue("channel_id", fetched.channelId, {
          shouldValidate: true,
          shouldDirty: true,
        });
        setLoadedData(fetched);
        setHasLoadedDetails(true);
      } else if (!res.ok) {
        setDetailsError(res.error);
        setHasLoadedDetails(false);
      }
    } catch (err: unknown) {
      setDetailsError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while loading details."
      );
      setHasLoadedDetails(false);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const handleResetForm = () => {
    reset();
    if (mode === "add") {
      setHasLoadedDetails(false);
      setLoadedData(null);
      setDetailsError(null);
    }
  };

  const snapshot: YoutubeChannelSnapshot | null =
    mode === "edit"
      ? {
          channelId: initialValues.channel_id || "",
          title: initialValues.channel_title || "",
          handle: initialValues.channel_handle || null,
          description: initialValues.description || null,
          thumbnailUrl: initialValues.thumbnail_url || null,
          subscriberCount: initialValues.subscriber_count || 0,
          viewCount: initialValues.view_count || 0,
          videoCount: initialValues.video_count || 0,
          battleVideoCount: initialValues.battle_video_count,
          publishedAt: initialValues.published_at || null,
          updatedAt: initialValues.updated_at || null,
        }
      : loadedData;

  const trimmedDescription = snapshot?.description?.trim() || "";
  const descriptionIsLong =
    trimmedDescription.length > 160 || trimmedDescription.split("\n").length > 3;

  const handleCopyChannelId = async () => {
    if (!snapshot?.channelId) return;
    try {
      await navigator.clipboard.writeText(snapshot.channelId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const finalCanSubmit =
    mode === "edit" ? isDirty : isValid && hasLoadedDetails && Boolean(loadedData);
  const isSubmitDisabled = !finalCanSubmit || isSubmitting;

  return (
    <form
      onSubmit={handleSubmit(async (data) => {
        const formData = new FormData();
        if (initialValues.id) {
          formData.set("id", initialValues.id);
        }
        formData.set("organization_id", data.organization_id || "");
        formData.set("status", data.status);
        formData.set("auto_discover", String(Boolean(data.auto_discover)));
        formData.set(
          "auto_create_battles",
          String(Boolean(data.auto_create_battles))
        );
        formData.set(
          "auto_transcribe_battles",
          String(Boolean(data.auto_transcribe_battles))
        );

        if (mode === "add" && loadedData) {
          formData.set("channel_id", loadedData.channelId);
          formData.set("channel_title", loadedData.title);
          formData.set("channel_handle", loadedData.handle || "");
          formData.set("description", loadedData.description || "");
          formData.set("thumbnail_url", loadedData.thumbnailUrl || "");
          formData.set("view_count", String(loadedData.viewCount));
          formData.set("subscriber_count", String(loadedData.subscriberCount));
          formData.set("video_count", String(loadedData.videoCount));
          formData.set("published_at", loadedData.publishedAt || "");
        }

        await action(formData);
      })}
      className="flex h-full w-full flex-col overflow-hidden"
    >
      {mode === "add" && (
        <div className="w-full bg-black border-b border-neutral-800/80 px-6 py-3 flex flex-col gap-0 shrink-0">
          <div className="flex items-center gap-3">
            <Video className="h-5 w-5 text-neutral-300 shrink-0" />
            <div className="relative flex-1 flex items-center">
              <span className="text-neutral-600 text-sm select-none shrink-0 font-medium font-mono mr-1">
                @
              </span>
              <input
                id="channel_id"
                type="text"
                autoComplete="off"
                placeholder="kotdtv or UC4K6kO94x3N7V3n..."
                className="h-9 w-full bg-transparent border-0 p-0 text-sm text-neutral-100 placeholder-neutral-600 focus:outline-none font-mono"
                aria-invalid={!!errors.channel_id}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleLoadDetails();
                  }
                }}
                {...register("channel_id", {
                  required: "YouTube Channel ID or Handle is required",
                })}
              />
            </div>
            {loadedData && (
              <>
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 hover:text-neutral-300 transition-colors shrink-0 bg-transparent border-0 p-0"
                >
                  Clear
                </button>
                <span className="text-neutral-800 text-[10px] font-bold select-none shrink-0">
                  •
                </span>
              </>
            )}
            <button
              type="button"
              onClick={handleLoadDetails}
              disabled={isLoadingDetails || !channelIdValue}
              className="text-[10px] font-bold uppercase tracking-widest text-neutral-300 hover:text-neutral-400 disabled:text-neutral-700 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 shrink-0 bg-transparent border-0 p-0"
            >
              {isLoadingDetails && (
                <Loader2 className="h-3 w-3 animate-spin text-neutral-500" />
              )}
              <span>load channel details</span>
            </button>
          </div>

          {errors.channel_id && (
            <p className="text-xs text-neutral-300 mt-1">
              {errors.channel_id.message}
            </p>
          )}
          {detailsError && (
            <div className="text-xs text-neutral-400 font-medium flex items-center gap-1.5 mt-2 bg-neutral-900 border border-neutral-800 rounded-none p-2">
              <AlertCircle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span>{detailsError}</span>
            </div>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-6 py-5">
        {hasLoadedDetails && snapshot ? (
          <div className="space-y-6">
            {/* Editable Section: Archive Configuration */}
            <section className="space-y-4">
              <div className="space-y-1.5">
                <Label
                  htmlFor="organization_id"
                  className="text-[10px] text-neutral-400 uppercase font-bold tracking-widest"
                >
                  League (Organization)
                </Label>
                <Controller
                  control={control}
                  name="organization_id"
                  render={({ field }) => (
                    <LeagueDropdown
                      value={field.value}
                      onValueChange={field.onChange}
                      placeholder="Select League"
                    />
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] text-neutral-400 uppercase font-bold tracking-widest block">
                  Status
                </span>
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <div
                      role="group"
                      aria-label="Channel status"
                      className="grid grid-cols-2 gap-px bg-neutral-800 border border-neutral-800 rounded-none"
                    >
                      <button
                        type="button"
                        aria-pressed={field.value === "active"}
                        onClick={() => field.onChange("active")}
                        className={cn(
                          "flex items-center justify-center gap-2 h-9 text-xs font-bold uppercase tracking-widest transition-colors rounded-none outline-none focus-visible:ring-1 focus-visible:ring-ring",
                          field.value === "active"
                            ? "bg-neutral-900 text-white"
                            : "bg-neutral-950 text-neutral-500 hover:text-neutral-300"
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-none",
                            field.value === "active"
                              ? "bg-emerald-500"
                              : "bg-neutral-700"
                          )}
                        />
                        Active
                      </button>
                      <button
                        type="button"
                        aria-pressed={field.value === "inactive"}
                        onClick={() => field.onChange("inactive")}
                        className={cn(
                          "flex items-center justify-center gap-2 h-9 text-xs font-bold uppercase tracking-widest transition-colors rounded-none outline-none focus-visible:ring-1 focus-visible:ring-ring",
                          field.value === "inactive"
                            ? "bg-neutral-900 text-white"
                            : "bg-neutral-950 text-neutral-500 hover:text-neutral-300"
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-none",
                            field.value === "inactive"
                              ? "bg-neutral-400"
                              : "bg-neutral-700"
                          )}
                        />
                        Inactive
                      </button>
                    </div>
                  )}
                />
              </div>

              <div className="space-y-2.5 pt-2 border-t border-neutral-900">
                <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block">
                  Scraper &amp; Battle Automation
                </span>

                <div className="border border-neutral-800/80 bg-neutral-950 divide-y divide-neutral-900 rounded-none">
                  <div className="flex items-center justify-between gap-4 p-3">
                    <div className="space-y-0.5">
                      <Label
                        htmlFor="auto_discover"
                        className="text-xs font-medium text-neutral-200 cursor-pointer"
                      >
                        Auto-Discover New Videos
                      </Label>
                      <p className="text-[11px] text-neutral-500">
                        Include this channel in the scheduled discovery scraper
                        and WebSub feed.
                      </p>
                    </div>
                    <Controller
                      control={control}
                      name="auto_discover"
                      render={({ field }) => (
                        <Switch
                          id="auto_discover"
                          size="sm"
                          checked={Boolean(field.value)}
                          onCheckedChange={field.onChange}
                        />
                      )}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 p-3">
                    <div className="space-y-0.5">
                      <Label
                        htmlFor="auto_create_battles"
                        className="text-xs font-medium text-neutral-200 cursor-pointer"
                      >
                        Auto-Link / Draft Battles
                      </Label>
                      <p className="text-[11px] text-neutral-500">
                        Automatically link new battle videos to existing battles
                        or create a draft battle.
                      </p>
                    </div>
                    <Controller
                      control={control}
                      name="auto_create_battles"
                      render={({ field }) => (
                        <Switch
                          id="auto_create_battles"
                          size="sm"
                          checked={Boolean(field.value)}
                          onCheckedChange={field.onChange}
                        />
                      )}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 p-3">
                    <div className="space-y-0.5">
                      <Label
                        htmlFor="auto_transcribe_battles"
                        className="text-xs font-medium text-neutral-200 cursor-pointer"
                      >
                        Auto-Transcribe &amp; Chapterize
                      </Label>
                      <p className="text-[11px] text-neutral-500">
                        Automatically transcribe and generate battle-aware
                        chapters when linked.
                      </p>
                    </div>
                    <Controller
                      control={control}
                      name="auto_transcribe_battles"
                      render={({ field }) => (
                        <Switch
                          id="auto_transcribe_battles"
                          size="sm"
                          checked={Boolean(field.value)}
                          onCheckedChange={field.onChange}
                        />
                      )}
                    />
                  </div>
                </div>

                {statusValue === "inactive" && autoDiscoverValue && (
                  <div
                    data-testid="inactive-discover-warning"
                    className="flex items-start gap-2 border border-amber-500/30 bg-amber-950/20 px-3 py-2 text-[11px] text-amber-300 rounded-none"
                  >
                    <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-amber-400" />
                    <span>
                      Channel is inactive — scheduled discovery and WebSub
                      subscription remain paused until status is set to Active.
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Read-Only Section: YouTube Snapshot */}
            <section
              data-testid="youtube-snapshot-section"
              className="space-y-3 pt-4 border-t border-neutral-900"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest">
                    YouTube Snapshot
                  </span>
                  {snapshot.updatedAt && (
                    <span className="text-[10px] font-mono text-neutral-600 truncate">
                      · Synced {formatDate(snapshot.updatedAt)}
                    </span>
                  )}
                </div>
                {mode === "edit" && onSync && (
                  <button
                    type="button"
                    onClick={onSync}
                    disabled={isSyncing}
                    className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-neutral-400 hover:text-neutral-200 disabled:opacity-50 transition-colors"
                  >
                    <RefreshCw
                      className={cn("h-3 w-3", isSyncing && "animate-spin")}
                    />
                    <span>{isSyncing ? "Syncing..." : "Sync now"}</span>
                  </button>
                )}
              </div>

              {/* Read-Only Stat Grid */}
              <div
                className={cn(
                  "grid gap-px bg-neutral-800/80 border border-neutral-800/80 rounded-none",
                  snapshot.battleVideoCount !== undefined
                    ? "grid-cols-4"
                    : "grid-cols-3"
                )}
              >
                <div
                  className="bg-neutral-950 px-3 py-2.5"
                  title={snapshot.subscriberCount.toLocaleString()}
                >
                  <span className="text-[9px] font-bold uppercase tracking-widest text-neutral-500 block">
                    Subscribers
                  </span>
                  <span
                    data-testid="stat-subscribers"
                    className="text-sm font-bold font-mono text-neutral-100 mt-0.5 block"
                  >
                    {formatCompactChannelMetric(snapshot.subscriberCount)}
                  </span>
                </div>

                <div
                  className="bg-neutral-950 px-3 py-2.5"
                  title={snapshot.viewCount.toLocaleString()}
                >
                  <span className="text-[9px] font-bold uppercase tracking-widest text-neutral-500 block">
                    Views
                  </span>
                  <span
                    data-testid="stat-views"
                    className="text-sm font-bold font-mono text-neutral-100 mt-0.5 block"
                  >
                    {formatCompactChannelMetric(snapshot.viewCount)}
                  </span>
                </div>

                <div
                  className="bg-neutral-950 px-3 py-2.5"
                  title={snapshot.videoCount.toLocaleString()}
                >
                  <span className="text-[9px] font-bold uppercase tracking-widest text-neutral-500 block">
                    Videos
                  </span>
                  <span
                    data-testid="stat-videos"
                    className="text-sm font-bold font-mono text-neutral-100 mt-0.5 block"
                  >
                    {snapshot.videoCount.toLocaleString()}
                  </span>
                </div>

                {snapshot.battleVideoCount !== undefined && (
                  <div
                    className="bg-neutral-950 px-3 py-2.5"
                    title={snapshot.battleVideoCount.toLocaleString()}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-widest text-neutral-500 block">
                      Battles
                    </span>
                    <span
                      data-testid="stat-battles"
                      className="text-sm font-bold font-mono text-neutral-100 mt-0.5 block"
                    >
                      {snapshot.battleVideoCount.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>

              {/* Read-Only Metadata Key-Value Rows */}
              <dl className="border border-neutral-800/80 bg-neutral-950 divide-y divide-neutral-900 rounded-none text-xs">
                <div className="flex items-center justify-between gap-4 px-3 py-2">
                  <dt className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 shrink-0">
                    Handle
                  </dt>
                  <dd className="font-mono text-neutral-200 truncate">
                    {snapshot.handle || "—"}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-4 px-3 py-2">
                  <dt className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 shrink-0">
                    Channel ID
                  </dt>
                  <dd className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-neutral-300 truncate">
                      {snapshot.channelId}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyChannelId}
                      aria-label="Copy Channel ID"
                      title="Copy Channel ID"
                      className="text-neutral-500 hover:text-neutral-200 transition-colors shrink-0"
                    >
                      {copiedId ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-4 px-3 py-2">
                  <dt className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 shrink-0">
                    Created
                  </dt>
                  <dd className="font-mono text-neutral-300">
                    {snapshot.publishedAt ? formatDate(snapshot.publishedAt) : "—"}
                  </dd>
                </div>
              </dl>

              {/* Read-Only Collapsible Description (only shown when non-empty) */}
              {trimmedDescription && (
                <div
                  data-testid="channel-description-block"
                  className="border border-neutral-800/80 bg-neutral-950 px-3 py-2.5 rounded-none space-y-1.5"
                >
                  <span className="text-[9px] font-bold uppercase tracking-widest text-neutral-500 block">
                    Description
                  </span>
                  <p
                    className={cn(
                      "text-xs text-neutral-400 whitespace-pre-wrap leading-relaxed",
                      !isDescriptionExpanded && "line-clamp-3"
                    )}
                  >
                    {trimmedDescription}
                  </p>
                  {descriptionIsLong && (
                    <button
                      type="button"
                      onClick={() => setIsDescriptionExpanded((prev) => !prev)}
                      className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 hover:text-neutral-200 transition-colors"
                    >
                      {isDescriptionExpanded ? "Show less" : "Show more"}
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center text-neutral-500">
            <Video className="h-7 w-7 text-neutral-700 mb-3" />
            <p className="text-xs font-medium text-neutral-400">
              Enter a YouTube handle or Channel ID above to fetch channel
              details.
            </p>
          </div>
        )}
      </div>

      <div className="bg-black border-t border-neutral-900 px-6 py-4 flex items-center justify-end gap-3 shrink-0">
        {onClose && (
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="rounded-none border-neutral-800 hover:bg-neutral-900 text-neutral-300 font-bold uppercase tracking-wider text-xs px-4"
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          disabled={isSubmitDisabled}
          className="rounded-none bg-purple-900 hover:bg-purple-800 text-white font-bold uppercase tracking-wider text-xs px-6 transition-all"
        >
          {isSubmitting ? (
            <span>Saving...</span>
          ) : (
            <span>{mode === "add" ? "Create Channel" : "Save Changes"}</span>
          )}
        </Button>
      </div>
    </form>
  );
}
