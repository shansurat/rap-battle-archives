import { formatViews } from "@/lib/utils";
import type {
  EmceeBattleItem,
  EmceeBattleOutcome,
  EmceeCareerStats,
  EmceeFormatSplits,
  EmceeHostedBattle,
  EmceeJudgeVoteSummary,
  EmceeJudgedBattle,
  EmceeJudgingCoverage,
  EmceeJudgingStats,
  EmceeLeagueAffiliation,
  EmceeLeagueSummary,
  EmceeOpponentStat,
  EmceePartnerStat,
  EmceeProfileData,
  EmceeRecordSummary,
  EmceeSplitBucket,
  EmceeStreak,
  EmceeTournamentPlacementInput,
  EmceeTournamentRun,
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

export function resolveBattleOutcome({
  myTeamSide,
  isUnofficial,
  isPromo,
  isTryout,
  winner,
  isUpcoming,
}: {
  myTeamSide: string;
  isUnofficial: boolean;
  isPromo: boolean;
  isTryout: boolean;
  winner: string[];
  isUpcoming: boolean;
}): EmceeBattleOutcome {
  if (isUpcoming) return "upcoming";
  if (isUnofficial) return "unofficial";
  if (isTryout) return "tryout";
  if (isPromo) return "promo";

  const lowered = winner.map((w) => w.toLowerCase());
  if (lowered.includes("unjudged")) return "unjudged";
  if (lowered.includes("draw") || lowered.includes("tie")) return "draw";

  if (winner.length === 0) return "unjudged";
  if (winner.includes(myTeamSide)) return "win";

  return "loss";
}

export function computeBattleVoteBreakdown({
  myTeamSide,
  judgments,
}: {
  myTeamSide: string;
  judgments: Array<{ voted_for_team?: string | null }>;
}): {
  votesForMe: number;
  votesAgainstMe: number;
  judgmentsCount: number;
  scoreLabel: string | null;
  isUnanimous: boolean;
  isSplit: boolean;
} {
  let votesForMe = 0;
  let votesAgainstMe = 0;
  let validCount = 0;

  for (const j of judgments) {
    const side = (j.voted_for_team || "").trim();
    if (!side) continue;
    const lower = side.toLowerCase();
    if (lower === "unjudged") continue;
    validCount += 1;
    if (lower === "draw" || lower === "tie") continue;
    if (side === myTeamSide) {
      votesForMe += 1;
    } else {
      votesAgainstMe += 1;
    }
  }

  if (validCount === 0 || (votesForMe === 0 && votesAgainstMe === 0)) {
    return {
      votesForMe: 0,
      votesAgainstMe: 0,
      judgmentsCount: validCount,
      scoreLabel: null,
      isUnanimous: false,
      isSplit: false,
    };
  }

  const high = Math.max(votesForMe, votesAgainstMe);
  const low = Math.min(votesForMe, votesAgainstMe);
  const scoreLabel = `${high}-${low}`;
  const isUnanimous = votesForMe > 0 && votesAgainstMe === 0;
  const isSplit = votesForMe > votesAgainstMe && votesAgainstMe > 0;

  return {
    votesForMe,
    votesAgainstMe,
    judgmentsCount: validCount,
    scoreLabel,
    isUnanimous,
    isSplit,
  };
}

function buildRecordSummary(battles: EmceeBattleItem[]): EmceeRecordSummary {
  let wins = 0;
  let losses = 0;
  let draws = 0;
  let unanimousWins = 0;
  let splitWins = 0;

  for (const b of battles) {
    if (b.outcome === "win") {
      wins += 1;
      if (b.isUnanimous) unanimousWins += 1;
      else if (b.isSplit) splitWins += 1;
    } else if (b.outcome === "loss") {
      losses += 1;
    } else if (b.outcome === "draw") {
      draws += 1;
    }
  }

  const judgedCount = wins + losses + draws;
  const decided = wins + losses;
  const winRate = decided > 0 ? Math.round((wins / decided) * 100) : null;

  return {
    wins,
    losses,
    draws,
    judgedCount,
    winRate,
    unanimousWins,
    splitWins,
  };
}

function computeCurrentStreak(
  chronologicalDescBattles: EmceeBattleItem[]
): EmceeStreak | null {
  let streakType: "win" | "loss" | null = null;
  let count = 0;

  for (const b of chronologicalDescBattles) {
    if (b.outcome !== "win" && b.outcome !== "loss") continue;
    if (!streakType) {
      streakType = b.outcome;
      count = 1;
    } else if (b.outcome === streakType) {
      count += 1;
    } else {
      break;
    }
  }

  return streakType && count > 0 ? { type: streakType, count } : null;
}

const STAGE_ORDER: Array<{ pattern: RegExp; rank: number; label: string }> = [
  { pattern: /^elims?$|^elimination/i, rank: 1, label: "Elimination" },
  { pattern: /^round\s*1$/i, rank: 1, label: "Round 1" },
  { pattern: /^round\s*of\s*16$/i, rank: 1, label: "Round of 16" },
  { pattern: /^round\s*2$/i, rank: 2, label: "Round 2" },
  { pattern: /^quarter/i, rank: 3, label: "Quarterfinals" },
  { pattern: /^round\s*3$/i, rank: 3, label: "Round 3" },
  { pattern: /^semi/i, rank: 4, label: "Semifinals" },
  { pattern: /^3rd|^third|^battle\s*for\s*3rd/i, rank: 5, label: "3rd Place" },
  { pattern: /^finals?$|^championship$/i, rank: 6, label: "Finals" },
];

export function getTournamentStageRank(stage: string | null | undefined): number {
  if (!stage) return 0;
  const trimmed = stage.trim();
  for (const entry of STAGE_ORDER) {
    if (entry.pattern.test(trimmed)) return entry.rank;
  }
  return 2;
}

export function buildTournamentRuns(
  battles: EmceeBattleItem[],
  placements: EmceeTournamentPlacementInput[],
  currentYear: number = new Date().getFullYear()
): EmceeTournamentRun[] {
  const byTournament = new Map<string, EmceeTournamentRun>();

  for (const p of placements) {
    byTournament.set(p.tournamentId, {
      tournamentId: p.tournamentId,
      name: p.name,
      slug: p.slug,
      year: p.year,
      logoUrl: p.logoUrl,
      posterUrl: p.posterUrl,
      organizationName: p.organizationName,
      organizationSlug: p.organizationSlug,
      organizationLogoUrl: p.organizationLogoUrl,
      placement: p.placement,
      furthestStage:
        p.placement === 1
          ? "Champion"
          : p.placement === 2
            ? "Runner-Up"
            : p.placement === 3
              ? "3rd Place"
              : null,
      isChampion: p.placement === 1,
      isRunnerUp: p.placement === 2,
      isOngoing: false,
      battles: [],
    });
  }

  for (const battle of battles) {
    const t = battle.tournament;
    if (!t) continue;
    let run = byTournament.get(t.id);
    if (!run) {
      run = {
        tournamentId: t.id,
        name: t.name,
        slug: t.slug,
        year: t.year,
        logoUrl: t.logoUrl,
        posterUrl: t.posterUrl,
        organizationName: t.organizationName,
        organizationSlug: t.organizationSlug,
        organizationLogoUrl: t.organizationLogoUrl,
        placement: null,
        furthestStage: null,
        isChampion: false,
        isRunnerUp: false,
        isOngoing: false,
        battles: [],
      };
      byTournament.set(t.id, run);
    }

    if (!run.battles.some((existing) => existing.id === battle.id)) {
      run.battles.push(battle);
    }
  }

  const runs: EmceeTournamentRun[] = [];
  for (const run of byTournament.values()) {
    // Sort battles inside each tournament by stage rank ascending, then date ascending
    run.battles.sort((a, b) => {
      const rankDiff =
        getTournamentStageRank(a.tournament?.stage) -
        getTournamentStageRank(b.tournament?.stage);
      if (rankDiff !== 0) return rankDiff;
      return a.effectiveDateMs - b.effectiveDateMs;
    });

    // Infer championship / runner-up / furthest stage from Finals battle if placements table wasn't populated
    const finalsBattle = run.battles.find((b) =>
      Boolean(b.tournament?.stage?.match(/^finals?$|^championship$/i))
    );

    if (finalsBattle && run.placement == null) {
      if (finalsBattle.outcome === "win") {
        run.placement = 1;
        run.isChampion = true;
      } else if (finalsBattle.outcome === "loss") {
        run.placement = 2;
        run.isRunnerUp = true;
      }
    }

    if (!run.furthestStage) {
      if (run.isChampion) {
        run.furthestStage = "Champion";
      } else if (run.isRunnerUp) {
        run.furthestStage = "Runner-Up";
      } else if (run.battles.length > 0) {
        const deepest = run.battles[run.battles.length - 1];
        run.furthestStage = deepest.tournament?.stage || null;
      }
    }

    const hasUpcoming = run.battles.some((b) => b.outcome === "upcoming");
    const lastBattle = run.battles[run.battles.length - 1];
    run.isOngoing =
      run.placement == null &&
      (hasUpcoming ||
        (run.year != null &&
          run.year >= currentYear &&
          lastBattle?.outcome === "win"));

    runs.push(run);
  }

  runs.sort((a, b) => {
    const yearDiff = (b.year ?? 0) - (a.year ?? 0);
    if (yearDiff !== 0) return yearDiff;
    if (a.isChampion !== b.isChampion) return a.isChampion ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return runs;
}

export function buildLeagueBreakdown(
  affiliations: EmceeLeagueAffiliation[],
  battles: EmceeBattleItem[]
): EmceeLeagueSummary[] {
  const byOrg = new Map<string, EmceeLeagueSummary>();

  for (const aff of affiliations) {
    byOrg.set(aff.organizationId, {
      organizationId: aff.organizationId,
      name: aff.name,
      slug: aff.slug,
      logoUrl: aff.logoUrl,
      divisionName: aff.divisionName,
      debutYear: aff.debutYear,
      isActive: aff.isActive,
      battlesCount: 0,
      wins: 0,
      losses: 0,
      draws: 0,
    });
  }

  for (const battle of battles) {
    for (const org of battle.organizers) {
      let summary = byOrg.get(org.id);
      if (!summary) {
        summary = {
          organizationId: org.id,
          name: org.name,
          slug: org.slug,
          logoUrl: org.logoUrl,
          divisionName: null,
          debutYear: battle.yearInt,
          isActive: null,
          battlesCount: 0,
          wins: 0,
          losses: 0,
          draws: 0,
        };
        byOrg.set(org.id, summary);
      } else {
        if (!summary.logoUrl && org.logoUrl) summary.logoUrl = org.logoUrl;
        if (!summary.slug && org.slug) summary.slug = org.slug;
        if (
          battle.yearInt &&
          (!summary.debutYear || battle.yearInt < summary.debutYear)
        ) {
          summary.debutYear = battle.yearInt;
        }
      }

      summary.battlesCount += 1;
      if (battle.outcome === "win") summary.wins += 1;
      else if (battle.outcome === "loss") summary.losses += 1;
      else if (battle.outcome === "draw") summary.draws += 1;
    }
  }

  return Array.from(byOrg.values()).sort((a, b) => {
    if (b.battlesCount !== a.battlesCount) return b.battlesCount - a.battlesCount;
    return a.name.localeCompare(b.name);
  });
}

export function buildJudgingStats(
  judgedBattles: EmceeJudgedBattle[]
): EmceeJudgingStats {
  let decidedJudged = 0;
  let majorityCount = 0;
  let dissentCount = 0;
  const leagueSet = new Set<string>();

  for (const j of judgedBattles) {
    if (j.leagueName) leagueSet.add(j.leagueName);
    if (j.alignment === "majority") {
      decidedJudged += 1;
      majorityCount += 1;
    } else if (j.alignment === "dissent") {
      decidedJudged += 1;
      dissentCount += 1;
    }
  }

  const majorityRate =
    decidedJudged > 0
      ? Math.round((majorityCount / decidedJudged) * 100)
      : null;

  return {
    totalJudged: judgedBattles.length,
    decidedJudged,
    majorityCount,
    dissentCount,
    majorityRate,
    leaguesJudged: Array.from(leagueSet).sort((a, b) => a.localeCompare(b)),
  };
}

function formatVocalStyleLabel(raw: string): string {
  const normalized = raw.trim().toLowerCase();
  if (normalized === "a_cappella" || normalized === "acappella") {
    return "A Cappella";
  }
  if (normalized === "beat" || normalized === "with_beat") {
    return "With Beat";
  }
  if (normalized === "freestyle") {
    return "Freestyle";
  }
  return normalized
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function buildJudgeVoteSummary(
  battles: EmceeBattleItem[]
): EmceeJudgeVoteSummary {
  let votesFor = 0;
  let votesAgainst = 0;
  let scoredBattlesCount = 0;

  for (const b of battles) {
    if (b.outcome !== "win" && b.outcome !== "loss" && b.outcome !== "draw") {
      continue;
    }
    const total = (b.votesForMe || 0) + (b.votesAgainstMe || 0);
    if (total <= 0) continue;
    votesFor += b.votesForMe || 0;
    votesAgainst += b.votesAgainstMe || 0;
    scoredBattlesCount += 1;
  }

  const totalVotes = votesFor + votesAgainst;
  const voteSharePct =
    totalVotes > 0 ? Math.round((votesFor / totalVotes) * 100) : null;

  return {
    votesFor,
    votesAgainst,
    voteSharePct,
    scoredBattlesCount,
  };
}

function buildFormatSplits(battles: EmceeBattleItem[]): EmceeFormatSplits {
  const pastBattles = battles.filter((b) => b.outcome !== "upcoming");

  const solo1v1Battles = pastBattles.filter(
    (b) => (b.matchFormat || "").toLowerCase() === "1v1"
  );
  const multiFormatBattles = pastBattles.filter((b) => {
    const fmt = (b.matchFormat || "").trim().toLowerCase();
    return Boolean(fmt) && fmt !== "1v1";
  });

  const tournamentBattles = pastBattles.filter((b) => Boolean(b.tournament));
  const standardBattles = pastBattles.filter(
    (b) =>
      !b.tournament && !b.isPromo && !b.isTryout && !b.isUnofficial
  );

  const vocalMap = new Map<string, EmceeBattleItem[]>();
  for (const b of pastBattles) {
    const raw = (b.vocalFormat || "").trim().toLowerCase();
    if (!raw) continue;
    const list = vocalMap.get(raw) ?? [];
    list.push(b);
    vocalMap.set(raw, list);
  }

  const vocalStyles: EmceeSplitBucket[] = Array.from(vocalMap.entries())
    .map(([key, list]) => ({
      key,
      label: formatVocalStyleLabel(key),
      count: list.length,
      record: buildRecordSummary(list),
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  return {
    solo1v1: {
      key: "1v1",
      label: "1v1 Solo",
      count: solo1v1Battles.length,
      record: buildRecordSummary(solo1v1Battles),
    },
    multiFormat: {
      key: "multi",
      label: "2v2 / Multi",
      count: multiFormatBattles.length,
      record: buildRecordSummary(multiFormatBattles),
    },
    tournament: {
      key: "tournament",
      label: "Tournament",
      count: tournamentBattles.length,
      record: buildRecordSummary(tournamentBattles),
    },
    standard: {
      key: "standard",
      label: "Standard",
      count: standardBattles.length,
      record: buildRecordSummary(standardBattles),
    },
    vocalStyles,
  };
}

function buildJudgingCoverage(
  battles: EmceeBattleItem[]
): EmceeJudgingCoverage {
  let recordedCount = 0;
  let missingResultCount = 0;

  for (const b of battles) {
    if (b.outcome === "win" || b.outcome === "loss" || b.outcome === "draw") {
      recordedCount += 1;
    } else if (
      b.outcome === "unjudged" &&
      b.isJudged &&
      !b.isPromo &&
      !b.isTryout &&
      !b.isUnofficial
    ) {
      missingResultCount += 1;
    }
  }

  return {
    eligibleJudgedCount: recordedCount + missingResultCount,
    recordedCount,
    missingResultCount,
  };
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export function buildEmceeCareerStats({
  affiliations,
  battles,
  placements,
  judgedBattles,
  hostedBattles,
  currentYear = new Date().getFullYear(),
}: {
  affiliations: EmceeLeagueAffiliation[];
  battles: EmceeBattleItem[];
  placements: EmceeTournamentPlacementInput[];
  judgedBattles: EmceeJudgedBattle[];
  hostedBattles: EmceeHostedBattle[];
  currentYear?: number;
}): EmceeCareerStats {
  const chronologicalDesc = [...battles].sort(
    (a, b) => b.effectiveDateMs - a.effectiveDateMs
  );

  const nonUpcomingDesc = chronologicalDesc.filter(
    (b) => b.outcome !== "upcoming"
  );
  const upcomingAsc = battles
    .filter((b) => b.outcome === "upcoming")
    .sort((a, b) => a.effectiveDateMs - b.effectiveDateMs);

  const totalBattles = battles.length;
  const totalViews = battles.reduce((sum, b) => sum + (b.viewCount || 0), 0);
  const viewedBattlesAsc = [...battles]
    .filter((b) => (b.viewCount || 0) > 0)
    .sort((a, b) => a.effectiveDateMs - b.effectiveDateMs);
  const uploadedBattlesCount = viewedBattlesAsc.length;
  const avgViews =
    uploadedBattlesCount > 0 ? Math.round(totalViews / uploadedBattlesCount) : 0;
  const medianViews = computeMedian(viewedBattlesAsc.map((b) => b.viewCount));
  const totalDurationSeconds = battles.reduce(
    (sum, b) => sum + (b.durationSeconds || 0),
    0
  );

  const overallRecord = buildRecordSummary(battles);
  const solo1v1Battles = battles.filter(
    (b) => (b.matchFormat || "").toLowerCase() === "1v1"
  );
  const solo1v1Record = buildRecordSummary(solo1v1Battles);
  const streak = computeCurrentStreak(nonUpcomingDesc);
  const recentForm = nonUpcomingDesc
    .filter(
      (b) => b.outcome === "win" || b.outcome === "loss" || b.outcome === "draw"
    )
    .slice(0, 5)
    .reverse();
  const judgeVotes = buildJudgeVoteSummary(battles);
  const formatSplits = buildFormatSplits(battles);
  const judgingCoverage = buildJudgingCoverage(battles);

  const years = battles
    .map((b) => b.yearInt)
    .filter((y): y is number => typeof y === "number" && y > 0);
  for (const aff of affiliations) {
    if (aff.debutYear && aff.debutYear > 0) years.push(aff.debutYear);
  }
  const activeYearStart = years.length > 0 ? Math.min(...years) : null;
  const activeYearEnd = years.length > 0 ? Math.max(...years) : null;

  const yearCountMap = new Map<number, number>();
  for (const b of battles) {
    if (typeof b.yearInt === "number" && b.yearInt > 0) {
      yearCountMap.set(b.yearInt, (yearCountMap.get(b.yearInt) ?? 0) + 1);
    }
  }
  const battleYears = Array.from(yearCountMap.keys()).sort((a, b) => a - b);
  let activityByYear: Array<{ year: number; count: number }> = [];
  if (battleYears.length >= 2) {
    const minY = battleYears[0];
    const maxY = battleYears[battleYears.length - 1];
    if (maxY - minY <= 30) {
      for (let y = minY; y <= maxY; y += 1) {
        activityByYear.push({ year: y, count: yearCountMap.get(y) ?? 0 });
      }
    } else {
      activityByYear = battleYears.map((y) => ({
        year: y,
        count: yearCountMap.get(y) ?? 0,
      }));
    }
  } else {
    activityByYear = battleYears.map((y) => ({
      year: y,
      count: yearCountMap.get(y) ?? 0,
    }));
  }

  const datedPastBattles = nonUpcomingDesc.filter((b) => b.effectiveDateMs > 0);
  const debutBattle =
    datedPastBattles.length > 0
      ? datedPastBattles[datedPastBattles.length - 1]
      : null;
  const latestBattle = nonUpcomingDesc[0] ?? null;

  const topBattle =
    [...battles].sort((a, b) => {
      if (b.viewCount !== a.viewCount) return b.viewCount - a.viewCount;
      return b.effectiveDateMs - a.effectiveDateMs;
    })[0] ?? null;

  const tournamentRuns = buildTournamentRuns(battles, placements, currentYear);
  const championships = tournamentRuns.filter((r) => r.isChampion);
  const leagueBreakdown = buildLeagueBreakdown(affiliations, battles);

  // Frequent opponents & tag-team partners
  const opponentMap = new Map<string, EmceeOpponentStat>();
  const partnerMap = new Map<string, EmceePartnerStat>();

  for (const battle of battles) {
    const seenOpponents = new Set<string>();
    for (const opp of battle.opponents) {
      const key = opp.emceeId || `guest:${opp.stageName.toLowerCase()}`;
      if (seenOpponents.has(key)) continue;
      seenOpponents.add(key);

      let entry = opponentMap.get(key);
      if (!entry) {
        entry = {
          emceeId: opp.emceeId,
          stageName: opp.stageName,
          slug: opp.slug,
          avatarUrl: opp.avatarUrl,
          battlesCount: 0,
          wins: 0,
          losses: 0,
          draws: 0,
        };
        opponentMap.set(key, entry);
      }
      entry.battlesCount += 1;
      if (battle.outcome === "win") entry.wins += 1;
      else if (battle.outcome === "loss") entry.losses += 1;
      else if (battle.outcome === "draw") entry.draws += 1;
    }

    const seenPartners = new Set<string>();
    for (const mate of battle.teammates) {
      const key = mate.emceeId || `guest:${mate.stageName.toLowerCase()}`;
      if (seenPartners.has(key)) continue;
      seenPartners.add(key);

      let entry = partnerMap.get(key);
      if (!entry) {
        entry = {
          emceeId: mate.emceeId,
          stageName: mate.stageName,
          slug: mate.slug,
          avatarUrl: mate.avatarUrl,
          battlesCount: 0,
          wins: 0,
          losses: 0,
          draws: 0,
        };
        partnerMap.set(key, entry);
      }
      entry.battlesCount += 1;
      if (battle.outcome === "win") entry.wins += 1;
      else if (battle.outcome === "loss") entry.losses += 1;
      else if (battle.outcome === "draw") entry.draws += 1;
    }
  }

  const frequentOpponents = Array.from(opponentMap.values())
    .filter((o) => o.battlesCount >= 2)
    .sort((a, b) => {
      if (b.battlesCount !== a.battlesCount) {
        return b.battlesCount - a.battlesCount;
      }
      return a.stageName.localeCompare(b.stageName);
    });

  const tagTeamPartners = Array.from(partnerMap.values()).sort((a, b) => {
    if (b.battlesCount !== a.battlesCount) {
      return b.battlesCount - a.battlesCount;
    }
    return a.stageName.localeCompare(b.stageName);
  });

  const judgingStats = buildJudgingStats(judgedBattles);

  return {
    totalBattles,
    totalViews,
    avgViews,
    medianViews,
    totalDurationSeconds,
    overallRecord,
    solo1v1Record,
    streak,
    recentForm,
    judgeVotes,
    formatSplits,
    viewsTrend: viewedBattlesAsc,
    judgingCoverage,
    activeYearStart,
    activeYearEnd,
    activityByYear,
    debutBattle,
    latestBattle,
    topBattle,
    upcomingBattle: upcomingAsc[0] ?? null,
    championships,
    tournamentRuns,
    leagueBreakdown,
    frequentOpponents,
    tagTeamPartners,
    judgingStats,
    hostedCount: hostedBattles.length,
  };
}

export function formatActiveSpan(
  start: number | null,
  end: number | null
): string | null {
  if (!start) return null;
  if (!end || start === end) return String(start);
  return `${start}–${end}`;
}

export function formatAgeFromDates(
  birthdate: string | null,
  deathDate: string | null,
  nowDate: Date = new Date()
): number | null {
  if (!birthdate) return null;
  const birth = new Date(birthdate.replace(" ", "T"));
  if (Number.isNaN(birth.getTime())) return null;
  const ref = deathDate ? new Date(deathDate.replace(" ", "T")) : nowDate;
  if (Number.isNaN(ref.getTime())) return null;

  let age = ref.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = ref.getUTCMonth() - birth.getUTCMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && ref.getUTCDate() < birth.getUTCDate())
  ) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

export function buildNaturalCareerSynopsis(
  profile: EmceeProfileData,
  stats: EmceeCareerStats
): string {
  const parts: string[] = [];

  const originClause = profile.hometown ? ` from ${profile.hometown}` : "";
  if (stats.totalBattles > 0) {
    const battleWord = stats.totalBattles === 1 ? "battle" : "battles";
    const viewsClause =
      stats.totalViews > 0
        ? ` totaling ${formatViews(stats.totalViews)} views`
        : "";
    const topLeagues = stats.leagueBreakdown
      .filter((l) => l.battlesCount > 0)
      .slice(0, 2)
      .map((l) => l.name);
    const leagueClause =
      topLeagues.length === 1
        ? ` in ${topLeagues[0]}`
        : topLeagues.length === 2
          ? ` across ${topLeagues[0]} and ${topLeagues[1]}`
          : "";

    parts.push(
      `${profile.stageName} is a battle rap emcee${originClause} with ${stats.totalBattles} recorded ${battleWord}${viewsClause}${leagueClause}.`
    );
  } else {
    parts.push(
      `${profile.stageName} is a battle rap emcee${originClause} archived on Bersus.`
    );
  }

  if (stats.championships.length === 1) {
    parts.push(
      `Tournament champion of ${stats.championships[0].name}.`
    );
  } else if (stats.championships.length > 1) {
    const titleNames = stats.championships
      .slice(0, 2)
      .map((c) => c.name)
      .join(" and ");
    parts.push(
      `${stats.championships.length}-time tournament champion, including ${titleNames}.`
    );
  } else if (stats.judgingStats.totalJudged >= 5) {
    parts.push(
      `Has also served as an official judge in ${stats.judgingStats.totalJudged} recorded battles.`
    );
  }

  return parts.join(" ");
}
