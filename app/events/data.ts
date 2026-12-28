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

export interface MappedEvent {
  id: string;
  eventName: string;
  slug: string;
  date: string | null;
  dateMs: number;
  yearInt: number | null;
  venueName: string | null;
  city: string | null;
  country: string | null;
  posterUrl: string | null;
  posterAlt: string | null;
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
  totalViews: number;
  searchIndex: string;
}

const EVENTS_ARCHIVE_SELECT = `
  id,
  event_name,
  slug,
  date,
  year,
  venue_name,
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
    logo_image:images!events_logo_id_fkey(public_url),
    poster_image:images!events_poster_id_fkey(public_url)
  ),
  logo_image:images!events_logo_id_fkey(public_url, alt_text),
  poster_image:images!events_poster_id_fkey(public_url, alt_text),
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
}

interface RawRelatedEventRef {
  id: string;
  event_name?: string | null;
  slug?: string | null;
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

async function fetchPublishedBattleStatsByEvent(
  supabase: SupabaseClient
): Promise<Map<string, { count: number; views: number }>> {
  const stats = new Map<string, { count: number; views: number }>();
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("battles")
      .select("event_id, view_count")
      .eq("status", "published")
      .not("event_id", "is", null)
      .range(offset, offset + SUPABASE_PAGE_SIZE - 1);

    if (error) {
      console.error("Failed to fetch battle stats for events:", error.message);
      return stats;
    }

    const batch = (data || []) as Array<{
      event_id: string | null;
      view_count: number | null;
    }>;

    for (const row of batch) {
      if (!row.event_id) continue;
      const existing = stats.get(row.event_id);
      const views = typeof row.view_count === "number" ? row.view_count : 0;
      if (existing) {
        existing.count += 1;
        existing.views += views;
      } else {
        stats.set(row.event_id, { count: 1, views });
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
    const directStats = battleStats.get(row.id) || { count: 0, views: 0 };

    // Skip abstract undated series containers (e.g. "Ahon") that hold no battles themselves
    if (
      isSeriesRoot &&
      !row.date &&
      directStats.count === 0 &&
      childDays.length === 0
    ) {
      continue;
    }

    let battlesCount = directStats.count;
    let totalViews = directStats.views;
    for (const child of childDays) {
      const childStats = battleStats.get(child.id);
      if (childStats) {
        battlesCount += childStats.count;
        totalViews += childStats.views;
      }
    }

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
    const logoUrl =
      logoObj?.public_url ||
      parentLogo?.public_url ||
      seriesLogo?.public_url ||
      null;
    const logoAlt = logoObj?.alt_text || row.event_name || null;

    // For a multi-day parent event without an explicit date, inherit earliest child date
    let effectiveDate: string | null = row.date || null;
    if (!effectiveDate && childDays.length > 0) {
      const datedChildren = childDays
        .map((c) => c.date as string | null)
        .filter((d): d is string => Boolean(d))
        .sort();
      if (datedChildren.length > 0) {
        effectiveDate = datedChildren[0];
      }
    }

    const dateMs = parseDateMs(effectiveDate);
    const yearInt =
      typeof row.year === "number" && !Number.isNaN(row.year)
        ? row.year
        : dateMs > 0
          ? new Date(dateMs).getUTCFullYear()
          : null;

    const searchTokens = [
      row.event_name,
      row.venue_name,
      row.city,
      row.country,
      seriesObj?.event_name,
      parentObj?.event_name,
      ...organizationNames,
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
      yearInt,
      venueName: row.venue_name || null,
      city: row.city || null,
      country: row.country || null,
      posterUrl,
      posterAlt,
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
      totalViews,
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
  ["events-archive-list-v1"],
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
  ["events-featured-v2"],
  { revalidate: 3600, tags: ["events", "battles"] }
);
