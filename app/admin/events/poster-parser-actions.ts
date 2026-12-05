"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath, revalidateTag } from "next/cache";
import Fuse from "fuse.js";
import { extractEventFromPosterImage, PosterExtractionResult } from "@/lib/admin/poster-extractor";
import {
  EventOrganizerInput,
  normalizeEventOrganizers,
  resolveFallbackOrganizationId,
  syncEventOrganizations,
} from "@/lib/admin/event-organizations";
import {
  createEmceeMatcher,
  matchEmcee,
  matchLeague,
  ResolvedEmceeMatch,
  ResolvedLeagueMatch,
  EmceeDictionaryItem,
  LeagueDictionaryItem,
} from "@/lib/admin/entity-matcher";
import { battleSlugFromTitle } from "@/lib/utils/battle-slug";
import { normalizeStageName } from "@/lib/utils/stage-name";
import type {
  BattleActionMode,
  EventActionMode,
  ExistingBattleCandidate,
  ExistingEventCandidate,
} from "@/components/admin/modals/poster-generator/types";

export interface ResolvedMatchupSide {
  team_side: string; // "a", "b", "c", "d", "e", "f", ...
  label?: string | null;
  participants: ResolvedEmceeMatch[];
}

export interface ResolvedMatchupItem {
  temp_id: string;
  sides: ResolvedMatchupSide[];
  match_format: string;
  vocal_format: string;
  day_label?: string | null;
  tournament_id?: string | null;
  tournament_name?: string | null;
  tournament_stage?: string | null;
  is_promo?: boolean;
  is_tryout?: boolean;
  name: string;
  candidate_slug: string;
  existing_candidates: ExistingBattleCandidate[];
}

export interface AnalyzePosterResult {
  extraction: PosterExtractionResult;
  matchedLeague: ResolvedLeagueMatch | null;
  matchedLeagues: ResolvedLeagueMatch[];
  existingEventMatches: ExistingEventCandidate[];
  resolvedMatchups: ResolvedMatchupItem[];
  stats: {
    totalBattles: number;
    totalParticipants: number;
    matchedParticipants: number;
    unmatchedParticipants: number;
    existingBattleMatches: number;
  };
}

export interface BulkPosterBattlePayload {
  action_mode?: BattleActionMode;
  existing_battle_id?: string | null;
  reassign_event?: boolean;
  name: string;
  slug: string;
  match_format: string;
  vocal_format: string;
  primary_language?: string | null;
  day_label?: string | null;
  division_id?: string | null;
  tournament_id?: string | null;
  tournament_stage?: string | null;
  is_promo?: boolean;
  is_tryout?: boolean;
  host_id?: string | null;
  guest_host_name?: string | null;
  winner?: string[] | null;
  status: "published" | "draft" | "unlisted";
  cover_image_alt?: string | null;
  cover_image_caption?: string | null;
  cover_image_credit?: string | null;
  cover_image_source_url?: string | null;
  posters?: Array<{
    file_key: string;
    is_main: boolean;
    sort_order: number;
    alt_text?: string | null;
    caption?: string | null;
    credit?: string | null;
    source_url?: string | null;
  }>;
  participants: Array<{
    emcee_id?: string | null;
    guest_name?: string | null;
    team_side: string;
    billed_as?: string | null;
    representing_organization_id?: string | null;
    is_unofficial?: boolean;
  }>;
}

