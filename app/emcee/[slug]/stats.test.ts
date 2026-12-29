import { describe, expect, it } from "vitest";
import {
  buildCareerExtremes,
  buildCareerFirsts,
  buildDecisionMargins,
  buildEmceeCareerStats,
  buildFrequentOpponents,
  buildNaturalCareerSynopsis,
  buildTagTeamPartners,
  buildTournamentStageBreakdown,
  computeBattleVoteBreakdown,
  formatActiveSpan,
  formatAgeFromDates,
  groupCareerFirsts,
  hasEmceeStatsTabContent,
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
    country: "Philippines",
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

  it("derives career firsts accurately across tryout/official debut, formats, languages, international, rematch, finals/title, judging, and hosting", () => {
    const careerBattles: EmceeBattleItem[] = [
      // Undated & upcoming battles should be ignored
      makeBattle({
        id: "b-undated",
        slug: "undated",
        effectiveDate: null,
        effectiveDateMs: 0,
        yearInt: null,
      }),
      makeBattle({
        id: "b-upcoming",
        slug: "upcoming",
        outcome: "upcoming",
        effectiveDate: "2027-01-01T00:00:00Z",
        effectiveDateMs: Date.parse("2027-01-01T00:00:00Z"),
        yearInt: 2027,
      }),
      // #1: Tryout debut
      makeBattle({
        id: "b-tryout",
        slug: "emcee-vs-rookie",
        opponentsLabel: "Rookie",
        isTryout: true,
        outcome: "tryout",
        scoreLabel: null,
        judgmentsCount: 0,
        effectiveDate: "2018-03-10T00:00:00Z",
        effectiveDateMs: Date.parse("2018-03-10T00:00:00Z"),
        yearInt: 2018,
        eventName: "Process of Illumination 6",
        opponents: [
          {
            id: "o-rookie",
            emceeId: "em-rookie",
            stageName: "Rookie",
            billedAs: "Rookie",
            slug: "rookie",
            teamSide: "2",
            avatarUrl: null,
            isUnofficial: false,
          },
        ],
      }),
      // #2: First official battle + First Win (split) + First Tournament
      makeBattle({
        id: "b-official-win",
        slug: "emcee-vs-rival",
        opponentsLabel: "Rival",
        outcome: "win",
        isUnanimous: false,
        isSplit: true,
        scoreLabel: "3-2",
        judgmentsCount: 5,
        effectiveDate: "2019-04-12T00:00:00Z",
        effectiveDateMs: Date.parse("2019-04-12T00:00:00Z"),
        yearInt: 2019,
        tournament: {
          id: "t-2019",
          name: "Isabuhay 2019",
          slug: "isabuhay-2019",
          year: 2019,
          stage: "Round 1",
          logoUrl: null,
          posterUrl: null,
          organizationName: "FlipTop",
          organizationSlug: "fliptop",
          organizationLogoUrl: null,
        },
        opponents: [
          {
            id: "o-rival-1",
            emceeId: "em-rival",
            stageName: "Rival",
            billedAs: "Rival",
            slug: "rival",
            teamSide: "2",
            avatarUrl: null,
            isUnofficial: false,
          },
        ],
      }),
      // #3: First Finals + First Loss (different tournament from First Title -> emits First Finals!)
      makeBattle({
        id: "b-finals-loss",
        slug: "emcee-vs-champ19",
        opponentsLabel: "Champ19",
        outcome: "loss",
        isUnanimous: false,
        isSplit: false,
        scoreLabel: "4-3",
        judgmentsCount: 7,
        effectiveDate: "2019-12-14T00:00:00Z",
        effectiveDateMs: Date.parse("2019-12-14T00:00:00Z"),
        yearInt: 2019,
        tournament: {
          id: "t-2019",
          name: "Isabuhay 2019",
          slug: "isabuhay-2019",
          year: 2019,
          stage: "Finals",
          logoUrl: null,
          posterUrl: null,
          organizationName: "FlipTop",
          organizationSlug: "fliptop",
          organizationLogoUrl: null,
        },
        opponents: [
          {
            id: "o-champ19",
            emceeId: "em-champ19",
            stageName: "Champ19",
            billedAs: "Champ19",
            slug: "champ19",
            teamSide: "2",
            avatarUrl: null,
            isUnofficial: false,
          },
        ],
      }),
      // #4: First Unanimous Win + First 2v2 + First With Beat
      makeBattle({
        id: "b-2v2-beat",
        slug: "emcee-mate-vs-duo",
        matchFormat: "2v2",
        vocalFormat: "with_beat",
        outcome: "win",
        isUnanimous: true,
        isSplit: false,
        scoreLabel: "5-0",
        judgmentsCount: 5,
        effectiveDate: "2020-08-01T00:00:00Z",
        effectiveDateMs: Date.parse("2020-08-01T00:00:00Z"),
        yearInt: 2020,
        opponentsLabel: "Duo A / Duo B",
        teammatesLabel: "Partner",
        opponents: [
          {
            id: "o-duoa",
            emceeId: "em-duoa",
            stageName: "Duo A",
            billedAs: "Duo A",
            slug: "duo-a",
            teamSide: "2",
            avatarUrl: null,
            isUnofficial: false,
          },
        ],
      }),
      // #5: First English Battle + First International + First Rematch (vs Rival)
      makeBattle({
        id: "b-intl-rematch",
        slug: "emcee-vs-rival-2",
        opponentsLabel: "Rival",
        primaryLanguage: "English",
        country: "Canada",
        outcome: "win",
        isUnanimous: true,
        isSplit: false,
        scoreLabel: "5-0",
        judgmentsCount: 5,
        effectiveDate: "2021-10-15T00:00:00Z",
        effectiveDateMs: Date.parse("2021-10-15T00:00:00Z"),
        yearInt: 2021,
        opponents: [
          {
            id: "o-rival-2",
            emceeId: "em-rival",
            stageName: "Rival",
            billedAs: "Rival",
            slug: "rival",
            teamSide: "2",
            avatarUrl: null,
            isUnofficial: false,
          },
        ],
      }),
      // #6: First Title (2022 Finals Win)
      makeBattle({
        id: "b-title-2022",
        slug: "emcee-vs-finalist22",
        opponentsLabel: "Finalist22",
        outcome: "win",
        isUnanimous: false,
        isSplit: true,
        scoreLabel: "5-2",
        judgmentsCount: 7,
        effectiveDate: "2022-12-17T00:00:00Z",
        effectiveDateMs: Date.parse("2022-12-17T00:00:00Z"),
        yearInt: 2022,
        tournament: {
          id: "t-2022",
          name: "Isabuhay 2022",
          slug: "isabuhay-2022",
          year: 2022,
          stage: "Finals",
          logoUrl: null,
          posterUrl: null,
          organizationName: "FlipTop",
          organizationSlug: "fliptop",
          organizationLogoUrl: null,
        },
        opponents: [
          {
            id: "o-fin22",
            emceeId: "em-fin22",
            stageName: "Finalist22",
            billedAs: "Finalist22",
            slug: "finalist22",
            teamSide: "2",
            avatarUrl: null,
            isUnofficial: false,
          },
        ],
      }),
    ];

    const stats = buildEmceeCareerStats({
      affiliations: [],
      battles: careerBattles,
      placements: [
        {
          tournamentId: "t-2022",
          name: "Isabuhay 2022",
          slug: "isabuhay-2022",
          year: 2022,
          logoUrl: null,
          posterUrl: null,
          organizationName: "FlipTop",
          organizationSlug: "fliptop",
          organizationLogoUrl: null,
          placement: 1,
        },
      ],
      judgedBattles: [
        {
          battleId: "j-late",
          slug: "late-judge",
          matchupLabel: "X vs Y",
          eventName: "Event B",
          eventSlug: "event-b",
          leagueName: "FlipTop",
          leagueSlug: "fliptop",
          leagueLogoUrl: null,
          effectiveDate: "2023-05-01T00:00:00Z",
          effectiveDateMs: Date.parse("2023-05-01T00:00:00Z"),
          votedForTeam: "1",
          votedForLabel: "X",
          finalWinnerLabel: "X",
          scoreLabel: "5-0",
          alignment: "majority",
          viewCount: 100_000,
        },
        {
          battleId: "j-early",
          slug: "early-judge",
          matchupLabel: "A vs B",
          eventName: "Event A",
          eventSlug: "event-a",
          leagueName: "FlipTop",
          leagueSlug: "fliptop",
          leagueLogoUrl: null,
          effectiveDate: "2020-02-01T00:00:00Z",
          effectiveDateMs: Date.parse("2020-02-01T00:00:00Z"),
          votedForTeam: "1",
          votedForLabel: "A",
          finalWinnerLabel: "A",
          scoreLabel: "5-0",
          alignment: "majority",
          viewCount: 100_000,
        },
      ],
      hostedBattles: [
        {
          battleId: "h-early",
          slug: "early-host",
          matchupLabel: "C vs D",
          eventName: "Gubat",
          eventSlug: "gubat",
          leagueName: "FlipTop",
          leagueSlug: "fliptop",
          leagueLogoUrl: null,
          effectiveDate: "2021-01-01T00:00:00Z",
          effectiveDateMs: Date.parse("2021-01-01T00:00:00Z"),
          matchFormat: "1v1",
          viewCount: 50_000,
        },
      ],
      currentYear: 2026,
    });

    const byKind = new Map(stats.careerFirsts.map((f) => [f.kind, f]));
    expect(byKind.get("first_battle")).toMatchObject({
      label: "First Tryout",
      targetId: "b-tryout",
      careerBattleNumber: 1,
    });
    expect(byKind.get("first_official")).toMatchObject({
      label: "First Official Battle",
      targetId: "b-official-win",
      careerBattleNumber: 2,
    });
    expect(byKind.get("first_win")).toMatchObject({
      targetId: "b-official-win",
      careerBattleNumber: 2,
    });
    expect(byKind.get("first_tournament")).toMatchObject({
      targetId: "b-official-win",
      detailNote: "Isabuhay 2019",
    });
    expect(byKind.get("first_loss")).toMatchObject({
      targetId: "b-finals-loss",
      careerBattleNumber: 3,
    });
    expect(byKind.get("first_finals")).toMatchObject({
      targetId: "b-finals-loss",
      detailNote: "Isabuhay 2019",
    });
    expect(byKind.get("first_judged")).toMatchObject({
      targetId: "j-early",
      href: "/battle/early-judge",
    });
    expect(byKind.get("first_unanimous_win")).toMatchObject({
      targetId: "b-2v2-beat",
      careerBattleNumber: 4,
    });
    expect(byKind.get("first_multi_format")).toMatchObject({
      label: "First 2v2",
      targetId: "b-2v2-beat",
    });
    expect(byKind.get("first_vocal_style")).toMatchObject({
      label: "First With Beat",
      targetId: "b-2v2-beat",
    });
    expect(byKind.get("first_hosted")).toMatchObject({
      targetId: "h-early",
      href: "/battle/early-host",
    });
    expect(byKind.get("first_language")).toMatchObject({
      label: "First English Battle",
      targetId: "b-intl-rematch",
      careerBattleNumber: 5,
    });
    expect(byKind.get("first_international")).toMatchObject({
      label: "First International",
      targetId: "b-intl-rematch",
      detailNote: "Canada",
    });
    expect(byKind.get("first_rematch")).toMatchObject({
      label: "First Rematch",
      targetId: "b-intl-rematch",
    });
    expect(byKind.get("first_championship")).toMatchObject({
      label: "First Title",
      targetType: "tournament",
      targetId: "t-2022",
      href: "/tournament/isabuhay-2022",
    });

    // Grouping merges overlapping milestones on the same battle without repeating rows
    const grouped = groupCareerFirsts(stats.careerFirsts);
    const officialRow = grouped.find((g) => g.targetId === "b-official-win")!;
    expect(officialRow.labels).toEqual([
      "First Official Battle",
      "First Win",
      "First Tournament",
    ]);
    const beatRow = grouped.find((g) => g.targetId === "b-2v2-beat")!;
    expect(beatRow.labels).toEqual([
      "First Unanimous Win",
      "First 2v2",
      "First With Beat",
    ]);
    const intlRow = grouped.find((g) => g.targetId === "b-intl-rematch")!;
    expect(intlRow.labels).toEqual([
      "First English Battle",
      "First International",
      "First Rematch",
    ]);
    expect(intlRow.detailNotes).toEqual(["Canada"]);
  });

  it("suppresses redundant First Unanimous Win and First Finals when identical to First Win or First Title, and orders same-day tournament battles by stage", () => {
    const sameDayDate = "2024-12-20T00:00:00Z";
    const sameDayMs = Date.parse(sameDayDate);
    const sameDayBattles: EmceeBattleItem[] = [
      // Finals listed before Semis in input array; tie-breaker should order Semis (#1) before Finals (#2)
      makeBattle({
        id: "b-finals",
        slug: "finals-win",
        outcome: "win",
        isUnanimous: true,
        isSplit: false,
        scoreLabel: "5-0",
        judgmentsCount: 5,
        effectiveDate: sameDayDate,
        effectiveDateMs: sameDayMs,
        tournament: {
          id: "t-day",
          name: "One Day Cup",
          slug: "one-day-cup",
          year: 2024,
          stage: "Finals",
          logoUrl: null,
          posterUrl: null,
          organizationName: "FlipTop",
          organizationSlug: "fliptop",
          organizationLogoUrl: null,
        },
      }),
      makeBattle({
        id: "b-semis",
        slug: "semis-win",
        outcome: "win",
        isUnanimous: true,
        isSplit: false,
        scoreLabel: "5-0",
        judgmentsCount: 5,
        effectiveDate: sameDayDate,
        effectiveDateMs: sameDayMs,
        tournament: {
          id: "t-day",
          name: "One Day Cup",
          slug: "one-day-cup",
          year: 2024,
          stage: "Semifinals",
          logoUrl: null,
          posterUrl: null,
          organizationName: "FlipTop",
          organizationSlug: "fliptop",
          organizationLogoUrl: null,
        },
      }),
    ];

    const firsts = buildCareerFirsts({
      battles: sameDayBattles,
      championships: [
        {
          tournamentId: "t-day",
          name: "One Day Cup",
          slug: "one-day-cup",
          year: 2024,
          logoUrl: null,
          posterUrl: null,
          organizationName: "FlipTop",
          organizationSlug: "fliptop",
          organizationLogoUrl: null,
          placement: 1,
          furthestStage: "Champion",
          isChampion: true,
          isRunnerUp: false,
          isOngoing: false,
          battles: sameDayBattles,
        },
      ],
      judgedBattles: [],
      hostedBattles: [],
    });

    const kinds = firsts.map((f) => f.kind);
    expect(kinds).toContain("first_battle");
    expect(kinds).toContain("first_win");
    expect(kinds).toContain("first_championship");
    expect(kinds).not.toContain("first_official");
    expect(kinds).not.toContain("first_unanimous_win");
    expect(kinds).not.toContain("first_finals");

    // Semifinals ordered as Battle #1
    const firstBattle = firsts.find((f) => f.kind === "first_battle")!;
    expect(firstBattle.targetId).toBe("b-semis");
    expect(firstBattle.careerBattleNumber).toBe(1);
  });

  it("enriches rematches with 1v1 splits, judge votes, formats, year span, views, upcoming flag, and chronological battles", () => {
    const rematchBattles: EmceeBattleItem[] = [
      // Later 2v2 loss vs Rival (2024)
      makeBattle({
        id: "rm-2",
        slug: "gl-mate-vs-rival-other",
        matchFormat: "2v2",
        outcome: "loss",
        votesForMe: 2,
        votesAgainstMe: 3,
        judgmentsCount: 5,
        scoreLabel: "3-2",
        viewCount: 4_000_000,
        effectiveDate: "2024-08-10T00:00:00Z",
        effectiveDateMs: Date.parse("2024-08-10T00:00:00Z"),
        yearInt: 2024,
        primaryLeagueName: "Motus",
        opponents: [
          {
            id: "o-r2",
            emceeId: "em-rival",
            stageName: "Rival",
            billedAs: "Rival",
            slug: "rival",
            teamSide: "2",
            avatarUrl: "https://cdn.test/rival.jpg",
            isUnofficial: false,
          },
        ],
      }),
      // Earlier 1v1 win vs Rival (2021)
      makeBattle({
        id: "rm-1",
        slug: "gl-vs-rival-1",
        matchFormat: "1v1",
        outcome: "win",
        votesForMe: 5,
        votesAgainstMe: 0,
        judgmentsCount: 5,
        scoreLabel: "5-0",
        viewCount: 6_000_000,
        effectiveDate: "2021-05-01T00:00:00Z",
        effectiveDateMs: Date.parse("2021-05-01T00:00:00Z"),
        yearInt: 2021,
        primaryLeagueName: "FlipTop",
        opponents: [
          {
            id: "o-r1",
            emceeId: "em-rival",
            stageName: "Rival",
            billedAs: "Rival",
            slug: "rival",
            teamSide: "2",
            avatarUrl: null,
            isUnofficial: false,
          },
        ],
      }),
      // Upcoming 1v1 trilogy vs Rival (2026)
      makeBattle({
        id: "rm-3",
        slug: "gl-vs-rival-3",
        matchFormat: "1v1",
        outcome: "upcoming",
        votesForMe: 0,
        votesAgainstMe: 0,
        judgmentsCount: 0,
        scoreLabel: null,
        viewCount: 0,
        effectiveDate: "2026-12-30T00:00:00Z",
        effectiveDateMs: Date.parse("2026-12-30T00:00:00Z"),
        yearInt: 2026,
        primaryLeagueName: "FlipTop",
        opponents: [
          {
            id: "o-r3",
            emceeId: "em-rival",
            stageName: "Rival",
            billedAs: "Rival",
            slug: "rival",
            teamSide: "2",
            avatarUrl: null,
            isUnofficial: false,
          },
        ],
      }),
      // Second rematch opponent with same 2 battles? Give 2 battles with higher views than a 3rd opponent
      makeBattle({
        id: "rm-b1",
        slug: "gl-vs-guest-1",
        outcome: "draw",
        votesForMe: 0,
        votesAgainstMe: 0,
        viewCount: 500_000,
        effectiveDate: "2022-01-01T00:00:00Z",
        effectiveDateMs: Date.parse("2022-01-01T00:00:00Z"),
        yearInt: 2022,
        opponents: [
          {
            id: "o-g1",
            emceeId: null,
            stageName: "Guest MC",
            billedAs: "Guest MC",
            slug: null,
            teamSide: "2",
            avatarUrl: null,
            isUnofficial: false,
          },
        ],
      }),
      makeBattle({
        id: "rm-b2",
        slug: "gl-vs-guest-2",
        outcome: "win",
        votesForMe: 4,
        votesAgainstMe: 1,
        viewCount: 500_000,
        effectiveDate: "2023-01-01T00:00:00Z",
        effectiveDateMs: Date.parse("2023-01-01T00:00:00Z"),
        yearInt: 2023,
        opponents: [
          {
            id: "o-g2",
            emceeId: null,
            stageName: "Guest MC",
            billedAs: "Guest MC",
            slug: null,
            teamSide: "2",
            avatarUrl: null,
            isUnofficial: false,
          },
        ],
      }),
    ];

    const opponents = buildFrequentOpponents(rematchBattles);
    expect(opponents).toHaveLength(2);

    expect(opponents[0]).toMatchObject({
      stageName: "Rival",
      avatarUrl: "https://cdn.test/rival.jpg",
      battlesCount: 3,
      wins: 1,
      losses: 1,
      draws: 0,
      unjudgedCount: 1,
      hasUpcoming: true,
      solo1v1Count: 2,
      solo1v1Wins: 1,
      solo1v1Losses: 0,
      solo1v1Draws: 0,
      votesFor: 7,
      votesAgainst: 3,
      formats: ["1v1", "2v2"],
      leagues: ["FlipTop", "Motus"],
      totalViews: 10_000_000,
      firstYear: 2021,
      lastYear: 2026,
    });
    expect(opponents[0].battles.map((b) => b.id)).toEqual([
      "rm-1",
      "rm-2",
      "rm-3",
    ]);

    expect(opponents[1]).toMatchObject({
      emceeId: null,
      stageName: "Guest MC",
      battlesCount: 2,
      wins: 1,
      losses: 0,
      draws: 1,
      totalViews: 1_000_000,
      firstYear: 2022,
      lastYear: 2023,
    });
  });

  it("enriches tag-team partners with win rate, tournament runs, championships won together, judge votes, and chronological battles", () => {
    const partnerRef = {
      id: "p-abra",
      emceeId: "em-abra",
      stageName: "Abra",
      billedAs: "Abra",
      slug: "abra",
      teamSide: "1",
      avatarUrl: "https://cdn.test/abra.jpg",
      isUnofficial: false,
    };

    const dpdFinals = makeBattle({
      id: "dpd-finals",
      slug: "loonie-abra-vs-ss-tipsy",
      matchFormat: "2v2",
      outcome: "win",
      votesForMe: 5,
      votesAgainstMe: 0,
      judgmentsCount: 5,
      scoreLabel: "5-0",
      viewCount: 18_000_000,
      effectiveDate: "2012-12-15T00:00:00Z",
      effectiveDateMs: Date.parse("2012-12-15T00:00:00Z"),
      yearInt: 2012,
      teammatesLabel: "Abra",
      teammates: [partnerRef],
      tournament: {
        id: "t-dpd-2012",
        name: "Dos Por Dos 2012",
        slug: "dos-por-dos-2012",
        year: 2012,
        stage: "Finals",
        logoUrl: null,
        posterUrl: null,
        organizationName: "FlipTop",
        organizationSlug: "fliptop",
        organizationLogoUrl: null,
      },
    });

    const dpdSemis = makeBattle({
      id: "dpd-semis",
      slug: "loonie-abra-vs-semis",
      matchFormat: "2v2",
      outcome: "win",
      votesForMe: 4,
      votesAgainstMe: 1,
      judgmentsCount: 5,
      scoreLabel: "4-1",
      viewCount: 9_000_000,
      effectiveDate: "2012-09-10T00:00:00Z",
      effectiveDateMs: Date.parse("2012-09-10T00:00:00Z"),
      yearInt: 2012,
      teammatesLabel: "Abra",
      teammates: [partnerRef],
      tournament: {
        id: "t-dpd-2012",
        name: "Dos Por Dos 2012",
        slug: "dos-por-dos-2012",
        year: 2012,
        stage: "Semifinals",
        logoUrl: null,
        posterUrl: null,
        organizationName: "FlipTop",
        organizationSlug: "fliptop",
        organizationLogoUrl: null,
      },
    });

    const soloChampBattle = makeBattle({
      id: "isa-finals",
      slug: "loonie-vs-tipsy",
      matchFormat: "1v1",
      outcome: "win",
      teammates: [],
      effectiveDate: "2016-12-16T00:00:00Z",
      effectiveDateMs: Date.parse("2016-12-16T00:00:00Z"),
      yearInt: 2016,
      tournament: {
        id: "t-isa-2016",
        name: "Isabuhay 2016",
        slug: "isabuhay-2016",
        year: 2016,
        stage: "Finals",
        logoUrl: null,
        posterUrl: null,
        organizationName: "FlipTop",
        organizationSlug: "fliptop",
        organizationLogoUrl: null,
      },
    });

    const partners = buildTagTeamPartners(
      [dpdFinals, dpdSemis, soloChampBattle],
      [
        {
          tournamentId: "t-dpd-2012",
          name: "Dos Por Dos 2012",
          slug: "dos-por-dos-2012",
          year: 2012,
          logoUrl: null,
          posterUrl: null,
          organizationName: "FlipTop",
          organizationSlug: "fliptop",
          organizationLogoUrl: null,
          placement: 1,
          furthestStage: "Champion",
          isChampion: true,
          isRunnerUp: false,
          isOngoing: false,
          battles: [dpdSemis, dpdFinals],
        },
        {
          tournamentId: "t-isa-2016",
          name: "Isabuhay 2016",
          slug: "isabuhay-2016",
          year: 2016,
          logoUrl: null,
          posterUrl: null,
          organizationName: "FlipTop",
          organizationSlug: "fliptop",
          organizationLogoUrl: null,
          placement: 1,
          furthestStage: "Champion",
          isChampion: true,
          isRunnerUp: false,
          isOngoing: false,
          battles: [soloChampBattle],
        },
      ]
    );

    expect(partners).toHaveLength(1);
    expect(partners[0]).toMatchObject({
      stageName: "Abra",
      battlesCount: 2,
      wins: 2,
      losses: 0,
      draws: 0,
      winRate: 100,
      votesFor: 9,
      votesAgainst: 1,
      formats: ["2v2"],
      tournamentRunsCount: 1,
      totalViews: 27_000_000,
      firstYear: 2012,
      lastYear: 2012,
      championshipsTogether: [
        {
          tournamentId: "t-dpd-2012",
          name: "Dos Por Dos 2012",
          slug: "dos-por-dos-2012",
          year: 2012,
        },
      ],
    });
    expect(partners[0].battles.map((b) => b.id)).toEqual([
      "dpd-semis",
      "dpd-finals",
    ]);
  });

  it("computes career extremes: win vs unbeaten streaks, 1-vote clutch splits, busiest year, longest layoff, and viewership tiers", () => {
    const extremeBattles: EmceeBattleItem[] = [
      // 2019: Win #1 (3-2 clutch win, 1.5M views)
      makeBattle({
        id: "ex-1",
        slug: "b-2019-1",
        outcome: "win",
        votesForMe: 3,
        votesAgainstMe: 2,
        judgmentsCount: 5,
        viewCount: 1_500_000,
        effectiveDate: "2019-02-01T00:00:00Z",
        effectiveDateMs: Date.parse("2019-02-01T00:00:00Z"),
        yearInt: 2019,
      }),
      // 2019: Win #2 (5-0 non-clutch, 6M views)
      makeBattle({
        id: "ex-2",
        slug: "b-2019-2",
        outcome: "win",
        votesForMe: 5,
        votesAgainstMe: 0,
        judgmentsCount: 5,
        viewCount: 6_000_000,
        effectiveDate: "2019-06-01T00:00:00Z",
        effectiveDateMs: Date.parse("2019-06-01T00:00:00Z"),
        yearInt: 2019,
      }),
      // 2021-09: Comeback after 2y 3m layoff! Draw breaks win streak (2) but keeps unbeaten streak alive (3)
      makeBattle({
        id: "ex-3",
        slug: "b-2021-comeback",
        opponentsLabel: "Comeback Opp",
        outcome: "draw",
        votesForMe: 0,
        votesAgainstMe: 0,
        judgmentsCount: 0,
        viewCount: 400_000,
        effectiveDate: "2021-09-15T00:00:00Z",
        effectiveDateMs: Date.parse("2021-09-15T00:00:00Z"),
        yearInt: 2021,
      }),
      // 2021-10: Promo (must NOT break streaks!)
      makeBattle({
        id: "ex-promo",
        slug: "b-2021-promo",
        outcome: "promo",
        isPromo: true,
        votesForMe: 0,
        votesAgainstMe: 0,
        viewCount: 200_000,
        effectiveDate: "2021-10-01T00:00:00Z",
        effectiveDateMs: Date.parse("2021-10-01T00:00:00Z"),
        yearInt: 2021,
      }),
      // 2023-02: Win (unbeaten #4, new win streak #1; 1-0 incomplete judge panel must NOT count as clutch!)
      makeBattle({
        id: "ex-4",
        slug: "b-2023-1",
        outcome: "win",
        votesForMe: 1,
        votesAgainstMe: 0,
        judgmentsCount: 1,
        viewCount: 12_000_000,
        effectiveDate: "2023-02-01T00:00:00Z",
        effectiveDateMs: Date.parse("2023-02-01T00:00:00Z"),
        yearInt: 2023,
      }),
      // 2023-06: Win (4-3 clutch win, unbeaten #5, win streak #2)
      makeBattle({
        id: "ex-5",
        slug: "b-2023-2",
        outcome: "win",
        votesForMe: 4,
        votesAgainstMe: 3,
        judgmentsCount: 7,
        viewCount: 2_500_000,
        effectiveDate: "2023-06-01T00:00:00Z",
        effectiveDateMs: Date.parse("2023-06-01T00:00:00Z"),
        yearInt: 2023,
      }),
      // 2023-11: Loss (3-2 clutch loss, breaks unbeaten at 5 and win streak at 2)
      makeBattle({
        id: "ex-6",
        slug: "b-2023-3",
        outcome: "loss",
        votesForMe: 2,
        votesAgainstMe: 3,
        judgmentsCount: 5,
        viewCount: 800_000,
        effectiveDate: "2023-11-01T00:00:00Z",
        effectiveDateMs: Date.parse("2023-11-01T00:00:00Z"),
        yearInt: 2023,
      }),
      // 2027: Upcoming battle (must NOT count toward busiest year or layoff)
      makeBattle({
        id: "ex-upcoming",
        slug: "b-2027-upcoming",
        outcome: "upcoming",
        viewCount: 0,
        effectiveDate: "2027-01-01T00:00:00Z",
        effectiveDateMs: Date.parse("2027-01-01T00:00:00Z"),
        yearInt: 2027,
      }),
    ];

    const extremes = buildCareerExtremes(extremeBattles);

    // Most recent 2-win streak (2023) wins tie-break over 2019 2-win streak
    expect(extremes.longestWinStreak).toMatchObject({
      count: 2,
      startYear: 2023,
      endYear: 2023,
      isActive: false,
    });
    // Unbeaten streak spans 2019–2023 across the draw & promo (5 decided: W, W, D, W, W)
    expect(extremes.longestUnbeatenStreak).toMatchObject({
      count: 5,
      startYear: 2019,
      endYear: 2023,
      isActive: false,
    });
    // Clutch: 2 wins (3-2, 4-3) and 1 loss (2-3) = 67%
    expect(extremes.clutchRecord).toEqual({
      wins: 2,
      losses: 1,
      count: 3,
      winRate: 67,
    });
    // Busiest year: 2023 with 3 battles (2W-1L)
    expect(extremes.busiestYear).toEqual({
      year: 2023,
      count: 3,
      wins: 2,
      losses: 1,
      draws: 0,
    });
    // Longest layoff: 2019-06-01 -> 2021-09-15 (837 days)
    expect(extremes.longestLayoff).toMatchObject({
      fromYear: 2019,
      toYear: 2021,
      toBattleSlug: "b-2021-comeback",
      toOpponentsLabel: "Comeback Opp",
    });
    expect(extremes.longestLayoff!.gapDays).toBeGreaterThan(800);
    // Viewership tiers: 7 viewed battles; 4 >= 1M (57%), 2 >= 5M, 1 >= 10M
    expect(extremes.viewTiers).toEqual({
      uploadedCount: 7,
      over1MCount: 4,
      over5MCount: 2,
      over10MCount: 1,
      over1MPct: 57,
    });
  });

  it("buckets decision margins in spectrum order with exact scorelines and tracks unscored decided battles", () => {
    const marginBattles: EmceeBattleItem[] = [
      makeBattle({
        id: "m-uwin-1",
        outcome: "win",
        votesForMe: 5,
        votesAgainstMe: 0,
        scoreLabel: "5-0",
      }),
      makeBattle({
        id: "m-uwin-2",
        outcome: "win",
        votesForMe: 7,
        votesAgainstMe: 0,
        scoreLabel: "7-0",
      }),
      makeBattle({
        id: "m-uwin-3",
        outcome: "win",
        votesForMe: 5,
        votesAgainstMe: 0,
        scoreLabel: "5-0",
      }),
      makeBattle({
        id: "m-clear-win",
        outcome: "win",
        votesForMe: 4,
        votesAgainstMe: 1,
        scoreLabel: "4-1",
      }),
      makeBattle({
        id: "m-close-win",
        outcome: "win",
        votesForMe: 4,
        votesAgainstMe: 3,
        scoreLabel: "4-3",
      }),
      makeBattle({
        id: "m-draw",
        outcome: "draw",
        votesForMe: 0,
        votesAgainstMe: 0,
        scoreLabel: null,
      }),
      makeBattle({
        id: "m-close-loss",
        outcome: "loss",
        votesForMe: 2,
        votesAgainstMe: 3,
        scoreLabel: "3-2",
      }),
      makeBattle({
        id: "m-uloss",
        outcome: "loss",
        votesForMe: 0,
        votesAgainstMe: 5,
        scoreLabel: "5-0",
      }),
      // Decided battle without judge scorecard -> unscoredDecidedCount
      makeBattle({
        id: "m-unscored",
        outcome: "win",
        votesForMe: 0,
        votesAgainstMe: 0,
        scoreLabel: null,
      }),
    ];

    const margins = buildDecisionMargins(marginBattles);
    expect(margins.scoredCount).toBe(8);
    expect(margins.unscoredDecidedCount).toBe(1);
    expect(margins.buckets.map((b) => b.key)).toEqual([
      "unanimous_win",
      "clear_split_win",
      "close_win",
      "draw",
      "close_loss",
      "unanimous_loss",
    ]);
    expect(margins.buckets[0]).toMatchObject({
      key: "unanimous_win",
      count: 3,
      pct: 38,
      scorelines: [
        { label: "5-0", count: 2 },
        { label: "7-0", count: 1 },
      ],
    });
  });

  it("normalizes tournament stages in bracket order, tracks upcoming/unstaged counts, and computes stage records", () => {
    const mkT = (
      id: string,
      stage: string | null,
      outcome: EmceeBattleItem["outcome"],
      year = 2024
    ) =>
      makeBattle({
        id,
        slug: id,
        outcome,
        yearInt: year,
        effectiveDate: `${year}-06-01T00:00:00Z`,
        effectiveDateMs: Date.parse(`${year}-06-01T00:00:00Z`),
        tournament: {
          id: `t-${year}`,
          name: `Isabuhay ${year}`,
          slug: `isabuhay-${year}`,
          year,
          stage,
          logoUrl: null,
          posterUrl: null,
          organizationName: "FlipTop",
          organizationSlug: "fliptop",
          organizationLogoUrl: null,
        },
      });

    const tBattles: EmceeBattleItem[] = [
      mkT("tb-r1", "Round of 16", "win", 2023),
      mkT("tb-elims", "Eliminations", "win", 2024),
      mkT("tb-qf-1", "Quarterfinals", "loss", 2023),
      mkT("tb-qf-2", "Round of 8", "win", 2024),
      mkT("tb-sf", "Semifinals", "win", 2024),
      mkT("tb-fin", "Finals", "win", 2024),
      mkT("tb-fin-up", "Finals", "upcoming", 2026),
      mkT("tb-unstaged", null, "win", 2022),
    ];

    const stats = buildEmceeCareerStats({
      affiliations: [],
      battles: tBattles,
      placements: [],
      judgedBattles: [],
      hostedBattles: [],
      currentYear: 2026,
    });

    const breakdown = buildTournamentStageBreakdown(
      tBattles,
      stats.tournamentRuns
    );

    expect(breakdown.totalStagedBattles).toBe(6);
    expect(breakdown.unstagedBattlesCount).toBe(1);
    expect(breakdown.finalsCount).toBe(2);
    expect(breakdown.championshipsCount).toBe(1);
    expect(breakdown.stages.map((s) => ({ key: s.key, label: s.label }))).toEqual(
      [
        { key: "round_1", label: "Round 1 / Elims" },
        { key: "quarterfinals", label: "Quarterfinals" },
        { key: "semifinals", label: "Semifinals" },
        { key: "finals", label: "Finals" },
      ]
    );
    expect(breakdown.stages[0].record).toMatchObject({
      wins: 2,
      losses: 0,
      winRate: 100,
    });
    expect(breakdown.stages[1].record).toMatchObject({
      wins: 1,
      losses: 1,
      winRate: 50,
    });
    expect(breakdown.stages[3]).toMatchObject({
      count: 1,
      upcomingCount: 1,
    });
  });

  it("reports Stats tab availability via hasEmceeStatsTabContent for empty vs populated emcees", () => {
    const emptyStats = buildEmceeCareerStats({
      affiliations: [],
      battles: [],
      placements: [],
      judgedBattles: [],
      hostedBattles: [],
      currentYear: 2026,
    });
    expect(hasEmceeStatsTabContent(emptyStats)).toBe(false);

    const populatedStats = buildEmceeCareerStats({
      affiliations: [],
      battles: [
        makeBattle({
          id: "st-1",
          effectiveDate: "2023-01-01T00:00:00Z",
          effectiveDateMs: Date.parse("2023-01-01T00:00:00Z"),
          yearInt: 2023,
        }),
        makeBattle({
          id: "st-2",
          matchFormat: "2v2",
          effectiveDate: "2024-01-01T00:00:00Z",
          effectiveDateMs: Date.parse("2024-01-01T00:00:00Z"),
          yearInt: 2024,
        }),
      ],
      placements: [],
      judgedBattles: [],
      hostedBattles: [],
      currentYear: 2026,
    });
    expect(hasEmceeStatsTabContent(populatedStats)).toBe(true);
  });

  it("computes enriched per-league analytics (views, span, share %, recent form, debut/top battles, votes, and titles)", () => {
    const leagueStats = buildEmceeCareerStats({
      affiliations: [
        {
          organizationId: "org-ft",
          name: "FlipTop",
          slug: "fliptop",
          logoUrl: "https://cdn.test/ft.png",
          divisionName: "Bisaya",
          debutYear: 2022,
          isActive: true,
        },
      ],
      battles: [
        makeBattle({
          id: "lg-1",
          slug: "gl-vs-alpha",
          opponentsLabel: "Alpha",
          outcome: "win",
          isUnanimous: true,
          votesForMe: 5,
          votesAgainstMe: 0,
          judgmentsCount: 5,
          viewCount: 2_000_000,
          effectiveDate: "2022-05-01T00:00:00Z",
          effectiveDateMs: Date.parse("2022-05-01T00:00:00Z"),
          yearInt: 2022,
          organizers: [
            { id: "org-ft", name: "FlipTop", slug: "fliptop", logoUrl: null },
          ],
        }),
        makeBattle({
          id: "lg-2",
          slug: "gl-vs-beta",
          opponentsLabel: "Beta",
          outcome: "loss",
          votesForMe: 2,
          votesAgainstMe: 3,
          judgmentsCount: 5,
          viewCount: 6_000_000,
          effectiveDate: "2024-12-20T00:00:00Z",
          effectiveDateMs: Date.parse("2024-12-20T00:00:00Z"),
          yearInt: 2024,
          organizers: [
            { id: "org-ft", name: "FlipTop", slug: "fliptop", logoUrl: null },
          ],
        }),
        makeBattle({
          id: "lg-3",
          slug: "gl-vs-motus",
          opponentsLabel: "Motus Opp",
          outcome: "promo",
          isPromo: true,
          votesForMe: 0,
          votesAgainstMe: 0,
          judgmentsCount: 0,
          viewCount: 500_000,
          effectiveDate: "2023-03-01T00:00:00Z",
          effectiveDateMs: Date.parse("2023-03-01T00:00:00Z"),
          yearInt: 2023,
          organizers: [
            { id: "org-motus", name: "Motus", slug: "motus", logoUrl: null },
          ],
        }),
      ],
      placements: [
        {
          tournamentId: "trn-isa-24",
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
      ],
      judgedBattles: [],
      hostedBattles: [],
      currentYear: 2026,
    });

    const fliptop = leagueStats.leagueBreakdown[0];
    expect(fliptop).toMatchObject({
      organizationId: "org-ft",
      battlesCount: 2,
      wins: 1,
      losses: 1,
      winRate: 50,
      unanimousWins: 1,
      firstYear: 2022,
      lastYear: 2024,
      totalViews: 8_000_000,
      avgViews: 4_000_000,
      sharePct: 67,
      votesFor: 7,
      votesAgainst: 3,
      voteSharePct: 70,
    });
    expect(fliptop.recentForm.map((f) => f.outcome)).toEqual(["win", "loss"]);
    expect(fliptop.debutBattle?.slug).toBe("gl-vs-alpha");
    expect(fliptop.topBattle?.slug).toBe("gl-vs-beta");
    expect(fliptop.championships).toHaveLength(1);
    expect(fliptop.championships[0].name).toBe("Isabuhay 2024");

    const motus = leagueStats.leagueBreakdown[1];
    expect(motus).toMatchObject({
      organizationId: "org-motus",
      battlesCount: 1,
      wins: 0,
      losses: 0,
      winRate: null,
      sharePct: 33,
      totalViews: 500_000,
    });
  });
});
