import { describe, expect, it } from "vitest";
import {
  analyzeBattleVerdict,
  buildBattleSynopsis,
  formatDurationCompact,
  formatOrdinalText,
  formatSecondsClock,
  parseTimestampToSeconds,
  resolveBattleTiming,
  resolveBattleViewCount,
  splitOrdinalParts,
} from "./stats";
import type {
  BattleJudgeVoteItem,
  BattleParticipantItem,
} from "./types";

function makeParticipant(
  overrides: Partial<BattleParticipantItem> = {}
): BattleParticipantItem {
  return {
    id: "p-1",
    emceeId: "em-gl",
    stageName: "GL",
    billedAs: null,
    guestName: null,
    displayName: "GL",
    slug: "gl",
    hometown: "Cebu City",
    teamSide: "1",
    avatarUrl: null,
    isUnofficial: false,
    isGuest: false,
    crews: [],
    representingOrg: null,
    snapshot: {
      priorWins: 8,
      priorLosses: 1,
      priorDraws: 0,
      priorDecidedCount: 9,
      priorWinRate: 89,
      enteringStreak: { type: "win", count: 3 },
      recentPriorForm: [],
      lastPriorBattle: null,
      leagueBattleOrdinal: 10,
      overallBattleOrdinal: 12,
      careerBattlesCount: 14,
      careerWins: 11,
      careerLosses: 2,
      careerDraws: 0,
      careerWinRate: 85,
      debutYear: 2020,
      championshipsCount: 1,
      championships: [
        {
          tournamentId: "trn-isa-24",
          name: "Isabuhay 2024",
          slug: "isabuhay-2024",
          year: 2024,
        },
      ],
    },
    ...overrides,
  };
}

function makeJudge(
  overrides: Partial<BattleJudgeVoteItem> = {}
): BattleJudgeVoteItem {
  return {
    id: "j-1",
    judgeId: "jdg-1",
    emceeId: "em-loonie",
    name: "Loonie",
    slug: "loonie",
    avatarUrl: null,
    votedForTeam: "1",
    sortOrder: 0,
    isEmcee: true,
    isAnonymous: false,
    foughtCount: 15,
    judgedCount: 40,
    judgedOrdinal: 24,
    decidedJudgedCount: 38,
    majorityRate: 84,
    foughtCompetitors: [],
    ...overrides,
  };
}

describe("resolveBattleTiming", () => {
  it("resolves exact event dates, falls back to event.year for undated events, and detects upcoming status", () => {
    const nowMs = Date.parse("2026-06-01T00:00:00Z");

    const dated = resolveBattleTiming({
      eventDate: "2024-12-20",
      eventYear: 2024,
      isUploaded: true,
      nowMs,
    });
    expect(dated.year).toBe(2024);
    expect(dated.heldDateDisplay).toBe("Dec 20, 2024");
    expect(dated.isUpcoming).toBe(false);

    // Undated 2022 event must display 2022, never DB created_at
    const undated = resolveBattleTiming({
      eventDate: null,
      eventYear: 2022,
      youtubePublishedAt: "2022-09-10T00:00:00Z",
      isUploaded: true,
      nowMs,
    });
    expect(undated.year).toBe(2022);
    expect(undated.heldDateDisplay).toBe("2022");

    // Future scheduled battle not yet uploaded
    const upcoming = resolveBattleTiming({
      eventDate: "2026-06-15",
      eventYear: 2026,
      isUploaded: false,
      nowMs,
    });
    expect(upcoming.isUpcoming).toBe(true);
    expect(upcoming.daysUntilBattle).toBe(14);
  });
});

describe("resolveBattleViewCount", () => {
  it("prefers live YouTube parts sum over legacy battle.view_count", () => {
    expect(resolveBattleViewCount(2_500_000, 1_100_000)).toBe(2_500_000);
    expect(resolveBattleViewCount(0, 950_000)).toBe(950_000);
    expect(resolveBattleViewCount(0, null)).toBe(0);
  });
});

