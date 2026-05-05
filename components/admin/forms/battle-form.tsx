"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { Check, X, Plus, Loader2 } from "lucide-react";
import { toast } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { SlugField } from "@/components/admin/fields/slug-field";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import EventDropdown from "@/components/admin/fields/event-dropdown";
import TournamentDropdown from "@/components/admin/fields/tournament-dropdown";
import DivisionDropdown from "@/components/admin/fields/division-dropdown";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";

export type BattleFormMode = "add" | "edit";

type BattleActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

export interface BattleFormInitialValues {
  id?: string;
  slug?: string | null;
  event_id?: string | null;
  tournament_id?: string | null;
  division_id?: string | null;
  tournament_stage?: string | null;
  battle_format?: string | null;
  vocal_format?: string | null;
  primary_language?: string | null;
  is_promo?: boolean;
  host_id?: string | null;
  guest_host_name?: string | null;
  status?: string;
  participants?: {
    id?: string;
    emcee_id: string;
    team_side: string;
    is_winner: boolean;
  }[];
  updated_at?: string;
}

interface BattleFormProps {
  action: (formData: FormData) => unknown | Promise<unknown>;
  mode?: BattleFormMode;
  initialValues?: BattleFormInitialValues;
  onSlugChange?: (slug: string) => void;
  onClose?: () => void;
  showParticipantsSection?: boolean;
}

const publishingStatusOptions = [
  { value: "published", label: "Published" },
  { value: "unlisted", label: "Unlisted" },
  { value: "draft", label: "Draft" },
];

