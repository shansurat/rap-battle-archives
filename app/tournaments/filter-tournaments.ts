import type { MappedTournament } from "./data";

export type TournamentSortBy = "year" | "name" | "battles" | "views";

export interface TournamentFilterOptions {
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  year?: string;
  league?: string;
  series?: string;
  ongoing?: string;
  completed?: string;
  empty?: string;
  posterless?: string;
  currentYear?: number;
}

export function isOngoingTournament(
  tournament: Pick<MappedTournament, "isCompleted" | "yearInt">,
  currentYear: number = new Date().getFullYear()
): boolean {
  return (
    !tournament.isCompleted &&
    tournament.yearInt !== null &&
    tournament.yearInt >= currentYear
  );
}

function matchesSearch(tournament: MappedTournament, query: string): boolean {
  if (tournament.searchIndex) {
    return tournament.searchIndex.includes(query);
  }
  const fallback = [
    tournament.name,
    tournament.yearInt ? String(tournament.yearInt) : null,
    tournament.organizationName,
    tournament.seriesName,
    tournament.championNames,
    tournament.runnerUpNames,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return fallback.includes(query);
}

export function normalizeTournamentSortBy(
  raw?: string | null
): TournamentSortBy {
  if (raw === "name" || raw === "battles" || raw === "views") {
    return raw;
  }
  return "year";
}

export function filterAndSortTournaments(
  tournaments: readonly MappedTournament[],
  {
    searchQuery = "",
    sortBy = "year",
    sortOrder = "desc",
    year = "any",
    league = "any",
    series = "any",
    ongoing = "show",
    completed = "show",
    empty = "show",
    posterless = "show",
    currentYear = new Date().getFullYear(),
  }: TournamentFilterOptions = {}
): MappedTournament[] {
  let filtered = [...tournaments];

  const q = searchQuery.toLowerCase().trim();
  if (q) {
    filtered = filtered.filter((t) => matchesSearch(t, q));
  }

  if (year && year !== "any") {
    if (year === "ongoing") {
      filtered = filtered.filter((t) => isOngoingTournament(t, currentYear));
    } else {
      const targetYear = parseInt(year, 10);
      if (!Number.isNaN(targetYear)) {
        filtered = filtered.filter((t) => t.yearInt === targetYear);
      }
    }
  }

  if (league && league !== "any") {
    filtered = filtered.filter((t) => t.organizationName === league);
  }

  if (series && series !== "any") {
    filtered = filtered.filter((t) => t.seriesName === series);
  }

  if (ongoing === "hide") {
    filtered = filtered.filter((t) => !isOngoingTournament(t, currentYear));
  }

  if (completed === "hide") {
    filtered = filtered.filter((t) => !t.isCompleted);
  }

  if (empty === "hide") {
    filtered = filtered.filter((t) => (t.battlesCount || 0) > 0);
  }

  if (posterless === "hide") {
    filtered = filtered.filter((t) => Boolean(t.posterUrl));
  }

  const normalizedSort = normalizeTournamentSortBy(sortBy);
  const dir = sortOrder === "asc" ? 1 : -1;

  filtered.sort((a, b) => {
    if (normalizedSort === "name") {
      return dir * a.name.localeCompare(b.name);
    }

    if (normalizedSort === "battles") {
      const diff = (a.battlesCount || 0) - (b.battlesCount || 0);
      if (diff !== 0) return dir * diff;
      const yearDiff = (b.yearInt || 0) - (a.yearInt || 0);
      if (yearDiff !== 0) return yearDiff;
      return a.name.localeCompare(b.name);
    }

    if (normalizedSort === "views") {
      const diff = (a.totalViews || 0) - (b.totalViews || 0);
      if (diff !== 0) return dir * diff;
      const yearDiff = (b.yearInt || 0) - (a.yearInt || 0);
      if (yearDiff !== 0) return yearDiff;
      return a.name.localeCompare(b.name);
    }

    // Default: Year (un-yeared tournaments always sink to the bottom)
    if (!a.yearInt && b.yearInt) return 1;
    if (a.yearInt && !b.yearInt) return -1;
    if (!a.yearInt && !b.yearInt) {
      return a.name.localeCompare(b.name);
    }
    if (a.yearInt === b.yearInt) {
      return a.name.localeCompare(b.name);
    }
    return dir * ((a.yearInt || 0) - (b.yearInt || 0));
  });

  return filtered;
}
