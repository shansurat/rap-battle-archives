import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getStorageUrl } from "@/lib/utils";
import {
  resolveEventOrganizers,
  type EventWithOrganizationsShape,
} from "@/lib/utils/event-organizers";
import {
  buildEmceeCareerStats,
  computeBattleVoteBreakdown,
  normalizeWinnerArray,
  resolveBattleOutcome,
} from "./stats";
import type {
  EmceeBattleClass,
  EmceeBattleItem,
  EmceeBattleParticipantRef,
  EmceeBattleTournamentRef,
  EmceeCrewItem,
  EmceeHostedBattle,
  EmceeJudgedBattle,
  EmceeLeagueAffiliation,
  EmceeOrganizerRef,
  EmceePagePayload,
  EmceeProfileData,
  EmceeSocialLink,
  EmceeTagItem,
  EmceeTournamentPlacementInput,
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

function parseDateMs(raw: string | null | undefined): number {
  if (!raw) return 0;
  const normalized = raw.replace(" ", "T");
  const ts = new Date(normalized).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

function parseYearInt(
  rawDate: string | null | undefined,
  fallbackYear?: number | null
): number | null {
  if (typeof fallbackYear === "number" && fallbackYear > 0) {
    return fallbackYear;
  }
  if (!rawDate) return null;
  const parsed = new Date(rawDate.replace(" ", "T"));
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.getUTCFullYear();
}

function parseAliases(raw: string[] | string | null | undefined): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((a) => String(a || "").trim()).filter(Boolean);
  }
  return String(raw)
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);
}

interface RawEmceeRow {
  id: string;
  slug: string;
  stage_name?: string | null;
  real_name?: string | null;
  aliases?: string[] | string | null;
  hometown?: string | null;
  birthdate?: string | null;
  death_date?: string | null;
  gender_identity?: string | null;
  bio_markdown?: string | null;
  socials?: Record<string, string> | null;
  updated_at?: string | null;
  avatar_image?: RawImageRef | RawImageRef[] | null;
  emcee_crews?: Array<{
    crew_id?: string | null;
    is_active_member?: boolean | null;
    crew?:
      | {
          id?: string | null;
          name?: string | null;
          slug?: string | null;
          logo_image?: RawImageRef | RawImageRef[] | null;
        }
      | Array<{
          id?: string | null;
          name?: string | null;
          slug?: string | null;
          logo_image?: RawImageRef | RawImageRef[] | null;
        }>
      | null;
  }> | null;
  emcee_leagues?: Array<{
    organization_id?: string | null;
    division_id?: string | null;
    debut_year?: number | null;
    is_active?: boolean | null;
    organization?:
      | {
          id?: string | null;
          name?: string | null;
          slug?: string | null;
          logo_image?: RawImageRef | RawImageRef[] | null;
        }
      | Array<{
          id?: string | null;
          name?: string | null;
          slug?: string | null;
          logo_image?: RawImageRef | RawImageRef[] | null;
        }>
      | null;
    division?:
      | { id?: string | null; name?: string | null; slug?: string | null }
      | Array<{ id?: string | null; name?: string | null; slug?: string | null }>
      | null;
  }> | null;
  emcee_tags?: Array<{
    tags?:
      | { id?: string | null; name?: string | null }
      | Array<{ id?: string | null; name?: string | null }>
      | null;
  }> | null;
}

interface RawEventRef extends EventWithOrganizationsShape {
  id?: string | null;
  event_name?: string | null;
  slug?: string | null;
  date?: string | null;
  year?: number | null;
  venue_name?: string | null;
  city?: string | null;
  country?: string | null;
  logo?: RawImageRef | RawImageRef[] | null;
  poster?: RawImageRef | RawImageRef[] | null;
  parent_event?: RawEventRef | RawEventRef[] | null;
}

interface RawParticipantEmceeRef {
  id?: string | null;
  stage_name?: string | null;
  slug?: string | null;
  avatar?: RawImageRef | RawImageRef[] | null;
}

interface RawBattleParticipantNested {
  id?: string | null;
  emcee_id?: string | null;
  team_side?: string | null;
  billed_as?: string | null;
  guest_name?: string | null;
  is_unofficial?: boolean | null;
  emcee?: RawParticipantEmceeRef | RawParticipantEmceeRef[] | null;
}

