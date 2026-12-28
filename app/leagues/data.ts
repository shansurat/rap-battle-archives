import { unstable_cache } from "next/cache";
import {
  createClient as createSupabaseClient,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { getStorageUrl } from "@/lib/utils";
import {
  LEAGUE_ERA_OPTIONS,
  formatOperatingStatusLabel,
  formatOrganizationTypeLabel,
  getEstablishedEra,
  type LeagueEstablishedEra,
} from "./filter-leagues";

export const SUPABASE_PAGE_SIZE = 1000;

export interface MappedLeague {
  id: string;
  name: string;
  slug: string;
  aliases: string[];
  founder: string | null;
  country: string | null;
  yearEstablished: number | null;
  organizationType: string;
  operatingStatus: string;
  createdAtMs: number;
  logoUrl: string | null;
  logoAlt: string | null;
  battlesCount: number;
  eventsCount: number;
  tournamentsCount: number;
  divisionsCount: number;
  totalViews: number;
  subscriberCount: number;
  channelViewCount: number;
  searchIndex: string;
}

const ORGANIZATIONS_ARCHIVE_SELECT = `
  id,
  name,
  slug,
  aliases,
  founder,
  country,
  year_established,
  organization_type,
  operating_status,
  created_at,
  logo_image:logo_id(public_url, storage_path, alt_text),
  divisions(id, status),
  youtube_channels(id, subscriber_count, view_count, video_count)
`;

const LEAGUE_EVENTS_SELECT = `
  id,
  date,
  year,
  organization_id,
  parent_event_id,
  event_organizations(organization_id),
  child_series_events:events!series_id(count)
`;

const LEAGUE_BATTLES_SELECT = `
  id,
  event_id,
  view_count,
  battle_youtube_parts(
    youtube_video:youtube_video_id(
      youtube_id,
      view_count
    )
  )
`;

const LEAGUE_TOURNAMENTS_SELECT = `
  id,
  organization_id,
  series_id,
  year,
  series:series_id(organization_id),
  child_series_tournaments:tournaments!series_id(count)
`;

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] || null : value;
}

