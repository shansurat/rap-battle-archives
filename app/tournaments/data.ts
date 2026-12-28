import { unstable_cache } from "next/cache";
import {
  createClient as createSupabaseClient,
  type SupabaseClient,
} from "@supabase/supabase-js";

export const SUPABASE_PAGE_SIZE = 1000;

export interface TournamentEmceeRef {
  id: string;
  stageName: string;
  slug: string | null;
}

export interface TournamentPosterItem {
  url: string;
  alt: string;
  caption?: string | null;
  credit?: string | null;
  sourceUrl?: string | null;
  isMain?: boolean;
}

export interface MappedTournament {
  id: string;
  name: string;
  slug: string;
  yearInt: number | null;
  posterUrl: string | null;
  posterAlt: string | null;
  posters: TournamentPosterItem[];
  logoUrl: string | null;
  logoAlt: string | null;
  organizationId: string | null;
  organizationName: string | null;
  organizationSlug: string | null;
  organizationLogo: string | null;
  seriesId: string | null;
  seriesName: string | null;
  seriesSlug: string | null;
  champions: TournamentEmceeRef[];
  championNames: string | null;
  runnerUps: TournamentEmceeRef[];
  runnerUpNames: string | null;
  isCompleted: boolean;
  battlesCount: number;
  uploadedBattlesCount: number;
  totalViews: number;
  searchIndex: string;
}

