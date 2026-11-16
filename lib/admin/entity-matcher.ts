import Fuse from "fuse.js";

export interface EmceeDictionaryItem {
  id: string;
  stage_name: string;
  slug: string;
  aliases?: string[] | null;
  real_name?: string | null;
}

export interface LeagueDictionaryItem {
  id: string;
  name: string;
  slug: string;
  aliases?: string[] | null;
}

export interface ResolvedEmceeMatch {
  raw_name: string;
  matched_emcee_id: string | null;
  matched_stage_name: string | null;
  matched_slug: string | null;
  confidence: "high" | "medium" | "unmatched";
  score: number;
  suggestions: Array<{
    id: string;
    stage_name: string;
    slug: string;
    score: number;
  }>;
}

export interface ResolvedLeagueMatch {
  raw_name: string;
  matched_league_id: string | null;
  matched_name: string | null;
  matched_slug: string | null;
  confidence: "high" | "medium" | "unmatched";
  score: number;
}

function cleanEmceeName(name: string): string {
  return name
    .trim()
    .replace(/[._\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Creates a Fuse instance for Emcees with custom weights.
 */
export function createEmceeMatcher(emcees: EmceeDictionaryItem[]): Fuse<EmceeDictionaryItem> {
  return new Fuse(emcees, {
    includeScore: true,
    threshold: 0.45,
    ignoreLocation: true,
    minMatchCharLength: 2,
    keys: [
      { name: "stage_name", weight: 0.65 },
      { name: "aliases", weight: 0.25 },
      { name: "slug", weight: 0.1 },
    ],
  });
}

/**
 * Matches a raw emcee string extracted from an event poster against the archive database.
 */
export function matchEmcee(
  rawName: string,
  fuse: Fuse<EmceeDictionaryItem>
): ResolvedEmceeMatch {
  const trimmed = rawName.trim();
  if (!trimmed) {
    return {
      raw_name: rawName,
      matched_emcee_id: null,
      matched_stage_name: null,
      matched_slug: null,
      confidence: "unmatched",
      score: 1.0,
      suggestions: [],
    };
  }

  // 1. Direct search with original name
  let results = fuse.search(trimmed);

  // 2. If no direct result or low score, try cleaned name (e.g. "B.L.K.D." -> "BLKD" or "B L K D")
  if (results.length === 0 || (results[0].score ?? 1.0) > 0.3) {
    const withoutDots = trimmed.replace(/\./g, "");
    if (withoutDots !== trimmed) {
      const altResults = fuse.search(withoutDots);
      if (altResults.length > 0 && (altResults[0].score ?? 1.0) < (results[0]?.score ?? 1.0)) {
        results = altResults;
      }
    }
    const cleaned = cleanEmceeName(trimmed);
    if (cleaned !== trimmed) {
      const altResults = fuse.search(cleaned);
      if (altResults.length > 0 && (altResults[0].score ?? 1.0) < (results[0]?.score ?? 1.0)) {
        results = altResults;
      }
    }
  }

  if (results.length === 0) {
    return {
      raw_name: rawName,
      matched_emcee_id: null,
      matched_stage_name: null,
      matched_slug: null,
      confidence: "unmatched",
      score: 1.0,
      suggestions: [],
    };
  }

  const best = results[0];
  const score = best.score ?? 0;

  // Confidence thresholds:
  // Fuse score: 0 is exact match, 1 is complete mismatch.
  const confidence: "high" | "medium" | "unmatched" =
    score <= 0.18 ? "high" : score <= 0.42 ? "medium" : "unmatched";

  const suggestions = results.slice(0, 4).map((r) => ({
    id: r.item.id,
    stage_name: r.item.stage_name,
    slug: r.item.slug,
    score: Number((r.score ?? 0).toFixed(3)),
  }));

  return {
    raw_name: rawName,
    matched_emcee_id: confidence !== "unmatched" ? best.item.id : null,
    matched_stage_name: confidence !== "unmatched" ? best.item.stage_name : null,
    matched_slug: confidence !== "unmatched" ? best.item.slug : null,
    confidence,
    score: Number(score.toFixed(3)),
    suggestions,
  };
}

/**
 * Matches an extracted league name against existing organizations.
 */
export function matchLeague(
  rawLeagueName: string | null | undefined,
  leagues: LeagueDictionaryItem[]
): ResolvedLeagueMatch | null {
  if (!rawLeagueName || !rawLeagueName.trim()) return null;

  const fuse = new Fuse(leagues, {
    includeScore: true,
    threshold: 0.4,
    ignoreLocation: true,
    keys: [
      { name: "name", weight: 0.7 },
      { name: "aliases", weight: 0.2 },
      { name: "slug", weight: 0.1 },
    ],
  });

  const results = fuse.search(rawLeagueName.trim());
  if (results.length === 0) {
    return {
      raw_name: rawLeagueName,
      matched_league_id: null,
      matched_name: null,
      matched_slug: null,
      confidence: "unmatched",
      score: 1.0,
    };
  }

  const best = results[0];
  const score = best.score ?? 0;
  const confidence: "high" | "medium" | "unmatched" =
    score <= 0.2 ? "high" : score <= 0.4 ? "medium" : "unmatched";

  return {
    raw_name: rawLeagueName,
    matched_league_id: confidence !== "unmatched" ? best.item.id : null,
    matched_name: confidence !== "unmatched" ? best.item.name : null,
    matched_slug: confidence !== "unmatched" ? best.item.slug : null,
    confidence,
    score: Number(score.toFixed(3)),
  };
}
