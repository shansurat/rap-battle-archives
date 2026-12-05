import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { startVideoTranscription } from "@/lib/admin/video-transcription";
import { isValidBattleVideo } from "@/lib/video-validation";
import {
  battleSlugFromTitle,
  cleanName,
  extractBattleTitleAndPart,
  generateCandidateSlugs,
  splitBattleSides,
} from "@/lib/utils/battle-slug";
import {
  createEmceeMatcher,
  EmceeDictionaryItem,
  matchEmcee,
} from "@/lib/admin/entity-matcher";
import { normalizeStageName } from "@/lib/utils/stage-name";

export type AutoBattleStatus =
  | "pending"
  | "linked"
  | "created_draft"
  | "needs_review"
  | "skipped"
  | "failed";

export interface UnmatchedParticipantMeta {
  team_side: string;
  raw_name: string;
  suggestions: Array<{ id: string; stage_name: string; slug: string; score: number }>;
}

export interface AutoBattleMeta {
  action: "linked_existing" | "linked_part" | "created_draft" | "skipped" | "failed";
  reason?: string;
  matched_event_id?: string | null;
  matched_event_name?: string | null;
  matched_tournament_id?: string | null;
  matched_tournament_stage?: string | null;
  matched_emcee_count?: number;
  total_parsed_emcees?: number;
  unmatched_participants?: UnmatchedParticipantMeta[];
  processed_at: string;
}

export interface VideoBattleIngestResult {
  videoId: string;
  status: AutoBattleStatus;
  battleId: string | null;
  meta: AutoBattleMeta;
}

interface EventDictItem {
  id: string;
  event_name: string;
  slug: string;
  organization_id: string | null;
  organization_ids: string[];
  date: string | null;
  year: number | null;
}

interface TournamentDictItem {
  id: string;
  name: string;
  slug: string;
  year: number | null;
  organization_id: string | null;
}

export interface IngestDictionaries {
  emceeMatcher: ReturnType<typeof createEmceeMatcher>;
  events: EventDictItem[];
  tournaments: TournamentDictItem[];
}

const STAGE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "Finals", regex: /\b(?:grand\s+)?finals?\b/i },
  { label: "Semifinals", regex: /\bsemi[\s-]?finals?\b|\bsemis\b/i },
  { label: "Quarterfinals", regex: /\bquarter[\s-]?finals?\b|\bquarters\b/i },
  { label: "Round 3", regex: /\bround\s*3\b|\br3\b/i },
  { label: "Round 2", regex: /\bround\s*2\b|\br2\b/i },
  { label: "Round 1", regex: /\bround\s*1\b|\br1\b|\bfirst\s+round\b/i },
  { label: "Preliminaries", regex: /\bprelim(?:inar(?:y|ies)|s)?\b/i },
  { label: "Play-in", regex: /\bplay[\s-]?in\b/i },
];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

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

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Loads emcee, event, and tournament dictionaries once so batch video ingestion stays fast.
 */
export async function loadIngestDictionaries(supabase = createAdminClient()): Promise<IngestDictionaries> {
  const [emceesRes, eventsRes, tournamentsRes] = await Promise.all([
    supabase.from("emcees").select("id, stage_name, slug, aliases, real_name"),
    supabase
      .from("events")
      .select("id, event_name, slug, organization_id, date, year, event_organizations(organization_id)")
      .order("date", { ascending: false }),
    supabase
      .from("tournaments")
      .select("id, name, slug, year, organization_id")
      .order("year", { ascending: false }),
  ]);

  const emcees: EmceeDictionaryItem[] = (emceesRes.data || []).map((e: any) => ({
    id: e.id,
    stage_name: e.stage_name,
    slug: e.slug,
    aliases: e.aliases || [],
    real_name: e.real_name || null,
  }));

  const events: EventDictItem[] = (eventsRes.data || []).map((ev: any) => {
    const orgIdSet = new Set<string>();
    if (ev.organization_id) orgIdSet.add(ev.organization_id);
    if (Array.isArray(ev.event_organizations)) {
      for (const eo of ev.event_organizations) {
        if (eo?.organization_id) orgIdSet.add(eo.organization_id);
      }
    }
    return {
      id: ev.id,
      event_name: ev.event_name || "",
      slug: ev.slug || "",
      organization_id: ev.organization_id || null,
      organization_ids: Array.from(orgIdSet),
      date: ev.date || null,
      year: ev.year ?? (ev.date ? new Date(ev.date).getFullYear() : null),
    };
  });

  const tournaments: TournamentDictItem[] = (tournamentsRes.data || []).map((t: any) => ({
    id: t.id,
    name: t.name || "",
    slug: t.slug || "",
    year: t.year || null,
    organization_id: t.organization_id || null,
  }));

  return {
    emceeMatcher: createEmceeMatcher(emcees),
    events,
    tournaments,
  };
}

