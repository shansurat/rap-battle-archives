import { revalidatePath, revalidateTag } from "next/cache";
import Fuse from "fuse.js";
import type { createClient } from "@/lib/supabase/server";
import type { createAdminClient } from "@/lib/supabase/admin";
import {
  extractTournamentFromPosterImage,
  type TournamentPosterExtractionResult,
} from "@/lib/admin/tournament-poster-extractor";
import {
  createEmceeMatcher,
  matchEmcee,
  matchLeague,
  type EmceeDictionaryItem,
  type LeagueDictionaryItem,
  type ResolvedEmceeMatch,
  type ResolvedLeagueMatch,
} from "@/lib/admin/entity-matcher";
import {
  PosterServiceValidationError,
  matchExistingBattlesInDb,
  type ResolvedMatchupSide,
} from "@/lib/admin/poster-parser-service";
import {
  POSTER_STORAGE_BUCKET,
  type StagedUploadedFilesMap,
  cleanupUserTempPaths,
  collectUploadedTempPaths,
  getSafeImageExtension,
  isValidUserTempPath,
  moveStorageObjectWithUpsert,
  sanitizeStorageSegment,
} from "@/lib/admin/poster-storage";
import { battleSlugFromTitle } from "@/lib/utils/battle-slug";
import { normalizeStageName } from "@/lib/utils/stage-name";
import type {
  BattleActionMode,
  ExistingBattleCandidate,
} from "@/components/admin/modals/poster-generator/types";
import type {
  ExistingTournamentCandidate,
  ExistingTournamentPlacementRef,
  TournamentActionMode,
} from "@/components/admin/modals/tournament-poster-generator/types";

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;
type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

export interface ResolvedTournamentSeriesMatch {
  matched_series_id: string;
  matched_series_name: string;
  organization_id: string | null;
  confidence: "high" | "medium";
}

export interface ResolvedTournamentMatchupItem {
  temp_id: string;
  slot_key: string;
  stage: string;
  round_index: number;
  match_number: number;
  bracket_side: "left" | "right" | "center";
  feeds_into_slot_key: string | null;
  name: string;
  candidate_slug: string;
  match_format: string;
  vocal_format: string;
  winner_side: "a" | "b" | null;
  is_tbd: boolean;
  sides: ResolvedMatchupSide[];
  existing_candidates: ExistingBattleCandidate[];
}

export interface ResolvedTournamentPlacementMatch {
  placement: number;
  participants: ResolvedEmceeMatch[];
}

export interface AnalyzeTournamentPosterResult {
  extraction: TournamentPosterExtractionResult;
  matchedLeague: ResolvedLeagueMatch | null;
  matchedSeries: ResolvedTournamentSeriesMatch | null;
  existingTournamentMatches: ExistingTournamentCandidate[];
  resolvedMatchups: ResolvedTournamentMatchupItem[];
  resolvedPlacements: ResolvedTournamentPlacementMatch[];
  stats: {
    totalBattles: number;
    tbdSlots: number;
    totalParticipants: number;
    matchedParticipants: number;
    unmatchedParticipants: number;
    existingBattleMatches: number;
  };
}

export interface BulkTournamentPosterBattlePayload {
  slot_key: string;
  feeds_into_slot_key?: string | null;
  stage: string;
  match_number: number;
  action_mode?: BattleActionMode;
  existing_battle_id?: string | null;
  overwrite_winner?: boolean;
  event_id?: string | null;
  name: string;
  slug: string;
  match_format: string;
  vocal_format: string;
  primary_language?: string | null;
  division_id?: string | null;
  host_id?: string | null;
  guest_host_name?: string | null;
  winner?: string[] | null;
  status: "published" | "draft" | "unlisted";
  participants: Array<{
    emcee_id?: string | null;
    guest_name?: string | null;
    team_side: string;
    billed_as?: string | null;
    representing_organization_id?: string | null;
    is_unofficial?: boolean;
  }>;
}

export interface BulkCreateTournamentPosterPayload {
  tournament: {
    mode?: TournamentActionMode;
    existing_tournament_id?: string | null;
    replace_poster?: boolean;
    name: string;
    slug?: string | null;
    organization_id: string;
    series_id?: string | null;
    year?: number | null;
    status: "published" | "draft" | "unlisted";
  };
  placements?: Array<{
    placement: number;
    emcee_ids: string[];
  }>;
  update_placements?: boolean;
  battles: BulkTournamentPosterBattlePayload[];
  poster_metadata?: {
    credit?: string;
    source_url?: string;
    alt_text?: string;
    caption?: string;
  };
  logo_metadata?: {
    credit?: string;
    source_url?: string;
    alt_text?: string;
    caption?: string;
  };
}

