import type { MappedEvent } from "./data";

export type EventSortBy = "date" | "name" | "battles" | "views";

export interface EventFilterOptions {
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  year?: string;
  league?: string;
  city?: string;
  series?: string;
  upcoming?: string;
  empty?: string;
  posterless?: string;
  subEvents?: string;
  nowMs?: number;
}

function matchesSearch(event: MappedEvent, query: string): boolean {
  if (event.searchIndex) {
    return event.searchIndex.includes(query);
  }
  const fallback = [
    event.eventName,
    event.venueName,
    event.city,
    event.country,
    event.seriesName,
    event.parentEventName,
    ...(event.organizationNames || []),
    event.organizationName,
    event.yearInt ? String(event.yearInt) : null,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return fallback.includes(query);
}

export function normalizeEventSortBy(raw?: string | null): EventSortBy {
  if (raw === "name" || raw === "battles" || raw === "views") {
    return raw;
  }
  return "date";
}

export function filterAndSortEvents(
  events: readonly MappedEvent[],
  {
    searchQuery = "",
    sortBy = "date",
    sortOrder = "desc",
    year = "any",
    league = "any",
    city = "any",
    series = "any",
    upcoming = "show",
    empty = "show",
    posterless = "show",
    subEvents = "hide",
    nowMs = Date.now(),
  }: EventFilterOptions = {}
): MappedEvent[] {
  let filtered = [...events];

  const q = searchQuery.toLowerCase().trim();
  if (q) {
    filtered = filtered.filter((e) => matchesSearch(e, q));
  }

  if (year && year !== "any") {
    if (year === "upcoming") {
      filtered = filtered.filter((e) => (e.endDateMs || e.dateMs) > nowMs);
    } else {
      const targetYear = parseInt(year, 10);
      if (!Number.isNaN(targetYear)) {
        filtered = filtered.filter((e) => e.yearInt === targetYear);
      }
    }
  }

  if (league && league !== "any") {
    filtered = filtered.filter((e) =>
      Array.isArray(e.organizationNames) && e.organizationNames.length > 0
        ? e.organizationNames.includes(league)
        : e.organizationName === league
    );
  }

  if (city && city !== "any") {
    const normalizedCity = city.trim().toLowerCase();
    filtered = filtered.filter(
      (e) => (e.city || "").trim().toLowerCase() === normalizedCity
    );
  }

  if (series && series !== "any") {
    filtered = filtered.filter((e) => e.seriesName === series);
  }

  if (upcoming === "hide") {
    filtered = filtered.filter((e) => !((e.endDateMs || e.dateMs) > nowMs));
  }

  if (empty === "hide") {
    filtered = filtered.filter((e) => (e.battlesCount || 0) > 0);
  }

  if (posterless === "hide") {
    filtered = filtered.filter((e) => Boolean(e.posterUrl));
  }

  if (subEvents === "hide") {
    filtered = filtered.filter((e) => !e.isSubEvent);
  }

  const normalizedSort = normalizeEventSortBy(sortBy);
  const dir = sortOrder === "asc" ? 1 : -1;

  filtered.sort((a, b) => {
    if (normalizedSort === "name") {
      return dir * a.eventName.localeCompare(b.eventName);
    }

    if (normalizedSort === "battles") {
      const diff = (a.battlesCount || 0) - (b.battlesCount || 0);
      if (diff !== 0) return dir * diff;
      return b.dateMs - a.dateMs || a.eventName.localeCompare(b.eventName);
    }

    if (normalizedSort === "views") {
      const diff = (a.totalViews || 0) - (b.totalViews || 0);
      if (diff !== 0) return dir * diff;
      return b.dateMs - a.dateMs || a.eventName.localeCompare(b.eventName);
    }

    // Default: Event Date (undated events always sink to the bottom)
    if (!a.dateMs && b.dateMs) return 1;
    if (a.dateMs && !b.dateMs) return -1;
    if (!a.dateMs && !b.dateMs) {
      return a.eventName.localeCompare(b.eventName);
    }
    if (a.dateMs === b.dateMs) {
      return a.eventName.localeCompare(b.eventName);
    }
    return dir * (a.dateMs - b.dateMs);
  });

  return filtered;
}
