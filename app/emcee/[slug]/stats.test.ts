import { describe, expect, it } from "vitest";
import {
  buildEmceeCareerStats,
  buildNaturalCareerSynopsis,
  computeBattleVoteBreakdown,
  formatActiveSpan,
  formatAgeFromDates,
  resolveBattleOutcome,
} from "./stats";
import type {
  EmceeBattleItem,
  EmceeHostedBattle,
  EmceeJudgedBattle,
  EmceeProfileData,
  EmceeTournamentPlacementInput,
} from "./types";

function makeBattle(overrides: Partial<EmceeBattleItem>): EmceeBattleItem {
  return {
    id: "b-1",
    slug: "gl-vs-vitrum",
    name: null,
    matchupLabel: "GL vs Vitrum",
    opponentsLabel: "Vitrum",
    teammatesLabel: null,
    myTeamSide: "1",
    billedAs: "GL",
    isUnofficial: false,
    matchFormat: "1v1",
    vocalFormat: "a_cappella",
    primaryLanguage: "Tagalog",
    battleClass: "standard",
    isPromo: false,
    isTryout: false,
    isJudged: true,
    winner: ["1"],
    outcome: "win",
    scoreLabel: "5-2",
    isUnanimous: false,
    isSplit: true,
    votesForMe: 5,
    votesAgainstMe: 2,
    judgmentsCount: 7,
    viewCount: 3_500_000,
    durationSeconds: 1800,
    isUploaded: true,
    eventDate: "2024-12-20T00:00:00Z",
    effectiveDate: "2024-12-20T00:00:00Z",
    effectiveDateMs: Date.parse("2024-12-20T00:00:00Z"),
    yearInt: 2024,
    youtubePublishedAt: "2025-01-10T00:00:00Z",
    primaryYoutubeId: "abc123",
    customCoverUrl: null,
    coverUrl: "https://cdn.test/b1.jpg",
    coverFallbackUrl: null,
    posterUrl: "https://cdn.test/p1.jpg",
    eventId: "ev-1",
    eventName: "Ahon 15",
    eventSlug: "ahon-15",
    eventLogoUrl: null,
    venueName: "Metrotent",
    city: "Pasig",
    organizers: [
      {
        id: "org-ft",
        name: "FlipTop",
        slug: "fliptop",
        logoUrl: "https://cdn.test/ft.png",
      },
    ],
    primaryLeagueName: "FlipTop",
    primaryLeagueSlug: "fliptop",
    primaryLeagueLogoUrl: "https://cdn.test/ft.png",
    tournament: null,
    participants: [],
    opponents: [
      {
        id: "p-opp",
        emceeId: "em-vitrum",
        stageName: "Vitrum",
        billedAs: "Vitrum",
        slug: "vitrum",
        teamSide: "2",
        avatarUrl: null,
        isUnofficial: false,
      },
    ],
    teammates: [],
    ...overrides,
  };
}

