import { formatDate } from "@/lib/utils";
import type {
  BattleDecisionSummary,
  BattleDetailModel,
  BattleJudgeVoteItem,
  BattleParticipantItem,
  BattleTeamVoteBreakdown,
  BattleVerdictKind,
} from "./types";

export function normalizeWinnerArray(
  winner: string[] | string | null | undefined
): string[] {
  if (!winner) return [];
  if (Array.isArray(winner)) {
    return winner.map((w) => String(w || "").trim()).filter(Boolean);
  }
  const trimmed = String(winner).trim();
  return trimmed ? [trimmed] : [];
}

export function isTournamentFinalsStage(
  stage: string | null | undefined
): boolean {
  if (!stage) return false;
  return /^finals?$|^championship$/i.test(stage.trim());
}

export function parseTimestampToSeconds(
  timeStr: string | null | undefined
): number {
  if (!timeStr) return 0;
  const parts = timeStr.trim().split(":").map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0] || 0;
}

export function formatSecondsClock(seconds: number): string {
  if (!seconds || seconds <= 0) return "0:00";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatDurationCompact(seconds: number): string {
  if (!seconds || seconds <= 0) return "—";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  return `${Math.max(1, mins)}m`;
}

export function splitOrdinalParts(n: number): {
  num: number;
  suffix: "st" | "nd" | "rd" | "th";
} {
  const s = ["th", "st", "nd", "rd"] as const;
  const v = n % 100;
  const suffix = s[(v - 20) % 10] || s[v] || s[0];
  return { num: n, suffix };
}

export function formatOrdinalText(n: number): string {
  const { num, suffix } = splitOrdinalParts(n);
  return `${num}${suffix}`;
}

export function parseUtcDateMs(raw: string | null | undefined): number {
  if (!raw) return 0;
  const normalized = raw.replace(" ", "T");
  const ts = new Date(normalized).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

/**
 * Resolves a battle's authoritative held date, display date, and year
 * WITHOUT falling back to database `created_at` (which mislabels older undated events).
 */
export function resolveBattleTiming({
  eventDate,
  parentEventDate,
  eventYear,
  parentEventYear,
  youtubePublishedAt,
  isUploaded,
  nowMs = Date.now(),
}: {
  eventDate?: string | null;
  parentEventDate?: string | null;
  eventYear?: number | null;
  parentEventYear?: number | null;
  youtubePublishedAt?: string | null;
  isUploaded: boolean;
  nowMs?: number;
}): {
  heldDate: string | null;
  heldDateDisplay: string | null;
  year: number | null;
  isUpcoming: boolean;
  daysUntilBattle: number | null;
} {
  const rawHeld = eventDate || parentEventDate || null;
  const heldDate = rawHeld ? rawHeld.replace(" ", "T") : null;
  const heldMs = parseUtcDateMs(heldDate);

  const pubDate = youtubePublishedAt
    ? youtubePublishedAt.replace(" ", "T")
    : null;
  const pubMs = parseUtcDateMs(pubDate);

  let year: number | null = null;
  if (heldMs > 0) {
    year = new Date(heldMs).getUTCFullYear();
  } else if (typeof eventYear === "number" && eventYear > 0) {
    year = eventYear;
  } else if (typeof parentEventYear === "number" && parentEventYear > 0) {
    year = parentEventYear;
  } else if (pubMs > 0) {
    year = new Date(pubMs).getUTCFullYear();
  }

  const heldDateDisplay = heldDate
    ? formatDate(heldDate)
    : typeof eventYear === "number" && eventYear > 0
      ? String(eventYear)
      : typeof parentEventYear === "number" && parentEventYear > 0
        ? String(parentEventYear)
        : null;

  const todayUtcStartMs = Date.UTC(
    new Date(nowMs).getUTCFullYear(),
    new Date(nowMs).getUTCMonth(),
    new Date(nowMs).getUTCDate()
  );

  const isUpcoming = heldMs > todayUtcStartMs && !isUploaded;
  const daysUntilBattle = isUpcoming
    ? Math.max(1, Math.ceil((heldMs - todayUtcStartMs) / 86_400_000))
    : null;

  return {
    heldDate,
    heldDateDisplay,
    year,
    isUpcoming,
    daysUntilBattle,
  };
}

/**
 * Resolves authoritative view count: prefers live sum of linked YouTube video parts
 * over stale legacy `battles.view_count`.
 */
export function resolveBattleViewCount(
  youtubePartsViews: number,
  legacyBattleViewCount: number | null | undefined
): number {
  if (youtubePartsViews > 0) return youtubePartsViews;
  if (typeof legacyBattleViewCount === "number" && legacyBattleViewCount > 0) {
    return legacyBattleViewCount;
  }
  return 0;
}

export function buildMatchupLabelFromTeams(
  teams: BattleParticipantItem[][],
  fallbackName: string | null,
  fallbackSlug: string
): string {
  if (teams.length === 0) return fallbackName || fallbackSlug;
  return teams
    .map((team) => team.map((p) => p.displayName).join(" / "))
    .join(" vs ");
}

/**
 * Analyzes official winner tokens + judge votes into a complete Verdict summary
 * covering all 10 states (including decided battles without individual scorecards,
 * Draw votes, No-Show defaults, Promo, Tryout, and Upcoming).
 */
export function analyzeBattleVerdict({
  teams,
  winner,
  judges,
  isPromo,
  isTryout,
  isUpcoming,
}: {
  teams: BattleParticipantItem[][];
  winner: string[];
  judges: BattleJudgeVoteItem[];
  isPromo: boolean;
  isTryout: boolean;
  isUpcoming: boolean;
}): BattleDecisionSummary {
  const lowered = winner.map((w) => w.toLowerCase());
  const isNoShowToken = lowered.some((w) => w === "no show" || w === "no-show");
  const isDrawToken = lowered.some((w) => w === "draw" || w === "tie");
  const isUnjudgedToken = lowered.includes("unjudged");

  const sortedJudges = [...judges].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
  );

  // Build team side registry (official members for winner display)
  const teamMeta = teams.map((team, idx) => {
    const teamSide = team[0]?.teamSide || String(idx + 1);
    const officialMembers = team.filter((p) => !p.isUnofficial);
    const labelSource = officialMembers.length > 0 ? officialMembers : team;
    const teamLabel = labelSource.map((p) => p.displayName).join(" / ");
    return { teamSide, teamLabel };
  });

  const validSides = new Set(teamMeta.map((t) => t.teamSide));
  const labelBySide = new Map(teamMeta.map((t) => [t.teamSide, t.teamLabel]));

  const hasUnofficialReplacement = teams.some((team) =>
    team.some((p) => p.isUnofficial)
  );

  const judgesBySide = new Map<string, BattleJudgeVoteItem[]>();
  const drawJudges: BattleJudgeVoteItem[] = [];
  const unjudgedJudges: BattleJudgeVoteItem[] = [];

  for (const j of sortedJudges) {
    const rawVote = (j.votedForTeam || "").trim();
    const voteLower = rawVote.toLowerCase();
    if (!rawVote || voteLower === "unjudged") {
      unjudgedJudges.push(j);
      continue;
    }
    if (voteLower === "draw" || voteLower === "tie") {
      drawJudges.push(j);
      continue;
    }
    const list = judgesBySide.get(rawVote) || [];
    list.push(j);
    judgesBySide.set(rawVote, list);
  }

  const totalVotes =
    Array.from(judgesBySide.values()).reduce(
      (sum, list) => sum + list.length,
      0
    ) + drawJudges.length;

  let winnerTeamSides = winner.filter((w) => validSides.has(w));

  // If DB winner array is empty but judge votes show a clear majority, infer winning side
  const sideVotePairs = teamMeta.map((t) => ({
    teamSide: t.teamSide,
    votes: (judgesBySide.get(t.teamSide) || []).length,
  }));
  const sortedByVotes = [...sideVotePairs].sort((a, b) => b.votes - a.votes);

  if (
    winnerTeamSides.length === 0 &&
    !isDrawToken &&
    !isUnjudgedToken &&
    !isNoShowToken &&
    !isPromo &&
    !isTryout &&
    !isUpcoming &&
    sortedByVotes.length >= 2 &&
    sortedByVotes[0].votes > sortedByVotes[1].votes
  ) {
    winnerTeamSides = [sortedByVotes[0].teamSide];
  }

  const isDraw =
    !isUpcoming &&
    !isPromo &&
    !isTryout &&
    (isDrawToken ||
      (winnerTeamSides.length === 0 &&
        !isUnjudgedToken &&
        !isNoShowToken &&
        totalVotes > 0 &&
        ((sortedByVotes.length >= 2 &&
          sortedByVotes[0].votes === sortedByVotes[1].votes) ||
          drawJudges.length === totalVotes)));

  const isNoShow =
    !isUpcoming &&
    (isNoShowToken ||
      (hasUnofficialReplacement && winnerTeamSides.length > 0 && totalVotes === 0));

  let winningVotes = 0;
  let losingVotes = 0;
  let scoreLabel: string | null = null;
  let voteMargin: number | null = null;

  const teamVotesTotal = sideVotePairs.reduce((sum, s) => sum + s.votes, 0);
  if (teamVotesTotal > 0) {
    if (winnerTeamSides.length === 1) {
      winningVotes = (judgesBySide.get(winnerTeamSides[0]) || []).length;
      losingVotes = teamVotesTotal - winningVotes;
    } else if (sortedByVotes.length >= 2) {
      winningVotes = sortedByVotes[0].votes;
      losingVotes = teamVotesTotal - winningVotes;
    } else {
      winningVotes = sortedByVotes[0]?.votes || 0;
      losingVotes = 0;
    }
    const high = Math.max(winningVotes, losingVotes);
    const low = Math.min(winningVotes, losingVotes);
    scoreLabel = `${high}-${low}`;
    voteMargin = Math.abs(winningVotes - losingVotes);
  }

  let winnerLabel: string | null = null;
  if (winnerTeamSides.length > 0) {
    winnerLabel = winnerTeamSides
      .map((s) => labelBySide.get(s) || s)
      .filter(Boolean)
      .join(" & ");
  } else if (isDraw) {
    winnerLabel = "Draw";
  } else if (isNoShow) {
    winnerLabel = "No-Show";
  }

  let kind: BattleVerdictKind = "unjudged";
  if (isUpcoming) {
    kind = "upcoming";
  } else if (isTryout) {
    kind = "tryout";
  } else if (isPromo) {
    kind = "promo";
  } else if (isNoShow) {
    kind = "no-show";
  } else if (isDraw) {
    kind = "draw";
  } else if (isUnjudgedToken) {
    kind = "unjudged";
  } else if (winnerTeamSides.length > 0) {
    if (teamVotesTotal > 0 && winningVotes > 0 && losingVotes === 0 && drawJudges.length === 0) {
      kind = "unanimous";
    } else if (teamVotesTotal > 0 && voteMargin === 1) {
      kind = "close-1-vote";
    } else if (teamVotesTotal > 0 && voteMargin !== null && voteMargin >= 2) {
      kind = "clear-split";
    } else {
      kind = "decided-unscored";
    }
  }

  const badgeMap: Record<BattleVerdictKind, string> = {
    unanimous: "Unanimous",
    "clear-split": "Clear Split",
    "close-1-vote": "1-Vote Close",
    "decided-unscored": "Official Decision",
    draw: "Draw",
    "no-show": "No-Show",
    promo: "Promo",
    tryout: "Tryout",
    upcoming: "Upcoming",
    unjudged: "Unjudged",
  };

  const headlineMap: Record<BattleVerdictKind, string> = {
    unanimous: "Unanimous Decision",
    "clear-split": "Split Decision",
    "close-1-vote": "1-Vote Split Decision",
    "decided-unscored": "Official Decision",
    draw: "Official Draw",
    "no-show": "Won by Default (No-Show)",
    promo: "Promotional Match",
    tryout: "Tryout Match",
    upcoming: "Upcoming Matchup",
    unjudged: "Unjudged Battle",
  };

  const teamBreakdowns: BattleTeamVoteBreakdown[] = teamMeta.map((t) => {
    const teamJudges = judgesBySide.get(t.teamSide) || [];
    const votes = teamJudges.length;
    return {
      teamSide: t.teamSide,
      teamLabel: t.teamLabel,
      votes,
      pct: totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0,
      isWinningSide: winnerTeamSides.includes(t.teamSide),
      judges: teamJudges,
    };
  });

  const isDecided =
    kind === "unanimous" ||
    kind === "clear-split" ||
    kind === "close-1-vote" ||
    kind === "decided-unscored" ||
    kind === "draw" ||
    kind === "no-show";

  const isJudged =
    kind === "unanimous" ||
    kind === "clear-split" ||
    kind === "close-1-vote" ||
    kind === "decided-unscored" ||
    kind === "draw";

  return {
    kind,
    badgeLabel: badgeMap[kind],
    headlineLabel: headlineMap[kind],
    winnerTeamSides,
    winnerLabel,
    isDecided,
    isJudged,
    isDraw,
    isNoShow,
    scoreLabel,
    winningVotes,
    losingVotes,
    totalVotes,
    voteMargin,
    teamBreakdowns,
    drawJudges,
    unjudgedJudges,
  };
}

function formatNamesList(names: string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

/**
 * Generates clean editorial prose for both SEO metadata and the hero synopsis,
 * with optional spoiler masking when `includeOutcome` is false.
 */
export function buildBattleSynopsis(
  battle: Pick<
    BattleDetailModel,
    | "teams"
    | "organizers"
    | "event"
    | "heldDate"
    | "heldDateDisplay"
    | "isUpcoming"
    | "decision"
  >,
  options: { includeOutcome?: boolean } = {}
): string {
  const { includeOutcome = true } = options;

  const league =
    battle.organizers.length > 0
      ? battle.organizers.map((o) => o.name).join(" × ")
      : null;
  const eventName = battle.event?.eventName || null;
  const locationStr =
    league && eventName
      ? ` at ${league}'s ${eventName}`
      : eventName
        ? ` at ${eventName}`
        : "";

  const dateText = battle.heldDate
    ? formatDate(battle.heldDate, { month: "long" })
    : battle.heldDateDisplay;
  const dateStr = dateText
    ? `${battle.isUpcoming ? " scheduled for " : battle.heldDate ? " on " : " in "}${dateText}`
    : "";

  const officialTeamNames = battle.teams
    .map((team) => {
      const official = team.filter((p) => !p.isUnofficial);
      const src = official.length > 0 ? official : team;
      return src.map((p) => p.displayName);
    })
    .filter((list) => list.length > 0);

  const formattedMatchup =
    officialTeamNames.length === 2
      ? officialTeamNames
          .map((t) => formatNamesList(t))
          .join(officialTeamNames.some((t) => t.length > 1) ? " vs. " : " and ")
      : formatNamesList(officialTeamNames.map((t) => formatNamesList(t)));

  if (battle.isUpcoming) {
    return `An upcoming matchup between ${formattedMatchup}${locationStr}${dateStr}.`;
  }

  const { decision } = battle;
  if (!includeOutcome || !decision.isDecided) {
    return `A matchup between ${formattedMatchup}${locationStr}${dateStr}.`;
  }

  if (decision.kind === "draw") {
    const scorePart = decision.scoreLabel ? ` (${decision.scoreLabel})` : "";
    return `A draw between ${formattedMatchup}${scorePart}${locationStr}${dateStr}.`;
  }

  const winningNames: string[] = [];
  const losingNames: string[] = [];
  battle.teams.forEach((team, idx) => {
    const side = team[0]?.teamSide || String(idx + 1);
    const official = team.filter((p) => !p.isUnofficial);
    const names = (official.length > 0 ? official : team).map(
      (p) => p.displayName
    );
    if (decision.winnerTeamSides.includes(side)) {
      winningNames.push(...names);
    } else {
      losingNames.push(...names);
    }
  });

  if (winningNames.length > 0 && losingNames.length > 0) {
    if (decision.kind === "no-show") {
      return `${formatNamesList(winningNames)} won by default (no-show) against ${formatNamesList(losingNames)}${locationStr}${dateStr}.`;
    }

    let scoreSuffix = "";
    if (decision.scoreLabel) {
      if (decision.kind === "unanimous") {
        scoreSuffix = `, ${decision.scoreLabel} unanimous`;
      } else {
        scoreSuffix = `, ${decision.scoreLabel} split`;
      }
    }

    return `${formatNamesList(winningNames)} defeated ${formatNamesList(losingNames)}${scoreSuffix}${locationStr}${dateStr}.`;
  }

  return `A matchup between ${formattedMatchup}${locationStr}${dateStr}.`;
}
