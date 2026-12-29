import { describe, expect, it } from "vitest";
import {
  analyzeBattleDecision,
  buildEventCardStats,
  buildNaturalEventSynopsis,
  extractDayShortLabel,
  formatDurationShort,
  formatEventDateSpan,
  formatRuntimeSummary,
  hasEventStatsTabContent,
  resolveSeriesNavigation,
} from "./stats";
import type {
  EventBattleItem,
  EventBattleParticipantRef,
  EventDetailData,
  EventSeriesEdition,
} from "./types";

function makeParticipant(
  overrides: Partial<EventBattleParticipantRef> = {}
): EventBattleParticipantRef {
  return {
    id: "p-1",
    emceeId: "em-1",
    stageName: "GL",
    billedAs: null,
    slug: "gl",
    teamSide: "1",
    avatarUrl: null,
    isUnofficial: false,
    ...overrides,
  };
}

function makeBattle(overrides: Partial<EventBattleItem> = {}): EventBattleItem {
  const p1 = makeParticipant({
    id: "p-1",
    emceeId: "em-gl",
    stageName: "GL",
    slug: "gl",
    teamSide: "1",
  });
  const p2 = makeParticipant({
    id: "p-2",
    emceeId: "em-vit",
    stageName: "Vitrum",
    slug: "vitrum",
    teamSide: "2",
  });

  return {
    id: "b-1",
    slug: "gl-vs-vitrum",
    name: null,
    matchupLabel: "GL vs Vitrum",
    cardOrderIndex: 0,
    eventId: "ev-1",
    eventName: "Ahon 15",
    eventSlug: "ahon-15",
    eventDate: "2024-12-20T00:00:00Z",
    dayLabel: null,
    matchFormat: "1v1",
    vocalFormat: "a_cappella",
    primaryLanguage: "Tagalog",
    battleClass: "standard",
    isPromo: false,
    isTryout: false,
    isJudged: true,
    isUploaded: true,
    isUpcoming: false,
    winner: ["1"],
    winnerTeamSides: ["1"],
    winnerLabel: "GL",
    isNoShow: false,
    isDraw: false,
    scoreLabel: "5-0",
    winningVotes: 5,
    losingVotes: 0,
    totalVotes: 5,
    voteMargin: 5,
    decisionKind: "unanimous",
    viewCount: 1_200_000,
    durationSeconds: 1800,
    effectiveDate: "2024-12-20T00:00:00Z",
    effectiveDateMs: Date.parse("2024-12-20T00:00:00Z"),
    yearInt: 2024,
    youtubePublishedAt: "2025-01-05T00:00:00Z",
    primaryYoutubeId: "yt1",
    customCoverUrl: null,
    coverUrl: "https://img.youtube.com/vi/yt1/maxresdefault.jpg",
    coverFallbackUrl: "https://img.youtube.com/vi/yt1/hqdefault.jpg",
    posterUrl: null,
    posters: [],
    participants: [p1, p2],
    judges: [],
    host: null,
    tournament: null,
    organizers: [],
    ...overrides,
  };
}

describe("formatEventDateSpan", () => {
  it("formats single date, consecutive ranges, cross-month ranges, non-consecutive days, and year fallback", () => {
    expect(formatEventDateSpan(["2025-12-13"])).toBe("Dec 13, 2025");
    expect(formatEventDateSpan(["2025-12-13", "2025-12-14"])).toBe(
      "Dec 13–14, 2025"
    );
    expect(formatEventDateSpan(["2025-11-30", "2025-12-01"])).toBe(
      "Nov 30 – Dec 1, 2025"
    );
    expect(formatEventDateSpan(["2025-10-25", "2025-10-31"])).toBe(
      "Oct 25 & 31, 2025"
    );
    expect(formatEventDateSpan([], null, null, 2022)).toBe("2022");
    expect(formatEventDateSpan([], null, null, null)).toBeNull();
  });
});

describe("extractDayShortLabel", () => {
  it("extracts Day/Night labels cleanly with index fallback", () => {
    expect(extractDayShortLabel("Ahon 16 (Day 1)", 0)).toBe("Day 1");
    expect(extractDayShortLabel("Bwelta Balentong - Night 2", 1)).toBe(
      "Night 2"
    );
    expect(extractDayShortLabel("Ahon 16 Special", 2)).toBe("Day 3");
  });
});

