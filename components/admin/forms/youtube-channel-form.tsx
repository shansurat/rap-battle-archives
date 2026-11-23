"use client";

import React, { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { Loader2, Search, Video, ExternalLink, Calendar, Eye } from "@/components/ui/icons";
import { fetchYoutubeChannelDetailsAction } from "@/app/admin/youtube-channels/actions";
import { Textarea } from "@/components/ui/textarea";
import Image from "next/image";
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
  status?: string;
  organization_id?: string | null;
  auto_discover?: boolean;
  auto_create_battles?: boolean;
  auto_transcribe_battles?: boolean;
}

interface YoutubeChannelFormProps {
  action: (formData: FormData) => void | Promise<void>;
  mode?: YoutubeChannelFormMode;
  initialValues?: YoutubeChannelFormInitialValues;
  onClose?: () => void;
  onDetailsLoaded?: (details: { title: string; channel_id: string } | null) => void;
}

export default function YoutubeChannelForm({
  action,
  mode = "add",
  initialValues = {},
  onClose,
  onDetailsLoaded,
}: YoutubeChannelFormProps) {
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [hasLoadedDetails, setHasLoadedDetails] = useState(mode === "edit");
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [loadedData, setLoadedData] = useState<any | null>(null);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);

  React.useEffect(() => {
    if (onDetailsLoaded) {
      if (loadedData) {
        onDetailsLoaded({
          title: loadedData.title,
          channel_id: loadedData.channelId,
        });
      } else {
        onDetailsLoaded(null);
      }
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
    channel_title: string;
    channel_handle: string;
    description: string;
    thumbnail_url: string;
    view_count: number;
    subscriber_count: number;
    video_count: number;
    battle_video_count: number;
    published_at: string;
    status: string;
    organization_id: string;
    auto_discover: boolean;
    auto_create_battles: boolean;
    auto_transcribe_battles: boolean;
  }>({
    mode: "onChange",
    defaultValues: {
      channel_id: initialValues.channel_id || "",
      channel_title: initialValues.channel_title || "",
      channel_handle: initialValues.channel_handle || "",
      description: initialValues.description || "",
      thumbnail_url: initialValues.thumbnail_url || "",
      view_count: initialValues.view_count || 0,
      subscriber_count: initialValues.subscriber_count || 0,
      video_count: initialValues.video_count || 0,
      battle_video_count: initialValues.battle_video_count || 0,
      published_at: initialValues.published_at ? initialValues.published_at.split('T')[0] : "",
      status: initialValues.status || "active",
      organization_id: initialValues.organization_id || "",
      auto_discover: Boolean(initialValues.auto_discover),
      auto_create_battles: Boolean(initialValues.auto_create_battles),
      auto_transcribe_battles: Boolean(initialValues.auto_transcribe_battles),
    },
  });

  const channelIdValue = watch("channel_id");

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
      if (res.ok) {
        setValue("channel_id", res.data.channelId, { shouldValidate: true, shouldDirty: true });
        setValue("channel_title", res.data.title, { shouldValidate: true, shouldDirty: true });
        setValue("channel_handle", res.data.handle || "", { shouldValidate: true, shouldDirty: true });
        setValue("description", res.data.description || "", { shouldValidate: true, shouldDirty: true });
        setValue("thumbnail_url", res.data.thumbnailUrl || "", { shouldValidate: true, shouldDirty: true });
        setValue("view_count", res.data.viewCount, { shouldValidate: true, shouldDirty: true });
        setValue("subscriber_count", res.data.subscriberCount, { shouldValidate: true, shouldDirty: true });
        setValue("video_count", res.data.videoCount, { shouldValidate: true, shouldDirty: true });
        setValue("published_at", res.data.publishedAt ? res.data.publishedAt.split('T')[0] : "", { shouldValidate: true, shouldDirty: true });

        setLoadedData(res.data);
        setHasLoadedDetails(true);
      } else {
        setDetailsError(res.error);
        setHasLoadedDetails(false);
      }
    } catch (err: any) {
      setDetailsError(err.message || "An unexpected error occurred while loading details.");
      setHasLoadedDetails(false);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const finalCanSubmit = isValid && hasLoadedDetails && (mode === "add" || isDirty);
  const isSubmitDisabled = !finalCanSubmit || isSubmitting;

  const handleResetForm = () => {
    reset();
    if (mode === "add") {
      setHasLoadedDetails(false);
      setLoadedData(null);
      setDetailsError(null);
    }
  };

  return (
    <form
      onSubmit={handleSubmit(async (data, event) => {
        const formElement = event?.target as HTMLFormElement;
        const formData = new FormData(formElement);
        if (initialValues.id) {
          formData.set("id", initialValues.id);
        }
        formData.set("organization_id", data.organization_id || "");
        formData.set("auto_discover", String(Boolean(data.auto_discover)));
        formData.set("auto_create_battles", String(Boolean(data.auto_create_battles)));
        formData.set("auto_transcribe_battles", String(Boolean(data.auto_transcribe_battles)));
        await action(formData);
      })}
      className="flex h-full w-full flex-col overflow-hidden"
    >
      {mode === "add" && (
        <div className="w-full bg-black border-b border-neutral-800/80 px-6 py-3 flex flex-col gap-0 shrink-0">
          <div className="flex items-center gap-3">
            <Video className="h-5 w-5 text-neutral-300 shrink-0" />
            <div className="relative flex-1 flex items-center">
              <span className="text-neutral-600 text-sm select-none shrink-0 font-medium font-mono mr-1">@</span>
              <input
                id="channel_id"
                type="text"
                autoComplete="off"
                placeholder="kotdtv or UC4K6kO94x3N7V3n..."
                className="h-9 w-full bg-transparent border-0 p-0 text-sm text-neutral-100 placeholder-neutral-600 focus:outline-none focus:bg-transparent focus-visible:bg-transparent active:bg-transparent font-mono"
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
                  className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 hover:text-neutral-300 transition-all flex items-center shrink-0 bg-transparent border-0 p-0 duration-200"
                >
                  Clear
                </button>
                <span className="text-neutral-800 text-[10px] font-bold select-none shrink-0">•</span>
              </>
            )}
            <button
              type="button"
              onClick={handleLoadDetails}
              disabled={isLoadingDetails || !channelIdValue}
              className="text-[10px] font-bold uppercase tracking-widest text-neutral-300 hover:text-neutral-400 disabled:text-neutral-700 disabled:cursor-not-allowed transition-all flex items-center gap-1.5 shrink-0 bg-transparent border-0 p-0 duration-200"
            >
              {isLoadingDetails && (
                <Loader2 className="h-3 w-3 animate-spin text-neutral-500" />
              )}
              <span>load channel details</span>
            </button>
          </div>

          {errors.channel_id && (
            <p className="text-xs text-neutral-300 mt-1">{errors.channel_id.message}</p>
          )}
          {detailsError && (
            <div className="text-xs text-neutral-400 font-medium flex items-center gap-1 mt-1 bg-neutral-900 border border-neutral-800 rounded-none p-2">
              <span>⚠</span> {detailsError}
            </div>
          )}
        </div>
      )}

      {loadedData && mode === "add" && (
        <div className="w-full bg-neutral-950 border-b border-neutral-950 px-6 py-4 flex items-center gap-4 shrink-0">
          {loadedData.thumbnailUrl && (
            <div className="h-16 w-16 relative overflow-hidden rounded-full border border-neutral-800 shrink-0">
              <Image
                src={loadedData.thumbnailUrl}
                alt={loadedData.title}
                fill
                className="object-cover"
                unoptimized
              />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-bold text-neutral-100 truncate">{loadedData.title}</h3>
            {loadedData.handle && (
              <p className="text-xs text-neutral-500 font-mono mt-0.5">{loadedData.handle}</p>
            )}
            <div className="flex items-center gap-4 mt-2">
              <div className="text-[10px] text-neutral-400 uppercase tracking-wider font-mono">
                <strong className="text-neutral-200">{loadedData.subscriberCount.toLocaleString()}</strong> Subscribers
              </div>
              <div className="text-[10px] text-neutral-400 uppercase tracking-wider font-mono">
                <strong className="text-neutral-200">{loadedData.videoCount.toLocaleString()}</strong> Videos
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
        {(hasLoadedDetails || mode === "edit") && (
          <div className="space-y-5">
            {mode === "edit" && initialValues.thumbnail_url && (
              <div className="flex items-center gap-4 pb-4 border-b border-neutral-950">
                <div className="h-16 w-16 relative overflow-hidden rounded-full border border-neutral-800 shrink-0">
                  <Image
                    src={initialValues.thumbnail_url}
                    alt={initialValues.channel_title || ""}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-100">{initialValues.channel_title}</h3>
                  {initialValues.channel_handle && (
                    <p className="text-xs text-neutral-500 font-mono mt-0.5">{initialValues.channel_handle}</p>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="channel_title" className="text-xs text-neutral-400 uppercase font-bold tracking-widest">
                Channel Title
              </Label>
              <Input
                id="channel_title"
                type="text"
                className="bg-neutral-950 border-neutral-800 text-neutral-100 text-sm focus:border-neutral-700"
                {...register("channel_title", { required: "Title is required" })}
              />
              {errors.channel_title && (
                <p className="text-xs text-red-500 mt-1">{errors.channel_title.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="organization_id" className="text-xs text-neutral-400 uppercase font-bold tracking-widest">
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

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="channel_handle" className="text-xs text-neutral-400 uppercase font-bold tracking-widest">
                  Handle
                </Label>
                <Input
                  id="channel_handle"
                  type="text"
                  placeholder="@handle"
                  className="bg-neutral-950 border-neutral-800 text-neutral-100 text-sm focus:border-neutral-700 font-mono"
                  {...register("channel_handle")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="status" className="text-xs text-neutral-400 uppercase font-bold tracking-widest">
                  Status
                </Label>
                <select
                  id="status"
                  className="w-full bg-neutral-950 border border-neutral-800 text-neutral-100 text-sm focus:border-neutral-700 h-9 px-3 rounded-none focus:outline-none"
                  {...register("status", { required: "Status is required" })}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-neutral-900">
              <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block">
                Scraper &amp; Battle Automation
              </span>

              <div className="flex items-center justify-between gap-4 border border-neutral-800/80 bg-neutral-950 p-3 rounded-none">
                <div className="space-y-0.5">
                  <Label htmlFor="auto_discover" className="text-xs font-medium text-neutral-200">
                    Auto-Discover New Videos
                  </Label>
                  <p className="text-[11px] text-neutral-500">
                    Include this channel in the scheduled discovery scraper.
                  </p>
                </div>
                <Controller
                  control={control}
                  name="auto_discover"
                  render={({ field }) => (
                    <Switch
                      id="auto_discover"
                      checked={Boolean(field.value)}
                      onCheckedChange={field.onChange}
                      className="data-[state=checked]:bg-purple-500"
                    />
                  )}
                />
              </div>

              <div className="flex items-center justify-between gap-4 border border-neutral-800/80 bg-neutral-950 p-3 rounded-none">
                <div className="space-y-0.5">
                  <Label htmlFor="auto_create_battles" className="text-xs font-medium text-neutral-200">
                    Auto-Link / Draft Battles
                  </Label>
                  <p className="text-[11px] text-neutral-500">
                    Automatically link new battle videos to existing battles or create a draft battle if none exists.
                  </p>
                </div>
                <Controller
                  control={control}
                  name="auto_create_battles"
                  render={({ field }) => (
                    <Switch
                      id="auto_create_battles"
                      checked={Boolean(field.value)}
                      onCheckedChange={field.onChange}
                      className="data-[state=checked]:bg-cyan-500"
                    />
                  )}
                />
              </div>

              <div className="flex items-center justify-between gap-4 border border-neutral-800/80 bg-neutral-950 p-3 rounded-none">
                <div className="space-y-0.5">
                  <Label htmlFor="auto_transcribe_battles" className="text-xs font-medium text-neutral-200">
                    Auto-Transcribe & Chapterize
                  </Label>
                  <p className="text-[11px] text-neutral-500">
                    Automatically transcribe and generate battle-aware chapters when a video is linked to a battle.
                  </p>
                </div>
                <Controller
                  control={control}
                  name="auto_transcribe_battles"
                  render={({ field }) => (
                    <Switch
                      id="auto_transcribe_battles"
                      checked={Boolean(field.value)}
                      onCheckedChange={field.onChange}
                      className="data-[state=checked]:bg-amber-500"
                    />
                  )}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-xs text-neutral-400 uppercase font-bold tracking-widest">
                Description
              </Label>
              <Textarea
                id="description"
                className="bg-neutral-950 border-neutral-800 text-neutral-100 text-sm focus:border-neutral-700 min-h-[100px] rounded-none resize-none"
                {...register("description")}
              />
            </div>

            <div className="grid grid-cols-4 gap-4 pt-2 border-t border-neutral-950">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Subscribers</span>
                <Input
                  type="number"
                  className="bg-neutral-950 border-neutral-800 text-neutral-100 text-sm font-mono h-8"
                  {...register("subscriber_count", { valueAsNumber: true })}
                />
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Views</span>
                <Input
                  type="number"
                  className="bg-neutral-950 border-neutral-800 text-neutral-100 text-sm font-mono h-8"
                  {...register("view_count", { valueAsNumber: true })}
                />
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Videos</span>
                <Input
                  type="number"
                  className="bg-neutral-950 border-neutral-800 text-neutral-100 text-sm font-mono h-8"
                  {...register("video_count", { valueAsNumber: true })}
                />
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest block">Battles</span>
                <Input
                  type="number"
                  className="bg-neutral-950 border-neutral-800 text-neutral-100 text-sm font-mono h-8"
                  {...register("battle_video_count", { valueAsNumber: true })}
                />
              </div>
            </div>

            <div className="space-y-1.5 pt-2">
              <Label htmlFor="published_at" className="text-xs text-neutral-400 uppercase font-bold tracking-widest">
                Published Date
              </Label>
              <Input
                id="published_at"
                type="date"
                className="bg-neutral-950 border-neutral-800 text-neutral-100 text-sm h-9"
                {...register("published_at")}
              />
            </div>

            <input type="hidden" {...register("thumbnail_url")} />
            <input type="hidden" {...register("channel_id")} />
          </div>
        )}
      </div>

      <div className="bg-black border-t border-neutral-950 px-6 py-4 flex items-center justify-end gap-3 shrink-0">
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
            <div className="flex items-center gap-1.5">
              <Loader2 className="h-3 w-3 animate-spin text-white" />
              <span>Saving...</span>
            </div>
          ) : (
            <span>{mode === "add" ? "Create Channel" : "Save Changes"}</span>
          )}
        </Button>
      </div>
    </form>
  );
}
