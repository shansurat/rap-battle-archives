import { formatViews } from "@/lib/utils";
import type {
  EmceeBattleItem,
  EmceeBattleOutcome,
  EmceeBusiestYear,
  EmceeCareerExtremes,
  EmceeCareerFirst,
  EmceeCareerFirstGroup,
  EmceeCareerFirstKind,
  EmceeCareerStats,
  EmceeDecisionMarginBucket,
  EmceeDecisionMarginBucketKey,
  EmceeDecisionMarginSummary,
  EmceeFormatSplits,
  EmceeHostedBattle,
  EmceeJudgeVoteSummary,
  EmceeJudgedBattle,
  EmceeJudgingCoverage,
  EmceeJudgingStats,
  EmceeLayoffRecord,
  EmceeLeagueAffiliation,
  EmceeLeagueBattleRef,
  EmceeLeagueFormItem,
  EmceeLeagueSummary,
  EmceeLeagueTitleRef,
  EmceeOpponentStat,
  EmceePartnerChampionshipRef,
  EmceePartnerStat,
  EmceeProfileData,
  EmceeRecordSummary,
  EmceeSplitBucket,
  EmceeStreak,
  EmceeStreakRecord,
  EmceeTournamentPlacementInput,
  EmceeTournamentRun,
  EmceeTournamentStageBreakdown,
  EmceeTournamentStageBucket,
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
  battles: EmceeBattleItem[],
  championships: EmceeTournamentRun[] = []
): EmceeLeagueSummary[] {
  interface LeagueAccumulator {
    organizationId: string;
    name: string;
    slug: string | null;
    logoUrl: string | null;
    divisionName: string | null;
    debutYear: number | null;
    isActive: boolean | null;
    seenBattleIds: Set<string>;
    battles: EmceeBattleItem[];
  }

  const byOrg = new Map<string, LeagueAccumulator>();

  for (const aff of affiliations) {
    byOrg.set(aff.organizationId, {
      organizationId: aff.organizationId,
      name: aff.name,
      slug: aff.slug,
      logoUrl: aff.logoUrl,
      divisionName: aff.divisionName,
      debutYear: aff.debutYear,
      isActive: aff.isActive,
      seenBattleIds: new Set<string>(),
      battles: [],
    });
  }

  for (const battle of battles) {
    for (const org of battle.organizers) {
      let acc = byOrg.get(org.id);
      if (!acc) {
        acc = {
          organizationId: org.id,
          name: org.name,
          slug: org.slug,
          logoUrl: org.logoUrl,
          divisionName: null,
          debutYear: battle.yearInt,
          isActive: null,
          seenBattleIds: new Set<string>(),
          battles: [],
        };
        byOrg.set(org.id, acc);
      } else {
        if (!acc.logoUrl && org.logoUrl) acc.logoUrl = org.logoUrl;
        if (!acc.slug && org.slug) acc.slug = org.slug;
        if (
          battle.yearInt &&
          (!acc.debutYear || battle.yearInt < acc.debutYear)
        ) {
          acc.debutYear = battle.yearInt;
        }
      }

      if (!acc.seenBattleIds.has(battle.id)) {
        acc.seenBattleIds.add(battle.id);
        acc.battles.push(battle);
      }
    }
  }

  const totalCareerBattles = battles.length;

  const toBattleRef = (b: EmceeBattleItem): EmceeLeagueBattleRef => ({
    slug: b.slug,
    opponentLabel: b.opponentsLabel || b.matchupLabel,
    eventName: b.eventName,
    year: b.yearInt,
    viewCount: b.viewCount || 0,
    outcome: b.outcome,
  });

  return Array.from(byOrg.values())
    .map((acc): EmceeLeagueSummary => {
      let wins = 0;
      let losses = 0;
      let draws = 0;
      let unanimousWins = 0;
      let totalViews = 0;
      let viewedCount = 0;
      let votesFor = 0;
      let votesAgainst = 0;

      const years: number[] = [];
      for (const b of acc.battles) {
        if (b.outcome === "win") {
          wins += 1;
          if (b.isUnanimous) unanimousWins += 1;
        } else if (b.outcome === "loss") {
          losses += 1;
        } else if (b.outcome === "draw") {
          draws += 1;
        }

        if (b.viewCount > 0) {
          totalViews += b.viewCount;
          viewedCount += 1;
        }

        if (b.judgmentsCount > 0 && (b.votesForMe > 0 || b.votesAgainstMe > 0)) {
          votesFor += b.votesForMe;
          votesAgainst += b.votesAgainstMe;
        }

        if (typeof b.yearInt === "number" && b.yearInt > 0) {
          years.push(b.yearInt);
        }
      }

      const firstYear =
        years.length > 0 ? Math.min(...years) : acc.debutYear;
      const lastYear =
        years.length > 0 ? Math.max(...years) : acc.debutYear;

      const decided = wins + losses;
      const winRate = decided > 0 ? Math.round((wins / decided) * 100) : null;
      const avgViews =
        viewedCount > 0 ? Math.round(totalViews / viewedCount) : 0;
      const sharePct =
        totalCareerBattles > 0 && acc.battles.length > 0
          ? Math.round((acc.battles.length / totalCareerBattles) * 100)
          : null;
      const totalVotes = votesFor + votesAgainst;
      const voteSharePct =
        totalVotes > 0 ? Math.round((votesFor / totalVotes) * 100) : null;

      const pastBattlesAsc = acc.battles
        .filter((b) => b.outcome !== "upcoming")
        .sort((a, b) => a.effectiveDateMs - b.effectiveDateMs);

      const recentForm: EmceeLeagueFormItem[] = pastBattlesAsc
        .filter(
          (
            b
          ): b is EmceeBattleItem & { outcome: "win" | "loss" | "draw" } =>
            b.outcome === "win" || b.outcome === "loss" || b.outcome === "draw"
        )
        .slice(-5)
        .map((b) => ({
          battleId: b.id,
          slug: b.slug,
          outcome: b.outcome,
          opponentLabel: b.opponentsLabel || b.matchupLabel,
          eventName: b.eventName,
          year: b.yearInt,
        }));

      const datedPast = pastBattlesAsc.filter((b) => b.effectiveDateMs > 0);
      const debutItem = datedPast[0] ?? pastBattlesAsc[0] ?? null;
      const debutBattle = debutItem ? toBattleRef(debutItem) : null;

      const topItem =
        [...acc.battles]
          .filter((b) => b.viewCount > 0)
          .sort((a, b) => {
            if (b.viewCount !== a.viewCount) return b.viewCount - a.viewCount;
            return b.effectiveDateMs - a.effectiveDateMs;
          })[0] ?? null;
      const topBattle = topItem ? toBattleRef(topItem) : null;

      const orgNameLower = acc.name.trim().toLowerCase();
      const leagueChamps: EmceeLeagueTitleRef[] = championships
        .filter((c) => {
          if (acc.slug && c.organizationSlug && c.organizationSlug === acc.slug) {
            return true;
          }
          if (
            c.organizationName &&
            c.organizationName.trim().toLowerCase() === orgNameLower
          ) {
            return true;
          }
          return c.battles.some((cb) =>
            cb.organizers.some((o) => o.id === acc.organizationId)
          );
        })
        .map((c) => ({
          tournamentId: c.tournamentId,
          name: c.name,
          slug: c.slug,
          year: c.year,
        }));

      return {
        organizationId: acc.organizationId,
        name: acc.name,
        slug: acc.slug,
        logoUrl: acc.logoUrl,
        divisionName: acc.divisionName,
        debutYear: acc.debutYear,
        firstYear,
        lastYear,
        isActive: acc.isActive,
        battlesCount: acc.battles.length,
        wins,
        losses,
        draws,
        winRate,
        unanimousWins,
        totalViews,
        avgViews,
        sharePct,
        votesFor,
        votesAgainst,
        voteSharePct,
        recentForm,
        debutBattle,
        topBattle,
        championships: leagueChamps,
      };
    })
    .sort((a, b) => {
      if (b.battlesCount !== a.battlesCount) {
        return b.battlesCount - a.battlesCount;
      }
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

const CAREER_FIRST_KIND_ORDER: Record<EmceeCareerFirstKind, number> = {
  first_battle: 1,
  first_official: 2,
  first_win: 3,
  first_unanimous_win: 4,
  first_loss: 5,
  first_multi_format: 6,
  first_vocal_style: 7,
  first_language: 8,
  first_international: 9,
  first_tournament: 10,
  first_finals: 11,
  first_championship: 12,
  first_rematch: 13,
  first_judged: 14,
  first_hosted: 15,
};

function parseTimestampMs(raw: string | null | undefined): number {
  if (!raw) return 0;
  const ts = Date.parse(raw.replace(" ", "T"));
  return Number.isNaN(ts) ? 0 : ts;
}

function yearFromDateOrMs(
  rawDate: string | null | undefined,
  ms: number
): number | null {
  if (rawDate) {
    const parsed = new Date(rawDate.replace(" ", "T"));
    if (!Number.isNaN(parsed.getTime())) return parsed.getUTCFullYear();
  }
  if (ms > 0) {
    return new Date(ms).getUTCFullYear();
  }
  return null;
}

export function compareBattlesChronologicalAsc(
  a: EmceeBattleItem,
  b: EmceeBattleItem
): number {
  if (a.effectiveDateMs !== b.effectiveDateMs) {
    return a.effectiveDateMs - b.effectiveDateMs;
  }
  const stageDiff =
    getTournamentStageRank(a.tournament?.stage) -
    getTournamentStageRank(b.tournament?.stage);
  if (stageDiff !== 0) return stageDiff;
  const pubDiff =
    parseTimestampMs(a.youtubePublishedAt) -
    parseTimestampMs(b.youtubePublishedAt);
  if (pubDiff !== 0) return pubDiff;
  return a.id.localeCompare(b.id);
}

function findDominantNormalizedValue(
  battlesAsc: EmceeBattleItem[],
  getter: (b: EmceeBattleItem) => string | null | undefined
): { primaryKey: string | null; distinctCount: number } {
  const counts = new Map<string, { count: number; firstIndex: number }>();
  for (let i = 0; i < battlesAsc.length; i += 1) {
    const raw = (getter(battlesAsc[i]) || "").trim().toLowerCase();
    if (!raw) continue;
    const existing = counts.get(raw);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(raw, { count: 1, firstIndex: i });
    }
  }
  if (counts.size === 0) {
    return { primaryKey: null, distinctCount: 0 };
  }
  let primaryKey: string | null = null;
  let bestCount = -1;
  let bestFirstIndex = Number.MAX_SAFE_INTEGER;
  for (const [key, info] of counts.entries()) {
    if (
      info.count > bestCount ||
      (info.count === bestCount && info.firstIndex < bestFirstIndex)
    ) {
      primaryKey = key;
      bestCount = info.count;
      bestFirstIndex = info.firstIndex;
    }
  }
  return { primaryKey, distinctCount: counts.size };
}

function formatLanguageDisplay(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed === trimmed.toLowerCase()) {
    return trimmed
      .split(/[\s_-]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }
  return trimmed;
}

export function buildCareerFirsts({
  battles,
  championships,
  judgedBattles,
  hostedBattles,
}: {
  battles: EmceeBattleItem[];
  championships: EmceeTournamentRun[];
  judgedBattles: EmceeJudgedBattle[];
  hostedBattles: EmceeHostedBattle[];
}): EmceeCareerFirst[] {
  const datedPastBattles = battles
    .filter((b) => b.outcome !== "upcoming" && b.effectiveDateMs > 0)
    .sort(compareBattlesChronologicalAsc);

  const battleNumberById = new Map<string, number>();
  datedPastBattles.forEach((b, idx) => {
    battleNumberById.set(b.id, idx + 1);
  });

  const makeBattleFirst = (
    kind: EmceeCareerFirstKind,
    label: string,
    battle: EmceeBattleItem,
    detailNote?: string | null
  ): EmceeCareerFirst => ({
    kind,
    label,
    targetType: "battle",
    targetId: battle.id,
    href: `/battle/${battle.slug}`,
    title: battle.matchupLabel,
    opponentsLabel: battle.opponentsLabel,
    teammatesLabel: battle.teammatesLabel,
    billedAs: battle.billedAs,
    contextLabel: battle.eventName || battle.primaryLeagueName || null,
    effectiveDate: battle.effectiveDate,
    effectiveDateMs: battle.effectiveDateMs,
    yearInt: battle.yearInt ?? yearFromDateOrMs(battle.effectiveDate, battle.effectiveDateMs),
    careerBattleNumber: battleNumberById.get(battle.id) ?? null,
    outcome: battle.outcome,
    scoreLabel: battle.scoreLabel,
    detailNote: detailNote ?? null,
  });

  const firsts: EmceeCareerFirst[] = [];

  // 1. Debut (First Battle / Tryout / Promo / Unofficial) & First Official Battle
  const firstBattle = datedPastBattles[0] ?? null;
  if (firstBattle) {
    const isSpecialDebut =
      firstBattle.isTryout || firstBattle.isPromo || firstBattle.isUnofficial;
    const debutLabel = firstBattle.isTryout
      ? "First Tryout"
      : firstBattle.isPromo
        ? "First Promo"
        : firstBattle.isUnofficial
          ? "First Unofficial"
          : "First Battle";
    firsts.push(makeBattleFirst("first_battle", debutLabel, firstBattle));

    if (isSpecialDebut) {
      const firstOfficial = datedPastBattles.find(
        (b) => !b.isTryout && !b.isPromo && !b.isUnofficial
      );
      if (firstOfficial) {
        firsts.push(
          makeBattleFirst(
            "first_official",
            "First Official Battle",
            firstOfficial
          )
        );
      }
    }
  }

  // 2. First Win & First Unanimous Win (suppressed if same battle as First Win)
  const firstWin = datedPastBattles.find((b) => b.outcome === "win") ?? null;
  if (firstWin) {
    firsts.push(makeBattleFirst("first_win", "First Win", firstWin));
  }

  const firstUnanimousWin =
    datedPastBattles.find(
      (b) => b.outcome === "win" && b.isUnanimous && b.judgmentsCount > 0
    ) ?? null;
  if (firstUnanimousWin && firstUnanimousWin.id !== firstWin?.id) {
    firsts.push(
      makeBattleFirst(
        "first_unanimous_win",
        "First Unanimous Win",
        firstUnanimousWin
      )
    );
  }

  // 3. First Loss
  const firstLoss = datedPastBattles.find((b) => b.outcome === "loss") ?? null;
  if (firstLoss) {
    firsts.push(makeBattleFirst("first_loss", "First Loss", firstLoss));
  }

  // 4. First Multi-Format (2v2 / 3v3 / Royal Rumble / etc.)
  const firstMulti =
    datedPastBattles.find((b) => {
      const fmt = (b.matchFormat || "").trim();
      return Boolean(fmt) && fmt.toLowerCase() !== "1v1";
    }) ?? null;
  if (firstMulti && firstMulti.matchFormat) {
    firsts.push(
      makeBattleFirst(
        "first_multi_format",
        `First ${firstMulti.matchFormat.trim()}`,
        firstMulti
      )
    );
  }

  // 5. First Secondary Vocal Format (when emcee has 2+ vocal formats)
  const vocalBaseline = findDominantNormalizedValue(
    datedPastBattles,
    (b) => b.vocalFormat
  );
  if (vocalBaseline.distinctCount >= 2 && vocalBaseline.primaryKey) {
    const firstSecondaryVocal = datedPastBattles.find((b) => {
      const v = (b.vocalFormat || "").trim().toLowerCase();
      return Boolean(v) && v !== vocalBaseline.primaryKey;
    });
    if (firstSecondaryVocal?.vocalFormat) {
      firsts.push(
        makeBattleFirst(
          "first_vocal_style",
          `First ${formatVocalStyleLabel(firstSecondaryVocal.vocalFormat)}`,
          firstSecondaryVocal
        )
      );
    }
  }

  // 6. First Secondary Language Battle (when emcee has 2+ languages)
  const langBaseline = findDominantNormalizedValue(
    datedPastBattles,
    (b) => b.primaryLanguage
  );
  if (langBaseline.distinctCount >= 2 && langBaseline.primaryKey) {
    const firstSecondaryLang = datedPastBattles.find((b) => {
      const l = (b.primaryLanguage || "").trim().toLowerCase();
      return Boolean(l) && l !== langBaseline.primaryKey;
    });
    if (firstSecondaryLang?.primaryLanguage) {
      firsts.push(
        makeBattleFirst(
          "first_language",
          `First ${formatLanguageDisplay(firstSecondaryLang.primaryLanguage)} Battle`,
          firstSecondaryLang
        )
      );
    }
  }

  // 7. First International Battle (when emcee has battled in 2+ countries)
  const countryBaseline = findDominantNormalizedValue(
    datedPastBattles,
    (b) => b.country
  );
  if (countryBaseline.distinctCount >= 2 && countryBaseline.primaryKey) {
    const firstIntl = datedPastBattles.find((b) => {
      const c = (b.country || "").trim().toLowerCase();
      return Boolean(c) && c !== countryBaseline.primaryKey;
    });
    if (firstIntl?.country) {
      firsts.push(
        makeBattleFirst(
          "first_international",
          "First International",
          firstIntl,
          firstIntl.country.trim()
        )
      );
    }
  }

  // 8. First Tournament, First Championship Title, and First Finals
  const firstTournament =
    datedPastBattles.find((b) => Boolean(b.tournament)) ?? null;
  if (firstTournament) {
    firsts.push(
      makeBattleFirst(
        "first_tournament",
        "First Tournament",
        firstTournament,
        firstTournament.tournament?.name || null
      )
    );
  }

  const champsWithSortMs = championships
    .map((champ) => {
      const finalsBattle =
        champ.battles.find(
          (b) =>
            b.effectiveDateMs > 0 &&
            Boolean(b.tournament?.stage?.match(/^finals?$|^championship$/i))
        ) ??
        [...champ.battles]
          .filter((b) => b.effectiveDateMs > 0)
          .sort(compareBattlesChronologicalAsc)
          .slice(-1)[0] ??
        null;
      const ms =
        finalsBattle?.effectiveDateMs ||
        (champ.year && champ.year > 0 ? Date.UTC(champ.year, 11, 31) : 0);
      return { champ, finalsBattle, ms };
    })
    .filter((entry) => entry.ms > 0)
    .sort(
      (a, b) => a.ms - b.ms || a.champ.name.localeCompare(b.champ.name)
    );

  const firstChampEntry = champsWithSortMs[0] ?? null;
  if (firstChampEntry) {
    const { champ, finalsBattle, ms } = firstChampEntry;
    firsts.push({
      kind: "first_championship",
      label: "First Title",
      targetType: "tournament",
      targetId: champ.tournamentId,
      href: `/tournament/${champ.slug}`,
      title: champ.name,
      contextLabel: champ.organizationName || null,
      effectiveDate: finalsBattle?.effectiveDate ?? null,
      effectiveDateMs: ms,
      yearInt: champ.year ?? finalsBattle?.yearInt ?? yearFromDateOrMs(null, ms),
      careerBattleNumber: null,
      outcome: null,
      scoreLabel: null,
      detailNote: null,
    });
  }

  const firstFinals =
    datedPastBattles.find((b) =>
      Boolean(b.tournament?.stage?.match(/^finals?$|^championship$/i))
    ) ?? null;
  if (
    firstFinals &&
    firstFinals.tournament?.id !== firstChampEntry?.champ.tournamentId
  ) {
    firsts.push(
      makeBattleFirst(
        "first_finals",
        "First Finals",
        firstFinals,
        firstFinals.tournament?.name || null
      )
    );
  }

  // 9. First Rematch
  const seenOpponents = new Set<string>();
  for (const battle of datedPastBattles) {
    const repeatOpponent = battle.opponents.find((opp) => {
      const key = opp.emceeId || `guest:${opp.stageName.toLowerCase()}`;
      return seenOpponents.has(key);
    });
    if (repeatOpponent) {
      firsts.push(
        makeBattleFirst(
          "first_rematch",
          "First Rematch",
          battle,
          battle.opponents.length > 1 ? repeatOpponent.stageName : null
        )
      );
      break;
    }
    for (const opp of battle.opponents) {
      const key = opp.emceeId || `guest:${opp.stageName.toLowerCase()}`;
      seenOpponents.add(key);
    }
  }

  // 10. First Battle Judged
  const firstJudged =
    [...judgedBattles]
      .filter((j) => j.effectiveDateMs > 0)
      .sort(
        (a, b) =>
          a.effectiveDateMs - b.effectiveDateMs ||
          a.battleId.localeCompare(b.battleId)
      )[0] ?? null;
  if (firstJudged) {
    firsts.push({
      kind: "first_judged",
      label: "First Judged",
      targetType: "judged",
      targetId: firstJudged.battleId,
      href: `/battle/${firstJudged.slug}`,
      title: firstJudged.matchupLabel,
      contextLabel: firstJudged.eventName || firstJudged.leagueName || null,
      effectiveDate: firstJudged.effectiveDate,
      effectiveDateMs: firstJudged.effectiveDateMs,
      yearInt: yearFromDateOrMs(
        firstJudged.effectiveDate,
        firstJudged.effectiveDateMs
      ),
      careerBattleNumber: null,
      outcome: null,
      scoreLabel: null,
      detailNote: null,
    });
  }

  // 11. First Battle Hosted
  const firstHosted =
    [...hostedBattles]
      .filter((h) => h.effectiveDateMs > 0)
      .sort(
        (a, b) =>
          a.effectiveDateMs - b.effectiveDateMs ||
          a.battleId.localeCompare(b.battleId)
      )[0] ?? null;
  if (firstHosted) {
    firsts.push({
      kind: "first_hosted",
      label: "First Hosted",
      targetType: "hosted",
      targetId: firstHosted.battleId,
      href: `/battle/${firstHosted.slug}`,
      title: firstHosted.matchupLabel,
      contextLabel: firstHosted.eventName || firstHosted.leagueName || null,
      effectiveDate: firstHosted.effectiveDate,
      effectiveDateMs: firstHosted.effectiveDateMs,
      yearInt: yearFromDateOrMs(
        firstHosted.effectiveDate,
        firstHosted.effectiveDateMs
      ),
      careerBattleNumber: null,
      outcome: null,
      scoreLabel: null,
      detailNote: null,
    });
  }

  firsts.sort((a, b) => {
    if (a.effectiveDateMs !== b.effectiveDateMs) {
      return a.effectiveDateMs - b.effectiveDateMs;
    }
    return CAREER_FIRST_KIND_ORDER[a.kind] - CAREER_FIRST_KIND_ORDER[b.kind];
  });

  return firsts;
}

export function groupCareerFirsts(
  firsts: EmceeCareerFirst[]
): EmceeCareerFirstGroup[] {
  const byKey = new Map<string, EmceeCareerFirstGroup>();
  const ordered: EmceeCareerFirstGroup[] = [];

  for (const item of firsts) {
    const key = `${item.targetType}:${item.targetId}`;
    let group = byKey.get(key);
    if (!group) {
      group = {
        key,
        targetType: item.targetType,
        targetId: item.targetId,
        href: item.href,
        kinds: [],
        labels: [],
        title: item.title,
        opponentsLabel: item.opponentsLabel,
        teammatesLabel: item.teammatesLabel,
        billedAs: item.billedAs,
        contextLabel: item.contextLabel,
        effectiveDate: item.effectiveDate,
        effectiveDateMs: item.effectiveDateMs,
        yearInt: item.yearInt,
        careerBattleNumber: item.careerBattleNumber,
        outcome: item.outcome,
        scoreLabel: item.scoreLabel,
        detailNotes: [],
      };
      byKey.set(key, group);
      ordered.push(group);
    }

    if (!group.kinds.includes(item.kind)) {
      group.kinds.push(item.kind);
    }
    if (!group.labels.includes(item.label)) {
      group.labels.push(item.label);
    }
    if (item.detailNote && !group.detailNotes.includes(item.detailNote)) {
      group.detailNotes.push(item.detailNote);
    }
  }

  return ordered;
}

function orderBattlesChronologicalAscWithUndatedLast(
  battles: EmceeBattleItem[]
): EmceeBattleItem[] {
  const datedAsc = battles
    .filter((b) => b.effectiveDateMs > 0)
    .sort(compareBattlesChronologicalAsc);
  const undatedAsc = battles
    .filter((b) => b.effectiveDateMs <= 0)
    .sort((a, b) => a.id.localeCompare(b.id));
  return [...datedAsc, ...undatedAsc];
}

function getParticipantKey(p: {
  emceeId: string | null;
  stageName: string;
}): string {
  return p.emceeId || `guest:${p.stageName.toLowerCase()}`;
}

export function buildFrequentOpponents(
  battles: EmceeBattleItem[]
): EmceeOpponentStat[] {
  const chronologicalAsc = orderBattlesChronologicalAscWithUndatedLast(battles);
  const opponentMap = new Map<
    string,
    EmceeOpponentStat & { formatSet: Set<string>; leagueSet: Set<string> }
  >();

  for (const battle of chronologicalAsc) {
    const is1v1 = (battle.matchFormat || "").trim().toLowerCase() === "1v1";
    const isScored =
      (battle.outcome === "win" ||
        battle.outcome === "loss" ||
        battle.outcome === "draw") &&
      (battle.votesForMe || 0) + (battle.votesAgainstMe || 0) > 0;
    const fmt = (battle.matchFormat || "").trim();
    const league = (battle.primaryLeagueName || "").trim();

    const seenOpponents = new Set<string>();
    for (const opp of battle.opponents) {
      const key = getParticipantKey(opp);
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
          unjudgedCount: 0,
          hasUpcoming: false,
          solo1v1Count: 0,
          solo1v1Wins: 0,
          solo1v1Losses: 0,
          solo1v1Draws: 0,
          votesFor: 0,
          votesAgainst: 0,
          formats: [],
          leagues: [],
          totalViews: 0,
          firstYear: null,
          lastYear: null,
          battles: [],
          formatSet: new Set<string>(),
          leagueSet: new Set<string>(),
        };
        opponentMap.set(key, entry);
      } else {
        if (!entry.avatarUrl && opp.avatarUrl) entry.avatarUrl = opp.avatarUrl;
        if (!entry.slug && opp.slug) entry.slug = opp.slug;
      }

      entry.battlesCount += 1;
      entry.battles.push(battle);
      entry.totalViews += battle.viewCount || 0;

      if (battle.outcome === "win") entry.wins += 1;
      else if (battle.outcome === "loss") entry.losses += 1;
      else if (battle.outcome === "draw") entry.draws += 1;
      else entry.unjudgedCount += 1;

      if (battle.outcome === "upcoming") {
        entry.hasUpcoming = true;
      }

      if (is1v1) {
        entry.solo1v1Count += 1;
        if (battle.outcome === "win") entry.solo1v1Wins += 1;
        else if (battle.outcome === "loss") entry.solo1v1Losses += 1;
        else if (battle.outcome === "draw") entry.solo1v1Draws += 1;
      }

      if (isScored) {
        entry.votesFor += battle.votesForMe || 0;
        entry.votesAgainst += battle.votesAgainstMe || 0;
      }

      if (fmt && !entry.formatSet.has(fmt.toLowerCase())) {
        entry.formatSet.add(fmt.toLowerCase());
        entry.formats.push(fmt);
      }
      if (league && !entry.leagueSet.has(league.toLowerCase())) {
        entry.leagueSet.add(league.toLowerCase());
        entry.leagues.push(league);
      }

      if (typeof battle.yearInt === "number" && battle.yearInt > 0) {
        if (entry.firstYear === null || battle.yearInt < entry.firstYear) {
          entry.firstYear = battle.yearInt;
        }
        if (entry.lastYear === null || battle.yearInt > entry.lastYear) {
          entry.lastYear = battle.yearInt;
        }
      }
    }
  }

  return Array.from(opponentMap.values())
    .filter((o) => o.battlesCount >= 2)
    .map(({ formatSet: _fs, leagueSet: _ls, ...rest }) => rest)
    .sort((a, b) => {
      if (b.battlesCount !== a.battlesCount) {
        return b.battlesCount - a.battlesCount;
      }
      if (b.totalViews !== a.totalViews) {
        return b.totalViews - a.totalViews;
      }
      return a.stageName.localeCompare(b.stageName);
    });
}

