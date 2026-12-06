"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import EmceeDropdown, { useSelectedEmcee } from "@/components/admin/fields/emcee-dropdown";
import { invalidateEmceeOptionsCache } from "@/lib/utils/emcee-search";
import { mergeEmceesAction } from "@/app/admin/emcees/actions";
import {
  ArrowRight,
  AlertTriangle,
  CheckSquare,
  Loader2,
  Merge,
  Swords,
  SquareUser,
} from "@/components/ui/icons";

export function MergeEmceesSheet() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { mutate } = useSWRConfig();

  const isOpen = searchParams.get("merge-emcees") === "true";

  const [sourceId, setSourceId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [isMerging, setIsMerging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ mergedParticipants: number; mergedJudges: number } | null>(null);
  const [confirmStep, setConfirmStep] = useState(false);

  const { data: sourceEmcee, isLoading: loadingSource } = useSelectedEmcee(sourceId, !!sourceId);
  const { data: targetEmcee, isLoading: loadingTarget } = useSelectedEmcee(targetId, !!targetId);
  const loadingEmcees = loadingSource || loadingTarget;

  const closeSheet = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("merge-emcees");
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!isOpen) {
      setSourceId("");
      setTargetId("");
      setIsMerging(false);
      setError(null);
      setResult(null);
      setConfirmStep(false);
    }
  }, [isOpen]);

  const canMerge = sourceId && targetId && sourceId !== targetId && !isMerging && !result;

  const handleMerge = async () => {
    if (!canMerge) return;

    if (!confirmStep) {
      setConfirmStep(true);
      return;
    }

    setIsMerging(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.set("source_emcee_id", sourceId);
      formData.set("target_emcee_id", targetId);

      const res = await mergeEmceesAction(formData);

      if (!res.ok) {
        setError(res.error);
        setConfirmStep(false);
      } else {
        setResult({ mergedParticipants: res.mergedParticipants, mergedJudges: res.mergedJudges });
        // Refresh emcee and battle lists
        mutate("admin-emcees");
        mutate("admin-battles-v5");
        invalidateEmceeOptionsCache(mutate);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
      setConfirmStep(false);
    } finally {
      setIsMerging(false);
    }
  };

  const emceeDisplayName = (emcee: { stage_name: string | null; real_name: string | null }) => {
    if (emcee.stage_name && emcee.real_name) return `${emcee.stage_name} (${emcee.real_name})`;
    return emcee.stage_name || emcee.real_name || "Unknown";
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeSheet()}>
      <SheetContent
        side="right"
        className="h-dvh !w-[min(96vw,640px)] !max-w-none border-l border-neutral-800 bg-black p-0 text-neutral-100 sm:!max-w-none gap-0"
      >
        <div className="flex h-full flex-col overflow-hidden">
          <SheetHeader className="border-b border-neutral-800 px-6 py-4 flex flex-row items-center gap-4">
            <div className="relative w-10 h-10 rounded-none overflow-hidden bg-gradient-to-br from-purple-600/30 to-orange-500/30 border border-purple-500/30 flex items-center justify-center shrink-0">
              <Merge size={18} className="text-neutral-400" />
            </div>
            <div>
              <SheetTitle className="text-neutral-100 mt-0">Merge Emcees</SheetTitle>
              <SheetDescription className="text-neutral-400">
                Merge a duplicate emcee into the canonical record.
              </SheetDescription>
            </div>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto">
            {result ? (
              /* ───── Success state ───── */
              <div className="p-6 space-y-6">
                <div className="rounded-none border border-green-500/30 bg-green-500/5 p-6 text-center space-y-3">
                  <CheckSquare className="w-12 h-12 text-green-500 mx-auto" />
                  <h3 className="text-lg font-bold text-green-400">Merge Complete</h3>
                  <p className="text-sm text-neutral-300">
                    <span className="font-semibold text-neutral-100">{sourceEmcee ? emceeDisplayName(sourceEmcee) : "Source"}</span>
                    {" "}has been merged into{" "}
                    <span className="font-semibold text-neutral-100">{targetEmcee ? emceeDisplayName(targetEmcee) : "Target"}</span>.
                  </p>
                  <div className="flex items-center justify-center gap-4 text-xs text-neutral-400 pt-2">
                    <span className="flex items-center gap-1.5">
                      <Swords size={12} className="text-neutral-500" />
                      {result.mergedParticipants} battle{result.mergedParticipants !== 1 ? "s" : ""} updated
                    </span>
                    {result.mergedJudges > 0 && (
                      <span className="flex items-center gap-1.5">
                        <SquareUser size={12} className="text-neutral-500" />
                        {result.mergedJudges} judge record{result.mergedJudges !== 1 ? "s" : ""} updated
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={closeSheet}
                    className="h-10 rounded-none bg-neutral-800 px-5 text-sm font-semibold text-neutral-200 hover:bg-neutral-700 transition-colors"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              /* ───── Form state ───── */
              <div className="p-6 space-y-6">
                {/* Explanation */}
                <div className="rounded-none border border-neutral-800 bg-neutral-900/50 p-4 text-sm text-neutral-400 space-y-2">
                  <p>
                    Select the <strong className="text-neutral-200">source</strong> emcee (the old/duplicate name) and the{" "}
                    <strong className="text-neutral-200">target</strong> emcee (the canonical name to keep).
                  </p>
                  <p className="text-xs text-neutral-500">
                    All battle records from the source will be transferred to the target.
                    The source emcee&apos;s name will be preserved in the &quot;billed as&quot; field.
                  </p>
                </div>

                {/* Source Emcee */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                    Source Emcee <span className="text-neutral-600 font-normal normal-case">(old name — will be removed)</span>
                  </label>
                  <EmceeDropdown
                    id="merge-source-emcee"
                    value={sourceId}
                    onValueChange={(id) => {
                      setSourceId(id);
                      setConfirmStep(false);
                      setError(null);
                    }}
                    placeholder="Select source emcee..."
                    disabled={loadingEmcees}
                  />
                  {sourceEmcee && (
                    <div className="flex items-center gap-2 text-xs text-neutral-500 pl-1">
                      <Swords size={11} />
                      <span>{sourceEmcee.battle_count} battle{sourceEmcee.battle_count !== 1 ? "s" : ""}</span>
                      {sourceEmcee.crew_count > 0 && (
                        <>
                          <span className="text-neutral-700">·</span>
                          <span>{sourceEmcee.crew_count} crew{sourceEmcee.crew_count !== 1 ? "s" : ""}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Arrow indicator */}
                <div className="flex items-center justify-center py-1">
                  <div className="flex items-center gap-2 text-neutral-600">
                    <div className="h-px w-8 bg-neutral-800" />
                    <ArrowRight size={16} />
                    <div className="h-px w-8 bg-neutral-800" />
                  </div>
                </div>

                {/* Target Emcee */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                    Target Emcee <span className="text-neutral-600 font-normal normal-case">(canonical name — will be kept)</span>
                  </label>
                  <EmceeDropdown
                    id="merge-target-emcee"
                    value={targetId}
                    onValueChange={(id) => {
                      setTargetId(id);
                      setConfirmStep(false);
                      setError(null);
                    }}
                    placeholder="Select target emcee..."
                    disabled={loadingEmcees}
                  />
                  {targetEmcee && (
                    <div className="flex items-center gap-2 text-xs text-neutral-500 pl-1">
                      <Swords size={11} />
                      <span>{targetEmcee.battle_count} battle{targetEmcee.battle_count !== 1 ? "s" : ""}</span>
                      {targetEmcee.crew_count > 0 && (
                        <>
                          <span className="text-neutral-700">·</span>
                          <span>{targetEmcee.crew_count} crew{targetEmcee.crew_count !== 1 ? "s" : ""}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Same emcee warning */}
                {sourceId && targetId && sourceId === targetId && (
                  <div className="rounded-none border border-yellow-500/30 bg-yellow-500/5 px-4 py-3 flex items-center gap-3 text-sm text-yellow-400">
                    <AlertTriangle size={16} className="shrink-0" />
                    Source and target emcees must be different.
                  </div>
                )}

                {/* Error */}
                {error && (
                  <div className="rounded-none border border-purple-500/30 bg-white text-black/5 px-4 py-3 text-sm text-neutral-400">
                    {error}
                  </div>
                )}

                {/* Preview & Confirm */}
                {canMerge && (
                  <div className="space-y-4 pt-2">
                    {/* Preview summary */}
                    <div className="rounded-none border border-neutral-800 bg-neutral-900/80 p-4 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400">Merge Preview</h4>
                      <div className="flex items-center gap-3">
                        <div className="flex-1 rounded-none border border-purple-500/20 bg-white text-black/5 p-3 text-center">
                          <p className="text-xs text-neutral-400 font-semibold uppercase tracking-wider mb-1">Remove</p>
                          <p className="text-sm font-bold text-neutral-200 truncate">{sourceEmcee ? emceeDisplayName(sourceEmcee) : ""}</p>
                          <p className="text-[10px] text-neutral-500 mt-0.5">{sourceEmcee?.battle_count || 0} battles</p>
                        </div>
                        <ArrowRight size={18} className="shrink-0 text-neutral-600" />
                        <div className="flex-1 rounded-none border border-green-500/20 bg-green-500/5 p-3 text-center">
                          <p className="text-xs text-green-400 font-semibold uppercase tracking-wider mb-1">Keep</p>
                          <p className="text-sm font-bold text-neutral-200 truncate">{targetEmcee ? emceeDisplayName(targetEmcee) : ""}</p>
                          <p className="text-[10px] text-neutral-500 mt-0.5">{targetEmcee?.battle_count || 0} battles</p>
                        </div>
                      </div>
                      <p className="text-xs text-neutral-500 text-center">
                        {sourceEmcee?.battle_count || 0} battle record{(sourceEmcee?.battle_count || 0) !== 1 ? "s" : ""} will be moved.
                        The name &quot;{sourceEmcee?.stage_name || "Unknown"}&quot; will be preserved as &quot;billed as&quot;.
                      </p>
                    </div>

                    {/* Confirmation warning */}
                    {confirmStep && (
                      <div className="rounded-none border border-amber-500/30 bg-amber-500/5 px-4 py-3 flex items-start gap-3 text-sm text-amber-400 animate-fade-in">
                        <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold">Are you sure?</p>
                          <p className="text-xs text-amber-400/70 mt-1">
                            This will permanently merge &quot;{sourceEmcee?.stage_name}&quot; into &quot;{targetEmcee?.stage_name}&quot;.
                            This action cannot be easily undone.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center justify-end gap-3 pt-2 border-t border-neutral-800">
                  <button
                    type="button"
                    onClick={closeSheet}
                    className="h-10 rounded-none border border-neutral-700 bg-neutral-900 px-4 text-sm font-medium text-neutral-300 hover:bg-neutral-800 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleMerge}
                    disabled={!canMerge}
                    className={`h-10 rounded-none px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 flex items-center gap-2 ${
                      confirmStep
                        ? "bg-white text-black hover:bg-neutral-200 text-black"
                        : "bg-white text-black hover:bg-neutral-200 text-black"
                    }`}
                  >
                    {isMerging ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        Merging...
                      </>
                    ) : confirmStep ? (
                      <>
                        <AlertTriangle size={14} />
                        Confirm Merge
                      </>
                    ) : (
                      <>
                        <Merge size={14} />
                        Merge Emcees
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
