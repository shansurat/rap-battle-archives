import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getStorageUrl } from "@/lib/utils";
import {
  resolveEventOrganizers,
  type EventWithOrganizationsShape,
} from "@/lib/utils/event-organizers";
import {
  processTranscriptionWords,
  processYoutubeTranscriptionWords,
} from "@/lib/utils/transcription";
import {
  analyzeBattleVerdict,
  buildMatchupLabelFromTeams,
  isTournamentFinalsStage,
  normalizeWinnerArray,
  parseTimestampToSeconds,
  parseUtcDateMs,
  resolveBattleTiming,
  resolveBattleViewCount,
} from "./stats";
import type {
  BattleBracketContext,
  BattleBracketMatchRef,
  BattleChapterItem,
  BattleCrewRef,
  BattleDetailModel,
  BattleDivisionRef,
  BattleEmceeSnapshot,
  BattleEmceeTitleRef,
  BattleEventRef,
  BattleHostRef,
  BattleImageAsset,
  BattleJudgeVoteItem,
  BattleOrganizerRef,
  BattleOrgStatsMap,
  BattlePagePayload,
  BattleParticipantItem,
  BattlePosterAsset,
  BattlePriorBattleRef,
  BattlePriorFormItem,
  BattleRematchItem,
  BattleSiblingItem,
  BattleTournamentRef,
  BattleVideoPartItem,
  WatchVideoPartRaw,
} from "./types";

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] || null : value;
}