export function buildTagTeamPartners(
  battles: EmceeBattleItem[],
  championships: EmceeTournamentRun[]
): EmceePartnerStat[] {
  const chronologicalAsc = orderBattlesChronologicalAscWithUndatedLast(battles);

  // Map partner keys to championships won together
  const champsByPartner = new Map<string, EmceePartnerChampionshipRef[]>();
  for (const champ of championships) {
    const finalsBattles = champ.battles.filter((b) =>
      Boolean(b.tournament?.stage?.match(/^finals?$|^championship$/i))
    );
    const sourceBattles =
      finalsBattles.length > 0 ? finalsBattles : champ.battles;
    const seenForChamp = new Set<string>();

    for (const b of sourceBattles) {
      for (const mate of b.teammates) {
        const key = getParticipantKey(mate);
        if (seenForChamp.has(key)) continue;
        seenForChamp.add(key);

        const list = champsByPartner.get(key) ?? [];
        list.push({
          tournamentId: champ.tournamentId,
          name: champ.name,
          slug: champ.slug,
          year: champ.year,
        });
        champsByPartner.set(key, list);
      }
    }
  }

  const partnerMap = new Map<
    string,
    EmceePartnerStat & {
      formatSet: Set<string>;
      leagueSet: Set<string>;
      tournamentIdSet: Set<string>;
    }
  >();

  for (const battle of chronologicalAsc) {
    const isScored =
      (battle.outcome === "win" ||
        battle.outcome === "loss" ||
        battle.outcome === "draw") &&
      (battle.votesForMe || 0) + (battle.votesAgainstMe || 0) > 0;
    const fmt = (battle.matchFormat || "").trim();
    const league = (battle.primaryLeagueName || "").trim();

    const seenPartners = new Set<string>();
    for (const mate of battle.teammates) {
      const key = getParticipantKey(mate);
      if (seenPartners.has(key)) continue;
      seenPartners.add(key);

      let entry = partnerMap.get(key);
      if (!entry) {
        const champs = [...(champsByPartner.get(key) ?? [])].sort(
          (a, b) => (a.year ?? 0) - (b.year ?? 0) || a.name.localeCompare(b.name)
        );
        entry = {
          emceeId: mate.emceeId,
          stageName: mate.stageName,
          slug: mate.slug,
          avatarUrl: mate.avatarUrl,
          battlesCount: 0,
          wins: 0,
          losses: 0,
          draws: 0,
          unjudgedCount: 0,
          hasUpcoming: false,
          winRate: null,
          votesFor: 0,
          votesAgainst: 0,
          formats: [],
          leagues: [],
          totalViews: 0,
          firstYear: null,
          lastYear: null,
          championshipsTogether: champs,
          tournamentRunsCount: 0,
          battles: [],
          formatSet: new Set<string>(),
          leagueSet: new Set<string>(),
          tournamentIdSet: new Set<string>(),
        };
        partnerMap.set(key, entry);
      } else {
        if (!entry.avatarUrl && mate.avatarUrl) entry.avatarUrl = mate.avatarUrl;
        if (!entry.slug && mate.slug) entry.slug = mate.slug;
      }

      entry.battlesCount += 1;
      entry.battles.push(battle);
      entry.totalViews += battle.viewCount || 0;

      if (battle.outcome === "win") entry.wins += 1;
      else if (battle.outcome === "loss") entry.losses += 1;
      else if (battle.outcome === "draw") entry.draws += 1;
      else entry.unjudgedCount += 1;

      if (battle.outcome === "upcoming") {
        entry.hasUpcoming = true;
      }

      if (isScored) {
        entry.votesFor += battle.votesForMe || 0;
        entry.votesAgainst += battle.votesAgainstMe || 0;
      }

      if (fmt && !entry.formatSet.has(fmt.toLowerCase())) {
        entry.formatSet.add(fmt.toLowerCase());
        entry.formats.push(fmt);
      }
      if (league && !entry.leagueSet.has(league.toLowerCase())) {
        entry.leagueSet.add(league.toLowerCase());
        entry.leagues.push(league);
      }
      if (battle.tournament?.id) {
        entry.tournamentIdSet.add(battle.tournament.id);
      }

      if (typeof battle.yearInt === "number" && battle.yearInt > 0) {
        if (entry.firstYear === null || battle.yearInt < entry.firstYear) {
          entry.firstYear = battle.yearInt;
        }
        if (entry.lastYear === null || battle.yearInt > entry.lastYear) {
          entry.lastYear = battle.yearInt;
        }
      }
    }
  }

  return Array.from(partnerMap.values())
    .map(({ formatSet: _fs, leagueSet: _ls, tournamentIdSet, ...rest }) => {
      const decided = rest.wins + rest.losses;
      return {
        ...rest,
        winRate: decided > 0 ? Math.round((rest.wins / decided) * 100) : null,
        tournamentRunsCount: tournamentIdSet.size,
      };
    })
    .sort((a, b) => {
      if (b.battlesCount !== a.battlesCount) {
        return b.battlesCount - a.battlesCount;
      }
      if (b.championshipsTogether.length !== a.championshipsTogether.length) {
        return b.championshipsTogether.length - a.championshipsTogether.length;
      }
      if (b.totalViews !== a.totalViews) {
        return b.totalViews - a.totalViews;
      }
      return a.stageName.localeCompare(b.stageName);
    });
}

