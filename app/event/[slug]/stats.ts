import { formatMatchFormat, formatViews } from "@/lib/utils";
import type {
  EventBattleDecisionKind,
  EventBattleItem,
  EventBattleParticipantRef,
  EventCardHighlights,
  EventCardStats,
  EventDayRef,
  EventDetailData,
  EventHostSummary,
  EventJudgeSummary,
  EventJudgingBreakdown,
  EventPosterGalleryItem,
  EventRosterMember,
  EventRosterOutcome,
  EventSeriesEdition,
  EventSplitBucket,
  EventTournamentSummary,
} from "./types";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

interface UtcCalendarDay {
  year: number;
  month: number;
  day: number;
  dayIndex: number;
}

interface DateRun {
  start: UtcCalendarDay;
  end: UtcCalendarDay;
}

function parseUtcCalendarDay(
  raw: string | null | undefined
): UtcCalendarDay | null {
  if (!raw) return null;
  const parsed = new Date(raw.replace(" ", "T"));
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getUTCFullYear();
  const month = parsed.getUTCMonth();
  const day = parsed.getUTCDate();
  const dayIndex = Math.floor(Date.UTC(year, month, day) / 86_400_000);
  return { year, month, day, dayIndex };
}

function formatDateRunBody(
  run: DateRun,
  { includeMonth, includeYear }: { includeMonth: boolean; includeYear: boolean }
): string {
  const { start, end } = run;
  if (start.dayIndex === end.dayIndex) {
    const monthPrefix = includeMonth ? `${SHORT_MONTHS[start.month]} ` : "";
    const yearSuffix = includeYear ? `, ${start.year}` : "";
    return `${monthPrefix}${start.day}${yearSuffix}`;
  }

  if (start.year === end.year && start.month === end.month) {
    const monthPrefix = includeMonth ? `${SHORT_MONTHS[start.month]} ` : "";
    const yearSuffix = includeYear ? `, ${start.year}` : "";
    return `${monthPrefix}${start.day}–${end.day}${yearSuffix}`;
  }

  if (start.year === end.year) {
    const yearSuffix = includeYear ? `, ${end.year}` : "";
    return `${SHORT_MONTHS[start.month]} ${start.day} – ${SHORT_MONTHS[end.month]} ${end.day}${yearSuffix}`;
  }

  return `${SHORT_MONTHS[start.month]} ${start.day}, ${start.year} – ${SHORT_MONTHS[end.month]} ${end.day}, ${end.year}`;
}

function joinWithAmpersand(parts: string[]): string {
  if (parts.length <= 1) return parts[0] || "";
  if (parts.length === 2) return `${parts[0]} & ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} & ${parts[parts.length - 1]}`;
}

/**
 * Formats one or more event dates cleanly:
 * - Consecutive days become en-dash ranges (e.g. "Dec 13–14, 2025", "Nov 30 – Dec 1, 2025").
 * - Non-consecutive days become comma/& lists (e.g. "Oct 25 & 31, 2025").
 * - Falls back to year string when no exact calendar date is stored.
 */