function unwrapArray<T>(value: T | T[] | null | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

interface RawImageRef {
  id?: string | null;
  public_url?: string | null;
  storage_path?: string | null;
  alt_text?: string | null;
  caption?: string | null;
  credit?: string | null;
  source_url?: string | null;
}

function resolveImageUrl(img: RawImageRef | null | undefined): string | null {
  if (!img) return null;
  if (img.storage_path) return getStorageUrl(img.storage_path);
  return img.public_url || null;
}

function mapImageAsset(
  img: RawImageRef | RawImageRef[] | null | undefined,
  fallbackAlt: string
): BattleImageAsset | null {
  const single = unwrapSingle(img);
  const url = resolveImageUrl(single);
  if (!url) return null;
  return {
    url,
    alt: single?.alt_text?.trim() || fallbackAlt,
    caption: single?.caption?.trim() || null,
    credit: single?.credit?.trim() || null,
    sourceUrl: single?.source_url?.trim() || null,
  };
}

interface RawEventNested extends EventWithOrganizationsShape {
  id: string;
  event_name?: string | null;
  slug: string;
  date?: string | null;
  year?: number | null;
  venue_name?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  google_maps_url?: string | null;
  logo?: RawImageRef | RawImageRef[] | null;
  poster?: RawImageRef | RawImageRef[] | null;
  parent_event?: RawEventNested | RawEventNested[] | null;
}

interface RawParticipantNested {
  id?: string | null;
  emcee_id?: string | null;
  team_side?: string | null;
  billed_as?: string | null;
  guest_name?: string | null;
  is_unofficial?: boolean | null;
  representing_organization_id?: string | null;
  emcee?:
    | {
        id?: string | null;
        stage_name?: string | null;
        slug?: string | null;
        hometown?: string | null;
        avatar?: RawImageRef | RawImageRef[] | null;
      }
    | Array<{
        id?: string | null;
        stage_name?: string | null;
        slug?: string | null;
        hometown?: string | null;
        avatar?: RawImageRef | RawImageRef[] | null;
      }>
    | null;
  battle_participant_crews?: Array<{
    crew?:
      | { id?: string | null; name?: string | null; slug?: string | null }
      | Array<{ id?: string | null; name?: string | null; slug?: string | null }>
      | null;
  }> | null;
}

interface RawJudgmentNested {
  id?: string | null;
  voted_for_team?: string | null;
  sort_order?: number | null;
  judge?:
    | {
        id?: string | null;
        emcee_id?: string | null;
        guest_name?: string | null;
        guest_image_url?: string | null;
        emcee?:
          | {
              id?: string | null;
              stage_name?: string | null;
              slug?: string | null;
              avatar?: RawImageRef | RawImageRef[] | null;
            }
          | Array<{
              id?: string | null;
              stage_name?: string | null;
              slug?: string | null;
              avatar?: RawImageRef | RawImageRef[] | null;
            }>
          | null;
      }
    | Array<{
        id?: string | null;
        emcee_id?: string | null;
        guest_name?: string | null;
        guest_image_url?: string | null;
        emcee?:
          | {
              id?: string | null;
              stage_name?: string | null;
              slug?: string | null;
              avatar?: RawImageRef | RawImageRef[] | null;
            }
          | Array<{
              id?: string | null;
              stage_name?: string | null;
              slug?: string | null;
              avatar?: RawImageRef | RawImageRef[] | null;
            }>
          | null;
      }>
    | null;
}

interface RawBattlePosterNested {
  id?: string | null;
  image_id?: string | null;
  is_main?: boolean | null;
  sort_order?: number | null;
  image?: RawImageRef | RawImageRef[] | null;
}

interface RawTournamentBattleNested {
  id?: string | null;
  stage?: string | null;
  match_number?: number | null;
  next_match_id?: string | null;
  tournament?:
    | {
        id?: string | null;
        name?: string | null;
        slug?: string | null;
        year?: number | null;
        logo?: RawImageRef | RawImageRef[] | null;
        poster?: RawImageRef | RawImageRef[] | null;
      }
    | Array<{
        id?: string | null;
        name?: string | null;
        slug?: string | null;
        year?: number | null;
        logo?: RawImageRef | RawImageRef[] | null;
        poster?: RawImageRef | RawImageRef[] | null;
      }>
    | null;
}

interface RawBattleDetailRow {
  id: string;
  slug: string;
  name?: string | null;
  event_id?: string | null;
  division_id?: string | null;
  match_format?: string | null;
  vocal_format?: string | null;
  primary_language?: string | null;
  view_count?: number | null;
  is_promo?: boolean | null;
  is_tryout?: boolean | null;
  winner?: string[] | string | null;
  status?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  guest_host_name?: string | null;
  poster?: RawImageRef | RawImageRef[] | null;
  battle_posters?: RawBattlePosterNested[] | RawBattlePosterNested | null;
  cover_image?: RawImageRef | RawImageRef[] | null;
  event?: RawEventNested | RawEventNested[] | null;
  tournament_battles?:
    | RawTournamentBattleNested[]
    | RawTournamentBattleNested
    | null;
  division?:
    | { id?: string | null; name?: string | null; slug?: string | null }
    | Array<{ id?: string | null; name?: string | null; slug?: string | null }>
    | null;
  host?:
    | {
        id?: string | null;
        stage_name?: string | null;
        slug?: string | null;
        avatar?: RawImageRef | RawImageRef[] | null;
      }
    | Array<{
        id?: string | null;
        stage_name?: string | null;
        slug?: string | null;
        avatar?: RawImageRef | RawImageRef[] | null;
      }>
    | null;
  battle_participants?: RawParticipantNested[] | null;
  battle_youtube_parts?: WatchVideoPartRaw[] | null;
  battle_judgments?: RawJudgmentNested[] | null;
  transcriptions?: Array<{
    emcee_id?: string | null;
    round_name?: string | null;
    lyrics?: string | null;
    timestamp_start?: string | null;
    timestamp_end?: string | null;
    is_rebuttal?: boolean | null;
  }> | null;
}

const BATTLE_DETAIL_SELECT = `
  id,
  slug,
  name,
  event_id,
  division_id,
  match_format,
  vocal_format,
  primary_language,
  view_count,
  is_promo,
  is_tryout,
  winner,
  status,
  created_at,
  updated_at,
  guest_host_name,
  poster:poster_id(id, public_url, storage_path, alt_text, caption, credit, source_url),
  battle_posters(id, image_id, is_main, sort_order, image:images!image_id(id, public_url, storage_path, alt_text, caption, credit, source_url)),
  cover_image:cover_image_id(id, public_url, storage_path, alt_text, caption, credit, source_url),
  event:event_id(
    id,
    event_name,
    slug,
    city,
    country,
    venue_name,
    address,
    google_maps_url,
    date,
    year,
    poster:images!events_poster_id_fkey(id, public_url, storage_path, alt_text, caption, credit, source_url),
    logo:images!events_logo_id_fkey(id, public_url, storage_path, alt_text),
    organization:organizations!events_organization_id_fkey(
      id,
      name,
      slug,
      logo_image:logo_id(public_url, storage_path)
    ),
    event_organizations(
      organization_id,
      is_primary,
      sort_order,
      organization:organizations(
        id,
        name,
        slug,
        logo_image:logo_id(public_url, storage_path)
      )
    ),
    parent_event:parent_event_id(
      id,
      event_name,
      slug,
      venue_name,
      address,
      google_maps_url,
      city,
      country,
      date,
      year,
      poster:images!events_poster_id_fkey(id, public_url, storage_path, alt_text, caption, credit, source_url),
      logo:images!events_logo_id_fkey(id, public_url, storage_path, alt_text),
      organization:organizations!events_organization_id_fkey(
        id,
        name,
        slug,
        logo_image:logo_id(public_url, storage_path)
      ),
      event_organizations(
        organization_id,
        is_primary,
        sort_order,
        organization:organizations(
          id,
          name,
          slug,
          logo_image:logo_id(public_url, storage_path)
        )
      )
    )
  ),
  tournament_battles(
    id,
    stage,
    match_number,
    next_match_id,
    tournament:tournaments(
      id,
      name,
      slug,
      year,
      logo:logo_id(public_url, storage_path),
      poster:poster_id(public_url, storage_path)
    )
  ),
  division:division_id(id, name, slug),
  host:host_id(id, stage_name, slug, avatar:avatar_id(public_url, storage_path)),
  battle_participants(
    id,
    emcee_id,
    team_side,
    billed_as,
    guest_name,
    is_unofficial,
    representing_organization_id,
    emcee:emcee_id(
      id,
      stage_name,
      slug,
      hometown,
      avatar:avatar_id(public_url, storage_path)
    ),
    battle_participant_crews(
      crew:crew_id(id, name, slug)
    )
  ),
  battle_youtube_parts(
    id,
    part_index,
    part_label,
    youtube_video:youtube_video_id(
      id,
      youtube_id,
      youtube_title,
      view_count,
      duration_seconds,
      published_at,
      updated_at,
      youtube_video_transcriptions(full_text, utterances, words),
      video_chapters(id, chapter_title, chapter_type, timestamp_start)
    )
  ),
  battle_judgments(
    id,
    voted_for_team,
    sort_order,
    judge:judge_id(
      id,
      emcee_id,
      guest_name,
      guest_image_url,
      emcee:emcee_id(
        id,
        stage_name,
        slug,
        avatar:avatar_id(public_url, storage_path)
      )
    )
  ),
  transcriptions(
    emcee_id,
    round_name,
    lyrics,
    timestamp_start,
    timestamp_end,
    is_rebuttal
  )
`;

function buildCompactMatchupLabel(
  participants: Array<{
    team_side?: string | null;
    billed_as?: string | null;
    guest_name?: string | null;
    emcee?:
      | { stage_name?: string | null }
      | Array<{ stage_name?: string | null }>
      | null;
  }>,
  fallbackName: string | null,
  fallbackSlug: string
): string {
  if (!participants || participants.length === 0) {
    return fallbackName || fallbackSlug;
  }
  const bySide = new Map<string, string[]>();
  for (const p of participants) {
    const side = p.team_side || "1";
    const emcee = unwrapSingle(p.emcee);
    const name =
      p.billed_as?.trim() ||
      emcee?.stage_name?.trim() ||
      p.guest_name?.trim() ||
      "Unknown";
    const list = bySide.get(side) || [];
    list.push(name);
    bySide.set(side, list);
  }
  return Array.from(bySide.keys())
    .sort()
    .map((s) => (bySide.get(s) || []).join(" / "))
    .join(" vs ");
}

function resolveSimpleWinnerLabel(
  winnerRaw: string[] | string | null | undefined,
  participants: Array<{
    team_side?: string | null;
    billed_as?: string | null;
    guest_name?: string | null;
    is_unofficial?: boolean | null;
    emcee?:
      | { stage_name?: string | null }
      | Array<{ stage_name?: string | null }>
      | null;
  }>
): { winnerLabel: string | null; isDraw: boolean } {
  const tokens = normalizeWinnerArray(winnerRaw);
  const lowered = tokens.map((t) => t.toLowerCase());
  if (lowered.some((t) => t === "draw" || t === "tie")) {
    return { winnerLabel: "Draw", isDraw: true };
  }
  if (lowered.includes("unjudged") || tokens.length === 0) {
    return { winnerLabel: null, isDraw: false };
  }
  const winners = participants
    .filter((p) => !p.is_unofficial && p.team_side && tokens.includes(p.team_side))
    .map((p) => {
      const emcee = unwrapSingle(p.emcee);
      return (
        p.billed_as?.trim() ||
        emcee?.stage_name?.trim() ||
        p.guest_name?.trim() ||
        "Unknown"
      );
    });

  if (winners.length > 0) {
    return { winnerLabel: winners.join(" / "), isDraw: false };
  }
  return { winnerLabel: null, isDraw: false };
}

interface RawHistoryParticipantRow {
  emcee_id?: string | null;
  team_side?: string | null;
  is_unofficial?: boolean | null;
  battle?:
    | {
        id: string;
        slug?: string | null;
        name?: string | null;
        winner?: string[] | string | null;
        is_promo?: boolean | null;
        is_tryout?: boolean | null;
        status?: string | null;
        created_at?: string | null;
        event?:
          | {
              id?: string | null;
              event_name?: string | null;
              slug?: string | null;
              date?: string | null;
              year?: number | null;
              organization_id?: string | null;
              event_organizations?: Array<{
                organization_id?: string | null;
              }> | null;
              parent_event?:
                | {
                    id?: string | null;
                    event_name?: string | null;
                    date?: string | null;
                    year?: number | null;
                    organization_id?: string | null;
                    event_organizations?: Array<{
                      organization_id?: string | null;
                    }> | null;
                  }
                | Array<{
                    id?: string | null;
                    event_name?: string | null;
                    date?: string | null;
                    year?: number | null;
                    organization_id?: string | null;
                    event_organizations?: Array<{
                      organization_id?: string | null;
                    }> | null;
                  }>
                | null;
            }
          | Array<{
              id?: string | null;
              event_name?: string | null;
              slug?: string | null;
              date?: string | null;
              year?: number | null;
              organization_id?: string | null;
              event_organizations?: Array<{
                organization_id?: string | null;
              }> | null;
              parent_event?:
                | {
                    id?: string | null;
                    event_name?: string | null;
                    date?: string | null;
                    year?: number | null;
                    organization_id?: string | null;
                    event_organizations?: Array<{
                      organization_id?: string | null;
                    }> | null;
                  }
                | Array<{
                    id?: string | null;
                    event_name?: string | null;
                    date?: string | null;
                    year?: number | null;
                    organization_id?: string | null;
                    event_organizations?: Array<{
                      organization_id?: string | null;
                    }> | null;
                  }>
                | null;
            }>
          | null;
        battle_participants?: Array<{
          emcee_id?: string | null;
          team_side?: string | null;
          billed_as?: string | null;
          guest_name?: string | null;
          is_unofficial?: boolean | null;
          emcee?:
            | { stage_name?: string | null }
            | Array<{ stage_name?: string | null }>
            | null;
        }> | null;
      }
    | Array<unknown>
    | null;
}

async function fetchBattlePageDataUncached(
  slug: string
): Promise<BattlePagePayload | null> {
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );

  const { data: rawData, error } = await supabase
    .from("battles")
    .select(BATTLE_DETAIL_SELECT)
    .eq("slug", slug)
    .single();

  if (error || !rawData) {
    return null;
  }

  const raw = rawData as unknown as RawBattleDetailRow;
  const rawEvent = unwrapSingle(raw.event);
  const rawParentEvent = unwrapSingle(rawEvent?.parent_event);

  const directOrganizers = resolveEventOrganizers(rawEvent);
  const resolvedOrganizers =
    directOrganizers.length > 0
      ? directOrganizers
      : resolveEventOrganizers(rawParentEvent);
  const organizers: BattleOrganizerRef[] = resolvedOrganizers.map((o) => ({
    id: o.id,
    name: o.name,
    slug: o.slug,
    logoUrl: o.logoUrl,
    logoStoragePath: o.logoStoragePath,
    isPrimary: o.isPrimary,
    sortOrder: o.sortOrder,
  }));
  const organizerIds = organizers.map((o) => o.id);

  // Extract participants & judges IDs for parallel enrichment queries
  const rawParticipants = unwrapArray(raw.battle_participants);
  const rawJudgments = unwrapArray(raw.battle_judgments);

  const participantEmceeIds = Array.from(
    new Set(
      rawParticipants
        .map((p) => p.emcee_id || unwrapSingle(p.emcee)?.id)
        .filter((id): id is string => Boolean(id))
    )
  );

  const representingOrgIds = Array.from(
    new Set(
      rawParticipants
        .map((p) => p.representing_organization_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  const judgeIds = Array.from(
    new Set(
      rawJudgments
        .map((j) => unwrapSingle(j.judge)?.id)
        .filter((id): id is string => Boolean(id))
    )
  );
  const judgeEmceeIds = Array.from(
    new Set(
      rawJudgments
        .map((j) => {
          const jdg = unwrapSingle(j.judge);
          return jdg?.emcee_id || unwrapSingle(jdg?.emcee)?.id;
        })
        .filter((id): id is string => Boolean(id))
    )
  );

  const rawTb = unwrapSingle(raw.tournament_battles);
  const rawTournament = unwrapSingle(rawTb?.tournament);
  const tournamentId = rawTournament?.id || null;

  // Parallel contextual enrichment (single round-trip)
  const [
    historyRes,
    champsRes,
    repOrgsRes,
    judgeFoughtRes,
    judgeJudgedRes,
    siblingBattlesRes,
    tournamentBracketRes,
    orgStatsEntries,
  ] = await Promise.all([
    participantEmceeIds.length > 0
      ? supabase
          .from("battle_participants")
          .select(
            `
            emcee_id,
            team_side,
            is_unofficial,
            battle:battle_id(
              id,
              slug,
              name,
              winner,
              is_promo,
              is_tryout,
              status,
              created_at,
              event:event_id(
                id,
                event_name,
                slug,
                date,
                year,
                organization_id,
                event_organizations(organization_id),
                parent_event:parent_event_id(
                  id,
                  event_name,
                  date,
                  year,
                  organization_id,
                  event_organizations(organization_id)
                )
              ),
              battle_participants(
                emcee_id,
                team_side,
                billed_as,
                guest_name,
                is_unofficial,
                emcee:emcee_id(stage_name)
              )
            )
          `
          )
          .in("emcee_id", participantEmceeIds)
      : Promise.resolve({ data: [] as unknown[] }),
    participantEmceeIds.length > 0
      ? supabase
          .from("tournament_placements")
          .select(
            "emcee_id, placement, tournament:tournament_id(id, name, slug, year, status)"
          )
          .in("emcee_id", participantEmceeIds)
          .eq("placement", 1)
      : Promise.resolve({ data: [] as unknown[] }),
    representingOrgIds.length > 0
      ? supabase
          .from("organizations")
          .select("id, name, slug, logo_image:logo_id(public_url, storage_path)")
          .in("id", representingOrgIds)
      : Promise.resolve({ data: [] as unknown[] }),
    judgeEmceeIds.length > 0
      ? supabase
          .from("battle_participants")
          .select("emcee_id, battle:battle_id(id, status, is_tryout)")
          .in("emcee_id", judgeEmceeIds)
      : Promise.resolve({ data: [] as unknown[] }),
    judgeIds.length > 0
      ? Promise.all(
          judgeIds.map((jid) =>
            supabase
              .from("battle_judgments")
              .select(
                `
                judge_id,
                voted_for_team,
                battle:battle_id(
                  id,
                  status,
                  winner,
                  is_promo,
                  is_tryout,
                  created_at,
                  event:event_id(
                    date,
                    year,
                    parent_event:parent_event_id(date, year)
                  )
                )
                `
              )
              .eq("judge_id", jid)
          )
        ).then((results) => ({
          data: results.flatMap((r) => r.data || []) as unknown[],
        }))
      : Promise.resolve({ data: [] as unknown[] }),
    rawEvent?.id
      ? supabase
          .from("battles")
          .select(
            `
            id,
            slug,
            name,
            match_format,
            winner,
            is_promo,
            is_tryout,
            view_count,
            status,
            battle_participants(team_side, billed_as, guest_name, is_unofficial, emcee:emcee_id(stage_name)),
            battle_youtube_parts(youtube_video:youtube_video_id(view_count)),
            tournament_battles(stage, tournament:tournaments(name))
          `
          )
          .eq("event_id", rawEvent.id)
          .eq("status", "published")
      : Promise.resolve({ data: [] as unknown[] }),
    tournamentId
      ? supabase
          .from("tournament_battles")
          .select(
            `
            id,
            stage,
            match_number,
            next_match_id,
            battle:battle_id(
              id,
              slug,
              name,
              status,
              winner,
              battle_participants(team_side, billed_as, guest_name, is_unofficial, emcee:emcee_id(stage_name))
            )
          `
          )
          .eq("tournament_id", tournamentId)
      : Promise.resolve({ data: [] as unknown[] }),
    Promise.all(
      organizers.map(async (org) => {
        const [{ data: orgEvents }, { data: coEvents }, { count: tCount }] =
          await Promise.all([
            supabase.from("events").select("id").eq("organization_id", org.id),
            supabase
              .from("event_organizations")
              .select("event_id")
              .eq("organization_id", org.id),
            supabase
              .from("tournaments")
              .select("id", { count: "exact", head: true })
              .eq("organization_id", org.id),
          ]);
        const evIds = Array.from(
          new Set(
            [
              ...(orgEvents || []).map((e: { id?: string | null }) => e.id),
              ...(coEvents || []).map(
                (e: { event_id?: string | null }) => e.event_id
              ),
            ].filter((id): id is string => Boolean(id))
          )
        );
        let bCount = 0;
        if (evIds.length > 0) {
          const { count } = await supabase
            .from("battles")
            .select("id", { count: "exact", head: true })
            .in("event_id", evIds)
            .eq("status", "published");
          bCount = count || 0;
        }
        return {
          orgId: org.id,
          stats: {
            battles: bCount,
            events: evIds.length,
            tournaments: tCount || 0,
          },
        };
      })
    ),
  ]);

  // 1. Video parts, views, duration, chapters, and transcript lines
  const watchVideoParts = [...unwrapArray(raw.battle_youtube_parts)].sort(
    (a, b) => (a.part_index ?? 0) - (b.part_index ?? 0)
  );

  let youtubeViewsTotal = 0;
  let totalDurationSeconds = 0;
  const videoParts: BattleVideoPartItem[] = [];

  for (let idx = 0; idx < watchVideoParts.length; idx++) {
    const part = watchVideoParts[idx];
    const vid = unwrapSingle(part.youtube_video);
    if (!vid?.youtube_id) continue;

    const vc = Number(vid.view_count) || 0;
    const dur = Number(vid.duration_seconds) || 0;
    youtubeViewsTotal += vc;
    totalDurationSeconds += dur;

    const chapters: BattleChapterItem[] = unwrapArray(vid.video_chapters)
      .filter((ch) => Boolean(ch.chapter_title && ch.timestamp_start))
      .map((ch, cIdx) => ({
        id: ch.id || `ch-${idx}-${cIdx}`,
        title: (ch.chapter_title || "").trim(),
        type: ch.chapter_type || null,
        timestampStart: (ch.timestamp_start || "0:00").trim(),
        startSeconds: parseTimestampToSeconds(ch.timestamp_start),
      }))
      .sort((a, b) => a.startSeconds - b.startSeconds);

    videoParts.push({
      id: vid.id || `vp-${idx}`,
      partIndex: part.part_index ?? idx + 1,
      partLabel: part.part_label?.trim() || null,
      youtubeId: vid.youtube_id,
      youtubeTitle: vid.youtube_title?.trim() || null,
      viewCount: vc,
      durationSeconds: dur,
      publishedAt: vid.published_at
        ? vid.published_at.replace(" ", "T")
        : null,
      updatedAt: vid.updated_at ? vid.updated_at.replace(" ", "T") : null,
      chapters,
    });
  }

  const primaryVideoPart = videoParts[0] || null;
  const isUploaded = videoParts.length > 0;
  const viewCount = resolveBattleViewCount(youtubeViewsTotal, raw.view_count);

  // Process primary transcript lines for WatchTab
  const curatedTranscriptions = unwrapArray(raw.transcriptions);
  let processedLines: unknown[] = [];
  if (curatedTranscriptions.length > 0) {
    processedLines = curatedTranscriptions;
  } else {
    const primaryRawVideo = unwrapSingle(watchVideoParts[0]?.youtube_video);
    const ytTrans = unwrapSingle(primaryRawVideo?.youtube_video_transcriptions);
    if (ytTrans?.words && Array.isArray(ytTrans.words)) {
      const wordsArr = ytTrans.words as Array<{ isLineBreak?: unknown }>;
      const isYoutube = wordsArr.some((w) => w.isLineBreak !== undefined);
      processedLines = isYoutube
        ? processYoutubeTranscriptionWords(wordsArr as never)
        : processTranscriptionWords(wordsArr as never);
    }
  }

  // 2. Timing (fixed: uses event.date -> event.year -> youtube_published_at, never created_at)
  const timing = resolveBattleTiming({
    eventDate: rawEvent?.date,
    parentEventDate: rawParentEvent?.date,
    eventYear: rawEvent?.year,
    parentEventYear: rawParentEvent?.year,
    youtubePublishedAt: primaryVideoPart?.publishedAt,
    isUploaded,
  });

  // 3. Representing org map + championships map + emcee history snapshots + rematches
  const repOrgMap = new Map<
    string,
    { id: string; name: string; slug: string | null; logoUrl: string | null }
  >();
  for (const row of (repOrgsRes.data || []) as Array<{
    id: string;
    name?: string | null;
    slug?: string | null;
    logo_image?: RawImageRef | RawImageRef[] | null;
  }>) {
    if (!row.id || !row.name) continue;
    repOrgMap.set(row.id, {
      id: row.id,
      name: row.name,
      slug: row.slug || null,
      logoUrl: resolveImageUrl(unwrapSingle(row.logo_image)),
    });
  }

  const champsByEmcee = new Map<string, BattleEmceeTitleRef[]>();
  const seenChampKeys = new Set<string>();
  for (const row of (champsRes.data || []) as Array<{
    emcee_id?: string | null;
    tournament?:
      | {
          id?: string | null;
          name?: string | null;
          slug?: string | null;
          year?: number | null;
          status?: string | null;
        }
      | Array<{
          id?: string | null;
          name?: string | null;
          slug?: string | null;
          year?: number | null;
          status?: string | null;
        }>
      | null;
  }>) {
    if (!row.emcee_id) continue;
    const t = unwrapSingle(row.tournament);
    if (t?.status && t.status !== "published") continue;
    const tournamentId = t?.id || `title-${seenChampKeys.size}`;
    const dedupeKey = `${row.emcee_id}::${tournamentId}`;
    if (seenChampKeys.has(dedupeKey)) continue;
    seenChampKeys.add(dedupeKey);

    const list = champsByEmcee.get(row.emcee_id) || [];
    list.push({
      tournamentId,
      name: t?.name?.trim() || "Tournament Champion",
      slug: t?.slug?.trim() || null,
      year: t?.year ?? null,
    });
    champsByEmcee.set(row.emcee_id, list);
  }
  for (const list of champsByEmcee.values()) {
    list.sort(
      (a, b) => (b.year ?? 0) - (a.year ?? 0) || a.name.localeCompare(b.name)
    );
  }

  const currentSortMs =
    parseUtcDateMs(timing.heldDate) ||
    (timing.year ? Date.UTC(timing.year, 0, 1) : 0) ||
    parseUtcDateMs(primaryVideoPart?.publishedAt) ||
    parseUtcDateMs(raw.created_at);

  const historyRows = (historyRes.data ||
    []) as unknown as RawHistoryParticipantRow[];
  const snapshotsByEmcee = new Map<string, BattleEmceeSnapshot>();

  const resolveHistoryOutcome = (
    b: Exclude<
      RawHistoryParticipantRow["battle"],
      Array<unknown> | null | undefined
    >,
    teamSide: string | null | undefined,
    isUnofficial: boolean | null | undefined
  ): BattlePriorBattleRef["outcome"] => {
    if (b.is_promo) return "promo";
    if (isUnofficial) return "unjudged";
    const wTokens = normalizeWinnerArray(b.winner);
    const wLower = wTokens.map((w) => w.toLowerCase());
    if (wTokens.length === 0 || wLower.includes("unjudged")) return "unjudged";
    if (wLower.some((w) => w === "draw" || w === "tie")) return "draw";
    if (wLower.some((w) => w === "no show" || w === "no-show")) {
      return "unjudged";
    }
    if (teamSide && wTokens.includes(teamSide)) return "win";
    return "loss";
  };

  const buildOpponentLabelForEmcee = (
    b: Exclude<
      RawHistoryParticipantRow["battle"],
      Array<unknown> | null | undefined
    >,
    emId: string,
    myTeamSide: string | null | undefined
  ): string => {
    const bps = unwrapArray(b.battle_participants);
    const opponentsBySide = new Map<string, string[]>();
    for (const bp of bps) {
      if (bp.is_unofficial) continue;
      if (bp.emcee_id === emId) continue;
      if (myTeamSide && bp.team_side === myTeamSide) continue;
      const side = bp.team_side || "opp";
      const em = unwrapSingle(bp.emcee);
      const name =
        bp.billed_as?.trim() ||
        em?.stage_name?.trim() ||
        bp.guest_name?.trim() ||
        "Unknown";
      const list = opponentsBySide.get(side) || [];
      list.push(name);
      opponentsBySide.set(side, list);
    }
    if (opponentsBySide.size > 0) {
      return Array.from(opponentsBySide.keys())
        .sort()
        .map((side) => (opponentsBySide.get(side) || []).join(" / "))
        .join(" vs ");
    }
    return b.name?.trim() || b.slug || "Opponent";
  };

  for (const emId of participantEmceeIds) {
    const seenBattleIds = new Set<string>();
    let overallOrdinal = 0;
    let leagueOrdinal = 0;
    let careerBattlesCount = 0;
    let careerWins = 0;
    let careerLosses = 0;
    let careerDraws = 0;
    let debutYear: number | null = null;

    interface ParsedPriorEntry extends BattlePriorBattleRef {
      sortMs: number;
      isPromo: boolean;
      isUnofficial: boolean;
    }
    const priorEntries: ParsedPriorEntry[] = [];

    for (const row of historyRows) {
      if (row.emcee_id !== emId) continue;
      const b = unwrapSingle(row.battle) as Exclude<
        RawHistoryParticipantRow["battle"],
        Array<unknown> | null | undefined
      > | null;
      if (!b?.id || b.status !== "published") continue;
      if (seenBattleIds.has(b.id)) continue;
      seenBattleIds.add(b.id);
      if (b.is_tryout) continue;

      const bEv = unwrapSingle(b.event);
      const bParent = unwrapSingle(bEv?.parent_event);
      const bDateRaw = bEv?.date || bParent?.date || null;
      const bYear = bEv?.year ?? bParent?.year ?? null;
      const bMs =
        parseUtcDateMs(bDateRaw) ||
        (bYear ? Date.UTC(bYear, 0, 1) : 0) ||
        parseUtcDateMs(b.created_at);

      const resolvedYear =
        bYear ?? (bMs > 0 ? new Date(bMs).getUTCFullYear() : null);
      if (
        resolvedYear &&
        resolvedYear > 1990 &&
        (debutYear === null || resolvedYear < debutYear)
      ) {
        debutYear = resolvedYear;
      }

      const outcome = resolveHistoryOutcome(b, row.team_side, row.is_unofficial);

      // Career totals across all published non-tryout battles
      careerBattlesCount += 1;
      if (!b.is_promo && !row.is_unofficial) {
        if (outcome === "win") careerWins += 1;
        else if (outcome === "loss") careerLosses += 1;
        else if (outcome === "draw") careerDraws += 1;
      }

      const isCurrentBattle = b.id === raw.id;
      const isOnOrBefore =
        isCurrentBattle || (currentSortMs > 0 && bMs > 0 && bMs <= currentSortMs);

      if (!isOnOrBefore) continue;

      overallOrdinal += 1;

      const bOrgIds = new Set<string>(
        [
          bEv?.organization_id,
          bParent?.organization_id,
          ...unwrapArray(bEv?.event_organizations).map((eo) => eo.organization_id),
          ...unwrapArray(bParent?.event_organizations).map(
            (eo) => eo.organization_id
          ),
        ].filter((id): id is string => Boolean(id))
      );

      if (organizerIds.some((targetId) => bOrgIds.has(targetId))) {
        leagueOrdinal += 1;
      }

      if (!isCurrentBattle) {
        priorEntries.push({
          battleId: b.id,
          slug: b.slug || b.id,
          outcome,
          opponentLabel: buildOpponentLabelForEmcee(b, emId, row.team_side),
          eventName: bEv?.event_name?.trim() || null,
          year: resolvedYear,
          sortMs: bMs,
          isPromo: Boolean(b.is_promo),
          isUnofficial: Boolean(row.is_unofficial),
        });
      }
    }

    // Sort prior battles chronologically ascending for streak, recent form, and last prior battle
    priorEntries.sort(
      (a, b) => a.sortMs - b.sortMs || a.battleId.localeCompare(b.battleId)
    );

    const priorDecidedEntries = priorEntries.filter(
      (
        entry
      ): entry is ParsedPriorEntry & { outcome: "win" | "loss" | "draw" } =>
        !entry.isPromo &&
        !entry.isUnofficial &&
        (entry.outcome === "win" ||
          entry.outcome === "loss" ||
          entry.outcome === "draw")
    );

    let priorWins = 0;
    let priorLosses = 0;
    let priorDraws = 0;
    for (const entry of priorDecidedEntries) {
      if (entry.outcome === "win") priorWins += 1;
      else if (entry.outcome === "loss") priorLosses += 1;
      else if (entry.outcome === "draw") priorDraws += 1;
    }

    const priorWinLossTotal = priorWins + priorLosses;
    const priorWinRate =
      priorWinLossTotal > 0
        ? Math.round((priorWins / priorWinLossTotal) * 100)
        : null;

    const recentPriorForm: BattlePriorFormItem[] = priorDecidedEntries
      .slice(-5)
      .map(({ battleId, slug, outcome, opponentLabel, eventName, year }) => ({
        battleId,
        slug,
        outcome,
        opponentLabel,
        eventName,
        year,
      }));

    let enteringStreak: { type: "win" | "loss"; count: number } | null = null;
    if (priorDecidedEntries.length > 0) {
      const latestOutcome =
        priorDecidedEntries[priorDecidedEntries.length - 1].outcome;
      if (latestOutcome === "win" || latestOutcome === "loss") {
        let count = 0;
        for (let i = priorDecidedEntries.length - 1; i >= 0; i -= 1) {
          if (priorDecidedEntries[i].outcome === latestOutcome) {
            count += 1;
          } else {
            break;
          }
        }
        if (count >= 2) {
          enteringStreak = { type: latestOutcome, count };
        }
      }
    }

    const lastPriorRaw =
      priorEntries.length > 0 ? priorEntries[priorEntries.length - 1] : null;
    const lastPriorBattle: BattlePriorBattleRef | null = lastPriorRaw
      ? {
          battleId: lastPriorRaw.battleId,
          slug: lastPriorRaw.slug,
          outcome: lastPriorRaw.outcome,
          opponentLabel: lastPriorRaw.opponentLabel,
          eventName: lastPriorRaw.eventName,
          year: lastPriorRaw.year,
        }
      : null;

    const careerWinLossTotal = careerWins + careerLosses;
    const careerWinRate =
      careerWinLossTotal > 0
        ? Math.round((careerWins / careerWinLossTotal) * 100)
        : null;

    const championships = champsByEmcee.get(emId) || [];

    snapshotsByEmcee.set(emId, {
      priorWins,
      priorLosses,
      priorDraws,
      priorDecidedCount: priorWins + priorLosses + priorDraws,
      priorWinRate,
      enteringStreak,
      recentPriorForm,
      lastPriorBattle,
      leagueBattleOrdinal: leagueOrdinal > 0 ? leagueOrdinal : null,
      overallBattleOrdinal: overallOrdinal > 0 ? overallOrdinal : null,
      careerBattlesCount,
      careerWins,
      careerLosses,
      careerDraws,
      careerWinRate,
      debutYear,
      championshipsCount: championships.length,
      championships,
    });
  }

  // 4. Map participants and group into teams
  const participants: BattleParticipantItem[] = rawParticipants.map((p, idx) => {
    const emcee = unwrapSingle(p.emcee);
    const emceeId = p.emcee_id || emcee?.id || null;
    const stageName =
      emcee?.stage_name?.trim() ||
      p.billed_as?.trim() ||
      p.guest_name?.trim() ||
      "Guest";
    const displayName =
      p.billed_as?.trim() ||
      emcee?.stage_name?.trim() ||
      p.guest_name?.trim() ||
      "Guest";
    const crews: BattleCrewRef[] = unwrapArray(p.battle_participant_crews)
      .map((row) => {
        const crew = unwrapSingle(row.crew);
        if (!crew?.id || !crew.name) return null;
        return { id: crew.id, name: crew.name, slug: crew.slug || null };
      })
      .filter((c): c is BattleCrewRef => c !== null);

    return {
      id: p.id || `p-${idx}`,
      emceeId,
      stageName,
      billedAs: p.billed_as?.trim() || null,
      guestName: p.guest_name?.trim() || null,
      displayName,
      slug: emcee?.slug || null,
      hometown: emcee?.hometown?.trim() || null,
      teamSide: p.team_side || "1",
      avatarUrl: resolveImageUrl(unwrapSingle(emcee?.avatar)),
      isUnofficial: Boolean(p.is_unofficial),
      isGuest: !emcee?.slug,
      crews,
      representingOrg: p.representing_organization_id
        ? repOrgMap.get(p.representing_organization_id) || null
        : null,
      snapshot: (emceeId && snapshotsByEmcee.get(emceeId)) || {
        priorWins: 0,
        priorLosses: 0,
        priorDraws: 0,
        priorDecidedCount: 0,
        priorWinRate: null,
        enteringStreak: null,
        recentPriorForm: [],
        lastPriorBattle: null,
        leagueBattleOrdinal: null,
        overallBattleOrdinal: null,
        careerBattlesCount: 0,
        careerWins: 0,
        careerLosses: 0,
        careerDraws: 0,
        careerWinRate: null,
        debutYear: null,
        championshipsCount: 0,
        championships: [],
      },
    };
  });

  const teamsMap = new Map<string, BattleParticipantItem[]>();
  for (const p of participants) {
    const list = teamsMap.get(p.teamSide) || [];
    list.push(p);
    teamsMap.set(p.teamSide, list);
  }
  const teams = Array.from(teamsMap.keys())
    .sort()
    .map((side) => teamsMap.get(side) || []);

  const matchupLabel = buildMatchupLabelFromTeams(
    teams,
    raw.name?.trim() || null,
    raw.slug
  );

  // 5. Rematch history (exact same opposing team emcee sets for 2-team matchups)
  const rematches: BattleRematchItem[] = [];
  if (teams.length === 2) {
    const teamAIds = teams[0]
      .filter((p) => !p.isUnofficial && p.emceeId)
      .map((p) => p.emceeId!)
      .sort();
    const teamBIds = teams[1]
      .filter((p) => !p.isUnofficial && p.emceeId)
      .map((p) => p.emceeId!)
      .sort();

    if (teamAIds.length > 0 && teamBIds.length > 0) {
      const targetPairKey = [teamAIds.join(","), teamBIds.join(",")]
        .sort()
        .join("|");

      const matchedMeetings = new Map<
        string,
        {
          id: string;
          slug: string;
          matchupLabel: string;
          eventName: string | null;
          date: string | null;
          year: number | null;
          sortMs: number;
          winnerLabel: string | null;
          isDraw: boolean;
          isCurrent: boolean;
        }
      >();

      for (const row of historyRows) {
        const b = unwrapSingle(row.battle) as Exclude<
          RawHistoryParticipantRow["battle"],
          Array<unknown> | null | undefined
        > | null;
        if (!b?.id || !b.slug || b.status !== "published") continue;
        if (matchedMeetings.has(b.id)) continue;

        const bParts = unwrapArray(b.battle_participants).filter(
          (bp) => !bp.is_unofficial
        );
        const sideMap = new Map<string, string[]>();
        for (const bp of bParts) {
          if (!bp.emcee_id) continue;
          const side = bp.team_side || "1";
          const list = sideMap.get(side) || [];
          list.push(bp.emcee_id);
          sideMap.set(side, list);
        }
        const sideKeys = Array.from(sideMap.keys());
        if (sideKeys.length !== 2) continue;
        const pairKey = sideKeys
          .map((s) => (sideMap.get(s) || []).sort().join(","))
          .sort()
          .join("|");
        if (pairKey !== targetPairKey) continue;

        const bEv = unwrapSingle(b.event);
        const bParent = unwrapSingle(bEv?.parent_event);
        const bDate = bEv?.date || bParent?.date || null;
        const bYear =
          (bDate ? new Date(bDate.replace(" ", "T")).getUTCFullYear() : null) ??
          bEv?.year ??
          bParent?.year ??
          null;
        const { winnerLabel, isDraw } = resolveSimpleWinnerLabel(
          b.winner,
          bParts
        );

        matchedMeetings.set(b.id, {
          id: b.id,
          slug: b.slug,
          matchupLabel: buildCompactMatchupLabel(
            bParts,
            b.name?.trim() || null,
            b.slug
          ),
          eventName: bEv?.event_name?.trim() || null,
          date: bDate,
          year: bYear,
          sortMs:
            parseUtcDateMs(bDate) ||
            (bYear ? Date.UTC(bYear, 0, 1) : 0) ||
            parseUtcDateMs(b.created_at),
          winnerLabel,
          isDraw,
          isCurrent: b.id === raw.id,
        });
      }

      if (matchedMeetings.size >= 2) {
        const ordered = Array.from(matchedMeetings.values()).sort(
          (a, b) => a.sortMs - b.sortMs
        );
        ordered.forEach((m, idx) => {
          rematches.push({
            id: m.id,
            slug: m.slug,
            matchupLabel: m.matchupLabel,
            eventName: m.eventName,
            date: m.date,
            year: m.year,
            winnerLabel: m.winnerLabel,
            isDraw: m.isDraw,
            isCurrent: m.isCurrent,
            meetingNumber: idx + 1,
          });
        });
      }
    }
  }

  // 6. Judges & server-computed judge stats (ordinal as of this battle, consensus, & competitor connections)
  const judgeFoughtBattleSets = new Map<string, Set<string>>();
  for (const row of (judgeFoughtRes.data || []) as Array<{
    emcee_id?: string | null;
    battle?:
      | { id?: string | null; status?: string | null; is_tryout?: boolean | null }
      | Array<{
          id?: string | null;
          status?: string | null;
          is_tryout?: boolean | null;
        }>
      | null;
  }>) {
    if (!row.emcee_id) continue;
    const b = unwrapSingle(row.battle);
    if (!b?.id || b.status !== "published" || b.is_tryout) continue;
    let set = judgeFoughtBattleSets.get(row.emcee_id);
    if (!set) {
      set = new Set<string>();
      judgeFoughtBattleSets.set(row.emcee_id, set);
    }
    set.add(b.id);
  }

  interface JudgeAggStats {
    seenBattles: Set<string>;
    judgedCount: number;
    judgedOrdinal: number;
    decidedJudgedCount: number;
    majorityCount: number;
  }
  const judgeStatsById = new Map<string, JudgeAggStats>();
  for (const row of (judgeJudgedRes.data || []) as Array<{
    judge_id?: string | null;
    voted_for_team?: string | null;
    battle?:
      | {
          id?: string | null;
          status?: string | null;
          winner?: string[] | string | null;
          is_promo?: boolean | null;
          is_tryout?: boolean | null;
          created_at?: string | null;
          event?:
            | {
                date?: string | null;
                year?: number | null;
                parent_event?:
                  | { date?: string | null; year?: number | null }
                  | Array<{ date?: string | null; year?: number | null }>
                  | null;
              }
            | Array<{
                date?: string | null;
                year?: number | null;
                parent_event?:
                  | { date?: string | null; year?: number | null }
                  | Array<{ date?: string | null; year?: number | null }>
                  | null;
              }>
            | null;
        }
      | Array<{
          id?: string | null;
          status?: string | null;
          winner?: string[] | string | null;
          is_promo?: boolean | null;
          is_tryout?: boolean | null;
          created_at?: string | null;
          event?:
            | {
                date?: string | null;
                year?: number | null;
                parent_event?:
                  | { date?: string | null; year?: number | null }
                  | Array<{ date?: string | null; year?: number | null }>
                  | null;
              }
            | Array<{
                date?: string | null;
                year?: number | null;
                parent_event?:
                  | { date?: string | null; year?: number | null }
                  | Array<{ date?: string | null; year?: number | null }>
                  | null;
              }>
            | null;
        }>
      | null;
  }>) {
    if (!row.judge_id) continue;
    const b = unwrapSingle(row.battle);
    if (!b?.id || b.status !== "published" || b.is_tryout) continue;

    let agg = judgeStatsById.get(row.judge_id);
    if (!agg) {
      agg = {
        seenBattles: new Set<string>(),
        judgedCount: 0,
        judgedOrdinal: 0,
        decidedJudgedCount: 0,
        majorityCount: 0,
      };
      judgeStatsById.set(row.judge_id, agg);
    }
    if (agg.seenBattles.has(b.id)) continue;
    agg.seenBattles.add(b.id);
    agg.judgedCount += 1;

    const bEv = unwrapSingle(b.event);
    const bParent = unwrapSingle(bEv?.parent_event);
    const bDateRaw = bEv?.date || bParent?.date || null;
    const bYear = bEv?.year ?? bParent?.year ?? null;
    const bMs =
      parseUtcDateMs(bDateRaw) ||
      (bYear ? Date.UTC(bYear, 0, 1) : 0) ||
      parseUtcDateMs(b.created_at);

    const isCurrentBattle = b.id === raw.id;
    const isOnOrBefore =
      isCurrentBattle || (currentSortMs > 0 && bMs > 0 && bMs <= currentSortMs);
    if (isOnOrBefore) {
      agg.judgedOrdinal += 1;
    }

    // Majority consensus calculation (decided non-promo battles with an explicit team vote)
    const vote = (row.voted_for_team || "").trim();
    const voteLower = vote.toLowerCase();
    if (
      !b.is_promo &&
      vote &&
      voteLower !== "unjudged" &&
      voteLower !== "draw" &&
      voteLower !== "tie"
    ) {
      const wTokens = normalizeWinnerArray(b.winner);
      const wLower = wTokens.map((w) => w.toLowerCase());
      const hasValidWinner =
        wTokens.length > 0 &&
        !wLower.includes("unjudged") &&
        !wLower.some(
          (w) => w === "draw" || w === "tie" || w === "no show" || w === "no-show"
        );
      if (hasValidWinner) {
        agg.decidedJudgedCount += 1;
        if (wTokens.includes(vote)) {
          agg.majorityCount += 1;
        }
      }
    }
  }

  // Detect in-memory if any judge previously battled one of the emcees on stage
  const participantDisplayByEmceeId = new Map<string, string>();
  const participantOrder: string[] = [];
  for (const p of participants) {
    if (p.emceeId && !p.isUnofficial && !participantDisplayByEmceeId.has(p.emceeId)) {
      participantDisplayByEmceeId.set(p.emceeId, p.displayName);
      participantOrder.push(p.emceeId);
    }
  }
  const judgeEmceeIdSet = new Set(judgeEmceeIds);
  const foughtCompetitorsByJudgeEmcee = new Map<string, Set<string>>();
  for (const row of historyRows) {
    if (!row.emcee_id || !participantDisplayByEmceeId.has(row.emcee_id)) continue;
    const b = unwrapSingle(row.battle) as Exclude<
      RawHistoryParticipantRow["battle"],
      Array<unknown> | null | undefined
    > | null;
    if (!b?.id || b.status !== "published" || b.is_tryout) continue;
    for (const bp of unwrapArray(b.battle_participants)) {
      if (bp.is_unofficial || !bp.emcee_id) continue;
      if (!judgeEmceeIdSet.has(bp.emcee_id)) continue;
      if (bp.emcee_id === row.emcee_id) continue;
      if (row.team_side && bp.team_side && bp.team_side === row.team_side) {
        continue;
      }
      let set = foughtCompetitorsByJudgeEmcee.get(bp.emcee_id);
      if (!set) {
        set = new Set<string>();
        foughtCompetitorsByJudgeEmcee.set(bp.emcee_id, set);
      }
      set.add(row.emcee_id);
    }
  }

  const judges: BattleJudgeVoteItem[] = rawJudgments
    .map((j, idx) => {
      const judge = unwrapSingle(j.judge);
      if (!judge) return null;
      const emcee = unwrapSingle(judge.emcee);
      const emceeId = judge.emcee_id || emcee?.id || null;
      const name =
        emcee?.stage_name?.trim() ||
        judge.guest_name?.trim() ||
        "Official Judge";
      const isAnonymous =
        !emceeId && /^(unknown|crowd|tba|n\/a|official judge)$/i.test(name);
      const avatarUrl =
        resolveImageUrl(unwrapSingle(emcee?.avatar)) ||
        judge.guest_image_url?.trim() ||
        null;
      const judgeId = judge.id || `judge-${idx}`;
      const agg = judgeStatsById.get(judgeId);
      const decidedJudgedCount = !isAnonymous && agg ? agg.decidedJudgedCount : 0;
      const majorityRate =
        !isAnonymous && agg && decidedJudgedCount >= 5
          ? Math.round((agg.majorityCount / decidedJudgedCount) * 100)
          : null;
      const foughtSet =
        !isAnonymous && emceeId
          ? foughtCompetitorsByJudgeEmcee.get(emceeId)
          : undefined;
      const foughtCompetitors = foughtSet
        ? participantOrder
            .filter((pid) => foughtSet.has(pid))
            .map((pid) => participantDisplayByEmceeId.get(pid)!)
        : [];

      return {
        id: j.id || `jdg-${idx}`,
        judgeId,
        emceeId,
        name,
        slug: emcee?.slug || null,
        avatarUrl,
        votedForTeam: j.voted_for_team?.trim() || null,
        sortOrder: typeof j.sort_order === "number" ? j.sort_order : idx,
        isEmcee: Boolean(emceeId),
        isAnonymous,
        foughtCount:
          !isAnonymous && emceeId
            ? judgeFoughtBattleSets.get(emceeId)?.size || 0
            : 0,
        judgedCount: !isAnonymous && agg ? agg.judgedCount : 0,
        judgedOrdinal:
          !isAnonymous && agg && agg.judgedOrdinal > 0
            ? agg.judgedOrdinal
            : null,
        decidedJudgedCount,
        majorityRate,
        foughtCompetitors,
      };
    })
    .filter((j): j is BattleJudgeVoteItem => j !== null)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  // 7. Decision analysis
  const winner = normalizeWinnerArray(raw.winner);
  const decision = analyzeBattleVerdict({
    teams,
    winner,
    judges,
    isPromo: Boolean(raw.is_promo),
    isTryout: Boolean(raw.is_tryout),
    isUpcoming: timing.isUpcoming,
  });

  // 8. Posters (battle_posters -> direct poster -> event poster -> parent poster)
  const sortedBattlePosters = [...unwrapArray(raw.battle_posters)].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
  );
  const posters: BattlePosterAsset[] = [];
  const seenPosterUrls = new Set<string>();

  for (const bp of sortedBattlePosters) {
    const img = unwrapSingle(bp.image);
    const url = resolveImageUrl(img);
    if (!url || seenPosterUrls.has(url)) continue;
    seenPosterUrls.add(url);
    posters.push({
      id: bp.id || `bp-${posters.length}`,
      imageId: bp.image_id || img?.id || null,
      url,
      storagePath: img?.storage_path || null,
      alt: img?.alt_text?.trim() || matchupLabel,
      caption: img?.caption?.trim() || null,
      credit: img?.credit?.trim() || null,
      sourceUrl: img?.source_url?.trim() || null,
      isMain: Boolean(bp.is_main),
      sortOrder: bp.sort_order ?? posters.length,
    });
  }

  if (posters.length === 0) {
    const directPoster = unwrapSingle(raw.poster);
    const directUrl = resolveImageUrl(directPoster);
    if (directUrl) {
      posters.push({
        id: directPoster?.id || "direct-poster",
        imageId: directPoster?.id || null,
        url: directUrl,
        storagePath: directPoster?.storage_path || null,
        alt: directPoster?.alt_text?.trim() || matchupLabel,
        caption: directPoster?.caption?.trim() || null,
        credit: directPoster?.credit?.trim() || null,
        sourceUrl: directPoster?.source_url?.trim() || null,
        isMain: true,
        sortOrder: 0,
      });
    }
  }

  const eventPosterAsset = mapImageAsset(
    rawEvent?.poster,
    rawEvent?.event_name || "Event Poster"
  );
  const parentEventPosterAsset = mapImageAsset(
    rawParentEvent?.poster,
    rawParentEvent?.event_name || "Event Poster"
  );
  const mainPoster = posters.find((p) => p.isMain) || posters[0] || null;
  const fallbackPoster =
    eventPosterAsset ||
    parentEventPosterAsset ||
    (organizers[0]?.logoUrl
      ? {
          url: organizers[0].logoUrl,
          alt: organizers[0].name,
          caption: null,
          credit: null,
          sourceUrl: null,
        }
      : null);

  // 9. Event, Tournament, Division, Host
  const event: BattleEventRef | null = rawEvent?.id
    ? {
        id: rawEvent.id,
        eventName: (rawEvent.event_name || "Official Event").trim(),
        slug: rawEvent.slug,
        date: rawEvent.date || null,
        year: rawEvent.year ?? null,
        venueName:
          rawEvent.venue_name?.trim() ||
          rawParentEvent?.venue_name?.trim() ||
          null,
        address:
          rawEvent.address?.trim() || rawParentEvent?.address?.trim() || null,
        city: rawEvent.city?.trim() || rawParentEvent?.city?.trim() || null,
        country:
          rawEvent.country?.trim() || rawParentEvent?.country?.trim() || null,
        googleMapsUrl:
          rawEvent.google_maps_url?.trim() ||
          rawParentEvent?.google_maps_url?.trim() ||
          null,
        logoUrl:
          resolveImageUrl(unwrapSingle(rawEvent.logo)) ||
          resolveImageUrl(unwrapSingle(rawParentEvent?.logo)) ||
          null,
        poster: eventPosterAsset || parentEventPosterAsset,
        parentEvent: rawParentEvent?.id
          ? {
              id: rawParentEvent.id,
              eventName: (rawParentEvent.event_name || "Parent Event").trim(),
              slug: rawParentEvent.slug,
              date: rawParentEvent.date || null,
              year: rawParentEvent.year ?? null,
              venueName: rawParentEvent.venue_name?.trim() || null,
              address: rawParentEvent.address?.trim() || null,
              city: rawParentEvent.city?.trim() || null,
              country: rawParentEvent.country?.trim() || null,
              googleMapsUrl: rawParentEvent.google_maps_url?.trim() || null,
              logoUrl: resolveImageUrl(unwrapSingle(rawParentEvent.logo)),
              poster: parentEventPosterAsset,
            }
          : null,
      }
    : null;

  const tournament: BattleTournamentRef | null =
    rawTournament?.id && rawTournament.slug && rawTournament.name
      ? {
          id: rawTournament.id,
          name: rawTournament.name,
          slug: rawTournament.slug,
          year: rawTournament.year ?? null,
          stage: rawTb?.stage?.trim() || null,
          matchNumber: rawTb?.match_number ?? null,
          tournamentBattleId: rawTb?.id || null,
          nextMatchId: rawTb?.next_match_id || null,
          logoUrl: resolveImageUrl(unwrapSingle(rawTournament.logo)),
          posterUrl: resolveImageUrl(unwrapSingle(rawTournament.poster)),
        }
      : null;

  const rawDiv = unwrapSingle(raw.division);
  const division: BattleDivisionRef | null =
    rawDiv?.id && rawDiv.name
      ? { id: rawDiv.id, name: rawDiv.name, slug: rawDiv.slug || null }
      : null;

  const rawHost = unwrapSingle(raw.host);
  const host: BattleHostRef | null = rawHost?.stage_name?.trim()
    ? {
        emceeId: rawHost.id || null,
        name: rawHost.stage_name.trim(),
        slug: rawHost.slug || null,
        avatarUrl: resolveImageUrl(unwrapSingle(rawHost.avatar)),
      }
    : raw.guest_host_name?.trim()
      ? {
          emceeId: null,
          name: raw.guest_host_name.trim(),
          slug: null,
          avatarUrl: null,
        }
      : null;

  // 10. Tournament Bracket Context (feeder matches + next match)
  let bracketContext: BattleBracketContext | null = null;
  const rawBracketRows = (tournamentBracketRes.data || []) as Array<{
    id: string;
    stage?: string | null;
    match_number?: number | null;
    next_match_id?: string | null;
    battle?:
      | {
          id: string;
          slug?: string | null;
          name?: string | null;
          status?: string | null;
          winner?: string[] | string | null;
          battle_participants?: Array<{
            team_side?: string | null;
            billed_as?: string | null;
            guest_name?: string | null;
            is_unofficial?: boolean | null;
            emcee?:
              | { stage_name?: string | null }
              | Array<{ stage_name?: string | null }>
              | null;
          }> | null;
        }
      | Array<unknown>
      | null;
  }>;

  if (tournament) {
    const publishedBracketMatches = rawBracketRows.filter((row) => {
      const b = unwrapSingle(row.battle) as {
        id?: string;
        slug?: string | null;
        status?: string | null;
      } | null;
      return Boolean(b?.id && b.slug && b.status === "published");
    });

    const mapBracketMatchRef = (
      row: (typeof rawBracketRows)[number]
    ): BattleBracketMatchRef | null => {
      const b = unwrapSingle(row.battle) as {
        id?: string;
        slug?: string | null;
        name?: string | null;
        status?: string | null;
        winner?: string[] | string | null;
        battle_participants?: Array<{
          team_side?: string | null;
          billed_as?: string | null;
          guest_name?: string | null;
          is_unofficial?: boolean | null;
          emcee?:
            | { stage_name?: string | null }
            | Array<{ stage_name?: string | null }>
            | null;
        }> | null;
      } | null;
      if (!b?.id || !b.slug || b.status !== "published") return null;
      const bParts = unwrapArray(b.battle_participants);
      const { winnerLabel } = resolveSimpleWinnerLabel(b.winner, bParts);
      return {
        battleId: b.id,
        slug: b.slug,
        matchupLabel: buildCompactMatchupLabel(
          bParts,
          b.name?.trim() || null,
          b.slug
        ),
        stage: row.stage?.trim() || null,
        winnerLabel,
      };
    };

    const feederMatches = tournament.tournamentBattleId
      ? rawBracketRows
          .filter((r) => r.next_match_id === tournament.tournamentBattleId)
          .map(mapBracketMatchRef)
          .filter((m): m is BattleBracketMatchRef => m !== null)
      : [];

    const nextMatchRow = tournament.nextMatchId
      ? rawBracketRows.find((r) => r.id === tournament.nextMatchId) || null
      : null;
    const nextMatch = nextMatchRow ? mapBracketMatchRef(nextMatchRow) : null;

    bracketContext = {
      tournamentId: tournament.id,
      tournamentName: tournament.name,
      tournamentSlug: tournament.slug,
      stage: tournament.stage,
      isFinals: isTournamentFinalsStage(tournament.stage),
      logoUrl: tournament.logoUrl,
      totalTournamentBattles: publishedBracketMatches.length,
      feederMatches,
      nextMatch,
    };
  }

  // 11. Sibling battles from the same event card
  const rawSiblings = (siblingBattlesRes.data || []) as Array<{
    id: string;
    slug?: string | null;
    name?: string | null;
    match_format?: string | null;
    winner?: string[] | string | null;
    is_promo?: boolean | null;
    is_tryout?: boolean | null;
    view_count?: number | null;
    battle_participants?: Array<{
      team_side?: string | null;
      billed_as?: string | null;
      guest_name?: string | null;
      is_unofficial?: boolean | null;
      emcee?:
        | { stage_name?: string | null }
        | Array<{ stage_name?: string | null }>
        | null;
    }> | null;
    battle_youtube_parts?: Array<{
      youtube_video?:
        | { view_count?: number | null }
        | Array<{ view_count?: number | null }>
        | null;
    }> | null;
    tournament_battles?:
      | Array<{
          stage?: string | null;
          tournament?:
            | { name?: string | null }
            | Array<{ name?: string | null }>
            | null;
        }>
      | {
          stage?: string | null;
          tournament?:
            | { name?: string | null }
            | Array<{ name?: string | null }>
            | null;
        }
      | null;
  }>;

  const eventBattlesCount = rawSiblings.length;
  const siblingBattles: BattleSiblingItem[] = rawSiblings
    .filter((s) => s.id !== raw.id && Boolean(s.slug))
    .map((s) => {
      const sParts = unwrapArray(s.battle_participants);
      const sYtViews = unwrapArray(s.battle_youtube_parts).reduce((sum, p) => {
        const vid = unwrapSingle(p.youtube_video);
        return sum + (Number(vid?.view_count) || 0);
      }, 0);
      const sViews = resolveBattleViewCount(sYtViews, s.view_count);
      const sTb = unwrapSingle(s.tournament_battles);
      const sTrn = unwrapSingle(sTb?.tournament);
      const sStage = sTb?.stage?.trim() || null;
      const { winnerLabel, isDraw } = resolveSimpleWinnerLabel(
        s.winner,
        sParts
      );

      return {
        id: s.id,
        slug: s.slug!,
        matchupLabel: buildCompactMatchupLabel(
          sParts,
          s.name?.trim() || null,
          s.slug!
        ),
        matchFormat: s.match_format?.trim() || null,
        tournamentStage: sStage,
        tournamentName: sTrn?.name?.trim() || null,
        isFinals: isTournamentFinalsStage(sStage),
        winnerLabel,
        isDraw,
        isPromo: Boolean(s.is_promo),
        isTryout: Boolean(s.is_tryout),
        isUpcoming: timing.isUpcoming && sYtViews === 0,
        viewCount: sViews,
      };
    })
    .sort(
      (a, b) =>
        Number(b.isFinals) - Number(a.isFinals) ||
        Number(Boolean(b.tournamentName)) - Number(Boolean(a.tournamentName)) ||
        b.viewCount - a.viewCount
    )
    .slice(0, 6);

  // 12. Org stats map
  const byId: Record<string, { battles: number; events: number; tournaments: number }> = {};
  for (const entry of orgStatsEntries) {
    byId[entry.orgId] = entry.stats;
  }
  const primaryOrgStats =
    (organizers[0] && byId[organizers[0].id]) || {
      battles: 0,
      events: 0,
      tournaments: 0,
    };

  const orgStats: BattleOrgStatsMap = {
    battles: primaryOrgStats.battles,
    events: primaryOrgStats.events,
    tournaments: primaryOrgStats.tournaments,
    byId,
    eventBattles: eventBattlesCount,
    tournamentBattles: bracketContext?.totalTournamentBattles || 0,
  };

  // 13. Hero backdrop
  const coverImageUrl = resolveImageUrl(unwrapSingle(raw.cover_image));
  const heroThumbnail =
    coverImageUrl ||
    (primaryVideoPart
      ? `https://img.youtube.com/vi/${primaryVideoPart.youtubeId}/maxresdefault.jpg`
      : null);
  const heroThumbnailFallback = coverImageUrl
    ? null
    : primaryVideoPart
      ? `https://img.youtube.com/vi/${primaryVideoPart.youtubeId}/hqdefault.jpg`
      : null;

  const battle: BattleDetailModel = {
    id: raw.id,
    slug: raw.slug,
    name: raw.name?.trim() || null,
    matchupLabel,
    matchFormat: raw.match_format?.trim() || null,
    vocalFormat: raw.vocal_format?.trim() || null,
    primaryLanguage: raw.primary_language?.trim() || null,
    isPromo: Boolean(raw.is_promo),
    isTryout: Boolean(raw.is_tryout),
    isUploaded,
    isUpcoming: timing.isUpcoming,
    daysUntilBattle: timing.daysUntilBattle,
    winner,
    heldDate: timing.heldDate,
    heldDateDisplay: timing.heldDateDisplay,
    year: timing.year,
    youtubePublishedAt: primaryVideoPart?.publishedAt || null,
    viewCount,
    viewsUpdatedAt: primaryVideoPart?.updatedAt || null,
    totalDurationSeconds,
    organizers,
    event,
    tournament,
    division,
    host,
    teams,
    participants,
    judges,
    videoParts,
    primaryChapters: primaryVideoPart?.chapters || [],
    posters,
    mainPoster,
    fallbackPoster,
    coverImageUrl,
    heroThumbnail,
    heroThumbnailFallback,
    decision,
    rematches,
    bracketContext,
    siblingBattles,
    orgStats,
  };

  return {
    battle,
    watchVideoParts,
    processedLines,
  };
}

const getCachedBattlePageData = unstable_cache(
  async (slug: string) => fetchBattlePageDataUncached(slug),
  ["battle-detail-page-v3"],
  {
    revalidate: 3600,
    tags: ["battles", "events", "emcees", "tournaments", "judges"],
  }
);

export const getBattlePageData = cache(async (slug: string) => {
  return getCachedBattlePageData(slug);
});
