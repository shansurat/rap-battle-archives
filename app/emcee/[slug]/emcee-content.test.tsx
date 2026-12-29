import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildEmceeCareerStats } from "./stats";
import type {
  EmceeBattleItem,
  EmceeHostedBattle,
  EmceeJudgedBattle,
  EmceePagePayload,
  EmceeProfileData,
  EmceeTournamentPlacementInput,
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

import { EmceeContent } from "./emcee-content";

const profile: EmceeProfileData = {
  id: "em-gl",
  slug: "gl",
  stageName: "GL",
  realName: "Gabriel Lucero",
  aliases: ["Train of Thought"],
  hometown: "Cebu City",
  birthdate: "1996-01-15",
  deathDate: null,
  genderIdentity: "male",
  bioMarkdown:
    "One of the sharpest conceptual writers in modern battle rap.\n\nRose through FlipTop's Bisaya division before claiming the Isabuhay crown.",
  updatedAt: "2026-01-01T00:00:00Z",
  avatar: {
    url: "https://cdn.test/gl.jpg",
    alt: "GL Portrait",
    caption: "GL on stage",
    credit: "FlipTop Media",
    sourceUrl: "https://fliptop.com.ph",
  },
  crews: [
    {
      id: "crew-1",
      name: "Uprising",
      slug: "uprising",
      logoUrl: null,
      isActiveMember: true,
    },
  ],
  leagueAffiliations: [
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
  tags: [{ id: "tag-1", name: "Technical" }],
  socials: [{ platform: "YouTube", url: "https://youtube.com/@gl" }],
};

const battles: EmceeBattleItem[] = [
  {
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
    battleClass: "tournament",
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
    viewCount: 1_500_000_000,
    durationSeconds: 2100,
    isUploaded: true,
    eventDate: "2024-12-20T00:00:00Z",
    effectiveDate: "2024-12-20T00:00:00Z",
    effectiveDateMs: Date.parse("2024-12-20T00:00:00Z"),
    yearInt: 2024,
    youtubePublishedAt: "2025-01-10T00:00:00Z",
    primaryYoutubeId: "yt1",
    customCoverUrl: "https://cdn.test/b1-cover.jpg",
    coverUrl: "https://cdn.test/b1.jpg",
    coverFallbackUrl: null,
    posterUrl: "https://cdn.test/p1.jpg",
    eventId: "ev-1",
    eventName: "Ahon 15",
    eventSlug: "ahon-15",
    eventLogoUrl: "https://cdn.test/ahon15.png",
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
    tournament: {
      id: "t-1",
      name: "Isabuhay 2024",
      slug: "isabuhay-2024",
      year: 2024,
      stage: "Finals",
      logoUrl: "https://cdn.test/isabuhay.png",
      posterUrl: null,
      organizationName: "FlipTop",
      organizationSlug: "fliptop",
      organizationLogoUrl: "https://cdn.test/ft.png",
    },
    participants: [
      {
        id: "p-1",
        emceeId: "em-gl",
        stageName: "GL",
        billedAs: "GL",
        slug: "gl",
        teamSide: "1",
        avatarUrl: "https://cdn.test/gl.jpg",
        isUnofficial: false,
      },
      {
        id: "p-o1",
        emceeId: "em-vitrum",
        stageName: "Vitrum",
        billedAs: "Vitrum",
        slug: "vitrum",
        teamSide: "2",
        avatarUrl: null,
        isUnofficial: false,
      },
    ],
    opponents: [
      {
        id: "p-o1",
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
  },
  {
    id: "b-2",
    slug: "gl-partner-vs-duo",
    name: null,
    matchupLabel: "GL / Plaridhel vs Duo A / Duo B",
    opponentsLabel: "Duo A / Duo B",
    teammatesLabel: "Plaridhel",
    myTeamSide: "1",
    billedAs: "GL",
    isUnofficial: false,
    matchFormat: "2v2",
    vocalFormat: "a_cappella",
    primaryLanguage: "Tagalog",
    battleClass: "standard",
    isPromo: false,
    isTryout: false,
    isJudged: true,
    winner: ["2"],
    outcome: "loss",
    scoreLabel: "4-1",
    isUnanimous: false,
    isSplit: false,
    votesForMe: 1,
    votesAgainstMe: 4,
    judgmentsCount: 5,
    viewCount: 3_200_000,
    durationSeconds: 1900,
    isUploaded: true,
    eventDate: "2023-06-15T00:00:00Z",
    effectiveDate: "2023-06-15T00:00:00Z",
    effectiveDateMs: Date.parse("2023-06-15T00:00:00Z"),
    yearInt: 2023,
    youtubePublishedAt: "2023-07-01T00:00:00Z",
    primaryYoutubeId: "yt2",
    customCoverUrl: null,
    coverUrl: "https://cdn.test/b2.jpg",
    coverFallbackUrl: null,
    posterUrl: null,
    eventId: "ev-2",
    eventName: "Zoning",
    eventSlug: "zoning",
    eventLogoUrl: null,
    venueName: "TIU Theater",
    city: "Makati",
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
    participants: [
      {
        id: "p-2a",
        emceeId: "em-gl",
        stageName: "GL",
        billedAs: "GL",
        slug: "gl",
        teamSide: "1",
        avatarUrl: "https://cdn.test/gl.jpg",
        isUnofficial: false,
      },
      {
        id: "p-2b",
        emceeId: "em-duo",
        stageName: "Duo",
        billedAs: "Duo",
        slug: "duo",
        teamSide: "2",
        avatarUrl: null,
        isUnofficial: false,
      },
    ],
    opponents: [],
    teammates: [],
  },
];

const placements: EmceeTournamentPlacementInput[] = [
  {
    tournamentId: "t-1",
    name: "Isabuhay 2024",
    slug: "isabuhay-2024",
    year: 2024,
    logoUrl: "https://cdn.test/isabuhay.png",
    posterUrl: null,
    organizationName: "FlipTop",
    organizationSlug: "fliptop",
    organizationLogoUrl: "https://cdn.test/ft.png",
    placement: 1,
  },
];

const judgedBattles: EmceeJudgedBattle[] = [
  {
    battleId: "jb-1",
    slug: "lhipkram-vs-ban",
    matchupLabel: "Lhipkram vs Ban",
    eventName: "Bwelta Balentong",
    eventSlug: "bwelta",
    leagueName: "FlipTop",
    leagueSlug: "fliptop",
    leagueLogoUrl: "https://cdn.test/ft.png",
    effectiveDate: "2025-03-01T00:00:00Z",
    effectiveDateMs: Date.parse("2025-03-01T00:00:00Z"),
    votedForTeam: "1",
    votedForLabel: "Lhipkram",
    finalWinnerLabel: "Lhipkram",
    scoreLabel: "5-0",
    alignment: "majority",
    viewCount: 900_000,
  },
];

const hostedBattles: EmceeHostedBattle[] = [
  {
    battleId: "hb-1",
    slug: "gubat-opener",
    matchupLabel: "Opener A vs Opener B",
    eventName: "Gubat 15",
    eventSlug: "gubat-15",
    leagueName: "FlipTop",
    leagueSlug: "fliptop",
    leagueLogoUrl: "https://cdn.test/ft.png",
    effectiveDate: "2025-04-01T00:00:00Z",
    effectiveDateMs: Date.parse("2025-04-01T00:00:00Z"),
    matchFormat: "1v1",
    viewCount: 250_000,
  },
];

function makePayload(overrides?: Partial<EmceePagePayload>): EmceePagePayload {
  const p = overrides?.profile ?? profile;
  const b = overrides?.battles ?? battles;
  const jb = overrides?.judgedBattles ?? judgedBattles;
  const hb = overrides?.hostedBattles ?? hostedBattles;
  const stats = buildEmceeCareerStats({
    affiliations: p.leagueAffiliations,
    battles: b,
    placements: overrides?.battles ? [] : placements,
    judgedBattles: jb,
    hostedBattles: hb,
    currentYear: 2026,
  });

  return {
    profile: p,
    battles: b,
    judgedBattles: jb,
    hostedBattles: hb,
    stats,
    heroBackdropUrl: "https://cdn.test/b1.jpg",
    heroBackdropFallbackUrl: null,
    heroBackdropIsPortrait: false,
    ...overrides,
  };
}

describe("EmceeContent", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("assigns single responsibilities across Hero, Left Sidebar, and Overview, renders GitHub-style BattleContribGrid + Milestones, applies battle-page vs/slash styling, and drives BattlesTab views", () => {
    const { container } = render(<EmceeContent data={makePayload()} />);

    // Posters tab & duplicate Overview Career Snapshot are absent
    expect(screen.queryByRole("tab", { name: /posters/i })).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("emcee-career-snapshot")
    ).not.toBeInTheDocument();

    // Hero owns Bio (with Read more / Show less toggle) and omits redundant "Repping" line
    expect(container.textContent).not.toContain("Repping ");
    const heroBio = screen.getAllByTestId("emcee-hero-bio")[0];
    expect(heroBio.textContent).not.toContain("Rose through FlipTop");
    expect(heroBio.querySelector(".line-clamp-3")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Read more" })[0]);
    expect(screen.getAllByTestId("emcee-hero-bio")[0].textContent).toContain(
      "Rose through FlipTop"
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Show less" })[0]);
    expect(screen.getAllByTestId("emcee-hero-bio")[0].textContent).not.toContain(
      "Rose through FlipTop"
    );

    // Left Sticky Sidebar: 4 KPI squares in priority order (Wins, Views, Battles, Titles) + Leagues + Tournaments Joined + Hometown; no Champion chip
    const quickStats = screen.getAllByTestId("emcee-quick-stats")[0];
    const kpiGrid = screen.getAllByTestId("sidebar-kpi-grid")[0];
    const specRows = screen.getAllByTestId("sidebar-spec-rows")[0];
    const kpiOrder = Array.from(
      kpiGrid.querySelectorAll("[data-testid]")
    ).map((el) => el.getAttribute("data-testid"));
    expect(kpiOrder).toEqual([
      "sidebar-wins-count",
      "sidebar-views-count",
      "sidebar-battles-count",
      "sidebar-titles-count",
    ]);
    expect(screen.getAllByTestId("sidebar-wins-count")[0].textContent).toBe("1");
    expect(screen.getAllByTestId("sidebar-views-count")[0].textContent).toBe(
      "1.5B"
    );
    expect(screen.getAllByTestId("sidebar-battles-count")[0].textContent).toBe("2");
    expect(screen.getAllByTestId("sidebar-titles-count")[0].textContent).toBe("1");
    expect(
      specRows.querySelector('[data-testid="sidebar-leagues-count"]')!
        .textContent
    ).toBe("1");
    expect(
      screen.getAllByTestId("sidebar-tournaments-joined")[0].textContent
    ).toContain("Tournaments Joined");
    expect(
      screen.getAllByTestId("sidebar-tournaments-joined")[0].textContent
    ).toContain("1");
    expect(quickStats.textContent).not.toContain("1W–1L");
    expect(quickStats.textContent).not.toContain("Total Views");
    expect(quickStats.textContent).toContain("Cebu City");
    expect(quickStats.textContent).not.toContain("Active");
    expect(quickStats.textContent).not.toContain("Judged");
    expect(quickStats.textContent).not.toContain("Hosted");
    expect(screen.queryByText(/^Champion$/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("Technical").length).toBeGreaterThan(0);

    // Overview owns borderless BattleContribGrid, Judging Profile, Titles, and Career Milestones (deep analytics live on Stats tab)
    const contribGrid = screen.getAllByTestId("emcee-battle-contrib-grid")[0];
    expect(contribGrid).toBeInTheDocument();
    expect(contribGrid.className).not.toContain("border");
    expect(contribGrid).toHaveAttribute("data-layout-mode", "year");
    expect(
      screen.queryByTestId("emcee-activity-by-year")
    ).not.toBeInTheDocument();
    expect(screen.getAllByTestId("emcee-career-milestones")[0]).toBeInTheDocument();
    expect(
      screen.queryByTestId("emcee-career-firsts")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("emcee-competitive-splits")
    ).not.toBeInTheDocument();

    // Small-sample (<3 judged) shows compact Judging Profile (no proportion bar) and exposes Stats tab
    expect(
      screen.getAllByTestId("emcee-judging-profile")[0]
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId("judging-proportion-bar")
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByRole("tab", { name: /^stats$/i }).length
    ).toBeGreaterThan(0);

    // Toggle BattleContribGrid from By Year -> Grid and persist in localStorage
    const gridToggleBtn = screen.getAllByRole("button", {
      name: "Arrange battles in grid",
    })[0];
    const yearToggleBtn = screen.getAllByRole("button", {
      name: "Group battles by year",
    })[0];
    expect(yearToggleBtn).toHaveAttribute("aria-pressed", "true");
    expect(gridToggleBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(gridToggleBtn);
    expect(contribGrid).toHaveAttribute("data-layout-mode", "grid");
    expect(screen.getAllByTestId("contrib-flat-grid")[0]).toBeInTheDocument();
    expect(window.localStorage.getItem("emcee.activityViewMode")).toBe("grid");

    // Toggle back to By Year so year-axis filter test runs
    fireEvent.click(yearToggleBtn);
    expect(contribGrid).toHaveAttribute("data-layout-mode", "year");
    expect(
      screen.getAllByTestId("contrib-year-columns")[0]
    ).toBeInTheDocument();

    // Verify BattleContribGrid squares, links, and interactive outcome legend
    const squares = contribGrid.querySelectorAll(
      '[data-testid="contrib-battle-square"]'
    );
    expect(squares).toHaveLength(2);
    expect(squares[0]).toHaveAttribute("href", "/battle/gl-partner-vs-duo");
    expect(squares[0]).toHaveAttribute("data-outcome", "loss");
    expect(
      squares[0].querySelector('[data-testid="contrib-finals-trophy"]')
    ).not.toBeInTheDocument();
    expect(squares[1]).toHaveAttribute("href", "/battle/gl-vs-vitrum");
    expect(squares[1]).toHaveAttribute("data-outcome", "win");
    expect(squares[1]).toHaveAttribute("data-finals-win", "true");
    expect(
      squares[1].querySelector('[data-testid="contrib-finals-trophy"]')
    ).toBeInTheDocument();

    const legend = screen.getAllByTestId("contrib-legend")[0];
    // Present-only legends: this fixture only has Win and Loss (no Promo or Unjudged)
    expect(legend.textContent).toContain("Win");
    expect(legend.textContent).toContain("Loss");
    expect(legend.textContent).not.toContain("Promo");
    expect(legend.textContent).not.toContain("Unjudged");
    const winLegendBtn = legend.querySelector("button")!;
    fireEvent.click(winLegendBtn);
    expect(squares[0].className).toContain("opacity-20");
    expect(squares[1].className).not.toContain("opacity-20");
    fireEvent.click(winLegendBtn);

    // Championships uses minimalist hairline rows without loud amber fills or redundant "Champion" label
    const championshipsSection = screen.getAllByTestId("emcee-championships")[0];
    const champLink = championshipsSection.querySelector("a")!;
    expect(champLink.textContent).toContain("Isabuhay 2024");
    expect(champLink.textContent).not.toContain("Champion");
    expect(championshipsSection.innerHTML).not.toContain("bg-amber-500/");

    // Zero raw debug strings or emojis
    expect(container.textContent).not.toContain("League slug:");
    expect(container.textContent).not.toContain("Division slug:");
    expect(container.textContent).not.toMatch(/[\p{Emoji_Presentation}]/u);

    // Clicking a year label in BattleContribGrid switches to Battles tab filtered to that year
    fireEvent.click(
      screen.getAllByRole("button", { name: /filter battles in 2024/i })[0]
    );
    expect(screen.getAllByTestId("emcee-battles-list")[0]).toBeInTheDocument();
    expect(screen.getAllByText(/1 OF 2 BATTLES/i).length).toBeGreaterThan(0);

    // Clear year filter & verify battle-page "vs" / "/" styling in Battles list
    fireEvent.click(screen.getAllByRole("button", { name: /clear year/i })[0]);
    expect(screen.getAllByText(/2 OF 2 BATTLES/i).length).toBeGreaterThan(0);
    const battlesList = screen.getAllByTestId("emcee-battles-list")[0];
    const vsTokens = Array.from(battlesList.querySelectorAll("span")).filter(
      (el) => el.textContent === "vs" && el.className.includes("italic")
    );
    expect(vsTokens.length).toBeGreaterThan(0);
    expect(vsTokens[0].className).toContain("lowercase");
    const slashTokens = Array.from(battlesList.querySelectorAll("span")).filter(
      (el) => el.textContent === "/" && el.className.includes("font-light")
    );
    expect(slashTokens.length).toBeGreaterThan(0);

    // Verify subtle row accents on Battles list (gold Finals win vs standard default)
    const finalsRow = battlesList.querySelector('a[href="/battle/gl-vs-vitrum"]')!;
    const standardRow = battlesList.querySelector(
      'a[href="/battle/gl-partner-vs-duo"]'
    )!;
    expect(finalsRow).toHaveAttribute("data-row-accent", "finals-win");
    expect(standardRow).toHaveAttribute("data-row-accent", "default");
    // Same stageName ("GL") should NOT show "as GL"
    expect(finalsRow.textContent).not.toContain("as GL");

    // Switch to Compact view (/battles/all BattleCardCompact)
    fireEvent.click(screen.getAllByRole("button", { name: "Compact view" })[0]);
    expect(screen.getAllByTestId("emcee-battles-grid")[0]).toHaveAttribute(
      "data-view-mode",
      "compact"
    );
    expect(window.localStorage.getItem("emcee.battlesViewMode")).toBe("compact");

    // Switch to Grid view
    fireEvent.click(screen.getAllByRole("button", { name: "Grid view" })[0]);
    expect(screen.getAllByTestId("emcee-battles-grid")[0]).toHaveAttribute(
      "data-view-mode",
      "grid"
    );

    // Switch to Poster view (/battles/all BattleCardPoster)
    fireEvent.click(screen.getAllByRole("button", { name: "Poster view" })[0]);
    expect(screen.getAllByTestId("emcee-battles-grid")[0]).toHaveAttribute(
      "data-view-mode",
      "poster"
    );

    // Switch to Poster Grid view
    fireEvent.click(
      screen.getAllByRole("button", { name: "Poster grid view" })[0]
    );
    expect(screen.getAllByTestId("emcee-battles-grid")[0]).toHaveAttribute(
      "data-view-mode",
      "poster-grid"
    );

    // Switch back to List view
    fireEvent.click(screen.getAllByRole("button", { name: "List view" })[0]);
    expect(screen.getAllByTestId("emcee-battles-list")[0]).toBeInTheDocument();
    expect(window.localStorage.getItem("emcee.battlesViewMode")).toBe("list");

    // Verify minimalist chip-free Tournaments tab, plus Judged, Hosted, Full Details tabs
    fireEvent.click(screen.getAllByRole("tab", { name: /tournaments/i })[0]);
    expect(screen.getAllByText("Isabuhay 2024").length).toBeGreaterThan(0);
    const runStatus = screen.getAllByTestId("tournament-run-status")[0];
    expect(runStatus.textContent).toContain("Champion");
    expect(runStatus.className).not.toContain("border");
    expect(runStatus.className).not.toContain("bg-");
    expect(
      screen.getAllByTestId("tournament-run-squares")[0].querySelectorAll("a")
    ).toHaveLength(1);
    expect(
      screen
        .getAllByTestId("tournament-run-section")[0]
        .querySelector('a[href="/battle/gl-vs-vitrum"][data-row-accent]')
    ).toHaveAttribute("data-row-accent", "finals-win");

    fireEvent.click(screen.getAllByRole("tab", { name: /judged/i })[0]);
    const judgedLinks = Array.from(container.querySelectorAll("a")).filter(
      (a) => a.getAttribute("href") === "/battle/lhipkram-vs-ban"
    );
    expect(judgedLinks.length).toBeGreaterThan(0);
    expect(judgedLinks[0].textContent).toContain("Lhipkram vs Ban");
    expect(
      Array.from(judgedLinks[0].querySelectorAll("span")).some(
        (el) => el.textContent === "vs" && el.className.includes("italic")
      )
    ).toBe(true);

    fireEvent.click(screen.getAllByRole("tab", { name: /hosted/i })[0]);
    const hostedLinks = Array.from(container.querySelectorAll("a")).filter(
      (a) => a.getAttribute("href") === "/battle/gubat-opener"
    );
    expect(hostedLinks.length).toBeGreaterThan(0);
    expect(hostedLinks[0].textContent).toContain("Opener A vs Opener B");
    expect(
      Array.from(hostedLinks[0].querySelectorAll("span")).some(
        (el) => el.textContent === "vs" && el.className.includes("italic")
      )
    ).toBe(true);

    fireEvent.click(screen.getAllByRole("tab", { name: /full details/i })[0]);
    expect(screen.getAllByText("Gabriel Lucero").length).toBeGreaterThan(0);
    expect(screen.getAllByText("FlipTop Media").length).toBeGreaterThan(0);
  }, 15_000);

  it("clamps single-paragraph long bios with Read more and renders empty gap-year squares in BattleContribGrid", () => {
    const longSingleParagraph =
      "MastaFeat was one of the most well-known names in Bahay Katay before entering the 2018 Process of Illumination tryouts in Calabarzon. Despite losing at the finals, his performance earned him a FlipTop roster spot and a standout debut against Numerhus.";

    const gappedBattles: EmceeBattleItem[] = [
      battles[0], // 2024
      {
        ...battles[1],
        id: "b-gap",
        eventDate: "2022-05-10T00:00:00Z",
        effectiveDate: "2022-05-10T00:00:00Z",
        effectiveDateMs: Date.parse("2022-05-10T00:00:00Z"),
        yearInt: 2022,
      },
    ];

    render(
      <EmceeContent
        data={makePayload({
          profile: { ...profile, bioMarkdown: longSingleParagraph },
          battles: gappedBattles,
        })}
      />
    );

    const heroBio = screen.getAllByTestId("emcee-hero-bio")[0];
    expect(heroBio.querySelector(".line-clamp-3")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Read more" })[0]);
    expect(
      screen.getAllByTestId("emcee-hero-bio")[0].querySelector(".line-clamp-3")
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Show less" }).length
    ).toBeGreaterThan(0);

    // 2023 gap year renders an empty column spacer (no box border or fill)
    const gapYearSpacer = screen.getAllByTestId("contrib-gap-year-2023")[0];
    expect(gapYearSpacer).toBeInTheDocument();
    expect(gapYearSpacer.className).not.toContain("border");
    expect(gapYearSpacer.className).not.toContain("bg-");
  });

  it("renders full Judging Profile bar, Last 5 Form, Judge Votes, Competitive Splits, and Views Per Battle trend for emcees with 3+ judged/uploaded battles", () => {
    const richBattles: EmceeBattleItem[] = [
      battles[0],
      battles[1],
      {
        ...battles[0],
        id: "b-3",
        slug: "gl-vs-lhipkram",
        matchupLabel: "GL vs Lhipkram",
        opponentsLabel: "Lhipkram",
        outcome: "win",
        isUnanimous: true,
        isSplit: false,
        scoreLabel: "5-0",
        votesForMe: 5,
        votesAgainstMe: 0,
        judgmentsCount: 5,
        viewCount: 6_400_000,
        eventDate: "2024-06-01T00:00:00Z",
        effectiveDate: "2024-06-01T00:00:00Z",
        effectiveDateMs: Date.parse("2024-06-01T00:00:00Z"),
        yearInt: 2024,
        tournament: null,
      },
      {
        ...battles[0],
        id: "b-4",
        slug: "gl-vs-mzhayt",
        matchupLabel: "GL vs M Zhayt",
        opponentsLabel: "M Zhayt",
        outcome: "unjudged",
        isJudged: true,
        scoreLabel: null,
        votesForMe: 0,
        votesAgainstMe: 0,
        judgmentsCount: 0,
        viewCount: 2_100_000,
        eventDate: "2025-02-01T00:00:00Z",
        effectiveDate: "2025-02-01T00:00:00Z",
        effectiveDateMs: Date.parse("2025-02-01T00:00:00Z"),
        yearInt: 2025,
        tournament: null,
      },
    ];

    render(<EmceeContent data={makePayload({ battles: richBattles })} />);

    expect(
      screen.getAllByTestId("judging-proportion-bar")[0]
    ).toBeInTheDocument();
    const formSquares = screen
      .getAllByTestId("emcee-recent-form")[0]
      .querySelectorAll('[data-testid="recent-form-square"]');
    expect(formSquares).toHaveLength(3);
    expect(formSquares[0].className).toContain("text-neutral-950");
    expect(formSquares[0].className).not.toContain("text-white");
    expect(screen.getAllByTestId("judge-vote-share")[0].textContent).toBe("65%");
    expect(
      screen.getAllByTestId("emcee-judging-profile")[0].textContent
    ).toContain("1 judged battle does not have recorded results yet.");

    // Navigate to Stats tab via Full Stats link in Judging Profile
    fireEvent.click(
      screen.getAllByRole("button", { name: /full stats/i })[0]
    );
    expect(screen.getAllByTestId("emcee-stats-tab")[0]).toBeInTheDocument();
    expect(
      screen.getAllByTestId("emcee-competitive-splits")[0]
    ).toBeInTheDocument();

    const viewsTrendSection = screen.getAllByTestId("emcee-views-trend")[0];
    expect(viewsTrendSection).toHaveAttribute("data-sort-mode", "date");
    expect(viewsTrendSection.textContent).toContain("Median 4.8M");
    const dateOrderedBars = viewsTrendSection.querySelectorAll(
      '[data-testid="views-trend-bar"]'
    );
    expect(dateOrderedBars).toHaveLength(4);
    expect(dateOrderedBars[0]).toHaveAttribute("data-views", "3200000");

    // Sort Views Per Battle descending by views and persist in localStorage
    fireEvent.click(
      screen.getAllByRole("button", { name: "Arrange battles by views" })[0]
    );
    expect(viewsTrendSection).toHaveAttribute("data-sort-mode", "views");
    expect(window.localStorage.getItem("emcee.viewsTrendSort")).toBe("views");
    const viewsOrderedBars = viewsTrendSection.querySelectorAll(
      '[data-testid="views-trend-bar"]'
    );
    expect(
      Array.from(viewsOrderedBars).map((el) => Number(el.getAttribute("data-views")))
    ).toEqual([1_500_000_000, 6_400_000, 3_200_000, 2_100_000]);
  });

  it("renders billed-as nickname prefix and purple tournament vs gold finals-win accents in Battles list", () => {
    const customBattles: EmceeBattleItem[] = [
      battles[0], // Tournament Finals win as "GL"
      {
        ...battles[0],
        id: "b-semis",
        slug: "gl-vs-sur-henyo",
        matchupLabel: "Train of Thought vs Sur Henyo",
        opponentsLabel: "Sur Henyo",
        billedAs: "Train of Thought",
        outcome: "win",
        eventDate: "2024-09-10T00:00:00Z",
        effectiveDate: "2024-09-10T00:00:00Z",
        effectiveDateMs: Date.parse("2024-09-10T00:00:00Z"),
        tournament: {
          ...battles[0].tournament!,
          stage: "Semifinals",
        },
      },
      battles[1], // Standard battle
    ];

    render(<EmceeContent data={makePayload({ battles: customBattles })} />);
    fireEvent.click(screen.getAllByRole("tab", { name: /battles/i })[0]);

    const list = screen.getAllByTestId("emcee-battles-list")[0];
    const finalsRow = list.querySelector('a[href="/battle/gl-vs-vitrum"]')!;
    const semisRow = list.querySelector('a[href="/battle/gl-vs-sur-henyo"]')!;
    const stdRow = list.querySelector('a[href="/battle/gl-partner-vs-duo"]')!;

    expect(finalsRow).toHaveAttribute("data-row-accent", "finals-win");
    expect(semisRow).toHaveAttribute("data-row-accent", "tournament");
    expect(stdRow).toHaveAttribute("data-row-accent", "default");

    expect(semisRow.textContent).toContain("as Train of Thought vs Sur Henyo");
    expect(finalsRow.textContent).not.toContain("as GL");
  });

  it("hides empty conditional tabs when an emcee has no battles, tournaments, judging, or hosting", () => {
    render(
      <EmceeContent
        data={makePayload({
          battles: [],
          judgedBattles: [],
          hostedBattles: [],
        })}
      />
    );

    expect(
      screen.getAllByRole("tab", { name: /overview/i }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("tab", { name: /full details/i }).length
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole("tab", { name: /battles/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: /^stats$/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: /tournaments/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: /judged/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: /hosted/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("emcee-career-firsts")
    ).not.toBeInTheDocument();
  });

  it("renders chronological Career Firsts on the Stats tab with grouped labels, battle sequence, age, and links", () => {
    render(<EmceeContent data={makePayload()} />);

    fireEvent.click(screen.getAllByRole("tab", { name: /^stats$/i })[0]);

    const firstsSection = screen.getAllByTestId("emcee-career-firsts")[0];
    expect(firstsSection).toBeInTheDocument();
    const firstRows = firstsSection.querySelectorAll(
      '[data-testid="career-first-row"]'
    );
    expect(firstRows).toHaveLength(5);
    expect(firstRows[0]).toHaveAttribute("href", "/battle/gl-partner-vs-duo");
    expect(firstRows[0].textContent).toContain("First Battle");
    expect(firstRows[0].textContent).toContain("First Loss");
    expect(firstRows[0].textContent).toContain("First 2v2");
    expect(firstRows[0].textContent).toContain("Battle #1");
    expect(firstRows[0].textContent).toContain("Age 27");
    expect(firstRows[1]).toHaveAttribute("href", "/battle/gl-vs-vitrum");
    expect(firstRows[1].textContent).toContain("First Win");
    expect(firstRows[1].textContent).toContain("First Tournament");
    expect(firstRows[1].textContent).toContain("Battle #2");
    expect(firstRows[2]).toHaveAttribute("href", "/tournament/isabuhay-2024");
    expect(firstRows[2].textContent).toContain("First Title");
    expect(firstRows[2].textContent).toContain("Isabuhay 2024");
    expect(firstRows[3]).toHaveAttribute("href", "/battle/lhipkram-vs-ban");
    expect(firstRows[3].textContent).toContain("First Judged");
    expect(firstRows[4]).toHaveAttribute("href", "/battle/gubat-opener");
    expect(firstRows[4].textContent).toContain("First Hosted");
  });

  it("collapses Career Firsts beyond 6 grouped rows and expands via Show all toggle", () => {
    const manyFirstsBattles: EmceeBattleItem[] = [
      // #1: Tryout
      {
        ...battles[1],
        id: "f-1",
        slug: "first-tryout",
        matchFormat: "1v1",
        isTryout: true,
        outcome: "tryout",
        scoreLabel: null,
        teammatesLabel: null,
        opponentsLabel: "Opp 1",
        effectiveDate: "2018-01-10T00:00:00Z",
        effectiveDateMs: Date.parse("2018-01-10T00:00:00Z"),
        yearInt: 2018,
      },
      // #2: First Official + First Win (split)
      {
        ...battles[0],
        id: "f-2",
        slug: "first-official",
        tournament: null,
        opponentsLabel: "Opp 2",
        outcome: "win",
        isUnanimous: false,
        isSplit: true,
        scoreLabel: "3-2",
        effectiveDate: "2019-02-10T00:00:00Z",
        effectiveDateMs: Date.parse("2019-02-10T00:00:00Z"),
        yearInt: 2019,
      },
      // #3: First Loss
      {
        ...battles[1],
        id: "f-3",
        slug: "first-loss",
        matchFormat: "1v1",
        teammatesLabel: null,
        opponentsLabel: "Opp 3",
        outcome: "loss",
        effectiveDate: "2020-03-10T00:00:00Z",
        effectiveDateMs: Date.parse("2020-03-10T00:00:00Z"),
        yearInt: 2020,
      },
      // #4: First Unanimous Win
      {
        ...battles[0],
        id: "f-4",
        slug: "first-unanimous",
        tournament: null,
        opponentsLabel: "Opp 4",
        outcome: "win",
        isUnanimous: true,
        isSplit: false,
        scoreLabel: "5-0",
        judgmentsCount: 5,
        effectiveDate: "2021-04-10T00:00:00Z",
        effectiveDateMs: Date.parse("2021-04-10T00:00:00Z"),
        yearInt: 2021,
      },
      // #5: First 2v2
      {
        ...battles[1],
        id: "f-5",
        slug: "first-2v2",
        matchFormat: "2v2",
        outcome: "win",
        isUnanimous: false,
        effectiveDate: "2022-05-10T00:00:00Z",
        effectiveDateMs: Date.parse("2022-05-10T00:00:00Z"),
        yearInt: 2022,
      },
      // #6: First With Beat
      {
        ...battles[0],
        id: "f-6",
        slug: "first-beat",
        tournament: null,
        vocalFormat: "with_beat",
        opponentsLabel: "Opp 6",
        effectiveDate: "2023-06-10T00:00:00Z",
        effectiveDateMs: Date.parse("2023-06-10T00:00:00Z"),
        yearInt: 2023,
      },
      // #7: First English + First International
      {
        ...battles[0],
        id: "f-7",
        slug: "first-intl",
        tournament: null,
        primaryLanguage: "English",
        country: "Canada",
        opponentsLabel: "Opp 7",
        effectiveDate: "2024-07-10T00:00:00Z",
        effectiveDateMs: Date.parse("2024-07-10T00:00:00Z"),
        yearInt: 2024,
      },
    ];

    render(
      <EmceeContent
        data={makePayload({
          battles: manyFirstsBattles,
          judgedBattles: [],
          hostedBattles: [],
        })}
      />
    );

    fireEvent.click(screen.getAllByRole("tab", { name: /^stats$/i })[0]);

    const firstsSection = screen.getAllByTestId("emcee-career-firsts")[0];
    expect(
      firstsSection.querySelectorAll('[data-testid="career-first-row"]')
    ).toHaveLength(6);

    const showAllBtn = screen.getAllByRole("button", { name: "Show all 7" })[0];
    fireEvent.click(showAllBtn);
    expect(
      screen
        .getAllByTestId("emcee-career-firsts")[0]
        .querySelectorAll('[data-testid="career-first-row"]')
    ).toHaveLength(7);

    const showFewerBtn = screen.getAllByRole("button", {
      name: "Show fewer",
    })[0];
    fireEvent.click(showFewerBtn);
    expect(
      screen
        .getAllByTestId("emcee-career-firsts")[0]
        .querySelectorAll('[data-testid="career-first-row"]')
    ).toHaveLength(6);
  });

  it("renders enriched Rematches and Tag-Team Partners with series stats, duo titles, battle squares, expandable meeting drawers, and Show all toggles", () => {
    const rivalOpp = {
      id: "opp-rival",
      emceeId: "em-rival",
      stageName: "Vitrum",
      billedAs: "Vitrum",
      slug: "vitrum",
      teamSide: "2",
      avatarUrl: null,
      isUnofficial: false,
    };
    const partnerRef = {
      id: "mate-p",
      emceeId: "em-plaridhel",
      stageName: "Plaridhel",
      billedAs: "Plaridhel",
      slug: "plaridhel",
      teamSide: "1",
      avatarUrl: null,
      isUnofficial: false,
    };

    const makeExtraRematchPair = (idx: number): EmceeBattleItem[] => {
      const opp = {
        id: `opp-x-${idx}`,
        emceeId: `em-x-${idx}`,
        stageName: `Opponent ${idx}`,
        billedAs: `Opponent ${idx}`,
        slug: `opponent-${idx}`,
        teamSide: "2",
        avatarUrl: null,
        isUnofficial: false,
      };
      return [
        {
          ...battles[0],
          id: `rx-${idx}-1`,
          slug: `gl-vs-opp-${idx}-1`,
          opponentsLabel: opp.stageName,
          matchupLabel: `GL vs ${opp.stageName}`,
          tournament: null,
          opponents: [opp],
          teammates: [],
          effectiveDate: `2021-0${idx}-01T00:00:00Z`,
          effectiveDateMs: Date.parse(`2021-0${idx}-01T00:00:00Z`),
          yearInt: 2021,
          viewCount: 100_000,
        },
        {
          ...battles[0],
          id: `rx-${idx}-2`,
          slug: `gl-vs-opp-${idx}-2`,
          opponentsLabel: opp.stageName,
          matchupLabel: `GL vs ${opp.stageName}`,
          tournament: null,
          opponents: [opp],
          teammates: [],
          effectiveDate: `2022-0${idx}-01T00:00:00Z`,
          effectiveDateMs: Date.parse(`2022-0${idx}-01T00:00:00Z`),
          yearInt: 2022,
          viewCount: 100_000,
        },
      ];
    };

    const richRelationshipBattles: EmceeBattleItem[] = [
      // Rematch #1 vs Vitrum (1v1 win)
      {
        ...battles[0],
        id: "rel-1",
        slug: "gl-vs-vitrum-1",
        matchFormat: "1v1",
        outcome: "win",
        votesForMe: 5,
        votesAgainstMe: 2,
        scoreLabel: "5-2",
        viewCount: 4_000_000,
        effectiveDate: "2023-05-01T00:00:00Z",
        effectiveDateMs: Date.parse("2023-05-01T00:00:00Z"),
        yearInt: 2023,
        tournament: null,
        opponents: [rivalOpp],
        teammates: [],
      },
      // Rematch #2 vs Vitrum + Partner Plaridhel (2v2 Finals Championship win!)
      {
        ...battles[0],
        id: "rel-2",
        slug: "gl-plaridhel-vs-vitrum-duo",
        matchFormat: "2v2",
        matchupLabel: "GL / Plaridhel vs Vitrum / Partner B",
        opponentsLabel: "Vitrum / Partner B",
        teammatesLabel: "Plaridhel",
        outcome: "win",
        votesForMe: 5,
        votesAgainstMe: 0,
        scoreLabel: "5-0",
        viewCount: 6_000_000,
        effectiveDate: "2024-12-20T00:00:00Z",
        effectiveDateMs: Date.parse("2024-12-20T00:00:00Z"),
        yearInt: 2024,
        tournament: {
          id: "t-dpd-24",
          name: "Dos Por Dos 2024",
          slug: "dos-por-dos-2024",
          year: 2024,
          stage: "Finals",
          logoUrl: null,
          posterUrl: null,
          organizationName: "FlipTop",
          organizationSlug: "fliptop",
          organizationLogoUrl: null,
        },
        opponents: [rivalOpp],
        teammates: [partnerRef],
      },
      // 4 additional repeat opponents to verify Show all 5 toggle
      ...makeExtraRematchPair(1),
      ...makeExtraRematchPair(2),
      ...makeExtraRematchPair(3),
      ...makeExtraRematchPair(4),
    ];

    render(
      <EmceeContent
        data={makePayload({
          battles: richRelationshipBattles,
          judgedBattles: [],
          hostedBattles: [],
        })}
      />
    );

    // Rematches section shows top 4 initially + Show all 5 toggle
    const rematchesSection = screen.getAllByTestId("emcee-rematches")[0];
    const initialRematchRows = rematchesSection.querySelectorAll(
      '[data-testid="rematch-row"]'
    );
    expect(initialRematchRows).toHaveLength(4);
    expect(initialRematchRows[0].textContent).toContain("Vitrum");
    expect(initialRematchRows[0].textContent).toContain("Leads 2–0");
    expect(initialRematchRows[0].textContent).toContain("(1v1: 1–0)");
    expect(initialRematchRows[0].textContent).toContain("10–2 votes");
    expect(initialRematchRows[0].textContent).toContain("2023–2024");
    expect(initialRematchRows[0].textContent).toContain("1v1, 2v2");
    expect(initialRematchRows[0].textContent).toContain("10.0M views");

    // Chronological battle squares render inside the row
    const rematchSquares = initialRematchRows[0].querySelectorAll(
      '[data-testid="relationship-battle-squares"] a'
    );
    expect(rematchSquares).toHaveLength(2);
    expect(rematchSquares[0]).toHaveAttribute("href", "/battle/gl-vs-vitrum-1");
    expect(rematchSquares[1]).toHaveAttribute(
      "href",
      "/battle/gl-plaridhel-vs-vitrum-duo"
    );

    // Expand Vitrum's inline meetings drawer via chevron-only toggle (no bordered "Battles" text button) + row hover container
    expect(
      initialRematchRows[0].querySelector('[data-testid="rematch-battles-list"]')
    ).not.toBeInTheDocument();
    const toggleVitrumBtn = screen.getAllByRole("button", {
      name: "Toggle meetings with Vitrum",
    })[0];
    expect(toggleVitrumBtn.textContent?.trim()).toBe("");
    expect(toggleVitrumBtn.className).not.toContain("border");
    const vitrumHeader = initialRematchRows[0].querySelector(
      '[data-testid="rematch-row-header"]'
    )!;
    expect(vitrumHeader.className).toContain("hover:bg-card/");
    fireEvent.click(vitrumHeader);
    const vitrumDrawer = screen
      .getAllByTestId("emcee-rematches")[0]
      .querySelector('[data-testid="rematch-battles-list"]')!;
    expect(vitrumDrawer).toBeInTheDocument();
    const meetingLinks = vitrumDrawer.querySelectorAll(
      '[data-testid="relationship-battle-item"]'
    );
    expect(meetingLinks).toHaveLength(2);
    expect(meetingLinks[0]).toHaveAttribute("href", "/battle/gl-vs-vitrum-1");
    expect(meetingLinks[0].textContent).toContain("#1");
    expect(meetingLinks[1]).toHaveAttribute(
      "href",
      "/battle/gl-plaridhel-vs-vitrum-duo"
    );
    expect(meetingLinks[1].textContent).toContain("#2");

    // Expand Show all 5 rematches
    fireEvent.click(
      screen.getAllByRole("button", { name: "Show all 5" })[0]
    );
    expect(
      screen
        .getAllByTestId("emcee-rematches")[0]
        .querySelectorAll('[data-testid="rematch-row"]')
    ).toHaveLength(5);

    // Tag-Team Partners section renders Plaridhel with record, win rate, championship title link, and decluttered battles
    const partnersSection = screen.getAllByTestId("emcee-partners")[0];
    const partnerRows = partnersSection.querySelectorAll(
      '[data-testid="partner-row"]'
    );
    expect(partnerRows).toHaveLength(1);
    expect(partnerRows[0].textContent).toContain("Plaridhel");
    expect(partnerRows[0].textContent).toContain("1W–0L");
    expect(partnerRows[0].textContent).toContain("(100%)");
    expect(partnerRows[0].textContent).toContain("Dos Por Dos 2024");
    expect(partnerRows[0].textContent).not.toContain("2v2");
    expect(
      partnerRows[0].querySelector('a[href="/tournament/dos-por-dos-2024"]')
    ).toBeInTheDocument();

    const togglePartnerBtn = screen.getAllByRole("button", {
      name: "Toggle battles with Plaridhel",
    })[0];
    fireEvent.click(togglePartnerBtn);
    const partnerDrawer = screen
      .getAllByTestId("emcee-partners")[0]
      .querySelector('[data-testid="partner-battles-list"]')!;
    expect(partnerDrawer).toBeInTheDocument();
    const partnerBattleItem = partnerDrawer.querySelector(
      'a[href="/battle/gl-plaridhel-vs-vitrum-duo"]'
    )!;
    expect(partnerBattleItem).toBeInTheDocument();
    // Omits repeated "w/ Plaridhel", redundant "2v2", and duplicate event name when tournament is shown
    expect(partnerBattleItem.textContent).not.toContain("w/ Plaridhel");
    expect(partnerBattleItem.textContent).not.toContain("2v2");
    expect(partnerBattleItem.textContent).toContain("vs Vitrum / Partner B");
    expect(partnerBattleItem.textContent).toContain("Dos Por Dos 2024 · Finals");
    expect(partnerBattleItem.textContent).not.toContain("Ahon 15");

    // OutcomeBadge renders borderless square dot + editorial typography (no tinted chip fill/border)
    const outcomeBadge = within(partnerBattleItem as HTMLElement).getByTestId(
      "outcome-badge"
    );
    expect(outcomeBadge).toHaveAttribute("data-outcome", "win");
    expect(outcomeBadge.textContent).toContain("W");
    expect(outcomeBadge.textContent).toContain("5-0");
    expect(outcomeBadge.className).not.toContain("bg-emerald-500/15");
    expect(outcomeBadge.className).not.toContain("border-emerald-500/");
  });

  it("renders Records & Pace extremes strip with win streak, 1-vote clutch record, interactive busiest year, 1M+ tiers, and layoff comeback link", () => {
    const extremesBattles: EmceeBattleItem[] = [
      // 2020: Win #1 (3-2 clutch)
      {
        ...battles[0],
        id: "e-1",
        slug: "gl-vs-alpha",
        opponentsLabel: "Alpha",
        outcome: "win",
        votesForMe: 3,
        votesAgainstMe: 2,
        judgmentsCount: 5,
        scoreLabel: "3-2",
        viewCount: 2_000_000,
        effectiveDate: "2020-02-01T00:00:00Z",
        effectiveDateMs: Date.parse("2020-02-01T00:00:00Z"),
        yearInt: 2020,
        tournament: null,
      },
      // 2022-05: Comeback after 2y 3m layoff -> Win #2 (4-3 clutch)
      {
        ...battles[0],
        id: "e-2",
        slug: "gl-vs-beta",
        opponentsLabel: "Beta",
        outcome: "win",
        votesForMe: 4,
        votesAgainstMe: 3,
        judgmentsCount: 7,
        scoreLabel: "4-3",
        viewCount: 6_500_000,
        effectiveDate: "2022-05-15T00:00:00Z",
        effectiveDateMs: Date.parse("2022-05-15T00:00:00Z"),
        yearInt: 2022,
        tournament: null,
      },
      // 2022-11: Win #3 (active 3-win streak, 5-0, 12M views)
      {
        ...battles[0],
        id: "e-3",
        slug: "gl-vs-gamma",
        opponentsLabel: "Gamma",
        outcome: "win",
        votesForMe: 5,
        votesAgainstMe: 0,
        judgmentsCount: 5,
        scoreLabel: "5-0",
        viewCount: 12_000_000,
        effectiveDate: "2022-11-20T00:00:00Z",
        effectiveDateMs: Date.parse("2022-11-20T00:00:00Z"),
        yearInt: 2022,
        tournament: null,
      },
    ];

    render(
      <EmceeContent
        data={makePayload({
          battles: extremesBattles,
          judgedBattles: [],
          hostedBattles: [],
        })}
      />
    );

    fireEvent.click(screen.getAllByRole("tab", { name: /^stats$/i })[0]);

    const extremesSection = screen.getAllByTestId("emcee-career-extremes")[0];
    expect(extremesSection).toBeInTheDocument();

    const streakTile = screen.getAllByTestId("extreme-tile-win-streak")[0];
    expect(streakTile.textContent).toContain("3 Wins");
    expect(streakTile.textContent).toContain("Active");
    expect(streakTile.textContent).toContain("2020–2022");

    const clutchTile = screen.getAllByTestId("extreme-tile-clutch")[0];
    expect(clutchTile.textContent).toContain("Close Decisions");
    expect(clutchTile.textContent).toContain("2W–0L");
    expect(clutchTile.textContent).toContain("100%");
    expect(clutchTile.textContent).toContain("2 battles decided by 1 vote");
    const clutchInfoTrigger = screen.getAllByTestId(
      "extreme-tile-info-clutch"
    )[0];
    expect(clutchInfoTrigger).toHaveAttribute(
      "aria-label",
      "About Close Decisions"
    );

    const busiestTile = screen.getAllByTestId("extreme-tile-busiest-year")[0];
    expect(busiestTile.textContent).toContain("2 Battles");
    expect(busiestTile.textContent).toContain("in 2022 · 2W–0L");

    const tiersTile = screen.getAllByTestId("extreme-tile-view-tiers")[0];
    expect(tiersTile.textContent).toContain("3");
    expect(tiersTile.textContent).toContain("100% of uploads");
    expect(tiersTile.textContent).toContain("1 over 10M");

    const layoffNote = screen.getAllByTestId("career-longest-layoff")[0];
    expect(layoffNote.textContent).toContain("2y 3m");
    expect(layoffNote.textContent).toContain("2020–2022");
    expect(layoffNote.querySelector('a[href="/battle/gl-vs-beta"]')).toBeInTheDocument();

    // Clicking Busiest Year filters Battles tab to 2022
    fireEvent.click(busiestTile);
    expect(screen.getAllByTestId("emcee-battles-list")[0]).toBeInTheDocument();
    expect(screen.getAllByText(/2 OF 3 BATTLES/i).length).toBeGreaterThan(0);
  });

  it("renders Decision Margins and Tournament Stages breakdowns with scorelines, stage records, clickable squares, and All Runs navigation", () => {
    const mkStageBattle = (
      id: string,
      slug: string,
      stage: string,
      outcome: EmceeBattleItem["outcome"],
      votesForMe: number,
      votesAgainstMe: number,
      scoreLabel: string,
      date: string
    ): EmceeBattleItem => ({
      ...battles[0],
      id,
      slug,
      outcome,
      votesForMe,
      votesAgainstMe,
      judgmentsCount: votesForMe + votesAgainstMe,
      scoreLabel,
      isUnanimous: outcome === "win" && votesAgainstMe === 0,
      isSplit: outcome === "win" && votesAgainstMe > 0,
      effectiveDate: date,
      effectiveDateMs: Date.parse(date),
      yearInt: new Date(date).getUTCFullYear(),
      tournament: {
        ...battles[0].tournament!,
        stage,
      },
    });

    const analyticsBattles: EmceeBattleItem[] = [
      mkStageBattle("a-1", "r1-win", "Round 1", "win", 5, 0, "5-0", "2024-03-01T00:00:00Z"),
      mkStageBattle("a-2", "qf-win", "Quarterfinals", "win", 4, 1, "4-1", "2024-06-01T00:00:00Z"),
      mkStageBattle("a-3", "sf-win", "Semifinals", "win", 4, 3, "4-3", "2024-09-01T00:00:00Z"),
      mkStageBattle("a-4", "fin-win", "Finals", "win", 5, 0, "5-0", "2024-12-01T00:00:00Z"),
    ];

    render(
      <EmceeContent
        data={makePayload({
          battles: analyticsBattles,
          judgedBattles: [],
          hostedBattles: [],
        })}
      />
    );

    // Decision Margins lives on Stats tab
    fireEvent.click(screen.getAllByRole("tab", { name: /^stats$/i })[0]);
    const marginsSection = screen.getAllByTestId("emcee-decision-margins")[0];
    expect(marginsSection).toBeInTheDocument();
    expect(marginsSection.textContent).toContain("4 scored");
    const marginRows = marginsSection.querySelectorAll(
      '[data-testid="decision-margin-row"]'
    );
    expect(marginRows).toHaveLength(3);
    expect(marginRows[0]).toHaveAttribute("data-margin-key", "unanimous_win");
    expect(marginRows[0].textContent).toContain("5-0 ×2");
    expect(marginRows[0].textContent).toContain("50%");
    expect(marginRows[1]).toHaveAttribute("data-margin-key", "clear_split_win");
    expect(marginRows[1].textContent).toContain("4-1");
    expect(marginRows[2]).toHaveAttribute("data-margin-key", "close_win");
    expect(marginRows[2].textContent).toContain("4-3");
    expect(
      screen.getAllByTestId("decision-margins-info")[0]
    ).toHaveAttribute("aria-label", "About Decision Margins");
    expect(
      screen.queryByTestId("emcee-tournament-stages")
    ).not.toBeInTheDocument();

    // Tournament Stages lives at the top of the Tournaments tab
    fireEvent.click(screen.getAllByRole("tab", { name: /tournaments/i })[0]);
    expect(screen.getAllByTestId("emcee-tournaments-tab")[0]).toBeInTheDocument();
    const stagesSection = screen.getAllByTestId("emcee-tournament-stages")[0];
    expect(stagesSection).toBeInTheDocument();
    expect(stagesSection.textContent).toContain("4W–0L · 100%");
    const stageRows = stagesSection.querySelectorAll(
      '[data-testid="tournament-stage-row"]'
    );
    expect(stageRows).toHaveLength(4);
    expect(
      Array.from(stageRows).map((r) => r.getAttribute("data-stage-key"))
    ).toEqual(["round_1", "quarterfinals", "semifinals", "finals"]);
    expect(
      stageRows[3].querySelector('a[href="/battle/fin-win"]')
    ).toBeInTheDocument();
  });

  it("renders unified dossier panel without Watch Top Battle clutter, flush socials, and interactive sidebar tab shortcuts", () => {
    render(<EmceeContent data={makePayload()} />);

    const desktopSidebar = screen.getByTestId("emcee-desktop-sidebar");
    const dossier = desktopSidebar.querySelector(
      '[data-testid="emcee-quick-stats"]'
    )!;
    const socials = desktopSidebar.querySelector(
      '[data-testid="emcee-sidebar-socials"]'
    )!;

    expect(
      screen.queryByTestId("sidebar-watch-top-battle")
    ).not.toBeInTheDocument();
    expect(dossier).toBeInTheDocument();
    expect(socials).toBeInTheDocument();

    // Clicking Battles KPI switches to Battles tab
    fireEvent.click(
      desktopSidebar.querySelector('button[aria-label="View all 2 battles"]')!
    );
    expect(screen.getAllByTestId("emcee-battles-list")[0]).toBeInTheDocument();

    // Clicking Total Views switches to Stats tab
    fireEvent.click(
      desktopSidebar.querySelector(
        'button[aria-label^="View viewership stats"]'
      )!
    );
    expect(screen.getAllByTestId("emcee-stats-tab")[0]).toBeInTheDocument();

    // Clicking Tournaments Joined switches to Tournaments tab
    fireEvent.click(
      desktopSidebar.querySelector('[data-testid="sidebar-tournaments-joined"]')!
    );
    expect(
      screen.getAllByTestId("emcee-tournaments-tab")[0]
    ).toBeInTheDocument();
  });

  it("falls back 4th sidebar KPI when 0 titles: Judged -> 2v2 Battles (pre-filtered) -> Hosted -> 0 Titles", () => {
    const nonTitleBattles: EmceeBattleItem[] = [
      { ...battles[0], tournament: null }, // 1v1
      battles[1], // 2v2
    ];

    // 1. 0 titles + judged > 0 -> Judged KPI navigates to Judged tab
    const { unmount: unmountJudged } = render(
      <EmceeContent
        data={makePayload({
          battles: nonTitleBattles,
          judgedBattles,
          hostedBattles: [],
        })}
      />
    );
    const judgedSidebar = screen.getByTestId("emcee-desktop-sidebar");
    expect(
      judgedSidebar.querySelector('[data-testid="sidebar-titles-count"]')
    ).not.toBeInTheDocument();
    const judgedKpi = judgedSidebar.querySelector(
      '[data-testid="sidebar-judged-count"]'
    )!;
    expect(judgedKpi.textContent).toBe("1");
    fireEvent.click(judgedKpi.closest("button")!);
    expect(
      screen.getAllByRole("tab", { name: /judged/i })[0]
    ).toHaveAttribute("aria-selected", "true");
    unmountJudged();

    // 2. 0 titles + 0 judged + 2v2 > 0 -> 2v2 Battle KPI filters Battles tab to 2v2
    const { unmount: unmount2v2 } = render(
      <EmceeContent
        data={makePayload({
          battles: nonTitleBattles,
          judgedBattles: [],
          hostedBattles: [],
        })}
      />
    );
    const twoVsTwoSidebar = screen.getByTestId("emcee-desktop-sidebar");
    const twoVsTwoKpi = twoVsTwoSidebar.querySelector(
      '[data-testid="sidebar-2v2-count"]'
    )!;
    expect(twoVsTwoKpi.textContent).toBe("1");
    fireEvent.click(twoVsTwoKpi.closest("button")!);
    expect(screen.getAllByTestId("emcee-battles-list")[0]).toBeInTheDocument();
    expect(screen.getAllByText(/1 OF 2 BATTLES/i).length).toBeGreaterThan(0);
    unmount2v2();

    // 3. 0 titles + 0 judged + 0 2v2 + hosted > 0 -> Hosted KPI
    const soloOnlyBattles: EmceeBattleItem[] = [
      { ...battles[0], tournament: null },
    ];
    const { unmount: unmountHosted } = render(
      <EmceeContent
        data={makePayload({
          battles: soloOnlyBattles,
          judgedBattles: [],
          hostedBattles,
        })}
      />
    );
    const hostedSidebar = screen.getByTestId("emcee-desktop-sidebar");
    expect(
      hostedSidebar.querySelector('[data-testid="sidebar-hosted-count"]')!
        .textContent
    ).toBe("1");
    unmountHosted();

    // 4. 0 titles + 0 judged + 0 2v2 + 0 hosted -> 0 Titles fallback
    const { unmount: unmountZeroTitles } = render(
      <EmceeContent
        data={makePayload({
          battles: soloOnlyBattles,
          judgedBattles: [],
          hostedBattles: [],
        })}
      />
    );
    const fallbackSidebar = screen.getByTestId("emcee-desktop-sidebar");
    expect(
      fallbackSidebar.querySelector('[data-testid="sidebar-titles-count"]')!
        .textContent
    ).toBe("0");
    unmountZeroTitles();

    // 5. 0 wins -> replaces Box 1 (Wins) with Battles, keeps Views in Box 2, moves Leagues into Box 3 (no duplicate Leagues spec row)
    const zeroWinBattles: EmceeBattleItem[] = [
      {
        ...battles[1],
        id: "b-loss-only",
        matchFormat: "1v1",
        teammatesLabel: null,
        tournament: null,
      },
    ];
    render(
      <EmceeContent
        data={makePayload({
          battles: zeroWinBattles,
          judgedBattles: [],
          hostedBattles: [],
        })}
      />
    );
    const zeroWinSidebar = screen.getByTestId("emcee-desktop-sidebar");
    const zeroWinKpiGrid = zeroWinSidebar.querySelector(
      '[data-testid="sidebar-kpi-grid"]'
    )!;
    const zeroWinOrder = Array.from(
      zeroWinKpiGrid.querySelectorAll("[data-testid]")
    ).map((el) => el.getAttribute("data-testid"));
    expect(zeroWinOrder).toEqual([
      "sidebar-battles-count",
      "sidebar-views-count",
      "sidebar-leagues-count",
      "sidebar-titles-count",
    ]);
    expect(
      zeroWinSidebar.querySelector('[data-testid="sidebar-wins-count"]')
    ).not.toBeInTheDocument();
    expect(
      zeroWinKpiGrid.querySelector('[data-testid="sidebar-battles-count"]')!
        .textContent
    ).toBe("1");
    expect(
      zeroWinKpiGrid.querySelector('[data-testid="sidebar-views-count"]')!
        .textContent
    ).toBe("3.2M");
    expect(
      zeroWinKpiGrid.querySelector('[data-testid="sidebar-leagues-count"]')!
        .textContent
    ).toBe("1");
    const zeroWinSpecRows = zeroWinSidebar.querySelector(
      '[data-testid="sidebar-spec-rows"]'
    )!;
    expect(
      zeroWinSpecRows.querySelector('[data-testid="sidebar-leagues-count"]')
    ).not.toBeInTheDocument();
    expect(zeroWinSpecRows.textContent).not.toContain("Leagues");
    expect(zeroWinSpecRows.textContent).toContain("Cebu City");
  });

  it("renders hairline Leagues grid with record/form squares, Pulso HoverCard dossier, and 1-click league battle filtering", () => {
    vi.useFakeTimers();
    try {
      const multiLeagueBattles: EmceeBattleItem[] = [
        battles[0], // FlipTop win (2024, 1.5B views)
        battles[1], // FlipTop loss (2023, 3.2M views)
        {
          ...battles[1],
          id: "b-motus-1",
          slug: "gl-vs-motus-opp",
          matchupLabel: "GL vs Motus Opp",
          opponentsLabel: "Motus Opp",
          teammatesLabel: null,
          matchFormat: "1v1",
          outcome: "promo",
          isPromo: true,
          votesForMe: 0,
          votesAgainstMe: 0,
          judgmentsCount: 0,
          viewCount: 800_000,
          eventDate: "2022-04-01T00:00:00Z",
          effectiveDate: "2022-04-01T00:00:00Z",
          effectiveDateMs: Date.parse("2022-04-01T00:00:00Z"),
          yearInt: 2022,
          organizers: [
            {
              id: "org-motus",
              name: "Motus Battle League",
              slug: "motus",
              logoUrl: null,
            },
          ],
          primaryLeagueName: "Motus Battle League",
          primaryLeagueSlug: "motus",
          primaryLeagueLogoUrl: null,
        },
      ];

      const stats = buildEmceeCareerStats({
        affiliations: profile.leagueAffiliations,
        battles: multiLeagueBattles,
        placements,
        judgedBattles: [],
        hostedBattles: [],
        currentYear: 2026,
      });

      render(
        <EmceeContent
          data={makePayload({
            battles: multiLeagueBattles,
            judgedBattles: [],
            hostedBattles: [],
            stats,
          })}
        />
      );

      const leaguesSection = screen.getAllByTestId("emcee-leagues-section")[0];
      const leagueCards =
        within(leaguesSection).getAllByTestId("emcee-league-card");
      expect(leagueCards).toHaveLength(2);

      // FlipTop card shows judged record + form squares + static logo
      expect(leagueCards[0]).toHaveTextContent("FlipTop");
      expect(leagueCards[0]).toHaveTextContent("1W–1L");
      expect(
        within(leagueCards[0])
          .getByTestId("emcee-league-form-squares")
          .querySelectorAll("span[data-outcome]")
      ).toHaveLength(2);
      expect(
        within(leagueCards[0]).getByTestId("emcee-league-logo").className
      ).not.toContain("hover:border");

      // Unjudged Motus card shows battle count on right zone
      expect(leagueCards[1]).toHaveTextContent("Motus Battle League");
      expect(
        within(leagueCards[1]).getByTestId("emcee-league-right-stat")
      ).toHaveTextContent("1Battle");

      // Hovering FlipTop opens compact Pulso HoverCard with net-new stats, 1-line debut/top links, and Filter Battles action
      fireEvent.pointerEnter(leagueCards[0], { pointerType: "mouse" });
      act(() => {
        vi.advanceTimersByTime(300);
      });

      const hoverCard = screen.getByTestId("emcee-league-hover-card");
      expect(
        within(hoverCard).getByTestId("emcee-league-hover-caret")
      ).toBeInTheDocument();
      expect(hoverCard).toHaveTextContent("67% of career");
      expect(
        within(hoverCard).getByTestId("hover-league-win-rate")
      ).toHaveTextContent("50%");
      expect(
        within(hoverCard).getByTestId("hover-league-avg-views")
      ).toBeInTheDocument();
      // Does not duplicate Recent Form squares or total views already printed on the resting card
      expect(hoverCard).not.toHaveTextContent(/Recent Form/i);
      expect(hoverCard).not.toHaveTextContent("total");
      expect(
        within(hoverCard).getByTestId("hover-league-debut-battle")
      ).toHaveAttribute("href", "/battle/gl-partner-vs-duo");
      expect(
        within(hoverCard).getByTestId("hover-league-top-battle")
      ).toHaveAttribute("href", "/battle/gl-vs-vitrum");
      expect(
        within(hoverCard).getByTestId("hover-league-votes")
      ).toHaveTextContent("6–6 (50%)");
      expect(
        within(hoverCard).getByTestId("hover-league-titles")
      ).toHaveTextContent("Isabuhay 2024");
      expect(
        within(hoverCard).getByTestId("hover-league-page-link")
      ).toHaveAttribute("href", "/league/fliptop");

      // Clicking "Filter 2 Battles" jumps straight to Battles tab filtered to FlipTop
      fireEvent.click(
        within(hoverCard).getByTestId("hover-league-filter-battles")
      );
      expect(screen.getAllByTestId("emcee-battles-list")[0]).toBeInTheDocument();
      expect(screen.getAllByText(/2 OF 3 BATTLES/i).length).toBeGreaterThan(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses immediate dossier layout without backdrop or eyebrow, renders league logo in battle tooltip, and switches tooltips seamlessly across adjacent battle squares", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<EmceeContent data={makePayload()} />);

      // Immediate 2-column dossier spacing (no backdrop offset or league/hometown eyebrow above name)
      const main = container.querySelector("main")!;
      expect(main.className).toContain("pt-6 md:pt-8");
      expect(main.className).not.toContain("md:pt-[220px]");
      expect(main.className).not.toContain("md:pt-[355px]");
      expect(
        screen.queryByTestId("detail-hero-eyebrow")
      ).not.toBeInTheDocument();

      const contribGrid = screen.getAllByTestId("emcee-battle-contrib-grid")[0];
      const squares = contribGrid.querySelectorAll(
        '[data-testid="contrib-battle-square"]'
      );
      expect(squares).toHaveLength(2);

      // Hover first battle square -> opens tooltip with matchup + top-right league logo
      fireEvent.pointerMove(squares[0], { pointerType: "mouse" });
      act(() => {
        vi.advanceTimersByTime(100);
      });

      const firstTooltip = screen.getByTestId("battle-activity-tooltip");
      expect(firstTooltip.textContent).toContain("GL / Plaridhel vs Duo A / Duo B");
      const firstLogo = within(firstTooltip).getAllByTestId(
        "battle-tooltip-league-logo"
      )[0];
      expect(firstLogo.querySelector("img")).toHaveAttribute(
        "src",
        "https://cdn.test/ft.png"
      );

      // Leave first square and immediately move onto adjacent second square -> second tooltip loads instantaneously
      fireEvent.pointerLeave(squares[0], { pointerType: "mouse" });
      fireEvent.pointerMove(squares[1], { pointerType: "mouse" });

      const secondTooltip = screen.getByTestId("battle-activity-tooltip");
      expect(secondTooltip.textContent).toContain("GL vs Vitrum");
      expect(
        within(secondTooltip).getAllByTestId("battle-tooltip-league-logo")[0]
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
