import type { ScopedMutator } from "swr";

export type EmceeOption = {
  id: string;
  stage_name: string | null;
  real_name: string | null;
  slug?: string | null;
  aliases?: string[] | null;
  status?: string | null;
  avatar_url?: string | null;
  avatar_alt_text?: string | null;
  battle_count: number;
  organization_count: number;
  crew_count: number;
  match_rank?: number;
};

export const EMCEE_OPTIONS_SWR_KEY = "dropdown-emcee-options";

export function normalizeEmceeSearchText(value: string | null | undefined): string {
  return (value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function normalizeEmceeCompactText(value: string | null | undefined): string {
  return normalizeEmceeSearchText(value).replace(/[^\p{L}\p{N}]/gu, "");
}

export function normalizeEmceeAliases(aliases: unknown): string[] {
  if (!aliases) return [];
  if (Array.isArray(aliases)) {
    return aliases
      .map((item) => (typeof item === "string" ? item.trim() : String(item ?? "").trim()))
      .filter(Boolean);
  }
  if (typeof aliases === "string") {
    return aliases
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function escapeIlikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function quotePostgrestFilterValue(value: string): string {
  const escaped = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"${escaped}"`;
}

function getStatusRank(status: string | null | undefined): number {
  if (status === "published") return 0;
  if (status === "unlisted") return 1;
  return 2;
}

/**
 * Computes the deterministic relevance tier (0 = best, 99 = non-match)
 * mirroring `public.search_emcee_options` in PostgreSQL.
 */
export function getEmceeMatchRank(
  emcee: Pick<EmceeOption, "stage_name" | "real_name" | "slug" | "aliases">,
  rawQuery: string,
): number {
  const q = normalizeEmceeSearchText(rawQuery);
  if (!q) return 0;

  const qNorm = normalizeEmceeCompactText(q);
  const qRegex = escapeRegex(q);
  const startWordRegex = new RegExp(`^${qRegex}($|[^\\p{L}\\p{N}])`, "u");
  const insideWholeWordRegex = new RegExp(`(^|[^\\p{L}\\p{N}])${qRegex}($|[^\\p{L}\\p{N}])`, "u");
  const insideWordStartRegex = new RegExp(`(^|[^\\p{L}\\p{N}])${qRegex}`, "u");
  const slugTokenRegex = new RegExp(`(^|-)${qRegex}($|-)`, "u");

  const stage = normalizeEmceeSearchText(emcee.stage_name);
  const stageNorm = normalizeEmceeCompactText(stage);
  const real = normalizeEmceeSearchText(emcee.real_name);
  const slug = normalizeEmceeSearchText(emcee.slug);
  const aliases = normalizeEmceeAliases(emcee.aliases)
    .map((alias) => normalizeEmceeSearchText(alias))
    .filter(Boolean);

  // Tier 0: Exact stage_name match (e.g. "RA")
  if (stage === q) return 0;

  // Tier 1: Punctuation-normalized exact stage_name match (e.g. "R.A.", "R-A", "R A")
  if (qNorm.length >= 2 && stageNorm === qNorm) return 1;

  // Tier 2: Exact or normalized-exact alias match
  if (
    aliases.some(
      (alias) =>
        alias === q || (qNorm.length >= 2 && normalizeEmceeCompactText(alias) === qNorm),
    )
  ) {
    return 2;
  }

  // Tier 3: stage_name starts with query as a standalone word (e.g. "RA One", "RA-1")
  if (stage && qRegex && startWordRegex.test(stage)) return 3;

  // Tier 4: stage_name starts with query (prefix, e.g. "Rapido", "Range", "Rambo")
  if (stage && stage.startsWith(q)) return 4;

  // Tier 5: stage_name contains query as a standalone word inside (e.g. "MC RA", "Lil-RA")
  if (stage && qRegex && insideWholeWordRegex.test(stage)) return 5;

  // Tier 6: stage_name has a non-initial word starting with query (e.g. "K-Ram", "Lil Rapido")
  if (stage && qRegex && insideWordStartRegex.test(stage)) return 6;

  // Tier 7: Normalized prefix on stage_name (>=3 chars) or prefix/word-start on aliases
  if (
    (qNorm.length >= 3 && stageNorm.startsWith(qNorm)) ||
    aliases.some((alias) => alias.startsWith(q) || insideWordStartRegex.test(alias))
  ) {
    return 7;
  }

  // Tier 8: Substring anywhere inside stage_name (>=2 chars, e.g. "Abra", "Crazymix")
  if (q.length >= 2 && stage.includes(q)) return 8;

  // Tier 9: Exact, prefix, or word-start match on real_name
  if (real && (real === q || real.startsWith(q) || insideWordStartRegex.test(real))) {
    return 9;
  }

  // Tier 10: Alias substring (>=2 chars), exact/word-token slug, or slug substring (>=3 chars)
  if (
    (q.length >= 2 && aliases.some((alias) => alias.includes(q))) ||
    (slug && qRegex && slugTokenRegex.test(slug)) ||
    (q.length >= 3 && slug.includes(q))
  ) {
    return 10;
  }

  // Tier 11: Mid-word substring inside real_name (>=3 chars only)
  if (q.length >= 3 && real.includes(q)) return 11;

  return 99;
}

export function compareEmceeSearchMatches(
  a: EmceeOption,
  b: EmceeOption,
  rawQuery: string,
): number {
  const q = normalizeEmceeSearchText(rawQuery);

  if (q) {
    const rankDiff = getEmceeMatchRank(a, q) - getEmceeMatchRank(b, q);
    if (rankDiff !== 0) return rankDiff;
  }

  const statusDiff = getStatusRank(a.status) - getStatusRank(b.status);
  if (statusDiff !== 0) return statusDiff;

  const battleDiff = (b.battle_count || 0) - (a.battle_count || 0);
  if (battleDiff !== 0) return battleDiff;

  const aName = (a.stage_name || a.real_name || "").trim();
  const bName = (b.stage_name || b.real_name || "").trim();

  if (q) {
    const lenDiff = aName.length - bName.length;
    if (lenDiff !== 0) return lenDiff;
  }

  const nameDiff = aName.localeCompare(bName);
  if (nameDiff !== 0) return nameDiff;

  return a.id.localeCompare(b.id);
}

export function filterAndRankEmceeOptions<T extends EmceeOption>(
  options: T[],
  rawQuery: string,
  opts?: { preserveDefaultOrder?: boolean },
): T[] {
  const q = normalizeEmceeSearchText(rawQuery);
  if (!q) {
    if (opts?.preserveDefaultOrder) {
      return [...options];
    }
    return [...options].sort((a, b) => compareEmceeSearchMatches(a, b, ""));
  }

  return options
    .filter((emcee) => getEmceeMatchRank(emcee, q) < 99)
    .sort((a, b) => compareEmceeSearchMatches(a, b, q));
}

export function getMatchedEmceeAlias(
  emcee: Pick<EmceeOption, "stage_name" | "aliases">,
  rawQuery: string,
): string | null {
  const q = normalizeEmceeSearchText(rawQuery);
  if (!q) return null;

  // Only surface an alias hint if stage_name itself did not match
  const stageOnlyRank = getEmceeMatchRank(
    { stage_name: emcee.stage_name, real_name: null, slug: null, aliases: null },
    q,
  );
  if (stageOnlyRank < 99) return null;

  const rawAliases = normalizeEmceeAliases(emcee.aliases);
  if (rawAliases.length === 0) return null;

  const qNorm = normalizeEmceeCompactText(q);
  const qRegex = escapeRegex(q);
  const insideWordStartRegex = new RegExp(`(^|[^\\p{L}\\p{N}])${qRegex}`, "u");

  let bestAlias: string | null = null;
  let bestScore = 99;

  for (const rawAlias of rawAliases) {
    const alias = normalizeEmceeSearchText(rawAlias);
    let score = 99;
    if (alias === q || (qNorm.length >= 2 && normalizeEmceeCompactText(alias) === qNorm)) {
      score = 0;
    } else if (alias.startsWith(q)) {
      score = 1;
    } else if (insideWordStartRegex.test(alias)) {
      score = 2;
    } else if (q.length >= 2 && alias.includes(q)) {
      score = 3;
    }

    if (score < bestScore) {
      bestScore = score;
      bestAlias = rawAlias;
    }
  }

  return bestAlias;
}

export function invalidateEmceeOptionsCache(mutateFn: ScopedMutator): void {
  void mutateFn(
    (key) =>
      (Array.isArray(key) && key[0] === EMCEE_OPTIONS_SWR_KEY) ||
      (typeof key === "string" && key.startsWith(EMCEE_OPTIONS_SWR_KEY)),
    undefined,
    { revalidate: true },
  );
}
