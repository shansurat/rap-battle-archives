export const BATTLES_VIEW_COOKIE = "battles.viewMode";
export const EMCEES_VIEW_COOKIE = "emcees.viewMode";

export type BattleViewModeValue = "poster" | "poster-grid" | "compact" | "grid";
export type EmceeViewModeValue = "compact" | "standard";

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

export function writeViewModeCookie(name: string, value: string): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    // Ignore cookie write failures
  }
}
