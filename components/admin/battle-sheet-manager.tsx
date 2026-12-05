"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback, useRef } from "react";
import { useSWRConfig } from "swr";
import { createClient } from "@/lib/supabase/client";
import { LoadingState } from "@/components/ui/loading-state";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import BattleForm from "@/components/admin/forms/battle-form";
import { createBattleAction, updateBattleAction, deleteBattleAction } from "@/lib/actions/battles";
import { Loader2, FileText, Users, SquarePlay, ExternalLink, ListChecks, Trash2, Video } from "@/components/ui/icons";
import Link from "next/link";
import Image from "next/image";
import { useLeagueOptions } from "@/components/admin/fields/organization-dropdown";
import { useEventOptions } from "@/components/admin/fields/event-dropdown";
import { useTournamentOptions } from "@/components/admin/fields/tournament-dropdown";
import { useDivisionOptions } from "@/components/admin/fields/division-dropdown";
import { useYoutubeVideoOptions } from "@/components/admin/fields/youtube-video-dropdown";
import { mapBattleRow, battleSelectQuery } from "@/lib/admin/mappers";
import { NativeYoutubePlayer, NativeYoutubePlayerHandle } from "@/components/global/native-youtube-player";
import { getBattleInitialValuesFromVideoAction } from "@/app/admin/youtube-videos/actions";


