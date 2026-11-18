import { splitBattleSides } from "./utils/battle-slug";

const EXCLUDED_SUBSTRINGS = [
  "manual",
  "instrumental",
  "details",
  "anygma machine",
  "review",
  "beatbox battle",
  "sound check",
  "interview",
  "pre-battle interview",
  "post-battle interview",
  "q&a",
  "question & answer",
  "panel",
  "discussion",
  "press con",
  "press conference",
  "media day",
  // Reveals, announcements & promo teasers (does NOT exclude "promo" since Promo Battle is valid)
  "matchup reveal",
  "match-up reveal",
  "match up reveal",
  "battle reveal",
  "lineup reveal",
  "card reveal",
  "poster reveal",
  "official reveal",
  "announcement",
  "face off",
  "face-off",
  "faceoff",
  "call out",
  "callout",
  "weigh-in",
  "weigh in",
  "trailer",
  "teaser",
  "hype video",
  "battle preview",
  "matchup preview",
  "official preview",
  "countdown",
  "reaction",
  "breakdown",
  "recap",
  "behind the scenes",
  "vlog",
  "podcast",
];

const EXCLUDED_WORD_REGEX =
  /\b(?:bts|beatz|beatbox|beat\s+battles?|producer\s+battles?|dj\s+battles?|abangan|ngayong)\b/i;

// Single-round / ender highlight promo clips (e.g. "Zaito - Round 3 vs J-King", "Manda Baliw - R1 Ender vs Ban")
// Note: Does NOT exclude real rematches like "A vs B (Round 2)" where Round 2 appears after "vs".
const EXCLUDED_CLIP_REGEX =
  /\b(?:r[1-3]|round\s*[1-3]|ot|overtime)\s+(?:ender\s+)?(?:vs|v\.?s\.?|versus)\b|\b(?:r[1-3]|round\s*[1-3])\s+ender\b/i;

export const isExcludedTitle = (title: string): boolean => {
  const lowered = (title || "").toLowerCase();

  if (EXCLUDED_SUBSTRINGS.some((term) => lowered.includes(term))) {
    return true;
  }

  if (EXCLUDED_WORD_REGEX.test(lowered)) {
    return true;
  }

  if (EXCLUDED_CLIP_REGEX.test(lowered)) {
    return true;
  }

  return false;
};

const BATTLE_TITLE_REGEX = /\bvs\b|\bv\.?s\.?\b|\bversus\b/i;

export const isValidBattleVideo = (title: string): boolean => {
  const loweredTitle = (title || "").toLowerCase();

  // 1. Check for Shorts/Reels (must not contain #shorts or reels)
  if (
    loweredTitle.includes("#shorts") ||
    loweredTitle.includes("reels") ||
    loweredTitle.includes("shorts")
  ) {
    return false;
  }

  // 2. Check Exclusions
  if (isExcludedTitle(title)) return false;

  // 3. Check Inclusions
  if (
    BATTLE_TITLE_REGEX.test(title) ||
    loweredTitle.includes("process of illumination") ||
    loweredTitle.includes("tryouts highlight")
  ) {
    return true;
  }

  return false;
};

/**
 * Canonical battle-video title check shared across WebSub, Daily Discovery,
 * channel battle counters, and the Full-Channel Importer.
 * Requires a valid non-excluded battle title AND at least 2 parsed sides
 * (while keeping FlipTop's Process of Illumination / Tryouts Highlight valid).
 */
export const isChannelBattleTitle = (title: string): boolean => {
  if (!isValidBattleVideo(title)) return false;

  const lowered = (title || "").toLowerCase();
  if (
    lowered.includes("process of illumination") ||
    lowered.includes("tryouts highlight")
  ) {
    return true;
  }

  return splitBattleSides(title).length >= 2;
};

/**
 * Returns true if a non-live/non-upcoming video is shorter than 120 seconds
 * (e.g., YouTube Shorts, promo teasers, or reveal clips).
 */
export const isShortBattleClip = (
  durationSeconds: number | null | undefined,
  liveBroadcastContent?: string | null
): boolean => {
  const broadcast = liveBroadcastContent ?? "none";
  return (
    broadcast === "none" &&
    typeof durationSeconds === "number" &&
    durationSeconds > 0 &&
    durationSeconds < 120
  );
};
