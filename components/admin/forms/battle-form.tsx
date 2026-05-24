"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, useFieldArray, Controller } from "react-hook-form";
import { X, Plus, Loader2, Youtube, GripVertical, Clock, ListChecks } from "lucide-react";
import { 
  DndContext, 
  closestCenter, 
  KeyboardSensor, 
  PointerSensor, 
  useSensor, 
  useSensors,
  DragEndEvent
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { toast } from "@/components/ui/sonner";
import { cn, showErrorToast } from "@/lib/utils";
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
import EmceeDropdown, { EmceeOption } from "@/components/admin/fields/emcee-dropdown";
import OrganizationDropdown from "@/components/admin/fields/organization-dropdown";
import YoutubeVideoDropdown from "@/components/admin/fields/youtube-video-dropdown";
import { TimestampField } from "@/components/admin/fields/timestamp-field";
import { Switch } from "@/components/ui/switch";
import { createClient } from "@/lib/supabase/client";

export type BattleFormMode = "add" | "edit";

type BattleActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

export interface BattleFormInitialValues {
  id?: string;
  slug?: string | null;
  name?: string | null;
  event_id?: string | null;
  tournament_id?: string | null;
  division_id?: string | null;
  tournament_stage?: string | null;
  match_format?: string | null;
  vocal_format?: string | null;
  primary_language?: string | null;
  match_type?: string | null;
  is_promo?: boolean;
  host_id?: string | null;
  guest_host_name?: string | null;
  status?: string;
  participants?: {
    id?: string;
    emcee_id: string;
    team_side: string;
    is_winner: boolean;
    billed_as?: string | null;
    representing_organization_id?: string | null;
  }[];
  youtube_parts?: {
    id?: string;
    youtube_video_id: string;
    part_index: number;
    part_label?: string | null;
    timestamp_start?: string | null;
    timestamp_end?: string | null;
    youtube_video?: {
      id: string;
      youtube_id: string;
      youtube_title: string;
      duration_seconds?: number | null;
    } | null;
  }[];
  battle_judgments?: {
    id?: string;
    judge_type: "emcee" | "guest";
    emcee_id: string;
    guest_name: string;
    voted_for_team: string;
  }[];
  updated_at?: string;
}

const timeToSeconds = (time: string | null | undefined): number => {
  if (!time) return 0;
  const parts = time.split(':').map(Number);
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0] || 0;
};

const formatDuration = (seconds: number) => {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};

interface BattleFormProps {
  action: (formData: FormData) => unknown | Promise<unknown>;
  mode?: BattleFormMode;
  initialValues?: BattleFormInitialValues;
  onSlugChange?: (slug: string) => void;
  onClose?: () => void;
  showParticipantsSection?: boolean;
  activeTab?: "details" | "participants" | "videos" | "judgements";
}


interface SortableVideoItemProps {
  id: string;
  index: number;
  register: any;
  watch: any;
  setValue: any;
  removeVideo: (index: number) => void;
}

