import type { MappedLeague } from "./data";

export type LeagueSortBy =
  | "battles"
  | "events"
  | "views"
  | "subscribers"
  | "tournaments"
  | "established"
  | "name";

export type LeagueEstablishedEra = "2020s" | "2010s" | "2000s" | "Pre-2000";

export const LEAGUE_ERA_OPTIONS: readonly LeagueEstablishedEra[] = [
  "2020s",
  "2010s",
  "2000s",
  "Pre-2000",
] as const;

const ORGANIZATION_TYPE_LABELS: Record<string, string> = {
  league: "League",
  media_production: "Media Production",
  promoter: "Promoter",
  community: "Community",
  platform: "Platform",
};

const OPERATING_STATUS_LABELS: Record<string, string> = {
  active: "Active",
  hiatus: "Hiatus",
  defunct: "Defunct",
  unknown: "Unknown",
};

export interface FilterLeaguesOptions {
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  country?: string;
  status?: string;
  type?: string;
  era?: string;
  inactive?: string;
  nonLeague?: string;
  empty?: string;
  logoless?: string;
}

export function normalizeLeagueSortBy(raw: string | undefined): LeagueSortBy {
  if (
    raw === "battles" ||
    raw === "events" ||
    raw === "views" ||
    raw === "subscribers" ||
    raw === "tournaments" ||
    raw === "established" ||
    raw === "name"
  ) {
    return raw;
  }
  return "battles";
}

export function formatOrganizationTypeLabel(
  type: string | null | undefined
): string {
  if (!type) return "Organization";
  const normalized = type.trim().toLowerCase();
  if (ORGANIZATION_TYPE_LABELS[normalized]) {
    return ORGANIZATION_TYPE_LABELS[normalized];
  }
  return normalized
    .split(/[_-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatOperatingStatusLabel(
  status: string | null | undefined
): string {
  if (!status) return "Unknown";
  const normalized = status.trim().toLowerCase();
  return OPERATING_STATUS_LABELS[normalized] ?? "Unknown";
}

export function isInactiveLeague(
  league: Pick<MappedLeague, "operatingStatus">
): boolean {
  return (
    league.operatingStatus === "hiatus" || league.operatingStatus === "defunct"
  );
}

export function getEstablishedEra(
  year: number | null | undefined
): LeagueEstablishedEra | null {
  if (typeof year !== "number" || !Number.isFinite(year) || year <= 0) {
    return null;
  }
  if (year >= 2020) return "2020s";
  if (year >= 2010) return "2010s";
  if (year >= 2000) return "2000s";
  return "Pre-2000";
}

export function filterAndSortLeagues(
  leagues: MappedLeague[],
  {
    searchQuery = "",
    sortBy = "battles",
    sortOrder = "desc",
    country = "any",
    status = "any",
    type = "any",
    era = "any",
    inactive = "show",
    nonLeague = "show",
    empty = "show",
    logoless = "show",
  }: FilterLeaguesOptions
): MappedLeague[] {
  const normalizedSort = normalizeLeagueSortBy(sortBy);
  const query = searchQuery.trim().toLowerCase();
  const normalizedCountry = country.trim().toLowerCase();
  const normalizedStatus = status.trim().toLowerCase();
  const normalizedType = type.trim().toLowerCase();
  const normalizedEra = era.trim();

  const filtered = leagues.filter((league) => {
    if (query) {
      const index =
        league.searchIndex ||
        [
          league.name,
          ...(league.aliases || []),
          league.founder,
          league.country,
          league.yearEstablished ? String(league.yearEstablished) : "",
          formatOrganizationTypeLabel(league.organizationType),
          formatOperatingStatusLabel(league.operatingStatus),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

      if (!index.includes(query)) return false;
    }

    if (country && country !== "any") {
      if ((league.country || "").trim().toLowerCase() !== normalizedCountry) {
        return false;
      }
    }

    if (status && status !== "any") {
      if (
        (league.operatingStatus || "unknown").trim().toLowerCase() !==
        normalizedStatus
      ) {
        return false;
      }
    }

    if (type && type !== "any") {
      if (
        (league.organizationType || "").trim().toLowerCase() !== normalizedType
      ) {
        return false;
      }
    }

    if (era && era !== "any") {
      if (getEstablishedEra(league.yearEstablished) !== normalizedEra) {
        return false;
      }
    }

    if (inactive === "hide" && isInactiveLeague(league)) {
      return false;
    }

    if (nonLeague === "hide" && league.organizationType !== "league") {
      return false;
    }

    if (empty === "hide" && (league.battlesCount || 0) === 0) {
      return false;
    }

    if (logoless === "hide" && !league.logoUrl) {
      return false;
    }

    return true;
  });

  const dir = sortOrder === "asc" ? 1 : -1;

  filtered.sort((a, b) => {
    const compareNames = () => (a.name || "").localeCompare(b.name || "");

    if (normalizedSort === "name") {
      return compareNames() * dir;
    }

    if (normalizedSort === "established") {
      const aYear = a.yearEstablished ?? null;
      const bYear = b.yearEstablished ?? null;
      if (aYear === null && bYear === null) {
        if (b.battlesCount !== a.battlesCount) {
          return b.battlesCount - a.battlesCount;
        }
        return compareNames();
      }
      if (aYear === null) return 1;
      if (bYear === null) return -1;
      if (aYear !== bYear) return (aYear - bYear) * dir;
      if (b.battlesCount !== a.battlesCount) {
        return b.battlesCount - a.battlesCount;
      }
      return compareNames();
    }

    if (normalizedSort === "events") {
      if (a.eventsCount !== b.eventsCount) {
        return (a.eventsCount - b.eventsCount) * dir;
      }
      if (b.battlesCount !== a.battlesCount) {
        return b.battlesCount - a.battlesCount;
      }
      return compareNames();
    }

    if (normalizedSort === "views") {
      if (a.totalViews !== b.totalViews) {
        return (a.totalViews - b.totalViews) * dir;
      }
      if (b.battlesCount !== a.battlesCount) {
        return b.battlesCount - a.battlesCount;
      }
      return compareNames();
    }

    if (normalizedSort === "subscribers") {
      if (a.subscriberCount !== b.subscriberCount) {
        return (a.subscriberCount - b.subscriberCount) * dir;
      }
      if (b.totalViews !== a.totalViews) {
        return b.totalViews - a.totalViews;
      }
      return compareNames();
    }

    if (normalizedSort === "tournaments") {
      if (a.tournamentsCount !== b.tournamentsCount) {
        return (a.tournamentsCount - b.tournamentsCount) * dir;
      }
      if (b.battlesCount !== a.battlesCount) {
        return b.battlesCount - a.battlesCount;
      }
      return compareNames();
    }

    // Default: battles
    if (a.battlesCount !== b.battlesCount) {
      return (a.battlesCount - b.battlesCount) * dir;
    }
    if (b.totalViews !== a.totalViews) {
      return b.totalViews - a.totalViews;
    }
    if (b.eventsCount !== a.eventsCount) {
      return b.eventsCount - a.eventsCount;
    }
    return compareNames();
  });

  return filtered;
}
