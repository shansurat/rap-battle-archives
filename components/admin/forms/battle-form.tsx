"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { X, Plus, Loader2, SquarePlay, GripVertical, ListChecks } from "lucide-react";
import Image from "next/image";
import Compressor from "compressorjs";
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
  FieldLabel,
} from "@/components/ui/field";
import { SlugField } from "@/components/admin/fields/slug-field";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import EventDropdown from "@/components/admin/fields/event-dropdown";
import TournamentDropdown from "@/components/admin/fields/tournament-dropdown";
import DivisionDropdown from "@/components/admin/fields/division-dropdown";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";
import JudgeField from "@/components/admin/fields/judge-field";
import OrganizationDropdown from "@/components/admin/fields/organization-dropdown";
import YoutubeVideoDropdown from "@/components/admin/fields/youtube-video-dropdown";
import { TimestampField } from "@/components/admin/fields/timestamp-field";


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
  host_id?: string | null;
  host?: {
    stage_name: string | null;
  } | null;
  guest_host_name?: string | null;
  status?: string;
  poster?: {
    alt_text?: string | null;
    caption?: string | null;
    credit?: string | null;
    source_url?: string | null;
    public_url?: string | null;
  } | null;
  participants?: {
    id?: string;
    emcee_id: string;
    team_side: string;
    is_winner: boolean;
    billed_as?: string | null;
    representing_organization_id?: string | null;
    emcee_name?: string | null;
    emcee_slug?: string | null;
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
    emcee_name?: string | null;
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
        "grid grid-cols-1 lg:grid-cols-[auto,5fr,3fr,2fr,2fr,auto] gap-3 items-end bg-neutral-900/40 p-3 rounded-none border border-neutral-800/50 group/video relative transition-all duration-300 hover:bg-neutral-800/30",
        isDragging ? "opacity-50 scale-[1.01] border-purple-500/50 bg-neutral-800/80  z-50" : "hover:border-neutral-700/30"
      )}
    >
      {/* Drag Handle */}
      <div 
        {...attributes} 
        {...listeners}
        className="flex shrink-0 items-center justify-center w-6 h-9 cursor-grab active:cursor-grabbing text-neutral-700 hover:text-neutral-400 transition-colors self-center"
      >
        <GripVertical size={18} />
      </div>

      {/* YouTube Video Selection */}
      <div className="space-y-1.5 min-w-0 max-w-[320px]">
        <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1 text-nowrap">YouTube Video</Label>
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
          triggerClassName="h-9 bg-black border-neutral-800"
        />
        <input type="hidden" {...register(`youtube_parts.${index}.part_index`, { valueAsNumber: true })} />
      </div>

      {/* Label */}
      <div className="space-y-1.5">
        <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">Label (Optional)</Label>
        <Input 
          placeholder="Segment name..."
          className="h-9 text-xs bg-black border-neutral-800 focus:border-purple-500/50 transition-colors"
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
          className="h-8 w-8 text-neutral-600 hover:text-neutral-400 hover:bg-purple-400/10 rounded-none transition-all"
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
  showParticipantsSection = true,
  activeTab,
}: BattleFormProps) {
  const [emceeNames, setEmceeNames] = useState<Record<string, string>>({});
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const names: Record<string, string> = {};
    if (initialValues.host_id && initialValues.host?.stage_name) {
      names[initialValues.host_id] = initialValues.host.stage_name;
    }
    if (initialValues.participants) {
      initialValues.participants.forEach((p) => {
        if (p.emcee_id && p.emcee_name) {
          names[p.emcee_id] = p.emcee_name;
        }
      });
    }
    if (initialValues.battle_judgments) {
      initialValues.battle_judgments.forEach((j) => {
        if (j.emcee_id && j.emcee_name) {
          names[j.emcee_id] = j.emcee_name;
        }
      });
    }
    setEmceeNames(names);
  }, [initialValues]);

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
      match_type: initialValues.match_type || "non_tournament_judged",
      host_id: initialValues.host_id || "",
      guest_host_name: initialValues.guest_host_name || "",
      status: initialValues.status || "draft",
      poster: initialValues.poster || { alt_text: "", caption: "", credit: "", source_url: "", public_url: "" },
      participants: initialValues.participants || [],
      youtube_parts: [...(initialValues.youtube_parts || [])].sort((a, b) => (a.part_index || 0) - (b.part_index || 0)),
      battle_judgments: initialValues.battle_judgments || [],
    },
  });

  const posterInputRef = useRef<HTMLInputElement | null>(null);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(
    initialValues.poster?.public_url || null,
  );
  const hasPosterRef = useRef(!!initialValues.poster?.public_url);
  const [posterRemoved, setPosterRemoved] = useState(false);
  const [isPosterDragging, setIsPosterDragging] = useState(false);
  const [posterChanged, setPosterChanged] = useState(false);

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

  const watchedParticipantsForSides = watch("participants");
  const sideNames = useMemo(() => {
    const participantsList = watchedParticipantsForSides || [];
    const sides = Array.from(new Set(participantsList.map((p) => p.team_side))).filter(Boolean).sort();
    
    if (sides.length === 0) {
      return [
        { value: "a", label: "Side A" },
        { value: "b", label: "Side B" },
      ];
    }

    return sides.map((side) => {
      const names = participantsList
        .filter((p) => p.team_side === side)
        .map((p) => {
          if (p.billed_as) return p.billed_as;
          if (p.emcee_id) {
            return emceeNames[p.emcee_id] || "Unknown Emcee";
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
  }, [watchedParticipantsForSides, emceeNames]);

  const visualTitle = useMemo(() => {
    const battleName = watch("name");
    if (battleName) return battleName;
    
    const participantsList = watchedParticipantsForSides || [];
    const sides = Array.from(new Set(participantsList.map((p) => p.team_side))).filter(Boolean).sort();
    
    if (sides.length === 0) return "";
    
    const sideStrings = sides.map(side =>
      participantsList
        .filter((p) => p.team_side === side)
        .map((p) => p.billed_as || (p.emcee_id ? emceeNames[p.emcee_id] : null) || "")
        .filter(Boolean)
        .join(" / ")
    );

    if (sideStrings.length > 1) {
      return sideStrings.join(" vs ");
    } else if (sideStrings.length === 1 && sideStrings[0]) {
      return `${sideStrings[0]} Exhibition`;
    }
    return "";
  }, [watch("name"), watchedParticipantsForSides, emceeNames]);

  const [hasManuallyEditedSlug, setHasManuallyEditedSlug] = useState(false);

  useEffect(() => {
    if (mode === "add" && visualTitle && !hasManuallyEditedSlug) {
      const generatedSlug = visualTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      if (generatedSlug && generatedSlug !== watchedSlug) {
        setValue("slug", generatedSlug, { shouldValidate: true, shouldDirty: true });
      }
    }
  }, [visualTitle, mode, hasManuallyEditedSlug, setValue, watchedSlug]);

  const posterMetadataComplete =
    !posterPreviewUrl ||
    (!!watch("poster.alt_text")?.trim() &&
      !!watch("poster.caption")?.trim() &&
      !!watch("poster.credit")?.trim() &&
      !!watch("poster.source_url")?.trim());

  function removePoster() {
    if (posterPreviewUrl && !initialValues.poster?.public_url) {
      URL.revokeObjectURL(posterPreviewUrl);
    }

    hasPosterRef.current = false;
    setPosterPreviewUrl(null);
    if (initialValues.poster?.public_url) {
      setPosterRemoved(true);
    } else {
      setPosterRemoved(false);
    }

    if (posterInputRef.current) {
      posterInputRef.current.value = "";
    }

    setValue("poster.alt_text", "");
    setValue("poster.caption", "");
    setValue("poster.credit", "");
    setValue("poster.source_url", "");
    setPosterChanged(false);
  }

  function updatePosterPreview(file: File) {
    if (!file.type.startsWith("image/")) return;

    new Compressor(file, {
      quality: 0.84,
      width: 1800,
      height: 2400,
      resize: "contain",
      mimeType: "image/webp",
      success(result) {
        if (posterPreviewUrl && posterPreviewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(posterPreviewUrl);
        }

        const url = URL.createObjectURL(result);
        setPosterPreviewUrl(url);
        hasPosterRef.current = true;
        setPosterRemoved(false);

        const dataTransfer = new DataTransfer();
        const compressedFile = new File([result], file.name.replace(/\.[^/.]+$/, ".webp"), {
          type: "image/webp",
          lastModified: Date.now(),
        });
        dataTransfer.items.add(compressedFile);

        if (posterInputRef.current) {
          posterInputRef.current.files = dataTransfer.files;
          setPosterChanged(true);
        }
      },
      error(err) {
        console.error("Poster compression error:", err.message);
      },
    });
  }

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

  const finalCanSubmit = isValid && posterMetadataComplete && (mode === "add" || isDirty || posterChanged || posterRemoved);
  const isSubmitDisabled = !finalCanSubmit || isSubmitting;

  const handleResetForm = () => {
    reset();
    if (initialValues.poster?.public_url) {
      setPosterPreviewUrl(initialValues.poster.public_url);
      hasPosterRef.current = true;
    } else {
      setPosterPreviewUrl(null);
      hasPosterRef.current = false;
    }
    setPosterChanged(false);
    setPosterRemoved(false);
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
        formData.set("host_id", data.host_id || "");
        formData.set("guest_host_name", data.guest_host_name || "");
        formData.set("status", data.status || "draft");
        formData.set("participants_json", JSON.stringify(data.participants || []));
        formData.set("youtube_parts_json", JSON.stringify(data.youtube_parts || []));
        formData.set("battle_judgments_json", JSON.stringify(data.battle_judgments || []));
        formData.set("poster_alt_text", data.poster?.alt_text || "");
        formData.set("poster_caption", data.poster?.caption || "");
        formData.set("poster_credit", data.poster?.credit || "");
        formData.set("poster_source_url", data.poster?.source_url || "");
        
        if (posterRemoved) {
          formData.set("remove_poster", "true");
        }
        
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
        {(activeTab === "participants" || (!activeTab && showParticipantsSection) || (mode === "add" && showParticipantsSection)) && (
        <section id="battle-form-participants-section" className="space-y-6">
            <div className="border-b border-neutral-800 pb-2 flex items-center justify-between">
              <div className="space-y-0.5">
                <h2 className="text-base font-semibold text-neutral-100">Participants</h2>
                <p className="text-[11px] text-neutral-500">Assign emcees to sides. Winning side will be marked across all its members.</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 bg-neutral-900 px-2 py-0.5 rounded-none border border-neutral-800">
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
                    b: { text: "text-neutral-400", border: "border-purple-500/20", bg: "bg-white text-black/5", dot: "bg-white text-black" },
                    c: { text: "text-emerald-400", border: "border-emerald-500/20", bg: "bg-emerald-500/5", dot: "bg-emerald-500" },
                    d: { text: "text-amber-400", border: "border-amber-500/20", bg: "bg-amber-500/5", dot: "bg-amber-500" },
                    e: { text: "text-neutral-400", border: "border-purple-500/20", bg: "bg-white text-black/5", dot: "bg-white text-black" },
                    f: { text: "text-cyan-400", border: "border-cyan-500/20", bg: "bg-cyan-500/5", dot: "bg-cyan-500" },
                  };
                  return colors[side] || { text: "text-neutral-500", border: "border-neutral-800", bg: "bg-neutral-900/30", dot: "bg-neutral-700" };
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
                          <div className={cn("h-1 w-1 rounded-none", colors.dot)} />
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
                              className="h-7 w-7 text-neutral-600 hover:text-neutral-400 hover:bg-purple-400/10 transition-colors"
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
                              "flex items-center justify-center h-7 px-3 rounded-none border transition-all text-[9px] font-bold uppercase tracking-widest shrink-0",
                              isSideWinner
                                ? "bg-green-500/10 border-green-500/40 text-green-400 -[0_0_12px_rgba(34,197,94,0.05)]"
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
                        {sideParticipants.map((sp) => (
                          <div key={sp.field.id} className="grid grid-cols-1 sm:grid-cols-[1fr,1fr,1.2fr,auto] gap-3 items-end bg-neutral-900/40 p-3 rounded-none border border-neutral-800/50 group/participant relative transition-all hover:bg-neutral-800/30">
                            {/* Emcee Dropdown */}
                            <div className="space-y-1.5">
                              <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">Emcee</Label>
                              <EmceeDropdown
                                value={watch(`participants.${sp.index}.emcee_id`) || ""}
                                onValueChange={(val) => setValue(`participants.${sp.index}.emcee_id`, val, { shouldDirty: true })}
                                onSelectOption={(emcee) => {
                                  if (emcee) {
                                    setEmceeNames((prev) => ({ ...prev, [emcee.id]: emcee.stage_name || "" }));
                                    setValue(`participants.${sp.index}.billed_as`, emcee.stage_name || "", { shouldDirty: true });
                                  }
                                }}
                                triggerClassName="h-9 bg-black border-neutral-800"
                              />
                            </div>
                            
                            {/* Billed As */}
                            <div className="space-y-1.5">
                              <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">Billed As</Label>
                              <Input
                                placeholder="Stage name..."
                                className="h-9 text-xs bg-black border-neutral-800 focus:border-purple-500/50 transition-colors"
                                {...register(`participants.${sp.index}.billed_as`)}
                                value={watch(`participants.${sp.index}.billed_as`) || ""}
                              />
                            </div>

                            {/* Organization */}
                            <div className="space-y-1.5">
                              <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">Representing</Label>
                              <OrganizationDropdown
                                value={watch(`participants.${sp.index}.representing_organization_id`) || ""}
                                onValueChange={(val) => setValue(`participants.${sp.index}.representing_organization_id`, val, { shouldDirty: true })}
                                triggerClassName="h-9 bg-black border-neutral-800"
                              />
                            </div>

                            {/* Actions */}
                            <div className="flex items-center justify-end pb-0.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-neutral-600 hover:text-neutral-400 hover:bg-purple-400/10 rounded-none transition-all"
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
                          className="w-full h-10 border-dashed border-neutral-800 bg-transparent text-[10px] font-bold uppercase tracking-widest text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900/50 hover:border-neutral-700 transition-all group/add"
                          onClick={() => appendParticipant({ 
                            emcee_id: "", 
                            team_side: side, 
                            is_winner: isSideWinner,
                            billed_as: "",
                            representing_organization_id: null
                          })}
                        >
                          <Plus size={14} className="mr-2 text-neutral-600 group-hover/add:text-neutral-400" />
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

        {(!activeTab || activeTab === "details") && (
          <>
            <section id="battle-form-details-section" className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Event Details</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Event</Label>
              <EventDropdown
                value={watch("event_id") || ""}
                onValueChange={(val) => setValue("event_id", val, { shouldDirty: true })}
                placeholder="Select an Event..."
              />
              <input type="hidden" {...register("event_id")} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Division</Label>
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
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Tournament Details</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Tournament</Label>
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
                  "text-neutral-300 text-sm transition-opacity",
                  !watch("tournament_id") && "opacity-50"
                )}
              >
                Tournament Stage
              </Label>
              <Input
                id="tournament_stage"
                placeholder={watch("tournament_id") ? "e.g. Quarterfinals" : "Select tournament first..."}
                disabled={!watch("tournament_id")}
                className="h-11 border-neutral-800 bg-neutral-900 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                {...register("tournament_stage")}
              />
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Format & Settings</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="name" className="text-neutral-300 text-sm">Battle Name (Optional Override)</Label>
              <Input
                id="name"
                placeholder="e.g. Special Match: Emcee A vs Emcee B"
                className="h-11 border-neutral-800 bg-neutral-900 text-white focus:border-purple-500/50 transition-colors"
                {...register("name")}
              />
              <p className="text-[10px] text-neutral-500 italic px-1">If left blank, the title will be automatically generated from participants (e.g. &quot;Emcee A vs Emcee B&quot;).</p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Match Format</Label>
              <Select
                value={watch("match_format") || "1v1"}
                onValueChange={(value) => {
                  setValue("match_format", value, { shouldValidate: true, shouldDirty: true });
                }}
              >
                <SelectTrigger className="h-11 border-neutral-800 bg-neutral-900 text-white w-[100%] max-w-[100%] min-w-0">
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
              <Label className="text-neutral-300 text-sm">Vocal Format</Label>
              <Select
                value={watch("vocal_format") || "a_cappella"}
                onValueChange={(value) => setValue("vocal_format", value, { shouldValidate: true, shouldDirty: true })}
              >
                <SelectTrigger className="h-11 border-neutral-800 bg-neutral-900 text-white w-[100%] max-w-[100%] min-w-0">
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
              <Label htmlFor="primary_language" className="text-neutral-300 text-sm">Primary Language</Label>
              <Input
                id="primary_language"
                placeholder="e.g. Tagalog"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                {...register("primary_language")}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Match Type</Label>
              <Select
                value={watch("match_type") || "non_tournament_judged"}
                onValueChange={(value) => {
                  setValue("match_type", value, { shouldValidate: true, shouldDirty: true });
                }}
              >
                <SelectTrigger className="h-11 border-neutral-800 bg-neutral-900 text-white w-[100%] max-w-[100%] min-w-0">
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
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Host</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Emcee Host</Label>
              <EmceeDropdown
                value={watch("host_id") || ""}
                onValueChange={(val) => setValue("host_id", val, { shouldDirty: true })}
                onSelectOption={(emcee) => {
                  if (emcee) {
                    setEmceeNames((prev) => ({ ...prev, [emcee.id]: emcee.stage_name || "" }));
                  }
                }}
                placeholder="Select Host Emcee..."
              />
              <input type="hidden" {...register("host_id")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="guest_host_name" className="text-neutral-300 text-sm">Guest Host Name</Label>
              <Input
                id="guest_host_name"
                placeholder="Guest Host (if not emcee)"
                className="h-11 border-neutral-800 bg-neutral-900 text-white"
                {...register("guest_host_name")}
              />
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Poster</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <div
                onClick={() => posterInputRef.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsPosterDragging(true);
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  setIsPosterDragging(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setIsPosterDragging(false);
                  const file = event.dataTransfer.files?.[0];
                  if (file) {
                    updatePosterPreview(file);
                  }
                }}
                className={`relative w-full aspect-[3/4] border border-dashed rounded-none cursor-pointer transition-colors overflow-hidden ${
                  isPosterDragging
                    ? "border-purple-500 bg-neutral-800"
                    : "border-neutral-700 bg-neutral-900 hover:border-neutral-500"
                }`}
              >
                {posterPreviewUrl ? (
                  <>
                    <Image
                      src={posterPreviewUrl}
                      alt="Poster preview"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-black/70 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center text-sm text-white text-center p-4">
                      Drag and drop poster here, or click to browse.
                    </div>
                  </>
                ) : (
                  <div className="h-full w-full p-4 flex flex-col items-center justify-center text-center gap-3">
                    <p className="text-sm text-neutral-400">
                      Drag and drop poster here, or click to browse.
                    </p>
                  </div>
                )}
              </div>
              <p className="text-xs text-neutral-500">
                Use a 3:4 ratio poster for best presentation.
              </p>

              <input
                id="poster_image"
                name="poster_image"
                type="file"
                accept="image/*"
                className="hidden"
                ref={posterInputRef}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    updatePosterPreview(file);
                  }
                }}
              />
              <input
                type="hidden"
                name="remove_poster"
                value={posterRemoved ? "true" : "false"}
              />

              {posterPreviewUrl ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={removePoster}
                  className="border-purple-500/30 text-neutral-400 hover:bg-white text-black/10 hover:text-purple-300 text-xs"
                >
                  Remove Poster
                </Button>
              ) : null}
            </div>

            <div className="space-y-5">
              <div className="space-y-1.5">
                <Label
                  htmlFor="poster.alt_text"
                  className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
                >
                  Alt Text {posterPreviewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="poster.alt_text"
                  placeholder="Description of the poster"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  {...register("poster.alt_text")}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="poster.caption"
                  className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
                >
                  Caption {posterPreviewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="poster.caption"
                  placeholder="e.g. Official poster"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  {...register("poster.caption")}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="poster.credit"
                  className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
                >
                  Credit {posterPreviewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="poster.credit"
                  placeholder="Designer or source credit"
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  {...register("poster.credit")}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="poster.source_url"
                  className={`text-sm ${!posterPreviewUrl ? "text-neutral-600" : "text-neutral-300"}`}
                >
                  Source URL {posterPreviewUrl && <span className="text-neutral-300">*</span>}
                </Label>
                <Input
                  id="poster.source_url"
                  type="url"
                  placeholder="https://..."
                  className="h-11 border-neutral-800 bg-neutral-900 text-white"
                  disabled={!posterPreviewUrl}
                  aria-required={!!posterPreviewUrl}
                  {...register("poster.source_url")}
                />
              </div>
            </div>
          </div>
        </section>
        </>
      )}

      {activeTab === "videos" && (
          <section id="battle-form-videos-section" className="space-y-6">
            {/* <div className="border-b border-neutral-800 pb-2 flex items-center justify-between">
              <h2 className="text-base font-semibold text-neutral-100 flex items-center gap-2">
                <SquarePlay size={18} className="text-neutral-500" />
                Battle Videos
              </h2>
            </div> */}

            <div className="space-y-4">
              {videoFields.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 px-4 rounded-none border border-dashed border-neutral-800 bg-neutral-900/10">
                  <SquarePlay size={32} className="text-neutral-700 mb-3" />
                  <p className="text-neutral-500 text-sm">No videos linked to this battle yet.</p>
                  <p className="text-neutral-600 text-[10px] mt-1 uppercase tracking-widest">Add your first video part below</p>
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
                  className="w-full h-12 border-dashed border-neutral-800 bg-neutral-900/10 text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900/30 hover:border-neutral-700 transition-all group/add"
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
                  <Plus size={16} className="mr-2 text-neutral-600 group-hover/add:text-neutral-400" />
                  Add Video Part
                </Button>
              </div>
            </div>
          </section>
        )}

        {activeTab === "judgements" && (
          <section id="battle-form-judgments-section" className="space-y-6">
            <div className="border-b border-neutral-800 pb-2 flex items-center justify-between">
              <h2 className="text-base font-semibold text-neutral-100 flex items-center gap-2">
                <ListChecks size={18} className="text-neutral-500" />
                Battle Judgements / Results
              </h2>
            </div>

            <div className="space-y-4">
              {judgmentFields.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 px-4 rounded-none border border-dashed border-neutral-800 bg-neutral-900/10">
                  <ListChecks size={32} className="text-neutral-700 mb-3" />
                  <p className="text-neutral-500 text-sm">No judgements or results linked to this battle yet.</p>
                  <p className="text-neutral-600 text-[10px] mt-1 uppercase tracking-widest">Add your first judgement vote below</p>
                </div>
              )}

              <div className="space-y-4">
                {judgmentFields.map((field, index) => {
                  const judgeType = watch(`battle_judgments.${index}.judge_type`) || "emcee";
                  return (
                    <div
                      key={field.id}
                      className="grid grid-cols-1 md:grid-cols-[5fr,4fr,auto] gap-4 items-end bg-neutral-900/40 p-4 rounded-none border border-neutral-800/50 hover:bg-neutral-800/30 transition-all duration-300"
                    >
                      {/* Judge (merged type + emcee/guest field) */}
                      <div className="space-y-1.5">
                        <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">Judge</Label>
                        <JudgeField
                          judgeType={judgeType}
                          emceeId={watch(`battle_judgments.${index}.emcee_id`) || ""}
                          guestName={watch(`battle_judgments.${index}.guest_name`) || ""}
                          onJudgeTypeChange={(type) => {
                            setValue(`battle_judgments.${index}.judge_type`, type, { shouldDirty: true });
                          }}
                          onEmceeIdChange={(val) => {
                            setValue(`battle_judgments.${index}.emcee_id`, val, { shouldDirty: true });
                          }}
                          onGuestNameChange={(val) => {
                            setValue(`battle_judgments.${index}.guest_name`, val, { shouldDirty: true });
                          }}
                          onEmceeSelect={(emcee) => {
                            if (emcee) {
                              setEmceeNames((prev) => ({ ...prev, [emcee.id]: emcee.stage_name || "" }));
                            }
                          }}
                        />
                      </div>

                      {/* Voted For Side Selection */}
                      <div className="space-y-1.5">
                        <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">Voted For</Label>
                        <Select
                          value={watch(`battle_judgments.${index}.voted_for_team`) || "a"}
                          onValueChange={(val) => {
                            setValue(`battle_judgments.${index}.voted_for_team`, val, { shouldDirty: true });
                          }}
                        >
                          <SelectTrigger className="h-9 bg-black border-neutral-800 text-xs text-white">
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
                          className="h-8 w-8 text-neutral-600 hover:text-neutral-400 hover:bg-purple-400/10 rounded-none transition-all"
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
                  className="w-full h-12 border-dashed border-neutral-800 bg-neutral-900/10 text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900/30 hover:border-neutral-700 transition-all group/add"
                  onClick={() => {
                    appendJudgment({
                      judge_type: "emcee",
                      emcee_id: "",
                      guest_name: "",
                      voted_for_team: sideNames[0]?.value || "a",
                    });
                  }}
                >
                  <Plus size={16} className="mr-2 text-neutral-600 group-hover/add:text-neutral-400" />
                  Add Judgement Vote
                </Button>
              </div>
            </div>
          </section>
        )}

        {(!activeTab || activeTab === "details") && (
          <section id="battle-form-status-section" className="space-y-4">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">
              Publishing Details
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <SlugField
              id="slug"
              label="Slug"
              register={(name: any, options?: any) => {
                const registered = register(name, options);
                return {
                  ...registered,
                  onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                    setHasManuallyEditedSlug(true);
                    registered.onChange(e);
                  }
                };
              }}
              errors={errors.slug}
              watchValue={watchedSlug || undefined}
              table="battles"
              pathname="/battles"
              mode={mode}
              originalSlug={initialValues.slug || ""}
              description="Unique URL slug for this battle."
              required
              className="text-neutral-300 text-sm"
            />
            <Field className="space-y-1.5 gap-0">
              <FieldLabel className="text-neutral-300 text-sm">
                Publishing Status <span className="text-neutral-300">*</span>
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
                  <p className="text-xs text-neutral-300">
                    {errors.status.message as string}
                  </p>
                )}
                <p className="text-xs text-neutral-500">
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
          "flex-shrink-0 overflow-hidden border-t bg-black px-6 transition-[max-height,opacity,padding,border-color,transform] duration-300 ease-out",
          finalCanSubmit
            ? "max-h-16 border-neutral-800 py-2.5 opacity-100 translate-y-0"
            : "max-h-0 border-transparent py-0 opacity-0 translate-y-2 pointer-events-none"
        )}
        aria-hidden={!finalCanSubmit}
      >
        <div className="flex items-center justify-between gap-4 text-xs">
          <div className="min-w-0 text-neutral-500">
            {mounted && mode === "edit" && updatedAtLabel ? (
              <span>
                Last updated at:{" "}
                <span className="text-neutral-400">{updatedAtLabel}</span>
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleResetForm}
              className="h-8 border-neutral-700 bg-neutral-900 px-3 text-xs text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
            >
              Reset
            </Button>

            <Button
              type="submit"
              className="h-8 bg-white text-black px-3 text-xs font-semibold text-white hover:bg-white -purple-900/20"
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