function unwrapArray<T>(value: T | T[] | null | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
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

function parseTimestampMs(raw: string | null | undefined): number {
  if (!raw) return 0;
  const ts = new Date(raw.replace(" ", "T")).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

let inFlightLeaguesFetch: Promise<MappedLeague[]> | null = null;

interface RawImageRef {
  public_url?: string | null;
  storage_path?: string | null;
  alt_text?: string | null;
}

interface RawDivisionRef {
  id?: string | null;
  status?: string | null;
}

interface RawYoutubeChannelRef {
  id?: string | null;
  subscriber_count?: number | null;
  view_count?: number | null;
  video_count?: number | null;
}

interface RawOrganizationRow {
  id: string;
  name?: string | null;
  slug?: string | null;
  aliases?: string[] | string | null;
  founder?: string | null;
  country?: string | null;
  year_established?: number | null;
  organization_type?: string | null;
  operating_status?: string | null;
  created_at?: string | null;
  logo_image?: RawImageRef | RawImageRef[] | null;
  divisions?: RawDivisionRef[] | RawDivisionRef | null;
  youtube_channels?: RawYoutubeChannelRef[] | RawYoutubeChannelRef | null;
}

interface RawLeagueEventRow {
  id: string;
  date?: string | null;
  year?: number | null;
  organization_id?: string | null;
  parent_event_id?: string | null;
  event_organizations?:
    | Array<{ organization_id?: string | null }>
    | { organization_id?: string | null }
    | null;
  child_series_events?: Array<{ count?: number | null }> | null;
}

interface RawYoutubeVideoRef {
  youtube_id?: string | null;
  view_count?: number | null;
}

interface RawLeagueBattleRow {
  id: string;
  event_id: string | null;
  view_count?: number | null;
  battle_youtube_parts?:
    | Array<{ youtube_video?: RawYoutubeVideoRef | RawYoutubeVideoRef[] | null }>
    | { youtube_video?: RawYoutubeVideoRef | RawYoutubeVideoRef[] | null }
    | null;
}

interface RawLeagueTournamentRow {
  id: string;
  organization_id?: string | null;
  series_id?: string | null;
  year?: number | null;
  series?:
    | { organization_id?: string | null }
    | Array<{ organization_id?: string | null }>
    | null;
  child_series_tournaments?: Array<{ count?: number | null }> | null;
}

async function fetchAllRows<T>(
  queryBuilder: (
    from: number,
    to: number
  ) => PromiseLike<{ data: unknown[] | null; error: { message?: string } | null }>,
  errorPrefix: string
): Promise<T[]> {
  const rows: T[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await queryBuilder(
      offset,
      offset + SUPABASE_PAGE_SIZE - 1
    );

    if (error) {
      throw new Error(error.message || errorPrefix);
    }

    const batch = (data || []) as T[];
    rows.push(...batch);
    if (batch.length < SUPABASE_PAGE_SIZE) break;
    offset += SUPABASE_PAGE_SIZE;
  }

  return rows;
}

async function fetchLeaguesUncached(): Promise<MappedLeague[]> {
  const supabase: SupabaseClient = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );

  const [rawOrgs, rawEvents, rawBattles, rawTournaments] = await Promise.all([
    fetchAllRows<RawOrganizationRow>(
      (from, to) =>
        supabase
          .from("organizations")
          .select(ORGANIZATIONS_ARCHIVE_SELECT)
          .eq("status", "published")
          .order("name", { ascending: true })
          .range(from, to),
      "Failed to fetch organizations."
    ),
    fetchAllRows<RawLeagueEventRow>(
      (from, to) =>
        supabase
          .from("events")
          .select(LEAGUE_EVENTS_SELECT)
          .eq("status", "published")
          .range(from, to),
      "Failed to fetch events for leagues."
    ).catch((err) => {
      console.error("Failed to fetch events for leagues:", err);
      return [] as RawLeagueEventRow[];
    }),
    fetchAllRows<RawLeagueBattleRow>(
      (from, to) =>
        supabase
          .from("battles")
          .select(LEAGUE_BATTLES_SELECT)
          .eq("status", "published")
          .not("event_id", "is", null)
          .range(from, to),
      "Failed to fetch battles for leagues."
    ).catch((err) => {
      console.error("Failed to fetch battles for leagues:", err);
      return [] as RawLeagueBattleRow[];
    }),
    fetchAllRows<RawLeagueTournamentRow>(
      (from, to) =>
        supabase
          .from("tournaments")
          .select(LEAGUE_TOURNAMENTS_SELECT)
          .eq("status", "published")
          .range(from, to),
      "Failed to fetch tournaments for leagues."
    ).catch((err) => {
      console.error("Failed to fetch tournaments for leagues:", err);
      return [] as RawLeagueTournamentRow[];
    }),
  ]);

  // 1. Track which events have direct battles & child day sub-events
  const eventsWithBattles = new Set<string>();
  for (const battle of rawBattles) {
    if (battle.event_id) {
      eventsWithBattles.add(battle.event_id);
    }
  }

  const eventById = new Map<string, RawLeagueEventRow>();
  const childCountByParent = new Map<string, number>();
  const directOrgIdsByEvent = new Map<string, Set<string>>();

  for (const event of rawEvents) {
    eventById.set(event.id, event);
    if (event.parent_event_id) {
      childCountByParent.set(
        event.parent_event_id,
        (childCountByParent.get(event.parent_event_id) ?? 0) + 1
      );
    }

    const orgIds = new Set<string>();
    if (event.organization_id) {
      orgIds.add(event.organization_id);
    }
    for (const eo of unwrapArray(event.event_organizations)) {
      if (eo?.organization_id) {
        orgIds.add(eo.organization_id);
      }
    }
    directOrgIdsByEvent.set(event.id, orgIds);
  }

  // 2. Resolve effective org ownership per event (child days inherit parent orgs)
  //    and count distinct top-level published events per organization
  const effectiveOrgIdsByEvent = new Map<string, Set<string>>();
  const eventsCountByOrg = new Map<string, number>();

  for (const event of rawEvents) {
    const directOrgs = directOrgIdsByEvent.get(event.id) ?? new Set<string>();
    const effectiveOrgs = new Set<string>(directOrgs);

    if (event.parent_event_id) {
      const parentOrgs = directOrgIdsByEvent.get(event.parent_event_id);
      if (parentOrgs) {
        for (const orgId of parentOrgs) {
          effectiveOrgs.add(orgId);
        }
      }
    }

    effectiveOrgIdsByEvent.set(event.id, effectiveOrgs);

    const childSeriesRows = Array.isArray(event.child_series_events)
      ? event.child_series_events
      : [];
    const isSeriesRoot =
      childSeriesRows.length > 0 && (childSeriesRows[0]?.count ?? 0) > 0;
    const hasChildDays = (childCountByParent.get(event.id) ?? 0) > 0;

    // Skip abstract undated series containers
    if (
      isSeriesRoot &&
      !event.date &&
      event.year == null &&
      !eventsWithBattles.has(event.id) &&
      !hasChildDays
    ) {
      continue;
    }

    // Do not double-count child day sub-events when their parent event is published
    if (event.parent_event_id && eventById.has(event.parent_event_id)) {
      continue;
    }

    for (const orgId of effectiveOrgs) {
      eventsCountByOrg.set(orgId, (eventsCountByOrg.get(orgId) ?? 0) + 1);
    }
  }

  // 3. Attribute published battles & views to owning organizations (deduplicated per org)
  const seenBattlesByOrg = new Map<string, Set<string>>();
  const battlesCountByOrg = new Map<string, number>();
  const totalViewsByOrg = new Map<string, number>();

  for (const battle of rawBattles) {
    if (!battle.event_id) continue;
    const orgIds = effectiveOrgIdsByEvent.get(battle.event_id);
    if (!orgIds || orgIds.size === 0) continue;

    let youtubeViews = 0;
    for (const part of unwrapArray(battle.battle_youtube_parts)) {
      const vid = unwrapSingle(part.youtube_video);
      if (vid?.view_count) {
        youtubeViews += Number(vid.view_count) || 0;
      }
    }

    const fallbackViews =
      typeof battle.view_count === "number" && battle.view_count > 0
        ? battle.view_count
        : 0;
    const resolvedViews = youtubeViews > 0 ? youtubeViews : fallbackViews;

    for (const orgId of orgIds) {
      let seen = seenBattlesByOrg.get(orgId);
      if (!seen) {
        seen = new Set<string>();
        seenBattlesByOrg.set(orgId, seen);
      }
      if (seen.has(battle.id)) continue;
      seen.add(battle.id);

      battlesCountByOrg.set(orgId, (battlesCountByOrg.get(orgId) ?? 0) + 1);
      totalViewsByOrg.set(
        orgId,
        (totalViewsByOrg.get(orgId) ?? 0) + resolvedViews
      );
    }
  }

  // 4. Count published tournaments per organization (excluding abstract series roots)
  const tournamentsCountByOrg = new Map<string, number>();

  for (const tournament of rawTournaments) {
    const childSeriesRows = Array.isArray(tournament.child_series_tournaments)
      ? tournament.child_series_tournaments
      : [];
    const isSeriesRoot =
      childSeriesRows.length > 0 && (childSeriesRows[0]?.count ?? 0) > 0;

    if (isSeriesRoot && tournament.year == null) {
      continue;
    }

    const seriesRef = unwrapSingle(tournament.series);
    const orgId =
      tournament.organization_id || seriesRef?.organization_id || null;
    if (!orgId) continue;

    tournamentsCountByOrg.set(orgId, (tournamentsCountByOrg.get(orgId) ?? 0) + 1);
  }

  // 5. Map normalized organizations
  const mapped: MappedLeague[] = [];

  for (const row of rawOrgs) {
    if (!row.slug) continue;

    const name = (row.name || "Unnamed League").trim();
    const aliases = parseAliases(row.aliases);
    const founder = row.founder?.trim() || null;
    const country = row.country?.trim() || null;
    const yearEstablished =
      typeof row.year_established === "number" &&
      Number.isFinite(row.year_established) &&
      row.year_established > 0
        ? row.year_established
        : null;
    const organizationType =
      (row.organization_type || "league").trim().toLowerCase();
    const operatingStatus =
      (row.operating_status || "unknown").trim().toLowerCase();

    const logo = unwrapSingle(row.logo_image);
    const logoUrl = logo?.storage_path
      ? getStorageUrl(logo.storage_path)
      : logo?.public_url || null;
    const logoAlt = logo?.alt_text?.trim() || name;

    const divisions = unwrapArray(row.divisions).filter(
      (d) => !d.status || d.status === "published"
    );

    const channels = unwrapArray(row.youtube_channels);
    let subscriberCount = 0;
    let channelViewCount = 0;
    for (const ch of channels) {
      if (ch.subscriber_count) {
        subscriberCount += Number(ch.subscriber_count) || 0;
      }
      if (ch.view_count) {
        channelViewCount += Number(ch.view_count) || 0;
      }
    }

    const battlesCount = battlesCountByOrg.get(row.id) ?? 0;
    const eventsCount = eventsCountByOrg.get(row.id) ?? 0;
    const tournamentsCount = tournamentsCountByOrg.get(row.id) ?? 0;
    const totalViews = totalViewsByOrg.get(row.id) ?? 0;

    const searchIndex = [
      name,
      ...aliases,
      founder,
      country,
      yearEstablished ? String(yearEstablished) : "",
      formatOrganizationTypeLabel(organizationType),
      formatOperatingStatusLabel(operatingStatus),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    mapped.push({
      id: row.id,
      name,
      slug: row.slug,
      aliases,
      founder,
      country,
      yearEstablished,
      organizationType,
      operatingStatus,
      createdAtMs: parseTimestampMs(row.created_at),
      logoUrl,
      logoAlt,
      battlesCount,
      eventsCount,
      tournamentsCount,
      divisionsCount: divisions.length,
      totalViews,
      subscriberCount,
      channelViewCount,
      searchIndex,
    });
  }

  return mapped;
}

const getCachedLeaguesRaw = unstable_cache(
  async () => fetchLeaguesUncached(),
  ["leagues-all-archive-v1"],
  {
    revalidate: 3600,
    tags: ["leagues", "organizations", "events", "tournaments", "battles"],
  }
);

export async function getCachedLeagues(): Promise<MappedLeague[]> {
  if (!inFlightLeaguesFetch) {
    inFlightLeaguesFetch = getCachedLeaguesRaw().finally(() => {
      inFlightLeaguesFetch = null;
    });
  }
  return inFlightLeaguesFetch;
}

export interface LeagueFacets {
  availableCountries: string[];
  availableStatuses: string[];
  availableTypes: string[];
  availableEras: LeagueEstablishedEra[];
}

const STATUS_FACET_ORDER = ["active", "hiatus", "defunct", "unknown"] as const;
const TYPE_FACET_ORDER = [
  "league",
  "media_production",
  "promoter",
  "community",
  "platform",
] as const;

export function extractLeagueFacets(leagues: MappedLeague[]): LeagueFacets {
  const countrySet = new Set<string>();
  const statusSet = new Set<string>();
  const typeSet = new Set<string>();
  const eraSet = new Set<LeagueEstablishedEra>();

  for (const league of leagues) {
    if (league.country) countrySet.add(league.country);
    if (league.operatingStatus) statusSet.add(league.operatingStatus);
    if (league.organizationType) typeSet.add(league.organizationType);
    const era = getEstablishedEra(league.yearEstablished);
    if (era) eraSet.add(era);
  }

  const availableCountries = Array.from(countrySet).sort((a, b) =>
    a.localeCompare(b)
  );

  const availableStatuses = Array.from(statusSet).sort((a, b) => {
    const ai = STATUS_FACET_ORDER.indexOf(
      a as (typeof STATUS_FACET_ORDER)[number]
    );
    const bi = STATUS_FACET_ORDER.indexOf(
      b as (typeof STATUS_FACET_ORDER)[number]
    );
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.localeCompare(b);
  });

  const availableTypes = Array.from(typeSet).sort((a, b) => {
    const ai = TYPE_FACET_ORDER.indexOf(a as (typeof TYPE_FACET_ORDER)[number]);
    const bi = TYPE_FACET_ORDER.indexOf(b as (typeof TYPE_FACET_ORDER)[number]);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.localeCompare(b);
  });

  const availableEras = LEAGUE_ERA_OPTIONS.filter((era) => eraSet.has(era));

  return {
    availableCountries,
    availableStatuses,
    availableTypes,
    availableEras,
  };
}

export async function getLeaguesMetadata(): Promise<LeagueFacets> {
  const leagues = await getCachedLeagues();
  return extractLeagueFacets(leagues);
}

export async function getFeaturedLeagues(
  limit = 6
): Promise<MappedLeague[]> {
  const leagues = await getCachedLeagues();
  return [...leagues]
    .sort((a, b) => {
      if (b.battlesCount !== a.battlesCount) {
        return b.battlesCount - a.battlesCount;
      }
      if (b.totalViews !== a.totalViews) {
        return b.totalViews - a.totalViews;
      }
      if (b.eventsCount !== a.eventsCount) {
        return b.eventsCount - a.eventsCount;
      }
      return a.name.localeCompare(b.name);
    })
    .slice(0, limit);
}