interface RawYoutubePartRef {
  part_index?: number | null;
  youtube_video?:
    | {
        youtube_id?: string | null;
        view_count?: number | null;
        duration_seconds?: number | null;
        published_at?: string | null;
      }
    | Array<{
        youtube_id?: string | null;
        view_count?: number | null;
        duration_seconds?: number | null;
        published_at?: string | null;
      }>
    | null;
}

interface RawBattlePosterRow {
  id?: string | null;
  is_main?: boolean | null;
  sort_order?: number | null;
  image?: RawImageRef | RawImageRef[] | null;
}

interface RawTournamentNested {
  id?: string | null;
  name?: string | null;
  slug?: string | null;
  year?: number | null;
  status?: string | null;
  logo?: RawImageRef | RawImageRef[] | null;
  poster?: RawImageRef | RawImageRef[] | null;
  organization?:
    | {
        id?: string | null;
        name?: string | null;
        slug?: string | null;
        logo?: RawImageRef | RawImageRef[] | null;
      }
    | Array<{
        id?: string | null;
        name?: string | null;
        slug?: string | null;
        logo?: RawImageRef | RawImageRef[] | null;
      }>
    | null;
}

interface RawBattleNested {
  id: string;
  slug?: string | null;
  name?: string | null;
  match_format?: string | null;
  vocal_format?: string | null;
  primary_language?: string | null;
  view_count?: number | null;
  is_promo?: boolean | null;
  is_tryout?: boolean | null;
  winner?: string[] | string | null;
  status?: string | null;
  created_at?: string | null;
  poster?: RawImageRef | RawImageRef[] | null;
  battle_posters?: RawBattlePosterRow[] | RawBattlePosterRow | null;
  cover_image?: RawImageRef | RawImageRef[] | null;
  event?: RawEventRef | RawEventRef[] | null;
  battle_participants?: RawBattleParticipantNested[] | null;
  battle_youtube_parts?: RawYoutubePartRef[] | null;
  battle_judgments?: Array<{ voted_for_team?: string | null }> | null;
  tournament_battles?:
    | Array<{
        stage?: string | null;
        tournament?: RawTournamentNested | RawTournamentNested[] | null;
      }>
    | {
        stage?: string | null;
        tournament?: RawTournamentNested | RawTournamentNested[] | null;
      }
    | null;
}

interface RawEmceeParticipantJoinRow {
  team_side?: string | null;
  billed_as?: string | null;
  is_unofficial?: boolean | null;
  battle?: RawBattleNested | RawBattleNested[] | null;
}

interface RawPlacementRow {
  placement?: number | null;
  tournament?: RawTournamentNested | RawTournamentNested[] | null;
}

interface RawJudgedRow {
  voted_for_team?: string | null;
  battle?: RawBattleNested | RawBattleNested[] | null;
}

function buildMatchupLabel(
  participants: EmceeBattleParticipantRef[],
  fallbackName: string | null,
  fallbackSlug: string
): string {
  if (participants.length === 0) return fallbackName || fallbackSlug;
  const bySide = new Map<string, string[]>();
  for (const p of participants) {
    const side = p.teamSide || "1";
    const list = bySide.get(side) || [];
    list.push(p.billedAs || p.stageName);
    bySide.set(side, list);
  }
  const teams = Array.from(bySide.keys())
    .sort()
    .map((side) => (bySide.get(side) || []).join(" / "));
  return teams.join(" vs ");
}

function resolveOrganizersWithParent(
  event: RawEventRef | null
): EmceeOrganizerRef[] {
  if (!event) return [];
  const direct = resolveEventOrganizers(event);
  if (direct.length > 0) {
    return direct.map((o) => ({
      id: o.id,
      name: o.name,
      slug: o.slug,
      logoUrl: o.logoUrl,
    }));
  }
  const parent = unwrapSingle(event.parent_event);
  if (!parent) return [];
  return resolveEventOrganizers(parent).map((o) => ({
    id: o.id,
    name: o.name,
    slug: o.slug,
    logoUrl: o.logoUrl,
  }));
}

function mapParticipants(
  rawList: RawBattleParticipantNested[] | null | undefined
): EmceeBattleParticipantRef[] {
  return unwrapArray(rawList).map((p, idx) => {
    const emcee = unwrapSingle(p.emcee);
    const avatar = unwrapSingle(emcee?.avatar);
    const stageName =
      emcee?.stage_name?.trim() ||
      p.billed_as?.trim() ||
      p.guest_name?.trim() ||
      "Unknown";
    return {
      id: p.id || `p-${idx}`,
      emceeId: p.emcee_id || emcee?.id || null,
      stageName,
      billedAs: p.billed_as?.trim() || null,
      slug: emcee?.slug || null,
      teamSide: p.team_side || "1",
      avatarUrl: resolveImageUrl(avatar),
      isUnofficial: Boolean(p.is_unofficial),
    };
  });
}