export function formatEventDateSpan(
  eventDates?: readonly string[] | null,
  fallbackDate?: string | null,
  fallbackEndDate?: string | null,
  yearInt?: number | null
): string | null {
  const rawList: Array<string | null | undefined> =
    Array.isArray(eventDates) && eventDates.length > 0
      ? [...eventDates]
      : [fallbackDate, fallbackEndDate];

  const byDayIndex = new Map<number, UtcCalendarDay>();
  for (const raw of rawList) {
    const day = parseUtcCalendarDay(raw);
    if (day && !byDayIndex.has(day.dayIndex)) {
      byDayIndex.set(day.dayIndex, day);
    }
  }

  const days = Array.from(byDayIndex.values()).sort(
    (a, b) => a.dayIndex - b.dayIndex
  );

  if (days.length === 0) {
    return yearInt ? String(yearInt) : null;
  }

  const runs: DateRun[] = [];
  for (const day of days) {
    const lastRun = runs[runs.length - 1];
    if (lastRun && day.dayIndex === lastRun.end.dayIndex + 1) {
      lastRun.end = day;
    } else {
      runs.push({ start: day, end: day });
    }
  }

  if (runs.length === 1) {
    return formatDateRunBody(runs[0], {
      includeMonth: true,
      includeYear: true,
    });
  }

  const allSameYear = days.every((d) => d.year === days[0].year);
  if (allSameYear) {
    const parts = runs.map((run, idx) => {
      const prevEndMonth = idx > 0 ? runs[idx - 1].end.month : -1;
      const includeMonth = idx === 0 || run.start.month !== prevEndMonth;
      return formatDateRunBody(run, {
        includeMonth,
        includeYear: false,
      });
    });
    return `${joinWithAmpersand(parts)}, ${days[0].year}`;
  }

  const parts = runs.map((run) =>
    formatDateRunBody(run, { includeMonth: true, includeYear: true })
  );
  return joinWithAmpersand(parts);
}

/**
 * Extracts a short day pill label from a child event name
 * (e.g. "Ahon 16 (Day 1)" -> "Day 1", "Bwelta Balentong 10 - Day 2" -> "Day 2").
 */
export function extractDayShortLabel(
  eventName: string,
  indexFallback: number
): string {
  const dayMatch = eventName.match(/\b(day\s*\d+|night\s*\d+|part\s*\d+)\b/i);
  if (dayMatch) {
    const raw = dayMatch[1].replace(/\s+/g, " ").trim();
    return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  }
  const parenMatch = eventName.match(/\(([^)]+)\)\s*$/);
  if (parenMatch && parenMatch[1].trim().length <= 16) {
    return parenMatch[1].trim();
  }
  return `Day ${indexFallback + 1}`;
}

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

const STAGE_ORDER: Array<{ pattern: RegExp; rank: number }> = [
  { pattern: /^elims?$|^elimination/i, rank: 1 },
  { pattern: /^round\s*1$/i, rank: 1 },
  { pattern: /^round\s*of\s*16$/i, rank: 1 },
  { pattern: /^round\s*2$/i, rank: 2 },
  { pattern: /^quarter/i, rank: 3 },
  { pattern: /^round\s*3$/i, rank: 3 },
  { pattern: /^semi/i, rank: 4 },
  { pattern: /^3rd|^third|^battle\s*for\s*3rd/i, rank: 5 },
  { pattern: /^finals?$|^championship$/i, rank: 6 },
];

export function getTournamentStageRank(
  stage: string | null | undefined
): number {
  if (!stage) return 0;
  const trimmed = stage.trim();
  for (const entry of STAGE_ORDER) {
    if (entry.pattern.test(trimmed)) return entry.rank;
  }
  return 2;
}

