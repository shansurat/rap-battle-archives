import { unstable_cache } from "next/cache";
import {
  createClient as createSupabaseClient,
  type SupabaseClient,
} from "@supabase/supabase-js";
import {
  resolveEventOrganizers,
  type EventWithOrganizationsShape,
} from "@/lib/utils/event-organizers";

export const SUPABASE_PAGE_SIZE = 1000;

export interface EventOrganizerRef {
  id: string;
  name: string;
  slug: string | null;
  logo: string | null;
}

export interface EventTournamentRef {
  id: string;
  name: string;
  slug: string | null;
  logo: string | null;
}

export interface EventPosterItem {
  url: string;
  alt: string;
  caption?: string | null;
  credit?: string | null;
  sourceUrl?: string | null;
  isMain?: boolean;
}

export interface MappedEvent {
  id: string;
  eventName: string;
  slug: string;
  date: string | null;
  dateMs: number;
  endDate: string | null;
  endDateMs: number;
  eventDates: string[];
  yearInt: number | null;
  venueName: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  posterUrl: string | null;
  posterAlt: string | null;
  posters: EventPosterItem[];
  logoUrl: string | null;
  logoAlt: string | null;
  organizations: EventOrganizerRef[];
  organizationNames: string[];
  organizationName: string | null;
  organizationSlug: string | null;
  organizationLogo: string | null;
  seriesId: string | null;
  seriesName: string | null;
  seriesSlug: string | null;
  parentEventId: string | null;
  parentEventName: string | null;
  parentEventSlug: string | null;
  isSubEvent: boolean;
  childDaysCount: number;
  battlesCount: number;
  uploadedBattlesCount: number;
  totalViews: number;
  hasTournament: boolean;
  tournamentBattlesCount: number;
  tournaments: EventTournamentRef[];
  searchIndex: string;
}

const EVENTS_ARCHIVE_SELECT = `
  id,
  event_name,
  slug,
  date,
  year,
  venue_name,
  address,
  city,
  country,
  series_id,
  parent_event_id,
  organization:organizations!events_organization_id_fkey(
    id,
    name,
    slug,
    logo_image:logo_id(public_url)
  ),
  event_organizations(
    organization_id,
    is_primary,
    sort_order,
    organization:organizations(
      id,
      name,
      slug,
      logo_image:logo_id(public_url)
    )
  ),
  series:series_id(
    id,
    event_name,
    slug,
    logo_image:images!events_logo_id_fkey(public_url)
  ),
  parent_event:parent_event_id(
    id,
    event_name,
    slug,
    venue_name,
    address,
    city,
    country,
    logo_image:images!events_logo_id_fkey(public_url),
    poster_image:images!events_poster_id_fkey(public_url, alt_text, caption, credit, source_url)
  ),
  logo_image:images!events_logo_id_fkey(public_url, alt_text),
  poster_image:images!events_poster_id_fkey(public_url, alt_text, caption, credit, source_url),
  child_series_events:events!series_id(count)
`;

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] || null : value;
}