function resolveEventFromText(
  title: string,
  description: string,
  orgId: string | null,
  publishedAt: string | null,
  events: EventDictItem[]
): EventDictItem | null {
  const scopedEvents = orgId
    ? events.filter((e) => e.organization_ids.includes(orgId))
    : events;
  if (scopedEvents.length === 0) return null;

  const combinedText = `${title}\n${description || ""}`;
  const pubTime = publishedAt ? new Date(publishedAt).getTime() : null;

  // Prefer longest event names first so "Ahon 15 (Day 2)" matches before "Ahon 15" and "Ahon 1"
  const sorted = [...scopedEvents]
    .filter((e) => e.event_name.trim().length >= 3)
    .sort((a, b) => b.event_name.length - a.event_name.length);

  const candidates: Array<{ event: EventDictItem; score: number }> = [];

  for (const ev of sorted) {
    const cleanEvName = ev.event_name.trim();
    const pattern = new RegExp(`(?:^|[\\s@|\\-\\(\\[,:])${escapeRegExp(cleanEvName)}(?:$|[\\s|\\-\\)\\],:.!?])`, "i");
    const inTitle = pattern.test(title);
    const inCombined = inTitle || pattern.test(combinedText);
    if (!inCombined) continue;

    let score = inTitle ? 100 : 50;
    score += Math.min(cleanEvName.length, 40);

    // Date proximity boost: leagues typically upload battles 0–240 days after the live event
    if (pubTime && ev.date) {
      const evTime = new Date(ev.date).getTime();
      if (!Number.isNaN(evTime)) {
        const daysAfterEvent = (pubTime - evTime) / MS_PER_DAY;
        if (daysAfterEvent >= -14 && daysAfterEvent <= 240) {
          score += 60;
        } else if (daysAfterEvent > 240 && daysAfterEvent <= 540) {
          score += 20;
        } else {
          score -= 40;
        }
      }
    }

    candidates.push({ event: ev, score });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].event;
}

function resolveTournamentFromText(
  title: string,
  description: string,
  orgId: string | null,
  referenceYear: number | null,
  tournaments: TournamentDictItem[]
): { tournament: TournamentDictItem | null; stage: string | null } {
  const combined = `${title}\n${description || ""}`;

  const scoped = orgId
    ? tournaments.filter((t) => !t.organization_id || t.organization_id === orgId)
    : tournaments;

  const sorted = [...scoped]
    .filter((t) => t.name.trim().length >= 3)
    .sort((a, b) => b.name.length - a.name.length);

  let matched: TournamentDictItem | null = null;
  let bestScore = -Infinity;

  for (const t of sorted) {
    const pattern = new RegExp(`\\b${escapeRegExp(t.name.trim())}\\b`, "i");
    if (!pattern.test(combined)) continue;

    let score = pattern.test(title) ? 80 : 40;
    score += Math.min(t.name.length, 30);
    if (referenceYear && t.year) {
      if (t.year === referenceYear) score += 50;
      else if (Math.abs(t.year - referenceYear) === 1) score += 15;
      else score -= 40;
    }

    if (score > bestScore) {
      bestScore = score;
      matched = t;
    }
  }

  let stage: string | null = null;
  if (matched) {
    for (const sp of STAGE_PATTERNS) {
      if (sp.regex.test(title) || sp.regex.test(description || "")) {
        stage = sp.label;
        break;
      }
    }
  }

  return { tournament: matched, stage };
}

