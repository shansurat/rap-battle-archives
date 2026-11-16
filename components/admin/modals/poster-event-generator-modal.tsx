"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Compressor from "compressorjs";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  Sparkles,
  Upload,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Calendar,
  Building,
  ArrowRight,
  Users,
  LayoutGrid,
  Columns,
  Maximize2,
  UserPlus,
  Trophy,
} from "lucide-react";
import LeagueDropdown from "@/components/admin/fields/organization-dropdown";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";
import TournamentDropdown from "@/components/admin/fields/tournament-dropdown";
import { createDraftEmceeAction } from "@/app/admin/emcees/actions";
import {
  analyzeEventPosterAction,
  bulkCreateEventFromPosterAction,
} from "@/app/admin/events/poster-parser-actions";

export interface StagedParticipant {
  raw_name: string;
  emcee_id: string;
  emcee_name: string;
  confidence: "high" | "medium" | "unmatched";
  score: number;
  suggestions: Array<{ id: string; stage_name: string; slug: string; score: number }>;
}

export interface StagedSide {
  team_side: string; // "a", "b", "c", "d", "e", "f"
  label: string; // e.g. "Side A", "Side B", "Side C"
  participants: StagedParticipant[];
}

export interface StagedMatchup {
  id: string;
  name: string;
  match_format: string; // "1v1", "2v2", "handicap", "3way", "royal_rumble", "3v3", "5v5"
  vocal_format: string;
  day_label: string | null;
  tournament_id: string | null;
  tournament_stage: string | null;
  is_promo: boolean;
  is_tryout: boolean;
  sides: StagedSide[];
}

interface PosterEventGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (eventId: string) => void;
}

const SIDE_ACCENTS: Record<string, { border: string; text: string; dot: string; label: string }> = {
  a: { border: "border-blue-500", text: "text-blue-400", dot: "bg-blue-500", label: "Side A" },
  b: { border: "border-purple-500", text: "text-purple-400", dot: "bg-purple-500", label: "Side B" },
  c: { border: "border-emerald-500", text: "text-emerald-400", dot: "bg-emerald-500", label: "Side C" },
  d: { border: "border-amber-500", text: "text-amber-400", dot: "bg-amber-500", label: "Side D" },
  e: { border: "border-pink-500", text: "text-pink-400", dot: "bg-pink-500", label: "Side E" },
  f: { border: "border-cyan-500", text: "text-cyan-400", dot: "bg-cyan-500", label: "Side F" },
};

function getSideAccent(teamSide: string) {
  const clean = teamSide.toLowerCase().trim();
  return (
    SIDE_ACCENTS[clean] || {
      border: "border-neutral-500",
      text: "text-neutral-400",
      dot: "bg-neutral-500",
      label: `Side ${teamSide.toUpperCase()}`,
    }
  );
}

const MATCH_FORMAT_OPTIONS = [
  { value: "1v1", label: "1v1" },
  { value: "2v2", label: "2v2" },
  { value: "handicap", label: "Handicap" },
  { value: "3way", label: "3-Way" },
  { value: "royal_rumble", label: "Royal Rumble" },
  { value: "3v3", label: "3v3" },
  { value: "5v5", label: "5v5" },
];

const TOURNAMENT_STAGE_PRESETS = [
  "Finals",
  "Semifinals",
  "Quarterfinals",
  "Round 1",
  "Round 2",
  "Round 3",
  "Preliminaries",
  "Play-in",
];