export interface BulkCreateTournamentPosterResult {
  tournamentId: string;
  tournamentSlug: string;
  tournamentAction: "created" | "linked";
  totalBattles: number;
  createdBattles: number;
  linkedBattles: number;
  skippedBattles: number;
  wiredBracketEdges: number;
  savedPlacementsCount: number;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function deriveWinnerSideFromDbBattle(
  sides: ResolvedMatchupSide[],
  dbParticipants: Array<{ emcee_id?: string | null; team_side?: string | null }>,
  dbWinners: string[]
): "a" | "b" | null {
  if (!Array.isArray(dbWinners) || dbWinners.length === 0) return null;
  const normalizedWinners = new Set(
    dbWinners
      .map((w) => String(w || "").toLowerCase().trim())
      .filter((w) => w && w !== "draw" && w !== "unjudged")
  );
  if (normalizedWinners.size === 0) return null;

  const winningEmceeIds = new Set<string>();
  for (const p of dbParticipants) {
    const side = String(p.team_side || "").toLowerCase().trim();
    if (p.emcee_id && normalizedWinners.has(side)) {
      winningEmceeIds.add(p.emcee_id);
    }
  }
  if (winningEmceeIds.size === 0) return null;

  const sideA = sides.find((s) => s.team_side === "a") || sides[0];
  const sideB = sides.find((s) => s.team_side === "b") || sides[1];
  const sideAIds = (sideA?.participants || [])
    .map((p) => p.matched_emcee_id)
    .filter((id): id is string => Boolean(id));
  const sideBIds = (sideB?.participants || [])
    .map((p) => p.matched_emcee_id)
    .filter((id): id is string => Boolean(id));

  const aMatches =
    sideAIds.length > 0 && sideAIds.every((id) => winningEmceeIds.has(id));
  const bMatches =
    sideBIds.length > 0 && sideBIds.every((id) => winningEmceeIds.has(id));

  if (aMatches && !bMatches) return "a";
  if (bMatches && !aMatches) return "b";
  return null;
}

export function derivePlacementsFromResolvedMatchups(
  matchups: ResolvedTournamentMatchupItem[]
): ResolvedTournamentPlacementMatch[] {
  const derived: ResolvedTournamentPlacementMatch[] = [];

  const finals = matchups.find(
    (m) => m.stage.toLowerCase() === "finals" && !m.is_tbd && m.winner_side
  );
  if (finals && finals.winner_side) {
    const winSide = finals.sides.find((s) => s.team_side === finals.winner_side);
    const loseSide = finals.sides.find((s) => s.team_side !== finals.winner_side);
    if (winSide && winSide.participants.length > 0) {
      derived.push({ placement: 1, participants: winSide.participants });
    }
    if (loseSide && loseSide.participants.length > 0) {
      derived.push({ placement: 2, participants: loseSide.participants });
    }
  }

  const thirdPlace = matchups.find(
    (m) =>
      (m.stage.toLowerCase().includes("3rd") ||
        m.stage.toLowerCase().includes("third")) &&
      !m.is_tbd &&
      m.winner_side
  );
  if (thirdPlace && thirdPlace.winner_side) {
    const winSide = thirdPlace.sides.find(
      (s) => s.team_side === thirdPlace.winner_side
    );
    if (winSide && winSide.participants.length > 0) {
      derived.push({ placement: 3, participants: winSide.participants });
    }
  }

  return derived;
}

function groupPlacementRows(
  rows: Array<{ placement?: number | null; emcee_id?: string | null }> | null | undefined
): ExistingTournamentPlacementRef[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const grouped = new Map<number, string[]>();
  for (const row of rows) {
    if (typeof row.placement !== "number" || !row.emcee_id) continue;
    const list = grouped.get(row.placement) || [];
    if (!list.includes(row.emcee_id)) {
      list.push(row.emcee_id);
    }
    grouped.set(row.placement, list);
  }
  return Array.from(grouped.entries())
    .sort(([a], [b]) => a - b)
    .map(([placement, emcee_ids]) => ({ placement, emcee_ids }));
}

interface RawTournamentDbRow {
  id: string;
  name?: string | null;
  slug?: string | null;
  year?: number | null;
  organization_id?: string | null;
  series_id?: string | null;
  status?: string | null;
  poster_id?: string | null;
  logo_id?: string | null;
  tournament_battles?: Array<{ id?: string | null; battle_id?: string | null }> | null;
  tournament_placements?: Array<{ placement?: number | null; emcee_id?: string | null }> | null;
}

function toTournamentCandidate(
  row: RawTournamentDbRow,
  confidence: "high" | "medium"
): ExistingTournamentCandidate {
  const tbRows = Array.isArray(row.tournament_battles) ? row.tournament_battles : [];
  const existingBattleIds = tbRows
    .map((tb) => tb.battle_id)
    .filter((id): id is string => Boolean(id));
  const status =
    row.status === "published" || row.status === "draft" || row.status === "unlisted"
      ? row.status
      : null;

  return {
    id: row.id,
    name: row.name || "",
    slug: row.slug || "",
    year: typeof row.year === "number" ? row.year : null,
    organization_id: row.organization_id || null,
    series_id: row.series_id || null,
    status,
    has_poster: Boolean(row.poster_id),
    has_logo: Boolean(row.logo_id),
    battle_count: existingBattleIds.length,
    existing_battle_ids: existingBattleIds,
    placements: groupPlacementRows(row.tournament_placements),
    confidence,
  };
}

/**
 * Fetches an existing tournament's metadata + linked battles + placements when manually selected for linking.
 */
export async function fetchExistingTournamentDetails(
  supabase: ServerSupabaseClient,
  tournamentId: string
): Promise<{ ok: true; data: ExistingTournamentCandidate } | { ok: false; error: string }> {
  if (!tournamentId) {
    return { ok: false, error: "Tournament ID is required." };
  }

  const { data: row, error } = await supabase
    .from("tournaments")
    .select(
      `
      id,
      name,
      slug,
      year,
      organization_id,
      series_id,
      status,
      poster_id,
      logo_id,
      tournament_battles(id, battle_id),
      tournament_placements(placement, emcee_id)
    `
    )
    .eq("id", tournamentId)
    .single();

  if (error || !row) {
    return { ok: false, error: error?.message || "Tournament not found." };
  }

  return {
    ok: true,
    data: toTournamentCandidate(row as RawTournamentDbRow, "high"),
  };
}

/**
 * Runs Gemini Vision bracket extraction on poster bytes and fuzzy-matches league, series,
 * existing tournament editions, emcees, placements, and existing battles across events.
 */
export async function analyzeTournamentPosterBuffer(params: {
  supabase: ServerSupabaseClient;
  buffer: Buffer;
  mimeType: string;
}): Promise<AnalyzeTournamentPosterResult> {
  const { supabase, buffer, mimeType } = params;
  const base64 = buffer.toString("base64");

  const [extraction, emceesRes, leaguesRes, tournamentsRes] = await Promise.all([
    extractTournamentFromPosterImage(base64, mimeType || "image/webp"),
    supabase.from("emcees").select("id, stage_name, slug, aliases, real_name"),
    supabase.from("organizations").select("id, name, slug, aliases"),
    supabase
      .from("tournaments")
      .select(
        `
        id,
        name,
        slug,
        year,
        organization_id,
        series_id,
        status,
        poster_id,
        logo_id,
        tournament_battles(id, battle_id),
        tournament_placements(placement, emcee_id)
      `
      ),
  ]);

  if (emceesRes.error) {
    console.error("Failed to fetch emcees for tournament matching:", emceesRes.error);
  }
  if (leaguesRes.error) {
    console.error("Failed to fetch organizations for tournament matching:", leaguesRes.error);
  }
  if (tournamentsRes.error) {
    console.error("Failed to fetch tournaments for duplicate detection:", tournamentsRes.error);
  }

  const emcees: EmceeDictionaryItem[] = (emceesRes.data || []).map((e: Record<string, unknown>) => ({
    id: String(e.id),
    stage_name: String(e.stage_name || ""),
    slug: String(e.slug || ""),
    aliases: Array.isArray(e.aliases) ? (e.aliases as string[]) : [],
    real_name: typeof e.real_name === "string" ? e.real_name : null,
  }));

  const leagues: LeagueDictionaryItem[] = (leaguesRes.data || []).map((l: Record<string, unknown>) => ({
    id: String(l.id),
    name: String(l.name || ""),
    slug: String(l.slug || ""),
    aliases: Array.isArray(l.aliases) ? (l.aliases as string[]) : [],
  }));

  const allTournaments = (tournamentsRes.data || []) as RawTournamentDbRow[];

  const emceeMatcher = createEmceeMatcher(emcees);
  const matchedLeague = extraction.league_name
    ? matchLeague(extraction.league_name, leagues)
    : null;
  const matchedLeagueId = matchedLeague?.matched_league_id || null;

  // Identify series roots (rows with series_id === null and no year, or referenced as a series parent)
  const referencedSeriesIds = new Set<string>();
  for (const t of allTournaments) {
    if (t.series_id) referencedSeriesIds.add(t.series_id);
  }
  const seriesRoots = allTournaments.filter(
    (t) =>
      !t.series_id &&
      (referencedSeriesIds.has(t.id) ||
        (!t.year && (!t.tournament_battles || t.tournament_battles.length === 0)))
  );

  // Match tournament series
  let matchedSeries: ResolvedTournamentSeriesMatch | null = null;
  const seriesSearchQuery = extraction.series_name?.trim() || "";
  if (seriesSearchQuery && seriesRoots.length > 0) {
    const scopedRoots = matchedLeagueId
      ? seriesRoots.filter(
          (r) => !r.organization_id || r.organization_id === matchedLeagueId
        )
      : seriesRoots;
    const pool = scopedRoots.length > 0 ? scopedRoots : seriesRoots;
    const seriesFuse = new Fuse(pool, {
      keys: [
        { name: "name", weight: 0.8 },
        { name: "slug", weight: 0.2 },
      ],
      threshold: 0.38,
      includeScore: true,
    });
    const hits = seriesFuse.search(seriesSearchQuery);
    if (hits.length > 0) {
      const top = hits[0];
      matchedSeries = {
        matched_series_id: top.item.id,
        matched_series_name: top.item.name || seriesSearchQuery,
        organization_id: top.item.organization_id || null,
        confidence: (top.score ?? 1) < 0.18 ? "high" : "medium",
      };
    }
  }

  // Match existing tournament editions (exclude abstract undated series roots)
  const editionTournaments = allTournaments.filter(
    (t) =>
      Boolean(t.year) ||
      Boolean(t.series_id) ||
      (Array.isArray(t.tournament_battles) && t.tournament_battles.length > 0)
  );

  const existingTournamentMatches: ExistingTournamentCandidate[] = [];
  const seenTournamentIds = new Set<string>();
  const rawTournamentName = extraction.tournament_name.trim();
  const candidateTournamentSlug = rawTournamentName ? slugify(rawTournamentName) : "";

  // 1. Exact series + year match (strongest signal!)
  if (matchedSeries && extraction.year) {
    for (const t of editionTournaments) {
      if (t.series_id === matchedSeries.matched_series_id && t.year === extraction.year) {
        seenTournamentIds.add(t.id);
        existingTournamentMatches.push(toTournamentCandidate(t, "high"));
      }
    }
  }

  // 2. Exact slug match
  if (candidateTournamentSlug) {
    for (const t of editionTournaments) {
      if (seenTournamentIds.has(t.id)) continue;
      if (t.slug && t.slug.toLowerCase() === candidateTournamentSlug) {
        seenTournamentIds.add(t.id);
        existingTournamentMatches.push(toTournamentCandidate(t, "high"));
      }
    }
  }

  // 3. Fuzzy name/slug match
  if (rawTournamentName && editionTournaments.length > 0) {
    const tournamentFuse = new Fuse(editionTournaments, {
      keys: [
        { name: "name", weight: 0.75 },
        { name: "slug", weight: 0.25 },
      ],
      threshold: 0.35,
      includeScore: true,
    });

    for (const hit of tournamentFuse.search(rawTournamentName).slice(0, 5)) {
      const t = hit.item;
      if (seenTournamentIds.has(t.id)) continue;
      seenTournamentIds.add(t.id);

      const yearMatches =
        !extraction.year || !t.year || t.year === extraction.year;
      const leagueMatches =
        !matchedLeagueId || !t.organization_id || t.organization_id === matchedLeagueId;
      const isHigh = (hit.score ?? 1) < 0.16 && yearMatches && leagueMatches;
      existingTournamentMatches.push(toTournamentCandidate(t, isHigh ? "high" : "medium"));
    }
  }

  existingTournamentMatches.sort((a, b) => {
    if (a.confidence !== b.confidence) return a.confidence === "high" ? -1 : 1;
    return (b.year || 0) - (a.year || 0);
  });
  const topTournamentMatches = existingTournamentMatches.slice(0, 5);

  const highConfTournamentBattleIds = new Set<string>();
  for (const t of topTournamentMatches) {
    if (t.confidence === "high") {
      for (const bId of t.existing_battle_ids) {
        highConfTournamentBattleIds.add(bId);
      }
    }
  }

  // Resolve matchup participants
  let totalParticipants = 0;
  let matchedParticipants = 0;
  let tbdSlots = 0;

  const draftMatchups = extraction.matchups.map((m, idx) => {
    if (m.is_tbd) tbdSlots++;

    const resolvedSides: ResolvedMatchupSide[] = m.sides.map((s) => {
      const participants = s.emcees.map((rawName) => {
        totalParticipants++;
        const normalizedRaw = normalizeStageName(rawName);
        const match = matchEmcee(normalizedRaw, emceeMatcher);
        if (match.confidence !== "unmatched") matchedParticipants++;
        return match;
      });
      return {
        team_side: s.team_side,
        label: s.label || `Side ${s.team_side.toUpperCase()}`,
        participants,
      };
    });

    const sideAName = resolvedSides[0]?.participants
      .map((p) => p.matched_stage_name || p.raw_name)
      .join(" & ");
    const sideBName = resolvedSides[1]?.participants
      .map((p) => p.matched_stage_name || p.raw_name)
      .join(" & ");
    const battleName =
      sideAName && sideBName
        ? `${sideAName} vs ${sideBName}`
        : m.name?.trim() || `${sideAName || "TBD"} vs ${sideBName || "TBD"}`;

    const candidateSlug = m.is_tbd ? "" : battleSlugFromTitle(battleName);

    const sideEmceeIds = resolvedSides.map((s) =>
      s.participants.map((p) => p.matched_emcee_id || "").filter(Boolean)
    );
    const allParticipantsResolved =
      !m.is_tbd &&
      resolvedSides.length >= 2 &&
      resolvedSides.every(
        (s) =>
          s.participants.length > 0 &&
          s.participants.every((p) => Boolean(p.matched_emcee_id))
      );

    return {
      temp_id: `tm-${idx + 1}-${Date.now()}`,
      slot_key: m.slot_key,
      stage: m.stage,
      round_index: m.round_index,
      match_number: m.match_number,
      bracket_side: m.bracket_side,
      feeds_into_slot_key: m.feeds_into_slot_key,
      name: battleName,
      candidate_slug: candidateSlug,
      match_format: m.match_format,
      vocal_format: m.vocal_format,
      winner_side: m.winner_side,
      is_tbd: m.is_tbd,
      sides: resolvedSides,
      sideEmceeIds,
      allParticipantsResolved,
    };
  });

  // Match existing battles in DB across all events for the same year & league
  const existingMatchesMap = await matchExistingBattlesInDb(
    supabase,
    draftMatchups
      .filter((m) => !m.is_tbd)
      .map((m) => ({
        key: m.temp_id,
        sideEmceeIds: m.sideEmceeIds,
        allParticipantsResolved: m.allParticipantsResolved,
        candidateSlug: m.candidate_slug,
      })),
    {
      matchedEventIds: new Set<string>(),
      posterYear: extraction.year,
      matchedLeagueId,
      matchedLeagueIds: matchedLeagueId ? [matchedLeagueId] : [],
    }
  );

  let existingBattleMatches = 0;
  const candidateResolvedMatchups: ResolvedTournamentMatchupItem[] = draftMatchups.map((m) => {
    const rawCandidates = existingMatchesMap.get(m.temp_id) || [];
    // Elevate candidates already linked to the matched existing tournament to the top
    const candidates = rawCandidates
      .map((c) => {
        if (highConfTournamentBattleIds.has(c.id)) {
          return {
            ...c,
            match_reason: "same_event" as const,
            confidence: "high" as const,
          };
        }
        return c;
      })
      .sort((a, b) => {
        const aInTourney = highConfTournamentBattleIds.has(a.id) ? 0 : 1;
        const bInTourney = highConfTournamentBattleIds.has(b.id) ? 0 : 1;
        return aInTourney - bInTourney;
      });

    if (candidates.length > 0) existingBattleMatches++;

    return {
      temp_id: m.temp_id,
      slot_key: m.slot_key,
      stage: m.stage,
      round_index: m.round_index,
      match_number: m.match_number,
      bracket_side: m.bracket_side,
      feeds_into_slot_key: m.feeds_into_slot_key,
      name: m.name,
      candidate_slug: m.candidate_slug,
      match_format: m.match_format,
      vocal_format: m.vocal_format,
      winner_side: m.winner_side,
      is_tbd: m.is_tbd,
      sides: m.sides,
      existing_candidates: candidates,
    };
  });

  // Backfill undecided poster matchups (especially Finals!) from matched existing DB battles' winners
  const undecidedMatchedBattleIds = Array.from(
    new Set(
      candidateResolvedMatchups
        .filter((m) => !m.is_tbd && !m.winner_side)
        .map((m) => {
          const top = m.existing_candidates[0];
          return top && top.confidence === "high" ? top.id : null;
        })
        .filter((id): id is string => Boolean(id))
    )
  );

  const dbBattleWinnersMap = new Map<
    string,
    {
      winner: string[];
      participants: Array<{ emcee_id?: string | null; team_side?: string | null }>;
    }
  >();

  if (undecidedMatchedBattleIds.length > 0) {
    const { data: dbWinnerRows } = await supabase
      .from("battles")
      .select("id, winner, battle_participants(emcee_id, team_side)")
      .in("id", undecidedMatchedBattleIds);

    for (const row of (dbWinnerRows || []) as Array<{
      id: string;
      winner?: string[] | null;
      battle_participants?: Array<{ emcee_id?: string | null; team_side?: string | null }> | null;
    }>) {
      const winnerArr = Array.isArray(row.winner) ? row.winner.filter(Boolean) : [];
      if (winnerArr.length > 0) {
        dbBattleWinnersMap.set(row.id, {
          winner: winnerArr,
          participants: Array.isArray(row.battle_participants)
            ? row.battle_participants
            : [],
        });
      }
    }
  }

  const resolvedMatchups: ResolvedTournamentMatchupItem[] =
    candidateResolvedMatchups.map((m) => {
      if (m.winner_side || m.is_tbd) return m;
      const top = m.existing_candidates[0];
      if (!top || top.confidence !== "high") return m;
      const dbInfo = dbBattleWinnersMap.get(top.id);
      if (!dbInfo) return m;
      const inferredSide = deriveWinnerSideFromDbBattle(
        m.sides,
        dbInfo.participants,
        dbInfo.winner
      );
      return inferredSide ? { ...m, winner_side: inferredSide } : m;
    });

  // Resolve placements from explicit poster champion/runner-up AND decided Finals / 3rd Place matchups (including DB-backfilled winners)
  const resolvedPlacementsByRank = new Map<number, ResolvedTournamentPlacementMatch>();

  if (extraction.champion_emcees.length > 0) {
    resolvedPlacementsByRank.set(1, {
      placement: 1,
      participants: extraction.champion_emcees.map((name) =>
        matchEmcee(normalizeStageName(name), emceeMatcher)
      ),
    });
  }
  if (extraction.runner_up_emcees.length > 0) {
    resolvedPlacementsByRank.set(2, {
      placement: 2,
      participants: extraction.runner_up_emcees.map((name) =>
        matchEmcee(normalizeStageName(name), emceeMatcher)
      ),
    });
  }

  for (const derived of derivePlacementsFromResolvedMatchups(resolvedMatchups)) {
    if (!resolvedPlacementsByRank.has(derived.placement)) {
      resolvedPlacementsByRank.set(derived.placement, derived);
    }
  }

  const resolvedPlacements = Array.from(resolvedPlacementsByRank.values()).sort(
    (a, b) => a.placement - b.placement
  );

  return {
    extraction,
    matchedLeague,
    matchedSeries,
    existingTournamentMatches: topTournamentMatches,
    resolvedMatchups,
    resolvedPlacements,
    stats: {
      totalBattles: resolvedMatchups.length,
      tbdSlots,
      totalParticipants,
      matchedParticipants,
      unmatchedParticipants: totalParticipants - matchedParticipants,
      existingBattleMatches,
    },
  };
}

/**
 * Persists a tournament (create or link), moves staged poster/logo assets, creates/links battles,
 * upserts tournament_battles, wires next_match_id bracket edges, updates placements, and invalidates caches.
 */
export async function saveBulkTournamentFromPoster(params: {
  supabase: ServerSupabaseClient;
  adminClient: AdminSupabaseClient;
  userId: string;
  payload: BulkCreateTournamentPosterPayload;
  uploadedFiles?: StagedUploadedFilesMap | null;
}): Promise<BulkCreateTournamentPosterResult> {
  const { supabase, adminClient, userId, payload, uploadedFiles } = params;
  const { tournament, battles } = payload;
  const tournamentMode: TournamentActionMode = tournament.mode || "create";

  // Validate all supplied temp Storage paths belong strictly to this user
  const allUploadedTempPaths = collectUploadedTempPaths(uploadedFiles);
  for (const path of allUploadedTempPaths) {
    if (!isValidUserTempPath(path, userId)) {
      throw new PosterServiceValidationError(
        "Invalid or unauthorized temporary image storage path.",
        400
      );
    }
  }

  if (tournamentMode === "create") {
    if (!tournament.name?.trim()) {
      throw new PosterServiceValidationError("Tournament name is required.", 400);
    }
    if (!tournament.organization_id) {
      throw new PosterServiceValidationError("Organization / League is required.", 400);
    }
    if (
      tournament.series_id &&
      (!tournament.year || !Number.isInteger(tournament.year) || tournament.year < 1)
    ) {
      throw new PosterServiceValidationError(
        "Year is required when assigning a tournament series.",
        400
      );
    }
  } else if (!tournament.existing_tournament_id) {
    throw new PosterServiceValidationError(
      "Existing tournament ID is required when linking to an existing tournament.",
      400
    );
  }

  // Check series + year uniqueness conflict
  const targetSeriesId = tournament.series_id || null;
  const targetYear =
    typeof tournament.year === "number" && Number.isFinite(tournament.year)
      ? Math.trunc(tournament.year)
      : null;

  if (targetSeriesId && targetYear) {
    let conflictQuery = supabase
      .from("tournaments")
      .select("id")
      .eq("series_id", targetSeriesId)
      .eq("year", targetYear)
      .limit(1);

    if (tournamentMode === "link" && tournament.existing_tournament_id) {
      conflictQuery = conflictQuery.neq("id", tournament.existing_tournament_id);
    }

    const { data: conflictRows } = await conflictQuery;
    if (conflictRows && conflictRows.length > 0) {
      throw new PosterServiceValidationError(
        "This tournament series already has an entry for that year.",
        409
      );
    }
  }

  const movedPaths = new Set<string>();
  let tournamentId: string;
  let tournamentSlug: string;
  let tournamentName = tournament.name?.trim() || "Untitled Tournament";
  let tournamentAction: "created" | "linked" = "created";

  // Helper to move & attach poster or logo image record
  const moveAndAttachTournamentImage = async (options: {
    kind: "poster" | "logo";
    targetTournamentId: string;
    existingImageId: string | null;
    tempFile: { storagePath: string; contentType: string; sizeBytes: number; fileName: string };
    metadata?: { credit?: string; source_url?: string; alt_text?: string; caption?: string };
  }): Promise<string | null> => {
    const baseFileName =
      sanitizeStorageSegment(tournamentName, options.targetTournamentId);
    const ext = getSafeImageExtension(
      options.tempFile.fileName,
      options.tempFile.contentType
    );
    const destPath = `tournaments/${options.targetTournamentId}/${options.kind}/${baseFileName}.${ext}`;

    const moveRes = await moveStorageObjectWithUpsert(
      adminClient,
      options.tempFile.storagePath,
      destPath
    );
    if (!moveRes.ok) {
      console.error(`Failed to move tournament ${options.kind}:`, moveRes.error);
      return null;
    }

    movedPaths.add(options.tempFile.storagePath);
    const { data: pubData } = adminClient.storage
      .from(POSTER_STORAGE_BUCKET)
      .getPublicUrl(destPath);

    const imageValues = {
      file_name: `${baseFileName}.${ext}`,
      storage_path: destPath,
      public_url: pubData.publicUrl,
      file_size_bytes: options.tempFile.sizeBytes || null,
      alt_text: options.metadata?.alt_text?.trim() || null,
      caption: options.metadata?.caption?.trim() || null,
      credit: options.metadata?.credit?.trim() || null,
      source_url: options.metadata?.source_url?.trim() || null,
    };

    if (options.existingImageId) {
      const { data: updatedImg, error: updErr } = await supabase
        .from("images")
        .update(imageValues)
        .eq("id", options.existingImageId)
        .select("id")
        .single();
      if (!updErr && updatedImg) return updatedImg.id;
    }

    const { data: upsertedImg, error: upsertErr } = await supabase
      .from("images")
      .upsert([imageValues], { onConflict: "storage_path" })
      .select("id")
      .single();

    if (upsertErr || !upsertedImg) {
      console.error(`Failed to save tournament ${options.kind} metadata:`, upsertErr);
      return null;
    }

    return upsertedImg.id;
  };

  // STEP 1: Create or Link Tournament
  if (tournamentMode === "link" && tournament.existing_tournament_id) {
    const { data: existingRow, error: existingErr } = await supabase
      .from("tournaments")
      .select("id, name, slug, organization_id, series_id, year, status, poster_id, logo_id")
      .eq("id", tournament.existing_tournament_id)
      .single();

    if (existingErr || !existingRow) {
      throw new PosterServiceValidationError(
        existingErr?.message || "Selected existing tournament could not be found.",
        404
      );
    }

    tournamentId = existingRow.id;
    tournamentSlug = existingRow.slug || slugify(existingRow.name || tournamentName);
    tournamentName = existingRow.name || tournamentName;
    tournamentAction = "linked";

    const tourneyUpdates: Record<string, unknown> = {};
    if (!existingRow.organization_id && tournament.organization_id) {
      tourneyUpdates.organization_id = tournament.organization_id;
    }
    if (!existingRow.series_id && targetSeriesId) {
      tourneyUpdates.series_id = targetSeriesId;
    }
    if (!existingRow.year && targetYear) {
      tourneyUpdates.year = targetYear;
    }
    if (existingRow.status === "draft" && tournament.status === "published") {
      tourneyUpdates.status = "published";
    }

    const shouldAttachPoster =
      Boolean(uploadedFiles?.poster?.storagePath) &&
      (!existingRow.poster_id || Boolean(tournament.replace_poster));
    if (shouldAttachPoster && uploadedFiles?.poster) {
      const posterId = await moveAndAttachTournamentImage({
        kind: "poster",
        targetTournamentId: tournamentId,
        existingImageId: existingRow.poster_id || null,
        tempFile: uploadedFiles.poster,
        metadata: payload.poster_metadata,
      });
      if (posterId) {
        tourneyUpdates.poster_id = posterId;
      }
    }

    if (uploadedFiles?.logo?.storagePath) {
      const logoId = await moveAndAttachTournamentImage({
        kind: "logo",
        targetTournamentId: tournamentId,
        existingImageId: existingRow.logo_id || null,
        tempFile: uploadedFiles.logo,
        metadata: payload.logo_metadata,
      });
      if (logoId) {
        tourneyUpdates.logo_id = logoId;
      }
    }

    if (Object.keys(tourneyUpdates).length > 0) {
      const { error: updErr } = await supabase
        .from("tournaments")
        .update(tourneyUpdates)
        .eq("id", tournamentId);
      if (updErr) {
        throw new Error(`Failed to update linked tournament: ${updErr.message}`);
      }
    }
  } else {
    let baseSlug = tournament.slug?.trim()
      ? slugify(tournament.slug)
      : slugify(tournamentName);
    if (!baseSlug) baseSlug = `tournament-${Date.now().toString().slice(-4)}`;

    const { data: existingSlugRow } = await supabase
      .from("tournaments")
      .select("id")
      .eq("slug", baseSlug)
      .maybeSingle();

    if (existingSlugRow) {
      baseSlug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    }

    const { data: createdTournament, error: createErr } = await supabase
      .from("tournaments")
      .insert([
        {
          name: tournamentName,
          slug: baseSlug,
          organization_id: tournament.organization_id,
          series_id: targetSeriesId,
          year: targetYear,
          status: tournament.status || "published",
        },
      ])
      .select("id, slug")
      .single();

    if (createErr || !createdTournament) {
      throw new Error(createErr?.message || "Failed to create tournament.");
    }

    tournamentId = createdTournament.id;
    tournamentSlug = createdTournament.slug;
    tournamentAction = "created";

    const imageLinks: Record<string, string> = {};
    if (uploadedFiles?.poster?.storagePath) {
      const posterId = await moveAndAttachTournamentImage({
        kind: "poster",
        targetTournamentId: tournamentId,
        existingImageId: null,
        tempFile: uploadedFiles.poster,
        metadata: payload.poster_metadata,
      });
      if (posterId) imageLinks.poster_id = posterId;
    }

    if (uploadedFiles?.logo?.storagePath) {
      const logoId = await moveAndAttachTournamentImage({
        kind: "logo",
        targetTournamentId: tournamentId,
        existingImageId: null,
        tempFile: uploadedFiles.logo,
        metadata: payload.logo_metadata,
      });
      if (logoId) imageLinks.logo_id = logoId;
    }

    if (Object.keys(imageLinks).length > 0) {
      await supabase
        .from("tournaments")
        .update(imageLinks)
        .eq("id", tournamentId);
    }
  }

  // STEP 2: Create / Link Battles & Upsert tournament_battles
  let createdBattles = 0;
  let linkedBattles = 0;
  let skippedBattles = 0;

  const slotKeyToTbId = new Map<string, string>();
  const savedSlotsForWiring: Array<{
    slotKey: string;
    tbId: string;
    feedsIntoSlotKey: string | null;
    stage: string;
  }> = [];

  for (let i = 0; i < battles.length; i++) {
    const b = battles[i];
    const actionMode: BattleActionMode = b.action_mode || "create";

    if (actionMode === "skip") {
      skippedBattles++;
      continue;
    }

    if (actionMode === "link" && b.existing_battle_id) {
      const { data: existingBattle, error: fetchErr } = await supabase
        .from("battles")
        .select(
          `
          id,
          event_id,
          winner,
          status,
          division_id,
          host_id,
          guest_host_name,
          tournament_battles(id, tournament_id)
        `
        )
        .eq("id", b.existing_battle_id)
        .single();

      if (fetchErr || !existingBattle) {
        console.error(
          `Failed to fetch existing battle "${b.name}" (${b.existing_battle_id}):`,
          fetchErr
        );
        continue;
      }

      const battleUpdates: Record<string, unknown> = {};
      const existingWinners = Array.isArray(existingBattle.winner)
        ? existingBattle.winner
        : [];
      const incomingWinners = Array.isArray(b.winner)
        ? b.winner.filter(Boolean)
        : [];

      // Safe backfill: only write winner if empty OR overwrite_winner explicitly checked
      if (
        incomingWinners.length > 0 &&
        (existingWinners.length === 0 || Boolean(b.overwrite_winner))
      ) {
        battleUpdates.winner = incomingWinners;
      }
      if (!existingBattle.event_id && b.event_id) {
        battleUpdates.event_id = b.event_id;
      }
      if (!existingBattle.division_id && b.division_id) {
        battleUpdates.division_id = b.division_id;
      }
      if (!existingBattle.host_id && b.host_id) {
        battleUpdates.host_id = b.host_id;
      }
      if (!existingBattle.guest_host_name && b.guest_host_name) {
        battleUpdates.guest_host_name = b.guest_host_name;
      }
      const targetBattleStatus = b.status || tournament.status || "published";
      if (existingBattle.status === "draft" && targetBattleStatus === "published") {
        battleUpdates.status = "published";
      }

      if (Object.keys(battleUpdates).length > 0) {
        const { error: updBattleErr } = await supabase
          .from("battles")
          .update(battleUpdates)
          .eq("id", existingBattle.id);
        if (updBattleErr) {
          console.error(`Failed to update linked battle "${b.name}":`, updBattleErr);
        }
      }

      const existingLinks = Array.isArray(existingBattle.tournament_battles)
        ? (existingBattle.tournament_battles as Array<{ id: string; tournament_id: string }>)
        : [];
      const existingLinkForThisTourney = existingLinks.find(
        (tb) => tb.tournament_id === tournamentId
      );

      let tbId: string | null = null;
      if (existingLinkForThisTourney) {
        const { error: updTbErr } = await supabase
          .from("tournament_battles")
          .update({
            stage: b.stage || null,
            match_number: b.match_number || null,
          })
          .eq("id", existingLinkForThisTourney.id);
        if (!updTbErr) {
          tbId = existingLinkForThisTourney.id;
        }
      } else {
        const { data: insertedTb, error: insTbErr } = await supabase
          .from("tournament_battles")
          .insert({
            tournament_id: tournamentId,
            battle_id: existingBattle.id,
            stage: b.stage || null,
            match_number: b.match_number || null,
          })
          .select("id")
          .single();
        if (!insTbErr && insertedTb) {
          tbId = insertedTb.id;
        } else if (insTbErr) {
          console.error(`Failed to attach existing battle "${b.name}" to tournament:`, insTbErr);
        }
      }

      if (tbId) {
        slotKeyToTbId.set(b.slot_key, tbId);
        savedSlotsForWiring.push({
          slotKey: b.slot_key,
          tbId,
          feedsIntoSlotKey: b.feeds_into_slot_key || null,
          stage: b.stage,
        });
      }

      linkedBattles++;
      continue;
    }

    // Create New Battle
    let candidateSlug = b.slug ? slugify(b.slug) : battleSlugFromTitle(b.name);
    if (!candidateSlug) candidateSlug = `battle-${i + 1}`;

    const { data: existingBattleSlug } = await supabase
      .from("battles")
      .select("id")
      .eq("slug", candidateSlug)
      .maybeSingle();

    if (existingBattleSlug) {
      const suffix = targetYear ? String(targetYear) : Date.now().toString().slice(-4);
      const suffixedSlug = `${candidateSlug}-${suffix}`;
      const { data: secondCheck } = await supabase
        .from("battles")
        .select("id")
        .eq("slug", suffixedSlug)
        .maybeSingle();
      candidateSlug = secondCheck
        ? `${candidateSlug}-${Date.now().toString().slice(-4)}`
        : suffixedSlug;
    }

    const { data: createdBattle, error: battleErr } = await supabase
      .from("battles")
      .insert([
        {
          name: b.name.trim() || null,
          slug: candidateSlug,
          event_id: b.event_id || null,
          match_format: b.match_format || "1v1",
          vocal_format: b.vocal_format || "a_cappella",
          primary_language: b.primary_language || "Tagalog",
          is_promo: false,
          is_tryout: false,
          division_id: b.division_id || null,
          host_id: b.host_id || null,
          guest_host_name: b.guest_host_name || null,
          winner: b.winner && b.winner.length > 0 ? b.winner : null,
          status: b.status || tournament.status || "published",
        },
      ])
      .select("id")
      .single();

    if (battleErr || !createdBattle) {
      console.error(`Failed to insert tournament battle "${b.name}":`, battleErr);
      continue;
    }

    createdBattles++;

    if (Array.isArray(b.participants) && b.participants.length > 0) {
      const participantRows = b.participants
        .filter((p) => p.emcee_id || (p.guest_name && p.guest_name.trim()))
        .map((p) => ({
          battle_id: createdBattle.id,
          emcee_id: p.emcee_id || null,
          guest_name: p.emcee_id ? null : p.guest_name?.trim() || null,
          team_side: p.team_side || "a",
          billed_as: p.billed_as || null,
          representing_organization_id: p.representing_organization_id || null,
          is_unofficial: Boolean(p.is_unofficial),
        }));

      if (participantRows.length > 0) {
        const { error: partErr } = await supabase
          .from("battle_participants")
          .insert(participantRows);
        if (partErr) {
          console.error(`Failed to insert participants for battle "${b.name}":`, partErr);
        }
      }
    }

    const { data: insertedTb, error: tbErr } = await supabase
      .from("tournament_battles")
      .insert({
        tournament_id: tournamentId,
        battle_id: createdBattle.id,
        stage: b.stage || null,
        match_number: b.match_number || null,
      })
      .select("id")
      .single();

    if (!tbErr && insertedTb) {
      slotKeyToTbId.set(b.slot_key, insertedTb.id);
      savedSlotsForWiring.push({
        slotKey: b.slot_key,
        tbId: insertedTb.id,
        feedsIntoSlotKey: b.feeds_into_slot_key || null,
        stage: b.stage,
      });
    } else if (tbErr) {
      console.error(`Failed to insert tournament_battles row for "${b.name}":`, tbErr);
    }
  }

  // STEP 3: Wire next_match_id bracket topology edges
  let wiredBracketEdges = 0;
  for (const slot of savedSlotsForWiring) {
    if (!slot.feedsIntoSlotKey) {
      if (slot.stage === "Finals" || slot.stage === "3rd Place") {
        await supabase
          .from("tournament_battles")
          .update({ next_match_id: null })
          .eq("id", slot.tbId);
      }
      continue;
    }

    const parentTbId = slotKeyToTbId.get(slot.feedsIntoSlotKey);
    if (parentTbId && parentTbId !== slot.tbId) {
      const { error: wireErr } = await supabase
        .from("tournament_battles")
        .update({ next_match_id: parentTbId })
        .eq("id", slot.tbId);
      if (!wireErr) {
        wiredBracketEdges++;
      }
    }
  }

  // STEP 4: Save Tournament Placements (from explicit payload OR auto-derived from decided Finals / 3rd Place)
  let savedPlacementsCount = 0;
  let effectivePlacements = Array.isArray(payload.placements)
    ? payload.placements.filter(
        (p) => typeof p.placement === "number" && Array.isArray(p.emcee_ids) && p.emcee_ids.length > 0
      )
    : [];

  if (effectivePlacements.length === 0 && !payload.update_placements) {
    const derivedFromFinals: Array<{ placement: number; emcee_ids: string[] }> = [];
    const finalsBattle = battles.find(
      (b) =>
        b.action_mode !== "skip" &&
        b.stage.toLowerCase() === "finals" &&
        Array.isArray(b.winner) &&
        b.winner.some((w) => w === "a" || w === "b")
    );
    if (finalsBattle && finalsBattle.winner) {
      const winSide = finalsBattle.winner.find((w) => w === "a" || w === "b");
      if (winSide) {
        const champIds = finalsBattle.participants
          .filter((p) => p.team_side === winSide && p.emcee_id)
          .map((p) => p.emcee_id as string);
        const runnerUpIds = finalsBattle.participants
          .filter((p) => p.team_side !== winSide && p.emcee_id)
          .map((p) => p.emcee_id as string);
        if (champIds.length > 0) {
          derivedFromFinals.push({ placement: 1, emcee_ids: champIds });
        }
        if (runnerUpIds.length > 0) {
          derivedFromFinals.push({ placement: 2, emcee_ids: runnerUpIds });
        }
      }
    }
    const thirdBattle = battles.find(
      (b) =>
        b.action_mode !== "skip" &&
        (b.stage.toLowerCase().includes("3rd") || b.stage.toLowerCase().includes("third")) &&
        Array.isArray(b.winner) &&
        b.winner.some((w) => w === "a" || w === "b")
    );
    if (thirdBattle && thirdBattle.winner) {
      const winSide = thirdBattle.winner.find((w) => w === "a" || w === "b");
      if (winSide) {
        const thirdIds = thirdBattle.participants
          .filter((p) => p.team_side === winSide && p.emcee_id)
          .map((p) => p.emcee_id as string);
        if (thirdIds.length > 0) {
          derivedFromFinals.push({ placement: 3, emcee_ids: thirdIds });
        }
      }
    }
    effectivePlacements = derivedFromFinals;
  }

  const shouldWritePlacements =
    Boolean(payload.update_placements) || effectivePlacements.length > 0;

  if (shouldWritePlacements) {
    await supabase
      .from("tournament_placements")
      .delete()
      .eq("tournament_id", tournamentId);

    const placementRecords: Array<{
      tournament_id: string;
      emcee_id: string;
      placement: number;
    }> = [];

    for (const p of effectivePlacements) {
      if (typeof p.placement !== "number" || !Array.isArray(p.emcee_ids)) continue;
      for (const emceeId of p.emcee_ids) {
        if (emceeId) {
          placementRecords.push({
            tournament_id: tournamentId,
            emcee_id: emceeId,
            placement: Math.trunc(p.placement),
          });
        }
      }
    }

    if (placementRecords.length > 0) {
      const { error: placementErr } = await supabase
        .from("tournament_placements")
        .insert(placementRecords);
      if (!placementErr) {
        savedPlacementsCount = placementRecords.length;
      } else {
        console.error("Failed to save tournament placements:", placementErr);
      }
    }
  }

  // STEP 5: Auto-promote draft emcees referenced by published battles or placements
  const publishedEmceeIds: string[] = [];
  for (const b of battles) {
    if (b.action_mode === "skip") continue;
    const finalStatus = b.status || tournament.status || "published";
    if (finalStatus === "published") {
      for (const p of b.participants || []) {
        if (p.emcee_id) publishedEmceeIds.push(p.emcee_id);
      }
    }
  }
  if ((tournament.status || "published") === "published") {
    for (const p of effectivePlacements) {
      for (const emceeId of p.emcee_ids || []) {
        if (emceeId) publishedEmceeIds.push(emceeId);
      }
    }
  }

  if (publishedEmceeIds.length > 0) {
    const uniqueEmceeIds = Array.from(new Set(publishedEmceeIds));
    await supabase
      .from("emcees")
      .update({ status: "published", updated_at: new Date().toISOString() })
      .in("id", uniqueEmceeIds)
      .eq("status", "draft");

    try {
      revalidateTag("emcees", "max");
      revalidatePath("/admin/emcees");
      revalidatePath("/emcees");
      revalidatePath("/emcees/all");
    } catch {
      // Ignore cache revalidation errors outside request scope
    }
  }

  // Cleanup any unmoved temporary uploads
  const leftoverTempPaths = allUploadedTempPaths.filter((p) => !movedPaths.has(p));
  if (leftoverTempPaths.length > 0) {
    await cleanupUserTempPaths(adminClient, leftoverTempPaths, userId);
  }

  try {
    revalidateTag("tournaments", "max");
    revalidateTag("battles", "max");
  } catch {
    // Ignore cache revalidation errors outside request scope
  }
  try {
    revalidatePath("/admin/tournaments");
    revalidatePath("/admin/battles");
    revalidatePath("/tournaments");
    revalidatePath("/tournaments/all");
    revalidatePath(`/tournament/${tournamentSlug}`);
  } catch {
    // Ignore path revalidation errors outside request scope
  }

  return {
    tournamentId,
    tournamentSlug,
    tournamentAction,
    totalBattles: createdBattles + linkedBattles,
    createdBattles,
    linkedBattles,
    skippedBattles,
    wiredBracketEdges,
    savedPlacementsCount,
  };
}