function inferMatchFormat(sides: string[][]): string {
  if (sides.length === 2) {
    const a = sides[0].length;
    const b = sides[1].length;
    if (a === 1 && b === 1) return "1v1";
    if (a === 2 && b === 2) return "2v2";
    if (a === 3 && b === 3) return "3v3";
    if (a === 5 && b === 5) return "5v5";
    if (a !== b) return "handicap";
    return `${a}v${b}`;
  }
  if (sides.length === 3) return "3way";
  if (sides.length >= 4) return "royal_rumble";
  return "1v1";
}

async function persistVideoIngestStatus(
  supabase: ReturnType<typeof createAdminClient>,
  videoId: string,
  status: AutoBattleStatus,
  battleId: string | null,
  meta: AutoBattleMeta
) {
  const { error } = await supabase
    .from("youtube_videos")
    .update({
      auto_battle_status: status,
      auto_battle_id: battleId,
      auto_battle_meta: meta,
    })
    .eq("id", videoId);

  if (error) {
    console.warn(`[AutoBattle] Failed to persist status for video ${videoId}:`, error.message);
  }
}

async function generateUniqueBattleSlug(
  supabase: ReturnType<typeof createAdminClient>,
  baseSlug: string,
  referenceYear: number | null
): Promise<string> {
  const cleanBase = baseSlug || "untitled-battle";
  const candidates = [cleanBase];
  if (referenceYear) {
    candidates.push(`${cleanBase}-${referenceYear}`);
  }
  for (let n = 2; n <= 6; n++) {
    candidates.push(`${cleanBase}-${n}`);
  }

  const { data: existingRows } = await supabase
    .from("battles")
    .select("slug")
    .in("slug", candidates);

  const taken = new Set((existingRows || []).map((r: any) => r.slug));
  for (const cand of candidates) {
    if (!taken.has(cand)) return cand;
  }

  return `${cleanBase}-${Date.now().toString().slice(-4)}`;
}

async function maybeTriggerAutoTranscribe(
  supabase: any,
  video: { id: string; youtube_id: string; duration_seconds?: number | null },
  channel: any
) {
  try {
    const channelRow: any = channel;
    const autoTranscribe = Boolean(
      Array.isArray(channelRow)
        ? channelRow[0]?.auto_transcribe_battles
        : channelRow?.auto_transcribe_battles
    );
    if (!autoTranscribe) return;

    const duration = typeof video.duration_seconds === "number" ? video.duration_seconds : 0;
    if (duration > 0 && (duration < 120 || duration > 7200)) {
      console.log(
        `[AutoTranscribe] Video ${video.youtube_id} skipped: duration ${duration}s out of bounds (120s - 7200s).`
      );
      return;
    }

    const { count: existingCount } = await supabase
      .from("youtube_video_transcriptions")
      .select("id", { count: "exact", head: true })
      .eq("video_id", video.id);

    if (typeof existingCount === "number" && existingCount > 0) {
      console.log(`[AutoTranscribe] Video ${video.youtube_id} already has transcription. Skipping.`);
      return;
    }

    console.log(`[AutoTranscribe] Triggering transcription for battle-linked video ${video.youtube_id}...`);
    try {
      after(async () => {
        await startVideoTranscription(video.id, video.youtube_id);
      });
    } catch {
      (async () => {
        await startVideoTranscription(video.id, video.youtube_id);
      })();
    }
  } catch (err: any) {
    console.error(`[AutoTranscribe] Error triggering for ${video.id}:`, err?.message);
  }
}

/**
 * Core unified engine: matches an ingested YouTube video to an existing battle (poster-first or multi-part)
 * or safely creates a new `draft` battle without auto-inserting unverified emcees.
 */