describe("analyzeBattleDecision", () => {
  const participants = [
    makeParticipant({ id: "p-1", stageName: "GL", teamSide: "1" }),
    makeParticipant({ id: "p-2", stageName: "Vitrum", teamSide: "2" }),
  ];

  it("classifies unanimous, clear-split, close-1-vote, draw, promo, tryout, and upcoming decisions", () => {
    const unanimous = analyzeBattleDecision({
      participants,
      winner: ["1"],
      judgments: Array.from({ length: 5 }, () => ({ votedForTeam: "1" })),
      isPromo: false,
      isTryout: false,
      isUpcoming: false,
    });
    expect(unanimous.decisionKind).toBe("unanimous");
    expect(unanimous.scoreLabel).toBe("5-0");
    expect(unanimous.winnerLabel).toBe("GL");
    expect(unanimous.voteMargin).toBe(5);

    const close = analyzeBattleDecision({
      participants,
      winner: ["2"],
      judgments: [
        { votedForTeam: "2" },
        { votedForTeam: "2" },
        { votedForTeam: "2" },
        { votedForTeam: "1" },
        { votedForTeam: "1" },
      ],
      isPromo: false,
      isTryout: false,
      isUpcoming: false,
    });
    expect(close.decisionKind).toBe("close-1-vote");
    expect(close.scoreLabel).toBe("3-2");
    expect(close.winnerLabel).toBe("Vitrum");
    expect(close.voteMargin).toBe(1);

    const clearSplit = analyzeBattleDecision({
      participants,
      winner: ["1"],
      judgments: [
        { votedForTeam: "1" },
        { votedForTeam: "1" },
        { votedForTeam: "1" },
        { votedForTeam: "1" },
        { votedForTeam: "2" },
      ],
      isPromo: false,
      isTryout: false,
      isUpcoming: false,
    });
    expect(clearSplit.decisionKind).toBe("clear-split");
    expect(clearSplit.scoreLabel).toBe("4-1");
    expect(clearSplit.voteMargin).toBe(3);

    const draw = analyzeBattleDecision({
      participants,
      winner: ["Draw"],
      judgments: [
        { votedForTeam: "1" },
        { votedForTeam: "1" },
        { votedForTeam: "2" },
        { votedForTeam: "2" },
      ],
      isPromo: false,
      isTryout: false,
      isUpcoming: false,
    });
    expect(draw.decisionKind).toBe("draw");
    expect(draw.isDraw).toBe(true);
    expect(draw.scoreLabel).toBe("2-2");

    const promo = analyzeBattleDecision({
      participants,
      winner: [],
      judgments: [],
      isPromo: true,
      isTryout: false,
      isUpcoming: false,
    });
    expect(promo.decisionKind).toBe("promo");
    expect(promo.isJudged).toBe(false);
  });
});