function parseDateMs(dateString: string | null | undefined): number {
  if (!dateString) return 0;
  const normalized =
    typeof dateString === "string" ? dateString.replace(" ", "T") : dateString;
  const ts = new Date(normalized).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

let inFlightEventsFetch: Promise<MappedEvent[]> | null = null;

interface RawImageRef {
  public_url?: string | null;
  alt_text?: string | null;
  caption?: string | null;
  credit?: string | null;
  source_url?: string | null;
}

interface RawRelatedEventRef {
  id: string;
  event_name?: string | null;
  slug?: string | null;
  venue_name?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  logo_image?: RawImageRef | RawImageRef[] | null;
  poster_image?: RawImageRef | RawImageRef[] | null;
}

interface RawEventRow extends EventWithOrganizationsShape {
  id: string;
  event_name?: string | null;
  slug: string;
  date?: string | null;
  year?: number | null;
  venue_name?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  series_id?: string | null;
  parent_event_id?: string | null;
  series?: RawRelatedEventRef | RawRelatedEventRef[] | null;
  parent_event?: RawRelatedEventRef | RawRelatedEventRef[] | null;
  logo_image?: RawImageRef | RawImageRef[] | null;
  poster_image?: RawImageRef | RawImageRef[] | null;
  child_series_events?: Array<{ count?: number | null }> | null;
}

async function fetchAllPublishedEventRows(
  supabase: SupabaseClient
): Promise<RawEventRow[]> {
  const rows: RawEventRow[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("events")
      .select(EVENTS_ARCHIVE_SELECT)
      .eq("status", "published")
      .order("date", { ascending: false, nullsFirst: false })
      .order("event_name", { ascending: true })
      .range(offset, offset + SUPABASE_PAGE_SIZE - 1);

    if (error) {
      throw new Error(error.message || "Failed to fetch events.");
    }

    const batch = (data || []) as RawEventRow[];
    rows.push(...batch);
    if (batch.length < SUPABASE_PAGE_SIZE) break;
    offset += SUPABASE_PAGE_SIZE;
  }

  return rows;
}

interface RawTournamentRef {
  id?: string | null;
  name?: string | null;
  slug?: string | null;
  logo?: RawImageRef | RawImageRef[] | null;
}

interface RawYoutubeVideoStatRef {
  youtube_id?: string | null;
  view_count?: number | null;
}

interface RawBattleStatRow {
  event_id: string | null;
  view_count: number | null;
  battle_youtube_parts?:
    | Array<{ youtube_video?: RawYoutubeVideoStatRef | RawYoutubeVideoStatRef[] | null }>
    | { youtube_video?: RawYoutubeVideoStatRef | RawYoutubeVideoStatRef[] | null }
    | null;
  tournament_battles?:
    | Array<{ tournament?: RawTournamentRef | RawTournamentRef[] | null }>
    | { tournament?: RawTournamentRef | RawTournamentRef[] | null }
    | null;
}

interface EventBattleStatsEntry {
  count: number;
  uploadedCount: number;
  views: number;
  tournamentBattlesCount: number;
  tournaments: Map<string, EventTournamentRef>;
}

async function fetchPublishedBattleStatsByEvent(
  supabase: SupabaseClient
): Promise<Map<string, EventBattleStatsEntry>> {
  const stats = new Map<string, EventBattleStatsEntry>();
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("battles")
      .select(`
        event_id,
        view_count,
        battle_youtube_parts(
          youtube_video:youtube_video_id(
            youtube_id,
            view_count
          )
        ),
        tournament_battles(
          tournament:tournaments(
            id,
            name,
            slug,
            logo:logo_id(public_url)
          )
        )
      `)
      .eq("status", "published")
      .not("event_id", "is", null)
      .range(offset, offset + SUPABASE_PAGE_SIZE - 1);

    if (error) {
      console.error("Failed to fetch battle stats for events:", error.message);
      return stats;
    }

    const batch = (data || []) as RawBattleStatRow[];

    for (const row of batch) {
      if (!row.event_id) continue;
      let entry = stats.get(row.event_id);
      if (!entry) {
        entry = {
          count: 0,
          uploadedCount: 0,
          views: 0,
          tournamentBattlesCount: 0,
          tournaments: new Map<string, EventTournamentRef>(),
        };
        stats.set(row.event_id, entry);
      }

      entry.count += 1;

      const ytParts = Array.isArray(row.battle_youtube_parts)
        ? row.battle_youtube_parts
        : row.battle_youtube_parts
          ? [row.battle_youtube_parts]
          : [];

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
        typeof row.view_count === "number" && row.view_count > 0
          ? row.view_count
          : 0;
      entry.views += youtubeViews > 0 ? youtubeViews : fallbackViews;

      const tbRows = Array.isArray(row.tournament_battles)
        ? row.tournament_battles
        : row.tournament_battles
          ? [row.tournament_battles]
          : [];

      if (tbRows.length > 0) {
        entry.tournamentBattlesCount += 1;
        for (const tb of tbRows) {
          const t = unwrapSingle(tb.tournament);
          if (!t?.id || !t.name) continue;
          if (!entry.tournaments.has(t.id)) {
            const logoObj = unwrapSingle(t.logo);
            entry.tournaments.set(t.id, {
              id: t.id,
              name: t.name,
              slug: t.slug || null,
              logo: logoObj?.public_url || null,
            });
          }
        }
      }
    }

    if (batch.length < SUPABASE_PAGE_SIZE) break;
    offset += SUPABASE_PAGE_SIZE;
  }

  return stats;
}