export interface BulkCreateEventPosterPayload {
  event: {
    mode?: EventActionMode;
    existing_event_id?: string | null;
    replace_poster?: boolean;
    name: string;
    slug?: string | null;
    organization_id?: string | null;
    organizers?: Array<{ organization_id: string; is_primary?: boolean; sort_order?: number }>;
    series_id?: string | null;
    parent_event_id?: string | null;
    year?: number | null;
    venue_name?: string | null;
    address?: string | null;
    google_maps_url?: string | null;
    city?: string | null;
    country?: string | null;
    description?: string | null;
    status: "published" | "draft" | "unlisted";
  };
  split_config: {
    is_split: boolean;
    days: Array<{
      day_label: string;
      existing_event_id?: string | null;
      custom_name?: string;
      slug?: string;
      date: string;
      year?: number | null;
      venue_name?: string | null;
      address?: string | null;
      google_maps_url?: string | null;
      city?: string | null;
      country?: string | null;
      description?: string | null;
      status?: "published" | "draft" | "unlisted";
    }>;
    single_date?: string | null;
  };
  battles: BulkPosterBattlePayload[];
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

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function sanitizeForStorageFileName(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Computes an order-invariant canonical signature for a battle lineup.
 * Example: [[e2], [e1]] and [[e1], [e2]] both produce "e1|e2".
 * Returns null if fewer than 2 sides or any side is empty.
 */
function computeLineupSignature(sides: string[][]): string | null {
  const cleanedSides = sides
    .map((side) => side.map((id) => id.trim()).filter(Boolean).sort())
    .filter((side) => side.length > 0);
  if (cleanedSides.length < 2) return null;
  return cleanedSides.map((s) => s.join("&")).sort().join("|");
}

function computeLineupSignatureFromDbRows(
  rows: Array<{ emcee_id: string | null; team_side: string | null }>
): string | null {
  const bySide = new Map<string, string[]>();
  for (const r of rows) {
    if (!r.emcee_id) continue;
    const side = (r.team_side || "a").toLowerCase().trim();
    const list = bySide.get(side) || [];
    list.push(r.emcee_id);
    bySide.set(side, list);
  }
  return computeLineupSignature(Array.from(bySide.values()));
}

const MATCH_REASON_PRIORITY: Record<ExistingBattleCandidate["match_reason"], number> = {
  same_event: 0,
  unassigned_event: 1,
  same_year_lineup: 2,
  rematch_lineup: 3,
  slug_match: 4,
};

function extractNormalizedEventOrganizers(ev: {
  organization_id?: string | null;
  event_organizations?: Array<{
    organization_id?: string | null;
    is_primary?: boolean | null;
    sort_order?: number | null;
  }> | null;
} | null | undefined): EventOrganizerInput[] {
  if (!ev) return [];
  const rawRows = Array.isArray(ev.event_organizations)
    ? ev.event_organizations.map((row) => ({
        organization_id: row.organization_id,
        is_primary: Boolean(row.is_primary),
        sort_order: row.sort_order ?? 0,
      }))
    : [];
  const normalized = normalizeEventOrganizers(rawRows);
  if (normalized.length > 0) return normalized;
  if (ev.organization_id) {
    return [
      {
        organization_id: ev.organization_id,
        is_primary: true,
        sort_order: 0,
      },
    ];
  }
  return [];
}

async function matchExistingBattlesInDb(
  supabase: any,
  items: Array<{
    key: string;
    sideEmceeIds: string[][];
    allParticipantsResolved: boolean;
    candidateSlug: string;
  }>,
  context: {
    matchedEventIds: Set<string>;
    posterYear: number | null;
    matchedLeagueId: string | null;
    matchedLeagueIds?: string[];
  }
): Promise<Map<string, ExistingBattleCandidate[]>> {
  const resultMap = new Map<string, ExistingBattleCandidate[]>();
  for (const item of items) {
    resultMap.set(item.key, []);
  }
  if (items.length === 0) return resultMap;

  const uniqueEmceeIds = new Set<string>();
  const uniqueSlugs = new Set<string>();

  for (const item of items) {
    for (const side of item.sideEmceeIds) {
      for (const id of side) {
        if (id) uniqueEmceeIds.add(id);
      }
    }
    if (item.candidateSlug) {
      uniqueSlugs.add(item.candidateSlug);
    }
  }

  const [participantsRes, slugMatchesRes] = await Promise.all([
    uniqueEmceeIds.size > 0
      ? supabase
          .from("battle_participants")
          .select("battle_id, emcee_id")
          .in("emcee_id", Array.from(uniqueEmceeIds))
      : Promise.resolve({ data: [], error: null }),
    uniqueSlugs.size > 0
      ? supabase
          .from("battles")
          .select("id, slug")
          .in("slug", Array.from(uniqueSlugs))
      : Promise.resolve({ data: [], error: null }),
  ]);

  const battleToEmcees = new Map<string, Set<string>>();
  for (const row of (participantsRes.data || []) as Array<{ battle_id: string; emcee_id: string }>) {
    if (!row.battle_id || !row.emcee_id) continue;
    let set = battleToEmcees.get(row.battle_id);
    if (!set) {
      set = new Set<string>();
      battleToEmcees.set(row.battle_id, set);
    }
    set.add(row.emcee_id);
  }

  // Collect candidate battle IDs that contain all resolved emcees of at least one item OR match a slug
  const candidateBattleIds = new Set<string>();

  for (const row of (slugMatchesRes.data || []) as Array<{ id: string; slug: string }>) {
    if (row.id) candidateBattleIds.add(row.id);
  }

  for (const item of items) {
    if (!item.allParticipantsResolved) continue;
    const requiredEmcees = item.sideEmceeIds.flat().filter(Boolean);
    if (requiredEmcees.length < 2) continue;

    for (const [battleId, emceeSet] of battleToEmcees.entries()) {
      if (requiredEmcees.every((id) => emceeSet.has(id))) {
        candidateBattleIds.add(battleId);
      }
    }
  }

  if (candidateBattleIds.size === 0) return resultMap;

  // Fetch full metadata only for matched candidate battle IDs
  const { data: candidateRows, error: candErr } = await supabase
    .from("battles")
    .select(
      `
      id,
      name,
      slug,
      event_id,
      match_format,
      status,
      poster_id,
      event:event_id(id, event_name, date, year, organization_id, event_organizations(organization_id)),
      battle_participants(emcee_id, team_side),
      battle_posters(id),
      battle_youtube_parts(id),
      tournament_battles(tournament_id, stage)
    `
    )
    .in("id", Array.from(candidateBattleIds));

  if (candErr || !candidateRows) {
    console.error("Failed to fetch candidate existing battles:", candErr);
    return resultMap;
  }

  // Precompute canonical signatures for each candidate battle
  const preparedCandidates = (candidateRows as any[]).map((row) => {
    const ev = Array.isArray(row.event) ? row.event[0] : row.event;
    const tb = Array.isArray(row.tournament_battles) ? row.tournament_battles[0] : row.tournament_battles;
    const posters = Array.isArray(row.battle_posters) ? row.battle_posters : [];
    const videos = Array.isArray(row.battle_youtube_parts) ? row.battle_youtube_parts : [];
    const participants = Array.isArray(row.battle_participants) ? row.battle_participants : [];

    const eventYear: number | null =
      ev?.year ?? (ev?.date ? new Date(ev.date).getFullYear() : null);
    const orgIds = Array.from(
      new Set<string>(
        [
          ev?.organization_id,
          ...(Array.isArray(ev?.event_organizations)
            ? ev.event_organizations.map((eo: any) => eo.organization_id)
            : []),
        ].filter(Boolean)
      )
    );

    return {
      row,
      ev,
      tb,
      eventYear,
      orgId: ev?.organization_id || null,
      orgIds,
      signature: computeLineupSignatureFromDbRows(participants),
      hasPoster: Boolean(row.poster_id) || posters.length > 0,
      hasVideo: videos.length > 0,
    };
  });

  const targetLeagueIds = Array.from(
    new Set<string>(
      [
        ...(context.matchedLeagueIds || []),
        ...(context.matchedLeagueId ? [context.matchedLeagueId] : []),
      ].filter(Boolean)
    )
  );

  // Match each staged item against prepared candidates
  for (const item of items) {
    const itemSig = item.allParticipantsResolved
      ? computeLineupSignature(item.sideEmceeIds)
      : null;

    const matched: ExistingBattleCandidate[] = [];

    for (const c of preparedCandidates) {
      const isLineupMatch = Boolean(itemSig && c.signature && itemSig === c.signature);
      const isSlugMatch = Boolean(item.candidateSlug && c.row.slug === item.candidateSlug);

      if (!isLineupMatch && !isSlugMatch) continue;

      let match_reason: ExistingBattleCandidate["match_reason"];
      let confidence: ExistingBattleCandidate["confidence"];

      if (isLineupMatch) {
        if (c.row.event_id && context.matchedEventIds.has(c.row.event_id)) {
          match_reason = "same_event";
          confidence = "high";
        } else if (!c.row.event_id) {
          match_reason = "unassigned_event";
          confidence = "high";
        } else if (
          context.posterYear &&
          c.eventYear &&
          Math.abs(c.eventYear - context.posterYear) <= 1 &&
          (targetLeagueIds.length === 0 ||
            c.orgIds.length === 0 ||
            c.orgIds.some((id) => targetLeagueIds.includes(id)))
        ) {
          match_reason = "same_year_lineup";
          confidence = "high";
        } else {
          match_reason = "rematch_lineup";
          confidence = "medium";
        }
      } else {
        match_reason = "slug_match";
        confidence = "low";
      }

      matched.push({
        id: c.row.id,
        name: c.row.name || null,
        slug: c.row.slug,
        event_id: c.row.event_id || null,
        event_name: c.ev?.event_name || null,
        event_date: c.ev?.date || null,
        event_year: c.eventYear,
        match_format: c.row.match_format || null,
        status: c.row.status || null,
        has_poster: c.hasPoster,
        has_video: c.hasVideo,
        tournament_id: c.tb?.tournament_id || null,
        tournament_stage: c.tb?.stage || null,
        match_reason,
        confidence,
      });
    }

    matched.sort((a, b) => MATCH_REASON_PRIORITY[a.match_reason] - MATCH_REASON_PRIORITY[b.match_reason]);
    resultMap.set(item.key, matched);
  }

  return resultMap;
}

/**
 * Step 1 Server Action: Ingests poster image, runs Gemini Vision OCR, and fuzzy matches against Supabase.
 */
export async function analyzeEventPosterAction(
  formData: FormData
): Promise<{ ok: true; data: AnalyzePosterResult } | { ok: false; error: string }> {
  try {
    const file = formData.get("poster_image") as File | null;
    if (!file || file.size === 0) {
      return { ok: false, error: "No poster image file provided." };
    }

    // Convert file buffer to base64
    const buffer = Buffer.from(await file.arrayBuffer());
    const base64 = buffer.toString("base64");
    const mimeType = file.type || "image/jpeg";

    // Call Gemini 2.5 Flash Vision & load lookup dictionaries in parallel
    const supabase = await createClient();

    const [extraction, emceesRes, leaguesRes, tournamentsRes, eventsRes] = await Promise.all([
      extractEventFromPosterImage(base64, mimeType),
      supabase
        .from("emcees")
        .select("id, stage_name, slug, aliases, real_name"),
      supabase
        .from("organizations")
        .select("id, name, slug, aliases"),
      supabase
        .from("tournaments")
        .select("id, name, slug, year"),
      supabase
        .from("events")
        .select(
          "id, event_name, slug, date, year, organization_id, series_id, parent_event_id, poster_id, venue_name, address, city, country, google_maps_url, description, status, event_organizations(organization_id, is_primary, sort_order)"
        ),
    ]);

    if (emceesRes.error) {
      console.error("Failed to fetch emcees for matching:", emceesRes.error);
    }
    if (leaguesRes.error) {
      console.error("Failed to fetch organizations for matching:", leaguesRes.error);
    }
    if (tournamentsRes.error) {
      console.error("Failed to fetch tournaments for matching:", tournamentsRes.error);
    }
    if (eventsRes.error) {
      console.error("Failed to fetch events for duplicate detection:", eventsRes.error);
    }

    const emcees: EmceeDictionaryItem[] = (emceesRes.data || []).map((e: any) => ({
      id: e.id,
      stage_name: e.stage_name,
      slug: e.slug,
      aliases: e.aliases || [],
      real_name: e.real_name || null,
    }));

    const leagues: LeagueDictionaryItem[] = (leaguesRes.data || []).map((l: any) => ({
      id: l.id,
      name: l.name,
      slug: l.slug,
      aliases: l.aliases || [],
    }));

    const tournaments = (tournamentsRes.data || []).map((t: any) => ({
      id: t.id,
      name: t.name || "",
      slug: t.slug || "",
      year: t.year || null,
    }));

    const allEvents = (eventsRes.data || []) as any[];

    // Create Matchers
    const emceeMatcher = createEmceeMatcher(emcees);
    const rawExtractedLeagues =
      Array.isArray(extraction.league_names) && extraction.league_names.length > 0
        ? extraction.league_names
        : extraction.league_name
          ? [extraction.league_name]
          : [];
    const matchedLeaguesRaw = rawExtractedLeagues
      .map((name) => matchLeague(name, leagues))
      .filter((m): m is ResolvedLeagueMatch => Boolean(m));
    const seenLeagueIds = new Set<string>();
    const matchedLeagues: ResolvedLeagueMatch[] = [];
    for (const match of matchedLeaguesRaw) {
      if (match.matched_league_id) {
        if (seenLeagueIds.has(match.matched_league_id)) continue;
        seenLeagueIds.add(match.matched_league_id);
      }
      matchedLeagues.push(match);
    }
    const matchedLeague = matchedLeagues[0] || null;
    const matchedLeagueIds = Array.from(seenLeagueIds);
    const tournamentMatcher = new Fuse(tournaments, {
      keys: [{ name: "name", weight: 0.8 }, { name: "slug", weight: 0.2 }],
      threshold: 0.45,
    });

    // Determine poster year from extracted dates
    let posterYear: number | null = null;
    if (extraction.dates?.[0]?.date_str) {
      const parsed = new Date(extraction.dates[0].date_str).getFullYear();
      if (!isNaN(parsed)) posterYear = parsed;
    }

    // Match existing events (exact slug + fuzzy event_name)
    const existingEventMatches: ExistingEventCandidate[] = [];
    const seenEventIds = new Set<string>();
    const rawEventName = extraction.event_name?.trim() || "";
    const candidateEventSlug = rawEventName ? slugify(rawEventName) : "";

    const toEventCandidate = (
      ev: any,
      confidence: "high" | "medium"
    ): ExistingEventCandidate => {
      const normalizedOrgs = extractNormalizedEventOrganizers(ev);
      return {
        id: ev.id,
        event_name: ev.event_name || "",
        slug: ev.slug || "",
        date: ev.date || null,
        year: ev.year ?? (ev.date ? new Date(ev.date).getFullYear() : null),
        organization_id: ev.organization_id || null,
        organization_ids: normalizedOrgs.map((o) => o.organization_id),
        organizers: normalizedOrgs,
        series_id: ev.series_id || null,
        parent_event_id: ev.parent_event_id || null,
        venue_name: ev.venue_name || null,
        address: ev.address || null,
        city: ev.city || null,
        country: ev.country || null,
        google_maps_url: ev.google_maps_url || null,
        description: ev.description || null,
        status: ev.status || null,
        has_poster: Boolean(ev.poster_id),
        confidence,
        child_events: allEvents
          .filter((c) => c.parent_event_id === ev.id)
          .map((c) => ({
            id: c.id,
            event_name: c.event_name || "",
            slug: c.slug || "",
            date: c.date || null,
          })),
      };
    };

    if (candidateEventSlug) {
      // 1. Exact slug match
      for (const ev of allEvents) {
        if (ev.slug && ev.slug.toLowerCase() === candidateEventSlug) {
          seenEventIds.add(ev.id);
          existingEventMatches.push(toEventCandidate(ev, "high"));
        }
      }

      // 2. Fuzzy event name match
      const eventFuse = new Fuse(allEvents, {
        keys: [
          { name: "event_name", weight: 0.75 },
          { name: "slug", weight: 0.25 },
        ],
        threshold: 0.35,
        includeScore: true,
      });

      const fuzzyHits = eventFuse.search(rawEventName).slice(0, 6);
      for (const hit of fuzzyHits) {
        const ev = hit.item;
        if (seenEventIds.has(ev.id)) continue;
        seenEventIds.add(ev.id);

        const evYear = ev.year ?? (ev.date ? new Date(ev.date).getFullYear() : null);
        const yearMatches = !posterYear || !evYear || Math.abs(evYear - posterYear) <= 1;
        const evOrgIds = extractNormalizedEventOrganizers(ev).map((o) => o.organization_id);
        const leagueMatches =
          matchedLeagueIds.length === 0 ||
          evOrgIds.length === 0 ||
          evOrgIds.some((id) => matchedLeagueIds.includes(id));

        const isHigh = (hit.score ?? 1) < 0.18 && yearMatches && leagueMatches;
        existingEventMatches.push(toEventCandidate(ev, isHigh ? "high" : "medium"));
      }
    }

    existingEventMatches.sort((a, b) => {
      if (a.confidence !== b.confidence) return a.confidence === "high" ? -1 : 1;
      return 0;
    });
    const topEventMatches = existingEventMatches.slice(0, 5);

    const matchedEventIds = new Set<string>();
    for (const ev of topEventMatches) {
      if (ev.confidence === "high") {
        matchedEventIds.add(ev.id);
        for (const child of ev.child_events || []) {
          matchedEventIds.add(child.id);
        }
      }
    }

    // Resolve each matchup's participants across all sides (1v1, 2v2, 2v1 handicap, 3-way, royal rumble, etc.)
    let totalParticipants = 0;
    let matchedParticipants = 0;

    const draftMatchups = extraction.matchups.map((m, idx) => {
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

      // Match tournament if extracted
      let matchedTournamentId: string | null = null;
      let matchedTournamentName: string | null = m.tournament_name || null;
      if (m.tournament_name) {
        const tResults = tournamentMatcher.search(m.tournament_name);
        if (tResults.length > 0) {
          matchedTournamentId = tResults[0].item.id;
          matchedTournamentName = tResults[0].item.name;
        }
      }

      // Compose adaptive battle name based on sides
      let battleName = "";
      if (m.name && m.name.trim()) {
        battleName = m.name.trim();
      } else if (resolvedSides.length === 2) {
        const sideAName = resolvedSides[0].participants
          .map((p) => p.matched_stage_name || p.raw_name)
          .join(" & ");
        const sideBName = resolvedSides[1].participants
          .map((p) => p.matched_stage_name || p.raw_name)
          .join(" & ");
        battleName = `${sideAName || "Side A"} vs ${sideBName || "Side B"}`;
        if (m.match_format === "handicap") {
          battleName += " (Handicap)";
        }
      } else if (resolvedSides.length === 3) {
        const names = resolvedSides
          .map((s) => s.participants.map((p) => p.matched_stage_name || p.raw_name).join(" & ") || s.label)
          .filter(Boolean);
        battleName = names.join(" vs ");
      } else if (resolvedSides.length >= 4) {
        const names = resolvedSides
          .map((s) => s.participants.map((p) => p.matched_stage_name || p.raw_name).join(" & ") || s.label)
          .filter(Boolean);
        battleName = `Royal Rumble: ${names.join(" vs ")}`;
      } else {
        battleName = m.raw_text || `Battle ${idx + 1}`;
      }

      const candidate_slug = battleSlugFromTitle(battleName);
      const temp_id = `matchup-${idx}-${Date.now()}`;

      return {
        temp_id,
        sides: resolvedSides,
        match_format: m.match_format,
        vocal_format: m.vocal_format,
        day_label: m.day_label || null,
        tournament_id: matchedTournamentId,
        tournament_name: matchedTournamentName,
        tournament_stage: m.tournament_stage || null,
        is_promo: m.is_promo,
        is_tryout: m.is_tryout,
        name: battleName,
        candidate_slug,
      };
    });

    // Detect existing battles in DB matching extracted lineups or slugs
    const battleMatchMap = await matchExistingBattlesInDb(
      supabase,
      draftMatchups.map((m) => ({
        key: m.temp_id,
        sideEmceeIds: m.sides.map((s) =>
          s.participants.map((p) => p.matched_emcee_id || "").filter(Boolean)
        ),
        allParticipantsResolved: m.sides.every(
          (s) => s.participants.length > 0 && s.participants.every((p) => Boolean(p.matched_emcee_id))
        ),
        candidateSlug: m.candidate_slug,
      })),
      {
        matchedEventIds,
        posterYear,
        matchedLeagueId: matchedLeague?.matched_league_id || null,
        matchedLeagueIds,
      }
    );

    let existingBattleMatches = 0;
    const resolvedMatchups: ResolvedMatchupItem[] = draftMatchups.map((m) => {
      const candidates = battleMatchMap.get(m.temp_id) || [];
      if (candidates.length > 0) existingBattleMatches++;
      return {
        ...m,
        existing_candidates: candidates,
      };
    });

    return {
      ok: true,
      data: {
        extraction,
        matchedLeague,
        matchedLeagues,
        existingEventMatches: topEventMatches,
        resolvedMatchups,
        stats: {
          totalBattles: resolvedMatchups.length,
          totalParticipants,
          matchedParticipants,
          unmatchedParticipants: totalParticipants - matchedParticipants,
          existingBattleMatches,
        },
      },
    };
  } catch (err: any) {
    console.error("analyzeEventPosterAction failed:", err);
    return { ok: false, error: err.message || "Failed to analyze event poster." };
  }
}

/**
 * Dynamic re-check action: Checks if a manually edited or newly resolved battle lineup already exists in the DB.
 */
export async function findMatchingBattlesAction(params: {
  sideEmceeIds: string[][];
  allParticipantsResolved: boolean;
  candidateSlug: string;
  matchedEventIds?: string[];
  posterYear?: number | null;
  matchedLeagueId?: string | null;
  matchedLeagueIds?: string[];
}): Promise<{ ok: true; candidates: ExistingBattleCandidate[] } | { ok: false; error: string }> {
  try {
    const supabase = await createClient();
    const map = await matchExistingBattlesInDb(
      supabase,
      [
        {
          key: "single",
          sideEmceeIds: params.sideEmceeIds,
          allParticipantsResolved: params.allParticipantsResolved,
          candidateSlug: params.candidateSlug,
        },
      ],
      {
        matchedEventIds: new Set(params.matchedEventIds || []),
        posterYear: params.posterYear ?? null,
        matchedLeagueId: params.matchedLeagueId ?? null,
        matchedLeagueIds: params.matchedLeagueIds ?? [],
      }
    );
    return { ok: true, candidates: map.get("single") || [] };
  } catch (err: any) {
    console.error("findMatchingBattlesAction failed:", err);
    return { ok: false, error: err.message || "Failed to search existing battles." };
  }
}

/**
 * Fetches an existing event's metadata + child day events when manually selected for linking.
 */
export async function getExistingEventDetailsAction(
  eventId: string
): Promise<{ ok: true; data: ExistingEventCandidate } | { ok: false; error: string }> {
  try {
    if (!eventId) return { ok: false, error: "Event ID is required." };
    const supabase = await createClient();
    const [{ data: ev, error: evErr }, { data: children }] = await Promise.all([
      supabase
        .from("events")
        .select(
          "id, event_name, slug, date, year, organization_id, series_id, parent_event_id, poster_id, venue_name, address, city, country, google_maps_url, description, status, event_organizations(organization_id, is_primary, sort_order)"
        )
        .eq("id", eventId)
        .single(),
      supabase
        .from("events")
        .select("id, event_name, slug, date")
        .eq("parent_event_id", eventId),
    ]);

    if (evErr || !ev) {
      return { ok: false, error: evErr?.message || "Event not found." };
    }

    const normalizedOrgs = extractNormalizedEventOrganizers(ev as any);

    return {
      ok: true,
      data: {
        id: ev.id,
        event_name: ev.event_name || "",
        slug: ev.slug || "",
        date: ev.date || null,
        year: ev.year ?? (ev.date ? new Date(ev.date).getFullYear() : null),
        organization_id: ev.organization_id || null,
        organization_ids: normalizedOrgs.map((o) => o.organization_id),
        organizers: normalizedOrgs,
        series_id: ev.series_id || null,
        parent_event_id: ev.parent_event_id || null,
        venue_name: ev.venue_name || null,
        address: ev.address || null,
        city: ev.city || null,
        country: ev.country || null,
        google_maps_url: ev.google_maps_url || null,
        description: ev.description || null,
        status: ev.status || null,
        has_poster: Boolean(ev.poster_id),
        confidence: "high",
        child_events: (children || []).map((c: any) => ({
          id: c.id,
          event_name: c.event_name || "",
          slug: c.slug || "",
          date: c.date || null,
        })),
      },
    };
  } catch (err: any) {
    console.error("getExistingEventDetailsAction failed:", err);
    return { ok: false, error: err.message || "Failed to fetch event details." };
  }
}

export interface BulkCreateEventPosterResult {
  parentEventId: string;
  eventAction: "created" | "linked";
  totalBattles: number;
  createdBattles: number;
  linkedBattles: number;
  skippedBattles: number;
  isSplit: boolean;
}

/**
 * Step 2 Server Action: Atomically saves/links Event (+ Child Day Events if split) + Battles (Create / Link / Skip) + Participants + Tournament Link + Poster.
 */
async function uploadAndAttachStagedBattlePosters(
  supabase: Awaited<ReturnType<typeof createClient>>,
  formData: FormData,
  battleId: string,
  battleName: string,
  battleSlug: string,
  postersMeta: Array<{
    file_key: string;
    is_main: boolean;
    sort_order: number;
    alt_text?: string | null;
    caption?: string | null;
    credit?: string | null;
    source_url?: string | null;
  }>,
  options: {
    mode: "create" | "append";
    existingPosterId?: string | null;
    existingBattlePosters?: Array<{ is_main?: boolean | null; sort_order?: number | null }>;
  }
) {
  if (!Array.isArray(postersMeta) || postersMeta.length === 0) return;

  const baseFileName = slugify(battleName || battleSlug) || battleId;
  const uploaded: Array<{ image_id: string; is_main: boolean; sort_order: number }> = [];

  for (let idx = 0; idx < postersMeta.length; idx++) {
    const poster = postersMeta[idx];
    const file = (poster.file_key ? formData.get(poster.file_key) : null) as File | null;
    if (!file || file.size <= 0) continue;

    const fileExt = file.name.split(".").pop()?.toLowerCase() || "webp";
    const uniqueSuffix = Math.random().toString(36).substring(2, 8);
    const filePath = `battles/${battleId}/posters/${uniqueSuffix}-${baseFileName}.${fileExt}`;

    const { error: uploadErr } = await supabase.storage
      .from("images")
      .upload(filePath, file, {
        contentType: file.type || "image/webp",
        upsert: true,
      });

    if (uploadErr) {
      console.error(`Failed to upload battle poster #${idx + 1} for "${battleName}":`, uploadErr);
      continue;
    }

    const { data: pubData } = supabase.storage.from("images").getPublicUrl(filePath);

    const { data: imgRec, error: imgErr } = await supabase
      .from("images")
      .insert([
        {
          file_name: `${baseFileName}.${fileExt}`,
          storage_path: filePath,
          public_url: pubData.publicUrl,
          file_size_bytes: file.size || null,
          alt_text: poster.alt_text?.trim() || null,
          caption: poster.caption?.trim() || null,
          credit: poster.credit?.trim() || null,
          source_url: poster.source_url?.trim() || null,
        },
      ])
      .select("id")
      .single();

    if (imgErr || !imgRec) {
      console.error(`Failed to save battle poster metadata #${idx + 1} for "${battleName}":`, imgErr);
      continue;
    }

    uploaded.push({
      image_id: imgRec.id,
      is_main: Boolean(poster.is_main),
      sort_order: typeof poster.sort_order === "number" ? poster.sort_order : idx,
    });
  }

  if (uploaded.length === 0) return;

  if (options.mode === "create") {
    if (!uploaded.some((u) => u.is_main)) {
      uploaded[0].is_main = true;
    }
    const bpPayload = uploaded.map((u, idx) => ({
      battle_id: battleId,
      image_id: u.image_id,
      is_main: u.is_main,
      sort_order: idx,
    }));
    const { error: bpErr } = await supabase.from("battle_posters").insert(bpPayload);
    if (bpErr) {
      console.error(`Failed to insert battle_posters for "${battleName}":`, bpErr);
      return;
    }
    const main = uploaded.find((u) => u.is_main) || uploaded[0];
    if (main) {
      await supabase.from("battles").update({ poster_id: main.image_id }).eq("id", battleId);
    }
    return;
  }

  // Append mode (for linked existing battles — never overwrites existing posters or existing main)
  const existingPosters = options.existingBattlePosters || [];
  const alreadyHasMain =
    Boolean(options.existingPosterId) || existingPosters.some((p) => Boolean(p.is_main));
  const maxSort = existingPosters.reduce(
    (max, p) => (typeof p.sort_order === "number" && p.sort_order > max ? p.sort_order : max),
    -1
  );

  if (!alreadyHasMain && !uploaded.some((u) => u.is_main)) {
    uploaded[0].is_main = true;
  }

  const bpPayload = uploaded.map((u, idx) => ({
    battle_id: battleId,
    image_id: u.image_id,
    is_main: alreadyHasMain ? false : u.is_main,
    sort_order: maxSort + 1 + idx,
  }));

  const { error: bpErr } = await supabase
    .from("battle_posters")
    .upsert(bpPayload, { onConflict: "battle_id,image_id" });

  if (bpErr) {
    console.error(`Failed to append battle_posters for "${battleName}":`, bpErr);
    return;
  }

  if (!options.existingPosterId) {
    const main = uploaded.find((u) => u.is_main) || uploaded[0];
    if (main) {
      await supabase.from("battles").update({ poster_id: main.image_id }).eq("id", battleId);
    }
  }
}

export async function bulkCreateEventFromPosterAction(
  formData: FormData
): Promise<{ ok: true; data: BulkCreateEventPosterResult } | { ok: false; error: string }> {
  try {
    const rawPayload = formData.get("payload_json");
    if (!rawPayload) {
      return { ok: false, error: "Missing payload data." };
    }

    const payload: BulkCreateEventPosterPayload = JSON.parse(String(rawPayload));
    const posterFile = formData.get("poster_image") as File | null;
    const logoFile = formData.get("logo_image") as File | null;
    const supabase = await createClient();

    const { event, split_config, battles, poster_metadata, logo_metadata } = payload;
    const eventMode: EventActionMode = event.mode || "create";

    if (eventMode === "create" && !event.name?.trim()) {
      return { ok: false, error: "Event name is required." };
    }
    if (eventMode === "link" && !event.existing_event_id) {
      return { ok: false, error: "Please select an existing event to link to." };
    }

    // Guard against linking two staged battles to the same existing battle ID
    const linkedIdsSeen = new Set<string>();
    for (const b of battles) {
      if (b.action_mode === "link" && b.existing_battle_id) {
        if (linkedIdsSeen.has(b.existing_battle_id)) {
          return {
            ok: false,
            error: `Two staged battles are linked to the same existing battle ("${b.name}"). Please skip or change one of them.`,
          };
        }
        linkedIdsSeen.add(b.existing_battle_id);
      }
    }

    // 1. Determine base slug & organizers
    const baseSlug = event.slug?.trim() ? slugify(event.slug) : slugify(event.name || "event");
    const inputOrganizers = normalizeEventOrganizers(
      Array.isArray(event.organizers) && event.organizers.length > 0
        ? event.organizers
        : event.organization_id
          ? [{ organization_id: event.organization_id, is_primary: true, sort_order: 0 }]
          : []
    );
    const fallbackOrganizationId = resolveFallbackOrganizationId(inputOrganizers);

    // 2. Create or Link Parent Event
    let parentEventId: string;
    let existingParentEvent: any = null;
    let effectiveParentOrganizers: EventOrganizerInput[] = inputOrganizers;
    let eventAction: "created" | "linked" = "created";

    if (eventMode === "link" && event.existing_event_id) {
      const { data: foundEvent, error: foundErr } = await supabase
        .from("events")
        .select(
          "id, event_name, slug, organization_id, series_id, venue_name, city, address, country, google_maps_url, description, year, date, poster_id, logo_id, event_organizations(organization_id, is_primary, sort_order)"
        )
        .eq("id", event.existing_event_id)
        .single();

      if (foundErr || !foundEvent) {
        return {
          ok: false,
          error: "Selected existing event could not be found. It may have been deleted.",
        };
      }

      parentEventId = foundEvent.id;
      existingParentEvent = foundEvent;
      eventAction = "linked";

      const existingOrgs = extractNormalizedEventOrganizers(foundEvent as any);
      effectiveParentOrganizers = existingOrgs.length > 0 ? existingOrgs : inputOrganizers;

      // Non-destructive fill of blank metadata fields on the existing event
      const nonDestructiveEventUpdates: Record<string, any> = {};
      if (existingOrgs.length === 0 && fallbackOrganizationId) {
        nonDestructiveEventUpdates.organization_id = fallbackOrganizationId;
      }
      if (!foundEvent.series_id && event.series_id) {
        nonDestructiveEventUpdates.series_id = event.series_id;
      }
      if (!foundEvent.venue_name && event.venue_name?.trim()) {
        nonDestructiveEventUpdates.venue_name = event.venue_name.trim();
      }
      if (!foundEvent.city && event.city?.trim()) {
        nonDestructiveEventUpdates.city = event.city.trim();
      }
      if (!foundEvent.address && event.address?.trim()) {
        nonDestructiveEventUpdates.address = event.address.trim();
      }
      if (!foundEvent.google_maps_url && event.google_maps_url?.trim()) {
        nonDestructiveEventUpdates.google_maps_url = event.google_maps_url.trim();
      }
      if (!foundEvent.description && event.description?.trim()) {
        nonDestructiveEventUpdates.description = event.description.trim();
      }
      const fallbackDate = split_config.is_split
        ? split_config.days[0]?.date || null
        : split_config.single_date || null;
      if (!foundEvent.date && fallbackDate) {
        nonDestructiveEventUpdates.date = fallbackDate;
      }
      if (!foundEvent.year && event.year) {
        nonDestructiveEventUpdates.year = event.year;
      }

      if (Object.keys(nonDestructiveEventUpdates).length > 0) {
        await supabase
          .from("events")
          .update(nonDestructiveEventUpdates)
          .eq("id", parentEventId);
      }

      if (existingOrgs.length === 0 && inputOrganizers.length > 0) {
        const syncRes = await syncEventOrganizations(supabase, parentEventId, inputOrganizers);
        if (!syncRes.ok) {
          console.warn("Failed to backfill event_organizations on linked event:", syncRes.error);
        }
      }
    } else {
      // Friendly check for duplicate event slug before attempting insert
      const { data: slugConflict } = await supabase
        .from("events")
        .select("id, event_name")
        .eq("slug", baseSlug)
        .maybeSingle();

      if (slugConflict) {
        return {
          ok: false,
          error: `An event with slug "${baseSlug}" already exists (${slugConflict.event_name}). Switch to "Use Existing Event" in Event Details or change the slug.`,
        };
      }

      const parentEventPayload = {
        event_name: event.name.trim(),
        slug: baseSlug,
        organization_id: fallbackOrganizationId,
        series_id: event.series_id || null,
        venue_name: event.venue_name || null,
        city: event.city || null,
        address: event.address || null,
        country: event.country || "Philippines",
        google_maps_url: event.google_maps_url || null,
        description: event.description || null,
        year:
          event.year ||
          (split_config.single_date ? new Date(split_config.single_date).getFullYear() : null),
        date: split_config.is_split
          ? split_config.days[0]?.date || null
          : split_config.single_date || null,
        status: event.status || "published",
        parent_event_id: event.parent_event_id || null,
      };

      const { data: parentEvent, error: parentErr } = await supabase
        .from("events")
        .insert([parentEventPayload])
        .select("id, event_name, slug")
        .single();

      if (parentErr || !parentEvent) {
        console.error("Failed to create parent event:", parentErr);
        return { ok: false, error: parentErr?.message || "Failed to create parent event." };
      }

      parentEventId = parentEvent.id;

      if (inputOrganizers.length > 0) {
        const syncRes = await syncEventOrganizations(supabase, parentEventId, inputOrganizers);
        if (!syncRes.ok) {
          console.warn("Failed to sync parent event_organizations:", syncRes.error);
        }
      }
    }

    const effectiveEventName = existingParentEvent?.event_name || event.name.trim();

    // 3. Handle Poster File Upload if provided
    let posterImageId: string | null = existingParentEvent?.poster_id || null;
    if (posterFile && posterFile.size > 0) {
      const sanitizedName = sanitizeForStorageFileName(effectiveEventName) || parentEventId;
      const fileExt = posterFile.name.split(".").pop()?.toLowerCase() || "jpg";
      const storagePath = `events/${parentEventId}/poster/${sanitizedName}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("images")
        .upload(storagePath, posterFile, {
          contentType: posterFile.type || "image/jpeg",
          upsert: true,
        });

      if (!uploadError) {
        const { data: publicUrlData } = supabase.storage.from("images").getPublicUrl(storagePath);
        const { data: imgRecord, error: imgErr } = await supabase
          .from("images")
          .upsert(
            [
              {
                file_name: `${sanitizedName}.${fileExt}`,
                storage_path: storagePath,
                public_url: `${publicUrlData.publicUrl}?v=${Date.now()}`,
                file_size_bytes: posterFile.size,
                alt_text: poster_metadata?.alt_text?.trim() || null,
                caption: poster_metadata?.caption?.trim() || null,
                credit: poster_metadata?.credit || "Official League Promotion",
                source_url: poster_metadata?.source_url || "https://facebook.com",
              },
            ],
            { onConflict: "storage_path" }
          )
          .select("id")
          .single();

        if (!imgErr && imgRecord) {
          posterImageId = imgRecord.id;
          // Link poster to parent event (always on create; on link only if missing or replace_poster enabled)
          if (
            eventAction === "created" ||
            !existingParentEvent?.poster_id ||
            Boolean(event.replace_poster)
          ) {
            await supabase
              .from("events")
              .update({ poster_id: posterImageId })
              .eq("id", parentEventId);
          }
        }
      } else {
        console.warn("Poster upload failed (continuing event save):", uploadError);
      }
    }

    // 3b. Handle Logo File Upload if provided
    let logoImageId: string | null = null;
    if (logoFile && logoFile.size > 0) {
      const sanitizedLogoName =
        sanitizeForStorageFileName(`${effectiveEventName}-logo`) || `${parentEventId}-logo`;
      const logoExt = logoFile.name.split(".").pop()?.toLowerCase() || "webp";
      const logoStoragePath = `events/${parentEventId}/logo/${sanitizedLogoName}.${logoExt}`;

      const { error: logoUploadErr } = await supabase.storage
        .from("images")
        .upload(logoStoragePath, logoFile, {
          contentType: logoFile.type || "image/webp",
          upsert: true,
        });

      if (!logoUploadErr) {
        const { data: publicUrlData } = supabase.storage
          .from("images")
          .getPublicUrl(logoStoragePath);
        const { data: logoRecord, error: logoErr } = await supabase
          .from("images")
          .upsert(
            [
              {
                file_name: `${sanitizedLogoName}.${logoExt}`,
                storage_path: logoStoragePath,
                public_url: `${publicUrlData.publicUrl}?v=${Date.now()}`,
                file_size_bytes: logoFile.size,
                alt_text: logo_metadata?.alt_text?.trim() || null,
                caption: logo_metadata?.caption?.trim() || null,
                credit: logo_metadata?.credit || "Official League Promotion",
                source_url: logo_metadata?.source_url || "https://facebook.com",
              },
            ],
            { onConflict: "storage_path" }
          )
          .select("id")
          .single();

        if (!logoErr && logoRecord) {
          logoImageId = logoRecord.id;
          if (eventAction === "created" || !existingParentEvent?.logo_id) {
            await supabase
              .from("events")
              .update({ logo_id: logoImageId })
              .eq("id", parentEventId);
          }
        }
      } else {
        console.warn("Logo upload failed (continuing event save):", logoUploadErr);
      }
    }

    // 4. If split_config.is_split is true, resolve or create child day events
    const dayEventIdMap: Record<string, string> = {}; // key: day_label -> child event id

    if (split_config.is_split && split_config.days.length > 0) {
      const effectiveBaseSlug = existingParentEvent?.slug || baseSlug;

      for (const day of split_config.days) {
        const cleanDayKey = day.day_label.toLowerCase().trim();

        // Reuse explicitly matched child event ID if provided
        if (day.existing_event_id) {
          dayEventIdMap[cleanDayKey] = day.existing_event_id;
          continue;
        }

        const childName =
          day.custom_name?.trim() || `${effectiveEventName} (${day.day_label})`;
        const childSlug =
          day.slug?.trim() || `${effectiveBaseSlug}-${slugify(day.day_label)}`;

        // When linking an existing parent event, check if a matching child event already exists
        if (eventAction === "linked") {
          const { data: existingChild } = await supabase
            .from("events")
            .select("id")
            .eq("parent_event_id", parentEventId)
            .eq("slug", childSlug)
            .maybeSingle();

          if (existingChild) {
            dayEventIdMap[cleanDayKey] = existingChild.id;
            continue;
          }
        }

        const childOrganizers = effectiveParentOrganizers;
        const childFallbackOrgId = resolveFallbackOrganizationId(childOrganizers);

        const { data: childEvent, error: childErr } = await supabase
          .from("events")
          .insert([
            {
              event_name: childName,
              slug: childSlug,
              organization_id: childFallbackOrgId || existingParentEvent?.organization_id || null,
              venue_name: day.venue_name?.trim() || null,
              city: day.city?.trim() || null,
              address: day.address?.trim() || null,
              country: day.country?.trim() || "Philippines",
              google_maps_url: day.google_maps_url?.trim() || null,
              description: day.description?.trim() || null,
              date: day.date || null,
              year:
                day.year ||
                (day.date ? new Date(day.date).getFullYear() : event.year) ||
                null,
              status: day.status || event.status || "published",
              parent_event_id: parentEventId,
              series_id: event.series_id || existingParentEvent?.series_id || null,
              poster_id: null,
              logo_id: null,
            },
          ])
          .select("id")
          .single();

        if (childErr) {
          console.error(`Failed to create child event for ${day.day_label}:`, childErr);
        } else if (childEvent) {
          dayEventIdMap[cleanDayKey] = childEvent.id;
          if (childOrganizers.length > 0) {
            const childSyncRes = await syncEventOrganizations(supabase, childEvent.id, childOrganizers);
            if (!childSyncRes.ok) {
              console.warn(`Failed to sync child event_organizations for ${day.day_label}:`, childSyncRes.error);
            }
          }
        }
      }
    }

    // 5. Process Battles (Create / Link / Skip)
    let createdBattles = 0;
    let linkedBattles = 0;
    let skippedBattles = 0;

    for (let i = 0; i < battles.length; i++) {
      const b = battles[i];
      const actionMode: BattleActionMode = b.action_mode || "create";

      if (actionMode === "skip") {
        skippedBattles++;
        continue;
      }

      // Resolve which event_id this battle belongs to
      let assignedEventId = parentEventId;
      if (split_config.is_split && b.day_label) {
        const cleanDay = b.day_label.toLowerCase().trim();
        if (dayEventIdMap[cleanDay]) {
          assignedEventId = dayEventIdMap[cleanDay];
        }
      }

      // CASE A: Link Existing Battle (Non-Destructive Merge)
      if (actionMode === "link" && b.existing_battle_id) {
        const { data: existingBattleRow, error: fetchExistingErr } = await supabase
          .from("battles")
          .select(
            `
            id,
            slug,
            event_id,
            poster_id,
            status,
            division_id,
            host_id,
            guest_host_name,
            battle_posters(id, is_main, sort_order),
            tournament_battles(id, tournament_id)
          `
          )
          .eq("id", b.existing_battle_id)
          .single();

        if (fetchExistingErr || !existingBattleRow) {
          console.error(
            `Failed to fetch existing battle "${b.name}" (${b.existing_battle_id}):`,
            fetchExistingErr
          );
          continue;
        }

        const updates: Record<string, any> = {};
        const shouldAssignEvent =
          !existingBattleRow.event_id ||
          existingBattleRow.event_id === assignedEventId ||
          Boolean(b.reassign_event);

        if (shouldAssignEvent && existingBattleRow.event_id !== assignedEventId) {
          updates.event_id = assignedEventId;
        }
        if (!existingBattleRow.division_id && b.division_id) {
          updates.division_id = b.division_id;
        }
        if (!existingBattleRow.host_id && b.host_id) {
          updates.host_id = b.host_id;
        }
        if (!existingBattleRow.guest_host_name && b.guest_host_name) {
          updates.guest_host_name = b.guest_host_name;
        }
        // Promote linked draft battles to published when event/battle target status is published
        // (never overwrites intentionally "unlisted" battles).
        const targetBattleStatus = b.status || event.status || "published";
        if (existingBattleRow.status === "draft" && targetBattleStatus === "published") {
          updates.status = "published";
        }

        if (Object.keys(updates).length > 0) {
          const { error: updErr } = await supabase
            .from("battles")
            .update(updates)
            .eq("id", existingBattleRow.id);
          if (updErr) {
            console.error(`Failed to update linked battle "${b.name}":`, updErr);
          }
        }

        // Link tournament if not already linked to one
        const existingTourneys = Array.isArray(existingBattleRow.tournament_battles)
          ? existingBattleRow.tournament_battles
          : [];
        if (b.tournament_id && existingTourneys.length === 0) {
          const { error: tbErr } = await supabase.from("tournament_battles").insert({
            tournament_id: b.tournament_id,
            battle_id: existingBattleRow.id,
            stage: b.tournament_stage || null,
          });
          if (tbErr) {
            console.error(`Failed to link tournament to existing battle "${b.name}":`, tbErr);
          }
        }

        // Append any matchup-specific battle posters uploaded on this linked battle
        if (Array.isArray(b.posters) && b.posters.length > 0) {
          await uploadAndAttachStagedBattlePosters(
            supabase,
            formData,
            existingBattleRow.id,
            b.name,
            existingBattleRow.slug || b.slug,
            b.posters,
            {
              mode: "append",
              existingPosterId: existingBattleRow.poster_id || null,
              existingBattlePosters: Array.isArray(existingBattleRow.battle_posters)
                ? existingBattleRow.battle_posters
                : [],
            }
          );
        }

        linkedBattles++;
        continue;
      }

      // CASE B: Create New Battle
      let candidateSlug = b.slug ? slugify(b.slug) : slugify(b.name);
      if (!candidateSlug) candidateSlug = `battle-${i + 1}`;

      // Check if slug exists in DB
      const { data: existingBattleSlug } = await supabase
        .from("battles")
        .select("id")
        .eq("slug", candidateSlug)
        .maybeSingle();

      if (existingBattleSlug) {
        const yearSuffix = event.year ? String(event.year) : Date.now().toString().slice(-4);
        const suffixedSlug = `${candidateSlug}-${yearSuffix}`;
        const { data: secondCheck } = await supabase
          .from("battles")
          .select("id")
          .eq("slug", suffixedSlug)
          .maybeSingle();
        candidateSlug = secondCheck
          ? `${candidateSlug}-${Date.now().toString().slice(-4)}`
          : suffixedSlug;
      }

      const battlePayload = {
        name: b.name.trim() || null,
        slug: candidateSlug,
        event_id: assignedEventId,
        match_format: b.match_format || "1v1",
        vocal_format: b.vocal_format || "a_cappella",
        primary_language: b.primary_language || "Tagalog",
        is_promo: Boolean(b.is_promo),
        is_tryout: Boolean(b.is_tryout),
        division_id: b.division_id || null,
        host_id: b.host_id || null,
        guest_host_name: b.guest_host_name || null,
        winner: b.winner || null,
        status: b.status || "published",
      };

      const { data: createdBattle, error: battleErr } = await supabase
        .from("battles")
        .insert([battlePayload])
        .select("id")
        .single();

      if (battleErr || !createdBattle) {
        console.error(`Failed to insert battle "${b.name}":`, battleErr);
        continue;
      }

      createdBattles++;

      // Handle battle cover image if uploaded
      const coverFile = formData.get(`battle_cover_${i}`) as File | null;
      if (coverFile && coverFile.size > 0) {
        const coverFileName = slugify(b.name || `battle-${i + 1}`);
        const coverExt = coverFile.name.split(".").pop()?.toLowerCase() || "webp";
        const coverPath = `battles/${createdBattle.id}/cover/${Date.now()}-${coverFileName}.${coverExt}`;

        const { error: coverUploadErr } = await supabase.storage
          .from("images")
          .upload(coverPath, coverFile, {
            contentType: coverFile.type || "image/webp",
            upsert: true,
          });

        if (!coverUploadErr) {
          const { data: coverUrlData } = supabase.storage.from("images").getPublicUrl(coverPath);
          const { data: coverImgRecord } = await supabase
            .from("images")
            .insert([
              {
                file_name: `${coverFileName}.${coverExt}`,
                storage_path: coverPath,
                public_url: coverUrlData.publicUrl,
                file_size_bytes: coverFile.size || null,
                alt_text: b.cover_image_alt?.trim() || null,
                caption: b.cover_image_caption?.trim() || null,
                credit: b.cover_image_credit || "Official League Promotion",
                source_url: b.cover_image_source_url || "https://facebook.com",
              },
            ])
            .select("id")
            .single();

          if (coverImgRecord) {
            await supabase
              .from("battles")
              .update({ cover_image_id: coverImgRecord.id })
              .eq("id", createdBattle.id);
          }
        }
      }

      // Link tournament if tournament_id is present
      if (b.tournament_id) {
        const { error: tourneyLinkErr } = await supabase
          .from("tournament_battles")
          .insert({
            tournament_id: b.tournament_id,
            battle_id: createdBattle.id,
            stage: b.tournament_stage || null,
          });

        if (tourneyLinkErr) {
          console.error(`Failed to link battle "${b.name}" to tournament:`, tourneyLinkErr);
        }
      }

      // Insert participants with their respective team_side ("a", "b", "c", "d", etc.)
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

      // Upload & attach any matchup-specific battle posters staged for this battle
      if (Array.isArray(b.posters) && b.posters.length > 0) {
        await uploadAndAttachStagedBattlePosters(
          supabase,
          formData,
          createdBattle.id,
          b.name,
          candidateSlug,
          b.posters,
          { mode: "create" }
        );
      }
    }

    // Auto-promote any participant emcees from published battles that are currently in draft
    const publishedEmceeIds: string[] = [];
    for (const b of battles) {
      const finalStatus = b.status || event.status || "published";
      if (finalStatus === "published") {
        for (const p of b.participants || []) {
          if (p.emcee_id) {
            publishedEmceeIds.push(p.emcee_id);
          }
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
        revalidateTag("emcees", {});
        revalidatePath("/admin/emcees");
        revalidatePath("/emcees");
        revalidatePath("/emcees/all");
      } catch {}
    }

    // Revalidate paths and cache tags
    try {
      revalidateTag("events", {});
      revalidateTag("battles", {});
    } catch {}
    revalidatePath("/admin/events");
    revalidatePath("/admin/battles");

    return {
      ok: true,
      data: {
        parentEventId,
        eventAction,
        totalBattles: createdBattles + linkedBattles,
        createdBattles,
        linkedBattles,
        skippedBattles,
        isSplit: split_config.is_split,
      },
    };
  } catch (err: any) {
    console.error("bulkCreateEventFromPosterAction error:", err);
    return { ok: false, error: err.message || "Failed to persist event and battles." };
  }
}