function computeBestStreak(
  decidedBattlesAsc: EmceeBattleItem[],
  isExtending: (outcome: EmceeBattleOutcome) => boolean
): EmceeStreakRecord | null {
  let best: EmceeStreakRecord | null = null;
  let curCount = 0;
  let curStart: EmceeBattleItem | null = null;
  let curEnd: EmceeBattleItem | null = null;

  const commitRun = (isActive: boolean) => {
    if (curCount >= 2 && curStart && curEnd) {
      if (!best || curCount >= best.count) {
        best = {
          count: curCount,
          startDate: curStart.effectiveDate,
          endDate: curEnd.effectiveDate,
          startYear:
            curStart.yearInt ??
            yearFromDateOrMs(curStart.effectiveDate, curStart.effectiveDateMs),
          endYear:
            curEnd.yearInt ??
            yearFromDateOrMs(curEnd.effectiveDate, curEnd.effectiveDateMs),
          isActive,
        };
      }
    }
    curCount = 0;
    curStart = null;
    curEnd = null;
  };

  for (const battle of decidedBattlesAsc) {
    if (isExtending(battle.outcome)) {
      if (curCount === 0) curStart = battle;
      curEnd = battle;
      curCount += 1;
    } else {
      commitRun(false);
    }
  }
  commitRun(true);

  return best;
}