async function fetchEventsUncached(): Promise<MappedEvent[]> {
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );

  const [rawEvents, battleStats] = await Promise.all([
    fetchAllPublishedEventRows(supabase),
    fetchPublishedBattleStatsByEvent(supabase),
  ]);

  // Track child days per parent event so multi-day parents aggregate child battles/views cleanly
  const childrenByParent = new Map<string, RawEventRow[]>();
  for (const row of rawEvents) {
    if (row.parent_event_id) {
      const list = childrenByParent.get(row.parent_event_id) || [];
      list.push(row);
      childrenByParent.set(row.parent_event_id, list);
    }
  }

  const mapped: MappedEvent[] = [];

  for (const row of rawEvents) {
    const childSeriesRows = Array.isArray(row.child_series_events)
      ? row.child_series_events
      : [];
    const isSeriesRoot =
      childSeriesRows.length > 0 && (childSeriesRows[0]?.count ?? 0) > 0;

    const childDays = childrenByParent.get(row.id) || [];
    const directStats = battleStats.get(row.id);

    // Skip abstract undated series containers (e.g. "Ahon") that hold no battles themselves
    if (
      isSeriesRoot &&
      !row.date &&
      (directStats?.count ?? 0) === 0 &&
      childDays.length === 0
    ) {
      continue;
    }

    let battlesCount = directStats?.count ?? 0;
    let uploadedBattlesCount = directStats?.uploadedCount ?? 0;
    let totalViews = directStats?.views ?? 0;
    let tournamentBattlesCount = directStats?.tournamentBattlesCount ?? 0;
    const tournamentMap = new Map<string, EventTournamentRef>(
      directStats ? Array.from(directStats.tournaments.entries()) : []
    );

    for (const child of childDays) {
      const childStats = battleStats.get(child.id);
      if (childStats) {
        battlesCount += childStats.count;
        uploadedBattlesCount += childStats.uploadedCount;
        totalViews += childStats.views;
        tournamentBattlesCount += childStats.tournamentBattlesCount;
        for (const [tId, tRef] of childStats.tournaments.entries()) {
          if (!tournamentMap.has(tId)) {
            tournamentMap.set(tId, tRef);
          }
        }
      }
    }

    const tournaments = Array.from(tournamentMap.values());
    const hasTournament = tournamentBattlesCount > 0 || tournaments.length > 0;

    const resolvedOrgs = resolveEventOrganizers(row);
    const organizations: EventOrganizerRef[] = resolvedOrgs.map((org) => ({
      id: org.id,
      name: org.name,
      slug: org.slug,
      logo: org.logoUrl,
    }));
    const organizationNames = organizations.map((o) => o.name);
    const primaryOrg = organizations[0] || null;

    const seriesObj = unwrapSingle(row.series);
    const seriesLogo = unwrapSingle(seriesObj?.logo_image);

    const parentObj = unwrapSingle(row.parent_event);
    const parentLogo = unwrapSingle(parentObj?.logo_image);
    const parentPoster = unwrapSingle(parentObj?.poster_image);

    const logoObj = unwrapSingle(row.logo_image);
    const posterObj = unwrapSingle(row.poster_image);

    const posterUrl = posterObj?.public_url || parentPoster?.public_url || null;
    const posterAlt = posterObj?.alt_text || row.event_name || null;

    // Collect the event's main poster plus any distinct multi-day child posters for the lightbox
    const posters: EventPosterItem[] = [];
    const seenPosterUrls = new Set<string>();
    const pushPoster = (
      img: RawImageRef | null | undefined,
      fallbackLabel: string,
      isMain = false
    ) => {
      const url = img?.public_url?.trim();
      if (!url || seenPosterUrls.has(url)) return;
      seenPosterUrls.add(url);
      posters.push({
        url,
        alt: img?.alt_text || fallbackLabel,
        caption: img?.caption || fallbackLabel,
        credit: img?.credit || null,
        sourceUrl: img?.source_url || null,
        isMain,
      });
    };

    const eventLabel = row.event_name || "Untitled Event";
    if (posterObj?.public_url) {
      pushPoster(posterObj, eventLabel, true);
    } else if (parentPoster?.public_url) {
      pushPoster(parentPoster, parentObj?.event_name || eventLabel, true);
    }

    if (childDays.length > 0) {
      const sortedChildren = [...childDays].sort(
        (a, b) =>
          parseDateMs(a.date) - parseDateMs(b.date) ||
          (a.event_name || "").localeCompare(b.event_name || "")
      );
      for (const child of sortedChildren) {
        const childPoster = unwrapSingle(child.poster_image);
        pushPoster(
          childPoster,
          child.event_name || eventLabel,
          posters.length === 0
        );
      }
    }

    const logoUrl =
      logoObj?.public_url ||
      parentLogo?.public_url ||
      seriesLogo?.public_url ||
      null;
    const logoAlt = logoObj?.alt_text || row.event_name || null;

    // Collect all distinct UTC calendar dates across the event and any multi-day child events
    const seenDateKeys = new Set<string>();
    const eventDates: string[] = [];
    const sortedCandidates = [row.date, ...childDays.map((c) => c.date)]
      .filter((d): d is string => Boolean(d && parseDateMs(d) > 0))
      .sort((a, b) => parseDateMs(a) - parseDateMs(b));

    for (const d of sortedCandidates) {
      const dayKey = new Date(parseDateMs(d)).toISOString().slice(0, 10);
      if (seenDateKeys.has(dayKey)) continue;
      seenDateKeys.add(dayKey);
      eventDates.push(dayKey);
    }

    const effectiveDate: string | null = eventDates[0] || row.date || null;
    const endDate: string | null =
      eventDates.length > 1 ? eventDates[eventDates.length - 1] : null;

    const dateMs = parseDateMs(effectiveDate);
    const endDateMs = endDate ? parseDateMs(endDate) : dateMs;
    const yearInt =
      typeof row.year === "number" && !Number.isNaN(row.year)
        ? row.year
        : dateMs > 0
          ? new Date(dateMs).getUTCFullYear()
          : null;

    const venueName =
      row.venue_name ||
      parentObj?.venue_name ||
      childDays.find((c) => c.venue_name)?.venue_name ||
      null;
    const address =
      row.address ||
      parentObj?.address ||
      childDays.find((c) => c.address)?.address ||
      null;
    const city =
      row.city ||
      parentObj?.city ||
      childDays.find((c) => c.city)?.city ||
      null;
    const country =
      row.country ||
      parentObj?.country ||
      childDays.find((c) => c.country)?.country ||
      null;

    const searchTokens = [
      row.event_name,
      venueName,
      address,
      city,
      country,
      seriesObj?.event_name,
      parentObj?.event_name,
      ...organizationNames,
      ...tournaments.map((t) => t.name),
      yearInt ? String(yearInt) : null,
    ]
      .filter((t): t is string => Boolean(t && String(t).trim()))
      .join(" ")
      .toLowerCase();

    mapped.push({
      id: row.id,
      eventName: row.event_name || "Untitled Event",
      slug: row.slug,
      date: effectiveDate,
      dateMs,
      endDate,
      endDateMs,
      eventDates,
      yearInt,
      venueName,
      address,
      city,
      country,
      posterUrl,
      posterAlt,
      posters,
      logoUrl,
      logoAlt,
      organizations,
      organizationNames,
      organizationName: primaryOrg?.name || null,
      organizationSlug: primaryOrg?.slug || null,
      organizationLogo: primaryOrg?.logo || null,
      seriesId: seriesObj?.id || row.series_id || null,
      seriesName: seriesObj?.event_name || null,
      seriesSlug: seriesObj?.slug || null,
      parentEventId: parentObj?.id || row.parent_event_id || null,
      parentEventName: parentObj?.event_name || null,
      parentEventSlug: parentObj?.slug || null,
      isSubEvent: Boolean(row.parent_event_id),
      childDaysCount: childDays.length,
      battlesCount,
      uploadedBattlesCount,
      totalViews,
      hasTournament,
      tournamentBattlesCount,
      tournaments,
      searchIndex: searchTokens,
    });
  }

  return mapped;
}