export function PosterEventGeneratorModal({
  isOpen,
  onClose,
  onSuccess,
}: PosterEventGeneratorModalProps) {
  const { mutate } = useSWRConfig();

  // Wizard state
  const [step, setStep] = useState<"upload" | "review">("upload");
  const [viewMode, setViewMode] = useState<"split" | "editor" | "poster">("split");
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDrafting, setIsDrafting] = useState<string | null>(null);

  // Zoom controls for poster viewer
  const [zoomLevel, setZoomLevel] = useState<number>(100);

  // Staged Event Form State
  const [eventName, setEventName] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [venueName, setVenueName] = useState("");
  const [city, setCity] = useState("");
  const [eventStatus, setEventStatus] = useState<"published" | "draft" | "unlisted">("published");

  // Multi-day split state
  const [isSplit, setIsSplit] = useState(false);
  const [singleDate, setSingleDate] = useState("");
  const [days, setDays] = useState<Array<{ day_label: string; date: string }>>([
    { day_label: "Day 1", date: "" },
    { day_label: "Day 2", date: "" },
  ]);

  // Matchups state
  const [matchups, setMatchups] = useState<StagedMatchup[]>([]);
  const [activeDayFilter, setActiveDayFilter] = useState<string>("all");

  // Clean up object URLs
  useEffect(() => {
    return () => {
      if (posterPreviewUrl && posterPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(posterPreviewUrl);
      }
    };
  }, [posterPreviewUrl]);

  // Reset modal state on close
  const handleClose = () => {
    if (isAnalyzing || isSubmitting) return;
    setStep("upload");
    setViewMode("split");
    setPosterFile(null);
    if (posterPreviewUrl && posterPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(posterPreviewUrl);
    }
    setPosterPreviewUrl(null);
    setMatchups([]);
    setEventName("");
    setOrganizationId("");
    setVenueName("");
    setCity("");
    setIsSplit(false);
    onClose();
  };

  // Image Selection & Compression
  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file (PNG, JPG, WEBP).");
      return;
    }

    new Compressor(file, {
      quality: 0.88,
      maxWidth: 2600,
      maxHeight: 3000,
      mimeType: "image/webp",
      success(compressedBlob) {
        if (posterPreviewUrl && posterPreviewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(posterPreviewUrl);
        }
        const compressedFile = new File(
          [compressedBlob],
          file.name.replace(/\.[^/.]+$/, ".webp"),
          { type: "image/webp" }
        );
        setPosterFile(compressedFile);
        setPosterPreviewUrl(URL.createObjectURL(compressedFile));
      },
      error(err) {
        console.error("Compression error:", err);
        setPosterFile(file);
        setPosterPreviewUrl(URL.createObjectURL(file));
      },
    });
  };

  // Run AI Vision Extraction & Fuzzy Matching
  const handleAnalyze = async () => {
    if (!posterFile) return;

    setIsAnalyzing(true);
    const formData = new FormData();
    formData.set("poster_image", posterFile);

    try {
      const res = await analyzeEventPosterAction(formData);
      if (!res.ok) {
        toast.error(res.error || "Analysis failed.");
        setIsAnalyzing(false);
        return;
      }

      const { extraction, matchedLeague, resolvedMatchups } = res.data;

      // Populate Event Details
      setEventName(extraction.event_name || "");
      if (matchedLeague?.matched_league_id) {
        setOrganizationId(matchedLeague.matched_league_id);
      }
      setVenueName(extraction.venue.venue_name || "");
      setCity(extraction.venue.city || "");

      // Handle Dates & Split configuration
      if (extraction.is_multi_day && extraction.dates.length > 1) {
        setIsSplit(true);
        setDays(
          extraction.dates.map((d, i) => ({
            day_label: d.day_label || `Day ${i + 1}`,
            date: d.date_str || "",
          }))
        );
      } else {
        setIsSplit(false);
        setSingleDate(extraction.dates[0]?.date_str || "");
      }

      // Populate Matchups with dynamic sides and tournament details
      const staged: StagedMatchup[] = resolvedMatchups.map((m) => ({
        id: m.temp_id,
        name: m.name,
        match_format: m.match_format,
        vocal_format: m.vocal_format,
        day_label: m.day_label || (extraction.is_multi_day ? "Day 1" : null),
        tournament_id: m.tournament_id || null,
        tournament_stage: m.tournament_stage || null,
        is_promo: Boolean(m.is_promo),
        is_tryout: Boolean(m.is_tryout),
        sides: m.sides.map((s) => ({
          team_side: s.team_side,
          label: s.label || `Side ${s.team_side.toUpperCase()}`,
          participants: s.participants.map((p) => ({
            raw_name: p.raw_name,
            emcee_id: p.matched_emcee_id || "",
            emcee_name: p.matched_stage_name || p.raw_name,
            confidence: p.confidence,
            score: p.score,
            suggestions: p.suggestions,
          })),
        })),
      }));

      setMatchups(staged);
      setStep("review");
      toast.success(
        `Poster analyzed! ${staged.length} battles and ${res.data.stats.matchedParticipants} emcees resolved.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error analyzing poster.";
      toast.error(msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Quick Draft Emcee Creation
  const handleQuickCreateDraft = async (
    matchupId: string,
    sideIndex: number,
    participantIndex: number,
    rawName: string
  ) => {
    const key = `${matchupId}-s${sideIndex}-p${participantIndex}`;
    setIsDrafting(key);

    try {
      const res = await createDraftEmceeAction(rawName);
      if (!res.ok) {
        toast.error(res.error || "Failed to create draft emcee.");
        return;
      }

      const newEmcee = res.data;
      toast.success(`Created draft emcee "${newEmcee.stage_name}"`);

      // Update local matchup participant state
      setMatchups((prev) =>
        prev.map((m) => {
          if (m.id !== matchupId) return m;
          const updatedSides = [...m.sides];
          const targetSide = { ...updatedSides[sideIndex] };
          const updatedParticipants = [...targetSide.participants];
          updatedParticipants[participantIndex] = {
            ...updatedParticipants[participantIndex],
            emcee_id: newEmcee.id,
            emcee_name: newEmcee.stage_name,
            confidence: "high",
            score: 0,
          };
          targetSide.participants = updatedParticipants;
          updatedSides[sideIndex] = targetSide;

          // Recompute title if default
          const sideNames = updatedSides
            .map((s) => s.participants.map((p) => p.emcee_name || p.raw_name).join(" & "))
            .filter(Boolean);
          const newName = sideNames.length > 1 ? sideNames.join(" vs ") : m.name;

          return { ...m, sides: updatedSides, name: newName };
        })
      );

      mutate("dropdown-emcee-options");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error creating draft emcee.";
      toast.error(msg);
    } finally {
      setIsDrafting(null);
    }
  };

  // Add Partner to an existing side
  const handleAddPartner = (matchupId: string, sideIndex: number) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== matchupId) return m;
        const updatedSides = [...m.sides];
        const targetSide = { ...updatedSides[sideIndex] };
        targetSide.participants = [
          ...targetSide.participants,
          {
            raw_name: "New Partner",
            emcee_id: "",
            emcee_name: "",
            confidence: "unmatched",
            score: 1,
            suggestions: [],
          },
        ];
        updatedSides[sideIndex] = targetSide;

        let updatedFormat = m.match_format;
        if (updatedSides.length === 2) {
          const sideACount = updatedSides[0].participants.length;
          const sideBCount = updatedSides[1].participants.length;
          if (sideACount === 2 && sideBCount === 2) {
            updatedFormat = "2v2";
          } else if (sideACount !== sideBCount && (sideACount > 1 || sideBCount > 1)) {
            updatedFormat = "handicap";
          }
        }

        return { ...m, sides: updatedSides, match_format: updatedFormat };
      })
    );
  };

  // Remove participant from side
  const handleRemoveParticipant = (matchupId: string, sideIndex: number, participantIndex: number) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== matchupId) return m;
        const updatedSides = [...m.sides];
        const targetSide = { ...updatedSides[sideIndex] };
        if (targetSide.participants.length <= 1) {
          toast.error("A side must have at least one participant. Remove the entire side instead.");
          return m;
        }
        targetSide.participants = targetSide.participants.filter((_, i) => i !== participantIndex);
        updatedSides[sideIndex] = targetSide;
        return { ...m, sides: updatedSides };
      })
    );
  };

  // Add new opposing side (Side C, Side D...)
  const handleAddSide = (matchupId: string) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== matchupId) return m;
        const nextSideChar = String.fromCharCode(97 + m.sides.length);
        const newSide: StagedSide = {
          team_side: nextSideChar,
          label: `Side ${nextSideChar.toUpperCase()}`,
          participants: [
            {
              raw_name: `Competitor ${nextSideChar.toUpperCase()}`,
              emcee_id: "",
              emcee_name: "",
              confidence: "unmatched",
              score: 1,
              suggestions: [],
            },
          ],
        };
        const updatedSides = [...m.sides, newSide];
        const updatedFormat = updatedSides.length === 3 ? "3way" : "royal_rumble";
        return { ...m, sides: updatedSides, match_format: updatedFormat };
      })
    );
  };

  // Remove an opposing side
  const handleRemoveSide = (matchupId: string, sideIndex: number) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== matchupId) return m;
        if (m.sides.length <= 2) {
          toast.error("Battles require at least two opposing sides.");
          return m;
        }
        const updatedSides = m.sides.filter((_, i) => i !== sideIndex);
        const updatedFormat = updatedSides.length === 2 ? "1v1" : updatedSides.length === 3 ? "3way" : "royal_rumble";
        return { ...m, sides: updatedSides, match_format: updatedFormat };
      })
    );
  };

  // Change format preset for matchup
  const handleFormatChange = (matchupId: string, newFormat: string) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== matchupId) return m;

        let updatedSides = [...m.sides];

        if (newFormat === "1v1") {
          updatedSides = updatedSides.slice(0, 2).map((s) => ({
            ...s,
            participants: s.participants.slice(0, 1),
          }));
        } else if (newFormat === "2v2") {
          updatedSides = updatedSides.slice(0, 2).map((s) => {
            const p = [...s.participants];
            if (p.length < 2) {
              p.push({
                raw_name: "Partner",
                emcee_id: "",
                emcee_name: "",
                confidence: "unmatched",
                score: 1,
                suggestions: [],
              });
            }
            return { ...s, participants: p.slice(0, 2) };
          });
        } else if (newFormat === "3way" && updatedSides.length < 3) {
          updatedSides.push({
            team_side: "c",
            label: "Side C",
            participants: [
              {
                raw_name: "Competitor C",
                emcee_id: "",
                emcee_name: "",
                confidence: "unmatched",
                score: 1,
                suggestions: [],
              },
            ],
          });
        }

        return { ...m, match_format: newFormat, sides: updatedSides };
      })
    );
  };

  // Submit and Bulk Persist to Database
  const handleSubmit = async () => {
    if (!eventName.trim()) {
      toast.error("Please enter an event name.");
      return;
    }

    if (matchups.length === 0) {
      toast.error("Please ensure at least one battle is staged.");
      return;
    }

    setIsSubmitting(true);

    const payload = {
      event: {
        name: eventName.trim(),
        organization_id: organizationId || null,
        venue_name: venueName.trim() || null,
        city: city.trim() || null,
        country: "Philippines",
        status: eventStatus,
      },
      split_config: {
        is_split: isSplit,
        days: days.filter((d) => d.date.trim()),
        single_date: singleDate || null,
      },
      battles: matchups.map((m) => {
        const participants: Array<{ emcee_id: string; team_side: string; billed_as?: string }> = [];

        m.sides.forEach((side) => {
          side.participants.forEach((p) => {
            if (p.emcee_id) {
              participants.push({
                emcee_id: p.emcee_id,
                team_side: side.team_side,
                billed_as: p.raw_name,
              });
            }
          });
        });

        return {
          name: m.name,
          slug: "",
          match_format: m.match_format,
          vocal_format: m.vocal_format,
          day_label: m.day_label,
          tournament_id: m.tournament_id || null,
          tournament_stage: m.tournament_stage || null,
          is_promo: m.is_promo,
          is_tryout: m.is_tryout,
          status: eventStatus,
          participants,
        };
      }),
      poster_metadata: {
        alt_text: `${eventName} official event poster`,
        credit: "Official League Promotion",
        source_url: "https://facebook.com",
      },
    };

    const formData = new FormData();
    formData.set("payload_json", JSON.stringify(payload));
    if (posterFile) {
      formData.set("poster_image", posterFile);
    }

    try {
      const res = await bulkCreateEventFromPosterAction(formData);
      if (!res.ok) {
        toast.error(res.error || "Failed to save event.");
        setIsSubmitting(false);
        return;
      }

      toast.success(
        `Event "${eventName}" with ${res.data.totalBattles} battles created successfully!`
      );

      mutate("admin-events");
      mutate("admin-battles-v3");

      if (onSuccess) {
        onSuccess(res.data.parentEventId);
      }
      handleClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error saving event.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered matchups for review
  const displayedMatchups = matchups.filter((m) => {
    if (activeDayFilter === "all") return true;
    return (m.day_label || "").toLowerCase() === activeDayFilter.toLowerCase();
  });

  // Calculate resolution stats
  const totalStagedParticipants = matchups.reduce(
    (acc, m) => acc + m.sides.reduce((sAcc, s) => sAcc + s.participants.length, 0),
    0
  );
  const resolvedParticipantsCount = matchups.reduce(
    (acc, m) =>
      acc +
      m.sides.reduce(
        (sAcc, s) => sAcc + s.participants.filter((p) => p.emcee_id).length,
        0
      ),
    0
  );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        className="sm:max-w-none w-[98vw] max-w-[1920px] h-[95vh] max-h-[95vh] flex flex-col p-0 rounded-none bg-neutral-950 border border-neutral-800 text-neutral-100 shadow-2xl overflow-hidden z-[126]"
      >
        {/* Architectural Modal Header */}
        <DialogHeader className="px-5 py-3 border-b border-neutral-800 bg-neutral-900/70 shrink-0 flex flex-row items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-7 w-7 rounded-none border border-neutral-700 bg-neutral-800 flex items-center justify-center text-amber-400">
              <Sparkles size={14} />
            </div>
            <div>
              <DialogTitle className="text-xs font-semibold tracking-wide uppercase text-neutral-100 flex items-center gap-2">
                Auto-Generate Event from Poster
                <span className="text-[10px] font-mono font-normal tracking-widest text-neutral-500 uppercase px-1.5 py-0.5 border border-neutral-700 bg-neutral-900">
                  Gemini 2.5 Flash
                </span>
              </DialogTitle>
            </div>
          </div>

          {step === "review" && (
            <div className="flex items-center gap-3 pr-6">
              {/* View Mode Toggle */}
              <div className="flex items-center border border-neutral-700 bg-neutral-900 rounded-none p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode("split")}
                  className={`px-2.5 py-0.5 flex items-center gap-1.5 transition-colors ${
                    viewMode === "split"
                      ? "bg-white text-black font-semibold"
                      : "text-neutral-400 hover:text-white"
                  }`}
                  title="Split View (Poster + Form)"
                >
                  <Columns size={12} />
                  <span>Split</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("editor")}
                  className={`px-2.5 py-0.5 flex items-center gap-1.5 transition-colors ${
                    viewMode === "editor"
                      ? "bg-white text-black font-semibold"
                      : "text-neutral-400 hover:text-white"
                  }`}
                  title="Full Width Form"
                >
                  <LayoutGrid size={12} />
                  <span>Full Form</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("poster")}
                  className={`px-2.5 py-0.5 flex items-center gap-1.5 transition-colors ${
                    viewMode === "poster"
                      ? "bg-white text-black font-semibold"
                      : "text-neutral-400 hover:text-white"
                  }`}
                  title="Full Poster View"
                >
                  <Maximize2 size={12} />
                  <span>Poster</span>
                </button>
              </div>

              {/* Accuracy Badge */}
              <span
                className={`text-xs font-mono px-2 py-0.5 rounded-none border flex items-center gap-1.5 ${
                  resolvedParticipantsCount === totalStagedParticipants
                    ? "border-green-800/60 bg-green-950/30 text-green-400"
                    : "border-amber-800/60 bg-amber-950/30 text-amber-400"
                }`}
              >
                {resolvedParticipantsCount === totalStagedParticipants ? (
                  <CheckCircle2 size={12} />
                ) : (
                  <AlertCircle size={12} />
                )}
                {resolvedParticipantsCount}/{totalStagedParticipants} Resolved
              </span>
            </div>
          )}
        </DialogHeader>

        {/* Modal Body */}
        <div className="flex-1 overflow-hidden relative">
          {step === "upload" ? (
            /* STEP 1: Upload View */
            <div className="h-full flex flex-col items-center justify-center p-8 text-center max-w-xl mx-auto">
              {!posterPreviewUrl ? (
                <label className="w-full flex flex-col items-center justify-center p-12 border-2 border-dashed border-neutral-700 hover:border-neutral-500 bg-neutral-900/40 hover:bg-neutral-900/80 transition-colors cursor-pointer group">
                  <div className="h-14 w-14 rounded-none border border-neutral-700 bg-neutral-800 flex items-center justify-center text-neutral-400 group-hover:text-neutral-200 transition-colors mb-4">
                    <Upload size={24} />
                  </div>
                  <span className="text-sm font-medium text-neutral-200 mb-1">
                    Drag and drop your event poster here
                  </span>
                  <span className="text-xs text-neutral-500 mb-4">
                    Supports high-resolution PNG, JPG, or WEBP (up to 20MB)
                  </span>
                  <span className="px-4 py-2 text-xs font-semibold uppercase tracking-wider rounded-none border border-neutral-700 bg-neutral-800 text-neutral-300 group-hover:bg-neutral-700">
                    Browse File
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileSelect(file);
                    }}
                  />
                </label>
              ) : (
                <div className="w-full flex flex-col items-center">
                  <div className="relative w-80 h-[460px] border border-neutral-700 bg-neutral-900 shadow-2xl overflow-hidden mb-6">
                    <Image
                      src={posterPreviewUrl}
                      alt="Event poster preview"
                      fill
                      className="object-contain"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setPosterFile(null);
                        setPosterPreviewUrl(null);
                      }}
                      className="rounded-none border-neutral-700 hover:bg-neutral-800 text-xs"
                      disabled={isAnalyzing}
                    >
                      Change Image
                    </Button>

                    <Button
                      size="sm"
                      onClick={handleAnalyze}
                      disabled={isAnalyzing}
                      className="rounded-none bg-white text-black hover:bg-neutral-200 text-xs font-semibold px-6 h-9"
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 size={14} className="mr-2 animate-spin" />
                          Extracting Card & Battles...
                        </>
                      ) : (
                        <>
                          <Sparkles size={14} className="mr-2 text-amber-500" />
                          Analyze Poster with AI
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* STEP 2: Flattened Staging & Review View */
            <div className="h-full flex divide-x divide-neutral-800">
              {/* Left Panel: Zoomable Poster Viewer */}
              {(viewMode === "split" || viewMode === "poster") && (
                <div
                  className={`${
                    viewMode === "poster" ? "w-full" : "w-[34%] xl:w-[32%]"
                  } h-full flex flex-col bg-neutral-950 transition-all`}
                >
                  <div className="px-3 py-2 border-b border-neutral-800 bg-neutral-900/40 flex items-center justify-between text-xs text-neutral-400">
                    <span className="font-mono text-[11px] uppercase tracking-wider">
                      Poster Reference
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setZoomLevel((z) => Math.max(50, z - 25))}
                        className="p-1 border border-neutral-700 hover:bg-neutral-800 text-neutral-300"
                        title="Zoom Out"
                      >
                        <ZoomOut size={12} />
                      </button>
                      <span className="font-mono text-[10px] w-10 text-center text-neutral-400">
                        {zoomLevel}%
                      </span>
                      <button
                        type="button"
                        onClick={() => setZoomLevel((z) => Math.min(300, z + 25))}
                        className="p-1 border border-neutral-700 hover:bg-neutral-800 text-neutral-300"
                        title="Zoom In"
                      >
                        <ZoomIn size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoomLevel(100)}
                        className="p-1 border border-neutral-700 hover:bg-neutral-800 text-neutral-300 ml-1"
                        title="Reset Zoom"
                      >
                        <RotateCcw size={12} />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-black/60">
                    {posterPreviewUrl && (
                      <div
                        style={{
                          transform: `scale(${zoomLevel / 100})`,
                          transformOrigin: "top center",
                          transition: "transform 0.15s ease-out",
                        }}
                        className="relative w-[360px] h-[540px] shrink-0 border border-neutral-800 shadow-2xl bg-neutral-900"
                      >
                        <Image
                          src={posterPreviewUrl}
                          alt="Poster zoomable preview"
                          fill
                          className="object-contain"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Right Panel: Flattened, Architectural Staging Form */}
              {(viewMode === "split" || viewMode === "editor") && (
                <div
                  className={`${
                    viewMode === "editor" ? "w-full" : "w-[66%] xl:w-[68%]"
                  } h-full flex flex-col bg-neutral-950 overflow-y-auto p-5 space-y-5 transition-all`}
                >
                  {/* Flattened Top Section: Event Metadata & Schedule Bar */}
                  <div className="border border-neutral-800 bg-neutral-900/30 p-3.5 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                      <div>
                        <label className="text-neutral-500 font-mono text-[10px] uppercase block mb-1">
                          Event Title *
                        </label>
                        <input
                          type="text"
                          value={eventName}
                          onChange={(e) => setEventName(e.target.value)}
                          placeholder="e.g. Ahon 14"
                          className="w-full bg-neutral-900 border border-neutral-700 px-2.5 py-1 text-xs text-neutral-100 focus:outline-none focus:border-neutral-400"
                        />
                      </div>

                      <div>
                        <label className="text-neutral-500 font-mono text-[10px] uppercase block mb-1">
                          League
                        </label>
                        <LeagueDropdown
                          value={organizationId}
                          onValueChange={(val: string) => setOrganizationId(val)}
                          placeholder="Select league..."
                          triggerClassName="h-7 text-xs border-neutral-700 bg-neutral-900"
                        />
                      </div>

                      <div>
                        <label className="text-neutral-500 font-mono text-[10px] uppercase block mb-1">
                          Venue & City
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={venueName}
                            onChange={(e) => setVenueName(e.target.value)}
                            placeholder="Venue"
                            className="w-1/2 bg-neutral-900 border border-neutral-700 px-2 py-1 text-xs text-neutral-100 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            placeholder="City"
                            className="w-1/2 bg-neutral-900 border border-neutral-700 px-2 py-1 text-xs text-neutral-100 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-neutral-500 font-mono text-[10px] uppercase block mb-1">
                          Schedule Mode
                        </label>
                        <div className="flex items-center border border-neutral-700 bg-neutral-900 rounded-none text-xs h-7">
                          <button
                            type="button"
                            onClick={() => setIsSplit(false)}
                            className={`flex-1 h-full text-[11px] ${
                              !isSplit ? "bg-white text-black font-semibold" : "text-neutral-400 hover:text-white"
                            }`}
                          >
                            Single Day
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsSplit(true)}
                            className={`flex-1 h-full text-[11px] ${
                              isSplit ? "bg-white text-black font-semibold" : "text-neutral-400 hover:text-white"
                            }`}
                          >
                            Split Multi-Day
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Date Pill Strip */}
                    <div className="pt-2 border-t border-neutral-800/60 flex flex-wrap items-center gap-3 text-xs">
                      {!isSplit ? (
                        <div className="flex items-center gap-2">
                          <span className="text-neutral-500 font-mono text-[11px]">Event Date:</span>
                          <input
                            type="date"
                            value={singleDate}
                            onChange={(e) => setSingleDate(e.target.value)}
                            className="bg-neutral-900 border border-neutral-700 px-2 py-0.5 text-xs text-neutral-200 focus:outline-none"
                          />
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-neutral-500 font-mono text-[11px]">Days:</span>
                          {days.map((d, di) => (
                            <div key={di} className="flex items-center gap-1.5 border border-neutral-700 bg-neutral-900 px-2 py-0.5">
                              <input
                                type="text"
                                value={d.day_label}
                                onChange={(e) => {
                                  const updated = [...days];
                                  updated[di].day_label = e.target.value;
                                  setDays(updated);
                                }}
                                className="w-14 bg-transparent text-[11px] font-semibold text-neutral-200 focus:outline-none"
                              />
                              <input
                                type="date"
                                value={d.date}
                                onChange={(e) => {
                                  const updated = [...days];
                                  updated[di].date = e.target.value;
                                  setDays(updated);
                                }}
                                className="bg-transparent text-[11px] text-neutral-300 focus:outline-none"
                              />
                              {days.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => setDays(days.filter((_, i) => i !== di))}
                                  className="text-neutral-500 hover:text-red-400 text-xs ml-1"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => setDays([...days, { day_label: `Day ${days.length + 1}`, date: "" }])}
                            className="text-[11px] text-neutral-400 hover:text-white flex items-center gap-1 px-1.5 py-0.5 border border-dashed border-neutral-700"
                          >
                            <Plus size={11} /> Add Day
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Fight Card Header Bar */}
                  <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-300">
                      <Users size={14} className="text-neutral-400" />
                      <span>Fight Card ({matchups.length} Matchups)</span>
                    </div>

                    {isSplit && (
                      <div className="flex items-center gap-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setActiveDayFilter("all")}
                          className={`px-2 py-0.5 border text-xs ${
                            activeDayFilter === "all"
                              ? "border-neutral-500 bg-neutral-800 text-white font-medium"
                              : "border-neutral-700 text-neutral-400 hover:text-white"
                          }`}
                        >
                          All ({matchups.length})
                        </button>
                        {days.map((d, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setActiveDayFilter(d.day_label)}
                            className={`px-2 py-0.5 border text-xs ${
                              activeDayFilter.toLowerCase() === d.day_label.toLowerCase()
                                ? "border-neutral-500 bg-neutral-800 text-white font-medium"
                                : "border-neutral-700 text-neutral-400 hover:text-white"
                            }`}
                          >
                            {d.day_label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Streamlined, Flat Matchup Cards */}
                  <div className="space-y-3">
                    {displayedMatchups.map((m, mIdx) => (
                      <div
                        key={m.id}
                        className="border border-neutral-800 bg-neutral-900/30 hover:border-neutral-700 transition-colors p-3.5 space-y-3"
                      >
                        {/* Matchup Header Line: Number, Title, Format, Tournament, Stage, Day, Delete */}
                        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-neutral-800/80">
                          <div className="flex items-center gap-2 flex-1 min-w-[260px]">
                            <span className="font-mono text-neutral-500 font-semibold text-xs shrink-0">
                              #{mIdx + 1}
                            </span>
                            <input
                              type="text"
                              value={m.name}
                              onChange={(e) => {
                                const updated = [...matchups];
                                const targetIdx = matchups.findIndex((x) => x.id === m.id);
                                if (targetIdx !== -1) {
                                  updated[targetIdx].name = e.target.value;
                                  setMatchups(updated);
                                }
                              }}
                              className="bg-transparent border-b border-neutral-700 hover:border-neutral-500 focus:border-white font-semibold text-neutral-100 text-sm px-1 py-0.5 flex-1 focus:outline-none transition-colors"
                              placeholder="Battle Title"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                            {/* Format Selector */}
                            <select
                              value={m.match_format}
                              onChange={(e) => handleFormatChange(m.id, e.target.value)}
                              className="bg-neutral-900 border border-neutral-700 text-[11px] text-neutral-200 px-2 py-1 rounded-none focus:outline-none font-mono"
                              title="Match Format"
                            >
                              {MATCH_FORMAT_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>

                            {/* Tournament Dropdown */}
                            <div className="w-44">
                              <TournamentDropdown
                                value={m.tournament_id || ""}
                                onValueChange={(tId: string) => {
                                  const updated = [...matchups];
                                  const targetIdx = matchups.findIndex((x) => x.id === m.id);
                                  if (targetIdx !== -1) {
                                    updated[targetIdx].tournament_id = tId || null;
                                    setMatchups(updated);
                                  }
                                }}
                                placeholder="No tournament"
                                triggerClassName="h-7 text-xs border-neutral-700 bg-neutral-900"
                              />
                            </div>

                            {/* Tournament Stage Selector */}
                            {m.tournament_id && (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  list={`stage-presets-${m.id}`}
                                  value={m.tournament_stage || ""}
                                  onChange={(e) => {
                                    const updated = [...matchups];
                                    const targetIdx = matchups.findIndex((x) => x.id === m.id);
                                    if (targetIdx !== -1) {
                                      updated[targetIdx].tournament_stage = e.target.value;
                                      setMatchups(updated);
                                    }
                                  }}
                                  placeholder="Stage (e.g. Finals)"
                                  className="w-28 bg-neutral-900 border border-neutral-700 px-2 py-1 text-[11px] text-neutral-200 focus:outline-none"
                                />
                                <datalist id={`stage-presets-${m.id}`}>
                                  {TOURNAMENT_STAGE_PRESETS.map((st) => (
                                    <option key={st} value={st} />
                                  ))}
                                </datalist>
                              </div>
                            )}

                            {/* Day Selector (if split) */}
                            {isSplit && (
                              <select
                                value={m.day_label || ""}
                                onChange={(e) => {
                                  const updated = [...matchups];
                                  const targetIdx = matchups.findIndex((x) => x.id === m.id);
                                  if (targetIdx !== -1) {
                                    updated[targetIdx].day_label = e.target.value;
                                    setMatchups(updated);
                                  }
                                }}
                                className="bg-neutral-900 border border-neutral-700 text-[11px] text-neutral-300 px-2 py-1 rounded-none focus:outline-none"
                              >
                                {days.map((d, di) => (
                                  <option key={di} value={d.day_label}>
                                    {d.day_label}
                                  </option>
                                ))}
                              </select>
                            )}

                            {/* Delete Battle */}
                            <button
                              type="button"
                              onClick={() => setMatchups(matchups.filter((x) => x.id !== m.id))}
                              className="text-neutral-500 hover:text-red-400 p-1 transition-colors"
                              title="Delete battle"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        {/* Flattened Sides Grid (Accent Border Columns instead of Nested Boxes) */}
                        <div
                          className={`grid gap-4 items-start ${
                            m.sides.length === 2
                              ? "grid-cols-1 md:grid-cols-2"
                              : m.sides.length === 3
                              ? "grid-cols-1 md:grid-cols-3"
                              : "grid-cols-1 md:grid-cols-2 lg:grid-cols-4"
                          }`}
                        >
                          {m.sides.map((side, sIdx) => {
                            const accent = getSideAccent(side.team_side);
                            return (
                              <div
                                key={side.team_side}
                                className={`border-l-2 ${accent.border} pl-3 space-y-2 relative`}
                              >
                                {/* Side Header */}
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className={`font-mono font-bold uppercase tracking-wider ${accent.text}`}>
                                    {side.label}
                                  </span>

                                  {m.sides.length > 2 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveSide(m.id, sIdx)}
                                      className="text-neutral-500 hover:text-red-400 text-[10px]"
                                    >
                                      Remove Side
                                    </button>
                                  )}
                                </div>

                                {/* Participants in this Side (Flat flex rows) */}
                                <div className="space-y-1.5">
                                  {side.participants.map((p, pIdx) => (
                                    <div key={pIdx} className="space-y-0.5">
                                      <div className="flex items-center gap-1.5">
                                        <div className="flex-1">
                                          <EmceeDropdown
                                            value={p.emcee_id}
                                            onValueChange={(val: string) => {
                                              const updated = [...matchups];
                                              const targetIdx = matchups.findIndex((x) => x.id === m.id);
                                              if (targetIdx !== -1) {
                                                updated[targetIdx].sides[sIdx].participants[pIdx].emcee_id = val;
                                                setMatchups(updated);
                                              }
                                            }}
                                            placeholder="Select emcee..."
                                            triggerClassName="h-8 text-xs border-neutral-700 bg-neutral-900"
                                          />
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0 font-mono text-[10px]">
                                          {p.confidence === "high" ? (
                                            <span className="text-green-400 bg-green-950/60 px-1 py-0.5 border border-green-800">
                                              Match
                                            </span>
                                          ) : p.confidence === "medium" ? (
                                            <span className="text-amber-400 bg-amber-950/60 px-1 py-0.5 border border-amber-800">
                                              Fuzzy
                                            </span>
                                          ) : (
                                            <span className="text-red-400 bg-red-950/60 px-1 py-0.5 border border-red-800">
                                              Unmatched
                                            </span>
                                          )}

                                          {!p.emcee_id && (
                                            <Button
                                              type="button"
                                              size="sm"
                                              variant="outline"
                                              disabled={isDrafting === `${m.id}-s${sIdx}-p${pIdx}`}
                                              onClick={() =>
                                                handleQuickCreateDraft(m.id, sIdx, pIdx, p.raw_name)
                                              }
                                              className="rounded-none border-neutral-700 text-[10px] px-2 h-8 whitespace-nowrap bg-neutral-900 hover:bg-neutral-800"
                                              title="Auto-create draft emcee with this name"
                                            >
                                              {isDrafting === `${m.id}-s${sIdx}-p${pIdx}` ? (
                                                <Loader2 size={11} className="animate-spin" />
                                              ) : (
                                                <Plus size={11} className="mr-1" />
                                              )}
                                              Draft
                                            </Button>
                                          )}

                                          {side.participants.length > 1 && (
                                            <button
                                              type="button"
                                              onClick={() => handleRemoveParticipant(m.id, sIdx, pIdx)}
                                              className="text-neutral-500 hover:text-red-400 px-1 text-sm"
                                              title="Remove partner"
                                            >
                                              ×
                                            </button>
                                          )}
                                        </div>
                                      </div>

                                      <div className="text-[10px] text-neutral-500 font-mono truncate pl-1">
                                        OCR: &quot;{p.raw_name}&quot;
                                      </div>
                                    </div>
                                  ))}
                                </div>

                                {/* Minimalist Add Partner button */}
                                <button
                                  type="button"
                                  onClick={() => handleAddPartner(m.id, sIdx)}
                                  className="text-[10px] text-neutral-400 hover:text-white font-mono flex items-center gap-1 transition-colors pt-1"
                                >
                                  <UserPlus size={11} />
                                  <span>+ Add Partner</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        {/* Add Opposing Side Minimal Action */}
                        <div className="flex items-center justify-end pt-1">
                          <button
                            type="button"
                            onClick={() => handleAddSide(m.id)}
                            className="text-[11px] text-neutral-500 hover:text-neutral-300 font-mono flex items-center gap-1 transition-colors"
                          >
                            <Plus size={11} />
                            <span>+ Add Opposing Side (3-Way / Rumble)</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add Manual Matchup */}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const newId = `manual-${Date.now()}`;
                      setMatchups([
                        ...matchups,
                        {
                          id: newId,
                          name: "New Battle",
                          match_format: "1v1",
                          vocal_format: "a_cappella",
                          day_label: isSplit ? days[0]?.day_label || "Day 1" : null,
                          tournament_id: null,
                          tournament_stage: null,
                          is_promo: false,
                          is_tryout: false,
                          sides: [
                            {
                              team_side: "a",
                              label: "Side A",
                              participants: [
                                {
                                  raw_name: "Side A Emcee",
                                  emcee_id: "",
                                  emcee_name: "",
                                  confidence: "unmatched",
                                  score: 1,
                                  suggestions: [],
                                },
                              ],
                            },
                            {
                              team_side: "b",
                              label: "Side B",
                              participants: [
                                {
                                  raw_name: "Side B Emcee",
                                  emcee_id: "",
                                  emcee_name: "",
                                  confidence: "unmatched",
                                  score: 1,
                                  suggestions: [],
                                },
                              ],
                            },
                          ],
                        },
                      ]);
                    }}
                    className="w-full rounded-none border-dashed border-neutral-700 bg-neutral-900/20 hover:bg-neutral-900 text-xs text-neutral-300 py-2.5"
                  >
                    <Plus size={13} className="mr-1.5" />
                    Add Another Battle to Card
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="px-6 py-3 border-t border-neutral-800 bg-neutral-950 shrink-0 flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClose}
            disabled={isSubmitting || isAnalyzing}
            className="rounded-none text-xs text-neutral-400 hover:text-white"
          >
            Cancel
          </Button>

          {step === "review" && (
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep("upload")}
                disabled={isSubmitting}
                className="rounded-none border-neutral-700 text-xs"
              >
                Back to Upload
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={handleSubmit}
                disabled={isSubmitting || isAnalyzing}
                className="rounded-none bg-white text-black hover:bg-neutral-200 text-xs font-semibold px-5 h-9"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={13} className="mr-2 animate-spin" />
                    Saving Event & Battles...
                  </>
                ) : (
                  <>
                    Save Event & {matchups.length} Battles
                    <ArrowRight size={13} className="ml-2" />
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
