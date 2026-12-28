export const BATTLES_VIEW_COOKIE = "battles.viewMode";
export const EMCEES_VIEW_COOKIE = "emcees.viewMode";
export const EVENTS_VIEW_COOKIE = "events.viewMode";
export const TOURNAMENTS_VIEW_COOKIE = "tournaments.viewMode";
export const LEAGUES_VIEW_COOKIE = "leagues.viewMode";

export type BattleViewModeValue = "poster" | "poster-grid" | "compact" | "grid";
export type EmceeViewModeValue = "compact" | "standard";
export type EventViewModeValue = "poster" | "poster-grid" | "compact";
export type TournamentViewModeValue = "grid" | "compact";
export type LeagueViewModeValue = "grid" | "compact";

export function parseBattleViewMode(
  raw: string | null | undefined
): BattleViewModeValue | undefined {
  if (
    raw === "poster" ||
    raw === "poster-grid" ||
    raw === "compact" ||
    raw === "grid"
  ) {
    return raw;
  }
  if (raw === "standard") {
    return "grid";
  }
  return undefined;
}

export function parseEmceeViewMode(
  raw: string | null | undefined
): EmceeViewModeValue | undefined {
  if (raw === "compact" || raw === "standard") {
    return raw;
  }
  return undefined;
}

export function parseEventViewMode(
  raw: string | null | undefined
): EventViewModeValue | undefined {
  if (raw === "poster" || raw === "poster-grid" || raw === "compact") {
    return raw;
  }
  if (raw === "grid") {
    return "compact";
  }
  return undefined;
}

export function parseTournamentViewMode(
  raw: string | null | undefined
): TournamentViewModeValue | undefined {
  if (raw === "grid" || raw === "compact") {
    return raw;
  }
  if (raw === "poster" || raw === "poster-grid") {
    return "grid";
  }
  return undefined;
}

export function parseLeagueViewMode(
  raw: string | null | undefined
): LeagueViewModeValue | undefined {
  if (raw === "grid" || raw === "compact") {
    return raw;
  }
  if (raw === "standard" || raw === "poster" || raw === "poster-grid") {
    return "grid";
  }
  return undefined;
}

export function writeViewModeCookie(name: string, value: string): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    // Ignore cookie write failures
  }
}