function SortableVideoItem({ 
  id, 
  index, 
  register, 
  watch, 
  setValue, 
  removeVideo,
}: SortableVideoItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "grid grid-cols-1 lg:grid-cols-[auto,5fr,3fr,2fr,2fr,auto] gap-3 items-end bg-zinc-900/40 p-3 rounded-xl border border-zinc-800/50 group/video relative transition-all duration-300 hover:bg-zinc-800/30",
        isDragging ? "opacity-50 scale-[1.01] border-red-500/50 bg-zinc-800/80 shadow-2xl z-50" : "hover:border-zinc-700/30"
      )}
    >
      {/* Drag Handle */}
      <div 
        {...attributes} 
        {...listeners}
        className="flex shrink-0 items-center justify-center w-6 h-9 cursor-grab active:cursor-grabbing text-zinc-700 hover:text-zinc-400 transition-colors self-center"
      >
        <GripVertical size={18} />
      </div>

      {/* YouTube Video Selection */}
      <div className="space-y-1.5 min-w-0 max-w-[320px]">
        <Label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-1 text-nowrap">YouTube Video</Label>
        <YoutubeVideoDropdown 
          value={watch(`youtube_parts.${index}.youtube_video_id`) || ""}
          onValueChange={(val) => {
            setValue(`youtube_parts.${index}.youtube_video_id`, val, { shouldDirty: true });
            if (!val) {
              setValue(`youtube_parts.${index}.youtube_video`, null, { shouldDirty: true });
            }
          }}
          onSelect={(video) => {
            setValue(`youtube_parts.${index}.youtube_video_id`, video.id, { shouldDirty: true });
            setValue(`youtube_parts.${index}.youtube_video`, {
              id: video.id,
              youtube_id: video.youtube_id,
              youtube_title: video.youtube_title,
              duration_seconds: video.duration_seconds
            }, { shouldDirty: true });
          }}
          triggerClassName="h-9 bg-zinc-950 border-zinc-800"
        />
        <input type="hidden" {...register(`youtube_parts.${index}.part_index`, { valueAsNumber: true })} />
      </div>

      {/* Label */}
      <div className="space-y-1.5">
        <Label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-1">Label (Optional)</Label>
        <Input 
          placeholder="Segment name..."
          className="h-9 text-xs bg-zinc-950 border-zinc-800 focus:border-red-500/50 transition-colors"
          {...register(`youtube_parts.${index}.part_label`)}
        />
      </div>

      {/* Time Inputs */}
      {(() => {
        const startTime = watch(`youtube_parts.${index}.timestamp_start`);
        const endTime = watch(`youtube_parts.${index}.timestamp_end`);
        const duration = watch(`youtube_parts.${index}.youtube_video.duration_seconds`);
        
        const startSec = timeToSeconds(startTime);
        const endSec = timeToSeconds(endTime);
        
        const isEndBeforeStart = endSec > 0 && startSec > 0 && endSec < startSec;
        const exceedsDuration = duration && endSec > duration;
        
        return (
          <>
            <TimestampField 
              label="Start"
              containerClassName="min-w-[100px]"
              value={startTime || ""}
              onValueChange={(val) => setValue(`youtube_parts.${index}.timestamp_start`, val, { shouldDirty: true })}
            />

            <TimestampField 
              label="End"
              containerClassName="min-w-[100px]"
              value={endTime || ""}
              error={isEndBeforeStart ? "Cannot be before start" : exceedsDuration ? `Exceeds duration (${formatDuration(duration)})` : undefined}
              onValueChange={(val) => setValue(`youtube_parts.${index}.timestamp_end`, val, { shouldDirty: true })}
            />
          </>
        );
      })()}

      {/* Remove Button */}
      <div className="flex items-center justify-end self-center">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-zinc-600 hover:text-red-400 hover:bg-red-400/10 rounded-full transition-all"
          onClick={() => removeVideo(index)}
        >
          <X size={16} />
        </Button>
      </div>
    </div>
  );
}