export function buildCareerExtremes(
  battles: EmceeBattleItem[]
): EmceeCareerExtremes {
  const pastBattles = battles.filter((b) => b.outcome !== "upcoming");
  const pastBattlesAsc =
    orderBattlesChronologicalAscWithUndatedLast(pastBattles);

  const decidedAsc = pastBattlesAsc.filter(
    (b) => b.outcome === "win" || b.outcome === "loss" || b.outcome === "draw"
  );

  const longestWinStreak = computeBestStreak(
    decidedAsc,
    (outcome) => outcome === "win"
  );
  const longestUnbeatenStreak = computeBestStreak(
    decidedAsc,
    (outcome) => outcome === "win" || outcome === "draw"
  );

  // Clutch: genuine 1-vote split decisions (3+ total judge votes, |for - against| === 1)
  let clutchWins = 0;
  let clutchLosses = 0;
  for (const b of pastBattlesAsc) {
    if (b.outcome !== "win" && b.outcome !== "loss") continue;
    const forMe = b.votesForMe || 0;
    const againstMe = b.votesAgainstMe || 0;
    if (
      forMe > 0 &&
      againstMe > 0 &&
      forMe + againstMe >= 3 &&
      Math.abs(forMe - againstMe) === 1
    ) {
      if (b.outcome === "win") clutchWins += 1;
      else clutchLosses += 1;
    }
  }
  const clutchCount = clutchWins + clutchLosses;
  const clutchRecord = {
    wins: clutchWins,
    losses: clutchLosses,
    count: clutchCount,
    winRate:
      clutchCount >= 2 ? Math.round((clutchWins / clutchCount) * 100) : null,
  };

  // Busiest Year (past battles only, >= 2 battles, tie-break by most recent year)
  const yearMap = new Map<number, EmceeBusiestYear>();
  for (const b of pastBattles) {
    if (typeof b.yearInt !== "number" || b.yearInt <= 0) continue;
    let entry = yearMap.get(b.yearInt);
    if (!entry) {
      entry = { year: b.yearInt, count: 0, wins: 0, losses: 0, draws: 0 };
      yearMap.set(b.yearInt, entry);
    }
    entry.count += 1;
    if (b.outcome === "win") entry.wins += 1;
    else if (b.outcome === "loss") entry.losses += 1;
    else if (b.outcome === "draw") entry.draws += 1;
  }
  let busiestYear: EmceeBusiestYear | null = null;
  for (const entry of yearMap.values()) {
    if (entry.count < 2) continue;
    if (
      !busiestYear ||
      entry.count > busiestYear.count ||
      (entry.count === busiestYear.count && entry.year > busiestYear.year)
    ) {
      busiestYear = entry;
    }
  }

  // Longest Layoff (>= 180 days between consecutive dated past battles)
  const datedPastAsc = pastBattles
    .filter((b) => b.effectiveDateMs > 0)
    .sort(compareBattlesChronologicalAsc);
  let longestLayoff: EmceeLayoffRecord | null = null;
  for (let i = 1; i < datedPastAsc.length; i += 1) {
    const prev = datedPastAsc[i - 1];
    const next = datedPastAsc[i];
    const gapDays = Math.round(
      (next.effectiveDateMs - prev.effectiveDateMs) / 86_400_000
    );
    if (gapDays < 180) continue;
    if (!longestLayoff || gapDays >= longestLayoff.gapDays) {
      longestLayoff = {
        gapDays,
        fromYear:
          prev.yearInt ??
          yearFromDateOrMs(prev.effectiveDate, prev.effectiveDateMs),
        toYear:
          next.yearInt ??
          yearFromDateOrMs(next.effectiveDate, next.effectiveDateMs),
        fromBattleSlug: prev.slug,
        toBattleSlug: next.slug,
        toOpponentsLabel: next.opponentsLabel,
      };
    }
  }

  // Viewership Tiers
  const viewedBattles = battles.filter((b) => (b.viewCount || 0) > 0);
  const uploadedCount = viewedBattles.length;
  let over1MCount = 0;
  let over5MCount = 0;
  let over10MCount = 0;
  for (const b of viewedBattles) {
    if (b.viewCount >= 1_000_000) over1MCount += 1;
    if (b.viewCount >= 5_000_000) over5MCount += 1;
    if (b.viewCount >= 10_000_000) over10MCount += 1;
  }
  const viewTiers = {
    uploadedCount,
    over1MCount,
    over5MCount,
    over10MCount,
    over1MPct:
      uploadedCount > 0 ? Math.round((over1MCount / uploadedCount) * 100) : null,
  };

  return {
    longestWinStreak,
    longestUnbeatenStreak,
    clutchRecord,
    busiestYear,
    longestLayoff,
    viewTiers,
  };
}