export function BattleSheetManager() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { mutate } = useSWRConfig();

  const viewId = searchParams.get("view");
  const editId = (viewId?.startsWith("btl-") ? viewId : (pathname.startsWith("/admin/battles") ? viewId : null)) || searchParams.get("edit-battle");
  const isAdding = searchParams.get("add-battle") === "true";
  const fromVideoId = searchParams.get("from_video") || searchParams.get("from-video");
  const isOpen = !!editId || isAdding;

  // Optimistic open state for instant closing response
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    setSheetOpen(isOpen);
  }, [isOpen]);

  // Cached values to preserve UI during the 300ms closing slide-out animation
  const cachedEditIdRef = useRef<string | null>(null);
  const cachedIsAddingRef = useRef<boolean>(false);

  if (isOpen) {
    cachedEditIdRef.current = editId;
    cachedIsAddingRef.current = isAdding;
  }

  const effectiveEditId = editId || (sheetOpen ? cachedEditIdRef.current : null);
  const effectiveIsAdding = isAdding || (sheetOpen ? (cachedIsAddingRef.current && !effectiveEditId) : false);

  const [activeTab, setActiveTab] = useState<"details" | "participants" | "videos" | "judgements">("details");
  const [initialData, setInitialData] = useState<any>(null);
  const [isBattleLoading, setIsBattleLoading] = useState(false);
  const [videoNotice, setVideoNotice] = useState<string | null>(null);
  
  const [showVideo, setShowVideo] = useState(false);
  const [selectedVideoPart, setSelectedVideoPart] = useState<number>(0);

  const { isLoading: isLoadingOrgs } = useLeagueOptions();
  const { isLoading: isLoadingEvents } = useEventOptions();
  const { isLoading: isLoadingTournaments } = useTournamentOptions();
  const { isLoading: isLoadingDivisions } = useDivisionOptions();
  const { isLoading: isLoadingVideos } = useYoutubeVideoOptions();

  const isLoading = isBattleLoading || isLoadingOrgs || isLoadingEvents || isLoadingTournaments || isLoadingDivisions || isLoadingVideos;

  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>("");
  const [editSlug, setEditSlug] = useState<string>("");

  const [isDeleting, setIsDeleting] = useState(false);
  const playerRef = useRef<NativeYoutubePlayerHandle>(null);

  useEffect(() => {
    if (activeTab !== "judgements" || !showVideo) return;
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        e.stopPropagation();
        if (playerRef.current) {
          playerRef.current.currentTime = Math.max(0, playerRef.current.currentTime - 5);
        }
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        e.stopPropagation();
        if (playerRef.current) {
          playerRef.current.currentTime = Math.min(playerRef.current.duration, playerRef.current.currentTime + 5);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [activeTab, showVideo]);

  const closeSheet = useCallback(() => {
    setSheetOpen(false);
    const params = new URLSearchParams(searchParams.toString());
    const currentView = params.get("view");
    if (currentView?.startsWith("btl-") || pathname === "/admin/battles") {
      params.delete("view");
    }
    params.delete("edit-battle");
    params.delete("add-battle");
    params.delete("from_video");
    params.delete("from-video");
    const query = params.toString();
    router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }, [pathname, router, searchParams]);

  const handleDelete = useCallback(async () => {
    if (!effectiveEditId) return;
    if (!confirm("Are you sure you want to delete this battle? This action is permanent and cannot be undone.")) return;

    setIsDeleting(true);
    try {
      const res = await deleteBattleAction(effectiveEditId);
      if (res.ok) {
        mutate("admin-battles-v5");
        mutate((key) => Array.isArray(key) && (key[0] === "event_battles" || key[0] === "tournament_battles"), undefined, { revalidate: true });
        closeSheet();
      } else {
        alert(res.error || "Failed to delete battle.");
      }
    } catch (err: any) {
      alert(err?.message || "An error occurred while deleting the battle.");
    } finally {
      setIsDeleting(false);
    }
  }, [effectiveEditId, closeSheet, mutate]);

  // Defer heavy state cleanup until after the 350ms slide-out animation finishes
  useEffect(() => {
    if (!sheetOpen && !isOpen) {
      const timer = setTimeout(() => {
        cachedEditIdRef.current = null;
        cachedIsAddingRef.current = false;
        setActiveTab("details");
        setInitialData(null);
        setEditLogoPreview(null);
        setEditName("");
        setEditSlug("");
        setShowVideo(false);
        setSelectedVideoPart(0);
        setVideoNotice(null);
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [sheetOpen, isOpen]);

  const fetchVideoInitialData = useCallback(async (videoId: string) => {
    setIsBattleLoading(true);
    try {
      const res = await getBattleInitialValuesFromVideoAction(videoId);
      if (res.ok) {
        const { initialValues, organizationLogoUrl, candidateSlug, existingBattle } = res.data;
        setInitialData(initialValues);
        setEditName(initialValues.name || "");
        setEditSlug(initialValues.slug || candidateSlug || "");
        setEditLogoPreview(organizationLogoUrl || null);

        if (existingBattle) {
          setVideoNotice(`A battle with slug "${existingBattle.slug}" already exists in the archive.`);
        } else {
          setVideoNotice(null);
        }
      } else {
        alert(res.error || "Failed to load video details.");
      }
    } catch (err: unknown) {
      console.error("fetchVideoInitialData error:", err);
      alert(err instanceof Error ? err.message : "An unexpected error occurred while loading video details.");
    } finally {
      setIsBattleLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdding && fromVideoId) {
      fetchVideoInitialData(fromVideoId);
    }
  }, [isAdding, fromVideoId, fetchVideoInitialData]);

  const fetchBattle = useCallback(async (id: string) => {
    setIsBattleLoading(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("battles")
      .select(battleSelectQuery)
      .eq("id", id)
      .single();

    if (error) {
      console.error("fetchBattle error:", error);
    }
    
    if (data && !error) {
      // Use mapBattleRow from mappers.ts to avoid duplication
      const mappedData = mapBattleRow(data);

      // Check if this battle is an auto-created draft with unmatched emcees needing review
      const { data: reviewVideo } = await supabase
        .from("youtube_videos")
        .select("id, auto_battle_status, auto_battle_meta")
        .eq("auto_battle_id", id)
        .eq("auto_battle_status", "needs_review")
        .maybeSingle();

      const unmatchedList: Array<{ team_side?: string; raw_name?: string }> = Array.isArray(
        (reviewVideo as any)?.auto_battle_meta?.unmatched_participants
      )
        ? (reviewVideo as any).auto_battle_meta.unmatched_participants
        : [];

      if (unmatchedList.length > 0) {
        const existingBilled = new Set(
          (mappedData.participants || []).map((p: any) =>
            String(p.billed_as || p.emcee_name || "").toLowerCase().trim()
          )
        );
        const toAppend = unmatchedList
          .filter((u) => u.raw_name && !existingBilled.has(u.raw_name.toLowerCase().trim()))
          .map((u, idx) => ({
            id: `unmatched-${idx}-${Date.now()}`,
            emcee_id: "",
            team_side: u.team_side || "a",
            billed_as: u.raw_name || "",
            representing_organization_id: null,
            emcee_name: u.raw_name || "",
            emcee_slug: null,
            is_unofficial: false,
          }));

        if (toAppend.length > 0) {
          mappedData.participants = [...(mappedData.participants || []), ...toAppend];
          setVideoNotice(
            `Auto-created draft has ${toAppend.length} unmatched emcee${toAppend.length > 1 ? "s" : ""} — link or create as draft emcee below and save.`
          );
          setActiveTab("participants");
        } else {
          setVideoNotice(null);
        }
      } else {
        setVideoNotice(null);
      }

      setInitialData(mappedData);
      setEditName(mappedData.name || mappedData.visual_title || "");
      setEditSlug(mappedData.slug || "");
      setEditLogoPreview(mappedData.event?.organizers?.[0]?.logoUrl || mappedData.event?.organization?.logo?.public_url || null);
    }
    setIsBattleLoading(false);
  }, []);

  useEffect(() => {
    if (editId) {
      fetchBattle(editId);
    }
  }, [editId, fetchBattle]);

  return (
    <Sheet open={sheetOpen} onOpenChange={(open) => !open && closeSheet()}>
      <SheetContent
        side="right"
        className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-neutral-800 bg-black p-0 text-neutral-100 sm:!max-w-none"
      >
        <div className="flex h-full flex-col overflow-hidden">
          <SheetHeader
            className="px-6 py-4 border-b border-neutral-800 items-center shrink-0"
            right={!effectiveIsAdding && (
              <div className="flex items-center gap-1">
                {initialData?.slug && (
                  <Link
                    href={`/battle/${initialData.slug}`}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="rounded-none h-9 w-9 flex items-center justify-center opacity-40 transition-all hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white shrink-0"
                    title="Open public battle page"
                  >
                    <ExternalLink size={16} />
                  </Link>
                )}
                {effectiveEditId && (
                  <>
                    <button
                      type="button"
                      disabled={!(initialData?.youtube_parts?.length > 0)}
                      onClick={() => setShowVideo(!showVideo)}
                      className={`rounded-none h-9 w-9 flex items-center justify-center transition-all shrink-0 ${!(initialData?.youtube_parts?.length > 0) ? 'opacity-20 cursor-not-allowed text-neutral-600' : showVideo ? 'bg-white text-black opacity-100 hover:bg-neutral-200' : 'opacity-40 hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white'}`}
                      title={!(initialData?.youtube_parts?.length > 0) ? "No video available" : showVideo ? "Hide Video" : "Show Video"}
                    >
                      <Video size={16} />
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={handleDelete}
                      className="rounded-none h-9 w-9 flex items-center justify-center transition-all border border-red-900/50 bg-red-950/20 text-red-400 hover:bg-red-900/40 hover:text-red-200 hover:border-red-700 shrink-0 disabled:opacity-20"
                      title="Delete Battle"
                    >
                      {isDeleting ? (
                        <Loader2 className="h-4 w-4 animate-spin text-red-400" />
                      ) : (
                        <Trash2 size={16} />
                      )}
                    </button>
                  </>
                )}
              </div>
            )}
          >
            <div className="flex flex-row items-center gap-4 text-left">
              <div className="relative w-12 h-12 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0">
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
                ) : editLogoPreview ? (
                  <Image
                    src={editLogoPreview}
                    alt={editName || "Battle"}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center text-lg font-bold uppercase text-white"
                    style={{
                      backgroundColor: editName
                        ? `hsl(${Math.abs(editName.split("").reduce((a: number, b: string) => a + b.charCodeAt(0), 0)) % 360}, 65%, 45%)`
                        : "#27272a",
                    }}
                  >
                    {(editName || (effectiveIsAdding ? "N" : "B")).charAt(0)}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-neutral-100 mt-0 truncate text-xl font-bold tracking-tight">
                  {effectiveIsAdding ? (editName ? `New Battle: ${editName}` : "Add New Battle") : (editName || "Edit Battle")}
                </SheetTitle>
                <div className="flex items-center gap-2 mt-0.5 min-w-0">
                  <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-widest">
                    {effectiveIsAdding ? (
                      fromVideoId ? (
                        <span className="text-purple-400">Pre-filled from YouTube video • Review & save</span>
                      ) : (
                        "Create a new battle record."
                      )
                    ) : (
                      <span className="flex items-center gap-2">
                        <span>{editSlug || initialData?.slug || "NO SLUG"}</span>
                        <span className="text-neutral-700 font-bold">•</span>
                        <span>{effectiveEditId}</span>
                      </span>
                    )}
                  </SheetDescription>
                </div>
              </div>
            </div>
          </SheetHeader>

          {videoNotice && (
            <div className="bg-amber-500/10 border-b border-amber-500/20 px-6 py-2.5 flex items-center justify-between text-xs text-amber-300 shrink-0">
              <div className="flex items-center gap-2">
                <span className="font-bold uppercase tracking-wider text-[9px] bg-amber-500/20 px-1.5 py-0.5 border border-amber-500/30">Notice</span>
                <span>{videoNotice}</span>
              </div>
            </div>
          )}

          {showVideo && !effectiveIsAdding && effectiveEditId && (initialData?.youtube_parts?.length ?? 0) > 0 && (
            <div className="border-b border-neutral-800 bg-black shrink-0 relative flex flex-col">
              {initialData.youtube_parts.length > 1 && (
                <div className="flex items-center justify-between px-3 py-1.5 border-b border-neutral-800 bg-neutral-950">
                  <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest">Select Video Part</span>
                  <select 
                    className="bg-neutral-900 border border-neutral-700 text-xs text-neutral-200 px-2 py-1 rounded-none outline-none focus:ring-1 focus:ring-purple-500 max-w-[200px]"
                    value={selectedVideoPart}
                    onChange={(e) => setSelectedVideoPart(Number(e.target.value))}
                  >
                    {initialData.youtube_parts.map((part: any, idx: number) => (
                      <option key={part.id} value={idx}>
                        {part.part_label || `Part ${part.part_index || idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="w-full aspect-video relative">
                <NativeYoutubePlayer 
                  ref={playerRef}
                  youtubeId={initialData.youtube_parts[selectedVideoPart]?.youtube_video?.youtube_id || initialData.youtube_parts[0]?.youtube_video?.youtube_id} 
                  className="absolute inset-0 w-full h-full"
                />
              </div>
            </div>
          )}

          {!effectiveIsAdding && effectiveEditId && (
            <div className="flex border-b border-neutral-800 bg-black overflow-hidden relative shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab("details")}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "details" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <FileText size={14} className={activeTab === "details" ? "text-neutral-300" : "text-neutral-600"} />
                Details
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("participants")}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "participants" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <Users size={14} className={activeTab === "participants" ? "text-neutral-300" : "text-neutral-600"} />
                Participants
                {(initialData?.participants?.length ?? 0) > 0 && (
                  <span className="ml-1 rounded-none bg-neutral-700/50 px-1.5 py-0.5 text-[8px] text-neutral-400">
                    {initialData?.participants?.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("videos")}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "videos" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <SquarePlay size={14} className={activeTab === "videos" ? "text-neutral-300" : "text-neutral-600"} />
                Videos
                {(initialData?.youtube_parts?.length ?? 0) > 0 && (
                  <span className="ml-1 rounded-none bg-neutral-700/50 px-1.5 py-0.5 text-[8px] text-neutral-400">
                    {initialData?.youtube_parts?.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("judgements")}
                className={`flex flex-1 items-center justify-center gap-2 py-3.5 text-[10px] font-bold uppercase tracking-widest border-l border-neutral-800 !outline-none !ring-0 focus:outline-none  focus-visible:outline-none  active:outline-none active:ring-0 transition-all ${activeTab === "judgements" ? "bg-neutral-900/50 text-neutral-300 border-b border-b-purple-500" : "text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900"}`}
              >
                <ListChecks size={14} className={activeTab === "judgements" ? "text-neutral-300" : "text-neutral-600"} />
                Judgement
                {(initialData?.battle_judgments?.length ?? 0) > 0 && (
                  <span className="ml-1 rounded-none bg-neutral-700/50 px-1.5 py-0.5 text-[8px] text-neutral-400">
                    {initialData?.battle_judgments?.length}
                  </span>
                )}
              </button>
            </div>
          )}
 
            <div className="flex-1 overflow-hidden">
              {isLoading && ((!initialData && !effectiveIsAdding) || (effectiveIsAdding && fromVideoId && !initialData)) ? (
                <div className="p-8 flex items-center justify-center h-full">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 text-neutral-300 animate-spin" />
                    <p className="text-sm text-neutral-500">
                      {fromVideoId ? "Preparing battle from video..." : "Loading battle..."}
                    </p>
                  </div>
                </div>
              ) : (
                <BattleForm
                  key={initialData?.id || (fromVideoId ? `add-from-${fromVideoId}-${initialData ? 'ready' : 'loading'}` : "add")}
                  mode={effectiveIsAdding ? "add" : "edit"}
                  initialValues={initialData || {}}
                  action={async (formData) => {
                    const res = isAdding ? await createBattleAction(formData) : await updateBattleAction(formData);
                    if (res.ok) {
                      if (isAdding && res.id) {
                        mutate("admin-battles-v5");
                        mutate("admin-youtube-videos");
                        if (fromVideoId) {
                          mutate(`video-referring-battles-${fromVideoId}`);
                        }
                        mutate((key) => Array.isArray(key) && (key[0] === "event_battles" || key[0] === "tournament_battles"), undefined, { revalidate: true });
                        const params = new URLSearchParams(searchParams.toString());
                        params.delete("add-battle");
                        params.delete("from_video");
                        params.delete("from-video");
                        params.set("edit-battle", res.id as string);
                        router.push(`${pathname}?${params.toString()}`, { scroll: false });
                      } else {
                        const updatedBattle = res.data;
                        if (updatedBattle) {
                          // Clear needs_review status on linked youtube_videos if all participants are now linked or marked as guest
                          if (videoNotice && editId) {
                            const hasUnlinked = (updatedBattle.participants || []).some(
                              (p: any) => !p.emcee_id && !p.guest_name
                            );
                            if (!hasUnlinked) {
                              const sb = createClient();
                              await sb
                                .from("youtube_videos")
                                .update({ auto_battle_status: "created_draft" })
                                .eq("auto_battle_id", editId)
                                .eq("auto_battle_status", "needs_review");
                              mutate("admin-youtube-videos");
                              setVideoNotice(null);
                            }
                          }

                          // 1. Update in-memory SWR cache directly without triggering full 1,440-row refetch
                          mutate(
                            "admin-battles-v5",
                            (current: any) => {
                              if (!current) return current;
                              return current.map((b: any) => (b.id === editId ? updatedBattle : b));
                            },
                            false
                          );
                          // 2. Revalidate scoped keys
                          mutate((key) => Array.isArray(key) && (key[0] === "event_battles" || key[0] === "tournament_battles"), undefined, { revalidate: true });
                          // 3. Immediately update sheet state
                          setInitialData(updatedBattle);
                          setEditName(updatedBattle.name || updatedBattle.visual_title || "");
                          setEditSlug(updatedBattle.slug || "");
                          setEditLogoPreview(updatedBattle.event?.organizers?.[0]?.logoUrl || updatedBattle.event?.organization?.logo?.public_url || null);
                        } else if (editId) {
                          await fetchBattle(editId);
                        }
                      }
                    }
                    return res;
                  }}
                  onClose={closeSheet}
                  onSlugChange={setEditSlug}
                  activeTab={activeTab}
                  showParticipantsSection={effectiveIsAdding}
                />
              )}
            </div>
          </div>
      </SheetContent>
    </Sheet>
  );
}