export function analyzeBattleDecision({
  participants,
  winner,
  judgments,
  isPromo,
  isTryout,
  isUpcoming,
}: {
  participants: EventBattleParticipantRef[];
  winner: string[];
  judgments: Array<{ votedForTeam: string | null }>;
  isPromo: boolean;
  isTryout: boolean;
  isUpcoming: boolean;
}): {
  winnerTeamSides: string[];
  winnerLabel: string | null;
  isNoShow: boolean;
  isDraw: boolean;
  isJudged: boolean;
  scoreLabel: string | null;
  winningVotes: number;
  losingVotes: number;
  totalVotes: number;
  voteMargin: number | null;
  decisionKind: EventBattleDecisionKind;
} {
  const lowered = winner.map((w) => w.toLowerCase());
  const isNoShow = lowered.some((w) => w === "no show" || w === "no-show");
  const isDrawToken = lowered.some((w) => w === "draw" || w === "tie");
  const isUnjudgedToken = lowered.includes("unjudged");

  const officialSides = new Set<string>();
  const namesBySide = new Map<string, string[]>();
  for (const p of participants) {
    if (p.isUnofficial) continue;
    const side = p.teamSide || "1";
    officialSides.add(side);
    const list = namesBySide.get(side) || [];
    list.push(p.billedAs || p.stageName);
    namesBySide.set(side, list);
  }

  const winnerTeamSides = winner.filter((w) => officialSides.has(w));

  // Tally votes by team side
  const voteCounts = new Map<string, number>();
  let totalVotes = 0;
  for (const j of judgments) {
    const side = (j.votedForTeam || "").trim();
    if (!side) continue;
    const sideLower = side.toLowerCase();
    if (sideLower === "unjudged") continue;
    totalVotes += 1;
    if (sideLower === "draw" || sideLower === "tie") continue;
    voteCounts.set(side, (voteCounts.get(side) || 0) + 1);
  }

  const sortedSideCounts = Array.from(voteCounts.entries()).sort(
    (a, b) => b[1] - a[1]
  );

  let winningVotes = 0;
  let losingVotes = 0;
  let scoreLabel: string | null = null;
  let voteMargin: number | null = null;

  if (sortedSideCounts.length >= 1 && totalVotes > 0) {
    if (winnerTeamSides.length === 1) {
      const winSide = winnerTeamSides[0];
      winningVotes = voteCounts.get(winSide) || 0;
      losingVotes = Array.from(voteCounts.entries())
        .filter(([side]) => side !== winSide)
        .reduce((sum, [, count]) => sum + count, 0);
    } else {
      winningVotes = sortedSideCounts[0][1];
      losingVotes = sortedSideCounts
        .slice(1)
        .reduce((sum, [, count]) => sum + count, 0);
    }

    if (winningVotes > 0 || losingVotes > 0) {
      const high = Math.max(winningVotes, losingVotes);
      const low = Math.min(winningVotes, losingVotes);
      scoreLabel = `${high}-${low}`;
      voteMargin = Math.abs(winningVotes - losingVotes);
    }
  }

  const isDraw =
    isDrawToken ||
    (winnerTeamSides.length === 0 &&
      !isPromo &&
      !isTryout &&
      !isUpcoming &&
      !isUnjudgedToken &&
      totalVotes > 0 &&
      winningVotes > 0 &&
      winningVotes === losingVotes);

  let winnerLabel: string | null = null;
  if (winnerTeamSides.length > 0) {
    winnerLabel = winnerTeamSides
      .map((side) => (namesBySide.get(side) || []).join(" / "))
      .filter(Boolean)
      .join(" & ");
  } else if (isDraw) {
    winnerLabel = "Draw";
  } else if (isNoShow) {
    winnerLabel = "No-Show";
  }

  let decisionKind: EventBattleDecisionKind = "unjudged";
  if (isUpcoming) {
    decisionKind = "upcoming";
  } else if (isTryout) {
    decisionKind = "tryout";
  } else if (isPromo) {
    decisionKind = "promo";
  } else if (isNoShow) {
    decisionKind = "no-show";
  } else if (isDraw) {
    decisionKind = "draw";
  } else if (isUnjudgedToken) {
    decisionKind = "unjudged";
  } else if (winnerTeamSides.length > 0) {
    if (totalVotes > 0 && winningVotes > 0 && losingVotes === 0) {
      decisionKind = "unanimous";
    } else if (totalVotes > 0 && voteMargin === 1) {
      decisionKind = "close-1-vote";
    } else if (totalVotes > 0 && voteMargin !== null && voteMargin >= 2) {
      decisionKind = "clear-split";
    } else {
      decisionKind = "decided-unscored";
    }
  }

  const isJudged =
    decisionKind === "unanimous" ||
    decisionKind === "clear-split" ||
    decisionKind === "close-1-vote" ||
    decisionKind === "decided-unscored" ||
    decisionKind === "draw";

  return {
    winnerTeamSides,
    winnerLabel,
    isNoShow,
    isDraw,
    isJudged,
    scoreLabel,
    winningVotes,
    losingVotes,
    totalVotes,
    voteMargin,
    decisionKind,
  };
}