describe("buildEventCardStats", () => {
  it("aggregates views, runtime, judging breakdown, lineup, judges, hosts, highlights, and deduplicated posters", () => {
    const b1 = makeBattle({
      id: "b-1",
      slug: "gl-vs-vitrum",
      matchupLabel: "GL vs Vitrum",
      cardOrderIndex: 0,
      battleClass: "tournament",
      viewCount: 2_000_000,
      durationSeconds: 2100,
      scoreLabel: "5-2",
      winningVotes: 5,
      losingVotes: 2,
      totalVotes: 7,
      voteMargin: 3,
      decisionKind: "clear-split",
      tournament: {
        id: "trn-1",
        name: "Isabuhay 2024",
        slug: "isabuhay-2024",
        year: 2024,
        stage: "Finals",
        logoUrl: null,
        posterUrl: null,
      },
      judges: [
        {
          judgeId: "j-1",
          emceeId: "em-loon",
          name: "Loonie",
          slug: "loonie",
          avatarUrl: null,
          votedForTeam: "1",
        },
        {
          judgeId: "j-2",
          emceeId: "em-blkd",
          name: "BLKD",
          slug: "blkd",
          avatarUrl: null,
          votedForTeam: "2",
        },
      ],
      host: {
        emceeId: "em-anygma",
        name: "Anygma",
        slug: "anygma",
        avatarUrl: null,
      },
      posters: [
        {
          id: "bp-1",
          url: "https://cdn.test/poster-match1.jpg",
          alt: "GL vs Vitrum Poster",
          caption: "GL vs Vitrum",
          credit: "FlipTop",
          sourceUrl: null,
          isMain: true,
        },
      ],
    });

    const b2 = makeBattle({
      id: "b-2",
      slug: "mhot-vs-ej",
      matchupLabel: "Mhot vs EJ Power",
      cardOrderIndex: 1,
      matchFormat: "2v2",
      vocalFormat: "beat",
      viewCount: 800_000,
      durationSeconds: 1500,
      scoreLabel: "3-2",
      winningVotes: 3,
      losingVotes: 2,
      totalVotes: 5,
      voteMargin: 1,
      decisionKind: "close-1-vote",
      participants: [
        makeParticipant({
          id: "p-3",
          emceeId: "em-mhot",
          stageName: "Mhot",
          slug: "mhot",
          teamSide: "1",
        }),
        makeParticipant({
          id: "p-4",
          emceeId: "em-ej",
          stageName: "EJ Power",
          slug: "ej-power",
          teamSide: "2",
        }),
      ],
      judges: [
        {
          judgeId: "j-1",
          emceeId: "em-loon",
          name: "Loonie",
          slug: "loonie",
          avatarUrl: null,
          votedForTeam: "1",
        },
      ],
      host: {
        emceeId: "em-anygma",
        name: "Anygma",
        slug: "anygma",
        avatarUrl: null,
      },
      posters: [
        // Duplicate URL of event main poster should be deduplicated
        {
          id: "bp-dup",
          url: "https://cdn.test/event-main.jpg",
          alt: "Dup",
          caption: null,
          credit: null,
          sourceUrl: null,
          isMain: true,
        },
      ],
    });

    const b3 = makeBattle({
      id: "b-3",
      slug: "cripli-vs-ban",
      matchupLabel: "CripLi vs Ban",
      cardOrderIndex: 2,
      viewCount: 1_000_000,
      durationSeconds: 1200,
      scoreLabel: "5-0",
      winningVotes: 5,
      losingVotes: 0,
      totalVotes: 5,
      voteMargin: 5,
      decisionKind: "unanimous",
      participants: [
        makeParticipant({
          id: "p-5",
          emceeId: "em-cripli",
          stageName: "CripLi",
          slug: "cripli",
          teamSide: "1",
        }),
        makeParticipant({
          id: "p-6",
          emceeId: "em-ban",
          stageName: "Ban",
          slug: "ban",
          teamSide: "2",
        }),
      ],
    });

    const stats = buildEventCardStats({
      event: {
        eventName: "Ahon 15",
        slug: "ahon-15",
        poster: {
          url: "https://cdn.test/event-main.jpg",
          alt: "Ahon 15 Poster",
          caption: "Ahon 15 Official Poster",
          credit: "FlipTop",
          sourceUrl: null,
        },
      },
      battles: [b1, b2, b3],
    });

    expect(stats.totalBattles).toBe(3);
    expect(stats.totalViews).toBe(3_800_000);
    expect(stats.medianViews).toBe(1_000_000);
    expect(stats.peakViews).toBe(2_000_000);
    expect(stats.totalDurationSeconds).toBe(4800);
    expect(stats.longestBattle?.id).toBe("b-1");
    expect(stats.shortestBattle?.id).toBe("b-3");
    expect(stats.uniqueEmceesCount).toBe(6);
    expect(stats.judges[0].name).toBe("Loonie");
    expect(stats.judges[0].battlesJudgedCount).toBe(2);
    expect(stats.hosts[0].name).toBe("Anygma");
    expect(stats.hosts[0].battlesHostedCount).toBe(2);
    expect(stats.tournaments).toHaveLength(1);
    expect(stats.tournaments[0].hasFinals).toBe(true);
    expect(stats.highlights.mostViewed?.id).toBe("b-1");
    expect(stats.highlights.closestDecision?.id).toBe("b-2");
    expect(stats.highlights.featuredTournamentMatch?.id).toBe("b-1");
    expect(stats.judgingBreakdown.unanimousCount).toBe(1);
    expect(stats.judgingBreakdown.clearSplitCount).toBe(1);
    expect(stats.judgingBreakdown.closeOneVoteCount).toBe(1);
    expect(stats.judgingBreakdown.unanimousRate).toBe(33);
    expect(stats.posters).toHaveLength(2); // Event poster + unique battle poster
    expect(hasEventStatsTabContent(stats)).toBe(true);
  });

  it("hides stats tab when fewer than 3 battles exist", () => {
    const stats = buildEventCardStats({
      event: { eventName: "Small Event", slug: "small", poster: null },
      battles: [makeBattle(), makeBattle({ id: "b-2", slug: "b2" })],
    });
    expect(hasEventStatsTabContent(stats)).toBe(false);
  });
});