export async function ingestBattleForVideo(
  videoId: string,
  options?: {
    dictionaries?: IngestDictionaries;
    force?: boolean; // Bypass duration < 120s filter when manually triggered by admin
    revalidate?: boolean;
  }
): Promise<VideoBattleIngestResult> {
  const supabase = createAdminClient();
  const nowIso = new Date().toISOString();

  try {
    // 1. Fetch video & channel organization context
    const { data: video, error: videoErr } = await supabase
      .from("youtube_videos")
      .select(
        `
        id,
        youtube_id,
        youtube_title,
        youtube_description,
        duration_seconds,
        published_at,
        youtube_channel_id,
        battle_youtube_parts(id, battle_id),
        channel:youtube_channel_id(id, channel_id, organization_id, auto_create_battles, auto_transcribe_battles)
      `
      )
      .eq("id", videoId)
      .single();

    if (videoErr || !video) {
      const meta: AutoBattleMeta = {
        action: "failed",
        reason: videoErr?.message || "Video not found",
        processed_at: nowIso,
      };
      return { videoId, status: "failed", battleId: null, meta };
    }

    // 2. Idempotency check: already linked to a battle
    const existingParts = Array.isArray(video.battle_youtube_parts)
      ? video.battle_youtube_parts
      : [];
    if (existingParts.length > 0 && existingParts[0]?.battle_id) {
      const linkedId = existingParts[0].battle_id;
      const meta: AutoBattleMeta = {
        action: "linked_existing",
        reason: "Video is already linked to a battle.",
        processed_at: nowIso,
      };
      await persistVideoIngestStatus(supabase, videoId, "linked", linkedId, meta);
      return { videoId, status: "linked", battleId: linkedId, meta };
    }

    const rawTitle = (video.youtube_title || "").trim();
    const rawDescription = video.youtube_description || "";

    // 3. Title & Short/Teaser filtering
    if (!options?.force && !isValidBattleVideo(rawTitle)) {
      const meta: AutoBattleMeta = {
        action: "skipped",
        reason: "Title excluded or not a battle upload.",
        processed_at: nowIso,
      };
      await persistVideoIngestStatus(supabase, videoId, "skipped", null, meta);
      return { videoId, status: "skipped", battleId: null, meta };
    }

    if (
      !options?.force &&
      typeof video.duration_seconds === "number" &&
      video.duration_seconds > 0 &&
      video.duration_seconds < 120
    ) {
      const meta: AutoBattleMeta = {
        action: "skipped",
        reason: `Skipped short/teaser (${video.duration_seconds}s < 120s).`,
        processed_at: nowIso,
      };
      await persistVideoIngestStatus(supabase, videoId, "skipped", null, meta);
      return { videoId, status: "skipped", battleId: null, meta };
    }

    // 4. Parse matchup sides & part metadata
    const { battleTitle, partTitle, partIndex } = extractBattleTitleAndPart(rawTitle);
    const rawSides = splitBattleSides(battleTitle);

    if (rawSides.length < 2) {
      const meta: AutoBattleMeta = {
        action: "skipped",
        reason: `Could not parse opposing sides from title "${rawTitle}".`,
        processed_at: nowIso,
      };
      await persistVideoIngestStatus(supabase, videoId, "skipped", null, meta);
      return { videoId, status: "skipped", battleId: null, meta };
    }

    const sideNamesList: string[][] = rawSides.map((sideText) =>
      sideText
        .split(/\s*(?:&|\/|\band\b|\+)\s*/i)
        .map((n) => normalizeStageName(cleanName(n)))
        .filter(Boolean)
    );

    if (sideNamesList.some((s) => s.length === 0)) {
      const meta: AutoBattleMeta = {
        action: "skipped",
        reason: `Parsed empty side in title "${rawTitle}".`,
        processed_at: nowIso,
      };
      await persistVideoIngestStatus(supabase, videoId, "skipped", null, meta);
      return { videoId, status: "skipped", battleId: null, meta };
    }

    // Load dictionaries (or reuse batch dictionaries)
    const dicts = options?.dictionaries || (await loadIngestDictionaries(supabase));

    const channelObj = Array.isArray(video.channel) ? video.channel[0] : video.channel;
    const channelOrgId: string | null = channelObj?.organization_id || null;

    // 5. Match Emcees via Fuse.js (stage_name + aliases + slug)
    const alphabet = "abcdefghijklmnopqrstuvwxyz";
    const resolvedParticipants: Array<{
      emcee_id: string;
      stage_name: string;
      team_side: string;
      billed_as: string;
    }> = [];
    const unmatchedParticipants: UnmatchedParticipantMeta[] = [];
    const highConfSideEmceeIds: string[][] = [];
    const displaySideNames: string[][] = [];

    let totalParsedEmcees = 0;

    sideNamesList.forEach((names, sideIdx) => {
      const teamSide = alphabet[sideIdx] || `s${sideIdx}`;
      const sideIds: string[] = [];
      const sideDisplay: string[] = [];

      for (const rawName of names) {
        totalParsedEmcees++;
        const match = matchEmcee(rawName, dicts.emceeMatcher);

        if (match.confidence === "high" && match.matched_emcee_id) {
          const canonicalName = match.matched_stage_name || rawName;
          sideIds.push(match.matched_emcee_id);
          sideDisplay.push(canonicalName);
          resolvedParticipants.push({
            emcee_id: match.matched_emcee_id,
            stage_name: canonicalName,
            team_side: teamSide,
            billed_as: rawName,
          });
        } else {
          sideDisplay.push(rawName);
          unmatchedParticipants.push({
            team_side: teamSide,
            raw_name: rawName,
            suggestions: match.suggestions.slice(0, 3),
          });
        }
      }

      highConfSideEmceeIds.push(sideIds);
      displaySideNames.push(sideDisplay);
    });

    const allEmceesHighConfidence =
      unmatchedParticipants.length === 0 && totalParsedEmcees >= 2;
    const lineupSignature = allEmceesHighConfidence
      ? computeLineupSignature(highConfSideEmceeIds)
      : null;

    // 6. Match Event & Tournament from title + description
    const matchedEvent = resolveEventFromText(
      rawTitle,
      rawDescription,
      channelOrgId,
      video.published_at || null,
      dicts.events
    );

    const publishedYear = video.published_at
      ? new Date(video.published_at).getFullYear()
      : null;
    const referenceYear = matchedEvent?.year || publishedYear;

    const { tournament: matchedTournament, stage: matchedTournamentStage } =
      resolveTournamentFromText(
        rawTitle,
        rawDescription,
        channelOrgId,
        referenceYear,
        dicts.tournaments
      );

    // 7. Reconcile against Existing Battles (Match & Link First!)
    const { slugs: candidateSlugs } = generateCandidateSlugs(rawTitle);
    const candidateBattleIds = new Set<string>();

    // Query candidate battle IDs by lineup emcees + candidate slugs
    const [partMatchesRes, slugMatchesRes] = await Promise.all([
      allEmceesHighConfidence
        ? supabase
            .from("battle_participants")
            .select("battle_id, emcee_id")
            .in(
              "emcee_id",
              resolvedParticipants.map((p) => p.emcee_id)
            )
        : Promise.resolve({ data: [], error: null }),
      candidateSlugs.length > 0
        ? supabase.from("battles").select("id").in("slug", candidateSlugs)
        : Promise.resolve({ data: [], error: null }),
    ]);

    for (const row of (slugMatchesRes.data || []) as Array<{ id: string }>) {
      if (row.id) candidateBattleIds.add(row.id);
    }

    if (allEmceesHighConfidence) {
      const battleToEmcees = new Map<string, Set<string>>();
      for (const row of (partMatchesRes.data || []) as Array<{
        battle_id: string;
        emcee_id: string;
      }>) {
        let set = battleToEmcees.get(row.battle_id);
        if (!set) {
          set = new Set<string>();
          battleToEmcees.set(row.battle_id, set);
        }
        set.add(row.emcee_id);
      }
      const requiredIds = resolvedParticipants.map((p) => p.emcee_id);
      for (const [bId, set] of battleToEmcees.entries()) {
        if (requiredIds.every((id) => set.has(id))) {
          candidateBattleIds.add(bId);
        }
      }
    }

    let linkedExistingBattleId: string | null = null;
    let linkAction: "linked_existing" | "linked_part" | null = null;
    let linkReason = "";

    if (candidateBattleIds.size > 0) {
      const { data: candidates } = await supabase
        .from("battles")
        .select(
          `
          id,
          name,
          slug,
          event_id,
          created_at,
          event:event_id(id, event_name, date, year, organization_id, event_organizations(organization_id)),
          battle_participants(emcee_id, team_side),
          battle_youtube_parts(
            id,
            part_index,
            youtube_video:youtube_video_id(id, published_at, youtube_channel_id)
          ),
          tournament_battles(id, tournament_id)
        `
        )
        .in("id", Array.from(candidateBattleIds));

      const pubTime = video.published_at ? new Date(video.published_at).getTime() : Date.now();

      for (const cand of (candidates || []) as any[]) {
        const candParts = Array.isArray(cand.battle_youtube_parts)
          ? cand.battle_youtube_parts
          : [];
        const candEvent = Array.isArray(cand.event) ? cand.event[0] : cand.event;
        const candParticipants = Array.isArray(cand.battle_participants)
          ? cand.battle_participants
          : [];
        const candSig = computeLineupSignatureFromDbRows(candParticipants);
        const exactLineupMatch = Boolean(lineupSignature && candSig && lineupSignature === candSig);
        const exactSlugMatch = candidateSlugs.includes(cand.slug);

        // Rule 1: Multi-Part Continuation (Part 2+ matching existing Part 1 uploaded within ±14 days)
        if (partIndex > 1 && candParts.length > 0 && (exactLineupMatch || exactSlugMatch)) {
          const alreadyHasPartIndex = candParts.some((p: any) => p.part_index === partIndex);
          if (!alreadyHasPartIndex) {
            const hasNearbyPart = candParts.some((p: any) => {
              const yt = Array.isArray(p.youtube_video) ? p.youtube_video[0] : p.youtube_video;
              if (!yt?.published_at) return false;
              const diffDays = Math.abs(pubTime - new Date(yt.published_at).getTime()) / MS_PER_DAY;
              const sameChannel =
                !video.youtube_channel_id ||
                !yt.youtube_channel_id ||
                yt.youtube_channel_id === video.youtube_channel_id;
              return sameChannel && diffDays <= 14;
            });

            if (hasNearbyPart) {
              linkedExistingBattleId = cand.id;
              linkAction = "linked_part";
              linkReason = `Matched as Part ${partIndex} of existing battle "${cand.name || cand.slug}".`;
              break;
            }
          }
        }

        // Rule 2: Poster-First Battle Waiting for Video (exact lineup match + 0 existing videos)
        if (exactLineupMatch && candParts.length === 0) {
          const sameMatchedEvent = Boolean(
            matchedEvent && cand.event_id && cand.event_id === matchedEvent.id
          );

          let sameOrgRecentEvent = false;
          const candEventOrgIds = new Set<string>([
            candEvent?.organization_id,
            ...(Array.isArray(candEvent?.event_organizations)
              ? candEvent.event_organizations.map((eo: any) => eo.organization_id)
              : []),
          ].filter(Boolean));
          if (candEvent?.date && (!channelOrgId || candEventOrgIds.size === 0 || candEventOrgIds.has(channelOrgId))) {
            const evTime = new Date(candEvent.date).getTime();
            if (!Number.isNaN(evTime)) {
              const daysAfterEvent = (pubTime - evTime) / MS_PER_DAY;
              if (daysAfterEvent >= -14 && daysAfterEvent <= 240) {
                sameOrgRecentEvent = true;
              }
            }
          }

          let recentUnassignedBattle = false;
          if (!cand.event_id && cand.created_at) {
            const ageDays = Math.abs(Date.now() - new Date(cand.created_at).getTime()) / MS_PER_DAY;
            if (ageDays <= 180) {
              recentUnassignedBattle = true;
            }
          }

          if (sameMatchedEvent || sameOrgRecentEvent || recentUnassignedBattle) {
            linkedExistingBattleId = cand.id;
            linkAction = "linked_existing";
            linkReason = sameMatchedEvent
              ? `Auto-linked to existing battle "${cand.name || cand.slug}" in ${matchedEvent?.event_name}.`
              : `Auto-linked to existing un-video'd battle "${cand.name || cand.slug}".`;

            // Non-destructively fill missing event_id or tournament_battles on the matched battle
            if (!cand.event_id && matchedEvent) {
              await supabase
                .from("battles")
                .update({ event_id: matchedEvent.id })
                .eq("id", cand.id);
            }
            const candTourneys = Array.isArray(cand.tournament_battles)
              ? cand.tournament_battles
              : [];
            if (matchedTournament && candTourneys.length === 0) {
              await supabase.from("tournament_battles").insert({
                tournament_id: matchedTournament.id,
                battle_id: cand.id,
                stage: matchedTournamentStage,
              });
            }
            break;
          }
        }
      }
    }

    // If matched an existing battle (poster-first or Part N), link the video and finish!
    if (linkedExistingBattleId && linkAction) {
      const { data: existingPartCheck } = await supabase
        .from("battle_youtube_parts")
        .select("id")
        .eq("youtube_video_id", video.id)
        .limit(1);

      if (!existingPartCheck || existingPartCheck.length === 0) {
        const { error: partErr } = await supabase.from("battle_youtube_parts").insert([
          {
            battle_id: linkedExistingBattleId,
            youtube_video_id: video.id,
            part_index: partIndex,
            part_label: partTitle || (partIndex > 1 ? `Part ${partIndex}` : null),
          },
        ]);

        if (partErr && partErr.code !== "23505") {
          throw new Error(`Failed to link video to existing battle: ${partErr.message}`);
        }
      }

      const meta: AutoBattleMeta = {
        action: linkAction,
        reason: linkReason,
        matched_event_id: matchedEvent?.id || null,
        matched_event_name: matchedEvent?.event_name || null,
        matched_tournament_id: matchedTournament?.id || null,
        matched_tournament_stage: matchedTournamentStage,
        matched_emcee_count: resolvedParticipants.length,
        total_parsed_emcees: totalParsedEmcees,
        unmatched_participants: unmatchedParticipants,
        processed_at: nowIso,
      };

      await persistVideoIngestStatus(supabase, video.id, "linked", linkedExistingBattleId, meta);
      await maybeTriggerAutoTranscribe(supabase, video, video.channel);

      if (options?.revalidate !== false) {
        try {
          revalidateTag("battles", "max");
          revalidatePath("/admin/battles");
          revalidatePath("/admin/youtube-videos");
        } catch {
          // Safe outside request context
        }
      }

      return {
        videoId: video.id,
        status: "linked",
        battleId: linkedExistingBattleId,
        meta,
      };
    }

    // 8. Auto-Create New `draft` Battle
    const matchFormat = inferMatchFormat(sideNamesList);
    const vocalFormat = /\bon[\s-]?beat\b|\bfreestyle\s+battle\b/i.test(rawTitle)
      ? "on_beat"
      : "a_cappella";
    const isPromo = /\bpromo\b/i.test(rawTitle);
    const isTryout = /\btryouts?\b|process of illumination/i.test(rawTitle);

    const displaySides = displaySideNames.map((names) => names.join(" & "));
    const battleName =
      displaySideNames.length >= 4
        ? `Royal Rumble: ${displaySides.join(" vs ")}`
        : displaySides.join(" vs ");

    const baseSlug = battleSlugFromTitle(battleTitle);
    const uniqueSlug = await generateUniqueBattleSlug(supabase, baseSlug, referenceYear);

    const { data: createdBattle, error: createErr } = await supabase
      .from("battles")
      .insert([
        {
          name: battleName,
          slug: uniqueSlug,
          event_id: matchedEvent?.id || null,
          match_format: matchFormat,
          vocal_format: vocalFormat,
          primary_language: "Tagalog",
          is_promo: isPromo,
          is_tryout: isTryout,
          status: "draft",
        },
      ])
      .select("id")
      .single();

    if (createErr || !createdBattle) {
      throw new Error(`Failed to create draft battle: ${createErr?.message || "Unknown error"}`);
    }

    // Insert ONLY high-confidence matched emcees (never auto-create junk emcee records)
    if (resolvedParticipants.length > 0) {
      const participantRows = resolvedParticipants.map((p) => ({
        battle_id: createdBattle.id,
        emcee_id: p.emcee_id,
        team_side: p.team_side,
        billed_as: p.billed_as,
        is_unofficial: false,
      }));
      const { error: partInsertErr } = await supabase
        .from("battle_participants")
        .insert(participantRows);
      if (partInsertErr) {
        console.error(
          `[AutoBattle] Failed to insert participants for battle ${createdBattle.id}:`,
          partInsertErr.message
        );
      }
    }

    // Link YouTube video in battle_youtube_parts
    const { error: ytPartErr } = await supabase.from("battle_youtube_parts").insert([
      {
        battle_id: createdBattle.id,
        youtube_video_id: video.id,
        part_index: partIndex,
        part_label: partTitle || (partIndex > 1 ? `Part ${partIndex}` : null),
      },
    ]);

    if (ytPartErr) {
      console.error(
        `[AutoBattle] Failed to link video ${video.id} to draft battle ${createdBattle.id}:`,
        ytPartErr.message
      );
    }

    // Link tournament if matched
    if (matchedTournament) {
      const { error: tbErr } = await supabase.from("tournament_battles").insert({
        tournament_id: matchedTournament.id,
        battle_id: createdBattle.id,
        stage: matchedTournamentStage,
      });
      if (tbErr) {
        console.error(
          `[AutoBattle] Failed to link tournament to draft battle ${createdBattle.id}:`,
          tbErr.message
        );
      }
    }

    const finalStatus: AutoBattleStatus =
      unmatchedParticipants.length > 0 ? "needs_review" : "created_draft";

    const meta: AutoBattleMeta = {
      action: "created_draft",
      reason:
        unmatchedParticipants.length > 0
          ? `Created draft with ${unmatchedParticipants.length} unmatched emcee(s) needing review.`
          : "Created draft battle with all emcees resolved.",
      matched_event_id: matchedEvent?.id || null,
      matched_event_name: matchedEvent?.event_name || null,
      matched_tournament_id: matchedTournament?.id || null,
      matched_tournament_stage: matchedTournamentStage,
      matched_emcee_count: resolvedParticipants.length,
      total_parsed_emcees: totalParsedEmcees,
      unmatched_participants: unmatchedParticipants,
      processed_at: nowIso,
    };

    await persistVideoIngestStatus(supabase, video.id, finalStatus, createdBattle.id, meta);
    await maybeTriggerAutoTranscribe(supabase, video, video.channel);

    if (options?.revalidate !== false) {
      try {
        revalidateTag("battles", "max");
        revalidatePath("/admin/battles");
        revalidatePath("/admin/youtube-videos");
      } catch {
        // Safe outside request context
      }
    }

    return {
      videoId: video.id,
      status: finalStatus,
      battleId: createdBattle.id,
      meta,
    };
  } catch (err: any) {
    console.error(`[AutoBattle] Error ingesting video ${videoId}:`, err);
    const meta: AutoBattleMeta = {
      action: "failed",
      reason: err?.message || "Unexpected error during auto-battle ingestion.",
      processed_at: nowIso,
    };
    await persistVideoIngestStatus(supabase, videoId, "failed", null, meta);
    return { videoId, status: "failed", battleId: null, meta };
  }
}