function extractVideoMetrics(partsRaw: RawYoutubePartRef[] | null | undefined) {
  const sorted = [...unwrapArray(partsRaw)].sort(
    (a, b) => (a.part_index ?? 0) - (b.part_index ?? 0)
  );
  let youtubeViews = 0;
  let durationSeconds = 0;
  let primaryYoutubeId: string | null = null;
  let publishedAt: string | null = null;

  for (const part of sorted) {
    const vid = unwrapSingle(part.youtube_video);
    if (!vid) continue;
    if (!primaryYoutubeId && vid.youtube_id) {
      primaryYoutubeId = vid.youtube_id;
    }
    if (!publishedAt && vid.published_at) {
      publishedAt = vid.published_at;
    }
    if (vid.view_count) youtubeViews += Number(vid.view_count) || 0;
    if (vid.duration_seconds) {
      durationSeconds += Number(vid.duration_seconds) || 0;
    }
  }

  return {
    youtubeViews,
    durationSeconds,
    primaryYoutubeId,
    publishedAt,
    isUploaded: sorted.length > 0 && Boolean(primaryYoutubeId),
  };
}

const EMCEE_PROFILE_SELECT = `
  id,
  slug,
  stage_name,
  real_name,
  aliases,
  hometown,
  birthdate,
  death_date,
  gender_identity,
  bio_markdown,
  socials,
  updated_at,
  avatar_image:avatar_id (
    id,
    public_url,
    storage_path,
    alt_text,
    caption,
    credit,
    source_url
  ),
  emcee_crews (
    crew_id,
    is_active_member,
    crew:crew_id (
      id,
      name,
      slug,
      logo_image:logo_id (public_url, storage_path)
    )
  ),
  emcee_leagues (
    organization_id,
    division_id,
    debut_year,
    is_active,
    organization:organization_id (
      id,
      name,
      slug,
      logo_image:logo_id (public_url, storage_path)
    ),
    division:division_id (
      id,
      name,
      slug
    )
  ),
  emcee_tags (
    tags (
      id,
      name
    )
  )
`;

const BATTLE_CORE_SELECT = `
  id,
  slug,
  name,
  match_format,
  vocal_format,
  primary_language,
  view_count,
  is_promo,
  is_tryout,
  winner,
  status,
  created_at,
  poster:poster_id(public_url, storage_path, alt_text, caption, credit, source_url),
  battle_posters(id, is_main, sort_order, image:images!image_id(public_url, storage_path, alt_text, caption, credit, source_url)),
  cover_image:cover_image_id(public_url, storage_path),
  event:event_id(
    id,
    event_name,
    slug,
    date,
    year,
    venue_name,
    city,
    country,
    logo:logo_id(public_url, storage_path),
    poster:poster_id(public_url, storage_path),
    organization:organization_id(id, name, slug, logo:logo_id(public_url, storage_path)),
    event_organizations(organization_id, is_primary, sort_order, organization:organization_id(id, name, slug, logo:logo_id(public_url, storage_path))),
    parent_event:parent_event_id(
      id,
      event_name,
      slug,
      date,
      venue_name,
      city,
      country,
      logo:logo_id(public_url, storage_path),
      organization:organization_id(id, name, slug, logo:logo_id(public_url, storage_path)),
      event_organizations(organization_id, is_primary, sort_order, organization:organization_id(id, name, slug, logo:logo_id(public_url, storage_path)))
    )
  ),
  battle_participants(
    id,
    emcee_id,
    team_side,
    billed_as,
    guest_name,
    is_unofficial,
    emcee:emcee_id(id, stage_name, slug, avatar:avatar_id(public_url, storage_path))
  ),
  battle_youtube_parts(
    part_index,
    youtube_video:youtube_video_id(youtube_id, view_count, duration_seconds, published_at)
  ),
  battle_judgments(voted_for_team),
  tournament_battles(
    stage,
    tournament:tournaments(
      id,
      name,
      slug,
      year,
      status,
      logo:logo_id(public_url, storage_path),
      poster:poster_id(public_url, storage_path),
      organization:organization_id(id, name, slug, logo:logo_id(public_url, storage_path))
    )
  )
`;