describe("series navigation and formatting helpers", () => {
  it("resolves previous and next editions around the current edition", () => {
    const editions: EventSeriesEdition[] = [
      {
        id: "e1",
        eventName: "Ahon 14",
        slug: "ahon-14",
        date: "2023-12-15",
        endDate: null,
        eventDates: ["2023-12-15"],
        formattedDate: "Dec 15, 2023",
        year: 2023,
        venueName: null,
        city: "Pasig",
        country: "Philippines",
        posterUrl: null,
        battlesCount: 12,
        childDaysCount: 2,
        editionNumber: 14,
        isCurrent: false,
      },
      {
        id: "e2",
        eventName: "Ahon 15",
        slug: "ahon-15",
        date: "2024-12-20",
        endDate: null,
        eventDates: ["2024-12-20"],
        formattedDate: "Dec 20, 2024",
        year: 2024,
        venueName: null,
        city: "Pasig",
        country: "Philippines",
        posterUrl: null,
        battlesCount: 16,
        childDaysCount: 2,
        editionNumber: 15,
        isCurrent: true,
      },
      {
        id: "e3",
        eventName: "Ahon 16",
        slug: "ahon-16",
        date: "2025-12-13",
        endDate: "2025-12-14",
        eventDates: ["2025-12-13", "2025-12-14"],
        formattedDate: "Dec 13–14, 2025",
        year: 2025,
        venueName: null,
        city: "Pasig",
        country: "Philippines",
        posterUrl: null,
        battlesCount: 16,
        childDaysCount: 2,
        editionNumber: 16,
        isCurrent: false,
      },
    ];

    const nav = resolveSeriesNavigation(editions);
    expect(nav.prevEdition?.slug).toBe("ahon-14");
    expect(nav.nextEdition?.slug).toBe("ahon-16");
    expect(nav.currentEditionNumber).toBe(15);
  });

  it("formats durations and builds a natural fallback synopsis", () => {
    expect(formatDurationShort(125)).toBe("2:05");
    expect(formatDurationShort(3900)).toBe("1h 5m");
    expect(formatRuntimeSummary(4800)).toBe("1h 20m");

    const event: EventDetailData = {
      id: "ev-1",
      eventName: "Ahon 16",
      slug: "ahon-16",
      description: null,
      date: "2025-12-13",
      endDate: "2025-12-14",
      eventDates: ["2025-12-13", "2025-12-14"],
      formattedDate: "Dec 13–14, 2025",
      year: 2025,
      venueName: "Metrotent",
      address: null,
      city: "Pasig",
      country: "Philippines",
      googleMapsUrl: null,
      division: null,
      organizers: [
        {
          id: "org-ft",
          name: "FlipTop",
          slug: "fliptop",
          logoUrl: null,
          isPrimary: true,
          sortOrder: 0,
        },
      ],
      poster: null,
      logo: null,
      parentEvent: null,
      childDays: [
        {
          id: "d1",
          eventName: "Ahon 16 (Day 1)",
          shortLabel: "Day 1",
          slug: "ahon-16-day-1",
          date: "2025-12-13",
          year: 2025,
          battlesCount: 1,
          poster: null,
        },
        {
          id: "d2",
          eventName: "Ahon 16 (Day 2)",
          shortLabel: "Day 2",
          slug: "ahon-16-day-2",
          date: "2025-12-14",
          year: 2025,
          battlesCount: 1,
          poster: null,
        },
      ],
      siblingDays: [],
      seriesRootId: null,
      seriesName: null,
      seriesSlug: null,
      isMultiDayParent: true,
      isChildDay: false,
      isUpcoming: false,
      daysUntilEvent: null,
    };

    const stats = buildEventCardStats({
      event,
      battles: [makeBattle()],
      childDays: event.childDays,
    });
    const synopsis = buildNaturalEventSynopsis(event, stats);
    expect(synopsis).toContain("Ahon 16 is a FlipTop battle rap event");
    expect(synopsis).toContain("Dec 13–14, 2025");
    expect(synopsis).toContain("2-day card");
  });
});
