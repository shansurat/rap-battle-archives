import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { analyzeBattleVerdict } from "./stats";
import type {
  BattleDetailModel,
  BattleJudgeVoteItem,
  BattlePagePayload,
  BattleParticipantItem,
} from "./types";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    fill: _fill,
    priority: _priority,
    unoptimized: _unoptimized,
    ...rest
  }: {
    src: string;
    alt: string;
    fill?: boolean;
    priority?: boolean;
    unoptimized?: boolean;
    [key: string]: unknown;
  }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} {...rest} />
  ),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    scroll: _scroll,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    scroll?: boolean;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/global/native-youtube-player", () => ({
  NativeYoutubePlayer: ({ youtubeId }: { youtubeId: string }) => (
    <div data-testid="mock-youtube-player" data-youtube-id={youtubeId} />
  ),
}));

import { BattleContent } from "./battle-content";

const teamA: BattleParticipantItem[] = [
  {
    id: "p-1",
    emceeId: "em-gl",
    stageName: "GL",
    billedAs: null,
    guestName: null,
    displayName: "GL",
    slug: "gl",
    hometown: "Cebu City",
    teamSide: "1",
    avatarUrl: "https://cdn.test/gl.jpg",
    isUnofficial: false,
    isGuest: false,
    crews: [{ id: "crew-1", name: "Uprising", slug: "uprising" }],
    representingOrg: null,
    snapshot: {
      priorWins: 8,
      priorLosses: 1,
      priorDraws: 0,
      priorDecidedCount: 9,
      priorWinRate: 89,
      enteringStreak: { type: "win", count: 3 },
      recentPriorForm: [
        {
          battleId: "b-p1",
          slug: "gl-vs-lhipkram",
          outcome: "win",
          opponentLabel: "Lhipkram",
          eventName: "Zoning",
          year: 2023,
        },
        {
          battleId: "b-p2",
          slug: "gl-vs-mzhayt",
          outcome: "loss",
          opponentLabel: "M Zhayt",
          eventName: "Ahon 14",
          year: 2023,
        },
        {
          battleId: "b-p3",
          slug: "gl-vs-jdowk",
          outcome: "win",
          opponentLabel: "JDowk",
          eventName: "Second Sight 13",
          year: 2024,
        },
        {
          battleId: "b-p4",
          slug: "gl-vs-sur-henyo",
          outcome: "win",
          opponentLabel: "Sur Henyo",
          eventName: "Bwelta Balentong 11",
          year: 2024,
        },
        {
          battleId: "b-p5",
          slug: "gl-vs-ej-power",
          outcome: "win",
          opponentLabel: "EJ Power",
          eventName: "Unibersikulo 12",
          year: 2024,
        },
      ],
      lastPriorBattle: {
        battleId: "b-p5",
        slug: "gl-vs-ej-power",
        outcome: "win",
        opponentLabel: "EJ Power",
        eventName: "Unibersikulo 12",
        year: 2024,
      },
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
  },
];

const teamB: BattleParticipantItem[] = [
  {
    id: "p-2",
    emceeId: "em-vitrum",
    stageName: "Vitrum",
    billedAs: null,
    guestName: null,
    displayName: "Vitrum",
    slug: "vitrum",
    hometown: "Quezon City",
    teamSide: "2",
    avatarUrl: "https://cdn.test/vitrum.jpg",
    isUnofficial: false,
    isGuest: false,
    crews: [],
    representingOrg: null,
    snapshot: {
      priorWins: 6,
      priorLosses: 2,
      priorDraws: 0,
      priorDecidedCount: 8,
      priorWinRate: 75,
      enteringStreak: null,
      recentPriorForm: [
        {
          battleId: "b-v1",
          slug: "vitrum-vs-slockone",
          outcome: "win",
          opponentLabel: "SlockOne",
          eventName: "Unibersikulo 12",
          year: 2024,
        },
      ],
      lastPriorBattle: {
        battleId: "b-v1",
        slug: "vitrum-vs-slockone",
        outcome: "win",
        opponentLabel: "SlockOne",
        eventName: "Unibersikulo 12",
        year: 2024,
      },
      leagueBattleOrdinal: 9,
      overallBattleOrdinal: 10,
      careerBattlesCount: 12,
      careerWins: 8,
      careerLosses: 4,
      careerDraws: 0,
      careerWinRate: 67,
      debutYear: 2021,
      championshipsCount: 0,
      championships: [],
    },
  },
];

const sampleJudges: BattleJudgeVoteItem[] = [
  {
    id: "j-1",
    judgeId: "jdg-1",
    emceeId: "em-loonie",
    name: "Loonie",
    slug: "loonie",
    avatarUrl: "https://cdn.test/loonie.jpg",
    votedForTeam: "1",
    sortOrder: 0,
    isEmcee: true,
    isAnonymous: false,
    foughtCount: 15,
    judgedCount: 40,
    judgedOrdinal: 24,
    decidedJudgedCount: 38,
    majorityRate: 84,
    foughtCompetitors: ["GL"],
  },
  {
    id: "j-2",
    judgeId: "jdg-2",
    emceeId: "em-blkd",
    name: "BLKD",
    slug: "blkd",
    avatarUrl: null,
    votedForTeam: "1",
    sortOrder: 1,
    isEmcee: true,
    isAnonymous: false,
    foughtCount: 14,
    judgedCount: 35,
    judgedOrdinal: 1,
    decidedJudgedCount: 32,
    majorityRate: 81,
    foughtCompetitors: [],
  },
  {
    id: "j-3",
    judgeId: "jdg-3",
    emceeId: "em-smugglaz",
    name: "Smugglaz",
    slug: "smugglaz",
    avatarUrl: null,
    votedForTeam: "2",
    sortOrder: 2,
    isEmcee: true,
    isAnonymous: false,
    foughtCount: 18,
    judgedCount: 25,
    judgedOrdinal: 12,
    decidedJudgedCount: 22,
    majorityRate: 77,
    foughtCompetitors: [],
  },
];

function makePayload(
  overrides: Partial<BattleDetailModel> = {}
): BattlePagePayload {
  const teams = overrides.teams || [teamA, teamB];
  const judges = overrides.judges !== undefined ? overrides.judges : sampleJudges;
  const winner = overrides.winner !== undefined ? overrides.winner : ["1"];
  const isPromo = overrides.isPromo ?? false;
  const isTryout = overrides.isTryout ?? false;
  const isUpcoming = overrides.isUpcoming ?? false;

  const decision = analyzeBattleVerdict({
    teams,
    winner,
    judges,
    isPromo,
    isTryout,
    isUpcoming,
  });

  const battle: BattleDetailModel = {
    id: "b-1",
    slug: "gl-vs-vitrum",
    name: null,
    matchupLabel: "GL vs Vitrum",
    matchFormat: "1v1",
    vocalFormat: "a_cappella",
    primaryLanguage: "Tagalog",
    isPromo,
    isTryout,
    isUploaded: true,
    isUpcoming,
    daysUntilBattle: null,
    winner,
    heldDate: "2024-12-20T00:00:00Z",
    heldDateDisplay: "Dec 20, 2024",
    year: 2024,
    youtubePublishedAt: "2025-01-10T00:00:00Z",
    viewCount: 3_400_000,
    viewsUpdatedAt: null,
    totalDurationSeconds: 2100,
    organizers: [
      {
        id: "org-ft",
        name: "FlipTop",
        slug: "fliptop",
        logoUrl: "https://cdn.test/fliptop.png",
        logoStoragePath: null,
        isPrimary: true,
        sortOrder: 0,
      },
    ],
    event: {
      id: "ev-ahon-15",
      eventName: "Ahon 15",
      slug: "ahon-15",
      date: "2024-12-20",
      year: 2024,
      venueName: "Metrotent Convention Center",
      address: "Metrowalk Complex",
      city: "Pasig",
      country: "Philippines",
      googleMapsUrl: "https://maps.google.com/?q=Metrotent",
      logoUrl: "https://cdn.test/ahon15-logo.png",
      poster: {
        url: "https://cdn.test/ahon15-poster.jpg",
        alt: "Ahon 15",
        caption: null,
        credit: null,
        sourceUrl: null,
      },
      parentEvent: null,
    },
    tournament: {
      id: "trn-isa-24",
      name: "Isabuhay 2024",
      slug: "isabuhay-2024",
      year: 2024,
      stage: "Finals",
      matchNumber: 15,
      tournamentBattleId: "tb-finals",
      nextMatchId: null,
      logoUrl: "https://cdn.test/isa-logo.png",
      posterUrl: null,
    },
    division: { id: "div-mm", name: "Metro Manila", slug: "metro-manila" },
    host: {
      emceeId: "em-anygma",
      name: "Anygma",
      slug: "anygma",
      avatarUrl: null,
    },
    teams,
    participants: [...teamA, ...teamB],
    judges,
    videoParts: [
      {
        id: "vid-1",
        partIndex: 1,
        partLabel: null,
        youtubeId: "yt123",
        youtubeTitle: "FlipTop - GL vs Vitrum (Isabuhay Finals)",
        viewCount: 3_400_000,
        durationSeconds: 2100,
        publishedAt: "2025-01-10T00:00:00Z",
        updatedAt: null,
        chapters: [
          {
            id: "ch-1",
            title: "Round 1 — GL",
            type: "round",
            timestampStart: "02:14",
            startSeconds: 134,
          },
          {
            id: "ch-2",
            title: "Judging",
            type: "judging",
            timestampStart: "31:05",
            startSeconds: 1865,
          },
        ],
      },
    ],
    primaryChapters: [
      {
        id: "ch-1",
        title: "Round 1 — GL",
        type: "round",
        timestampStart: "02:14",
        startSeconds: 134,
      },
      {
        id: "ch-2",
        title: "Judging",
        type: "judging",
        timestampStart: "31:05",
        startSeconds: 1865,
      },
    ],
    posters: [
      {
        id: "bp-1",
        imageId: "img-1",
        url: "https://cdn.test/gl-vitrum-poster.jpg",
        storagePath: null,
        alt: "GL vs Vitrum Poster",
        caption: "Isabuhay 2024 Finals",
        credit: "FlipTop Media",
        sourceUrl: "https://fliptop.com.ph",
        isMain: true,
        sortOrder: 0,
      },
    ],
    mainPoster: {
      id: "bp-1",
      imageId: "img-1",
      url: "https://cdn.test/gl-vitrum-poster.jpg",
      storagePath: null,
      alt: "GL vs Vitrum Poster",
      caption: "Isabuhay 2024 Finals",
      credit: "FlipTop Media",
      sourceUrl: "https://fliptop.com.ph",
      isMain: true,
      sortOrder: 0,
    },
    fallbackPoster: null,
    coverImageUrl: "https://cdn.test/gl-vitrum-cover.jpg",
    heroThumbnail: "https://cdn.test/gl-vitrum-cover.jpg",
    heroThumbnailFallback: null,
    decision,
    rematches: [
      {
        id: "b-prev",
        slug: "gl-vs-vitrum-1",
        matchupLabel: "GL vs Vitrum",
        eventName: "Bwelta Balentong 9",
        date: "2022-09-10",
        year: 2022,
        winnerLabel: "Vitrum",
        isDraw: false,
        isCurrent: false,
        meetingNumber: 1,
      },
      {
        id: "b-1",
        slug: "gl-vs-vitrum",
        matchupLabel: "GL vs Vitrum",
        eventName: "Ahon 15",
        date: "2024-12-20",
        year: 2024,
        winnerLabel: "GL",
        isDraw: false,
        isCurrent: true,
        meetingNumber: 2,
      },
    ],
    bracketContext: {
      tournamentId: "trn-isa-24",
      tournamentName: "Isabuhay 2024",
      tournamentSlug: "isabuhay-2024",
      stage: "Finals",
      isFinals: true,
      logoUrl: "https://cdn.test/isa-logo.png",
      totalTournamentBattles: 15,
      feederMatches: [
        {
          battleId: "b-sf1",
          slug: "gl-vs-ej-power",
          matchupLabel: "GL vs EJ Power",
          stage: "Semifinals",
          winnerLabel: "GL",
        },
      ],
      nextMatch: null,
    },
    siblingBattles: [
      {
        id: "b-sib1",
        slug: "mhot-vs-cripli",
        matchupLabel: "Mhot vs CripLi",
        matchFormat: "1v1",
        tournamentStage: null,
        tournamentName: null,
        isFinals: false,
        winnerLabel: "Mhot",
        isDraw: false,
        isPromo: false,
        isTryout: false,
        isUpcoming: false,
        viewCount: 1_500_000,
      },
    ],
    orgStats: {
      battles: 1200,
      events: 150,
      tournaments: 25,
      byId: {
        "org-ft": { battles: 1200, events: 150, tournaments: 25 },
      },
      eventBattles: 16,
      tournamentBattles: 15,
    },
    ...overrides,
  };

  return {
    battle,
    watchVideoParts: [
      {
        part_index: 1,
        youtube_video: {
          id: "vid-1",
          youtube_id: "yt123",
          youtube_title: "FlipTop - GL vs Vitrum (Isabuhay Finals)",
          view_count: 3_400_000,
          duration_seconds: 2100,
          published_at: "2025-01-10T00:00:00Z",
          video_chapters: [
            {
              id: "ch-1",
              chapter_title: "Round 1 — GL",
              chapter_type: "round",
              timestamp_start: "02:14",
            },
          ],
        },
      },
    ],
    processedLines: [],
  };
}

describe("BattleContent", () => {
  it("renders unified 2-column sidebar with uncropped poster, live views, and fixed /event & /tournament links", () => {
    render(<BattleContent data={makePayload()} />);

    const sidebar = screen.getByTestId("battle-desktop-sidebar");
    const posterBtn = within(sidebar).getByTestId("battle-poster-frame");
    expect(posterBtn.className).not.toContain("aspect-[3/4]");
    expect(within(sidebar).getByTestId("sidebar-battle-views")).toHaveTextContent(
      "3.4M"
    );
    expect(
      within(sidebar).getByTestId("sidebar-battle-duration")
    ).toHaveTextContent("35:00");
    expect(
      within(sidebar).getByTestId("sidebar-battle-verdict")
    ).toHaveTextContent("2-1");
    expect(
      within(sidebar).getByTestId("sidebar-battle-held")
    ).toHaveTextContent("Dec 20, 2024");

    // Standardized borderless hero eyebrow + plain static year (no fake underline)
    const eyebrow = screen.getAllByTestId("detail-hero-eyebrow")[0];
    const leagueEyebrowLink = within(eyebrow).getByRole("link", {
      name: /FlipTop/i,
    });
    expect(leagueEyebrowLink).toHaveAttribute("href", "/league/fliptop");
    expect(leagueEyebrowLink.className).not.toContain("border");
    expect(screen.getByTestId("battle-hero-year").className).not.toContain(
      "border-b"
    );

    // Sidebar places Dossier (Views) BEFORE Watch/YouTube actions
    const dossier = within(sidebar).getByTestId("battle-quick-stats");
    const watchBtn = within(sidebar).getByTestId("sidebar-watch-btn");
    expect(
      Boolean(
        dossier.compareDocumentPosition(watchBtn) &
          Node.DOCUMENT_POSITION_FOLLOWING
      )
    ).toBe(true);

    // Fixed /event/[slug] and /tournament/[slug] links (NOT plural 404 routes)
    const overview = screen.getAllByTestId("battle-overview-tab")[0];
    expect(
      within(overview).getByTestId("overview-event-link")
    ).toHaveAttribute("href", "/event/ahon-15");
    expect(
      within(overview).getByTestId("overview-tournament-link")
    ).toHaveAttribute("href", "/tournament/isabuhay-2024");

    // Crew link is clickable
    const crewLink = within(overview).getByRole("link", { name: "Uprising" });
    expect(crewLink).toHaveAttribute("href", "/crew/uprising");

    // Enriched Overview sections present
    expect(
      within(overview).getByTestId("battle-chapters-quickjump")
    ).toBeInTheDocument();
    expect(
      within(overview).getByTestId("battle-bracket-context")
    ).toBeInTheDocument();
    expect(
      within(overview).getByTestId("battle-rematch-history")
    ).toBeInTheDocument();
    expect(
      within(overview).getByTestId("battle-more-from-event")
    ).toBeInTheDocument();

    // Two-zone Matchup cards prioritize battle context (not hometown), calm static avatar, entering record + form squares
    const recordBlocks = within(overview).getAllByTestId(
      "matchup-entering-record"
    );
    expect(recordBlocks[0]).toHaveTextContent("8W–1L");
    expect(recordBlocks[0]).toHaveTextContent("Entering");
    expect(
      within(recordBlocks[0]).getByTestId("matchup-entering-form")
        .querySelectorAll("span[data-outcome]")
    ).toHaveLength(5);

    const subtitles = within(overview).getAllByTestId("matchup-emcee-subtitle");
    expect(subtitles[0]).toHaveTextContent("10th League Battle");
    expect(subtitles[0].querySelector("sup")).toHaveTextContent("th");
    expect(subtitles[0]).toHaveTextContent("3W Streak");
    expect(subtitles[0].textContent).not.toContain("Cebu City");
    expect(subtitles[1]).toHaveTextContent("9th League Battle");
    expect(subtitles[1].querySelector("sup")).toHaveTextContent("th");
    expect(subtitles[1]).toHaveTextContent("75% Win Rate");

    // Minimalist emerald left accent bar signals the winning team (no visible Winner chip text)
    const teamCards = within(overview).getAllByTestId("matchup-team-card");
    expect(teamCards[0]).toHaveAttribute("data-winner", "true");
    expect(teamCards[0].className).toContain("border-l-emerald-500");
    expect(teamCards[1]).not.toHaveAttribute("data-winner");
    expect(
      within(overview).queryByTestId("emcee-winner-badge")
    ).not.toBeInTheDocument();

    const avatars = within(overview).getAllByTestId("matchup-emcee-avatar");
    expect(avatars[0].className).not.toContain("hover:border");

    // Verdict section has NO stray duplicate "Overview" heading
    const verdict = within(overview).getByTestId("battle-verdict-section");
    expect(within(verdict).queryByText(/^Overview$/i)).not.toBeInTheDocument();
    expect(within(verdict).getByTestId("verdict-vote-bar")).toBeInTheDocument();
  });

  it("toggles spoilers across hero synopsis, sidebar KPI, matchup badges, verdict, and Full Details", () => {
    render(<BattleContent data={makePayload()} />);

    expect(screen.getByTestId("battle-hero-synopsis")).toHaveTextContent(
      "GL defeated Vitrum"
    );

    const toggleBtn = screen.getAllByTestId("hero-toggle-spoilers-btn")[0];
    fireEvent.click(toggleBtn);

    expect(screen.getByTestId("battle-hero-synopsis")).toHaveTextContent(
      "A matchup between GL and Vitrum"
    );
    const sidebar = screen.getByTestId("battle-desktop-sidebar");
    expect(
      within(sidebar).getByTestId("sidebar-battle-verdict")
    ).toHaveTextContent("Hidden");
    expect(
      screen.getAllByTestId("verdict-spoiler-shield").length
    ).toBeGreaterThan(0);
    expect(
      screen
        .getAllByTestId("matchup-team-card")
        .every((el) => !el.hasAttribute("data-winner"))
    ).toBe(true);
  });

  it("renders decided battle without individual judge scorecards as Official Decision (not Unjudged)", () => {
    render(
      <BattleContent
        data={makePayload({
          winner: ["1"],
          judges: [],
        })}
      />
    );

    const overview = screen.getAllByTestId("battle-overview-tab")[0];
    const verdict = within(overview).getByTestId("battle-verdict-section");
    expect(within(verdict).getByTestId("verdict-headline")).toHaveTextContent(
      "Official Decision"
    );
    expect(
      within(verdict).getByTestId("verdict-winner-name")
    ).toHaveTextContent("GL");
    expect(
      within(verdict).getByTestId("verdict-unscored-note")
    ).toBeInTheDocument();
    expect(within(verdict).queryByText(/Unjudged Battle/i)).not.toBeInTheDocument();
  });

  it("switches to Watch tab when clicking a Round Chapter quick-jump pill and verifies fixed IntelTab links", () => {
    render(<BattleContent data={makePayload()} />);

    const chaptersBox = screen.getAllByTestId("battle-chapters-quickjump")[0];
    fireEvent.click(within(chaptersBox).getByText("Round 1 — GL"));

    expect(screen.getAllByTestId("mock-youtube-player")[0]).toHaveAttribute(
      "data-youtube-id",
      "yt123"
    );

    // Switch to Full Details tab and verify fixed /event, /tournament, and /emcee host links
    fireEvent.click(screen.getAllByRole("tab", { name: /Full Details/i })[0]);
    const intel = screen.getAllByTestId("battle-intel-tab")[0];
    expect(within(intel).getByTestId("intel-event-link")).toHaveAttribute(
      "href",
      "/event/ahon-15"
    );
    expect(within(intel).getByTestId("intel-tournament-link")).toHaveAttribute(
      "href",
      "/tournament/isabuhay-2024"
    );
    expect(within(intel).getByTestId("intel-host-link")).toHaveAttribute(
      "href",
      "/emcee/anygma"
    );
  });

  it("renders balanced 3-column context strip when division is absent and concise League Debut label", () => {
    const debutTeamA: BattleParticipantItem[] = [
      {
        ...teamA[0],
        hometown: "Iloilo City",
        snapshot: {
          ...teamA[0].snapshot,
          priorWins: 4,
          priorLosses: 2,
          priorDecidedCount: 6,
          leagueBattleOrdinal: 1,
        },
      },
    ];

    render(
      <BattleContent
        data={makePayload({
          division: null,
          teams: [debutTeamA, teamB],
        })}
      />
    );

    const overview = screen.getAllByTestId("battle-overview-tab")[0];
    const contextStrip = within(overview).getByTestId("battle-context-strip");
    expect(contextStrip).toHaveAttribute("data-cell-count", "3");
    const subtitles = within(overview).getAllByTestId("matchup-emcee-subtitle");
    expect(subtitles[0]).toHaveTextContent("League Debut");
    expect(subtitles[0].textContent).not.toContain("Iloilo City");
  });

  it("reveals full hometown, last prior battle, career record, and titles in HoverCard while respecting Hide Spoilers", () => {
    vi.useFakeTimers();
    try {
      const longHometownTeamA: BattleParticipantItem[] = [
        {
          ...teamA[0],
          hometown: "Tondo, Manila / Dasmarinas, Cavite",
        },
      ];

      render(
        <BattleContent
          data={makePayload({
            teams: [longHometownTeamA, teamB],
          })}
        />
      );

      const overview = screen.getAllByTestId("battle-overview-tab")[0];
      const firstCard = within(overview).getAllByTestId("matchup-emcee-card")[0];

      // Multi-city hometown does not clutter the resting card
      expect(firstCard.textContent).not.toContain("Dasmarinas");

      // Hovering opens the scouting dossier HoverCard
      fireEvent.pointerEnter(firstCard, { pointerType: "mouse" });
      act(() => {
        vi.advanceTimersByTime(300);
      });

      const hoverCard = screen.getByTestId("matchup-emcee-hover-card");
      expect(
        within(hoverCard).getByTestId("matchup-hover-card-caret")
      ).toBeInTheDocument();
      expect(hoverCard.querySelector("sup")).toHaveTextContent("th");
      expect(
        within(hoverCard).getByTestId("hover-emcee-hometown")
      ).toHaveTextContent("Tondo, Manila / Dasmarinas, Cavite");
      expect(
        within(hoverCard).getByTestId("hover-last-prior-battle")
      ).toHaveAttribute("href", "/battle/gl-vs-ej-power");
      expect(
        within(hoverCard).getByTestId("hover-last-prior-battle")
      ).toHaveTextContent("vs EJ Power");
      const enteringFormSquares = within(hoverCard).queryAllByTestId(
        "entering-form-square"
      );
      if (enteringFormSquares.length > 0) {
        expect(enteringFormSquares[0].className).toContain("text-neutral-950");
        expect(enteringFormSquares[0].className).not.toContain(
          "bg-emerald-500/15"
        );
        expect(enteringFormSquares[0].className).not.toContain(
          "bg-rose-500/15"
        );
      }
      expect(
        within(hoverCard).getByTestId("hover-career-record")
      ).toHaveTextContent("14 battles · 11W–2L (85%)");
      expect(
        within(hoverCard).getByTestId("hover-titles-list")
      ).toHaveTextContent("Isabuhay 2024");
      expect(
        within(hoverCard).getByTestId("hover-view-profile-link")
      ).toHaveAttribute("href", "/emcee/gl");

      // Enabling Hide Spoilers hides post-battle career record & current Finals title in HoverCard
      fireEvent.click(screen.getAllByTestId("hero-toggle-spoilers-btn")[0]);
      const updatedHoverCard = screen.getByTestId("matchup-emcee-hover-card");
      expect(
        within(updatedHoverCard).queryByTestId("hover-career-record")
      ).not.toBeInTheDocument();
      expect(
        within(updatedHoverCard).queryByTestId("hover-titles-list")
      ).not.toBeInTheDocument();
      // Spoiler-free entering details remain visible
      expect(
        within(updatedHoverCard).getByTestId("hover-emcee-hometown")
      ).toHaveTextContent("Tondo, Manila / Dasmarinas, Cavite");
      expect(
        within(updatedHoverCard).getByTestId("hover-last-prior-battle")
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("hides sidebar Views and Duration cells and displays Unreleased when battle is not uploaded", () => {
    render(
      <BattleContent
        data={makePayload({
          isUploaded: false,
          isUpcoming: false,
          videoParts: [],
          viewCount: 0,
          totalDurationSeconds: 0,
          youtubePublishedAt: null,
        })}
      />
    );

    const sidebar = screen.getByTestId("battle-desktop-sidebar");
    expect(
      within(sidebar).queryByTestId("sidebar-battle-views")
    ).not.toBeInTheDocument();
    expect(
      within(sidebar).queryByTestId("sidebar-battle-duration")
    ).not.toBeInTheDocument();
    expect(
      within(sidebar).getByTestId("sidebar-battle-verdict")
    ).toBeInTheDocument();
    expect(
      within(sidebar).getByTestId("sidebar-battle-judges")
    ).toBeInTheDocument();
    expect(
      within(sidebar).getByTestId("sidebar-watch-pending")
    ).toHaveTextContent("Unreleased");
  });

  it("adapts sidebar KPI cells when there is no judge tally (5v5 Promo, 5v5 Unjudged, Decided unscored) and shows a single Winning Team bar on multi-emcee teams", () => {
    // 1. 5v5 Promo without judges -> Promo / Type + 5v5 / Format
    const { unmount: unmountPromo } = render(
      <BattleContent
        data={makePayload({
          isPromo: true,
          matchFormat: "5v5",
          winner: [],
          judges: [],
        })}
      />
    );
    const promoSidebar = screen.getByTestId("battle-desktop-sidebar");
    expect(
      within(promoSidebar).getByTestId("sidebar-battle-verdict")
    ).toHaveTextContent("Promo");
    expect(
      within(promoSidebar).getByTestId("sidebar-battle-verdict-label")
    ).toHaveTextContent("Type");
    expect(
      within(promoSidebar).getByTestId("sidebar-battle-judges")
    ).toHaveTextContent("5v5");
    expect(
      within(promoSidebar).getByTestId("sidebar-battle-secondary-label")
    ).toHaveTextContent("Format");
    unmountPromo();

    // 2. 5v5 Unjudged without judges -> 5v5 / Format + On Card
    const { unmount: unmountUnjudged } = render(
      <BattleContent
        data={makePayload({
          isPromo: false,
          matchFormat: "5v5",
          winner: [],
          judges: [],
        })}
      />
    );
    const unjudgedSidebar = screen.getByTestId("battle-desktop-sidebar");
    expect(
      within(unjudgedSidebar).getByTestId("sidebar-battle-verdict")
    ).toHaveTextContent("5v5");
    expect(
      within(unjudgedSidebar).getByTestId("sidebar-battle-verdict-label")
    ).toHaveTextContent("Format");
    expect(
      within(unjudgedSidebar).getByTestId("sidebar-battle-judges")
    ).toHaveTextContent("16");
    expect(
      within(unjudgedSidebar).getByTestId("sidebar-battle-secondary-label")
    ).toHaveTextContent("On Card");
    unmountUnjudged();

    // 3. Decided without judge tally + 2v2 squad -> single Winning Team bar + Winner/Result KPI respecting spoilers
    const duoTeamA: BattleParticipantItem[] = [
      teamA[0],
      {
        ...teamA[0],
        id: "p-1b",
        emceeId: "em-p2",
        stageName: "Plaridhel",
        displayName: "Plaridhel",
        slug: "plaridhel",
      },
    ];
    render(
      <BattleContent
        data={makePayload({
          matchFormat: "2v2",
          teams: [duoTeamA, teamB],
          winner: ["1"],
          judges: [],
        })}
      />
    );

    const duoSidebar = screen.getByTestId("battle-desktop-sidebar");
    expect(
      within(duoSidebar).getByTestId("sidebar-battle-verdict")
    ).toHaveTextContent("Decided");
    expect(
      within(duoSidebar).getByTestId("sidebar-battle-verdict-label")
    ).toHaveTextContent("Result");
    expect(
      within(duoSidebar).getByTestId("sidebar-battle-judges")
    ).toHaveTextContent("2v2");
    expect(
      within(duoSidebar).getByTestId("sidebar-battle-secondary-label")
    ).toHaveTextContent("Format");

    // Winning multi-emcee team relies solely on the 2px emerald left accent bar (no repeated Winner text)
    const overview = screen.getAllByTestId("battle-overview-tab")[0];
    const teamCards = within(overview).getAllByTestId("matchup-team-card");
    expect(teamCards[0]).toHaveAttribute("data-winner", "true");
    expect(teamCards[1]).not.toHaveAttribute("data-winner");
    expect(
      within(overview).queryByTestId("emcee-winner-badge")
    ).not.toBeInTheDocument();

    // Verdict winner name applies MatchupText muted thin "/" styling for 2v2 teams
    const verdict = within(overview).getByTestId("battle-verdict-section");
    const winnerName = within(verdict).getByTestId("verdict-winner-name");
    const slashSpan = Array.from(winnerName.querySelectorAll("span")).find(
      (el) => el.textContent === "/"
    );
    expect(slashSpan).toBeTruthy();
    expect(slashSpan!.className).toContain("font-light");
  });

  it("renders flattened Verdict judge rows with slash headers, Nth Judged superscripts, Dissent cue, static avatars, and Pulso HoverCard", () => {
    vi.useFakeTimers();
    try {
      const duoTeamA: BattleParticipantItem[] = [
        teamA[0],
        {
          ...teamA[0],
          id: "p-1b",
          emceeId: "em-p2",
          stageName: "Plaridhel",
          displayName: "Plaridhel",
          slug: "plaridhel",
        },
      ];

      render(
        <BattleContent
          data={makePayload({
            matchFormat: "2v2",
            teams: [duoTeamA, teamB],
            winner: ["1"],
          })}
        />
      );

      const overview = screen.getAllByTestId("battle-overview-tab")[0];
      const verdict = within(overview).getByTestId("battle-verdict-section");

      // Scoreline is clean (no redundant decision label or ambiguous combined-judged stat)
      expect(
        within(verdict).getByTestId("verdict-scoreline")
      ).toHaveTextContent(/^2-1$/);
      expect(
        within(verdict).queryByTestId("verdict-panel-experience")
      ).not.toBeInTheDocument();

      // Team vote header applies muted thin "/" styling
      const teamHeaders = within(verdict).getAllByTestId("verdict-team-header");
      const headerSlash = Array.from(
        teamHeaders[0].querySelectorAll("span")
      ).find((el) => el.textContent === "/");
      expect(headerSlash).toBeTruthy();
      expect(headerSlash!.className).toContain("font-light");

      // Flush judge rows show superscript Nth Judged, Judging Debut, stage connection, and Dissent on minority vote
      const judgeRows = within(verdict).getAllByTestId("verdict-judge-row");
      expect(judgeRows).toHaveLength(3);
      expect(judgeRows[0]).toHaveTextContent("24th Judged");
      expect(judgeRows[0].querySelector("sup")).toHaveTextContent("th");
      expect(judgeRows[0]).toHaveTextContent("Fought GL");
      expect(judgeRows[0]).toHaveTextContent("84% maj");
      expect(judgeRows[1]).toHaveTextContent("Judging Debut");
      expect(
        within(judgeRows[2]).getByTestId("verdict-judge-dissent")
      ).toHaveTextContent("Dissent");

      // Judge avatar is calm and static (no hover border)
      const judgeAvatars = within(verdict).getAllByTestId(
        "verdict-judge-avatar"
      );
      expect(judgeAvatars[0].className).not.toContain("hover:border");

      // Hovering a judge row opens the centered Pulso HoverCard
      fireEvent.pointerEnter(judgeRows[0], { pointerType: "mouse" });
      act(() => {
        vi.advanceTimersByTime(300);
      });

      const judgeHover = screen.getByTestId("verdict-judge-hover-card");
      expect(
        within(judgeHover).getByTestId("verdict-judge-hover-caret")
      ).toBeInTheDocument();
      expect(judgeHover).toHaveTextContent("24th Judged");
      expect(judgeHover).toHaveTextContent("40 career judged");
      expect(judgeHover).toHaveTextContent("84%");
      expect(
        within(judgeHover).getByTestId("hover-judge-connection")
      ).toHaveTextContent("Battled GL");
      expect(
        within(judgeHover).getByTestId("hover-judge-profile-link")
      ).toHaveAttribute("href", "/emcee/loonie");
    } finally {
      vi.useRealTimers();
    }
  });
});
