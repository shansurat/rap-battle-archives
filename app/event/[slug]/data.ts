import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getStorageUrl } from "@/lib/utils";
import {
  resolveEventOrganizers,
  type EventWithOrganizationsShape,
} from "@/lib/utils/event-organizers";
import {
  analyzeBattleDecision,
  buildEventCardStats,
  extractDayShortLabel,
  formatEventDateSpan,
  normalizeWinnerArray,
  resolveSeriesNavigation,
} from "./stats";
import type {
  EventBattleClass,
  EventBattleHostRef,
  EventBattleItem,
  EventBattleJudgeRef,
  EventBattleParticipantRef,
  EventBattlePosterAsset,
  EventBattleTournamentRef,
  EventDayRef,
  EventDetailData,
  EventDivisionRef,
  EventImageRef,
  EventOrganizerRef,
  EventPagePayload,
  EventParentRef,
  EventSeriesEdition,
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

function mapImageRef(
  img: RawImageRef | RawImageRef[] | null | undefined,
  fallbackAlt: string
): EventImageRef | null {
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

interface RawDivisionRef {
  id?: string | null;
  name?: string | null;
  slug?: string | null;
}

interface RawSeriesRef {
  id?: string | null;
  event_name?: string | null;
  slug?: string | null;
}

interface RawParentEventRef extends EventWithOrganizationsShape {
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
  series_id?: string | null;
  division?: RawDivisionRef | RawDivisionRef[] | null;
  series?: RawSeriesRef | RawSeriesRef[] | null;
  poster?: RawImageRef | RawImageRef[] | null;
  logo?: RawImageRef | RawImageRef[] | null;
}

interface RawEventDetailRow extends EventWithOrganizationsShape {
  id: string;
  event_name?: string | null;
  slug: string;
  description?: string | null;
  date?: string | null;
  year?: number | null;
  venue_name?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  google_maps_url?: string | null;
  status?: string | null;
  series_id?: string | null;
  parent_event_id?: string | null;
  division?: RawDivisionRef | RawDivisionRef[] | null;
  series?: RawSeriesRef | RawSeriesRef[] | null;
  parent_event?: RawParentEventRef | RawParentEventRef[] | null;
  poster?: RawImageRef | RawImageRef[] | null;
  logo?: RawImageRef | RawImageRef[] | null;
}

interface RawDayEventRow {
  id: string;
  event_name?: string | null;
  slug: string;
  date?: string | null;
  year?: number | null;
  poster?: RawImageRef | RawImageRef[] | null;
}

interface RawSeriesEventRow {
  id: string;
  event_name?: string | null;
  slug: string;
  date?: string | null;
  year?: number | null;
  venue_name?: string | null;
  city?: string | null;
  country?: string | null;
  parent_event_id?: string | null;
  poster?: RawImageRef | RawImageRef[] | null;
}

interface RawEmceeRef {
  id?: string | null;
  stage_name?: string | null;
  slug?: string | null;
  avatar?: RawImageRef | RawImageRef[] | null;
}

interface RawBattleParticipantRow {
  id?: string | null;
  emcee_id?: string | null;
  team_side?: string | null;
  billed_as?: string | null;
  guest_name?: string | null;
  is_unofficial?: boolean | null;
  emcee?: RawEmceeRef | RawEmceeRef[] | null;
}

interface RawBattleJudgmentRow {
  voted_for_team?: string | null;
  judge?:
    | {
        id?: string | null;
        emcee_id?: string | null;
        guest_name?: string | null;
        guest_image_url?: string | null;
        emcee?: RawEmceeRef | RawEmceeRef[] | null;
      }
    | Array<{
        id?: string | null;
        emcee_id?: string | null;
        guest_name?: string | null;
        guest_image_url?: string | null;
        emcee?: RawEmceeRef | RawEmceeRef[] | null;
      }>
    | null;
}

interface RawYoutubePartRow {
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

interface RawTournamentBattleRow {
  stage?: string | null;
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

interface RawBattleRow {
  id: string;
  slug?: string | null;
  name?: string | null;
  event_id?: string | null;
  match_format?: string | null;
  vocal_format?: string | null;
  primary_language?: string | null;
  view_count?: number | null;
  is_promo?: boolean | null;
  is_tryout?: boolean | null;
  winner?: string[] | string | null;
  status?: string | null;
  created_at?: string | null;
  guest_host_name?: string | null;
  host?: RawEmceeRef | RawEmceeRef[] | null;
  poster?: RawImageRef | RawImageRef[] | null;
  battle_posters?: RawBattlePosterRow[] | RawBattlePosterRow | null;
  cover_image?: RawImageRef | RawImageRef[] | null;
  battle_participants?: RawBattleParticipantRow[] | null;
  battle_youtube_parts?: RawYoutubePartRow[] | null;
  battle_judgments?: RawBattleJudgmentRow[] | null;
  tournament_battles?:
    | RawTournamentBattleRow[]
    | RawTournamentBattleRow
    | null;
}

const EVENT_DETAIL_SELECT = `
  id,
  event_name,
  slug,
  description,
  date,
  year,
  venue_name,
  address,
  city,
  country,
  google_maps_url,
  status,
  series_id,
  parent_event_id,
  division:division_id(id, name, slug),
  poster:images!events_poster_id_fkey(id, public_url, storage_path, alt_text, caption, credit, source_url),
  logo:images!events_logo_id_fkey(id, public_url, storage_path, alt_text, caption, credit, source_url),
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
  series:series_id(
    id,
    event_name,
    slug
  ),
  parent_event:parent_event_id(
    id,
    event_name,
    slug,
    date,
    year,
    venue_name,
    address,
    city,
    country,
    google_maps_url,
    series_id,
    division:division_id(id, name, slug),
    series:series_id(id, event_name, slug),
    poster:images!events_poster_id_fkey(id, public_url, storage_path, alt_text, caption, credit, source_url),
    logo:images!events_logo_id_fkey(id, public_url, storage_path, alt_text, caption, credit, source_url),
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
`;

const EVENT_BATTLES_SELECT = `
  id,
  slug,
  name,
  event_id,
  match_format,
  vocal_format,
  primary_language,
  view_count,
  is_promo,
  is_tryout,
  winner,
  status,
  created_at,
  guest_host_name,
  host:host_id(id, stage_name, slug, avatar:avatar_id(public_url, storage_path)),
  poster:poster_id(id, public_url, storage_path, alt_text, caption, credit, source_url),
  battle_posters(id, is_main, sort_order, image:images!image_id(id, public_url, storage_path, alt_text, caption, credit, source_url)),
  cover_image:cover_image_id(public_url, storage_path),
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
  battle_judgments(
    voted_for_team,
    judge:judge_id(
      id,
      emcee_id,
      guest_name,
      guest_image_url,
      emcee:emcee_id(id, stage_name, slug, avatar:avatar_id(public_url, storage_path))
    )
  ),
  tournament_battles(
    stage,
    tournament:tournaments(
      id,
      name,
      slug,
      year,
      logo:logo_id(public_url, storage_path),
      poster:poster_id(public_url, storage_path)
    )
  )
`;

function buildMatchupLabel(
  participants: EventBattleParticipantRef[],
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

function mapParticipants(
  rawList: RawBattleParticipantRow[] | null | undefined
): EventBattleParticipantRef[] {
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

function mapJudges(
  rawList: RawBattleJudgmentRow[] | null | undefined
): EventBattleJudgeRef[] {
  const mapped: EventBattleJudgeRef[] = [];
  for (const row of unwrapArray(rawList)) {
    const judge = unwrapSingle(row.judge);
    if (!judge) continue;
    const emcee = unwrapSingle(judge.emcee);
    const name =
      emcee?.stage_name?.trim() || judge.guest_name?.trim() || null;
    if (!name) continue;
    const avatar = resolveImageUrl(unwrapSingle(emcee?.avatar)) ||
      judge.guest_image_url?.trim() ||
      null;
    mapped.push({
      judgeId: judge.id || `j-${mapped.length}`,
      emceeId: judge.emcee_id || emcee?.id || null,
      name,
      slug: emcee?.slug || null,
      avatarUrl: avatar,
      votedForTeam: row.voted_for_team?.trim() || null,
    });
  }
  return mapped;
}

function mapHost(
  rawHost: RawEmceeRef | RawEmceeRef[] | null | undefined,
  guestHostName: string | null | undefined
): EventBattleHostRef | null {
  const host = unwrapSingle(rawHost);
  if (host?.stage_name?.trim()) {
    return {
      emceeId: host.id || null,
      name: host.stage_name.trim(),
      slug: host.slug || null,
      avatarUrl: resolveImageUrl(unwrapSingle(host.avatar)),
    };
  }
  if (guestHostName?.trim()) {
    return {
      emceeId: null,
      name: guestHostName.trim(),
      slug: null,
      avatarUrl: null,
    };
  }
  return null;
}

function extractVideoMetrics(partsRaw: RawYoutubePartRow[] | null | undefined) {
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

function mapBattlePosters(
  rawPosters: RawBattlePosterRow[] | RawBattlePosterRow | null | undefined,
  directPoster: RawImageRef | RawImageRef[] | null | undefined,
  fallbackAlt: string
): EventBattlePosterAsset[] {
  const sorted = [...unwrapArray(rawPosters)].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
  );
  const assets: EventBattlePosterAsset[] = [];
  const seen = new Set<string>();

  for (const bp of sorted) {
    const img = unwrapSingle(bp.image);
    const url = resolveImageUrl(img);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    assets.push({
      id: bp.id || `bp-${assets.length}`,
      url,
      alt: img?.alt_text?.trim() || fallbackAlt,
      caption: img?.caption?.trim() || null,
      credit: img?.credit?.trim() || null,
      sourceUrl: img?.source_url?.trim() || null,
      isMain: Boolean(bp.is_main),
    });
  }

  if (assets.length === 0) {
    const direct = unwrapSingle(directPoster);
    const directUrl = resolveImageUrl(direct);
    if (directUrl) {
      assets.push({
        id: direct?.id || "direct-poster",
        url: directUrl,
        alt: direct?.alt_text?.trim() || fallbackAlt,
        caption: direct?.caption?.trim() || null,
        credit: direct?.credit?.trim() || null,
        sourceUrl: direct?.source_url?.trim() || null,
        isMain: true,
      });
    }
  }

  return assets;
}

function mapOrganizers(
  row: EventWithOrganizationsShape | null | undefined,
  parent: EventWithOrganizationsShape | null | undefined
): EventOrganizerRef[] {
  const direct = resolveEventOrganizers(row);
  const list = direct.length > 0 ? direct : resolveEventOrganizers(parent);
  return list.map((o) => ({
    id: o.id,
    name: o.name,
    slug: o.slug,
    logoUrl: o.logoUrl,
    isPrimary: o.isPrimary,
    sortOrder: o.sortOrder,
  }));
}

async function fetchEventPageDataUncached(
  slug: string
): Promise<EventPagePayload | null> {
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );

  const { data: rawEventData, error: eventError } = await supabase
    .from("events")
    .select(EVENT_DETAIL_SELECT)
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (eventError || !rawEventData) {
    return null;
  }

  const rawEvent = rawEventData as unknown as RawEventDetailRow;
  const eventId = rawEvent.id;
  const eventName = (rawEvent.event_name || "Untitled Event").trim();
  const rawParent = unwrapSingle(rawEvent.parent_event);
  const rawSeries = unwrapSingle(rawEvent.series);
  const rawParentSeries = unwrapSingle(rawParent?.series);

  // Determine the series root id for sibling edition lookup
  const candidateSeriesRootId =
    rawEvent.series_id || rawParent?.series_id || rawParent?.id || eventId;

  // Fetch child days (if parent) or sibling days (if child), plus series candidates in parallel
  const [childDaysRes, siblingDaysRes, seriesRowsRes] = await Promise.all([
    supabase
      .from("events")
      .select(
        `id, event_name, slug, date, year, poster:images!events_poster_id_fkey(id, public_url, storage_path, alt_text, caption, credit, source_url)`
      )
      .eq("parent_event_id", eventId)
      .eq("status", "published")
      .order("date", { ascending: true, nullsFirst: false })
      .order("event_name", { ascending: true }),
    rawParent?.id
      ? supabase
          .from("events")
          .select(
            `id, event_name, slug, date, year, poster:images!events_poster_id_fkey(id, public_url, storage_path, alt_text, caption, credit, source_url)`
          )
          .eq("parent_event_id", rawParent.id)
          .eq("status", "published")
          .order("date", { ascending: true, nullsFirst: false })
          .order("event_name", { ascending: true })
      : Promise.resolve({ data: [] as RawDayEventRow[] }),
    supabase
      .from("events")
      .select(
        `id, event_name, slug, date, year, venue_name, city, country, parent_event_id, poster:images!events_poster_id_fkey(public_url, storage_path)`
      )
      .eq("status", "published")
      .or(`id.eq.${candidateSeriesRootId},series_id.eq.${candidateSeriesRootId}`),
  ]);

  const rawChildDays = (childDaysRes.data || []) as unknown as RawDayEventRow[];
  const rawSiblingDays = (siblingDaysRes.data ||
    []) as unknown as RawDayEventRow[];

  // Collect all event IDs whose battles belong on this page (self + child days)
  const targetEventIds = [eventId, ...rawChildDays.map((d) => d.id)];
  const eventMetaById = new Map<
    string,
    { eventName: string; slug: string; date: string | null; year: number | null; dayLabel: string | null; daySortIdx: number }
  >();
  eventMetaById.set(eventId, {
    eventName,
    slug: rawEvent.slug,
    date: rawEvent.date || null,
    year: rawEvent.year ?? null,
    dayLabel: null,
    daySortIdx: -1,
  });
  rawChildDays.forEach((day, idx) => {
    const dayName = (day.event_name || `Day ${idx + 1}`).trim();
    eventMetaById.set(day.id, {
      eventName: dayName,
      slug: day.slug,
      date: day.date || null,
      year: day.year ?? null,
      dayLabel: extractDayShortLabel(dayName, idx),
      daySortIdx: idx,
    });
  });

  // Series editions (top-level editions only)
  const rawSeriesRows = (seriesRowsRes.data ||
    []) as unknown as RawSeriesEventRow[];
  const topLevelSeriesRows = rawSeriesRows.filter((r) => !r.parent_event_id);
  const seriesTopIds = topLevelSeriesRows.map((r) => r.id);

  // Fetch battles for this event (+ child days), plus child days & battle counts for series editions
  const [battlesRes, seriesChildrenRes] = await Promise.all([
    supabase
      .from("battles")
      .select(EVENT_BATTLES_SELECT)
      .in("event_id", targetEventIds)
      .eq("status", "published")
      .order("created_at", { ascending: true }),
    seriesTopIds.length >= 2
      ? supabase
          .from("events")
          .select("id, parent_event_id, date")
          .in("parent_event_id", seriesTopIds)
          .eq("status", "published")
      : Promise.resolve({
          data: [] as Array<{
            id: string;
            parent_event_id: string | null;
            date: string | null;
          }>,
        }),
  ]);

  const rawSeriesChildren = (seriesChildrenRes.data || []) as Array<{
    id: string;
    parent_event_id: string | null;
    date: string | null;
  }>;

  // Fetch battle counts for all series events (+ their child days) if we actually have a series
  const seriesBattleCountByEventId = new Map<string, number>();
  if (seriesTopIds.length >= 2) {
    const allSeriesEventIds = Array.from(
      new Set([
        ...seriesTopIds,
        ...rawSeriesChildren.map((c) => c.id),
      ])
    );
    const { data: seriesBattleRows } = await supabase
      .from("battles")
      .select("event_id")
      .in("event_id", allSeriesEventIds)
      .eq("status", "published");

    for (const row of (seriesBattleRows || []) as Array<{
      event_id?: string | null;
    }>) {
      if (!row.event_id) continue;
      seriesBattleCountByEventId.set(
        row.event_id,
        (seriesBattleCountByEventId.get(row.event_id) || 0) + 1
      );
    }
  }

  // Also fetch battle counts for sibling days when viewing a child day
  const siblingBattleCounts = new Map<string, number>();
  if (rawSiblingDays.length > 0) {
    const siblingIds = rawSiblingDays.map((d) => d.id);
    const { data: sibRows } = await supabase
      .from("battles")
      .select("event_id")
      .in("event_id", siblingIds)
      .eq("status", "published");
    for (const row of (sibRows || []) as Array<{ event_id?: string | null }>) {
      if (!row.event_id) continue;
      siblingBattleCounts.set(
        row.event_id,
        (siblingBattleCounts.get(row.event_id) || 0) + 1
      );
    }
  }

  // Map organizers, division, media, and parent info
  const organizers = mapOrganizers(rawEvent, rawParent);
  const rawDivision =
    unwrapSingle(rawEvent.division) || unwrapSingle(rawParent?.division);
  const division: EventDivisionRef | null =
    rawDivision?.id && rawDivision.name
      ? {
          id: rawDivision.id,
          name: rawDivision.name,
          slug: rawDivision.slug || null,
        }
      : null;

  const parentPoster = mapImageRef(
    rawParent?.poster,
    rawParent?.event_name || eventName
  );
  const parentLogo = mapImageRef(
    rawParent?.logo,
    rawParent?.event_name || eventName
  );
  const poster = mapImageRef(rawEvent.poster, eventName) || parentPoster;
  const logo = mapImageRef(rawEvent.logo, eventName) || parentLogo;

  const parentEvent: EventParentRef | null = rawParent?.id
    ? {
        id: rawParent.id,
        eventName: (rawParent.event_name || "Parent Event").trim(),
        slug: rawParent.slug,
        date: rawParent.date || null,
        year: rawParent.year ?? null,
        venueName: rawParent.venue_name?.trim() || null,
        address: rawParent.address?.trim() || null,
        city: rawParent.city?.trim() || null,
        country: rawParent.country?.trim() || null,
        googleMapsUrl: rawParent.google_maps_url?.trim() || null,
        poster: parentPoster,
        logo: parentLogo,
        seriesId: rawParent.series_id || null,
        seriesName: rawParentSeries?.event_name?.trim() || null,
        seriesSlug: rawParentSeries?.slug || null,
      }
    : null;

  // Map battles
  const nowMs = Date.now();
  const rawBattles = (battlesRes.data || []) as unknown as RawBattleRow[];

  // Count battles per child day for day pills
  const childBattleCountById = new Map<string, number>();
  for (const b of rawBattles) {
    if (b.event_id) {
      childBattleCountById.set(
        b.event_id,
        (childBattleCountById.get(b.event_id) || 0) + 1
      );
    }
  }

  const childDays: EventDayRef[] = rawChildDays.map((day, idx) => {
    const dayName = (day.event_name || `Day ${idx + 1}`).trim();
    return {
      id: day.id,
      eventName: dayName,
      shortLabel: extractDayShortLabel(dayName, idx),
      slug: day.slug,
      date: day.date || null,
      year: day.year ?? parseYearInt(day.date),
      battlesCount: childBattleCountById.get(day.id) || 0,
      poster: mapImageRef(day.poster, dayName),
    };
  });

  const siblingDays: EventDayRef[] = rawSiblingDays.map((day, idx) => {
    const dayName = (day.event_name || `Day ${idx + 1}`).trim();
    return {
      id: day.id,
      eventName: dayName,
      shortLabel: extractDayShortLabel(dayName, idx),
      slug: day.slug,
      date: day.date || null,
      year: day.year ?? parseYearInt(day.date),
      battlesCount: siblingBattleCounts.get(day.id) || 0,
      poster: mapImageRef(day.poster, dayName),
    };
  });

  // Sort battles: group by child day order first, then preserve card order
  const sortedRawBattles = [...rawBattles].sort((a, b) => {
    const metaA = a.event_id ? eventMetaById.get(a.event_id) : null;
    const metaB = b.event_id ? eventMetaById.get(b.event_id) : null;
    const dayDiff = (metaA?.daySortIdx ?? -1) - (metaB?.daySortIdx ?? -1);
    if (dayDiff !== 0) return dayDiff;
    return parseDateMs(a.created_at) - parseDateMs(b.created_at);
  });

  const battles: EventBattleItem[] = [];
  for (let i = 0; i < sortedRawBattles.length; i++) {
    const b = sortedRawBattles[i];
    if (!b.id || !b.slug) continue;

    const meta = (b.event_id && eventMetaById.get(b.event_id)) || {
      eventName,
      slug: rawEvent.slug,
      date: rawEvent.date || null,
      year: rawEvent.year ?? null,
      dayLabel: null,
      daySortIdx: -1,
    };

    const participants = mapParticipants(b.battle_participants);
    const matchupLabel = buildMatchupLabel(
      participants,
      b.name || null,
      b.slug
    );
    const judges = mapJudges(b.battle_judgments);
    const host = mapHost(b.host, b.guest_host_name);
    const videoMetrics = extractVideoMetrics(b.battle_youtube_parts);

    const fallbackViews =
      typeof b.view_count === "number" && b.view_count > 0 ? b.view_count : 0;
    const viewCount =
      videoMetrics.youtubeViews > 0 ? videoMetrics.youtubeViews : fallbackViews;

    const battleEventDate =
      meta.date || rawEvent.date || parentEvent?.date || null;
    const effectiveRaw =
      battleEventDate || videoMetrics.publishedAt || b.created_at || null;
    const effectiveDate = effectiveRaw ? effectiveRaw.replace(" ", "T") : null;
    const effectiveDateMs = parseDateMs(effectiveDate);
    const battleEventDateMs = parseDateMs(battleEventDate);
    const isUpcoming = battleEventDateMs > nowMs && !videoMetrics.isUploaded;
    const yearInt = parseYearInt(
      effectiveDate,
      meta.year ?? rawEvent.year ?? parentEvent?.year
    );

    const winner = normalizeWinnerArray(b.winner);
    const decision = analyzeBattleDecision({
      participants,
      winner,
      judgments: judges.map((j) => ({ votedForTeam: j.votedForTeam })),
      isPromo: Boolean(b.is_promo),
      isTryout: Boolean(b.is_tryout),
      isUpcoming,
    });

    const tbRow = unwrapSingle(b.tournament_battles);
    const rawTournament = unwrapSingle(tbRow?.tournament);
    const tournament: EventBattleTournamentRef | null =
      rawTournament?.id && rawTournament.slug && rawTournament.name
        ? {
            id: rawTournament.id,
            name: rawTournament.name,
            slug: rawTournament.slug,
            year: rawTournament.year ?? null,
            stage: tbRow?.stage?.trim() || null,
            logoUrl: resolveImageUrl(unwrapSingle(rawTournament.logo)),
            posterUrl: resolveImageUrl(unwrapSingle(rawTournament.poster)),
          }
        : null;

    const battleClass: EventBattleClass = b.is_tryout
      ? "tryout"
      : b.is_promo
        ? "promo"
        : tournament
          ? "tournament"
          : "standard";

    const posters = mapBattlePosters(b.battle_posters, b.poster, matchupLabel);
    const mainPoster = posters.find((p) => p.isMain) || posters[0] || null;
    const customCoverUrl = resolveImageUrl(unwrapSingle(b.cover_image));
    const ytMaxRes = videoMetrics.primaryYoutubeId
      ? `https://img.youtube.com/vi/${videoMetrics.primaryYoutubeId}/maxresdefault.jpg`
      : null;
    const ytHq = videoMetrics.primaryYoutubeId
      ? `https://img.youtube.com/vi/${videoMetrics.primaryYoutubeId}/hqdefault.jpg`
      : null;

    battles.push({
      id: b.id,
      slug: b.slug,
      name: b.name?.trim() || null,
      matchupLabel,
      cardOrderIndex: i,
      eventId: b.event_id || eventId,
      eventName: meta.eventName,
      eventSlug: meta.slug,
      eventDate: battleEventDate ? battleEventDate.replace(" ", "T") : null,
      dayLabel: meta.dayLabel,
      matchFormat: b.match_format?.trim() || null,
      vocalFormat: b.vocal_format?.trim() || null,
      primaryLanguage: b.primary_language?.trim() || null,
      battleClass,
      isPromo: Boolean(b.is_promo),
      isTryout: Boolean(b.is_tryout),
      isJudged: decision.isJudged,
      isUploaded: videoMetrics.isUploaded,
      isUpcoming,
      winner,
      winnerTeamSides: decision.winnerTeamSides,
      winnerLabel: decision.winnerLabel,
      isNoShow: decision.isNoShow,
      isDraw: decision.isDraw,
      scoreLabel: decision.scoreLabel,
      winningVotes: decision.winningVotes,
      losingVotes: decision.losingVotes,
      totalVotes: decision.totalVotes,
      voteMargin: decision.voteMargin,
      decisionKind: decision.decisionKind,
      viewCount,
      durationSeconds: videoMetrics.durationSeconds,
      effectiveDate,
      effectiveDateMs,
      yearInt,
      youtubePublishedAt: videoMetrics.publishedAt
        ? videoMetrics.publishedAt.replace(" ", "T")
        : null,
      primaryYoutubeId: videoMetrics.primaryYoutubeId,
      customCoverUrl,
      coverUrl: customCoverUrl || ytMaxRes || mainPoster?.url || null,
      coverFallbackUrl: customCoverUrl ? null : ytHq,
      posterUrl: mainPoster?.url || null,
      posters,
      participants,
      judges,
      host,
      tournament,
      organizers,
    });
  }

  // Derive multi-day date span for parent events or exact date for single events
  const collectedDates = Array.from(
    new Set(
      [rawEvent.date, ...childDays.map((d) => d.date)]
        .filter((d): d is string => Boolean(d))
        .sort((a, b) => parseDateMs(a) - parseDateMs(b))
    )
  );
  const startDate = collectedDates[0] || rawEvent.date || null;
  const endDate =
    collectedDates.length > 1
      ? collectedDates[collectedDates.length - 1]
      : null;
  const derivedYear =
    parseYearInt(startDate, rawEvent.year ?? parentEvent?.year) ??
    childDays.find((d) => d.year)?.year ??
    null;
  const formattedDate = formatEventDateSpan(
    collectedDates,
    startDate,
    endDate,
    derivedYear
  );

  // Determine whether event is upcoming (latest date is in the future, in UTC day granularity)
  const latestDateStr = endDate || startDate;
  const latestDateMs = parseDateMs(latestDateStr);
  const todayUtcStartMs = Date.UTC(
    new Date(nowMs).getUTCFullYear(),
    new Date(nowMs).getUTCMonth(),
    new Date(nowMs).getUTCDate()
  );
  const isUpcoming = latestDateMs > todayUtcStartMs;
  const daysUntilEvent = isUpcoming
    ? Math.max(1, Math.ceil((latestDateMs - todayUtcStartMs) / 86_400_000))
    : null;

  // Build series editions timeline (filtering out abstract undated series container rows with 0 battles and 0 child days)
  const seriesChildrenByParent = new Map<
    string,
    Array<{ id: string; date: string | null }>
  >();
  for (const child of rawSeriesChildren) {
    if (!child.parent_event_id) continue;
    const list = seriesChildrenByParent.get(child.parent_event_id) || [];
    list.push({ id: child.id, date: child.date });
    seriesChildrenByParent.set(child.parent_event_id, list);
  }

  const activeSeriesTargetId = rawParent?.id || eventId;
  const preliminaryEditions = topLevelSeriesRows
    .map((row) => {
      const kids = seriesChildrenByParent.get(row.id) || [];
      let bCount = seriesBattleCountByEventId.get(row.id) || 0;
      for (const kid of kids) {
        bCount += seriesBattleCountByEventId.get(kid.id) || 0;
      }
      const edDates = Array.from(
        new Set(
          [row.date, ...kids.map((k) => k.date)]
            .filter((d): d is string => Boolean(d))
            .sort((a, b) => parseDateMs(a) - parseDateMs(b))
        )
      );
      const edStart = edDates[0] || row.date || null;
      const edEnd = edDates.length > 1 ? edDates[edDates.length - 1] : null;
      const edYear = parseYearInt(edStart, row.year);
      const isAbstractContainer =
        row.id === candidateSeriesRootId &&
        !edStart &&
        bCount === 0 &&
        kids.length === 0 &&
        row.id !== activeSeriesTargetId;

      if (isAbstractContainer) return null;

      return {
        id: row.id,
        eventName: (row.event_name || "Untitled Event").trim(),
        slug: row.slug,
        date: edStart,
        endDate: edEnd,
        eventDates: edDates,
        formattedDate: formatEventDateSpan(edDates, edStart, edEnd, edYear),
        year: edYear,
        venueName: row.venue_name?.trim() || null,
        city: row.city?.trim() || null,
        country: row.country?.trim() || null,
        posterUrl: resolveImageUrl(unwrapSingle(row.poster)),
        battlesCount: bCount,
        childDaysCount: kids.length,
        editionNumber: 0,
        isCurrent: row.id === activeSeriesTargetId,
      };
    })
    .filter((e): e is EventSeriesEdition => e !== null)
    .sort((a, b) => {
      const msA = parseDateMs(a.date) || (a.year ? Date.UTC(a.year, 0, 1) : 0);
      const msB = parseDateMs(b.date) || (b.year ? Date.UTC(b.year, 0, 1) : 0);
      if (msA !== msB) return msA - msB;
      return a.eventName.localeCompare(b.eventName, undefined, { numeric: true });
    });

  const seriesEditions: EventSeriesEdition[] =
    preliminaryEditions.length >= 2
      ? preliminaryEditions.map((ed, idx) => ({
          ...ed,
          editionNumber: idx + 1,
        }))
      : [];

  const { prevEdition, nextEdition, currentEditionNumber } =
    resolveSeriesNavigation(seriesEditions);

  const rootRow = topLevelSeriesRows.find((r) => r.id === candidateSeriesRootId);
  const seriesRootId = seriesEditions.length >= 2 ? candidateSeriesRootId : null;
  const seriesName =
    seriesRootId
      ? rawSeries?.event_name?.trim() ||
        rawParentSeries?.event_name?.trim() ||
        rootRow?.event_name?.trim() ||
        null
      : null;
  const seriesSlug =
    seriesRootId
      ? rawSeries?.slug || rawParentSeries?.slug || rootRow?.slug || null
      : null;

  const event: EventDetailData = {
    id: eventId,
    eventName,
    slug: rawEvent.slug,
    description: rawEvent.description?.trim() || null,
    date: startDate,
    endDate,
    eventDates: collectedDates,
    formattedDate,
    year: derivedYear,
    venueName: rawEvent.venue_name?.trim() || parentEvent?.venueName || null,
    address: rawEvent.address?.trim() || parentEvent?.address || null,
    city: rawEvent.city?.trim() || parentEvent?.city || null,
    country: rawEvent.country?.trim() || parentEvent?.country || null,
    googleMapsUrl:
      rawEvent.google_maps_url?.trim() || parentEvent?.googleMapsUrl || null,
    division,
    organizers,
    poster,
    logo,
    parentEvent,
    childDays,
    siblingDays,
    seriesRootId,
    seriesName,
    seriesSlug,
    isMultiDayParent: childDays.length > 0,
    isChildDay: Boolean(parentEvent),
    isUpcoming,
    daysUntilEvent,
  };

  const stats = buildEventCardStats({
    event,
    battles,
    childDays,
  });

  // Hero backdrop: prefer widescreen cover/YouTube frame from highest-viewed battle, else blurred event poster
  const bestStageBattle =
    [...battles]
      .filter((b) =>
        Boolean(b.coverUrl && (b.primaryYoutubeId || b.coverUrl !== b.posterUrl))
      )
      .sort((a, b) => b.viewCount - a.viewCount)[0] ?? null;

  let heroBackdropUrl: string | null = null;
  let heroBackdropFallbackUrl: string | null = null;
  let heroBackdropIsPortrait = false;

  if (bestStageBattle?.coverUrl) {
    heroBackdropUrl = bestStageBattle.coverUrl;
    heroBackdropFallbackUrl = bestStageBattle.coverFallbackUrl;
  } else if (event.poster?.url) {
    heroBackdropUrl = event.poster.url;
    heroBackdropIsPortrait = true;
  } else if (event.logo?.url) {
    heroBackdropUrl = event.logo.url;
    heroBackdropIsPortrait = true;
  }

  return {
    event,
    battles,
    seriesEditions,
    prevEdition,
    nextEdition,
    currentEditionNumber,
    stats,
    heroBackdropUrl,
    heroBackdropFallbackUrl,
    heroBackdropIsPortrait,
  };
}

const getCachedEventPageData = unstable_cache(
  async (slug: string) => fetchEventPageDataUncached(slug),
  ["event-detail-page-v1"],
  {
    revalidate: 3600,
    tags: ["events", "battles", "emcees", "tournaments", "judges"],
  }
);

export const getEventPageData = cache(async (slug: string) => {
  return getCachedEventPageData(slug);
});