describe("analyzeBattleVerdict", () => {
  const teams = [
    [makeParticipant({ id: "p-1", displayName: "GL", teamSide: "1" })],
    [makeParticipant({ id: "p-2", displayName: "Vitrum", teamSide: "2" })],
  ];

  it("handles unanimous, clear split, 1-vote close, decided-unscored, draw votes, no-show, promo, and upcoming", () => {
    const unanimous = analyzeBattleVerdict({
      teams,
      winner: ["1"],
      judges: Array.from({ length: 5 }, (_, i) =>
        makeJudge({ id: `j-${i}`, name: `Judge ${i}`, votedForTeam: "1", sortOrder: i })
      ),
      isPromo: false,
      isTryout: false,
      isUpcoming: false,
    });
    expect(unanimous.kind).toBe("unanimous");
    expect(unanimous.scoreLabel).toBe("5-0");
    expect(unanimous.winnerLabel).toBe("GL");

    const close = analyzeBattleVerdict({
      teams,
      winner: ["2"],
      judges: [
        makeJudge({ id: "j1", name: "B", votedForTeam: "2", sortOrder: 2 }),
        makeJudge({ id: "j2", name: "A", votedForTeam: "2", sortOrder: 1 }),
        makeJudge({ id: "j3", name: "C", votedForTeam: "2", sortOrder: 3 }),
        makeJudge({ id: "j4", name: "D", votedForTeam: "1", sortOrder: 4 }),
        makeJudge({ id: "j5", name: "E", votedForTeam: "1", sortOrder: 5 }),
      ],
      isPromo: false,
      isTryout: false,
      isUpcoming: false,
    });
    expect(close.kind).toBe("close-1-vote");
    expect(close.scoreLabel).toBe("3-2");
    expect(close.winnerLabel).toBe("Vitrum");
    // Preserves sortOrder on judges
    expect(close.teamBreakdowns[1].judges[0].name).toBe("A");

    // Decided battle with official winner but zero judge scorecard rows
    const decidedUnscored = analyzeBattleVerdict({
      teams,
      winner: ["1"],
      judges: [],
      isPromo: false,
      isTryout: false,
      isUpcoming: false,
    });
    expect(decidedUnscored.kind).toBe("decided-unscored");
    expect(decidedUnscored.isDecided).toBe(true);
    expect(decidedUnscored.winnerLabel).toBe("GL");
    expect(decidedUnscored.scoreLabel).toBeNull();

    // Draw with explicit Draw judge vote preserved
    const draw = analyzeBattleVerdict({
      teams,
      winner: ["Draw"],
      judges: [
        makeJudge({ id: "j1", votedForTeam: "1" }),
        makeJudge({ id: "j2", votedForTeam: "2" }),
        makeJudge({ id: "j3", name: "Anygma", votedForTeam: "Draw" }),
      ],
      isPromo: false,
      isTryout: false,
      isUpcoming: false,
    });
    expect(draw.kind).toBe("draw");
    expect(draw.drawJudges).toHaveLength(1);
    expect(draw.drawJudges[0].name).toBe("Anygma");

    // No-show
    const noShow = analyzeBattleVerdict({
      teams,
      winner: ["1", "No Show"],
      judges: [],
      isPromo: false,
      isTryout: false,
      isUpcoming: false,
    });
    expect(noShow.kind).toBe("no-show");
    expect(noShow.isDecided).toBe(true);
    expect(noShow.winnerLabel).toBe("GL");
  });
});

describe("buildBattleSynopsis & formatting helpers", () => {
  it("supports spoiler-safe synopsis masking and time/ordinal formatters", () => {
    const teams = [
      [makeParticipant({ id: "p-1", displayName: "GL", teamSide: "1" })],
      [makeParticipant({ id: "p-2", displayName: "Vitrum", teamSide: "2" })],
    ];
    const decision = analyzeBattleVerdict({
      teams,
      winner: ["1"],
      judges: Array.from({ length: 5 }, (_, i) =>
        makeJudge({ id: `j-${i}`, votedForTeam: "1" })
      ),
      isPromo: false,
      isTryout: false,
      isUpcoming: false,
    });

    const model = {
      teams,
      organizers: [
        {
          id: "org-ft",
          name: "FlipTop",
          slug: "fliptop",
          logoUrl: null,
          logoStoragePath: null,
          isPrimary: true,
          sortOrder: 0,
        },
      ],
      event: {
        id: "ev-1",
        eventName: "Ahon 15",
        slug: "ahon-15",
        date: "2024-12-20",
        year: 2024,
        venueName: "Metrotent",
        address: null,
        city: "Pasig",
        country: "Philippines",
        googleMapsUrl: null,
        logoUrl: null,
        poster: null,
        parentEvent: null,
      },
      heldDate: "2024-12-20T00:00:00Z",
      heldDateDisplay: "Dec 20, 2024",
      isUpcoming: false,
      decision,
    };

    const withOutcome = buildBattleSynopsis(model, { includeOutcome: true });
    expect(withOutcome).toContain("GL defeated Vitrum, 5-0 unanimous");

    const spoilerFree = buildBattleSynopsis(model, { includeOutcome: false });
    expect(spoilerFree).toContain("A matchup between GL and Vitrum");
    expect(spoilerFree).not.toContain("defeated");

    expect(parseTimestampToSeconds("12:34")).toBe(754);
    expect(parseTimestampToSeconds("1:02:05")).toBe(3725);
    expect(formatSecondsClock(754)).toBe("12:34");
    expect(formatDurationCompact(2100)).toBe("35m");
    expect(formatOrdinalText(1)).toBe("1st");
    expect(formatOrdinalText(2)).toBe("2nd");
    expect(formatOrdinalText(3)).toBe("3rd");
    expect(formatOrdinalText(11)).toBe("11th");
    expect(formatOrdinalText(21)).toBe("21st");
    expect(splitOrdinalParts(10)).toEqual({ num: 10, suffix: "th" });
    expect(splitOrdinalParts(22)).toEqual({ num: 22, suffix: "nd" });
  });
});