const BATTLE_LIGHT_SELECT = `
  id,
  slug,
  name,
  match_format,
  view_count,
  winner,
  status,
  created_at,
  event:event_id(
    id,
    event_name,
    slug,
    date,
    year,
    organization:organization_id(id, name, slug, logo:logo_id(public_url, storage_path)),
    event_organizations(organization_id, is_primary, sort_order, organization:organization_id(id, name, slug, logo:logo_id(public_url, storage_path))),
    parent_event:parent_event_id(
      id,
      event_name,
      slug,
      date,
      organization:organization_id(id, name, slug, logo:logo_id(public_url, storage_path)),
      event_organizations(organization_id, is_primary, sort_order, organization:organization_id(id, name, slug, logo:logo_id(public_url, storage_path)))
    )
  ),
  battle_participants(
    id,
    emcee_id,
    team_side,
    billed_as,
    guest_name,
    is_unofficial,
    emcee:emcee_id(id, stage_name, slug)
  ),
  battle_youtube_parts(
    part_index,
    youtube_video:youtube_video_id(youtube_id, view_count, published_at)
  ),
  battle_judgments(voted_for_team)
`;

async function fetchEmceePageDataUncached(
  slug: string
): Promise<EmceePagePayload | null> {
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );

  const { data: rawEmceeData, error: emceeError } = await supabase
    .from("emcees")
    .select(EMCEE_PROFILE_SELECT)
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (emceeError || !rawEmceeData) {
    return null;
  }

  const rawEmcee = rawEmceeData as unknown as RawEmceeRow;
  const emceeId = rawEmcee.id;

  const [participantRes, placementsRes, judgeRowsRes, hostedRes] =
    await Promise.all([
      supabase
        .from("battle_participants")
        .select(`team_side, billed_as, is_unofficial, battle:battle_id(${BATTLE_CORE_SELECT})`)
        .eq("emcee_id", emceeId),
      supabase
        .from("tournament_placements")
        .select(
          `placement, tournament:tournament_id(id, name, slug, year, status, logo:logo_id(public_url, storage_path), poster:poster_id(public_url, storage_path), organization:organization_id(id, name, slug, logo:logo_id(public_url, storage_path)))`
        )
        .eq("emcee_id", emceeId),
      supabase.from("judges").select("id").eq("emcee_id", emceeId),
      supabase
        .from("battles")
        .select(BATTLE_LIGHT_SELECT)
        .eq("host_id", emceeId)
        .eq("status", "published"),
    ]);

  const judgeIds = (judgeRowsRes.data || [])
    .map((r: { id?: string | null }) => r.id)
    .filter((id): id is string => Boolean(id));

  let rawJudgedRows: RawJudgedRow[] = [];
  if (judgeIds.length > 0) {
    const { data: judgmentsData } = await supabase
      .from("battle_judgments")
      .select(`voted_for_team, battle:battle_id(${BATTLE_LIGHT_SELECT})`)
      .in("judge_id", judgeIds);
    rawJudgedRows = (judgmentsData || []) as unknown as RawJudgedRow[];
  }

  // 1. Normalize Profile
  const avatarImg = unwrapSingle(rawEmcee.avatar_image);
  const stageName = (rawEmcee.stage_name || "Unknown Emcee").trim();
  const aliases = parseAliases(rawEmcee.aliases);

  const crews: EmceeCrewItem[] = unwrapArray(rawEmcee.emcee_crews)
    .map((row) => {
      const crew = unwrapSingle(row.crew);
      if (!crew?.id || !crew.name) return null;
      return {
        id: crew.id,
        name: crew.name,
        slug: crew.slug || null,
        logoUrl: resolveImageUrl(unwrapSingle(crew.logo_image)),
        isActiveMember: Boolean(row.is_active_member),
      };
    })
    .filter((c): c is EmceeCrewItem => c !== null);

  const leagueAffiliations: EmceeLeagueAffiliation[] = unwrapArray(
    rawEmcee.emcee_leagues
  )
    .map((row) => {
      const org = unwrapSingle(row.organization);
      if (!org?.id || !org.name) return null;
      const div = unwrapSingle(row.division);
      return {
        organizationId: org.id,
        name: org.name,
        slug: org.slug || null,
        logoUrl: resolveImageUrl(unwrapSingle(org.logo_image)),
        divisionName: div?.name || null,
        debutYear:
          typeof row.debut_year === "number" && row.debut_year > 0
            ? row.debut_year
            : null,
        isActive: Boolean(row.is_active),
      };
    })
    .filter((l): l is EmceeLeagueAffiliation => l !== null);

  const tags: EmceeTagItem[] = unwrapArray(rawEmcee.emcee_tags)
    .map((row) => {
      const tag = unwrapSingle(row.tags);
      if (!tag?.id || !tag.name) return null;
      return { id: tag.id, name: tag.name };
    })
    .filter((t): t is EmceeTagItem => t !== null);

  const socials: EmceeSocialLink[] = Object.entries(rawEmcee.socials || {})
    .map(([platform, url]) => ({
      platform: platform.trim(),
      url: String(url || "").trim(),
    }))
    .filter((s) => Boolean(s.platform && s.url));

  const profile: EmceeProfileData = {
    id: emceeId,
    slug: rawEmcee.slug,
    stageName,
    realName: rawEmcee.real_name?.trim() || null,
    aliases,
    hometown: rawEmcee.hometown?.trim() || null,
    birthdate: rawEmcee.birthdate || null,
    deathDate: rawEmcee.death_date || null,
    genderIdentity: rawEmcee.gender_identity || null,
    bioMarkdown: rawEmcee.bio_markdown?.trim() || null,
    updatedAt: rawEmcee.updated_at || null,
    avatar: {
      url: resolveImageUrl(avatarImg),
      alt: avatarImg?.alt_text?.trim() || stageName,
      caption: avatarImg?.caption?.trim() || null,
      credit: avatarImg?.credit?.trim() || null,
      sourceUrl: avatarImg?.source_url?.trim() || null,
    },
    crews,
    leagueAffiliations,
    tags,
    socials,
  };

  // 2. Normalize Battles Fought
  const nowMs = Date.now();
  const seenBattleIds = new Set<string>();
  const battles: EmceeBattleItem[] = [];

  const rawPartRows = (participantRes.data ||
    []) as unknown as RawEmceeParticipantJoinRow[];

  for (const row of rawPartRows) {
    const b = unwrapSingle(row.battle);
    if (!b?.id || !b.slug || b.status !== "published") continue;
    if (seenBattleIds.has(b.id)) continue;
    seenBattleIds.add(b.id);

    const myTeamSide = row.team_side || "1";
    const isUnofficial = Boolean(row.is_unofficial);
    const participants = mapParticipants(b.battle_participants);
    const opponents = participants.filter((p) => p.teamSide !== myTeamSide);
    const teammates = participants.filter(
      (p) => p.teamSide === myTeamSide && p.emceeId !== emceeId
    );

    const matchupLabel = buildMatchupLabel(participants, b.name || null, b.slug);
    const opponentsLabel =
      opponents.length > 0
        ? opponents.map((p) => p.billedAs || p.stageName).join(" / ")
        : b.name || matchupLabel;
    const teammatesLabel =
      teammates.length > 0
        ? teammates.map((p) => p.billedAs || p.stageName).join(" / ")
        : null;

    const event = unwrapSingle(b.event);
    const parentEvent = unwrapSingle(event?.parent_event);
    const organizers = resolveOrganizersWithParent(event);
    const primaryOrg = organizers[0] ?? null;

    const videoMetrics = extractVideoMetrics(b.battle_youtube_parts);
    const fallbackViews =
      typeof b.view_count === "number" && b.view_count > 0 ? b.view_count : 0;
    const viewCount =
      videoMetrics.youtubeViews > 0 ? videoMetrics.youtubeViews : fallbackViews;

    const rawDate =
      event?.date ||
      parentEvent?.date ||
      videoMetrics.publishedAt ||
      b.created_at ||
      null;
    const effectiveDate = rawDate ? rawDate.replace(" ", "T") : null;
    const effectiveDateMs = parseDateMs(effectiveDate);
    const eventDateMs = parseDateMs(event?.date || parentEvent?.date);
    const isUpcoming = eventDateMs > nowMs && !videoMetrics.isUploaded;
    const yearInt = parseYearInt(effectiveDate, event?.year);

    const winner = normalizeWinnerArray(b.winner);
    const outcome = resolveBattleOutcome({
      myTeamSide,
      isUnofficial,
      isPromo: Boolean(b.is_promo),
      isTryout: Boolean(b.is_tryout),
      winner,
      isUpcoming,
    });

    const votes = computeBattleVoteBreakdown({
      myTeamSide,
      judgments: unwrapArray(b.battle_judgments),
    });

    const coverImgUrl = resolveImageUrl(unwrapSingle(b.cover_image));
    const ytMaxRes = videoMetrics.primaryYoutubeId
      ? `https://img.youtube.com/vi/${videoMetrics.primaryYoutubeId}/maxresdefault.jpg`
      : null;
    const ytHq = videoMetrics.primaryYoutubeId
      ? `https://img.youtube.com/vi/${videoMetrics.primaryYoutubeId}/hqdefault.jpg`
      : null;

    const sortedBattlePosters = [...unwrapArray(b.battle_posters)].sort(
      (a, c) => (a.sort_order ?? 0) - (c.sort_order ?? 0)
    );
    const mainBp =
      sortedBattlePosters.find((bp) => bp.is_main) || sortedBattlePosters[0];
    const directPoster = unwrapSingle(b.poster);

    const posterUrl =
      resolveImageUrl(unwrapSingle(mainBp?.image)) ||
      resolveImageUrl(directPoster) ||
      null;

    const eventLogoUrl =
      resolveImageUrl(unwrapSingle(event?.logo)) ||
      resolveImageUrl(unwrapSingle(parentEvent?.logo)) ||
      null;

    const eventDateRaw = event?.date || parentEvent?.date || null;
    const eventDate = eventDateRaw ? eventDateRaw.replace(" ", "T") : null;

    const tbRow = unwrapSingle(b.tournament_battles);
    const rawTournament = unwrapSingle(tbRow?.tournament);
    const rawTournamentOrg = unwrapSingle(rawTournament?.organization);
    const tournament: EmceeBattleTournamentRef | null =
      rawTournament?.id && rawTournament.slug && rawTournament.name
        ? {
            id: rawTournament.id,
            name: rawTournament.name,
            slug: rawTournament.slug,
            year: rawTournament.year ?? null,
            stage: tbRow?.stage?.trim() || null,
            logoUrl: resolveImageUrl(unwrapSingle(rawTournament.logo)),
            posterUrl: resolveImageUrl(unwrapSingle(rawTournament.poster)),
            organizationName: rawTournamentOrg?.name || primaryOrg?.name || null,
            organizationSlug: rawTournamentOrg?.slug || primaryOrg?.slug || null,
            organizationLogoUrl:
              resolveImageUrl(unwrapSingle(rawTournamentOrg?.logo)) ||
              primaryOrg?.logoUrl ||
              null,
          }
        : null;

    const battleClass: EmceeBattleClass = tournament
      ? "tournament"
      : b.is_promo && b.is_tryout
        ? "promo_tryout"
        : b.is_promo
          ? "promo"
          : b.is_tryout
            ? "tryout"
            : "standard";

    const isJudged =
      votes.judgmentsCount > 0 ||
      (!b.is_promo &&
        !b.is_tryout &&
        winner.length > 0 &&
        !winner.some((w) => w.toLowerCase() === "unjudged"));

    battles.push({
      id: b.id,
      slug: b.slug,
      name: b.name || null,
      matchupLabel,
      opponentsLabel,
      teammatesLabel,
      myTeamSide,
      billedAs: row.billed_as?.trim() || null,
      isUnofficial,
      matchFormat: b.match_format || null,
      vocalFormat: b.vocal_format || null,
      primaryLanguage: b.primary_language || null,
      battleClass,
      isPromo: Boolean(b.is_promo),
      isTryout: Boolean(b.is_tryout),
      isJudged,
      winner,
      outcome,
      scoreLabel: votes.scoreLabel,
      isUnanimous: votes.isUnanimous,
      isSplit: votes.isSplit,
      votesForMe: votes.votesForMe,
      votesAgainstMe: votes.votesAgainstMe,
      judgmentsCount: votes.judgmentsCount,
      viewCount,
      durationSeconds: videoMetrics.durationSeconds,
      isUploaded: videoMetrics.isUploaded,
      eventDate,
      effectiveDate,
      effectiveDateMs,
      yearInt,
      youtubePublishedAt: videoMetrics.publishedAt,
      primaryYoutubeId: videoMetrics.primaryYoutubeId,
      customCoverUrl: coverImgUrl,
      coverUrl: coverImgUrl || ytMaxRes || posterUrl,
      coverFallbackUrl: coverImgUrl ? null : ytHq,
      posterUrl,
      eventId: event?.id || null,
      eventName: event?.event_name || parentEvent?.event_name || null,
      eventSlug: event?.slug || parentEvent?.slug || null,
      eventLogoUrl,
      venueName: event?.venue_name || parentEvent?.venue_name || null,
      city: event?.city || parentEvent?.city || null,
      country: event?.country || parentEvent?.country || null,
      organizers,
      primaryLeagueName: primaryOrg?.name || null,
      primaryLeagueSlug: primaryOrg?.slug || null,
      primaryLeagueLogoUrl: primaryOrg?.logoUrl || null,
      tournament,
      participants,
      opponents,
      teammates,
    });
  }

  battles.sort((a, b) => b.effectiveDateMs - a.effectiveDateMs);

  // 3. Normalize Tournament Placements
  const placements: EmceeTournamentPlacementInput[] = (
    (placementsRes.data || []) as unknown as RawPlacementRow[]
  )
    .map((row) => {
      const t = unwrapSingle(row.tournament);
      if (
        !t?.id ||
        !t.slug ||
        !t.name ||
        t.status !== "published" ||
        typeof row.placement !== "number"
      ) {
        return null;
      }
      const org = unwrapSingle(t.organization);
      return {
        tournamentId: t.id,
        name: t.name,
        slug: t.slug,
        year: t.year ?? null,
        logoUrl: resolveImageUrl(unwrapSingle(t.logo)),
        posterUrl: resolveImageUrl(unwrapSingle(t.poster)),
        organizationName: org?.name || null,
        organizationSlug: org?.slug || null,
        organizationLogoUrl: resolveImageUrl(unwrapSingle(org?.logo)),
        placement: row.placement,
      };
    })
    .filter((p): p is EmceeTournamentPlacementInput => p !== null);

  // 4. Normalize Judged Battles
  const seenJudgedIds = new Set<string>();
  const judgedBattles: EmceeJudgedBattle[] = [];

  for (const row of rawJudgedRows) {
    const b = unwrapSingle(row.battle);
    if (!b?.id || !b.slug || b.status !== "published") continue;
    if (seenJudgedIds.has(b.id)) continue;
    seenJudgedIds.add(b.id);

    const participants = mapParticipants(b.battle_participants);
    const matchupLabel = buildMatchupLabel(participants, b.name || null, b.slug);
    const event = unwrapSingle(b.event);
    const parentEvent = unwrapSingle(event?.parent_event);
    const organizers = resolveOrganizersWithParent(event);
    const primaryOrg = organizers[0] ?? null;

    const videoMetrics = extractVideoMetrics(b.battle_youtube_parts);
    const fallbackViews =
      typeof b.view_count === "number" && b.view_count > 0 ? b.view_count : 0;
    const viewCount =
      videoMetrics.youtubeViews > 0 ? videoMetrics.youtubeViews : fallbackViews;

    const rawDate =
      event?.date ||
      parentEvent?.date ||
      videoMetrics.publishedAt ||
      b.created_at ||
      null;
    const effectiveDate = rawDate ? rawDate.replace(" ", "T") : null;
    const effectiveDateMs = parseDateMs(effectiveDate);

    const votedForTeam = (row.voted_for_team || "").trim();
    const resolveSideLabel = (side: string): string => {
      if (!side) return "Unknown";
      const lower = side.toLowerCase();
      if (lower === "draw" || lower === "tie") return "Draw";
      const sideParticipants = participants.filter((p) => p.teamSide === side);
      if (sideParticipants.length === 0) return side;
      return sideParticipants.map((p) => p.billedAs || p.stageName).join(" / ");
    };

    const winner = normalizeWinnerArray(b.winner);
    const winnerLower = winner.map((w) => w.toLowerCase());
    let finalWinnerLabel: string | null = null;
    let alignment: EmceeJudgedBattle["alignment"] = "unjudged";

    if (winnerLower.includes("draw") || winnerLower.includes("tie")) {
      finalWinnerLabel = "Draw";
      alignment =
        votedForTeam.toLowerCase() === "draw" ||
        votedForTeam.toLowerCase() === "tie"
          ? "majority"
          : "tie";
    } else if (winner.length > 0 && !winnerLower.includes("unjudged")) {
      finalWinnerLabel = winner.map(resolveSideLabel).join(" / ");
      alignment = winner.includes(votedForTeam) ? "majority" : "dissent";
    }

    // Score display (high-low)
    const voteCounts = new Map<string, number>();
    for (const j of unwrapArray(b.battle_judgments)) {
      const s = (j.voted_for_team || "").trim();
      if (!s || s.toLowerCase() === "draw" || s.toLowerCase() === "tie") {
        continue;
      }
      voteCounts.set(s, (voteCounts.get(s) ?? 0) + 1);
    }
    const sortedCounts = Array.from(voteCounts.values()).sort((a, c) => c - a);
    const scoreLabel =
      sortedCounts.length >= 2
        ? `${sortedCounts[0]}-${sortedCounts[1]}`
        : sortedCounts.length === 1
          ? `${sortedCounts[0]}-0`
          : null;

    judgedBattles.push({
      battleId: b.id,
      slug: b.slug,
      matchupLabel,
      eventName: event?.event_name || parentEvent?.event_name || null,
      eventSlug: event?.slug || parentEvent?.slug || null,
      leagueName: primaryOrg?.name || null,
      leagueSlug: primaryOrg?.slug || null,
      leagueLogoUrl: primaryOrg?.logoUrl || null,
      effectiveDate,
      effectiveDateMs,
      votedForTeam,
      votedForLabel: resolveSideLabel(votedForTeam),
      finalWinnerLabel,
      scoreLabel,
      alignment,
      viewCount,
    });
  }

  judgedBattles.sort((a, b) => b.effectiveDateMs - a.effectiveDateMs);

  // 5. Normalize Hosted Battles
  const hostedBattles: EmceeHostedBattle[] = (
    (hostedRes.data || []) as unknown as RawBattleNested[]
  )
    .filter((b) => Boolean(b?.id && b.slug))
    .map((b) => {
      const participants = mapParticipants(b.battle_participants);
      const matchupLabel = buildMatchupLabel(
        participants,
        b.name || null,
        b.slug!
      );
      const event = unwrapSingle(b.event);
      const parentEvent = unwrapSingle(event?.parent_event);
      const organizers = resolveOrganizersWithParent(event);
      const primaryOrg = organizers[0] ?? null;
      const videoMetrics = extractVideoMetrics(b.battle_youtube_parts);
      const fallbackViews =
        typeof b.view_count === "number" && b.view_count > 0 ? b.view_count : 0;
      const viewCount =
        videoMetrics.youtubeViews > 0 ? videoMetrics.youtubeViews : fallbackViews;
      const rawDate =
        event?.date ||
        parentEvent?.date ||
        videoMetrics.publishedAt ||
        b.created_at ||
        null;
      const effectiveDate = rawDate ? rawDate.replace(" ", "T") : null;

      return {
        battleId: b.id,
        slug: b.slug!,
        matchupLabel,
        eventName: event?.event_name || parentEvent?.event_name || null,
        eventSlug: event?.slug || parentEvent?.slug || null,
        leagueName: primaryOrg?.name || null,
        leagueSlug: primaryOrg?.slug || null,
        leagueLogoUrl: primaryOrg?.logoUrl || null,
        effectiveDate,
        effectiveDateMs: parseDateMs(effectiveDate),
        matchFormat: b.match_format || null,
        viewCount,
      };
    })
    .sort((a, b) => b.effectiveDateMs - a.effectiveDateMs);

  // 6. Compute Career Stats & Hero Backdrop
  const stats = buildEmceeCareerStats({
    affiliations: leagueAffiliations,
    battles,
    placements,
    judgedBattles,
    hostedBattles,
  });

  // Hero backdrop: prefer widescreen cover/YouTube frame from top-viewed battle, else portrait blur
  const bestStageBattle =
    [...battles]
      .filter((b) => Boolean(b.coverUrl && (b.primaryYoutubeId || b.coverUrl !== b.posterUrl)))
      .sort((a, b) => b.viewCount - a.viewCount)[0] ?? null;

  let heroBackdropUrl: string | null = null;
  let heroBackdropFallbackUrl: string | null = null;
  let heroBackdropIsPortrait = false;

  if (bestStageBattle?.coverUrl) {
    heroBackdropUrl = bestStageBattle.coverUrl;
    heroBackdropFallbackUrl = bestStageBattle.coverFallbackUrl;
  } else if (profile.avatar.url) {
    heroBackdropUrl = profile.avatar.url;
    heroBackdropIsPortrait = true;
  }

  return {
    profile,
    battles,
    judgedBattles,
    hostedBattles,
    stats,
    heroBackdropUrl,
    heroBackdropFallbackUrl,
    heroBackdropIsPortrait,
  };
}

const getCachedEmceePageData = unstable_cache(
  async (slug: string) => fetchEmceePageDataUncached(slug),
  ["emcee-detail-page-v4"],
  {
    revalidate: 3600,
    tags: ["emcees", "battles", "events", "tournaments", "judges"],
  }
);

export const getEmceePageData = cache(async (slug: string) => {
  return getCachedEmceePageData(slug);
});
