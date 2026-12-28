/**
 * Normalization helpers, declarative alias overrides, and verified non-battler
 * guest judge allowlist for mapping FlipTop spreadsheet records to Bersus.
 */

export function normalizeLooseName(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function normalizeTightName(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Explicit sheet-name -> canonical Bersus emcee/judge name overrides.
 * Keys are matched via `normalizeTightName`.
 */
export const SHEET_EMCEE_ALIASES: Record<string, string> = {
  iltimate: "Illtimate",
  lazera: "Lazer",
  manuel: "Lord Manuel",
  nerdskills: "Nerd Skillz",
  tim: "Cleave Heckler",
  wbeat: "W Beat",
};

/**
 * Verified non-battler official FlipTop guest judges (DJs, producers, crew,
 * artists) that do not appear on the spreadsheet's `Judges` tab or `emcees`.
 */
export const VERIFIED_GUEST_JUDGES: readonly string[] = [
  "Alex",
  "Antix",
  "Autobot",
  "Biktoryus",
  "Butch",
  "Carl",
  "Chyro",
  "Delphi",
  "Dino",
  "Echo",
  "Gabriel",
  "Genocide",
  "Gridlock",
  "Highblood",
  "Ian Palma",
  "J-Hon",
  "Jax",
  "Jay",
  "Jay L.",
  "Jehu",
  "Julius",
  "Kensa",
  "Layman's Terms",
  "Mic",
  "OG Sacred",
  "Rjay",
  "Ron Henley",
  "Superthan",
  "Switchtrik",
  "Tala",
  "Third Smoke Bandit",
  "Villainous Villain",
  "XGM",
] as const;

/**
 * Explicit sheet event name -> canonical Bersus event_name overrides.
 * Keys are matched via `normalizeTightName`.
 */
export const SHEET_EVENT_ALIASES: Record<string, string> = {};

export function applyEmceeAlias(rawName: string): string {
  const tight = normalizeTightName(rawName);
  return SHEET_EMCEE_ALIASES[tight] ?? rawName.trim();
}

export function applyEventAlias(rawEventName: string): string {
  const tight = normalizeTightName(rawEventName);
  return SHEET_EVENT_ALIASES[tight] ?? rawEventName.trim();
}