const DECISION_MARGIN_META: Array<{
  key: EmceeDecisionMarginBucketKey;
  label: string;
  tone: "win" | "draw" | "loss";
  intensity: "high" | "medium" | "low";
}> = [
  {
    key: "unanimous_win",
    label: "Unanimous Win",
    tone: "win",
    intensity: "high",
  },
  {
    key: "clear_split_win",
    label: "Clear Split Win",
    tone: "win",
    intensity: "medium",
  },
  { key: "close_win", label: "1-Vote Win", tone: "win", intensity: "low" },
  { key: "draw", label: "Draw", tone: "draw", intensity: "medium" },
  { key: "close_loss", label: "1-Vote Loss", tone: "loss", intensity: "low" },
  {
    key: "clear_split_loss",
    label: "Clear Split Loss",
    tone: "loss",
    intensity: "medium",
  },
  {
    key: "unanimous_loss",
    label: "Unanimous Loss",
    tone: "loss",
    intensity: "high",
  },
];

export function buildDecisionMargins(
  battles: EmceeBattleItem[]
): EmceeDecisionMarginSummary {
  const pastDecidedAsc = orderBattlesChronologicalAscWithUndatedLast(
    battles.filter(
      (b) =>
        b.outcome === "win" || b.outcome === "loss" || b.outcome === "draw"
    )
  );

  const bucketMap = new Map<
    EmceeDecisionMarginBucketKey,
    { battles: EmceeBattleItem[]; scorelineCounts: Map<string, number> }
  >();
  for (const meta of DECISION_MARGIN_META) {
    bucketMap.set(meta.key, { battles: [], scorelineCounts: new Map() });
  }

  let unscoredDecidedCount = 0;

  for (const battle of pastDecidedAsc) {
    if (battle.outcome === "draw") {
      const entry = bucketMap.get("draw")!;
      entry.battles.push(battle);
      if (battle.scoreLabel) {
        entry.scorelineCounts.set(
          battle.scoreLabel,
          (entry.scorelineCounts.get(battle.scoreLabel) ?? 0) + 1
        );
      }
      continue;
    }

    const forMe = battle.votesForMe || 0;
    const againstMe = battle.votesAgainstMe || 0;
    const totalVotes = forMe + againstMe;
    if (totalVotes < 2) {
      unscoredDecidedCount += 1;
      continue;
    }

    let key: EmceeDecisionMarginBucketKey;
    if (battle.outcome === "win") {
      if (againstMe === 0) {
        key = "unanimous_win";
      } else if (forMe - againstMe === 1 && totalVotes >= 3) {
        key = "close_win";
      } else {
        key = "clear_split_win";
      }
    } else {
      if (forMe === 0) {
        key = "unanimous_loss";
      } else if (againstMe - forMe === 1 && totalVotes >= 3) {
        key = "close_loss";
      } else {
        key = "clear_split_loss";
      }
    }

    const entry = bucketMap.get(key)!;
    entry.battles.push(battle);
    const score =
      battle.scoreLabel ||
      `${Math.max(forMe, againstMe)}-${Math.min(forMe, againstMe)}`;
    entry.scorelineCounts.set(score, (entry.scorelineCounts.get(score) ?? 0) + 1);
  }

  let scoredCount = 0;
  for (const entry of bucketMap.values()) {
    scoredCount += entry.battles.length;
  }

  const buckets: EmceeDecisionMarginBucket[] = [];
  for (const meta of DECISION_MARGIN_META) {
    const entry = bucketMap.get(meta.key)!;
    const count = entry.battles.length;
    if (count === 0) continue;

    const scorelines = Array.from(entry.scorelineCounts.entries())
      .map(([label, c]) => ({ label, count: c }))
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        const aHigh = Number(a.label.split("-")[0]) || 0;
        const bHigh = Number(b.label.split("-")[0]) || 0;
        if (bHigh !== aHigh) return bHigh - aHigh;
        return a.label.localeCompare(b.label);
      });

    buckets.push({
      key: meta.key,
      label: meta.label,
      tone: meta.tone,
      intensity: meta.intensity,
      count,
      pct: scoredCount > 0 ? Math.round((count / scoredCount) * 100) : 0,
      scorelines,
      battles: entry.battles,
    });
  }

  return {
    scoredCount,
    unscoredDecidedCount,
    buckets,
  };
}

