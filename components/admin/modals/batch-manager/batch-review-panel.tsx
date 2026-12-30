"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckSquare, ExternalLink, Loader2 } from "@/components/ui/icons";
import { ChevronDown, ChevronRight, Link2, Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";
import {
  getNeedsReviewEmceeGroupsAction,
  markReviewVideoResolvedAction,
  resolveUnmatchedEmceeGroupAction,
  type OtherNeedsReviewVideo,
  type UnmatchedEmceeGroup,
} from "@/app/admin/youtube-videos/actions";
import { cn } from "@/lib/utils";

interface BatchReviewPanelProps {
  open: boolean;
  onResolved?: () => void;
  onOpenBattle?: (battleId: string) => void;
}

export function BatchReviewPanel({
  open,
  onResolved,
  onOpenBattle,
}: BatchReviewPanelProps) {
  const [groups, setGroups] = useState<UnmatchedEmceeGroup[]>([]);
  const [otherVideos, setOtherVideos] = useState<OtherNeedsReviewVideo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [saveAlias, setSaveAlias] = useState(true);
  const [resolvingKey, setResolvingKey] = useState<string | null>(null);
  const [resolvingVideoId, setResolvingVideoId] = useState<string | null>(null);
  const [isDraftingAll, setIsDraftingAll] = useState(false);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const [editedNames, setEditedNames] = useState<Record<string, string>>({});

  const loadGroups = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getNeedsReviewEmceeGroupsAction();
      if (res.ok && res.data) {
        setGroups(res.data);
        setOtherVideos(res.otherVideos || []);
        const initialNames: Record<string, string> = {};
        for (const g of res.data) {
          initialNames[g.key] = g.displayName;
        }
        setEditedNames(initialNames);
      } else if (!res.ok) {
        toast.error(res.error || "Failed to load review queue.");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadGroups();
    }
  }, [open, loadGroups]);

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleResolveGroup = async (
    group: UnmatchedEmceeGroup,
    mode: "create_draft" | "link_existing" | "dismiss",
    emceeId?: string,
  ) => {
    const targetName = (editedNames[group.key] ?? group.displayName).trim();
    if (mode === "create_draft" && !targetName) {
      toast.error("Enter a stage name before creating a draft.");
      return;
    }

    setResolvingKey(group.key);
    try {
      const res = await resolveUnmatchedEmceeGroupAction({
        mode,
        displayName: targetName || group.displayName,
        emceeId,
        saveAlias,
        occurrences: group.occurrences.map((o) => ({
          videoId: o.videoId,
          battleId: o.battleId,
          teamSide: o.teamSide,
          rawName: o.rawName,
        })),
      });

      if (!res.ok) {
        toast.error(res.error || "Failed to resolve emcee.");
        return;
      }

      setGroups((prev) => prev.filter((g) => g.key !== group.key));

      if (mode === "dismiss") {
        toast.success(`Dismissed "${group.displayName}".`);
        // Reload so any battle left with < 2 sides immediately surfaces in Other Review Items
        await loadGroups();
      } else if (mode === "create_draft") {
        toast.success(
          `Draft "${res.emceeName}" created & linked to ${group.occurrences.length} battle${group.occurrences.length === 1 ? "" : "s"}!`,
        );
      } else {
        toast.success(
          `Linked "${res.emceeName}" to ${group.occurrences.length} battle${group.occurrences.length === 1 ? "" : "s"}${saveAlias ? " (+ saved alias)" : ""}!`,
        );
      }

      onResolved?.();
    } finally {
      setResolvingKey(null);
    }
  };

  const handleResolveOtherVideo = async (video: OtherNeedsReviewVideo) => {
    setResolvingVideoId(video.videoId);
    try {
      const res = await markReviewVideoResolvedAction(video.videoId);
      if (!res.ok) {
        toast.error(res.error || "Failed to mark item resolved.");
        return;
      }
      setOtherVideos((prev) => prev.filter((v) => v.videoId !== video.videoId));
      toast.success("Marked review item resolved.");
      onResolved?.();
    } finally {
      setResolvingVideoId(null);
    }
  };

  const handleDraftAll = async () => {
    if (groups.length === 0) return;
    if (
      !confirm(
        `Create draft emcees for all ${groups.length} unmatched names and link them to their battles?`,
      )
    ) {
      return;
    }

    setIsDraftingAll(true);
    let successCount = 0;
    let failedCount = 0;
    let firstError: string | null = null;
    const snapshot = [...groups];

    for (const group of snapshot) {
      const targetName = (editedNames[group.key] ?? group.displayName).trim();
      if (!targetName) {
        failedCount++;
        if (!firstError)
          firstError = `Skipped blank stage name for "${group.displayName}".`;
        continue;
      }

      setResolvingKey(group.key);
      try {
        const res = await resolveUnmatchedEmceeGroupAction({
          mode: "create_draft",
          displayName: targetName,
          occurrences: group.occurrences.map((o) => ({
            videoId: o.videoId,
            battleId: o.battleId,
            teamSide: o.teamSide,
            rawName: o.rawName,
          })),
        });

        if (res.ok) {
          successCount++;
          setGroups((prev) => prev.filter((g) => g.key !== group.key));
        } else {
          failedCount++;
          if (!firstError)
            firstError = res.error || `Failed on "${targetName}".`;
        }
      } catch (err: any) {
        failedCount++;
        if (!firstError)
          firstError = err?.message || `Unexpected error on "${targetName}".`;
      }
    }

    setResolvingKey(null);
    setIsDraftingAll(false);

    if (successCount > 0 && failedCount === 0) {
      toast.success(
        `Created & linked ${successCount} draft emcee${successCount === 1 ? "" : "s"}!`,
      );
      onResolved?.();
    } else if (successCount > 0 && failedCount > 0) {
      toast.warning(
        `Created ${successCount} draft(s), but ${failedCount} failed${firstError ? `: ${firstError}` : "."}`,
      );
      onResolved?.();
    } else if (failedCount > 0) {
      toast.error(
        `Failed to create ${failedCount} draft${failedCount === 1 ? "" : "s"}${firstError ? `: ${firstError}` : "."}`,
      );
    }
  };

  const totalOccurrences = groups.reduce(
    (sum, g) => sum + g.occurrences.length,
    0,
  );
  const hasAnyItems = groups.length > 0 || otherVideos.length > 0;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-black">
      {/* Review Status Bar */}
      {!isLoading && hasAnyItems && (
        <div className="px-6 py-2 bg-neutral-900/30 border-b border-neutral-800/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
            <span className="text-amber-400 font-bold">{groups.length}</span>{" "}
            unique unmatched emcee{groups.length === 1 ? "" : "s"} across{" "}
            <span className="text-neutral-300 font-bold">
              {totalOccurrences}
            </span>{" "}
            battle
            {totalOccurrences === 1 ? "" : "s"}
            {otherVideos.length > 0 && (
              <>
                {" · "}
                <span className="text-amber-400 font-bold">
                  {otherVideos.length}
                </span>{" "}
                other manual review{otherVideos.length === 1 ? "" : "s"}
              </>
            )}
          </p>

          {groups.length > 0 && (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isDraftingAll}
                onClick={() => setSaveAlias((prev) => !prev)}
                className={cn(
                  "px-2 py-1 text-[9px] font-mono uppercase tracking-wider border rounded-none transition-colors",
                  saveAlias
                    ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/40"
                    : "bg-neutral-900 text-neutral-500 border-neutral-800 hover:text-neutral-300",
                )}
                title="When linking to an existing emcee, save the raw video title spelling(s) as aliases for future scrapes"
              >
                Save Alias: {saveAlias ? "ON" : "OFF"}
              </button>

              <button
                type="button"
                disabled={isDraftingAll || Boolean(resolvingKey)}
                onClick={handleDraftAll}
                className="px-2.5 py-1 text-[9px] font-mono font-bold uppercase tracking-wider bg-white text-black hover:bg-neutral-200 rounded-none transition-colors disabled:opacity-40 inline-flex items-center gap-1"
              >
                {isDraftingAll ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Plus size={11} />
                )}
                <span>Draft All ({groups.length})</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Review Content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center gap-4 py-32 text-neutral-500">
            <Loader2 className="size-8 animate-spin text-neutral-700" />
            <p className="text-xs uppercase tracking-[0.2em] font-black text-neutral-700">
              Loading Review Queue
            </p>
          </div>
        ) : !hasAnyItems ? (
          <div className="flex flex-col items-center justify-center gap-4 py-32 text-center">
            <div className="size-16 rounded-none bg-emerald-500/5 border border-emerald-500/10 flex items-center justify-center mb-2">
              <CheckSquare className="size-8 text-emerald-500/50" />
            </div>
            <div>
              <p className="text-lg font-black text-white uppercase tracking-tighter">
                Review Queue Clear
              </p>
              <p className="text-sm text-neutral-500 mt-1 max-w-[300px] mx-auto">
                No auto-created battles currently have unmatched emcees or
                manual flags waiting for review.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-6">
            {/* Unmatched Emcee Groups */}
            {groups.length > 0 && (
              <div className="space-y-3">
                {groups.map((group) => {
                  const isBusy = resolvingKey === group.key;
                  const isExpanded = expandedKeys.has(group.key);
                  const count = group.occurrences.length;
                  const currentInput = (
                    editedNames[group.key] ?? group.displayName
                  ).trim();
                  const showRawVariants =
                    group.rawNames.length > 1 ||
                    (group.rawNames[0] &&
                      group.rawNames[0].toLowerCase() !==
                        currentInput.toLowerCase());

                  return (
                    <div
                      key={group.key}
                      className={cn(
                        "border border-neutral-800 bg-neutral-900/40 rounded-none p-4 space-y-3 transition-opacity",
                        isBusy && "opacity-60 pointer-events-none",
                      )}
                    >
                      {/* Row 1: Editable Name + Count + Primary Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <Input
                            value={editedNames[group.key] ?? group.displayName}
                            onChange={(e) =>
                              setEditedNames((prev) => ({
                                ...prev,
                                [group.key]: e.target.value,
                              }))
                            }
                            className="h-8 max-w-[220px] bg-black border-neutral-800 text-sm font-bold text-white rounded-none focus:border-purple-500/50"
                            title="Edit stage name before creating draft"
                          />

                          <button
                            type="button"
                            onClick={() => toggleExpand(group.key)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono uppercase tracking-wider bg-neutral-950 border border-neutral-800 text-neutral-400 hover:text-white rounded-none shrink-0"
                            title="Show affected battles"
                          >
                            {isExpanded ? (
                              <ChevronDown size={11} />
                            ) : (
                              <ChevronRight size={11} />
                            )}
                            <span>
                              {count} {count === 1 ? "battle" : "battles"}
                            </span>
                          </button>

                          {showRawVariants && (
                            <span className="text-[10px] font-mono text-neutral-500 truncate">
                              Raw: {group.rawNames.join(", ")}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy || isDraftingAll}
                            onClick={() =>
                              handleResolveGroup(group, "create_draft")
                            }
                            className="h-8 px-3 inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider bg-white text-black hover:bg-neutral-200 rounded-none transition-colors"
                          >
                            {isBusy ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <Plus size={12} />
                            )}
                            <span>Draft &amp; Link ({count})</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy || isDraftingAll}
                            onClick={() => handleResolveGroup(group, "dismiss")}
                            className="h-8 w-8 inline-flex items-center justify-center border border-neutral-800 bg-neutral-950 text-neutral-500 hover:text-red-300 hover:border-red-900/50 rounded-none transition-colors"
                            title="Dismiss false-positive token without creating an emcee"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </div>

                      {/* Row 2: Suggestion Chips + Manual Link Existing Dropdown */}
                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-neutral-800/60">
                        {group.suggestions.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 mr-2">
                            <span className="text-[9px] font-mono uppercase tracking-widest text-neutral-500">
                              Match:
                            </span>
                            {group.suggestions.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                disabled={isBusy || isDraftingAll}
                                onClick={() =>
                                  handleResolveGroup(
                                    group,
                                    "link_existing",
                                    s.id,
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/20 rounded-none transition-colors"
                                title={`Link to existing emcee "${s.stage_name}" across ${count} battle(s)`}
                              >
                                <Link2 size={10} />
                                <span>{s.stage_name}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="w-[220px] ml-auto">
                          <EmceeDropdown
                            value=""
                            onValueChange={(emceeId) => {
                              if (emceeId) {
                                handleResolveGroup(
                                  group,
                                  "link_existing",
                                  emceeId,
                                );
                              }
                            }}
                            placeholder="Link existing emcee..."
                            triggerClassName="h-8 bg-black border-neutral-800 text-xs"
                          />
                        </div>
                      </div>

                      {/* Expanded Affected Battles List */}
                      {isExpanded && (
                        <div className="pt-2 border-t border-neutral-800/60 space-y-1">
                          {group.occurrences.map((occ, idx) => (
                            <div
                              key={`${occ.videoId}-${idx}`}
                              className="flex items-center justify-between gap-2 text-[11px] font-mono text-neutral-400 py-1 px-2 bg-black/50 border border-neutral-900"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-[9px] uppercase px-1 py-0.2 bg-neutral-800 text-neutral-300 shrink-0">
                                  Side {occ.teamSide.toUpperCase()}
                                </span>
                                <span className="truncate">
                                  {occ.videoTitle}
                                </span>
                              </div>
                              {onOpenBattle && (
                                <button
                                  type="button"
                                  onClick={() => onOpenBattle(occ.battleId)}
                                  className="text-neutral-500 hover:text-white shrink-0 p-1"
                                  title="Open battle in Battle Sheet"
                                >
                                  <ExternalLink size={11} />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Non-Emcee Manual Review Items */}
            {otherVideos.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-amber-400/90">
                  Other Manual Review ({otherVideos.length})
                </p>
                {otherVideos.map((video) => {
                  const isBusy = resolvingVideoId === video.videoId;
                  return (
                    <div
                      key={video.videoId}
                      className={cn(
                        "border border-amber-500/20 bg-neutral-900/40 rounded-none p-3.5 flex items-center justify-between gap-3 transition-opacity",
                        isBusy && "opacity-60 pointer-events-none",
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white truncate">
                          {video.videoTitle}
                        </p>
                        <p className="text-[11px] font-mono text-amber-300/80 mt-0.5">
                          {video.reason}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {video.battleId && onOpenBattle && (
                          <button
                            type="button"
                            onClick={() => onOpenBattle(video.battleId!)}
                            className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider border border-neutral-800 bg-neutral-950 text-neutral-300 hover:text-white rounded-none transition-colors"
                          >
                            <ExternalLink size={11} />
                            <span>Open Battle</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleResolveOtherVideo(video)}
                          className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider bg-neutral-800 text-neutral-200 hover:bg-neutral-700 rounded-none transition-colors"
                        >
                          {isBusy ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <CheckSquare className="size-3" />
                          )}
                          <span>Resolve</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}