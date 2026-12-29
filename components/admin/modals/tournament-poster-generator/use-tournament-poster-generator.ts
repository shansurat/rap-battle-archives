"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Compressor from "compressorjs";
import { IMAGE_UPLOAD_PRESETS } from "@/lib/images/upload-presets";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import { createDraftEmceeAction } from "@/app/admin/emcees/actions";
import { invalidateEmceeOptionsCache } from "@/lib/utils/emcee-search";
import { findMatchingBattlesAction } from "@/app/admin/events/poster-parser-actions";
import { getExistingTournamentDetailsAction } from "@/app/admin/tournaments/poster-parser-actions";
import {
  analyzeUploadedTournamentPoster,
  cleanupStagedTempPaths,
  saveBulkTournamentPosterPayload,
  uploadStagedImagesToTemp,
} from "@/lib/admin/client-poster-upload";
import type {
  StagedUploadedFilesMap,
  UploadedTempFile,
} from "@/lib/admin/poster-storage";
import type { BulkCreateTournamentPosterPayload } from "@/lib/admin/tournament-poster-service";
import {
  type BattleActionMode,
  type StagedMatchup,
  type StagedSide,
  slugify,
  getStagedBattleTitle,
} from "../poster-generator/types";
import type {
  ExistingTournamentCandidate,
  StagedTournamentMatchup,
  StagedTournamentPlacement,
  TournamentActionMode,
} from "./types";

interface UseTournamentPosterGeneratorProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (tournamentId: string) => void;
}

function compressImageToWebp(
  file: File,
  options: Compressor.Options
): Promise<File> {
  return new Promise((resolve) => {
    new Compressor(file, {
      ...options,
      mimeType: "image/webp",
      success(result) {
        const compressed = new File(
          [result],
          file.name.replace(/\.[^/.]+$/, "") + ".webp",
          { type: "image/webp" }
        );
        resolve(compressed);
      },
      error() {
        resolve(file);
      },
    });
  });
}