function normalizeTournamentStage(rawStage: string): {
  key: string;
  label: string;
  rank: number;
  isElimsLabel: boolean;
} {
  const trimmed = rawStage.trim();
  if (/^finals?$|^grand\s*finals?$|^championship$/i.test(trimmed)) {
    return { key: "finals", label: "Finals", rank: 6, isElimsLabel: false };
  }
  if (/^3rd|^third|^battle\s*for\s*3rd/i.test(trimmed)) {
    return {
      key: "third_place",
      label: "3rd Place",
      rank: 5,
      isElimsLabel: false,
    };
  }
  if (/^semi|^sf$|^top\s*4$/i.test(trimmed)) {
    return {
      key: "semifinals",
      label: "Semifinals",
      rank: 4,
      isElimsLabel: false,
    };
  }
  if (/^quarter|^qf$|^round\s*of\s*8$|^top\s*8$|^round\s*3$/i.test(trimmed)) {
    return {
      key: "quarterfinals",
      label: "Quarterfinals",
      rank: 3,
      isElimsLabel: false,
    };
  }
  if (/^round\s*2$/i.test(trimmed)) {
    return { key: "round_2", label: "Round 2", rank: 2, isElimsLabel: false };
  }
  if (
    /^elims?$|^elimination|^round\s*1$|^round\s*of\s*16$|^top\s*16$|^first\s*round$|^group/i.test(
      trimmed
    )
  ) {
    return {
      key: "round_1",
      label: "Round 1",
      rank: 1,
      isElimsLabel: /elim/i.test(trimmed),
    };
  }
  return {
    key: `custom:${trimmed.toLowerCase()}`,
    label: trimmed,
    rank: 2,
    isElimsLabel: false,
  };
}