export default function BattleForm({
  action,
  mode = "add",
  initialValues = {},
  onSlugChange,
  onClose,
  showParticipantsSection = true,
}: BattleFormProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid, isDirty, isSubmitting },
    setValue,
    watch,
    reset,
  } = useForm({
    mode: "onChange",
    defaultValues: {
      slug: initialValues.slug || "",
      event_id: initialValues.event_id || "",
      tournament_id: initialValues.tournament_id || "",
      division_id: initialValues.division_id || "",
      tournament_stage: initialValues.tournament_stage || "",
      battle_format: initialValues.battle_format || "1v1",
      vocal_format: initialValues.vocal_format || "a_cappella",
      primary_language: initialValues.primary_language || "Tagalog",
      is_promo: initialValues.is_promo || false,
      host_id: initialValues.host_id || "",
      guest_host_name: initialValues.guest_host_name || "",
      status: initialValues.status || "draft",
      participants: initialValues.participants || [],
    },
  });

  const {
    fields: participantFields,
    append: appendParticipant,
    remove: removeParticipant,
    update: updateParticipant,
  } = useFieldArray({
    control,
    name: "participants",
  });

  const watchedSlug = watch("slug");

  useEffect(() => {
    if (onSlugChange && watchedSlug) {
      onSlugChange(watchedSlug);
    }
  }, [watchedSlug, onSlugChange]);

  const updatedAtLabel = initialValues.updated_at
    ? new Date(initialValues.updated_at).toLocaleString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
    })
    : null;

  const canSubmit = isValid && (mode === "add" || isDirty);
  const isSubmitDisabled = !canSubmit || isSubmitting;

  const handleResetForm = () => {
    reset();
  };

  return (
    <form
      id="battle-form"
      onSubmit={handleSubmit(async (data, event) => {
        const formElement = event?.target as HTMLFormElement;
        const formData = new FormData(formElement);

        formData.set("participants_json", JSON.stringify(data.participants || []));

        const result = await action(formData) as BattleActionResult;

        if (result?.ok) {
          toast.success(
            mode === "edit"
              ? "Battle updated successfully."
              : "Battle created successfully.",
          );
          reset(data);
          return;
        }

        const errorMessage = result?.error || (mode === "edit" ? "Unable to update battle." : "Unable to create battle.");
        toast.error(errorMessage);
      })}
      className="flex flex-col h-full w-full overflow-hidden"
      noValidate
    >
      <div className="flex-1 overflow-y-auto space-y-10 px-6 py-5">
        <section id="battle-form-details-section" className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Event Details</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-zinc-300 text-sm">Event</Label>
              <EventDropdown
                value={watch("event_id")}
                onValueChange={(val) => setValue("event_id", val, { shouldDirty: true })}
                placeholder="Select an Event..."
              />
              <input type="hidden" {...register("event_id")} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-zinc-300 text-sm">Division</Label>
              <DivisionDropdown
                value={watch("division_id")}
                onValueChange={(val) => setValue("division_id", val, { shouldDirty: true })}
                placeholder="Select a Division..."
              />
              <input type="hidden" {...register("division_id")} />
            </div>
          </div>
        </section>

        <section id="battle-form-tournament-section" className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Tournament Details</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-zinc-300 text-sm">Tournament</Label>
              <TournamentDropdown
                value={watch("tournament_id")}
                onValueChange={(val) => {
                  setValue("tournament_id", val, { shouldDirty: true });
                  if (!val) setValue("tournament_stage", "");
                }}
                placeholder="Select a Tournament..."
              />
              <input type="hidden" {...register("tournament_id")} />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="tournament_stage"
                className={cn(
                  "text-zinc-300 text-sm transition-opacity",
                  !watch("tournament_id") && "opacity-50"
                )}
              >
                Tournament Stage
              </Label>
              <Input
                id="tournament_stage"
                placeholder={watch("tournament_id") ? "e.g. Quarterfinals" : "Select tournament first..."}
                disabled={!watch("tournament_id")}
                className="h-11 border-zinc-800 bg-zinc-900 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                {...register("tournament_stage")}
              />
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Format & Settings</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-zinc-300 text-sm">Battle Format</Label>
              <Select
                value={watch("battle_format")}
                onValueChange={(value) => setValue("battle_format", value, { shouldValidate: true, shouldDirty: true })}
              >
                <SelectTrigger className="h-11 border-zinc-800 bg-zinc-900 text-white w-[100%] max-w-[100%] min-w-0">
                  <SelectValue placeholder="Format" />
                </SelectTrigger>
                <SelectContent className="z-[130]">
                  <SelectItem value="1v1">1v1</SelectItem>
                  <SelectItem value="2v2">2v2</SelectItem>
                  <SelectItem value="3v3">3v3</SelectItem>
                  <SelectItem value="5v5">5v5</SelectItem>
                  <SelectItem value="3way">3-Way</SelectItem>
                  <SelectItem value="royal_rumble">Royal Rumble</SelectItem>
                  <SelectItem value="handicap">Handicap</SelectItem>
                </SelectContent>
              </Select>
              <input type="hidden" {...register("battle_format")} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-zinc-300 text-sm">Vocal Format</Label>
              <Select
                value={watch("vocal_format")}
                onValueChange={(value) => setValue("vocal_format", value, { shouldValidate: true, shouldDirty: true })}
              >
                <SelectTrigger className="h-11 border-zinc-800 bg-zinc-900 text-white w-[100%] max-w-[100%] min-w-0">
                  <SelectValue placeholder="Vocal Format" />
                </SelectTrigger>
                <SelectContent className="z-[130]">
                  <SelectItem value="a_cappella">A Cappella</SelectItem>
                  <SelectItem value="on_beat">On Beat</SelectItem>
                  <SelectItem value="written">Written</SelectItem>
                  <SelectItem value="freestyle">Freestyle</SelectItem>
                </SelectContent>
              </Select>
              <input type="hidden" {...register("vocal_format")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="primary_language" className="text-zinc-300 text-sm">Primary Language</Label>
              <Input
                id="primary_language"
                placeholder="e.g. Tagalog"
                className="h-11 border-zinc-800 bg-zinc-900 text-white"
                {...register("primary_language")}
              />
            </div>

            <div className="space-y-1.5 flex flex-col justify-center gap-1.5 pt-4">
              <Label className="flex items-center gap-2 cursor-pointer text-zinc-300 text-sm">
                <input
                  type="checkbox"
                  className="rounded border-zinc-800 bg-zinc-900 text-red-600 focus:ring-red-600"
                  {...register("is_promo")}
                />
                Is Promo Battle?
              </Label>
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Host</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-zinc-300 text-sm">Emcee Host</Label>
              <EmceeDropdown
                value={watch("host_id")}
                onValueChange={(val) => setValue("host_id", val, { shouldDirty: true })}
                placeholder="Select Host Emcee..."
              />
              <input type="hidden" {...register("host_id")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="guest_host_name" className="text-zinc-300 text-sm">Guest Host Name</Label>
              <Input
                id="guest_host_name"
                placeholder="Guest Host (if not emcee)"
                className="h-11 border-zinc-800 bg-zinc-900 text-white"
                {...register("guest_host_name")}
              />
            </div>
          </div>
        </section>

        {showParticipantsSection && (
          <section id="battle-form-participants-section" className="space-y-6">
            <div className="border-b border-zinc-800 pb-2 flex items-center justify-between">
              <div className="space-y-0.5">
                <h2 className="text-base font-semibold text-zinc-100">Participants</h2>
                <p className="text-[11px] text-zinc-500">Group emcees into sides to define the battle matchup.</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800">
                  {participantFields.length} {participantFields.length === 1 ? 'Emcee' : 'Emcees'}
                </span>
              </div>
            </div>

            <div className="space-y-5">
              {(() => {
                const watchedParticipants = watch("participants") || [];
                const currentSides = Array.from(new Set(watchedParticipants.map(p => p.team_side)));
                const displaySides = Array.from(new Set([...currentSides, "A", "B"])).sort();

                const getSideColor = (side: string) => {
                  const colors: Record<string, { text: string; border: string; bg: string; dot: string }> = {
                    A: { text: "text-blue-400", border: "border-blue-500/20", bg: "bg-blue-500/5", dot: "bg-blue-500" },
                    B: { text: "text-red-400", border: "border-red-500/20", bg: "bg-red-500/5", dot: "bg-red-500" },
                    C: { text: "text-emerald-400", border: "border-emerald-500/20", bg: "bg-emerald-500/5", dot: "bg-emerald-500" },
                    D: { text: "text-amber-400", border: "border-amber-500/20", bg: "bg-amber-500/5", dot: "bg-amber-500" },
                    E: { text: "text-purple-400", border: "border-purple-500/20", bg: "bg-purple-500/5", dot: "bg-purple-500" },
                    F: { text: "text-cyan-400", border: "border-cyan-500/20", bg: "bg-cyan-500/5", dot: "bg-cyan-500" },
                  };
                  return colors[side] || { text: "text-zinc-500", border: "border-zinc-800", bg: "bg-zinc-900/30", dot: "bg-zinc-700" };
                };

                return displaySides.map((side) => {
                  const sideParticipants = participantFields.map((f, i) => ({ field: f, index: i }))
                    .filter(item => watch(`participants.${item.index}.team_side`) === side);
                  const colors = getSideColor(side);
                  
                  const isSideWinner = sideParticipants.length > 0 && 
                    sideParticipants.every(item => watch(`participants.${item.index}.is_winner`));

                  const handleToggleSideWinner = (checked: boolean) => {
                    sideParticipants.forEach(item => {
                      setValue(`participants.${item.index}.is_winner`, checked, { shouldDirty: true });
                    });
                  };

                  return (
                    <div key={side} className="space-y-2">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 shrink-0">
                          <div className={cn("h-1 w-1 rounded-full", colors.dot)} />
                          <h3 className={cn("text-[9px] font-bold uppercase tracking-[0.15em]", colors.text)}>
                            Side {side}
                          </h3>
                        </div>
                        <div className={cn("h-px flex-1 opacity-20", colors.bg.replace('bg-', 'bg-'))} style={{ backgroundColor: 'currentColor' }} />
                        
                        <div className="flex items-center gap-2 shrink-0">
                          {sideParticipants.length > 0 && (
                            <span className="text-[9px] font-bold text-zinc-700 uppercase tracking-tighter mr-1">
                              {sideParticipants.length} {sideParticipants.length === 1 ? 'Participant' : 'Participants'}
                            </span>
                          )}

                          {/* Side Winner Toggle Chip */}
                          <button
                            type="button"
                            onClick={() => handleToggleSideWinner(!isSideWinner)}
                            className={cn(
                              "flex items-center justify-center h-7 px-3 rounded-full border transition-all text-[9px] font-bold uppercase tracking-widest shrink-0",
                              isSideWinner 
                                ? "bg-green-500/10 border-green-500/40 text-green-400 shadow-[0_0_12px_rgba(34,197,94,0.05)]" 
                                : "bg-zinc-900 border-zinc-800 text-zinc-600 hover:text-zinc-400 hover:border-zinc-700"
                            )}
                          >
                            <div className="flex items-center gap-1.5">
                              {isSideWinner && <div className="h-1 w-1 rounded-full bg-green-400 animate-pulse" />}
                              Winner
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => appendParticipant({ emcee_id: "", team_side: side, is_winner: false })}
                            className={cn(
                              "text-[9px] font-bold uppercase tracking-widest transition-all flex items-center gap-1 px-2 py-1 h-7 rounded bg-zinc-900 border border-zinc-800/50",
                              colors.text,
                              "hover:bg-zinc-800 hover:border-zinc-700"
                            )}
                          >
                            <Plus className="h-2.5 w-2.5" />
                            Add Emcee
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5">
                        {sideParticipants.length === 0 ? (
                          <div className={cn("py-4 border border-dashed rounded-md flex flex-col items-center justify-center opacity-30", colors.border, colors.bg)}>
                            <p className="text-[9px] font-medium text-zinc-700 uppercase tracking-widest italic">Empty Side {side}</p>
                          </div>
                        ) : (
                          sideParticipants.map(({ field, index }) => (
                            <div 
                              key={field.id} 
                              className={cn(
                                "group relative p-2.5 border rounded-md transition-all duration-200",
                                colors.border,
                                colors.bg,
                                "hover:bg-opacity-10"
                              )}
                            >
                              <div className="flex flex-col md:flex-row gap-4 items-start">
                                {/* Emcee Selection */}
                                <div className="flex-1 space-y-1 w-full">
                                  <EmceeDropdown
                                    value={watch(`participants.${index}.emcee_id`) || ""}
                                    onValueChange={(val) => {
                                      setValue(`participants.${index}.emcee_id`, val, { shouldDirty: true });
                                    }}
                                    placeholder="Search emcee..."
                                  />
                                  <input type="hidden" {...register(`participants.${index}.emcee_id`, { required: true })} />
                                </div>

                                {/* Remove Participant */}
                                <div className="flex items-center gap-2 w-full md:w-auto">
                                   {!((side === 'A' || side === 'B') && sideParticipants.length <= 1) && (
                                     <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-9 w-9 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-600 hover:text-red-400 hover:bg-red-500/5 transition-all"
                                        onClick={() => removeParticipant(index)}
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </Button>
                                   )}
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                });
              })()}

              {/* Add New Side */}
              <div className="pt-1">
                <Button
                  type="button"
                  variant="outline"
                  className="group w-full h-10 border-2 border-dashed border-zinc-800 bg-zinc-900/5 hover:bg-zinc-900/10 hover:border-zinc-700 transition-all rounded-md"
                  onClick={() => {
                    const watchedParticipants = watch("participants") || [];
                    const currentSides = Array.from(new Set(watchedParticipants.map(p => p.team_side)));
                    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
                    const existingIndices = currentSides.map(s => alphabet.indexOf(s)).filter(i => i !== -1);
                    const nextIndex = existingIndices.length > 0 ? Math.max(...existingIndices) + 1 : 2;
                    const nextSide = alphabet[nextIndex] || "Z";
                    
                    appendParticipant({ emcee_id: "", team_side: nextSide, is_winner: false });
                  }}
                >
                  <Plus className="h-3.5 w-3.5 mr-2 text-zinc-500 group-hover:text-red-500 transition-colors" />
                  <span className="text-[11px] font-semibold text-zinc-500 group-hover:text-zinc-300 uppercase tracking-widest">Add New Side</span>
                </Button>
              </div>
            </div>
          </section>
        )}

        <section id="battle-form-status-section" className="space-y-4">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">
              Publishing Details
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <SlugField
              id="slug"
              label="Slug"
              register={register}
              errors={errors.slug}
              watchValue={watchedSlug}
              table="battles"
              pathname="/battles"
              mode={mode}
              originalSlug={initialValues.slug || ""}
              description="Unique URL slug for this battle."
              required
              className="text-zinc-300 text-sm"
            />
            <Field className="space-y-1.5 gap-0">
              <FieldLabel className="text-zinc-300 text-sm">
                Publishing Status <span className="text-red-500">*</span>
              </FieldLabel>
              <FieldContent className="gap-1.5">
                <PublishedStatusDropdown
                  value={watch("status")}
                  onValueChange={(val) => {
                    setValue("status", val, { shouldDirty: true, shouldValidate: true });
                  }}
                />
                <input
                  type="hidden"
                  {...register("status", { required: "Status is required" })}
                />
                {errors.status && (
                  <p className="text-xs text-red-500">
                    {errors.status.message as string}
                  </p>
                )}
                <p className="text-xs text-zinc-500">
                  Controls content visibility: published, unlisted, or draft.
                </p>
              </FieldContent>
            </Field>
          </div>
        </section>
      </div>

      <div
        className={`flex-shrink-0 overflow-hidden border-t bg-zinc-950 px-6 transition-[max-height,opacity,padding,border-color,transform] duration-300 ease-out ${canSubmit
          ? "max-h-16 border-zinc-800 py-2.5 opacity-100 translate-y-0"
          : "max-h-0 border-transparent py-0 opacity-0 translate-y-2 pointer-events-none"
          }`}
        aria-hidden={!canSubmit}
      >
        <div className="flex items-center justify-between gap-4 text-xs">
          <div className="min-w-0 text-zinc-500">
            {mounted && mode === "edit" && updatedAtLabel ? (
              <span>
                Last updated at:{" "}
                <span className="text-zinc-400">{updatedAtLabel}</span>
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleResetForm}
              className="h-8 border-zinc-700 bg-zinc-900 px-3 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            >
              Reset
            </Button>

            <Button
              type="submit"
              className="h-8 bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-500 shadow-lg shadow-red-900/20"
              disabled={isSubmitDisabled}
            >
              {isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {mode === "edit" ? "Update" : "Create"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
