import { useState } from "react";
import { useFormContext, useFieldArray } from "react-hook-form";
import { Loader2, Plus, X } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";
import OrganizationDropdown from "@/components/admin/fields/organization-dropdown";
import { BattleFormInitialValues } from "@/types/admin/battle-form";
import { cn, showErrorToast } from "@/lib/utils";
import { createDraftEmceeAction } from "@/app/admin/emcees/actions";
import { toast } from "sonner";

interface BattleParticipantsFieldsProps {
  emceeNames: Record<string, string>;
  setEmceeNames: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}

export function BattleParticipantsFields({ emceeNames, setEmceeNames }: BattleParticipantsFieldsProps) {
  const { control, register, watch, setValue } = useFormContext<BattleFormInitialValues>();
  const [creatingIndex, setCreatingIndex] = useState<number | null>(null);

  const handleCreateDraftEmcee = async (index: number, stageName?: string | null) => {
    const cleanStageName = (stageName || "").trim();
    if (!cleanStageName) return;

    setCreatingIndex(index);
    try {
      const res = await createDraftEmceeAction(cleanStageName);
      if (res.ok) {
        const emcee = res.data;
        setValue(`participants.${index}.emcee_id`, emcee.id, { shouldDirty: true, shouldValidate: true });
        setValue(`participants.${index}.billed_as`, emcee.stage_name, { shouldDirty: true });
        setEmceeNames((prev) => ({ ...prev, [emcee.id]: emcee.stage_name }));
        toast.success(`Draft emcee "${emcee.stage_name}" created & linked!`);
      } else {
        toast.error(res.error || "Failed to create draft emcee");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setCreatingIndex(null);
    }
  };

  const {
    fields: participantFields,
    append: appendParticipant,
    remove: removeParticipant,
  } = useFieldArray({
    control,
    name: "participants",
  });

  const watchedParticipants = watch("participants") || [];
  const currentSides = Array.from(new Set(watchedParticipants.map(p => p.team_side)));
  const displaySides = Array.from(new Set([...currentSides, "a", "b"])).sort();

  const getSideColor = (side: string) => {
    const colors: Record<string, { text: string; border: string; bg: string; dot: string }> = {
      a: { text: "text-blue-400", border: "border-blue-500/20", bg: "bg-blue-500/5", dot: "bg-blue-500" },
      b: { text: "text-purple-400", border: "border-purple-500/20", bg: "bg-purple-500/5", dot: "bg-purple-500" },
      c: { text: "text-emerald-400", border: "border-emerald-500/20", bg: "bg-emerald-500/5", dot: "bg-emerald-500" },
      d: { text: "text-amber-400", border: "border-amber-500/20", bg: "bg-amber-500/5", dot: "bg-amber-500" },
      e: { text: "text-pink-400", border: "border-pink-500/20", bg: "bg-pink-500/5", dot: "bg-pink-500" },
      f: { text: "text-cyan-400", border: "border-cyan-500/20", bg: "bg-cyan-500/5", dot: "bg-cyan-500" },
    };
    return colors[side] || { text: "text-neutral-500", border: "border-neutral-800", bg: "bg-neutral-900/30", dot: "bg-neutral-700" };
  };

  return (
    <section id="battle-form-participants-section" className="space-y-6">
      <div className="border-b border-neutral-800 pb-2 flex items-center justify-between">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold text-neutral-100">{participantFields.length} Participants</h2>
          <p className="text-[11px] text-neutral-500">Assign emcees to sides. Winning side will be marked across all its members.</p>
        </div>
        <div className="flex items-center gap-2">
          {(() => {
            const watchedWinner = watch("winner");
            const currentWinners = Array.isArray(watchedWinner) ? watchedWinner : [];
            const isDraw = currentWinners.includes("Draw");
            const isUnjudged = currentWinners.includes("Unjudged");
            return (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setValue("winner", isUnjudged ? [] : ["Unjudged"], { shouldDirty: true })}
                  className={cn("h-7 px-2 text-[10px] font-bold uppercase tracking-widest rounded-none transition-all flex items-center", isUnjudged ? "bg-indigo-500/10 border-indigo-500/50 text-indigo-400 hover:bg-indigo-500/20 hover:text-indigo-300" : "bg-neutral-900 border-neutral-800 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-300")}
                >
                  {isUnjudged && <div className="h-1.5 w-1.5 rounded-none bg-indigo-400 mr-1.5 shadow-[0_0_8px_rgba(129,140,248,0.8)]" />}
                  {isUnjudged ? "Unjudged Selected" : "Mark as Unjudged"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setValue("winner", isDraw ? [] : ["Draw"], { shouldDirty: true })}
                  className={cn("h-7 px-2 text-[10px] font-bold uppercase tracking-widest rounded-none transition-all flex items-center", isDraw ? "bg-amber-500/10 border-amber-500/40 text-amber-400 hover:bg-amber-500/20 hover:text-amber-300" : "bg-neutral-900 border-neutral-800 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-300")}
                >
                  {isDraw && <div className="h-1.5 w-1.5 rounded-none bg-amber-400 mr-1.5 shadow-[0_0_8px_rgba(251,191,36,0.8)]" />}
                  {isDraw ? "Draw Selected" : "Mark as Draw"}
                </Button>
              </>
            );
          })()}
        </div>
      </div>

      <div className="space-y-6">
        {displaySides.map((side) => {
          const sideParticipants = participantFields.map((f, i) => ({ field: f, index: i }))
            .filter(item => watch(`participants.${item.index}.team_side`) === side);
          const colors = getSideColor(side);

          const watchedWinner = watch("winner");
          const currentWinners = Array.isArray(watchedWinner) ? watchedWinner : [];
          const isSideWinner = currentWinners.includes(side);

          const handleToggleSideWinner = (checked: boolean) => {
            const newWinners = checked
              ? [...currentWinners.filter((w: string) => w !== "Draw" && w !== "Unjudged"), side]
              : currentWinners.filter((w: string) => w !== side);
            setValue("winner", newWinners.length > 0 ? newWinners : null, { shouldDirty: true });
          };

          return (
            <div key={side} className="space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 shrink-0">
                  <div className={cn("h-1 w-1 rounded-none", colors.dot)} />
                  <h3 className={cn("text-[10px] font-bold uppercase tracking-[0.15em]", colors.text)}>
                    Side {side.toUpperCase()}
                  </h3>
                </div>
                <div className={cn("h-px flex-1 opacity-20", colors.bg.replace('bg-', 'bg-'))} style={{ backgroundColor: 'currentColor' }} />

                <div className="flex items-center gap-1 shrink-0">
                  {side !== 'a' && side !== 'b' && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-neutral-600 hover:text-neutral-400 hover:bg-purple-400/10 transition-colors"
                      onClick={() => {
                        const indices = sideParticipants.map(sp => sp.index).sort((a, b) => b - a);
                        removeParticipant(indices);
                      }}
                      title={`Remove Side ${side.toUpperCase()}`}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleToggleSideWinner(!isSideWinner)}
                    className={cn(
                      "flex items-center justify-center h-7 px-3 rounded-none border transition-all text-[9px] font-bold uppercase tracking-widest shrink-0",
                      isSideWinner
                        ? "bg-green-500/10 border-green-500/40 text-green-400 shadow-[0_0_12px_rgba(34,197,94,0.05)]"
                        : "bg-neutral-900 border-neutral-800 text-neutral-600 hover:text-neutral-400 hover:border-neutral-700"
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      {isSideWinner && <div className="h-1 w-1 rounded-none bg-green-400 animate-pulse" />}
                      Winner
                    </div>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {sideParticipants.map((sp) => {
                  const currentEmceeId = watch(`participants.${sp.index}.emcee_id`);
                  const currentGuestName = watch(`participants.${sp.index}.guest_name`);
                  const currentBilledAs = watch(`participants.${sp.index}.billed_as`);
                  const isGuestMode = !currentEmceeId && typeof currentGuestName === "string";
                  const isUnlinked = !currentEmceeId && !isGuestMode && !!currentBilledAs?.trim();
                  const isUnofficial =
                    (watch(`participants.${sp.index}.is_unofficial`) ?? sp.field.is_unofficial) === true ||
                    String(watch(`participants.${sp.index}.is_unofficial`) ?? sp.field.is_unofficial) === "true";

                  return (
                    <div key={sp.field.id} className="space-y-1.5">
                      <div className="grid grid-cols-1 sm:grid-cols-[1.15fr,1fr,1.1fr,auto,auto] gap-3 items-end bg-neutral-900/40 p-3 rounded-none border border-neutral-800/50 group/participant relative transition-all hover:bg-neutral-800/30">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 px-1">
                            <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">
                              {isGuestMode ? "Guest / Stand-In" : "Emcee"}
                            </Label>
                            <button
                              type="button"
                              onClick={() => {
                                if (isGuestMode) {
                                  setValue(`participants.${sp.index}.guest_name`, null, { shouldDirty: true });
                                } else {
                                  const fallbackName = (currentBilledAs || "").trim() || "Crowd";
                                  setValue(`participants.${sp.index}.emcee_id`, "", { shouldDirty: true });
                                  setValue(`participants.${sp.index}.guest_name`, fallbackName, { shouldDirty: true });
                                  if (!currentBilledAs?.trim()) {
                                    setValue(`participants.${sp.index}.billed_as`, fallbackName, { shouldDirty: true });
                                  }
                                  setValue(`participants.${sp.index}.is_unofficial`, true, { shouldDirty: true });
                                }
                              }}
                              className={cn(
                                "text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 border rounded-none transition-colors",
                                isGuestMode
                                  ? "border-amber-600/60 bg-amber-950/30 text-amber-300 hover:bg-amber-950/50"
                                  : "border-neutral-800 bg-black text-neutral-500 hover:text-neutral-200 hover:border-neutral-600"
                              )}
                              title={
                                isGuestMode
                                  ? "Switch back to selecting a registered Emcee"
                                  : "Use an unregistered Guest / Crowd stand-in (no Emcee record created)"
                              }
                            >
                              {isGuestMode ? "Guest ✓" : "Use Guest"}
                            </button>
                          </div>

                          {isGuestMode ? (
                            <>
                              <Input
                                list={`guest-presets-${sp.field.id}`}
                                placeholder="e.g. Crowd, Random Stand-in..."
                                className="h-9 text-xs bg-black border-amber-500/40 focus:border-amber-400 transition-colors rounded-none"
                                value={currentGuestName || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setValue(`participants.${sp.index}.emcee_id`, "", { shouldDirty: true });
                                  setValue(`participants.${sp.index}.guest_name`, val, { shouldDirty: true });
                                  if (!currentBilledAs?.trim() || currentBilledAs === currentGuestName) {
                                    setValue(`participants.${sp.index}.billed_as`, val, { shouldDirty: true });
                                  }
                                }}
                              />
                              <datalist id={`guest-presets-${sp.field.id}`}>
                                <option value="Crowd" />
                                <option value="Random Stand-in" />
                                <option value="Guest Emcee" />
                                <option value="No-Show / Solo" />
                              </datalist>
                            </>
                          ) : (
                            <EmceeDropdown
                              value={currentEmceeId || ""}
                              onValueChange={(val) => {
                                setValue(`participants.${sp.index}.emcee_id`, val, { shouldDirty: true });
                                if (val) {
                                  setValue(`participants.${sp.index}.guest_name`, null, { shouldDirty: true });
                                }
                              }}
                              onSelectOption={(emcee) => {
                                if (emcee) {
                                  setEmceeNames((prev) => ({ ...prev, [emcee.id]: emcee.stage_name || "" }));
                                  setValue(`participants.${sp.index}.guest_name`, null, { shouldDirty: true });
                                  setValue(`participants.${sp.index}.billed_as`, emcee.stage_name || "", { shouldDirty: true });
                                }
                              }}
                              triggerClassName="h-9 bg-black border-neutral-800"
                            />
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">Billed As</Label>
                          <Input
                            placeholder="Stage name..."
                            className="h-9 text-xs bg-black border-neutral-800 focus:border-purple-500/50 transition-colors"
                            {...register(`participants.${sp.index}.billed_as`)}
                            value={currentBilledAs || ""}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">Representing</Label>
                          <OrganizationDropdown
                            value={watch(`participants.${sp.index}.representing_organization_id`) || ""}
                            onValueChange={(val) => setValue(`participants.${sp.index}.representing_organization_id`, val, { shouldDirty: true })}
                            triggerClassName="h-9 bg-black border-neutral-800"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5 pb-0.5">
                          <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">Type</Label>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              setValue(`participants.${sp.index}.is_unofficial`, !isUnofficial, { shouldDirty: true });
                            }}
                            className={cn(
                              "flex items-center justify-center h-8 px-3 rounded-none border transition-all text-[9px] font-bold uppercase tracking-widest",
                              isUnofficial
                                ? "bg-neutral-900 border-neutral-800 text-neutral-500 hover:text-neutral-300 hover:border-neutral-700"
                                : "bg-purple-500/10 border-purple-500/40 text-purple-400"
                            )}
                            title="Toggle participant official status"
                          >
                            {isUnofficial ? "Unofficial" : "Official"}
                          </button>
                          <input type="hidden" {...register(`participants.${sp.index}.is_unofficial`)} value={String(isUnofficial)} />
                        </div>

                        <div className="flex items-center justify-end pb-0.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-neutral-600 hover:text-neutral-400 hover:bg-purple-400/10 rounded-none transition-all"
                            onClick={() => {
                              if (!((side === 'a' || side === 'b') && sideParticipants.length <= 1)) {
                                removeParticipant(sp.index);
                              } else {
                                showErrorToast(`Side ${side.toUpperCase()} must have at least one participant.`);
                              }
                            }}
                          >
                            <X size={14} />
                          </Button>
                        </div>
                      </div>

                      {isUnlinked && (
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-500/10 border border-amber-500/30 px-3 py-2 rounded-none text-xs text-amber-300">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-bold uppercase tracking-wider text-[9px] bg-amber-500/20 px-1.5 py-0.5 border border-amber-500/30 shrink-0">Unlinked Emcee</span>
                            <span className="truncate text-xs text-amber-200">
                              No archive record linked for &ldquo;{currentBilledAs}&rdquo;
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const name = (currentBilledAs || "").trim() || "Crowd";
                                setValue(`participants.${sp.index}.emcee_id`, "", { shouldDirty: true });
                                setValue(`participants.${sp.index}.guest_name`, name, { shouldDirty: true });
                                setValue(`participants.${sp.index}.is_unofficial`, true, { shouldDirty: true });
                              }}
                              className="h-7 px-2.5 text-[10px] font-bold uppercase tracking-wider border-amber-600/60 bg-amber-950/30 text-amber-200 hover:bg-amber-950/60 hover:text-white rounded-none transition-colors"
                            >
                              Set as Guest
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={creatingIndex === sp.index}
                              onClick={() => handleCreateDraftEmcee(sp.index, currentBilledAs || "")}
                              className="h-7 px-3 text-[10px] font-bold uppercase tracking-wider bg-white text-black hover:bg-neutral-200 rounded-none shrink-0 transition-colors"
                            >
                              {creatingIndex === sp.index ? (
                                <Loader2 className="h-3 w-3 animate-spin mr-1.5" />
                              ) : (
                                <Plus className="h-3 w-3 mr-1.5" />
                              )}
                              Create as Draft Emcee
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                <div className="grid grid-cols-1 sm:grid-cols-[1fr,auto] gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-10 border-dashed border-neutral-800 bg-transparent text-[10px] font-bold uppercase tracking-widest text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900/50 hover:border-neutral-700 transition-all group/add rounded-none"
                    onClick={() => appendParticipant({
                      emcee_id: "",
                      guest_name: null,
                      team_side: side,
                      billed_as: "",
                      representing_organization_id: null,
                      is_unofficial: false,
                    })}
                  >
                    <Plus size={14} className="mr-2 text-neutral-600 group-hover/add:text-neutral-400" />
                    Add Emcee to Side {side.toUpperCase()}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-4 border-dashed border-neutral-800 bg-transparent text-[10px] font-bold uppercase tracking-widest text-amber-500/80 hover:text-amber-300 hover:bg-amber-950/20 hover:border-amber-700/60 transition-all rounded-none"
                    onClick={() => appendParticipant({
                      emcee_id: "",
                      guest_name: "Crowd",
                      team_side: side,
                      billed_as: "Crowd",
                      representing_organization_id: null,
                      is_unofficial: true,
                    })}
                    title="Add an unregistered Guest / Crowd / Stand-in opponent without creating an Emcee record"
                  >
                    <Plus size={14} className="mr-1.5" />
                    Add Guest
                  </Button>
                </div>
              </div>
            </div>
          );
        })}

        <div className="pt-2 flex justify-center">
          <Button
            type="button"
            variant="ghost"
            className="h-8 px-4 text-[10px] font-bold uppercase tracking-widest text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900 border border-transparent hover:border-neutral-800"
            onClick={() => {
              const watchedParticipants = watch("participants") || [];
              const currentSides = Array.from(new Set(watchedParticipants.map(p => p.team_side)));
              const alphabet = "abcdefghijklmnopqrstuvwxyz";
              const existingIndices = currentSides.map(s => alphabet.indexOf(s)).filter(i => i !== -1);
              const nextIndex = existingIndices.length > 0 ? Math.max(...existingIndices) + 1 : 2;
              const nextSide = alphabet[nextIndex] || "z";

              appendParticipant({
                emcee_id: "",
                team_side: nextSide,
                billed_as: "",
                representing_organization_id: null
              });
            }}
          >
            <Plus className="h-3 w-3 mr-2" />
            Add New Side
          </Button>
        </div>
      </div>
    </section>
  );
}