export default function BattleForm({
  action,
  mode = "add",
  initialValues = {},
  onSlugChange,
  onClose,
  showParticipantsSection = true,
  activeTab,
}: BattleFormProps) {
  const [mounted, setMounted] = useState(false);
  const [emceeOptions, setEmceeOptions] = useState<EmceeOption[]>([]);
  const [emceeLoading, setEmceeLoading] = useState(true);

  const emceeLookup = useMemo(() => {
    return emceeOptions.reduce((acc, e) => ({ ...acc, [e.id]: e }), {} as Record<string, EmceeOption>);
  }, [emceeOptions]);

  useEffect(() => {
    setMounted(true);
    const supabase = createClient();

    const fetchEmcees = async () => {
      setEmceeLoading(true);
      try {
        const [
          emceesRes,
          emceeCrewsRes,
          participantsRes,
          tournamentsRes,
          eventsRes,
          divisionsRes,
        ] = await Promise.all([
          supabase
            .from("emcees")
            .select("id, stage_name, real_name, avatar:images!emcees_avatar_id_fkey(public_url, alt_text)")
            .order("stage_name", { ascending: true })
            .limit(1000),
          supabase.from("emcee_crews").select("emcee_id").limit(10000),
          supabase
            .from("battle_participants")
            .select("emcee_id, battles(event_id, tournament_id, division_id)")
            .limit(10000),
          supabase.from("tournaments").select("id, organization_id, champion_id, runner_up_id").limit(10000),
          supabase.from("events").select("id, organization_id").limit(10000),
          supabase.from("divisions").select("id, organization_id").limit(10000),
        ]);

        if (emceesRes.error || !emceesRes.data) return;

        const crewCounts = new Map<string, number>();
        const battleCounts = new Map<string, number>();
        const organizationSets = new Map<string, Set<string>>();

        if (emceeCrewsRes.data) {
          for (const row of emceeCrewsRes.data) {
            if (row.emcee_id) crewCounts.set(row.emcee_id, (crewCounts.get(row.emcee_id) || 0) + 1);
          }
        }

        const eventOrgs = new Map(eventsRes.data?.map(e => [e.id, e.organization_id]) || []);
        const tournamentOrgs = new Map(tournamentsRes.data?.map(t => [t.id, t.organization_id]) || []);
        const divisionOrgs = new Map(divisionsRes.data?.map(d => [d.id, d.organization_id]) || []);

        if (participantsRes.data) {
          for (const part of participantsRes.data) {
            const emceeId = part.emcee_id;
            if (!emceeId) continue;
            battleCounts.set(emceeId, (battleCounts.get(emceeId) || 0) + 1);
            const battle = Array.isArray(part.battles) ? part.battles[0] : part.battles;
            if (battle) {
              const orgId = (battle as any).event_id ? eventOrgs.get((battle as any).event_id) :
                (battle as any).tournament_id ? tournamentOrgs.get((battle as any).tournament_id) :
                  divisionOrgs.get((battle as any).division_id);
              if (orgId) {
                const currentSet = organizationSets.get(emceeId) || new Set<string>();
                currentSet.add(orgId);
                organizationSets.set(emceeId, currentSet);
              }
            }
          }
        }

        setEmceeOptions(
          emceesRes.data.map((emcee: any) => ({
            id: emcee.id,
            stage_name: emcee.stage_name || null,
            real_name: emcee.real_name || null,
            avatar_url: emcee.avatar?.public_url || null,
            avatar_alt_text: emcee.avatar?.alt_text || null,
            battle_count: battleCounts.get(emcee.id) || 0,
            organization_count: organizationSets.get(emcee.id)?.size || 0,
            crew_count: crewCounts.get(emcee.id) || 0,
          })),
        );
      } catch (err) {
        console.error("Error fetching centralized emcees:", err);
      } finally {
        setEmceeLoading(false);
      }
    };
    fetchEmcees();
  }, []);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid, isDirty, isSubmitting },
    setValue,
    watch,
    reset,
  } = useForm<BattleFormInitialValues>({
    mode: "onChange",
    defaultValues: {
      slug: initialValues.slug || "",
      name: initialValues.name || "",
      event_id: initialValues.event_id || "",
      tournament_id: initialValues.tournament_id || "",
      division_id: initialValues.division_id || "",
      tournament_stage: initialValues.tournament_stage || "",
      match_format: initialValues.match_format || "1v1",
      vocal_format: initialValues.vocal_format || "a_cappella",
      primary_language: initialValues.primary_language || "Tagalog",
      match_type: initialValues.match_type || (initialValues.is_promo ? "promo" : "non_tournament_judged"),
      is_promo: initialValues.is_promo || false,
      host_id: initialValues.host_id || "",
      guest_host_name: initialValues.guest_host_name || "",
      status: initialValues.status || "draft",
      participants: initialValues.participants || [],
      youtube_parts: [...(initialValues.youtube_parts || [])].sort((a, b) => (a.part_index || 0) - (b.part_index || 0)),
      battle_judgments: initialValues.battle_judgments || [],
    },
  });

  const {
    fields: participantFields,
    append: appendParticipant,
    remove: removeParticipant,
  } = useFieldArray({
    control,
    name: "participants",
  });

  const {
    fields: videoFields,
    append: appendVideo,
    remove: removeVideo,
    move: moveVideo,
  } = useFieldArray({
    control,
    name: "youtube_parts",
  });

  const {
    fields: judgmentFields,
    append: appendJudgment,
    remove: removeJudgment,
  } = useFieldArray({
    control,
    name: "battle_judgments",
  });

  const watchedSlug = watch("slug");

  useEffect(() => {
    if (onSlugChange && watchedSlug) {
      onSlugChange(watchedSlug);
    }
  }, [watchedSlug, onSlugChange]);

  const updatedAtLabel = useMemo(() => {
    if (!initialValues.updated_at) return null;
    return new Date(initialValues.updated_at).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  }, [initialValues.updated_at]);

  const sideNames = useMemo(() => {
    const watchedParticipants = watch("participants") || [];
    const sides = Array.from(new Set(watchedParticipants.map((p) => p.team_side))).filter(Boolean).sort();
    
    if (sides.length === 0) {
      return [
        { value: "a", label: "Side A" },
        { value: "b", label: "Side B" },
      ];
    }

    return sides.map((side) => {
      const names = watchedParticipants
        .filter((p) => p.team_side === side)
        .map((p) => {
          if (p.billed_as) return p.billed_as;
          if (p.emcee_id && emceeLookup[p.emcee_id]) {
            return emceeLookup[p.emcee_id].stage_name || "Unknown Emcee";
          }
          return "Unknown Emcee";
        })
        .filter(Boolean)
        .join(" / ");
      
      return {
        value: side,
        label: `Side ${side.toUpperCase()} (${names || "Empty"})`,
      };
    });
  }, [watch("participants"), emceeLookup]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const moveAndSync = (from: number, to: number) => {
    if (to < 0 || to >= videoFields.length) return;
    moveVideo(from, to);
    // Sync indices
    setTimeout(() => {
      const parts = watch("youtube_parts");
      parts?.forEach((_, idx) => {
        setValue(`youtube_parts.${idx}.part_index`, idx + 1, { shouldDirty: true });
      });
    }, 0);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      const oldIndex = videoFields.findIndex((f) => f.id === active.id);
      const newIndex = videoFields.findIndex((f) => f.id === over?.id);
      
      moveAndSync(oldIndex, newIndex);
    }
  };

  const finalCanSubmit = isValid && (mode === "add" || isDirty);
  const isSubmitDisabled = !finalCanSubmit || isSubmitting;

  const handleResetForm = () => {
    reset();
  };

  return (
    <form
      id="battle-form"
      onSubmit={handleSubmit(async (data, event) => {
        const formElement = event?.target as HTMLFormElement;
        const formData = new FormData(formElement);

        // Ensure all fields from react-hook-form state are populated in formData,
        // since hidden tabs will result in DOM elements not being present.
        formData.set("slug", data.slug || "");
        formData.set("name", data.name || "");
        formData.set("event_id", data.event_id || "");
        formData.set("tournament_id", data.tournament_id || "");
        formData.set("division_id", data.division_id || "");
        formData.set("tournament_stage", data.tournament_stage || "");
        formData.set("match_format", data.match_format || "1v1");
        formData.set("vocal_format", data.vocal_format || "a_cappella");
        formData.set("primary_language", data.primary_language || "Tagalog");
        formData.set("match_type", data.match_type || "non_tournament_judged");
        formData.set("is_promo", String(data.match_type === "promo"));
        formData.set("host_id", data.host_id || "");
        formData.set("guest_host_name", data.guest_host_name || "");
        formData.set("status", data.status || "draft");
        formData.set("participants_json", JSON.stringify(data.participants || []));
        formData.set("youtube_parts_json", JSON.stringify(data.youtube_parts || []));
        formData.set("battle_judgments_json", JSON.stringify(data.battle_judgments || []));
        if (mode === "edit" && initialValues.id) {
          formData.set("battle_id", initialValues.id);
        }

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
        showErrorToast(errorMessage);
      })}
      className="flex flex-col h-full w-full overflow-hidden"
      noValidate
    >
      <div className="flex-1 overflow-y-auto space-y-10 px-6 py-5">
        {(!activeTab || activeTab === "details") && (
          <>
            <section id="battle-form-details-section" className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Event Details</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-zinc-300 text-sm">Event</Label>
              <EventDropdown
                value={watch("event_id") || ""}
                onValueChange={(val) => setValue("event_id", val, { shouldDirty: true })}
                placeholder="Select an Event..."
              />
              <input type="hidden" {...register("event_id")} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-zinc-300 text-sm">Division</Label>
              <DivisionDropdown
                value={watch("division_id") || ""}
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
                value={watch("tournament_id") || ""}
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
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="name" className="text-zinc-300 text-sm">Battle Name (Optional Override)</Label>
              <Input
                id="name"
                placeholder="e.g. Special Match: Emcee A vs Emcee B"
                className="h-11 border-zinc-800 bg-zinc-900 text-white focus:border-red-500/50 transition-colors"
                {...register("name")}
              />
              <p className="text-[10px] text-zinc-500 italic px-1">If left blank, the title will be automatically generated from participants (e.g. "Emcee A vs Emcee B").</p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-zinc-300 text-sm">Match Format</Label>
              <Select
                value={watch("match_format") || "1v1"}
                onValueChange={(value) => {
                  setValue("match_format", value, { shouldValidate: true, shouldDirty: true });
                }}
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
              <input type="hidden" {...register("match_format")} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-zinc-300 text-sm">Vocal Format</Label>
              <Select
                value={watch("vocal_format") || "a_cappella"}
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

            <div className="space-y-1.5">
              <Label className="text-zinc-300 text-sm">Match Type</Label>
              <Select
                value={watch("match_type") || "non_tournament_judged"}
                onValueChange={(value) => {
                  setValue("match_type", value, { shouldValidate: true, shouldDirty: true });
                }}
              >
                <SelectTrigger className="h-11 border-zinc-800 bg-zinc-900 text-white w-[100%] max-w-[100%] min-w-0">
                  <SelectValue placeholder="Select Type" />
                </SelectTrigger>
                <SelectContent className="z-[130]">
                  <SelectItem value="tournament">Tournament</SelectItem>
                  <SelectItem value="promo">Promo</SelectItem>
                  <SelectItem value="non_tournament_judged">Non-Tournament Judged</SelectItem>
                  <SelectItem value="tryout">Tryout</SelectItem>
                </SelectContent>
              </Select>
              <input type="hidden" {...register("match_type")} />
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
                value={watch("host_id") || ""}
                onValueChange={(val) => setValue("host_id", val, { shouldDirty: true })}
                placeholder="Select Host Emcee..."
                options={emceeOptions}
                loading={emceeLoading}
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
        </>
      )}

      {(activeTab === "participants" || (!activeTab && showParticipantsSection)) && (
        <section id="battle-form-participants-section" className="space-y-6">
            <div className="border-b border-zinc-800 pb-2 flex items-center justify-between">
              <div className="space-y-0.5">
                <h2 className="text-base font-semibold text-zinc-100">Participants</h2>
                <p className="text-[11px] text-zinc-500">Assign emcees to sides. Winning side will be marked across all its members.</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800">
                  {participantFields.length} Total
                </span>
              </div>
            </div>

            <div className="space-y-6">
              {(() => {
                const watchedParticipants = watch("participants") || [];
                const currentSides = Array.from(new Set(watchedParticipants.map(p => p.team_side)));
                const displaySides = Array.from(new Set([...currentSides, "a", "b"])).sort();

                const getSideColor = (side: string) => {
                  const colors: Record<string, { text: string; border: string; bg: string; dot: string }> = {
                    a: { text: "text-blue-400", border: "border-blue-500/20", bg: "bg-blue-500/5", dot: "bg-blue-500" },
                    b: { text: "text-red-400", border: "border-red-500/20", bg: "bg-red-500/5", dot: "bg-red-500" },
                    c: { text: "text-emerald-400", border: "border-emerald-500/20", bg: "bg-emerald-500/5", dot: "bg-emerald-500" },
                    d: { text: "text-amber-400", border: "border-amber-500/20", bg: "bg-amber-500/5", dot: "bg-amber-500" },
                    e: { text: "text-purple-400", border: "border-purple-500/20", bg: "bg-purple-500/5", dot: "bg-purple-500" },
                    f: { text: "text-cyan-400", border: "border-cyan-500/20", bg: "bg-cyan-500/5", dot: "bg-cyan-500" },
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
                    <div key={side} className="space-y-2.5">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 shrink-0">
                          <div className={cn("h-1 w-1 rounded-full", colors.dot)} />
                          <h3 className={cn("text-[10px] font-bold uppercase tracking-[0.15em]", colors.text)}>
                            Side {side.toUpperCase()}
                          </h3>
                        </div>
                        <div className={cn("h-px flex-1 opacity-20", colors.bg.replace('bg-', 'bg-'))} style={{ backgroundColor: 'currentColor' }} />

                        <div className="flex items-center gap-1 shrink-0">
                          {/* Remove Side Button (Only for c+) */}
                          {side !== 'a' && side !== 'b' && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-zinc-600 hover:text-red-400 hover:bg-red-400/10 transition-colors"
                              onClick={() => {
                                // Remove all participants for this side
                                // Sort indices in descending order to avoid shift issues
                                const indices = sideParticipants.map(sp => sp.index).sort((a, b) => b - a);
                                removeParticipant(indices);
                              }}
                              title={`Remove Side ${side.toUpperCase()}`}
                            >
                              <X className="h-3 w-3" />
                            </Button>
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
                        </div>
                      </div>

                      <div className="space-y-3">
                        {sideParticipants.map((sp) => (
                          <div key={sp.field.id} className="grid grid-cols-1 sm:grid-cols-[1fr,1fr,1.2fr,auto] gap-3 items-end bg-zinc-900/40 p-3 rounded-xl border border-zinc-800/50 group/participant relative transition-all hover:bg-zinc-800/30">
                            {/* Emcee Dropdown */}
                            <div className="space-y-1.5">
                              <Label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-1">Emcee</Label>
                              <EmceeDropdown
                                value={watch(`participants.${sp.index}.emcee_id`) || ""}
                                onValueChange={(val) => setValue(`participants.${sp.index}.emcee_id`, val, { shouldDirty: true })}
                                options={emceeOptions}
                                loading={emceeLoading}
                                triggerClassName="h-9 bg-zinc-950 border-zinc-800"
                              />
                            </div>
                            
                            {/* Billed As */}
                            <div className="space-y-1.5">
                              <Label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-1">Billed As</Label>
                              <Input
                                placeholder="Stage name..."
                                className="h-9 text-xs bg-zinc-950 border-zinc-800 focus:border-red-500/50 transition-colors"
                                {...register(`participants.${sp.index}.billed_as`)}
                                value={watch(`participants.${sp.index}.billed_as`) || ""}
                              />
                            </div>

                            {/* Organization */}
                            <div className="space-y-1.5">
                              <Label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-1">Representing</Label>
                              <OrganizationDropdown
                                value={watch(`participants.${sp.index}.representing_organization_id`) || ""}
                                onValueChange={(val) => setValue(`participants.${sp.index}.representing_organization_id`, val, { shouldDirty: true })}
                                triggerClassName="h-9 bg-zinc-950 border-zinc-800"
                              />
                            </div>

                            {/* Actions */}
                            <div className="flex items-center justify-end pb-0.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-zinc-600 hover:text-red-400 hover:bg-red-400/10 rounded-full transition-all"
                                onClick={() => {
                                  // Minimum check for mandatory sides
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
                        ))}

                        <Button
                          type="button"
                          variant="outline"
                          className="w-full h-10 border-dashed border-zinc-800 bg-transparent text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/50 hover:border-zinc-700 transition-all group/add"
                          onClick={() => appendParticipant({ 
                            emcee_id: "", 
                            team_side: side, 
                            is_winner: isSideWinner,
                            billed_as: "",
                            representing_organization_id: null
                          })}
                        >
                          <Plus size={14} className="mr-2 text-zinc-600 group-hover/add:text-zinc-400" />
                          Add Participant to Side {side.toUpperCase()}
                        </Button>
                      </div>
                    </div>
                  );
                });
              })()}

              {/* Add New Side */}
              <div className="pt-2 flex justify-center">
                <Button
                  type="button"
                  variant="ghost"
                  className="h-8 px-4 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900 border border-transparent hover:border-zinc-800"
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
                      is_winner: false,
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
        )}

        {activeTab === "videos" && (
          <section id="battle-form-videos-section" className="space-y-6">
            {/* <div className="border-b border-zinc-800 pb-2 flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
                <Youtube size={18} className="text-zinc-500" />
                Battle Videos
              </h2>
            </div> */}

            <div className="space-y-4">
              {videoFields.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 px-4 rounded-xl border border-dashed border-zinc-800 bg-zinc-900/10">
                  <Youtube size={32} className="text-zinc-700 mb-3" />
                  <p className="text-zinc-500 text-sm">No videos linked to this battle yet.</p>
                  <p className="text-zinc-600 text-[10px] mt-1 uppercase tracking-widest">Add your first video part below</p>
                </div>
              )}
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={videoFields.map(f => f.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-4">
                    {videoFields.map((field, index) => (
                      <SortableVideoItem
                        key={field.id}
                        id={field.id}
                        index={index}
                        register={register}
                        watch={watch}
                        setValue={setValue}
                        removeVideo={removeVideo}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>

              {/* Add Video Part */}
              <div className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full h-12 border-dashed border-zinc-800 bg-zinc-900/10 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/30 hover:border-zinc-700 transition-all group/add"
                  onClick={() => {
                    const nextIndex = videoFields.length + 1;
                    appendVideo({
                      youtube_video_id: "",
                      part_index: nextIndex,
                      part_label: "",
                      timestamp_start: "00:00:00",
                      timestamp_end: "00:00:00"
                    });
                  }}
                >
                  <Plus size={16} className="mr-2 text-zinc-600 group-hover/add:text-zinc-400" />
                  Add Video Part
                </Button>
              </div>
            </div>
          </section>
        )}

        {activeTab === "judgements" && (
          <section id="battle-form-judgments-section" className="space-y-6">
            <div className="border-b border-zinc-800 pb-2 flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
                <ListChecks size={18} className="text-zinc-500" />
                Battle Judgements / Results
              </h2>
            </div>

            <div className="space-y-4">
              {judgmentFields.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 px-4 rounded-xl border border-dashed border-zinc-800 bg-zinc-900/10">
                  <ListChecks size={32} className="text-zinc-700 mb-3" />
                  <p className="text-zinc-500 text-sm">No judgements or results linked to this battle yet.</p>
                  <p className="text-zinc-600 text-[10px] mt-1 uppercase tracking-widest">Add your first judgement vote below</p>
                </div>
              )}

              <div className="space-y-4">
                {judgmentFields.map((field, index) => {
                  const judgeType = watch(`battle_judgments.${index}.judge_type`) || "emcee";
                  return (
                    <div
                      key={field.id}
                      className="grid grid-cols-1 md:grid-cols-[2fr,4fr,4fr,auto] gap-4 items-end bg-zinc-900/40 p-4 rounded-xl border border-zinc-800/50 hover:bg-zinc-800/30 transition-all duration-300"
                    >
                      {/* Judge Type (Emcee or Guest) */}
                      <div className="space-y-1.5">
                        <Label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-1">Judge Type</Label>
                        <Select
                          value={judgeType}
                          onValueChange={(val) => {
                            setValue(`battle_judgments.${index}.judge_type`, val as "emcee" | "guest", { shouldDirty: true });
                            if (val === "emcee") {
                              setValue(`battle_judgments.${index}.guest_name`, "", { shouldDirty: true });
                            } else {
                              setValue(`battle_judgments.${index}.emcee_id`, "", { shouldDirty: true });
                            }
                          }}
                        >
                          <SelectTrigger className="h-9 bg-zinc-950 border-zinc-800 text-xs text-white">
                            <SelectValue placeholder="Type" />
                          </SelectTrigger>
                          <SelectContent className="z-[130]">
                            <SelectItem value="emcee">Emcee</SelectItem>
                            <SelectItem value="guest">Guest</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Judge Input (EmceeDropdown or guest name Input) */}
                      <div className="space-y-1.5">
                        <Label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-1">Judge</Label>
                        {judgeType === "emcee" ? (
                          <EmceeDropdown
                            value={watch(`battle_judgments.${index}.emcee_id`) || ""}
                            onValueChange={(val) => {
                              setValue(`battle_judgments.${index}.emcee_id`, val, { shouldDirty: true });
                            }}
                            options={emceeOptions}
                            loading={emceeLoading}
                            triggerClassName="h-9 bg-zinc-950 border-zinc-800"
                            placeholder="Select Emcee..."
                          />
                        ) : (
                          <Input
                            placeholder="Guest judge name..."
                            className="h-9 text-xs bg-zinc-950 border-zinc-800 focus:border-red-500/50 transition-colors"
                            {...register(`battle_judgments.${index}.guest_name`)}
                            value={watch(`battle_judgments.${index}.guest_name`) || ""}
                          />
                        )}
                      </div>

                      {/* Voted For Side Selection */}
                      <div className="space-y-1.5">
                        <Label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-1">Voted For</Label>
                        <Select
                          value={watch(`battle_judgments.${index}.voted_for_team`) || "a"}
                          onValueChange={(val) => {
                            setValue(`battle_judgments.${index}.voted_for_team`, val, { shouldDirty: true });
                          }}
                        >
                          <SelectTrigger className="h-9 bg-zinc-950 border-zinc-800 text-xs text-white">
                            <SelectValue placeholder="Vote Selection" />
                          </SelectTrigger>
                          <SelectContent className="z-[130]">
                            {sideNames.map((sideOpt) => (
                              <SelectItem key={sideOpt.value} value={sideOpt.value}>
                                {sideOpt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Remove Button */}
                      <div className="flex items-center justify-end self-center pb-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-zinc-600 hover:text-red-400 hover:bg-red-400/10 rounded-full transition-all"
                          onClick={() => removeJudgment(index)}
                        >
                          <X size={16} />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add Judgment Part Button */}
              <div className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full h-12 border-dashed border-zinc-800 bg-zinc-900/10 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/30 hover:border-zinc-700 transition-all group/add"
                  onClick={() => {
                    appendJudgment({
                      judge_type: "emcee",
                      emcee_id: "",
                      guest_name: "",
                      voted_for_team: sideNames[0]?.value || "a",
                    });
                  }}
                >
                  <Plus size={16} className="mr-2 text-zinc-600 group-hover/add:text-zinc-400" />
                  Add Judgement Vote
                </Button>
              </div>
            </div>
          </section>
        )}

        {(!activeTab || activeTab === "details") && (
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
              watchValue={watchedSlug || undefined}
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
                  value={watch("status") || "draft"}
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
      )}
      </div>

      <div
        className={cn(
          "flex-shrink-0 overflow-hidden border-t bg-zinc-950 px-6 transition-[max-height,opacity,padding,border-color,transform] duration-300 ease-out",
          finalCanSubmit
            ? "max-h-16 border-zinc-800 py-2.5 opacity-100 translate-y-0"
            : "max-h-0 border-transparent py-0 opacity-0 translate-y-2 pointer-events-none"
        )}
        aria-hidden={!finalCanSubmit}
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