const TOURNAMENTS_ARCHIVE_SELECT = `
  id,
  name,
  slug,
  organization_id,
  series_id,
  year,
  organization:organizations!tournaments_organization_id_fkey(
    id,
    name,
    slug,
    logo:images!leagues_logo_id_fkey(public_url)
  ),
  series:series_id(
    id,
    name,
    slug,
    logo:images!tournaments_logo_id_fkey(public_url, alt_text),
    organization:organizations!tournaments_organization_id_fkey(
      id,
      name,
      slug,
      logo:images!leagues_logo_id_fkey(public_url)
    )
  ),
  placements:tournament_placements(
    placement,
    emcee:emcees(
      id,
      stage_name,
      slug
    )
  ),
  logo:images!tournaments_logo_id_fkey(public_url, alt_text),
  poster:images!tournaments_poster_id_fkey(public_url, alt_text, caption, credit, source_url),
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

let inFlightTournamentsFetch: Promise<MappedTournament[]> | null = null;

interface RawImageRef {
  public_url?: string | null;
  alt_text?: string | null;
  caption?: string | null;
  credit?: string | null;
  source_url?: string | null;
}

interface RawOrganizationRef {
  id: string;
  name?: string | null;
  slug?: string | null;
  logo?: RawImageRef | RawImageRef[] | null;
}

interface RawSeriesRef {
  id: string;
  name?: string | null;
  slug?: string | null;
  logo?: RawImageRef | RawImageRef[] | null;
  organization?: RawOrganizationRef | RawOrganizationRef[] | null;
}

interface RawEmceeRef {
  id?: string | null;
  stage_name?: string | null;
  slug?: string | null;
}

interface RawPlacementRow {
  placement?: number | null;
  emcee?: RawEmceeRef | RawEmceeRef[] | null;
}

interface RawTournamentRow {
  id: string;
  name?: string | null;
  slug: string;
  organization_id?: string | null;
  series_id?: string | null;
  year?: number | null;
  organization?: RawOrganizationRef | RawOrganizationRef[] | null;
  series?: RawSeriesRef | RawSeriesRef[] | null;
  placements?: RawPlacementRow[] | RawPlacementRow | null;
  logo?: RawImageRef | RawImageRef[] | null;
  poster?: RawImageRef | RawImageRef[] | null;
  child_series_tournaments?: Array<{ count?: number | null }> | null;
}

interface RawYoutubeVideoStatRef {
  youtube_id?: string | null;
  view_count?: number | null;
}

interface RawTournamentBattleRow {
  tournament_id: string | null;
  battle?:
    | {
        id?: string | null;
        status?: string | null;
        view_count?: number | null;
        battle_youtube_parts?:
          | Array<{
              youtube_video?: RawYoutubeVideoStatRef | RawYoutubeVideoStatRef[] | null;
            }>
          | {
              youtube_video?: RawYoutubeVideoStatRef | RawYoutubeVideoStatRef[] | null;
            }
          | null;
      }
    | Array<{
        id?: string | null;
        status?: string | null;
        view_count?: number | null;
        battle_youtube_parts?:
          | Array<{
              youtube_video?: RawYoutubeVideoStatRef | RawYoutubeVideoStatRef[] | null;
            }>
          | {
              youtube_video?: RawYoutubeVideoStatRef | RawYoutubeVideoStatRef[] | null;
            }
          | null;
      }>
    | null;
}

interface TournamentBattleStatsEntry {
  seenBattleIds: Set<string>;
  count: number;
  uploadedCount: number;
  views: number;
}

async function fetchAllPublishedTournamentRows(
  supabase: SupabaseClient
): Promise<RawTournamentRow[]> {
  const rows: RawTournamentRow[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("tournaments")
      .select(TOURNAMENTS_ARCHIVE_SELECT)
      .eq("status", "published")
      .order("year", { ascending: false, nullsFirst: false })
      .order("name", { ascending: true })
      .range(offset, offset + SUPABASE_PAGE_SIZE - 1);

    if (error) {
      throw new Error(error.message || "Failed to fetch tournaments.");
    }

    const batch = (data || []) as RawTournamentRow[];
    rows.push(...batch);
    if (batch.length < SUPABASE_PAGE_SIZE) break;
    offset += SUPABASE_PAGE_SIZE;
  }

  return rows;
}

async function fetchPublishedBattleStatsByTournament(
  supabase: SupabaseClient
): Promise<Map<string, TournamentBattleStatsEntry>> {
  const stats = new Map<string, TournamentBattleStatsEntry>();
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("tournament_battles")
      .select(`
        tournament_id,
        battle:battles(
          id,
          status,
          view_count,
          battle_youtube_parts(
            youtube_video:youtube_video_id(
              youtube_id,
              view_count
            )
          )
        )
      `)
      .not("tournament_id", "is", null)
      .range(offset, offset + SUPABASE_PAGE_SIZE - 1);

    if (error) {
      console.error("Failed to fetch battle stats for tournaments:", error.message);
      return stats;
    }

    const batch = (data || []) as RawTournamentBattleRow[];

    for (const row of batch) {
      if (!row.tournament_id) continue;
      const battle = unwrapSingle(row.battle);
      if (!battle?.id || battle.status !== "published") continue;

      let entry = stats.get(row.tournament_id);
      if (!entry) {
        entry = {
          seenBattleIds: new Set<string>(),
          count: 0,
          uploadedCount: 0,
          views: 0,
        };
        stats.set(row.tournament_id, entry);
      }

      if (entry.seenBattleIds.has(battle.id)) continue;
      entry.seenBattleIds.add(battle.id);
      entry.count += 1;

      const ytParts = unwrapArray(battle.battle_youtube_parts);
      let hasYoutubeVideo = false;
      let youtubeViews = 0;

      for (const part of ytParts) {
        const vid = unwrapSingle(part.youtube_video);
        if (vid?.youtube_id) {
          hasYoutubeVideo = true;
        }
        if (vid?.view_count) {
          youtubeViews += Number(vid.view_count) || 0;
        }
      }

      if (hasYoutubeVideo) {
        entry.uploadedCount += 1;
      }

      const fallbackViews =
        typeof battle.view_count === "number" && battle.view_count > 0
          ? battle.view_count
          : 0;
      entry.views += youtubeViews > 0 ? youtubeViews : fallbackViews;
    }

    if (batch.length < SUPABASE_PAGE_SIZE) break;
    offset += SUPABASE_PAGE_SIZE;
  }

  return stats;
}

function extractPlacementEmcees(
  placements: RawPlacementRow[],
  rank: number
): TournamentEmceeRef[] {
  const result: TournamentEmceeRef[] = [];
  const seenIds = new Set<string>();

  for (const p of placements) {
    if (p.placement !== rank) continue;
    const emcees = unwrapArray(p.emcee);
    for (const e of emcees) {
      if (!e?.id || !e.stage_name?.trim()) continue;
      if (seenIds.has(e.id)) continue;
      seenIds.add(e.id);
      result.push({
        id: e.id,
        stageName: e.stage_name.trim(),
        slug: e.slug || null,
      });
    }
  }

  return result;
}

async function fetchTournamentsUncached(): Promise<MappedTournament[]> {
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );

  const [rawTournaments, battleStats] = await Promise.all([
    fetchAllPublishedTournamentRows(supabase),
    fetchPublishedBattleStatsByTournament(supabase),
  ]);

  // Also track series parent IDs referenced by any published child tournament
  const referencedSeriesIds = new Set<string>();
  for (const row of rawTournaments) {
    if (row.series_id) {
      referencedSeriesIds.add(row.series_id);
    }
  }

  const mapped: MappedTournament[] = [];

  for (const row of rawTournaments) {
    const childSeriesRows = Array.isArray(row.child_series_tournaments)
      ? row.child_series_tournaments
      : [];
    const isSeriesRoot =
      referencedSeriesIds.has(row.id) ||
      (childSeriesRows.length > 0 && (childSeriesRows[0]?.count ?? 0) > 0);

    const directStats = battleStats.get(row.id);
    const battlesCount = directStats?.count ?? 0;
    const uploadedBattlesCount = directStats?.uploadedCount ?? 0;
    const totalViews = directStats?.views ?? 0;

    const placementRows = unwrapArray(row.placements);
    const champions = extractPlacementEmcees(placementRows, 1);
    const runnerUps = extractPlacementEmcees(placementRows, 2);

    const yearInt =
      typeof row.year === "number" && Number.isFinite(row.year) && row.year > 0
        ? Math.trunc(row.year)
        : null;

    // Exclude abstract undated series containers (e.g. "Isabuhay", "Dos Por Dos")
    // that have no year, no battles, and no placements of their own.
    if (
      isSeriesRoot &&
      yearInt === null &&
      battlesCount === 0 &&
      champions.length === 0
    ) {
      continue;
    }

    const seriesObj = unwrapSingle(row.series);
    const seriesOrg = unwrapSingle(seriesObj?.organization);
    const directOrg = unwrapSingle(row.organization);
    const effectiveOrg = directOrg || seriesOrg || null;
    const orgLogo = unwrapSingle(effectiveOrg?.logo);

    const logoObj = unwrapSingle(row.logo);
    const seriesLogo = unwrapSingle(seriesObj?.logo);
    const posterObj = unwrapSingle(row.poster);

    const tournamentName = row.name?.trim() || "Untitled Tournament";

    const posterUrl = posterObj?.public_url?.trim() || null;
    const posterAlt = posterObj?.alt_text?.trim() || tournamentName;

    const posters: TournamentPosterItem[] = [];
    if (posterUrl) {
      posters.push({
        url: posterUrl,
        alt: posterAlt,
        caption: posterObj?.caption || tournamentName,
        credit: posterObj?.credit || null,
        sourceUrl: posterObj?.source_url || null,
        isMain: true,
      });
    }

    const logoUrl =
      logoObj?.public_url?.trim() || seriesLogo?.public_url?.trim() || null;
    const logoAlt =
      logoObj?.alt_text?.trim() ||
      seriesLogo?.alt_text?.trim() ||
      tournamentName;

    const championNames =
      champions.length > 0
        ? champions.map((c) => c.stageName).join(" & ")
        : null;
    const runnerUpNames =
      runnerUps.length > 0
        ? runnerUps.map((r) => r.stageName).join(" & ")
        : null;

    const isCompleted = champions.length > 0;

    const searchTokens = [
      tournamentName,
      yearInt ? String(yearInt) : null,
      effectiveOrg?.name,
      seriesObj?.name,
      ...champions.map((c) => c.stageName),
      ...runnerUps.map((r) => r.stageName),
    ]
      .filter((t): t is string => Boolean(t && String(t).trim()))
      .join(" ")
      .toLowerCase();

    mapped.push({
      id: row.id,
      name: tournamentName,
      slug: row.slug,
      yearInt,
      posterUrl,
      posterAlt,
      posters,
      logoUrl,
      logoAlt,
      organizationId: effectiveOrg?.id || row.organization_id || null,
      organizationName: effectiveOrg?.name?.trim() || null,
      organizationSlug: effectiveOrg?.slug || null,
      organizationLogo: orgLogo?.public_url?.trim() || null,
      seriesId: seriesObj?.id || row.series_id || null,
      seriesName: seriesObj?.name?.trim() || null,
      seriesSlug: seriesObj?.slug || null,
      champions,
      championNames,
      runnerUps,
      runnerUpNames,
      isCompleted,
      battlesCount,
      uploadedBattlesCount,
      totalViews,
      searchIndex: searchTokens,
    });
  }

  return mapped;
}

function fetchTournamentsSingleFlight(): Promise<MappedTournament[]> {
  if (!inFlightTournamentsFetch) {
    inFlightTournamentsFetch = fetchTournamentsUncached().finally(() => {
      inFlightTournamentsFetch = null;
    });
  }
  return inFlightTournamentsFetch;
}

export const getCachedTournaments = unstable_cache(
  async () => fetchTournamentsSingleFlight(),
  ["tournaments-archive-list-v1"],
  { revalidate: 3600, tags: ["tournaments", "battles"] }
);

export function extractTournamentFacets(tournaments: MappedTournament[]) {
  const currentYear = new Date().getFullYear();
  let minYear = currentYear;
  let maxYear = currentYear;
  let hasAnyYear = false;

  for (const t of tournaments) {
    const y = t.yearInt;
    if (y && !Number.isNaN(y) && y > 1980 && y <= currentYear + 5) {
      if (!hasAnyYear) {
        minYear = y;
        maxYear = y;
        hasAnyYear = true;
      } else {
        if (y < minYear) minYear = y;
        if (y > maxYear) maxYear = y;
      }
    }
  }

  const availableYears = hasAnyYear
    ? Array.from({ length: maxYear - minYear + 1 }, (_, i) =>
        String(maxYear - i)
      )
    : [];

  const availableLeagues = Array.from(
    new Set(
      tournaments
        .map((t) =>
          typeof t.organizationName === "string"
            ? t.organizationName.trim()
            : ""
        )
        .filter(Boolean)
    )
  ).sort();

  const availableSeries = Array.from(
    new Set(
      tournaments
        .map((t) =>
          typeof t.seriesName === "string" ? t.seriesName.trim() : ""
        )
        .filter(Boolean)
    )
  ).sort();

  return {
    availableYears,
    availableLeagues,
    availableSeries,
  };
}

export const getTournamentsMetadata = unstable_cache(
  async () => {
    const mappedTournaments = await getCachedTournaments();
    return extractTournamentFacets(mappedTournaments);
  },
  ["tournaments-metadata-v1"],
  { revalidate: 3600, tags: ["tournaments"] }
);

export const getFeaturedTournaments = unstable_cache(
  async () => {
    const mappedTournaments = await getCachedTournaments();
    return [...mappedTournaments]
      .sort((a, b) => {
        if (!a.yearInt && b.yearInt) return 1;
        if (a.yearInt && !b.yearInt) return -1;
        if (a.yearInt !== b.yearInt) {
          return (b.yearInt || 0) - (a.yearInt || 0);
        }
        if (a.totalViews !== b.totalViews) {
          return b.totalViews - a.totalViews;
        }
        return a.name.localeCompare(b.name);
      })
      .slice(0, 6);
  },
  ["tournaments-featured-v1"],
  { revalidate: 3600, tags: ["tournaments", "battles"] }
);