export function formatDurationShort(seconds: number): string {
  if (!seconds || seconds <= 0) return "—";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatRuntimeSummary(seconds: number): string {
  if (!seconds || seconds <= 0) return "—";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.round((seconds % 3600) / 60);
  if (hrs > 0) {
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  }
  return `${Math.max(1, mins)}m`;
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function resolveParticipantOutcome(
  battle: EventBattleItem,
  participant: EventBattleParticipantRef
): EventRosterOutcome {
  if (battle.isUpcoming) return "upcoming";
  if (participant.isUnofficial) return "unofficial";
  if (battle.isTryout) return "tryout";
  if (battle.isPromo) return "promo";
  if (battle.isDraw) return "draw";
  if (battle.winnerTeamSides.length === 0) return "unjudged";
  return battle.winnerTeamSides.includes(participant.teamSide) ? "win" : "loss";
}

function buildSplitBuckets(
  counts: Map<string, { label: string; count: number }>,
  total: number
): EventSplitBucket[] {
  if (total <= 0) return [];
  return Array.from(counts.entries())
    .map(([key, entry]) => ({
      key,
      label: entry.label,
      count: entry.count,
      pct: Math.round((entry.count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function buildEventCardStats({
  event,
  battles,
  childDays = [],
}: {
  event: Pick<EventDetailData, "eventName" | "slug" | "poster">;
  battles: EventBattleItem[];
  childDays?: EventDayRef[];
}): EventCardStats {
  const totalBattles = battles.length;
  let uploadedBattles = 0;
  let upcomingBattles = 0;
  let totalViews = 0;
  let totalDurationSeconds = 0;
  let durationBattlesCount = 0;

  const viewedValues: number[] = [];
  const viewsDistribution: EventBattleItem[] = [];

  let longestBattle: EventBattleItem | null = null;
  let shortestBattle: EventBattleItem | null = null;
  let mostViewed: EventBattleItem | null = null;
  let closestDecision: EventBattleItem | null = null;
  let featuredTournamentMatch: EventBattleItem | null = null;

  // Judging counters
  let judgedCount = 0;
  let scoredCount = 0;
  let unanimousCount = 0;
  let clearSplitCount = 0;
  let closeOneVoteCount = 0;
  let drawCount = 0;
  let decidedUnscoredCount = 0;
  let otherCount = 0;
  let totalJudgeVotes = 0;
  let panelBattlesCount = 0;

  // Aggregations
  const tournamentsMap = new Map<
    string,
    {
      id: string;
      name: string;
      slug: string;
      year: number | null;
      logoUrl: string | null;
      stages: Set<string>;
      battlesCount: number;
      hasFinals: boolean;
    }
  >();

  const rosterMap = new Map<string, EventRosterMember>();
  const judgesMap = new Map<string, EventJudgeSummary>();
  const hostsMap = new Map<string, EventHostSummary>();

  const formatCounts = new Map<string, { label: string; count: number }>();
  const vocalCounts = new Map<string, { label: string; count: number }>();
  const classCounts = new Map<string, { label: string; count: number }>();

  for (const battle of battles) {
    if (battle.isUploaded) uploadedBattles += 1;
    if (battle.isUpcoming) upcomingBattles += 1;

    if (battle.viewCount > 0) {
      totalViews += battle.viewCount;
      viewedValues.push(battle.viewCount);
      viewsDistribution.push(battle);
      if (!mostViewed || battle.viewCount > mostViewed.viewCount) {
        mostViewed = battle;
      }
    }

    if (battle.durationSeconds > 0) {
      totalDurationSeconds += battle.durationSeconds;
      durationBattlesCount += 1;
      if (
        !longestBattle ||
        battle.durationSeconds > longestBattle.durationSeconds
      ) {
        longestBattle = battle;
      }
      if (
        !shortestBattle ||
        battle.durationSeconds < shortestBattle.durationSeconds
      ) {
        shortestBattle = battle;
      }
    }

    // Judging breakdown
    if (battle.isJudged) judgedCount += 1;
    if (battle.totalVotes > 0) {
      totalJudgeVotes += battle.totalVotes;
      panelBattlesCount += 1;
    }

    switch (battle.decisionKind) {
      case "unanimous":
        scoredCount += 1;
        unanimousCount += 1;
        break;
      case "clear-split":
        scoredCount += 1;
        clearSplitCount += 1;
        break;
      case "close-1-vote":
        scoredCount += 1;
        closeOneVoteCount += 1;
        break;
      case "draw":
        if (battle.totalVotes > 0) scoredCount += 1;
        drawCount += 1;
        break;
      case "decided-unscored":
        decidedUnscoredCount += 1;
        break;
      default:
        otherCount += 1;
        break;
    }

    // Closest decision selection: prefer smallest non-zero vote margin, then largest panel, then most views
    if (
      battle.voteMargin !== null &&
      battle.totalVotes >= 3 &&
      (battle.decisionKind === "close-1-vote" ||
        battle.decisionKind === "clear-split" ||
        battle.decisionKind === "draw")
    ) {
      const candidateRank = battle.decisionKind === "draw" ? 0 : battle.voteMargin;
      const currentRank = closestDecision
        ? closestDecision.decisionKind === "draw"
          ? 0
          : closestDecision.voteMargin ?? 99
        : 99;

      if (
        !closestDecision ||
        candidateRank < currentRank ||
        (candidateRank === currentRank &&
          battle.totalVotes > closestDecision.totalVotes) ||
        (candidateRank === currentRank &&
          battle.totalVotes === closestDecision.totalVotes &&
          battle.viewCount > closestDecision.viewCount)
      ) {
        closestDecision = battle;
      }
    }

    // Tournament summary & featured tournament match
    if (battle.tournament) {
      const t = battle.tournament;
      let entry = tournamentsMap.get(t.id);
      if (!entry) {
        entry = {
          id: t.id,
          name: t.name,
          slug: t.slug,
          year: t.year,
          logoUrl: t.logoUrl,
          stages: new Set<string>(),
          battlesCount: 0,
          hasFinals: false,
        };
        tournamentsMap.set(t.id, entry);
      }
      entry.battlesCount += 1;
      if (t.stage) {
        entry.stages.add(t.stage);
        if (isTournamentFinalsStage(t.stage)) {
          entry.hasFinals = true;
        }
      }

      const candidateStageRank = getTournamentStageRank(t.stage);
      const currentStageRank = featuredTournamentMatch
        ? getTournamentStageRank(featuredTournamentMatch.tournament?.stage)
        : -1;
      if (
        !featuredTournamentMatch ||
        candidateStageRank > currentStageRank ||
        (candidateStageRank === currentStageRank &&
          battle.viewCount > featuredTournamentMatch.viewCount)
      ) {
        featuredTournamentMatch = battle;
      }
    }

    // Format / Vocal / Class splits
    const rawFormat = battle.matchFormat?.trim().toLowerCase() || "";
    if (rawFormat) {
      const is1v1 = rawFormat === "1v1" || rawFormat === "1v1_noshow";
      const key = is1v1 ? "1v1" : rawFormat === "2v2" ? "2v2" : "multi";
      const label = is1v1
        ? "1v1"
        : rawFormat === "2v2"
          ? "2v2"
          : formatMatchFormat(rawFormat);
      const curr = formatCounts.get(key) || { label, count: 0 };
      curr.count += 1;
      formatCounts.set(key, curr);
    }

    const rawVocal = battle.vocalFormat?.trim().toLowerCase() || "";
    if (rawVocal) {
      const label = formatMatchFormat(rawVocal);
      const curr = vocalCounts.get(rawVocal) || { label, count: 0 };
      curr.count += 1;
      vocalCounts.set(rawVocal, curr);
    }

    const classKey = battle.battleClass;
    const classLabel =
      classKey === "tournament"
        ? "Tournament"
        : classKey === "promo"
          ? "Promo"
          : classKey === "tryout"
            ? "Tryout"
            : "Standard";
    const currClass = classCounts.get(classKey) || {
      label: classLabel,
      count: 0,
    };
    currClass.count += 1;
    classCounts.set(classKey, currClass);

    // Roster (Emcees on the card)
    for (const p of battle.participants) {
      const key = p.emceeId || `guest:${p.stageName.toLowerCase()}`;
      const outcome = resolveParticipantOutcome(battle, p);
      let member = rosterMap.get(key);
      if (!member) {
        member = {
          key,
          emceeId: p.emceeId,
          stageName: p.stageName,
          slug: p.slug,
          avatarUrl: p.avatarUrl,
          billedAs: p.billedAs,
          battles: [],
          winsCount: 0,
          lossesCount: 0,
          drawsCount: 0,
        };
        rosterMap.set(key, member);
      }
      if (!member.battles.some((b) => b.battleId === battle.id)) {
        member.battles.push({
          battleId: battle.id,
          battleSlug: battle.slug,
          matchupLabel: battle.matchupLabel,
          outcome,
          scoreLabel: battle.scoreLabel,
          dayLabel: battle.dayLabel,
        });
        if (outcome === "win") member.winsCount += 1;
        else if (outcome === "loss") member.lossesCount += 1;
        else if (outcome === "draw") member.drawsCount += 1;
      }
    }

    // Judges Panel
    const seenJudgeInBattle = new Set<string>();
    for (const j of battle.judges) {
      const key = j.emceeId
        ? `emcee:${j.emceeId}`
        : `judge:${j.judgeId || j.name.toLowerCase()}`;
      if (seenJudgeInBattle.has(key)) continue;
      seenJudgeInBattle.add(key);

      let judgeEntry = judgesMap.get(key);
      if (!judgeEntry) {
        judgeEntry = {
          key,
          judgeId: j.judgeId,
          emceeId: j.emceeId,
          name: j.name,
          slug: j.slug,
          avatarUrl: j.avatarUrl,
          battlesJudgedCount: 0,
          battleSlugs: [],
        };
        judgesMap.set(key, judgeEntry);
      }
      judgeEntry.battlesJudgedCount += 1;
      judgeEntry.battleSlugs.push(battle.slug);
    }

    // Hosts
    if (battle.host && battle.host.name) {
      const key = battle.host.emceeId
        ? `emcee:${battle.host.emceeId}`
        : `guest:${battle.host.name.toLowerCase()}`;
      let hostEntry = hostsMap.get(key);
      if (!hostEntry) {
        hostEntry = {
          key,
          emceeId: battle.host.emceeId,
          name: battle.host.name,
          slug: battle.host.slug,
          avatarUrl: battle.host.avatarUrl,
          battlesHostedCount: 0,
        };
        hostsMap.set(key, hostEntry);
      }
      hostEntry.battlesHostedCount += 1;
    }
  }

  // Deduplicated poster gallery: event poster -> child day posters -> battle matchup posters
  const posters: EventPosterGalleryItem[] = [];
  const seenPosterUrls = new Set<string>();

  if (event.poster?.url) {
    seenPosterUrls.add(event.poster.url);
    posters.push({
      id: `event-poster-${event.slug}`,
      url: event.poster.url,
      alt: event.poster.alt || event.eventName,
      caption: event.poster.caption || event.eventName,
      credit: event.poster.credit,
      sourceUrl: event.poster.sourceUrl,
      kind: "event",
      badgeLabel: "Event Poster",
      isMain: true,
    });
  }

  for (const day of childDays) {
    if (day.poster?.url && !seenPosterUrls.has(day.poster.url)) {
      seenPosterUrls.add(day.poster.url);
      posters.push({
        id: `day-poster-${day.id}`,
        url: day.poster.url,
        alt: day.poster.alt || day.eventName,
        caption: day.poster.caption || day.eventName,
        credit: day.poster.credit,
        sourceUrl: day.poster.sourceUrl,
        kind: "day",
        badgeLabel: day.shortLabel,
        daySlug: day.slug,
      });
    }
  }

  for (const battle of battles) {
    for (const bp of battle.posters) {
      if (!bp.url || seenPosterUrls.has(bp.url)) continue;
      seenPosterUrls.add(bp.url);
      posters.push({
        id: `battle-poster-${battle.id}-${bp.id}`,
        url: bp.url,
        alt: bp.alt || battle.matchupLabel,
        caption: bp.caption || battle.matchupLabel,
        credit: bp.credit,
        sourceUrl: bp.sourceUrl,
        kind: "battle",
        badgeLabel: battle.dayLabel
          ? `${battle.dayLabel} · Matchup`
          : "Matchup Poster",
        battleSlug: battle.slug,
      });
    }
  }

  const tournaments: EventTournamentSummary[] = Array.from(
    tournamentsMap.values()
  )
    .map((t) => ({
      id: t.id,
      name: t.name,
      slug: t.slug,
      year: t.year,
      logoUrl: t.logoUrl,
      stages: Array.from(t.stages).sort(
        (a, b) => getTournamentStageRank(b) - getTournamentStageRank(a)
      ),
      battlesCount: t.battlesCount,
      hasFinals: t.hasFinals,
    }))
    .sort(
      (a, b) =>
        Number(b.hasFinals) - Number(a.hasFinals) ||
        b.battlesCount - a.battlesCount ||
        a.name.localeCompare(b.name)
    );

  const roster = Array.from(rosterMap.values()).sort(
    (a, b) =>
      b.battles.length - a.battles.length ||
      b.winsCount - a.winsCount ||
      a.stageName.localeCompare(b.stageName)
  );

  const judges = Array.from(judgesMap.values()).sort(
    (a, b) =>
      b.battlesJudgedCount - a.battlesJudgedCount ||
      a.name.localeCompare(b.name)
  );

  const hosts = Array.from(hostsMap.values()).sort(
    (a, b) =>
      b.battlesHostedCount - a.battlesHostedCount ||
      a.name.localeCompare(b.name)
  );

  const avgViews =
    viewedValues.length > 0 ? Math.round(totalViews / viewedValues.length) : 0;
  const medianViews = computeMedian(viewedValues);
  const peakViews = viewedValues.length > 0 ? Math.max(...viewedValues) : 0;
  const avgDurationSeconds =
    durationBattlesCount > 0
      ? Math.round(totalDurationSeconds / durationBattlesCount)
      : 0;

  const decidedScored = unanimousCount + clearSplitCount + closeOneVoteCount;
  const judgingBreakdown: EventJudgingBreakdown = {
    totalBattles,
    judgedCount,
    scoredCount,
    unanimousCount,
    clearSplitCount,
    closeOneVoteCount,
    drawCount,
    decidedUnscoredCount,
    otherCount,
    totalJudgeVotes,
    avgPanelSize:
      panelBattlesCount > 0
        ? Math.round((totalJudgeVotes / panelBattlesCount) * 10) / 10
        : null,
    unanimousRate:
      decidedScored > 0
        ? Math.round((unanimousCount / decidedScored) * 100)
        : null,
  };

  const highlights: EventCardHighlights = {
    mostViewed,
    closestDecision,
    featuredTournamentMatch,
    longestBattle,
  };

  return {
    totalBattles,
    uploadedBattles,
    upcomingBattles,
    totalViews,
    avgViews,
    medianViews,
    peakViews,
    totalDurationSeconds,
    avgDurationSeconds,
    longestBattle,
    shortestBattle:
      durationBattlesCount >= 2 ? shortestBattle : null,
    uniqueEmceesCount: roster.length,
    uniqueJudgesCount: judges.length,
    uniqueHostsCount: hosts.length,
    tournaments,
    roster,
    judges,
    hosts,
    posters,
    judgingBreakdown,
    formatSplits: buildSplitBuckets(formatCounts, totalBattles),
    vocalSplits: buildSplitBuckets(vocalCounts, totalBattles),
    classSplits: buildSplitBuckets(classCounts, totalBattles),
    viewsDistribution,
    highlights,
  };
}

export function hasEventStatsTabContent(stats: EventCardStats): boolean {
  if (stats.totalBattles < 3) return false;
  const hasViews = stats.viewsDistribution.length >= 3;
  const hasJudging = stats.judgingBreakdown.scoredCount >= 2;
  const hasRuntime = stats.totalDurationSeconds > 0 && stats.longestBattle !== null;
  const hasSplits =
    stats.formatSplits.length >= 2 ||
    stats.vocalSplits.length >= 2 ||
    stats.classSplits.length >= 2;

  return hasViews || hasJudging || hasRuntime || hasSplits;
}

export function resolveSeriesNavigation(editions: EventSeriesEdition[]): {
  prevEdition: EventSeriesEdition | null;
  nextEdition: EventSeriesEdition | null;
  currentEditionNumber: number | null;
} {
  const currentIdx = editions.findIndex((e) => e.isCurrent);
  if (currentIdx === -1) {
    return {
      prevEdition: null,
      nextEdition: null,
      currentEditionNumber: null,
    };
  }
  return {
    prevEdition: currentIdx > 0 ? editions[currentIdx - 1] : null,
    nextEdition:
      currentIdx < editions.length - 1 ? editions[currentIdx + 1] : null,
    currentEditionNumber: editions[currentIdx].editionNumber,
  };
}

export function buildNaturalEventSynopsis(
  event: EventDetailData,
  stats: EventCardStats
): string {
  const leagueLabel =
    event.organizers.length > 0
      ? event.organizers.map((o) => o.name).join(" × ")
      : null;

  const locationParts = [event.venueName, event.city, event.country].filter(
    Boolean
  );
  const locationText =
    locationParts.length > 0 ? ` at ${locationParts.join(", ")}` : "";
  const dateText = event.formattedDate ? ` on ${event.formattedDate}` : "";

  const intro = leagueLabel
    ? `${event.eventName} is a ${leagueLabel} battle rap event${
        event.isUpcoming ? " scheduled" : " held"
      }${dateText}${locationText}.`
    : `${event.eventName} is a battle rap event${
        event.isUpcoming ? " scheduled" : " held"
      }${dateText}${locationText}.`;

  if (stats.totalBattles === 0) {
    return intro;
  }

  const cardParts: string[] = [];
  if (event.isMultiDayParent && event.childDays.length > 1) {
    cardParts.push(
      `The ${event.childDays.length}-day card features ${stats.totalBattles} archived ${
        stats.totalBattles === 1 ? "battle" : "battles"
      }`
    );
  } else {
    cardParts.push(
      `The card features ${stats.totalBattles} archived ${
        stats.totalBattles === 1 ? "battle" : "battles"
      }`
    );
  }

  if (stats.uniqueEmceesCount > 0) {
    cardParts[0] += ` across ${stats.uniqueEmceesCount} emcees`;
  }

  if (stats.tournaments.length > 0) {
    const tNames = stats.tournaments.map((t) => t.name).slice(0, 2).join(" and ");
    cardParts.push(`including ${tNames} tournament action`);
  }

  if (stats.totalViews > 0) {
    cardParts.push(`totalling ${formatViews(stats.totalViews)} YouTube views`);
  }

  return `${intro} ${cardParts.join(", ")}.`;
}