export function buildTournamentStageBreakdown(
  battles: EmceeBattleItem[],
  tournamentRuns: EmceeTournamentRun[]
): EmceeTournamentStageBreakdown {
  const tournamentBattlesAsc = orderBattlesChronologicalAscWithUndatedLast(
    battles.filter((b) => Boolean(b.tournament))
  );
  const pastTournamentBattles = tournamentBattlesAsc.filter(
    (b) => b.outcome !== "upcoming"
  );

  const stageMap = new Map<
    string,
    {
      key: string;
      label: string;
      rank: number;
      pastBattles: EmceeBattleItem[];
      allBattles: EmceeBattleItem[];
      upcomingCount: number;
      elimsCount: number;
      nonElimsCount: number;
    }
  >();

  let unstagedBattlesCount = 0;

  for (const battle of tournamentBattlesAsc) {
    const rawStage = battle.tournament?.stage?.trim() || "";
    if (!rawStage) {
      if (battle.outcome !== "upcoming") {
        unstagedBattlesCount += 1;
      }
      continue;
    }

    const normalized = normalizeTournamentStage(rawStage);
    let bucket = stageMap.get(normalized.key);
    if (!bucket) {
      bucket = {
        key: normalized.key,
        label: normalized.label,
        rank: normalized.rank,
        pastBattles: [],
        allBattles: [],
        upcomingCount: 0,
        elimsCount: 0,
        nonElimsCount: 0,
      };
      stageMap.set(normalized.key, bucket);
    }

    bucket.allBattles.push(battle);
    if (normalized.isElimsLabel) bucket.elimsCount += 1;
    else bucket.nonElimsCount += 1;

    if (battle.outcome === "upcoming") {
      bucket.upcomingCount += 1;
    } else {
      bucket.pastBattles.push(battle);
    }
  }

  const stages: EmceeTournamentStageBucket[] = Array.from(stageMap.values())
    .filter((b) => b.pastBattles.length > 0 || b.upcomingCount > 0)
    .map((b) => {
      let label = b.label;
      if (b.key === "round_1") {
        if (b.elimsCount > 0 && b.nonElimsCount === 0) {
          label = "Eliminations";
        } else if (b.elimsCount > 0 && b.nonElimsCount > 0) {
          label = "Round 1 / Elims";
        } else {
          label = "Round 1";
        }
      }
      return {
        key: b.key,
        label,
        rank: b.rank,
        count: b.pastBattles.length,
        upcomingCount: b.upcomingCount,
        record: buildRecordSummary(b.pastBattles),
        battles: b.allBattles,
      };
    })
    .sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label));

  const totalStagedBattles = stages.reduce((sum, s) => sum + s.count, 0);
  const finalsBucket = stages.find((s) => s.key === "finals");
  const finalsCount = finalsBucket
    ? finalsBucket.count + finalsBucket.upcomingCount
    : 0;

  return {
    totalStagedBattles,
    unstagedBattlesCount,
    runsCount: tournamentRuns.length,
    finalsCount,
    championshipsCount: tournamentRuns.filter((r) => r.isChampion).length,
    overallRecord: buildRecordSummary(pastTournamentBattles),
    stages,
  };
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
  const twoVsTwoCount = battles.filter(
    (b) => (b.matchFormat || "").trim().toLowerCase() === "2v2"
  ).length;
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
  const decisionMargins = buildDecisionMargins(battles);
  const careerExtremes = buildCareerExtremes(battles);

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
  const tournamentStageBreakdown = buildTournamentStageBreakdown(
    battles,
    tournamentRuns
  );
  const championships = tournamentRuns.filter((r) => r.isChampion);
  const careerFirsts = buildCareerFirsts({
    battles,
    championships,
    judgedBattles,
    hostedBattles,
  });
  const leagueBreakdown = buildLeagueBreakdown(
    affiliations,
    battles,
    championships
  );

  // Frequent opponents & tag-team partners
  const frequentOpponents = buildFrequentOpponents(battles);
  const tagTeamPartners = buildTagTeamPartners(battles, championships);

  const judgingStats = buildJudgingStats(judgedBattles);

  return {
    totalBattles,
    twoVsTwoCount,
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
    decisionMargins,
    tournamentStageBreakdown,
    careerExtremes,
    activeYearStart,
    activeYearEnd,
    activityByYear,
    debutBattle,
    latestBattle,
    topBattle,
    upcomingBattle: upcomingAsc[0] ?? null,
    careerFirsts,
    championships,
    tournamentRuns,
    leagueBreakdown,
    frequentOpponents,
    tagTeamPartners,
    judgingStats,
    hostedCount: hostedBattles.length,
  };
}