export function useTournamentPosterGenerator({
  isOpen,
  onClose,
  onSuccess,
}: UseTournamentPosterGeneratorProps) {
  const { mutate } = useSWRConfig();

  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDrafting, setIsDrafting] = useState<string | null>(null);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);

  const uploadedPosterRef = useRef<{ file: File; uploaded: UploadedTempFile } | null>(null);
  const tempPathsRef = useRef<Set<string>>(new Set());
  const uploadSessionIdRef = useRef<string | null>(null);

  const getUploadSessionId = () => {
    if (!uploadSessionIdRef.current) {
      uploadSessionIdRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `tourney-session-${Date.now()}`;
    }
    return uploadSessionIdRef.current;
  };

  // Main Tabs: "poster" | "tournament" | "battles"
  const [activeMainTab, setActiveMainTab] = useState<"poster" | "tournament" | "battles">(
    "poster"
  );
  const [activeBattleIndex, setActiveBattleIndex] = useState<number>(0);
  const [roundFilter, setRoundFilter] = useState<string>("all");

  // ================= Tournament Details State =================
  const [tournamentMode, setTournamentMode] = useState<TournamentActionMode>("create");
  const [existingTournamentId, setExistingTournamentId] = useState("");
  const [existingTournamentMatches, setExistingTournamentMatches] = useState<
    ExistingTournamentCandidate[]
  >([]);
  const [selectedExistingTournament, setSelectedExistingTournament] =
    useState<ExistingTournamentCandidate | null>(null);
  const [replaceTournamentPoster, setReplaceTournamentPoster] = useState(true);

  const [tournamentName, setTournamentName] = useState("");
  const [slug, setSlug] = useState("");
  const [isCustomSlug, setIsCustomSlug] = useState(false);
  const [organizationId, setOrganizationId] = useState("");
  const [seriesId, setSeriesId] = useState("");
  const [year, setYear] = useState<number | "">("");
  const [tournamentStatus, setTournamentStatus] = useState<
    "published" | "draft" | "unlisted"
  >("published");

  // Placements (1st Champion, 2nd Runner-Up, etc.)
  const [placements, setPlacements] = useState<StagedTournamentPlacement[]>([]);
  const [placementsModified, setPlacementsModified] = useState(false);
  const [placementsManuallyEdited, setPlacementsManuallyEdited] = useState(false);

  // Poster & Logo metadata (never pre-fill alt/caption; match Event from Poster)
  const [posterAlt, setPosterAlt] = useState("");
  const [posterCaption, setPosterCaption] = useState("");
  const [posterCredit, setPosterCredit] = useState("");
  const [posterSourceUrl, setPosterSourceUrl] = useState("");

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [logoAlt, setLogoAlt] = useState("");
  const [logoCaption, setLogoCaption] = useState("");
  const [logoCredit, setLogoCredit] = useState("");
  const [logoSourceUrl, setLogoSourceUrl] = useState("");

  // ================= Matchups State =================
  const [matchups, setMatchups] = useState<StagedTournamentMatchup[]>([]);

  // Auto-sync slug when tournamentName changes (unless custom edited)
  useEffect(() => {
    if (!isCustomSlug && tournamentName.trim()) {
      setSlug(slugify(tournamentName));
    }
  }, [tournamentName, isCustomSlug]);

  // Auto-sync placements from decided Finals / 3rd Place battles unless manually edited
  useEffect(() => {
    if (placementsManuallyEdited || matchups.length === 0) return;

    const derived: StagedTournamentPlacement[] = [];
    const finals = matchups.find(
      (m) =>
        (m.tournament_stage || "").toLowerCase() === "finals" &&
        m.action_mode !== "skip"
    );
    if (finals) {
      const winners = Array.isArray(finals.winner) ? finals.winner : [];
      const winSideKey = winners.find((w) => w === "a" || w === "b");
      if (winSideKey) {
        const winSide = finals.sides.find((s) => s.team_side === winSideKey);
        const loseSide = finals.sides.find((s) => s.team_side !== winSideKey);
        const champIds = (winSide?.participants || [])
          .map((p) => p.emcee_id)
          .filter(Boolean);
        const runnerUpIds = (loseSide?.participants || [])
          .map((p) => p.emcee_id)
          .filter(Boolean);
        if (champIds.length > 0) {
          derived.push({ placement: 1, emcee_ids: champIds });
        }
        if (runnerUpIds.length > 0) {
          derived.push({ placement: 2, emcee_ids: runnerUpIds });
        }
      }
    }

    const thirdPlace = matchups.find(
      (m) =>
        ((m.tournament_stage || "").toLowerCase().includes("3rd") ||
          (m.tournament_stage || "").toLowerCase().includes("third")) &&
        m.action_mode !== "skip"
    );
    if (thirdPlace) {
      const winners = Array.isArray(thirdPlace.winner) ? thirdPlace.winner : [];
      const winSideKey = winners.find((w) => w === "a" || w === "b");
      if (winSideKey) {
        const winSide = thirdPlace.sides.find((s) => s.team_side === winSideKey);
        const thirdIds = (winSide?.participants || [])
          .map((p) => p.emcee_id)
          .filter(Boolean);
        if (thirdIds.length > 0) {
          derived.push({ placement: 3, emcee_ids: thirdIds });
        }
      }
    }

    if (derived.length === 0) return;

    setPlacements((prev) => {
      const prevSig = JSON.stringify(
        prev.map((p) => [p.placement, p.emcee_ids])
      );
      const nextSig = JSON.stringify(
        derived.map((p) => [p.placement, p.emcee_ids])
      );
      if (prevSig === nextSig) return prev;
      return derived;
    });
    setPlacementsModified(true);
  }, [matchups, placementsManuallyEdited]);

  // Cleanup temp files on unmount/tab close
  const flushTempPaths = useCallback((keepalive = false) => {
    const paths = Array.from(tempPathsRef.current);
    if (paths.length === 0) return;
    tempPathsRef.current.clear();
    uploadedPosterRef.current = null;
    void cleanupStagedTempPaths(paths, { keepalive });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleBeforeUnload = () => flushTempPaths(true);
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isOpen, flushTempPaths]);

  const resetAll = useCallback(() => {
    flushTempPaths(false);
    if (posterPreviewUrl && posterPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(posterPreviewUrl);
    }
    if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    uploadSessionIdRef.current = null;
    setPosterFile(null);
    setPosterPreviewUrl(null);
    setHasAnalyzed(false);
    setIsAnalyzing(false);
    setIsSubmitting(false);
    setIsDrafting(null);
    setActiveMainTab("poster");
    setActiveBattleIndex(0);
    setRoundFilter("all");
    setTournamentMode("create");
    setExistingTournamentId("");
    setExistingTournamentMatches([]);
    setSelectedExistingTournament(null);
    setReplaceTournamentPoster(true);
    setTournamentName("");
    setSlug("");
    setIsCustomSlug(false);
    setOrganizationId("");
    setSeriesId("");
    setYear("");
    setTournamentStatus("published");
    setPlacements([]);
    setPlacementsModified(false);
    setPlacementsManuallyEdited(false);
    setPosterAlt("");
    setPosterCaption("");
    setPosterCredit("");
    setPosterSourceUrl("");
    setLogoFile(null);
    setLogoPreviewUrl(null);
    setLogoAlt("");
    setLogoCaption("");
    setLogoCredit("");
    setLogoSourceUrl("");
    setMatchups([]);
  }, [flushTempPaths, posterPreviewUrl, logoPreviewUrl]);

  const handleClose = useCallback(() => {
    resetAll();
    onClose();
  }, [resetAll, onClose]);

  const handleFileSelect = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        toast.error("Please select a valid image file (PNG, JPG, WEBP).");
        return;
      }
      const compressed = await compressImageToWebp(
        file,
        IMAGE_UPLOAD_PRESETS.posterAnalysis
      );
      if (posterPreviewUrl && posterPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(posterPreviewUrl);
      }
      uploadedPosterRef.current = null;
      setPosterFile(compressed);
      setPosterPreviewUrl(URL.createObjectURL(compressed));
    },
    [posterPreviewUrl]
  );

  const handleLogoSelect = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        toast.error("Please select a valid image file for the tournament logo.");
        return;
      }
      const compressed = await compressImageToWebp(
        file,
        IMAGE_UPLOAD_PRESETS.logoContain
      );
      if (logoPreviewUrl && logoPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(logoPreviewUrl);
      }
      setLogoFile(compressed);
      setLogoPreviewUrl(URL.createObjectURL(compressed));
    },
    [logoPreviewUrl]
  );

  const handleAnalyze = async () => {
    if (!posterFile) {
      toast.error("Please upload a tournament bracket poster first.");
      return;
    }

    setIsAnalyzing(true);
    try {
      let uploadedPoster = uploadedPosterRef.current;
      if (!uploadedPoster || uploadedPoster.file !== posterFile) {
        const uploadedMap = await uploadStagedImagesToTemp(
          [{ key: "poster", file: posterFile }],
          { sessionId: getUploadSessionId() }
        );
        const fileEntry = uploadedMap.poster;
        if (!fileEntry) {
          throw new Error("Failed to stage tournament poster in storage.");
        }
        tempPathsRef.current.add(fileEntry.storagePath);
        uploadedPoster = { file: posterFile, uploaded: fileEntry };
        uploadedPosterRef.current = uploadedPoster;
      }

      const data = await analyzeUploadedTournamentPoster({
        storagePath: uploadedPoster.uploaded.storagePath,
        mimeType: uploadedPoster.uploaded.contentType,
      });

      const ext = data.extraction;
      const topExisting = data.existingTournamentMatches[0] || null;
      const autoLinkExisting = Boolean(
        topExisting && topExisting.confidence === "high"
      );

      setExistingTournamentMatches(data.existingTournamentMatches);

      if (autoLinkExisting && topExisting) {
        setTournamentMode("link");
        setExistingTournamentId(topExisting.id);
        setSelectedExistingTournament(topExisting);
        setReplaceTournamentPoster(true);
        setTournamentName(topExisting.name || ext.tournament_name);
        setSlug(topExisting.slug || slugify(ext.tournament_name));
        setIsCustomSlug(true);
        setOrganizationId(
          topExisting.organization_id ||
            data.matchedLeague?.matched_league_id ||
            data.matchedSeries?.organization_id ||
            ""
        );
        setSeriesId(topExisting.series_id || data.matchedSeries?.matched_series_id || "");
        setYear(topExisting.year ?? ext.year ?? "");
        setTournamentStatus(topExisting.status || "published");
      } else {
        setTournamentMode("create");
        setExistingTournamentId("");
        setSelectedExistingTournament(null);
        setTournamentName(ext.tournament_name);
        setSlug(slugify(ext.tournament_name));
        setIsCustomSlug(false);
        setOrganizationId(
          data.matchedLeague?.matched_league_id ||
            data.matchedSeries?.organization_id ||
            ""
        );
        setSeriesId(data.matchedSeries?.matched_series_id || "");
        setYear(ext.year ?? "");
        setTournamentStatus("published");
      }

      // Hydrate placements from extracted champion/runner-up (or existing tournament placements if none extracted)
      setPlacementsManuallyEdited(false);
      if (data.resolvedPlacements.length > 0) {
        const mappedPlacements: StagedTournamentPlacement[] =
          data.resolvedPlacements
            .map((rp) => ({
              placement: rp.placement,
              emcee_ids: rp.participants
                .map((p) => p.matched_emcee_id || "")
                .filter(Boolean),
              raw_names: rp.participants.map(
                (p) => p.matched_stage_name || p.raw_name
              ),
            }))
            .filter((p) => p.emcee_ids.length > 0);
        setPlacements(mappedPlacements);
        setPlacementsModified(mappedPlacements.length > 0);
      } else if (autoLinkExisting && topExisting?.placements.length) {
        setPlacements(
          topExisting.placements.map((p) => ({
            placement: p.placement,
            emcee_ids: [...p.emcee_ids],
          }))
        );
        setPlacementsModified(false);
      } else {
        setPlacements([]);
        setPlacementsModified(false);
      }

      // Hydrate staged bracket matchups
      const staged: StagedTournamentMatchup[] = data.resolvedMatchups.map((rm) => {
        const topCandidate = rm.existing_candidates[0] || null;
        const shouldAutoLink =
          !rm.is_tbd && Boolean(topCandidate && topCandidate.confidence === "high");

        const actionMode: BattleActionMode = rm.is_tbd
          ? "skip"
          : shouldAutoLink
            ? "link"
            : "create";

        return {
          id: rm.temp_id,
          slot_key: rm.slot_key,
          round_index: rm.round_index,
          match_number: rm.match_number,
          bracket_side: rm.bracket_side,
          feeds_into_slot_key: rm.feeds_into_slot_key,
          event_id: topCandidate?.event_id || null,
          overwrite_winner: false,
          is_tbd: rm.is_tbd,
          name: rm.name,
          slug: rm.candidate_slug,
          status: "published",
          match_format: rm.match_format || "1v1",
          vocal_format: rm.vocal_format || "a_cappella",
          primary_language: "Tagalog",
          day_label: null,
          division_id: null,
          tournament_id: autoLinkExisting && topExisting ? topExisting.id : null,
          tournament_stage: rm.stage,
          host_id: null,
          guest_host_name: null,
          winner: rm.winner_side ? [rm.winner_side] : null,
          is_promo: false,
          is_tryout: false,
          sides: rm.sides.map((s) => ({
            team_side: s.team_side,
            label: s.label || `Side ${s.team_side.toUpperCase()}`,
            participants: s.participants.map((p) => {
              const stageName = p.matched_stage_name || p.raw_name;
              return {
                raw_name: p.raw_name,
                emcee_id: p.matched_emcee_id || "",
                emcee_name: stageName,
                is_guest: false,
                guest_name: "",
                billed_as: stageName,
                representing_organization_id: null,
                is_unofficial: false,
                confidence: p.confidence,
                score: p.score,
                suggestions: p.suggestions || [],
              };
            }),
          })),
          action_mode: actionMode,
          existing_battle_id: shouldAutoLink && topCandidate ? topCandidate.id : null,
          existing_candidates: rm.existing_candidates,
          reassign_event: false,
        };
      });

      setMatchups(staged);
      setActiveBattleIndex(0);
      setRoundFilter("all");
      setHasAnalyzed(true);
      setActiveMainTab("tournament");

      const partsSummary = `${data.stats.totalBattles} matchups extracted (${data.stats.matchedParticipants}/${data.stats.totalParticipants} emcees matched)`;
      toast.success(`Analyzed ${ext.tournament_name}: ${partsSummary}`);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to analyze tournament poster.";
      toast.error(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Switch between Create New vs Link Existing Tournament
  const handleSwitchTournamentMode = (mode: TournamentActionMode) => {
    setTournamentMode(mode);
    if (mode === "create") {
      setExistingTournamentId("");
      setSelectedExistingTournament(null);
      setIsCustomSlug(false);
    } else if (existingTournamentMatches.length > 0 && !existingTournamentId) {
      void handleSelectExistingTournament(existingTournamentMatches[0].id);
    }
  };

  const handleSelectExistingTournament = async (id: string) => {
    setExistingTournamentId(id);
    if (!id) {
      setSelectedExistingTournament(null);
      return;
    }

    const fromCandidates = existingTournamentMatches.find((t) => t.id === id);
    let details: ExistingTournamentCandidate | null = fromCandidates || null;

    if (!details) {
      const res = await getExistingTournamentDetailsAction(id);
      if (res.ok) {
        details = res.data;
      } else {
        toast.error(res.error);
        return;
      }
    }

    setSelectedExistingTournament(details);
    setTournamentMode("link");
    if (details.name) setTournamentName(details.name);
    if (details.slug) {
      setSlug(details.slug);
      setIsCustomSlug(true);
    }
    if (details.organization_id) setOrganizationId(details.organization_id);
    if (details.series_id) setSeriesId(details.series_id);
    if (details.year) setYear(details.year);
    if (details.status) setTournamentStatus(details.status);
    if (!placementsModified && details.placements.length > 0) {
      setPlacements(
        details.placements.map((p) => ({
          placement: p.placement,
          emcee_ids: [...p.emcee_ids],
        }))
      );
    }
  };

  // Sync placements cleanly from the staged Finals battle's winner & loser
  const handleSyncPlacementsFromFinals = () => {
    const finals = matchups.find(
      (m) =>
        (m.tournament_stage || "").toLowerCase() === "finals" &&
        m.action_mode !== "skip"
    );
    if (!finals) {
      toast.error("No active Finals matchup found in the bracket.");
      return;
    }

    const winners = Array.isArray(finals.winner) ? finals.winner : [];
    const winnerSideKey = winners.find((w) => w === "a" || w === "b");
    if (!winnerSideKey) {
      toast.error("Select a winning side on the Finals battle first.");
      return;
    }

    const winSide = finals.sides.find((s) => s.team_side === winnerSideKey);
    const loseSide = finals.sides.find((s) => s.team_side !== winnerSideKey);

    const champIds = (winSide?.participants || [])
      .map((p) => p.emcee_id)
      .filter(Boolean);
    const runnerUpIds = (loseSide?.participants || [])
      .map((p) => p.emcee_id)
      .filter(Boolean);

    if (champIds.length === 0) {
      toast.error("Resolve the Finals winning emcee(s) before syncing placements.");
      return;
    }

    const next: StagedTournamentPlacement[] = [
      { placement: 1, emcee_ids: champIds },
    ];
    if (runnerUpIds.length > 0) {
      next.push({ placement: 2, emcee_ids: runnerUpIds });
    }
    setPlacements(next);
    setPlacementsModified(true);
    setPlacementsManuallyEdited(false);
    toast.success("Standings synced from Finals winner & runner-up.");
  };

  // Distinct ordered round/stage labels for the Battles toolbar filter
  const availableStages = useMemo(() => {
    const stages: string[] = [];
    for (const m of matchups) {
      const st = (m.tournament_stage || "Unassigned").trim();
      if (!stages.includes(st)) stages.push(st);
    }
    return stages;
  }, [matchups]);

  const displayedMatchups = useMemo(() => {
    if (roundFilter === "all") return matchups;
    return matchups.filter(
      (m) => (m.tournament_stage || "Unassigned").trim() === roundFilter
    );
  }, [matchups, roundFilter]);

  const activeBattle: StagedTournamentMatchup | null = useMemo(() => {
    if (displayedMatchups.length === 0) return null;
    const current = matchups[activeBattleIndex];
    if (current && displayedMatchups.some((m) => m.id === current.id)) {
      return current;
    }
    return displayedMatchups[0] || null;
  }, [matchups, activeBattleIndex, displayedMatchups]);

  const currentFilteredIndex = useMemo(() => {
    if (!activeBattle) return -1;
    return displayedMatchups.findIndex((m) => m.id === activeBattle.id);
  }, [displayedMatchups, activeBattle]);

  const activeGlobalIndex = useMemo(() => {
    if (!activeBattle) return -1;
    return matchups.findIndex((m) => m.id === activeBattle.id);
  }, [matchups, activeBattle]);

  const onFilterRound = (stage: string) => {
    setRoundFilter(stage);
    const filtered =
      stage === "all"
        ? matchups
        : matchups.filter(
            (m) => (m.tournament_stage || "Unassigned").trim() === stage
          );
    if (filtered.length > 0) {
      const idx = matchups.findIndex((m) => m.id === filtered[0].id);
      if (idx >= 0) setActiveBattleIndex(idx);
    }
  };

  const onSelectBattle = (battleId: string) => {
    const idx = matchups.findIndex((m) => m.id === battleId);
    if (idx >= 0) setActiveBattleIndex(idx);
  };

  const onNextBattle = () => {
    if (currentFilteredIndex < displayedMatchups.length - 1) {
      const next = displayedMatchups[currentFilteredIndex + 1];
      onSelectBattle(next.id);
    }
  };

  const onPrevBattle = () => {
    if (currentFilteredIndex > 0) {
      const prev = displayedMatchups[currentFilteredIndex - 1];
      onSelectBattle(prev.id);
    }
  };

  // Matchup CRUD & reconciliation handlers
  const handleAddNewBattle = () => {
    const defaultStage =
      roundFilter !== "all" ? roundFilter : availableStages[0] || "Round of 16";
    const stageMatches = matchups.filter(
      (m) => (m.tournament_stage || "") === defaultStage
    );
    const nextMatchNum = stageMatches.length + 1;
    const newId = `tm-custom-${Date.now()}`;
    const newBattle: StagedTournamentMatchup = {
      id: newId,
      slot_key: `custom-${Date.now()}`,
      round_index: 0,
      match_number: nextMatchNum,
      bracket_side: "left",
      feeds_into_slot_key: null,
      event_id: null,
      overwrite_winner: false,
      is_tbd: false,
      name: "",
      slug: "",
      status: tournamentStatus,
      match_format: "1v1",
      vocal_format: "a_cappella",
      primary_language: "Tagalog",
      day_label: null,
      division_id: null,
      tournament_id: existingTournamentId || null,
      tournament_stage: defaultStage,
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
              raw_name: "",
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
              raw_name: "",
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
      reassign_event: false,
    };
    const nextList = [...matchups, newBattle];
    setMatchups(nextList);
    setActiveBattleIndex(nextList.length - 1);
  };

  const handleDeleteBattle = (battleId: string) => {
    const target = matchups.find((m) => m.id === battleId);
    const filtered = matchups
      .filter((m) => m.id !== battleId)
      .map((m) =>
        target && m.feeds_into_slot_key === target.slot_key
          ? { ...m, feeds_into_slot_key: null }
          : m
      );
    setMatchups(filtered);
    setActiveBattleIndex((prev) => Math.max(0, Math.min(prev, filtered.length - 1)));
  };

  const handleFormatChange = (matchupId: string, newFormat: string) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== matchupId) return m;
        const perSide = newFormat === "2v2" ? 2 : newFormat === "3v3" ? 3 : 1;
        const updatedSides: StagedSide[] = m.sides.slice(0, 2).map((side) => {
          const nextParts = [...side.participants];
          while (nextParts.length < perSide) {
            nextParts.push({
              raw_name: "",
              emcee_id: "",
              emcee_name: "",
              confidence: "unmatched",
              score: 1,
              suggestions: [],
            });
          }
          return { ...side, participants: nextParts };
        });
        return { ...m, match_format: newFormat, sides: updatedSides };
      })
    );
  };

  const handleQuickCreateDraft = async (
    matchupId: string,
    sideIndex: number,
    participantIndex: number,
    rawName: string
  ) => {
    const key = `${matchupId}-${sideIndex}-${participantIndex}`;
    setIsDrafting(key);
    try {
      const res = await createDraftEmceeAction(rawName);
      if (!res.ok) {
        toast.error(res.error || "Unable to create draft emcee.");
        return;
      }
      invalidateEmceeOptionsCache(mutate);
      const created = res.data;
      setMatchups((prev) =>
        prev.map((m) => {
          if (m.id !== matchupId) return m;
          const nextSides = m.sides.map((s, si) => {
            if (si !== sideIndex) return s;
            return {
              ...s,
              participants: s.participants.map((p, pi) =>
                pi === participantIndex
                  ? {
                      ...p,
                      emcee_id: created.id,
                      emcee_name: created.stage_name,
                      billed_as: created.stage_name,
                      confidence: "high" as const,
                      score: 0,
                    }
                  : p
              ),
            };
          });
          return { ...m, sides: nextSides };
        })
      );
      toast.success(`Created draft emcee "${created.stage_name}"`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to create draft emcee.");
    } finally {
      setIsDrafting(null);
    }
  };

  const handleAddPartner = (matchupId: string, sideIndex: number) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== matchupId) return m;
        const nextSides = m.sides.map((s, si) =>
          si === sideIndex
            ? {
                ...s,
                participants: [
                  ...s.participants,
                  {
                    raw_name: "",
                    emcee_id: "",
                    emcee_name: "",
                    confidence: "unmatched" as const,
                    score: 1,
                    suggestions: [],
                  },
                ],
              }
            : s
        );
        return { ...m, sides: nextSides };
      })
    );
  };

  const handleRemoveParticipant = (
    matchupId: string,
    sideIndex: number,
    participantIndex: number
  ) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== matchupId) return m;
        const nextSides = m.sides.map((s, si) =>
          si === sideIndex
            ? {
                ...s,
                participants: s.participants.filter((_, pi) => pi !== participantIndex),
              }
            : s
        );
        return { ...m, sides: nextSides };
      })
    );
  };

  const handleAddSide = (matchupId: string) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== matchupId) return m;
        const nextLetter = String.fromCharCode(97 + m.sides.length);
        return {
          ...m,
          sides: [
            ...m.sides,
            {
              team_side: nextLetter,
              label: `Side ${nextLetter.toUpperCase()}`,
              participants: [
                {
                  raw_name: "",
                  emcee_id: "",
                  emcee_name: "",
                  confidence: "unmatched",
                  score: 1,
                  suggestions: [],
                },
              ],
            },
          ],
        };
      })
    );
  };

  const handleRemoveSide = (matchupId: string, sideIndex: number) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== matchupId) return m;
        return {
          ...m,
          sides: m.sides.filter((_, si) => si !== sideIndex),
        };
      })
    );
  };

  const handleSetBattleActionMode = (battleId: string, mode: BattleActionMode) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== battleId) return m;
        let nextExistingId = m.existing_battle_id;
        if (mode === "link" && !nextExistingId && m.existing_candidates.length > 0) {
          nextExistingId = m.existing_candidates[0].id;
        }
        return {
          ...m,
          action_mode: mode,
          existing_battle_id: nextExistingId,
        };
      })
    );
  };

  const handleSelectExistingBattleCandidate = (
    battleId: string,
    candidateId: string
  ) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== battleId) return m;
        const cand = m.existing_candidates.find((c) => c.id === candidateId);
        return {
          ...m,
          action_mode: "link",
          existing_battle_id: candidateId,
          event_id: cand?.event_id || m.event_id,
        };
      })
    );
  };

  const handleToggleOverwriteWinner = (battleId: string, overwrite: boolean) => {
    setMatchups((prev) =>
      prev.map((m) =>
        m.id === battleId ? { ...m, overwrite_winner: overwrite } : m
      )
    );
  };

  const handleRecheckBattleMatches = async (
    battleId: string,
    updatedBattle?: StagedMatchup
  ) => {
    const target = (updatedBattle as StagedTournamentMatchup | undefined) ||
      matchups.find((m) => m.id === battleId);
    if (!target) return;

    const sideEmceeIds = target.sides.map((s) =>
      s.participants.map((p) => p.emcee_id).filter(Boolean)
    );
    const allResolved =
      target.sides.length >= 2 &&
      target.sides.every(
        (s) =>
          s.participants.length > 0 &&
          s.participants.every((p) => Boolean(p.emcee_id))
      );

    const title = getStagedBattleTitle(target);
    const candidateSlug = target.slug || slugify(title);

    const res = await findMatchingBattlesAction({
      sideEmceeIds,
      allParticipantsResolved: allResolved,
      candidateSlug,
      posterYear: typeof year === "number" ? year : null,
      matchedLeagueId: organizationId || null,
      matchedLeagueIds: organizationId ? [organizationId] : [],
    });

    if (!res.ok) return;

    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== battleId) return m;
        const top = res.candidates[0] || null;
        const shouldLink =
          m.action_mode !== "skip" && Boolean(top && top.confidence === "high");
        return {
          ...m,
          existing_candidates: res.candidates,
          ...(shouldLink && top
            ? {
                action_mode: "link" as const,
                existing_battle_id: top.id,
                event_id: top.event_id || m.event_id,
              }
            : {}),
        };
      })
    );
  };

  const handleBulkLinkHighConfidence = () => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.is_tbd) return m;
        const high = m.existing_candidates.find((c) => c.confidence === "high");
        if (!high) return m;
        return {
          ...m,
          action_mode: "link",
          existing_battle_id: high.id,
          event_id: high.event_id || m.event_id,
        };
      })
    );
    toast.success("Linked all high-confidence existing battles.");
  };

  const handleBulkCreateAll = () => {
    setMatchups((prev) =>
      prev.map((m) =>
        m.is_tbd
          ? m
          : {
              ...m,
              action_mode: "create",
              existing_battle_id: null,
            }
      )
    );
    toast.success("Switched active battles to Create New.");
  };

  // Aggregate counts for UI chrome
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
      matchups.filter((m) =>
        m.existing_candidates.some((c) => c.confidence === "high")
      ).length,
    [matchups]
  );
  const totalStagedParticipants = useMemo(
    () =>
      matchups
        .filter((m) => m.action_mode !== "skip")
        .reduce(
          (acc, m) =>
            acc + m.sides.reduce((sAcc, s) => sAcc + s.participants.length, 0),
          0
        ),
    [matchups]
  );
  const resolvedParticipantsCount = useMemo(
    () =>
      matchups
        .filter((m) => m.action_mode !== "skip")
        .reduce(
          (acc, m) =>
            acc +
            m.sides.reduce(
              (sAcc, s) =>
                sAcc +
                s.participants.filter(
                  (p) => Boolean(p.emcee_id) || Boolean(p.is_guest && p.guest_name?.trim())
                ).length,
              0
            ),
          0
        ),
    [matchups]
  );

  // Submit everything atomically
  const handleSubmit = async () => {
    if (tournamentMode === "create") {
      if (!tournamentName.trim()) {
        toast.error("Tournament name is required.");
        setActiveMainTab("tournament");
        return;
      }
      if (!organizationId) {
        toast.error("Please select an organization / league.");
        setActiveMainTab("tournament");
        return;
      }
      if (seriesId && (!year || Number(year) < 1)) {
        toast.error("Year is required when a tournament series is selected.");
        setActiveMainTab("tournament");
        return;
      }
    } else if (!existingTournamentId) {
      toast.error("Please select an existing tournament to link.");
      setActiveMainTab("tournament");
      return;
    }

    setIsSubmitting(true);
    try {
      const uploadedFiles: StagedUploadedFilesMap = {};
      const filesToUpload: Array<{ key: string; file: File }> = [];

      const shouldUploadPoster =
        Boolean(posterFile) &&
        (tournamentMode === "create" ||
          replaceTournamentPoster ||
          !selectedExistingTournament?.has_poster);

      if (shouldUploadPoster && posterFile) {
        if (uploadedPosterRef.current?.file === posterFile) {
          uploadedFiles.poster = uploadedPosterRef.current.uploaded;
        } else {
          filesToUpload.push({ key: "poster", file: posterFile });
        }
      }

      if (logoFile) {
        filesToUpload.push({ key: "logo", file: logoFile });
      }

      if (filesToUpload.length > 0) {
        const uploadedMap = await uploadStagedImagesToTemp(filesToUpload, {
          sessionId: getUploadSessionId(),
        });
        for (const entry of Object.values(uploadedMap)) {
          tempPathsRef.current.add(entry.storagePath);
        }
        if (uploadedMap.poster) uploadedFiles.poster = uploadedMap.poster;
        if (uploadedMap.logo) uploadedFiles.logo = uploadedMap.logo;
      }

      const payload: BulkCreateTournamentPosterPayload = {
        tournament: {
          mode: tournamentMode,
          existing_tournament_id:
            tournamentMode === "link" ? existingTournamentId : null,
          replace_poster: replaceTournamentPoster,
          name: tournamentName.trim(),
          slug: slug.trim() || slugify(tournamentName),
          organization_id: organizationId,
          series_id: seriesId || null,
          year: typeof year === "number" ? year : year ? Number(year) : null,
          status: tournamentStatus,
        },
        placements: placements
          .filter((p) => p.emcee_ids.length > 0)
          .map((p) => ({
            placement: p.placement,
            emcee_ids: p.emcee_ids,
          })),
        update_placements: placementsModified,
        battles: matchups.map((m) => ({
          slot_key: m.slot_key,
          feeds_into_slot_key: m.feeds_into_slot_key,
          stage: m.tournament_stage || "Round 1",
          match_number: m.match_number,
          action_mode: m.action_mode,
          existing_battle_id: m.existing_battle_id,
          overwrite_winner: m.overwrite_winner,
          event_id: m.event_id,
          name: getStagedBattleTitle(m),
          slug: m.slug || slugify(getStagedBattleTitle(m)),
          match_format: m.match_format || "1v1",
          vocal_format: m.vocal_format || "a_cappella",
          primary_language: m.primary_language || "Tagalog",
          division_id: m.division_id,
          host_id: m.host_id,
          guest_host_name: m.guest_host_name,
          winner: m.winner,
          status: m.status || tournamentStatus,
          participants: m.sides.flatMap((s) =>
            s.participants.map((p) => ({
              emcee_id: p.is_guest ? null : p.emcee_id || null,
              guest_name: p.is_guest
                ? p.guest_name || p.raw_name
                : !p.emcee_id
                  ? p.raw_name
                  : null,
              team_side: s.team_side,
              billed_as: p.billed_as || null,
              representing_organization_id: p.representing_organization_id || null,
              is_unofficial: Boolean(p.is_unofficial),
            }))
          ),
        })),
        poster_metadata: {
          credit: posterCredit.trim() || undefined,
          source_url: posterSourceUrl.trim() || undefined,
          alt_text: posterAlt.trim() || undefined,
          caption: posterCaption.trim() || undefined,
        },
        logo_metadata: logoFile
          ? {
              credit: logoCredit.trim() || undefined,
              source_url: logoSourceUrl.trim() || undefined,
              alt_text: logoAlt.trim() || undefined,
              caption: logoCaption.trim() || undefined,
            }
          : undefined,
      };

      const result = await saveBulkTournamentPosterPayload({
        payload,
        uploadedFiles,
      });

      // Server already moved/cleaned staged temp paths
      tempPathsRef.current.clear();
      uploadedPosterRef.current = null;

      void mutate("admin-tournaments");
      void mutate("admin-battles");

      const actionLabel = result.tournamentAction === "linked" ? "Updated" : "Created";
      toast.success(
        `${actionLabel} tournament (${result.createdBattles} new, ${result.linkedBattles} linked, ${result.wiredBracketEdges} bracket edges wired)`
      );

      onSuccess?.(result.tournamentId);
      resetAll();
      onClose();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save tournament from poster."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    // Upload & analysis
    posterFile,
    setPosterFile,
    posterPreviewUrl,
    setPosterPreviewUrl,
    hasAnalyzed,
    isAnalyzing,
    isSubmitting,
    isDrafting,
    handleFileSelect,
    handleLogoSelect,
    handleAnalyze,
    handleSubmit,
    handleClose,
    // Tabs
    activeMainTab,
    setActiveMainTab,
    // Tournament details
    tournamentMode,
    handleSwitchTournamentMode,
    existingTournamentId,
    handleSelectExistingTournament,
    existingTournamentMatches,
    selectedExistingTournament,
    replaceTournamentPoster,
    setReplaceTournamentPoster,
    tournamentName,
    setTournamentName,
    slug,
    setSlug,
    setIsCustomSlug,
    organizationId,
    setOrganizationId,
    seriesId,
    setSeriesId,
    year,
    setYear,
    tournamentStatus,
    setTournamentStatus,
    // Placements
    placements,
    setPlacements,
    setPlacementsModified,
    onMarkPlacementsManuallyEdited: () => {
      setPlacementsModified(true);
      setPlacementsManuallyEdited(true);
    },
    handleSyncPlacementsFromFinals,
    // Media metadata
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
    // Matchups & toolbar
    matchups,
    setMatchups,
    availableStages,
    roundFilter,
    onFilterRound,
    displayedMatchups,
    activeBattle,
    activeBattleIndex: activeGlobalIndex,
    currentFilteredIndex,
    onSelectBattle,
    onNextBattle,
    onPrevBattle,
    handleAddNewBattle,
    handleDeleteBattle,
    handleFormatChange,
    handleQuickCreateDraft,
    handleAddPartner,
    handleRemoveParticipant,
    handleAddSide,
    handleRemoveSide,
    handleSetBattleActionMode,
    handleSelectExistingBattleCandidate,
    handleToggleOverwriteWinner,
    handleRecheckBattleMatches,
    handleBulkLinkHighConfidence,
    handleBulkCreateAll,
    // Stats
    newBattlesCount,
    linkedBattlesCount,
    skippedBattlesCount,
    detectedExistingBattlesCount,
    highConfidenceMatchCount,
    totalStagedParticipants,
    resolvedParticipantsCount,
  };
}