/**
 * Batch helper that loads dictionaries once and processes multiple video IDs sequentially
 * (sequential so Part 1 and Part 2 uploaded in the same batch link to each other cleanly).
 */
export async function ingestBattlesForVideos(
  videoIds: string[],
  options?: { force?: boolean; revalidate?: boolean }
): Promise<{
  linked: number;
  createdDraft: number;
  needsReview: number;
  skipped: number;
  failed: number;
  results: VideoBattleIngestResult[];
}> {
  const summary = {
    linked: 0,
    createdDraft: 0,
    needsReview: 0,
    skipped: 0,
    failed: 0,
    results: [] as VideoBattleIngestResult[],
  };

  if (videoIds.length === 0) return summary;

  const supabase = createAdminClient();
  const dictionaries = await loadIngestDictionaries(supabase);

  for (const videoId of videoIds) {
    const res = await ingestBattleForVideo(videoId, {
      dictionaries,
      force: options?.force,
      revalidate: false,
    });
    summary.results.push(res);
    if (res.status === "linked") summary.linked++;
    else if (res.status === "created_draft") summary.createdDraft++;
    else if (res.status === "needs_review") summary.needsReview++;
    else if (res.status === "skipped") summary.skipped++;
    else if (res.status === "failed") summary.failed++;
  }

  if (options?.revalidate !== false) {
    try {
      revalidateTag("battles", "max");
      revalidatePath("/admin/battles");
      revalidatePath("/admin/youtube-videos");
    } catch {
      // Safe outside request context
    }
  }

  return summary;
}