export function hasEmceeStatsTabContent(stats: EmceeCareerStats): boolean {
  const {
    formatSplits,
    viewsTrend,
    decisionMargins,
    careerExtremes,
    careerFirsts,
  } = stats;

  const hasSplits =
    (formatSplits.solo1v1.count > 0 && formatSplits.multiFormat.count > 0) ||
    (formatSplits.tournament.count > 0 && formatSplits.standard.count > 0) ||
    formatSplits.vocalStyles.length >= 2;

  const hasViewsTrend = viewsTrend.length >= 3;

  const hasDecisionMargins =
    decisionMargins.scoredCount >= 3 && decisionMargins.buckets.length > 0;

  let extremeTilesCount = 0;
  if (careerExtremes.longestWinStreak) extremeTilesCount += 1;
  if (careerExtremes.clutchRecord.count >= 1) extremeTilesCount += 1;
  if (careerExtremes.busiestYear) extremeTilesCount += 1;
  if (careerExtremes.viewTiers.over1MCount >= 1) extremeTilesCount += 1;
  const hasExtremes = extremeTilesCount >= 2;

  const hasCareerFirsts = groupCareerFirsts(careerFirsts).length >= 2;

  return (
    hasExtremes ||
    hasViewsTrend ||
    hasSplits ||
    hasDecisionMargins ||
    hasCareerFirsts
  );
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