function fetchEventsSingleFlight(): Promise<MappedEvent[]> {
  if (!inFlightEventsFetch) {
    inFlightEventsFetch = fetchEventsUncached().finally(() => {
      inFlightEventsFetch = null;
    });
  }
  return inFlightEventsFetch;
}

export const getCachedEvents = unstable_cache(
  async () => fetchEventsSingleFlight(),
  ["events-archive-list-v6"],
  { revalidate: 3600, tags: ["events", "battles"] }
);

export function extractEventFacets(events: MappedEvent[]) {
  const currentYear = new Date().getFullYear();
  let minYear = currentYear;
  let maxYear = currentYear;

  for (const e of events) {
    const y = e.yearInt;
    if (y && !Number.isNaN(y) && y > 1980 && y <= currentYear + 5) {
      if (y < minYear) minYear = y;
      if (y > maxYear) maxYear = y;
    }
  }

  const availableYears = Array.from(
    { length: maxYear - minYear + 1 },
    (_, i) => String(maxYear - i)
  );

  const availableLeagues = Array.from(
    new Set(
      events.flatMap((e) =>
        e.organizationNames.length > 0
          ? e.organizationNames
          : e.organizationName
            ? [e.organizationName]
            : []
      )
    )
  ).sort();

  const availableCities = Array.from(
    new Set(
      events
        .map((e) => (typeof e.city === "string" ? e.city.trim() : ""))
        .filter(Boolean)
    )
  ).sort();

  const availableSeries = Array.from(
    new Set(
      events
        .map((e) => (typeof e.seriesName === "string" ? e.seriesName.trim() : ""))
        .filter(Boolean)
    )
  ).sort();

  return {
    availableYears,
    availableLeagues,
    availableCities,
    availableSeries,
  };
}

export const getEventsMetadata = unstable_cache(
  async () => {
    const mappedEvents = await getCachedEvents();
    return extractEventFacets(mappedEvents);
  },
  ["events-metadata-v1"],
  { revalidate: 3600, tags: ["events"] }
);

export const getFeaturedEvents = unstable_cache(
  async () => {
    const mappedEvents = await getCachedEvents();
    const topLevelEvents = mappedEvents.filter((e) => !e.isSubEvent);
    const pool = topLevelEvents.length > 0 ? topLevelEvents : mappedEvents;
    const nowMs = Date.now();

    const pastOrToday = pool
      .filter((e) => e.dateMs > 0 && e.dateMs <= nowMs)
      .sort((a, b) => b.dateMs - a.dateMs || a.eventName.localeCompare(b.eventName));

    if (pastOrToday.length >= 6) {
      return pastOrToday.slice(0, 6);
    }

    return [...pool]
      .sort((a, b) => b.dateMs - a.dateMs || a.eventName.localeCompare(b.eventName))
      .slice(0, 6);
  },
  ["events-featured-v7"],
  { revalidate: 3600, tags: ["events", "battles"] }
);
