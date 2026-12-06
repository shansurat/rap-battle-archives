"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Compressor from "compressorjs";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import { createDraftEmceeAction } from "@/app/admin/emcees/actions";
import { invalidateEmceeOptionsCache } from "@/lib/utils/emcee-search";
import {
  findMatchingBattlesAction,
  getExistingEventDetailsAction,
} from "@/app/admin/events/poster-parser-actions";
import {
  analyzeUploadedPoster,
  cleanupStagedTempPaths,
  saveBulkPosterPayload,
  uploadStagedImagesToTemp,
} from "@/lib/admin/client-poster-upload";
import type {
  StagedUploadedFilesMap,
  UploadedTempFile,
} from "@/lib/admin/poster-storage";
import {
  BattleActionMode,
  EventActionMode,
  ExistingEventCandidate,
  StagedMatchup,
  StagedSide,
  StagedDayEvent,
  EventDetailsActiveTab,
  slugify,
  getStagedBattleTitle,
} from "./types";
import type { EventOrganizerValue } from "@/components/admin/fields/organization-multi-dropdown";

interface UsePosterGeneratorProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (eventId: string) => void;
}

export function usePosterGenerator({ isOpen, onClose, onSuccess }: UsePosterGeneratorProps) {
  const { mutate } = useSWRConfig();

  // Wizard state: upload vs review
  const [step, setStep] = useState<"upload" | "review">("upload");
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDrafting, setIsDrafting] = useState<string | null>(null);

  const uploadedPosterRef = useRef<{ file: File; uploaded: UploadedTempFile } | null>(null);
  const tempPathsRef = useRef<Set<string>>(new Set());
  const uploadSessionIdRef = useRef<string | null>(null);

  const getUploadSessionId = () => {
    if (!uploadSessionIdRef.current) {
      uploadSessionIdRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `session-${Date.now()}`;
    }
    return uploadSessionIdRef.current;
  };

  // Left Poster Sidebar Toggle (Docked vs Collapsed)
  const [showPosterSidebar, setShowPosterSidebar] = useState<boolean>(true);

  // Main Tabs inside work area: "poster" | "event" | "battles"
  const [activeMainTab, setActiveMainTab] = useState<"poster" | "event" | "battles">("poster");
  // Unified sub-tab under Event Details: "parent" | day index (0, 1, 2...)
  const [eventDetailsActiveTab, setEventDetailsActiveTab] =
    useState<EventDetailsActiveTab>("parent");

  // Battle switcher index
  const [activeBattleIndex, setActiveBattleIndex] = useState<number>(0);
  // Day filter for Battles tab ("all" or specific day_label)
  const [battlesDayFilter, setBattlesDayFilter] = useState<string>("all");

  // Zoom controls for pinned poster viewer
  const [zoomLevel, setZoomLevel] = useState<number>(100);

  // ================= Event Details State =================
  const [eventMode, setEventMode] = useState<EventActionMode>("create");
  const [existingEventId, setExistingEventId] = useState("");
  const [existingEventMatches, setExistingEventMatches] = useState<ExistingEventCandidate[]>([]);
  const [selectedExistingEvent, setSelectedExistingEvent] = useState<ExistingEventCandidate | null>(
    null
  );
  const [replaceEventPoster, setReplaceEventPoster] = useState(false);
  const [isCheckingMatches, setIsCheckingMatches] = useState(false);

  const [eventName, setEventName] = useState("");
  const [slug, setSlug] = useState("");
  const [isCustomSlug, setIsCustomSlug] = useState(false);

  const [organizers, setOrganizers] = useState<EventOrganizerValue[]>([]);
  const organizationId = useMemo(() => {
    const primary = organizers.find((o) => o.is_primary);
    return primary?.organization_id || organizers[0]?.organization_id || "";
  }, [organizers]);
  const [seriesId, setSeriesId] = useState("");
  const [parentEventId, setParentEventId] = useState("");
  const [year, setYear] = useState<number | "">("");
  const [eventStatus, setEventStatus] = useState<"published" | "draft" | "unlisted">("published");

  // Multi-day split state
  const [isSplit, setIsSplit] = useState(false);
  const [singleDate, setSingleDate] = useState("");
  const [days, setDays] = useState<StagedDayEvent[]>([
    { day_label: "Day 1", custom_name: "", slug: "event-day-1", date: "" },
    { day_label: "Day 2", custom_name: "", slug: "event-day-2", date: "" },
  ]);

  // Venue & Location
  const [venueName, setVenueName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("Philippines");
  const [googleMapsUrl, setGoogleMapsUrl] = useState("");

  // Description
  const [description, setDescription] = useState("");

  // Poster metadata for Event Details
  const [posterAlt, setPosterAlt] = useState("");
  const [posterCaption, setPosterCaption] = useState("");
  const [posterCredit, setPosterCredit] = useState("");
  const [posterSourceUrl, setPosterSourceUrl] = useState("");

  // Logo upload state & metadata
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [logoAlt, setLogoAlt] = useState("");
  const [logoCaption, setLogoCaption] = useState("");
  const [logoCredit, setLogoCredit] = useState("");
  const [logoSourceUrl, setLogoSourceUrl] = useState("");

  // Matchups state
  const [matchups, setMatchups] = useState<StagedMatchup[]>([]);

  // Auto-update slug when eventName changes (unless manually edited)
  useEffect(() => {
    if (!isCustomSlug && eventName) {
      setSlug(slugify(eventName));
    }
  }, [eventName, isCustomSlug]);

  // Keep activeBattleIndex in valid range
  useEffect(() => {
    if (matchups.length === 0) {
      setActiveBattleIndex(0);
    } else if (activeBattleIndex >= matchups.length) {
      setActiveBattleIndex(matchups.length - 1);
    }
  }, [matchups.length, activeBattleIndex]);

  // Clean up object URLs
  useEffect(() => {
    return () => {
      if (posterPreviewUrl && posterPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(posterPreviewUrl);
      }
      if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(logoPreviewUrl);
      }
    };
  }, [posterPreviewUrl, logoPreviewUrl]);

  // Clean up any unattached temp Storage files on modal unmount
  useEffect(() => {
    const tempPaths = tempPathsRef.current;
    return () => {
      if (tempPaths.size > 0) {
        const paths = Array.from(tempPaths);
        tempPaths.clear();
        void cleanupStagedTempPaths(paths, { keepalive: true });
      }
    };
  }, []);

  // Reset sheet state on close
  const handleClose = () => {
    if (isAnalyzing || isSubmitting) return;

    const pendingCleanup = Array.from(tempPathsRef.current);
    tempPathsRef.current.clear();
    uploadedPosterRef.current = null;
    uploadSessionIdRef.current = null;
    if (pendingCleanup.length > 0) {
      void cleanupStagedTempPaths(pendingCleanup, { keepalive: true });
    }

    setStep("upload");
    setActiveMainTab("poster");
    setEventDetailsActiveTab("parent");
    setActiveBattleIndex(0);
    setBattlesDayFilter("all");
    setShowPosterSidebar(true);

    setPosterFile(null);
    if (posterPreviewUrl && posterPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(posterPreviewUrl);
    }
    setPosterPreviewUrl(null);

    setLogoFile(null);
    if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setLogoPreviewUrl(null);

    // Revoke any staged battle poster & cover preview blob URLs
    matchups.forEach((m) => {
      if (m.cover_image_preview_url && m.cover_image_preview_url.startsWith("blob:")) {
        URL.revokeObjectURL(m.cover_image_preview_url);
      }
      (m.posters || []).forEach((p) => {
        if (p.preview_url && p.preview_url.startsWith("blob:")) {
          URL.revokeObjectURL(p.preview_url);
        }
      });
    });

    setMatchups([]);
    setEventMode("create");
    setExistingEventId("");
    setExistingEventMatches([]);
    setSelectedExistingEvent(null);
    setReplaceEventPoster(false);
    setIsCheckingMatches(false);
    setEventName("");
    setSlug("");
    setIsCustomSlug(false);
    setOrganizers([]);
    setSeriesId("");
    setParentEventId("");
    setYear("");
    setVenueName("");
    setAddress("");
    setCity("");
    setCountry("Philippines");
    setGoogleMapsUrl("");
    setDescription("");
    setPosterAlt("");
    setPosterCaption("");
    setPosterCredit("");
    setPosterSourceUrl("");
    setIsSplit(false);
    setSingleDate("");
    setDays([
      { day_label: "Day 1", custom_name: "", slug: "event-day-1", date: "" },
      { day_label: "Day 2", custom_name: "", slug: "event-day-2", date: "" },
    ]);
    onClose();
  };

  // Poster Image Selection & Compression
  const applyPosterSelection = (selectedFile: File) => {
    const previousUploaded = uploadedPosterRef.current;
    if (previousUploaded) {
      uploadedPosterRef.current = null;
      const oldPath = previousUploaded.uploaded.storagePath;
      tempPathsRef.current.delete(oldPath);
      void cleanupStagedTempPaths([oldPath]);
    }
    if (posterPreviewUrl && posterPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(posterPreviewUrl);
    }
    setPosterFile(selectedFile);
    setPosterPreviewUrl(URL.createObjectURL(selectedFile));
  };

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
        const compressedFile = new File(
          [compressedBlob],
          file.name.replace(/\.[^/.]+$/, ".webp"),
          { type: "image/webp" }
        );
        applyPosterSelection(compressedFile);
      },
      error(err) {
        console.error("Compression error:", err);
        applyPosterSelection(file);
      },
    });
  };

  // Logo Image Selection & Compression
  const handleLogoSelect = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload a valid image file.");
      return;
    }

    new Compressor(file, {
      quality: 0.9,
      maxWidth: 800,
      maxHeight: 800,
      mimeType: "image/webp",
      success(compressedBlob) {
        if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(logoPreviewUrl);
        }
        const compressedFile = new File(
          [compressedBlob],
          file.name.replace(/\.[^/.]+$/, ".webp"),
          { type: "image/webp" }
        );
        setLogoFile(compressedFile);
        setLogoPreviewUrl(URL.createObjectURL(compressedFile));
      },
      error(err) {
        console.error("Logo compression error:", err);
        setLogoFile(file);
        setLogoPreviewUrl(URL.createObjectURL(file));
      },
    });
  };

  // Run AI Vision Extraction & Fuzzy Matching
  const handleAnalyze = async () => {
    if (!posterFile) return;

    setIsAnalyzing(true);

    try {
      let stagedPoster =
        uploadedPosterRef.current?.file === posterFile
          ? uploadedPosterRef.current.uploaded
          : null;

      if (!stagedPoster) {
        const uploadedMap = await uploadStagedImagesToTemp(
          [{ key: "poster", file: posterFile }],
          { sessionId: getUploadSessionId() }
        );
        stagedPoster = uploadedMap.poster || null;
        if (!stagedPoster) {
          throw new Error("Failed to upload poster image.");
        }
        uploadedPosterRef.current = { file: posterFile, uploaded: stagedPoster };
        tempPathsRef.current.add(stagedPoster.storagePath);
      }

      const analysisData = await analyzeUploadedPoster({
        storagePath: stagedPoster.storagePath,
        mimeType: stagedPoster.contentType,
      });

      const { extraction, matchedLeague, matchedLeagues, existingEventMatches: foundEvents, resolvedMatchups } =
        analysisData;

      const matchedOrgIds = Array.from(
        new Set(
          (matchedLeagues && matchedLeagues.length > 0 ? matchedLeagues : matchedLeague ? [matchedLeague] : [])
            .map((m) => m.matched_league_id)
            .filter((id): id is string => Boolean(id))
        )
      );
      const extractedOrganizers: EventOrganizerValue[] = matchedOrgIds.map((id, idx) => ({
        organization_id: id,
        is_primary: matchedOrgIds.length === 1 && idx === 0,
        sort_order: idx,
      }));

      // Populate Event Details
      const rawName = extraction.event_name || "";
      setEventName(rawName);
      setSlug(slugify(rawName));
      setIsCustomSlug(false);

      // Handle existing event detection
      const detectedEvents = foundEvents || [];
      setExistingEventMatches(detectedEvents);
      const topHighEvent = detectedEvents.find((ev) => ev.confidence === "high") || null;

      if (topHighEvent) {
        setEventMode("link");
        setExistingEventId(topHighEvent.id);
        setSelectedExistingEvent(topHighEvent);
        setReplaceEventPoster(!topHighEvent.has_poster);
        if (Array.isArray(topHighEvent.organizers) && topHighEvent.organizers.length > 0) {
          setOrganizers(topHighEvent.organizers);
        } else if (topHighEvent.organization_id) {
          setOrganizers([
            { organization_id: topHighEvent.organization_id, is_primary: true, sort_order: 0 },
          ]);
        } else if (extractedOrganizers.length > 0) {
          setOrganizers(extractedOrganizers);
        }
        if (topHighEvent.series_id) setSeriesId(topHighEvent.series_id);
        setVenueName(topHighEvent.venue_name || extraction.venue.venue_name || "");
        setCity(topHighEvent.city || extraction.venue.city || "");
        if (topHighEvent.address) setAddress(topHighEvent.address);
        if (topHighEvent.country) setCountry(topHighEvent.country);
        if (topHighEvent.google_maps_url) setGoogleMapsUrl(topHighEvent.google_maps_url);
        if (topHighEvent.description) setDescription(topHighEvent.description);
      } else {
        setEventMode("create");
        setExistingEventId("");
        setSelectedExistingEvent(null);
        setReplaceEventPoster(false);
        setOrganizers(extractedOrganizers);
        setVenueName(extraction.venue.venue_name || "");
        setCity(extraction.venue.city || "");
      }

      // Pre-fill poster metadata
      // setPosterAlt(`${rawName} official event poster`);
      // setPosterCaption("Official event poster");
      // setPosterCredit("Official League Promotion");
      // setPosterSourceUrl("https://facebook.com");

      // Helper to match an existing child day event if linking to an existing multi-day event
      const matchExistingChildDay = (dayLabel: string, dateStr: string): string | null => {
        if (!topHighEvent?.child_events?.length) return null;
        const cleanLabel = dayLabel.toLowerCase().trim();
        const byDate = dateStr
          ? topHighEvent.child_events.find((c) => c.date === dateStr)
          : undefined;
        if (byDate) return byDate.id;
        const byName = topHighEvent.child_events.find(
          (c) =>
            c.event_name.toLowerCase().includes(cleanLabel) ||
            c.slug.toLowerCase().includes(slugify(dayLabel))
        );
        return byName ? byName.id : null;
      };

      // Handle Dates & Split configuration
      if (extraction.is_multi_day && extraction.dates.length > 1) {
        setIsSplit(true);
        const splitDays: StagedDayEvent[] = extraction.dates.map((d, i) => {
          const dayLabel = d.day_label || `Day ${i + 1}`;
          const childName = `${rawName} (${dayLabel})`;
          return {
            day_label: dayLabel,
            existing_event_id: matchExistingChildDay(dayLabel, d.date_str || ""),
            custom_name: "",
            slug: slugify(childName),
            date: d.date_str || "",
            venue_name: "",
            address: "",
            city: "",
            country: "Philippines",
            google_maps_url: "",
            logo_preview_url: null,
            poster_preview_url: null,
          };
        });
        setDays(splitDays);
        if (splitDays[0]?.date) {
          const parsedYear = new Date(splitDays[0].date).getFullYear();
          if (!Number.isNaN(parsedYear)) setYear(parsedYear);
        }
      } else {
        setIsSplit(false);
        const singleDateStr = extraction.dates[0]?.date_str || topHighEvent?.date || "";
        setSingleDate(singleDateStr);
        setDays([
          {
            day_label: "Day 1",
            custom_name: "",
            slug: slugify(`${rawName} (Day 1)`),
            date: singleDateStr,
            venue_name: "",
            address: "",
            city: "",
            country: "Philippines",
            google_maps_url: "",
            logo_preview_url: null,
            poster_preview_url: null,
          },
          {
            day_label: "Day 2",
            custom_name: "",
            slug: slugify(`${rawName} (Day 2)`),
            date: "",
            venue_name: "",
            address: "",
            city: "",
            country: "Philippines",
            google_maps_url: "",
            logo_preview_url: null,
            poster_preview_url: null,
          },
        ]);
        if (singleDateStr) {
          const parsedYear = new Date(singleDateStr).getFullYear();
          if (!Number.isNaN(parsedYear)) setYear(parsedYear);
        } else if (topHighEvent?.year) {
          setYear(topHighEvent.year);
        }
      }

      // Populate Matchups with smart reconciliation defaults
      const usedLinkedIds = new Set<string>();
      const staged: StagedMatchup[] = resolvedMatchups.map((m) => {
        const candidates = m.existing_candidates || [];
        const topHighBattle = candidates.find(
          (c) => c.confidence === "high" && !usedLinkedIds.has(c.id)
        );

        let action_mode: BattleActionMode = "create";
        let existing_battle_id: string | null = null;
        let reassign_event = true;

        if (topHighBattle) {
          action_mode = "link";
          existing_battle_id = topHighBattle.id;
          usedLinkedIds.add(topHighBattle.id);
          // Protect battles already belonging to a different event from being moved accidentally
          reassign_event =
            !topHighBattle.event_id || topHighBattle.match_reason === "same_event";
        }

        return {
          id: m.temp_id,
          name: "", // Leave override empty by default
          slug: slugify(m.name),
          status: "published",
          match_format: m.match_format,
          vocal_format: m.vocal_format,
          primary_language: "Tagalog",
          day_label: m.day_label || (extraction.is_multi_day ? "Day 1" : null),
          division_id: null,
          tournament_id: m.tournament_id || null,
          tournament_stage: m.tournament_stage || null,
          host_id: null,
          guest_host_name: null,
          winner: null,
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
          action_mode,
          existing_battle_id,
          existing_candidates: candidates,
          reassign_event,
        };
      });

      setMatchups(staged);
      setActiveBattleIndex(0);
      setBattlesDayFilter("all");
      setStep("review");
      setActiveMainTab("battles");
      setShowPosterSidebar(true);

      const autoLinkedCount = staged.filter((b) => b.action_mode === "link").length;
      const summaryParts = [
        `${staged.length} battles`,
        `${analysisData.stats.matchedParticipants} emcees resolved`,
      ];
      if (topHighEvent) {
        summaryParts.push(`matched existing event "${topHighEvent.event_name}"`);
      }
      if (autoLinkedCount > 0) {
        summaryParts.push(`${autoLinkedCount} existing battle${autoLinkedCount > 1 ? "s" : ""} auto-linked`);
      }
      toast.success(`Poster analyzed! ${summaryParts.join(" • ")}.`);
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

          return { ...m, sides: updatedSides };
        })
      );

      invalidateEmceeOptionsCache(mutate);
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
  const handleRemoveParticipant = (
    matchupId: string,
    sideIndex: number,
    participantIndex: number
  ) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== matchupId) return m;
        const updatedSides = [...m.sides];
        const targetSide = { ...updatedSides[sideIndex] };
        if (targetSide.participants.length <= 1) {
          toast.error("A side must have at least one participant. Remove the entire side instead.");
          return m;
        }
        targetSide.participants = targetSide.participants.filter(
          (_, i) => i !== participantIndex
        );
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
        const updatedFormat =
          updatedSides.length === 2 ? "1v1" : updatedSides.length === 3 ? "3way" : "royal_rumble";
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

  // Add new battle to card
  const handleAddNewBattle = () => {
    const newId = `manual-${Date.now()}`;
    const newBattle: StagedMatchup = {
      id: newId,
      name: "",
      slug: "new-battle",
      status: "published",
      match_format: "1v1",
      vocal_format: "a_cappella",
      primary_language: "Tagalog",
      day_label: isSplit
        ? battlesDayFilter !== "all"
          ? battlesDayFilter
          : days[0]?.day_label || "Day 1"
        : null,
      division_id: null,
      tournament_id: null,
      tournament_stage: null,
      host_id: null,
      guest_host_name: null,
      winner: null,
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
      action_mode: "create",
      existing_battle_id: null,
      existing_candidates: [],
      reassign_event: true,
    };

    setMatchups([...matchups, newBattle]);
    setActiveBattleIndex(matchups.length);
  };

  // Delete battle from card
  const handleDeleteBattle = (battleId: string) => {
    const updated = matchups.filter((x) => x.id !== battleId);
    setMatchups(updated);
    if (activeBattleIndex >= updated.length) {
      setActiveBattleIndex(Math.max(0, updated.length - 1));
    }
  };

  // Convert single event to multi-day schedule
  const handleSplitIntoMultiDay = () => {
    setIsSplit(true);
    const day1Name = `${eventName || "Event"} (Day 1)`;
    const day2Name = `${eventName || "Event"} (Day 2)`;
    const initialDays: StagedDayEvent[] = [
      {
        day_label: "Day 1",
        custom_name: "",
        slug: slugify(day1Name),
        date: singleDate || "",
        venue_name: "",
        address: "",
        city: "",
        country: "Philippines",
        google_maps_url: "",
      },
      {
        day_label: "Day 2",
        custom_name: "",
        slug: slugify(day2Name),
        date: "",
        venue_name: "",
        address: "",
        city: "",
        country: "Philippines",
        google_maps_url: "",
      },
    ];
    setDays(initialDays);
    setEventDetailsActiveTab(1); // focus on Day 2 to set date
    setMatchups((prev) =>
      prev.map((m) => ({
        ...m,
        day_label: m.day_label || "Day 1",
      }))
    );
    toast.success("Converted to multi-day schedule with Day 1 & Day 2.");
  };

  // Convert multi-day event back to single-day event
  const handleConvertToSingleDay = () => {
    setIsSplit(false);
    if (days[0]?.date && !singleDate) {
      setSingleDate(days[0].date);
    }
    setEventDetailsActiveTab("parent");
    setMatchups((prev) =>
      prev.map((m) => ({
        ...m,
        day_label: null,
      }))
    );
    setBattlesDayFilter("all");
    toast.success("Reverted to single-day event.");
  };

  // Add new day to multi-day schedule
  const handleAddDay = () => {
    const nextNum = days.length + 1;
    const dayLabel = `Day ${nextNum}`;
    const childName = `${eventName || "Event"} (${dayLabel})`;
    const newDay: StagedDayEvent = {
      day_label: dayLabel,
      custom_name: "",
      slug: slugify(childName),
      date: "",
      venue_name: "",
      address: "",
      city: "",
      country: "Philippines",
      google_maps_url: "",
      status: eventStatus,
    };
    const newDays = [...days, newDay];
    setDays(newDays);
    setEventDetailsActiveTab(newDays.length - 1);
  };

  // Remove day from multi-day schedule
  const handleRemoveDay = (dayIndex: number) => {
    if (days.length <= 1) {
      handleConvertToSingleDay();
      return;
    }
    const removedDayLabel = days[dayIndex].day_label;
    const updatedDays = days.filter((_, i) => i !== dayIndex);
    setDays(updatedDays);

    const fallbackDay = updatedDays[0]?.day_label || "Day 1";
    setMatchups((prev) =>
      prev.map((m) =>
        (m.day_label || "").toLowerCase() === removedDayLabel.toLowerCase()
          ? { ...m, day_label: fallbackDay }
          : m
      )
    );

    setEventDetailsActiveTab((prev) => {
      if (typeof prev === "number") {
        if (prev === dayIndex) return Math.max(0, dayIndex - 1);
        if (prev > dayIndex) return prev - 1;
        return prev;
      }
      return "parent";
    });
    toast.success(`Removed ${removedDayLabel}.`);
  };

  // ================= Reconciliation Handlers =================
  const applyExistingEventData = (ev: ExistingEventCandidate) => {
    setEventMode("link");
    setExistingEventId(ev.id);
    setSelectedExistingEvent(ev);
    setReplaceEventPoster(!ev.has_poster);
    if (ev.event_name) setEventName(ev.event_name);
    if (ev.slug) {
      setSlug(ev.slug);
      setIsCustomSlug(true);
    }
    if (Array.isArray(ev.organizers) && ev.organizers.length > 0) {
      setOrganizers(ev.organizers);
    } else if (ev.organization_id) {
      setOrganizers([{ organization_id: ev.organization_id, is_primary: true, sort_order: 0 }]);
    }
    if (ev.series_id) setSeriesId(ev.series_id);
    if (ev.venue_name && !venueName) setVenueName(ev.venue_name);
    if (ev.city && !city) setCity(ev.city);
    if (ev.address && !address) setAddress(ev.address);
    if (ev.country) setCountry(ev.country);
    if (ev.google_maps_url && !googleMapsUrl) setGoogleMapsUrl(ev.google_maps_url);
    if (ev.description && !description) setDescription(ev.description);
    if (ev.date && !singleDate) setSingleDate(ev.date);
    if (ev.year && !year) setYear(ev.year);

    // Also match child day events if multi-day
    if (ev.child_events && ev.child_events.length > 0) {
      setDays((prev) =>
        prev.map((d) => {
          const cleanLabel = d.day_label.toLowerCase().trim();
          const byDate = d.date ? ev.child_events?.find((c) => c.date === d.date) : undefined;
          const byName = ev.child_events?.find(
            (c) =>
              c.event_name.toLowerCase().includes(cleanLabel) ||
              c.slug.toLowerCase().includes(slugify(d.day_label))
          );
          const matchedChild = byDate || byName;
          return {
            ...d,
            existing_event_id: matchedChild ? matchedChild.id : d.existing_event_id || null,
          };
        })
      );
    }
  };

  const handleSelectExistingEvent = async (eventId: string) => {
    if (!eventId) {
      setExistingEventId("");
      setSelectedExistingEvent(null);
      return;
    }

    const fromCache = existingEventMatches.find((e) => e.id === eventId);
    if (fromCache) {
      applyExistingEventData(fromCache);
      return;
    }

    setExistingEventId(eventId);
    const res = await getExistingEventDetailsAction(eventId);
    if (res.ok) {
      applyExistingEventData(res.data);
    } else {
      toast.error(res.error || "Failed to load selected event details.");
    }
  };

  const handleSwitchEventMode = (mode: EventActionMode) => {
    setEventMode(mode);
    if (mode === "link") {
      if (!existingEventId && existingEventMatches.length > 0) {
        applyExistingEventData(existingEventMatches[0]);
      }
    } else {
      setIsCustomSlug(false);
    }
  };

  const handleSetBattleActionMode = (battleId: string, mode: BattleActionMode) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== battleId) return m;
        if (mode === "link") {
          const defaultCandidate =
            m.existing_candidates.find((c) => c.id === m.existing_battle_id) ||
            m.existing_candidates[0] ||
            null;
          const reassign = defaultCandidate
            ? !defaultCandidate.event_id || defaultCandidate.match_reason === "same_event"
            : true;
          return {
            ...m,
            action_mode: "link",
            existing_battle_id: defaultCandidate?.id || null,
            reassign_event: reassign,
          };
        }
        return { ...m, action_mode: mode };
      })
    );
  };

  const handleSelectExistingBattleCandidate = (battleId: string, candidateId: string) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== battleId) return m;
        const cand = m.existing_candidates.find((c) => c.id === candidateId) || null;
        return {
          ...m,
          action_mode: "link",
          existing_battle_id: candidateId || null,
          reassign_event: cand ? !cand.event_id || cand.match_reason === "same_event" : true,
        };
      })
    );
  };

  const handleToggleBattleReassignEvent = (battleId: string, reassign: boolean) => {
    setMatchups((prev) =>
      prev.map((m) => (m.id === battleId ? { ...m, reassign_event: reassign } : m))
    );
  };

  const handleBulkLinkHighConfidence = () => {
    const usedIds = new Set<string>();
    let linkedCount = 0;

    setMatchups((prev) =>
      prev.map((m) => {
        const highCand = m.existing_candidates.find(
          (c) => c.confidence === "high" && !usedIds.has(c.id)
        );
        if (!highCand) return m;
        usedIds.add(highCand.id);
        linkedCount++;
        return {
          ...m,
          action_mode: "link",
          existing_battle_id: highCand.id,
          reassign_event: !highCand.event_id || highCand.match_reason === "same_event",
        };
      })
    );

    if (linkedCount > 0) {
      toast.success(`Linked ${linkedCount} high-confidence existing battle${linkedCount > 1 ? "s" : ""}.`);
    }
  };

  const handleBulkCreateAll = () => {
    setMatchups((prev) =>
      prev.map((m) => ({
        ...m,
        action_mode: "create",
      }))
    );
    toast.success("All battles set to Create New.");
  };

  const handleRecheckBattleMatches = async (battleId: string, overrideMatchup?: StagedMatchup) => {
    const target = overrideMatchup || matchups.find((m) => m.id === battleId);
    if (!target) return;

    const sideEmceeIds = target.sides.map((s) =>
      s.participants.map((p) => p.emcee_id).filter(Boolean)
    );
    const allParticipantsResolved = target.sides.every(
      (s) => s.participants.length > 0 && s.participants.every((p) => Boolean(p.emcee_id))
    );
    const title = target.name?.trim() || getStagedBattleTitle(target);
    const candidateSlug = target.slug || slugify(title);

    if (!allParticipantsResolved && !candidateSlug) return;

    const matchedEventIds: string[] = [];
    if (selectedExistingEvent) {
      matchedEventIds.push(selectedExistingEvent.id);
      for (const child of selectedExistingEvent.child_events || []) {
        matchedEventIds.push(child.id);
      }
    }

    setIsCheckingMatches(true);
    try {
      const res = await findMatchingBattlesAction({
        sideEmceeIds,
        allParticipantsResolved,
        candidateSlug,
        matchedEventIds,
        posterYear: year ? Number(year) : null,
        matchedLeagueId: organizationId || null,
        matchedLeagueIds: organizers.map((o) => o.organization_id),
      });

      if (res.ok) {
        setMatchups((prev) =>
          prev.map((m) => {
            if (m.id !== battleId) return m;
            const candidates = res.candidates;
            const currentStillValid =
              m.existing_battle_id && candidates.some((c) => c.id === m.existing_battle_id);

            // If user was on create and a high-confidence match just appeared, surface it cleanly
            if (m.action_mode === "link" && !currentStillValid) {
              const first = candidates[0] || null;
              return {
                ...m,
                existing_candidates: candidates,
                existing_battle_id: first?.id || null,
                action_mode: first ? "link" : "create",
              };
            }

            return {
              ...m,
              existing_candidates: candidates,
            };
          })
        );
      }
    } finally {
      setIsCheckingMatches(false);
    }
  };

  // Submit and Bulk Persist to Database
  const handleSubmit = async () => {
    if (eventMode === "create" && !eventName.trim()) {
      toast.error("Please enter an event name in Event Details.");
      setActiveMainTab("event");
      return;
    }

    if (eventMode === "link" && !existingEventId) {
      toast.error("Please select an existing event to link in Event Details.");
      setActiveMainTab("event");
      return;
    }

    if (matchups.length === 0 && eventMode === "create") {
      toast.error("Please ensure at least one battle is staged.");
      return;
    }

    // Check for accidental duplicate link targets across staged battles + validate staged battle posters
    const linkedBattleIds = new Set<string>();
    for (let idx = 0; idx < matchups.length; idx++) {
      const m = matchups[idx];
      if (m.action_mode === "skip") continue;

      if (m.action_mode === "link") {
        if (!m.existing_battle_id) {
          toast.error(`Please select an existing battle to link for "${getStagedBattleTitle(m)}".`);
          setActiveMainTab("battles");
          setActiveBattleIndex(idx);
          return;
        }
        if (linkedBattleIds.has(m.existing_battle_id)) {
          toast.error(
            `Two staged battles are linked to the same existing battle ("${getStagedBattleTitle(m)}"). Please skip or switch one.`
          );
          setActiveMainTab("battles");
          setActiveBattleIndex(idx);
          return;
        }
        linkedBattleIds.add(m.existing_battle_id);
      }

      const battlePosters = m.posters || [];
      for (let pIdx = 0; pIdx < battlePosters.length; pIdx++) {
        const bp = battlePosters[pIdx];
        if (!bp.credit?.trim() || !bp.source_url?.trim()) {
          toast.error(
            `Battle "${getStagedBattleTitle(m)}" poster #${pIdx + 1} requires Credit and Source URL.`
          );
          setActiveMainTab("battles");
          setBattlesDayFilter("all");
          setActiveBattleIndex(idx);
          return;
        }
      }
    }

    setIsSubmitting(true);

    const payload = {
      event: {
        mode: eventMode,
        existing_event_id: eventMode === "link" ? existingEventId : null,
        replace_poster: eventMode === "link" ? replaceEventPoster : true,
        name: eventName.trim() || selectedExistingEvent?.event_name || "",
        slug: slug.trim() || slugify(eventName),
        organization_id: organizationId || null,
        organizers,
        series_id: seriesId || null,
        parent_event_id: parentEventId || null,
        year: year ? Number(year) : null,
        venue_name: venueName.trim() || null,
        address: address.trim() || null,
        google_maps_url: googleMapsUrl.trim() || null,
        city: city.trim() || null,
        country: country.trim() || "Philippines",
        description: description.trim() || null,
        status: eventStatus,
      },
      split_config: {
        is_split: isSplit,
        days: days
          .filter((d) => d.date.trim() || d.existing_event_id)
          .map((d) => ({
            day_label: d.day_label,
            existing_event_id: d.existing_event_id || null,
            custom_name: d.custom_name?.trim() || `${eventName} (${d.day_label})`,
            slug: d.slug?.trim() || slugify(`${eventName} (${d.day_label})`),
            date: d.date,
            year: d.year
              ? Number(d.year)
              : d.date
                ? new Date(d.date).getFullYear()
                : year
                  ? Number(year)
                  : null,
            venue_name: d.venue_name?.trim() || null,
            address: d.address?.trim() || null,
            city: d.city?.trim() || null,
            country: d.country?.trim() || "Philippines",
            google_maps_url: d.google_maps_url?.trim() || null,
            description: d.description?.trim() || null,
            status: d.status || eventStatus,
          })),
        single_date: singleDate || null,
      },
      battles: matchups.map((m, i) => {
        const participants: Array<{
          emcee_id: string | null;
          guest_name?: string | null;
          team_side: string;
          billed_as?: string;
          representing_organization_id?: string | null;
          is_unofficial?: boolean;
        }> = [];

        m.sides.forEach((side) => {
          side.participants.forEach((p) => {
            if (p.emcee_id) {
              participants.push({
                emcee_id: p.emcee_id,
                guest_name: null,
                team_side: side.team_side,
                billed_as: p.billed_as || p.raw_name,
                representing_organization_id: p.representing_organization_id || null,
                is_unofficial: Boolean(p.is_unofficial),
              });
            } else if (p.is_guest && (p.guest_name?.trim() || p.billed_as?.trim())) {
              const gName = (p.guest_name || p.billed_as || "").trim();
              participants.push({
                emcee_id: null,
                guest_name: gName,
                team_side: side.team_side,
                billed_as: p.billed_as?.trim() || gName,
                representing_organization_id: p.representing_organization_id || null,
                is_unofficial: p.is_unofficial ?? true,
              });
            }
          });
        });

        const battleTitle = m.name?.trim() || getStagedBattleTitle(m);

        return {
          action_mode: m.action_mode || "create",
          existing_battle_id: m.action_mode === "link" ? m.existing_battle_id : null,
          reassign_event: m.reassign_event,
          name: battleTitle,
          slug: m.slug || slugify(battleTitle),
          match_format: m.match_format,
          vocal_format: m.vocal_format,
          primary_language: m.primary_language || "Tagalog",
          day_label: m.day_label,
          division_id: m.division_id || null,
          tournament_id: m.tournament_id || null,
          tournament_stage: m.tournament_stage || null,
          is_promo: m.is_promo,
          is_tryout: m.is_tryout,
          host_id: m.host_id || null,
          guest_host_name: m.guest_host_name || null,
          winner: m.winner || null,
          status: m.status || eventStatus,
          cover_image_alt: m.cover_image_alt?.trim() || null,
          cover_image_caption: m.cover_image_caption?.trim() || null,
          cover_image_credit: m.cover_image_credit?.trim() || null,
          cover_image_source_url: m.cover_image_source_url?.trim() || null,
          posters: (m.posters || []).map((p, pIdx) => ({
            file_key: `battle_${i}_poster_${pIdx}`,
            is_main: Boolean(p.is_main),
            sort_order: pIdx,
            alt_text: p.alt_text?.trim() || null,
            caption: p.caption?.trim() || null,
            credit: p.credit?.trim() || null,
            source_url: p.source_url?.trim() || null,
          })),
          participants,
        };
      }),
      poster_metadata: {
        alt_text: posterAlt.trim() || undefined,
        caption: posterCaption.trim() || undefined,
        credit: posterCredit.trim() || "Official League Promotion",
        source_url: posterSourceUrl.trim() || "https://facebook.com",
      },
      logo_metadata: logoFile
        ? {
            alt_text: logoAlt.trim() || undefined,
            caption: logoCaption.trim() || undefined,
            credit: logoCredit.trim() || "Official League Promotion",
            source_url: logoSourceUrl.trim() || "https://facebook.com",
          }
        : undefined,
    };

    try {
      const sessionId = getUploadSessionId();
      const uploadQueue: Array<{ key: string; file: File }> = [];
      const uploadedFiles: StagedUploadedFilesMap = {
        battleCovers: {},
        battlePosters: {},
      };

      if (posterFile) {
        if (uploadedPosterRef.current?.file === posterFile) {
          uploadedFiles.poster = uploadedPosterRef.current.uploaded;
        } else {
          uploadQueue.push({ key: "poster", file: posterFile });
        }
      }

      if (logoFile) {
        uploadQueue.push({ key: "logo", file: logoFile });
      }

      matchups.forEach((m, i) => {
        if (m.action_mode === "skip") return;
        if (m.cover_image_file && m.action_mode !== "link") {
          uploadQueue.push({ key: `battle_cover_${i}`, file: m.cover_image_file });
        }
        (m.posters || []).forEach((p, pIdx) => {
          if (p.file) {
            uploadQueue.push({ key: `battle_${i}_poster_${pIdx}`, file: p.file });
          }
        });
      });

      if (uploadQueue.length > 0) {
        const uploadedMap = await uploadStagedImagesToTemp(uploadQueue, { sessionId });
        for (const uploaded of Object.values(uploadedMap)) {
          tempPathsRef.current.add(uploaded.storagePath);
        }

        if (uploadedMap.poster) {
          uploadedFiles.poster = uploadedMap.poster;
          if (posterFile) {
            uploadedPosterRef.current = { file: posterFile, uploaded: uploadedMap.poster };
          }
        }
        if (uploadedMap.logo) {
          uploadedFiles.logo = uploadedMap.logo;
        }
        matchups.forEach((m, i) => {
          const coverKey = `battle_cover_${i}`;
          if (uploadedMap[coverKey] && uploadedFiles.battleCovers) {
            uploadedFiles.battleCovers[String(i)] = uploadedMap[coverKey];
          }
          (m.posters || []).forEach((_, pIdx) => {
            const pKey = `battle_${i}_poster_${pIdx}`;
            if (uploadedMap[pKey] && uploadedFiles.battlePosters) {
              uploadedFiles.battlePosters[pKey] = uploadedMap[pKey];
            }
          });
        });
      }

      const saveResult = await saveBulkPosterPayload({
        payload,
        uploadedFiles,
      });

      tempPathsRef.current.clear();
      uploadedPosterRef.current = null;
      uploadSessionIdRef.current = null;

      const { eventAction, createdBattles, linkedBattles, skippedBattles } = saveResult;
      const parts: string[] = [];
      if (createdBattles > 0) parts.push(`${createdBattles} created`);
      if (linkedBattles > 0) parts.push(`${linkedBattles} linked`);
      if (skippedBattles > 0) parts.push(`${skippedBattles} skipped`);

      const displayEventName = eventName.trim() || selectedExistingEvent?.event_name || "Event";
      toast.success(
        `Event "${displayEventName}" ${eventAction === "linked" ? "updated" : "created"}${parts.length > 0 ? ` (${parts.join(", ")})` : ""}!`
      );

      mutate("admin-events");
      mutate("admin-battles-v5");
      mutate("dropdown-league-options");
      mutate("admin-organizations");

      if (onSuccess) {
        onSuccess(saveResult.parentEventId);
      }
      handleClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error saving event.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Resolution & reconciliation metrics (exclude linked/skipped battles from unresolved participant warnings)
  const totalStagedParticipants = useMemo(() => {
    return matchups.reduce((acc, m) => {
      if (m.action_mode !== "create") return acc;
      return acc + m.sides.reduce((sAcc, s) => sAcc + s.participants.length, 0);
    }, 0);
  }, [matchups]);

  const resolvedParticipantsCount = useMemo(() => {
    return matchups.reduce((acc, m) => {
      if (m.action_mode !== "create") return acc;
      return (
        acc +
        m.sides.reduce(
          (sAcc, s) =>
            sAcc +
            s.participants.filter(
              (p) => Boolean(p.emcee_id) || Boolean(p.is_guest && (p.guest_name?.trim() || p.billed_as?.trim()))
            ).length,
          0
        )
      );
    }, 0);
  }, [matchups]);

  const newBattlesCount = useMemo(
    () => matchups.filter((m) => m.action_mode === "create").length,
    [matchups]
  );
  const linkedBattlesCount = useMemo(
    () => matchups.filter((m) => m.action_mode === "link").length,
    [matchups]
  );
  const skippedBattlesCount = useMemo(
    () => matchups.filter((m) => m.action_mode === "skip").length,
    [matchups]
  );
  const detectedExistingBattlesCount = useMemo(
    () => matchups.filter((m) => m.existing_candidates.length > 0).length,
    [matchups]
  );
  const highConfidenceMatchCount = useMemo(
    () =>
      matchups.filter((m) => m.existing_candidates.some((c) => c.confidence === "high")).length,
    [matchups]
  );

  // Filtered matchups for Battles tab
  const displayedMatchups = useMemo(() => {
    if (!isSplit || battlesDayFilter === "all") return matchups;
    return matchups.filter(
      (m) => (m.day_label || "").toLowerCase() === battlesDayFilter.toLowerCase()
    );
  }, [matchups, isSplit, battlesDayFilter]);

  const activeBattle = matchups[activeBattleIndex] || null;

  const currentFilteredIndex = useMemo(() => {
    if (!activeBattle) return 0;
    const idx = displayedMatchups.findIndex((m) => m.id === activeBattle.id);
    return idx !== -1 ? idx : 0;
  }, [displayedMatchups, activeBattle]);

  // Stepper navigation
  const onNextBattle = () => {
    if (currentFilteredIndex < displayedMatchups.length - 1) {
      const nextBattle = displayedMatchups[currentFilteredIndex + 1];
      const globalIdx = matchups.findIndex((m) => m.id === nextBattle.id);
      if (globalIdx !== -1) setActiveBattleIndex(globalIdx);
    }
  };

  const onPrevBattle = () => {
    if (currentFilteredIndex > 0) {
      const prevBattle = displayedMatchups[currentFilteredIndex - 1];
      const globalIdx = matchups.findIndex((m) => m.id === prevBattle.id);
      if (globalIdx !== -1) setActiveBattleIndex(globalIdx);
    }
  };

  const onSelectBattle = (battleId: string) => {
    const idx = matchups.findIndex((m) => m.id === battleId);
    if (idx !== -1) setActiveBattleIndex(idx);
  };

  const onFilterDay = (day: string) => {
    setBattlesDayFilter(day);
    const filtered =
      day === "all"
        ? matchups
        : matchups.filter((m) => (m.day_label || "").toLowerCase() === day.toLowerCase());
    if (filtered.length > 0) {
      const newGlobalIdx = matchups.findIndex((m) => m.id === filtered[0].id);
      if (newGlobalIdx !== -1) setActiveBattleIndex(newGlobalIdx);
    }
  };

  return {
    step,
    setStep,
    posterFile,
    setPosterFile,
    posterPreviewUrl,
    setPosterPreviewUrl,
    isAnalyzing,
    isSubmitting,
    isDrafting,
    isCheckingMatches,
    showPosterSidebar,
    setShowPosterSidebar,
    zoomLevel,
    setZoomLevel,
    activeMainTab,
    setActiveMainTab,
    eventDetailsActiveTab,
    setEventDetailsActiveTab,
    activeBattleIndex,
    setActiveBattleIndex,
    battlesDayFilter,
    setBattlesDayFilter,
    eventMode,
    existingEventId,
    existingEventMatches,
    selectedExistingEvent,
    replaceEventPoster,
    setReplaceEventPoster,
    eventName,
    setEventName,
    slug,
    setSlug,
    isCustomSlug,
    setIsCustomSlug,
    organizationId,
    organizers,
    setOrganizers,
    seriesId,
    setSeriesId,
    parentEventId,
    setParentEventId,
    year,
    setYear,
    eventStatus,
    setEventStatus,
    isSplit,
    setIsSplit,
    singleDate,
    setSingleDate,
    days,
    setDays,
    venueName,
    setVenueName,
    address,
    setAddress,
    city,
    setCity,
    country,
    setCountry,
    googleMapsUrl,
    setGoogleMapsUrl,
    description,
    setDescription,
    posterAlt,
    setPosterAlt,
    posterCaption,
    setPosterCaption,
    posterCredit,
    setPosterCredit,
    posterSourceUrl,
    setPosterSourceUrl,
    logoFile,
    setLogoFile,
    logoPreviewUrl,
    setLogoPreviewUrl,
    logoAlt,
    setLogoAlt,
    logoCaption,
    setLogoCaption,
    logoCredit,
    setLogoCredit,
    logoSourceUrl,
    setLogoSourceUrl,
    matchups,
    setMatchups,
    totalStagedParticipants,
    resolvedParticipantsCount,
    newBattlesCount,
    linkedBattlesCount,
    skippedBattlesCount,
    detectedExistingBattlesCount,
    highConfidenceMatchCount,
    displayedMatchups,
    activeBattle,
    currentFilteredIndex,
    handleClose,
    handleFileSelect,
    handleLogoSelect,
    handleAnalyze,
    handleQuickCreateDraft,
    handleAddPartner,
    handleRemoveParticipant,
    handleAddSide,
    handleRemoveSide,
    handleFormatChange,
    handleAddNewBattle,
    handleDeleteBattle,
    handleSplitIntoMultiDay,
    handleConvertToSingleDay,
    handleAddDay,
    handleRemoveDay,
    handleSelectExistingEvent,
    handleSwitchEventMode,
    handleSetBattleActionMode,
    handleSelectExistingBattleCandidate,
    handleToggleBattleReassignEvent,
    handleBulkLinkHighConfidence,
    handleBulkCreateAll,
    handleRecheckBattleMatches,
    handleSubmit,
    onNextBattle,
    onPrevBattle,
    onSelectBattle,
    onFilterDay,
  };
}