describe("emcee stats pure helpers", () => {
  it("resolves every battle outcome cleanly without counting draws or promos as wins", () => {
    expect(
      resolveBattleOutcome({
        myTeamSide: "1",
        isUnofficial: false,
        isPromo: false,
        isTryout: false,
        winner: ["1"],
        isUpcoming: false,
      })
    ).toBe("win");

    expect(
      resolveBattleOutcome({
        myTeamSide: "1",
        isUnofficial: false,
        isPromo: false,
        isTryout: false,
        winner: ["2"],
        isUpcoming: false,
      })
    ).toBe("loss");

    expect(
      resolveBattleOutcome({
        myTeamSide: "1",
        isUnofficial: false,
        isPromo: false,
        isTryout: false,
        winner: ["Draw"],
        isUpcoming: false,
      })
    ).toBe("draw");

    expect(
      resolveBattleOutcome({
        myTeamSide: "1",
        isUnofficial: false,
        isPromo: true,
        isTryout: false,
        winner: ["1"],
        isUpcoming: false,
      })
    ).toBe("promo");

    expect(
      resolveBattleOutcome({
        myTeamSide: "1",
        isUnofficial: false,
        isPromo: false,
        isTryout: true,
        winner: ["1"],
        isUpcoming: false,
      })
    ).toBe("tryout");

    expect(
      resolveBattleOutcome({
        myTeamSide: "1",
        isUnofficial: true,
        isPromo: false,
        isTryout: false,
        winner: ["1"],
        isUpcoming: false,
      })
    ).toBe("unofficial");

    expect(
      resolveBattleOutcome({
        myTeamSide: "1",
        isUnofficial: false,
        isPromo: false,
        isTryout: false,
        winner: [],
        isUpcoming: true,
      })
    ).toBe("upcoming");
  });

  it("computes unanimous and split vote breakdowns accurately", () => {
    const unanimous = computeBattleVoteBreakdown({
      myTeamSide: "1",
      judgments: [
        { voted_for_team: "1" },
        { voted_for_team: "1" },
        { voted_for_team: "1" },
        { voted_for_team: "1" },
        { voted_for_team: "1" },
      ],
    });
    expect(unanimous.scoreLabel).toBe("5-0");
    expect(unanimous.isUnanimous).toBe(true);
    expect(unanimous.isSplit).toBe(false);

    const split = computeBattleVoteBreakdown({
      myTeamSide: "2",
      judgments: [
        { voted_for_team: "2" },
        { voted_for_team: "2" },
        { voted_for_team: "2" },
        { voted_for_team: "1" },
        { voted_for_team: "1" },
      ],
    });
    expect(split.scoreLabel).toBe("3-2");
    expect(split.isUnanimous).toBe(false);
    expect(split.isSplit).toBe(true);
  });

  it("aggregates career stats, 1v1 split, streak, tournament bracket order, judging alignment, rematches, and partners", () => {
    const battles: EmceeBattleItem[] = [
      // Latest: 1v1 Finals win (unanimous)
      makeBattle({
        id: "b-finals",
        slug: "gl-vs-vitrum",
        outcome: "win",
        isUnanimous: true,
        isSplit: false,
        scoreLabel: "5-0",
        viewCount: 1_200_000_000,
        effectiveDate: "2024-12-20T00:00:00Z",
        effectiveDateMs: Date.parse("2024-12-20T00:00:00Z"),
        yearInt: 2024,
        tournament: {
          id: "t-isa-2024",
          name: "Isabuhay 2024",
          slug: "isabuhay-2024",
          year: 2024,
          stage: "Finals",
          logoUrl: null,
          posterUrl: null,
          organizationName: "FlipTop",
          organizationSlug: "fliptop",
          organizationLogoUrl: null,
        },
      }),
      // Semis win (split) vs same opponent Vitrum (rematch!)
      makeBattle({
        id: "b-semis",
        slug: "gl-vs-vitrum-1",
        outcome: "win",
        isUnanimous: false,
        isSplit: true,
        scoreLabel: "4-3",
        viewCount: 5_000_000,
        effectiveDate: "2024-09-10T00:00:00Z",
        effectiveDateMs: Date.parse("2024-09-10T00:00:00Z"),
        yearInt: 2024,
        tournament: {
          id: "t-isa-2024",
          name: "Isabuhay 2024",
          slug: "isabuhay-2024",
          year: 2024,
          stage: "Semifinals",
          logoUrl: null,
          posterUrl: null,
          organizationName: "FlipTop",
          organizationSlug: "fliptop",
          organizationLogoUrl: null,
        },
      }),
      // Earlier 2v2 loss with partner Plaridhel
      makeBattle({
        id: "b-2v2",
        slug: "gl-plaridhel-vs-duo",
        matchFormat: "2v2",
        outcome: "loss",
        isUnanimous: false,
        isSplit: false,
        scoreLabel: "4-1",
        viewCount: 2_000_000,
        effectiveDate: "2022-05-01T00:00:00Z",
        effectiveDateMs: Date.parse("2022-05-01T00:00:00Z"),
        yearInt: 2022,
        opponents: [
          {
            id: "p-o2",
            emceeId: "em-other",
            stageName: "Other",
            billedAs: "Other",
            slug: "other",
            teamSide: "2",
            avatarUrl: null,
            isUnofficial: false,
          },
        ],
        teammates: [
          {
            id: "p-mate",
            emceeId: "em-plaridhel",
            stageName: "Plaridhel",
            billedAs: "Plaridhel",
            slug: "plaridhel",
            teamSide: "1",
            avatarUrl: null,
            isUnofficial: false,
          },
        ],
      }),
      // Promo match (should not affect W-L or streak)
      makeBattle({
        id: "b-promo",
        slug: "gl-vs-promo",
        isPromo: true,
        outcome: "promo",
        scoreLabel: null,
        viewCount: 1_000_000,
        effectiveDate: "2025-02-01T00:00:00Z",
        effectiveDateMs: Date.parse("2025-02-01T00:00:00Z"),
        yearInt: 2025,
        opponents: [],
      }),
    ];

    const placements: EmceeTournamentPlacementInput[] = [
      {
        tournamentId: "t-isa-2024",
        name: "Isabuhay 2024",
        slug: "isabuhay-2024",
        year: 2024,
        logoUrl: null,
        posterUrl: null,
        organizationName: "FlipTop",
        organizationSlug: "fliptop",
        organizationLogoUrl: null,
        placement: 1,
      },
    ];

    const judgedBattles: EmceeJudgedBattle[] = [
      {
        battleId: "j-1",
        slug: "a-vs-b",
        matchupLabel: "A vs B",
        eventName: "Bwelta",
        eventSlug: "bwelta",
        leagueName: "FlipTop",
        leagueSlug: "fliptop",
        leagueLogoUrl: null,
        effectiveDate: "2024-06-01T00:00:00Z",
        effectiveDateMs: Date.parse("2024-06-01T00:00:00Z"),
        votedForTeam: "1",
        votedForLabel: "A",
        finalWinnerLabel: "A",
        scoreLabel: "5-0",
        alignment: "majority",
        viewCount: 500_000,
      },
      {
        battleId: "j-2",
        slug: "c-vs-d",
        matchupLabel: "C vs D",
        eventName: "Gubat",
        eventSlug: "gubat",
        leagueName: "Motus",
        leagueSlug: "motus",
        leagueLogoUrl: null,
        effectiveDate: "2024-07-01T00:00:00Z",
        effectiveDateMs: Date.parse("2024-07-01T00:00:00Z"),
        votedForTeam: "2",
        votedForLabel: "D",
        finalWinnerLabel: "C",
        scoreLabel: "4-1",
        alignment: "dissent",
        viewCount: 200_000,
      },
    ];

    const hostedBattles: EmceeHostedBattle[] = [
      {
        battleId: "h-1",
        slug: "e-vs-f",
        matchupLabel: "E vs F",
        eventName: "Gubat 14",
        eventSlug: "gubat-14",
        leagueName: "FlipTop",
        leagueSlug: "fliptop",
        leagueLogoUrl: null,
        effectiveDate: "2024-08-01T00:00:00Z",
        effectiveDateMs: Date.parse("2024-08-01T00:00:00Z"),
        matchFormat: "1v1",
        viewCount: 300_000,
      },
    ];

    const stats = buildEmceeCareerStats({
      affiliations: [
        {
          organizationId: "org-ft",
          name: "FlipTop",
          slug: "fliptop",
          logoUrl: "https://cdn.test/ft.png",
          divisionName: "Bisaya",
          debutYear: 2020,
          isActive: true,
        },
      ],
      battles,
      placements,
      judgedBattles,
      hostedBattles,
      currentYear: 2026,
    });

    expect(stats.totalBattles).toBe(4);
    expect(stats.overallRecord).toEqual({
      wins: 2,
      losses: 1,
      draws: 0,
      judgedCount: 3,
      winRate: 67,
      unanimousWins: 1,
      splitWins: 1,
    });
    expect(stats.solo1v1Record).toEqual({
      wins: 2,
      losses: 0,
      draws: 0,
      judgedCount: 2,
      winRate: 100,
      unanimousWins: 1,
      splitWins: 1,
    });
    expect(stats.streak).toEqual({ type: "win", count: 2 });
    expect(stats.recentForm.map((b) => b.id)).toEqual([
      "b-2v2",
      "b-semis",
      "b-finals",
    ]);
    expect(stats.judgeVotes).toEqual({
      votesFor: 15,
      votesAgainst: 6,
      voteSharePct: 71,
      scoredBattlesCount: 3,
    });
    expect(stats.formatSplits.solo1v1.count).toBe(3);
    expect(stats.formatSplits.multiFormat.count).toBe(1);
    expect(stats.formatSplits.tournament.count).toBe(2);
    expect(stats.formatSplits.standard.count).toBe(1);
    expect(stats.viewsTrend.map((b) => b.id)).toEqual([
      "b-2v2",
      "b-semis",
      "b-finals",
      "b-promo",
    ]);
    expect(stats.medianViews).toBe(3_500_000);
    expect(stats.judgingCoverage).toEqual({
      eligibleJudgedCount: 3,
      recordedCount: 3,
      missingResultCount: 0,
    });
    expect(formatActiveSpan(stats.activeYearStart, stats.activeYearEnd)).toBe(
      "2020–2025"
    );
    // Continuous timeline fills gap year 2023 with 0
    expect(stats.activityByYear).toEqual([
      { year: 2022, count: 1 },
      { year: 2023, count: 0 },
      { year: 2024, count: 2 },
      { year: 2025, count: 1 },
    ]);
    expect(stats.latestBattle?.id).toBe("b-promo");
    expect(stats.championships).toHaveLength(1);
    // Semifinals ordered before Finals inside tournament run
    expect(stats.tournamentRuns[0].battles.map((b) => b.id)).toEqual([
      "b-semis",
      "b-finals",
    ]);
    expect(stats.frequentOpponents).toHaveLength(1);
    expect(stats.frequentOpponents[0]).toMatchObject({
      stageName: "Vitrum",
      battlesCount: 2,
      wins: 2,
      losses: 0,
    });
    expect(stats.tagTeamPartners).toHaveLength(1);
    expect(stats.tagTeamPartners[0]).toMatchObject({
      stageName: "Plaridhel",
      battlesCount: 1,
      losses: 1,
    });
    expect(stats.judgingStats).toMatchObject({
      totalJudged: 2,
      majorityCount: 1,
      dissentCount: 1,
      majorityRate: 50,
    });
    expect(stats.hostedCount).toBe(1);

    const profile: EmceeProfileData = {
      id: "em-gl",
      slug: "gl",
      stageName: "GL",
      realName: null,
      aliases: [],
      hometown: "Cebu City",
      birthdate: "1995-05-10",
      deathDate: null,
      genderIdentity: "male",
      bioMarkdown: null,
      updatedAt: null,
      avatar: { url: null, alt: "GL", caption: null, credit: null, sourceUrl: null },
      crews: [],
      leagueAffiliations: [],
      tags: [],
      socials: [],
    };
    const synopsis = buildNaturalCareerSynopsis(profile, stats);
    expect(synopsis).toContain("GL is a battle rap emcee from Cebu City");
    expect(synopsis).toContain("1.2B views");
    expect(synopsis).toContain("Isabuhay 2024");
    expect(
      formatAgeFromDates("1995-05-10", null, new Date("2026-06-01T00:00:00Z"))
    ).toBe(31);
  });
});
