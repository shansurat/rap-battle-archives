import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildEventCardStats } from "./stats";
import type {
  EventBattleItem,
  EventDetailData,
  EventPagePayload,
  EventSeriesEdition,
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

import { EventContent } from "./event-content";

const multiDayEvent: EventDetailData = {
  id: "evt-ahon-16",
  eventName: "Ahon 16",
  slug: "ahon-16",
  description:
    "FlipTop's flagship year-end festival returning to Metrotent across two stacked nights.\n\nHeadlined by the Isabuhay 2025 championship finals.",
  date: "2025-12-13",
  endDate: "2025-12-14",
  eventDates: ["2025-12-13", "2025-12-14"],
  formattedDate: "Dec 13–14, 2025",
  year: 2025,
  venueName: "Metrotent Convention Center",
  address: "Metrowalk Complex, Meralco Ave",
  city: "Pasig",
  country: "Philippines",
  googleMapsUrl: "https://maps.google.com/?q=Metrotent",
  division: { id: "div-mm", name: "Metro Manila", slug: "metro-manila" },
  organizers: [
    {
      id: "org-ft",
      name: "FlipTop",
      slug: "fliptop",
      logoUrl: "https://cdn.test/fliptop.png",
      isPrimary: true,
      sortOrder: 0,
    },
  ],
  poster: {
    url: "https://cdn.test/ahon-16.jpg",
    alt: "Ahon 16 Poster",
    caption: "Ahon 16 Official Poster",
    credit: "FlipTop Media",
    sourceUrl: "https://fliptop.com.ph",
  },
  logo: null,
  parentEvent: null,
  childDays: [
    {
      id: "evt-ahon-16-d1",
      eventName: "Ahon 16 (Day 1)",
      shortLabel: "Day 1",
      slug: "ahon-16-day-1",
      date: "2025-12-13",
      year: 2025,
      battlesCount: 2,
      poster: {
        url: "https://cdn.test/ahon-16-d1.jpg",
        alt: "Ahon 16 Day 1 Poster",
        caption: "Ahon 16 Day 1",
        credit: null,
        sourceUrl: null,
      },
    },
    {
      id: "evt-ahon-16-d2",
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
  seriesRootId: "evt-ahon-root",
  seriesName: "Ahon",
  seriesSlug: "ahon",
  isMultiDayParent: true,
  isChildDay: false,
  isUpcoming: false,
  daysUntilEvent: null,
};

const sampleBattles: EventBattleItem[] = [
  {
    id: "b-1",
    slug: "katana-vs-ban",
    name: null,
    matchupLabel: "Katana vs Ban",
    cardOrderIndex: 0,
    eventId: "evt-ahon-16-d1",
    eventName: "Ahon 16 (Day 1)",
    eventSlug: "ahon-16-day-1",
    eventDate: "2025-12-13T00:00:00Z",
    dayLabel: "Day 1",
    matchFormat: "1v1",
    vocalFormat: "a_cappella",
    primaryLanguage: "Tagalog",
    battleClass: "tournament",
    isPromo: false,
    isTryout: false,
    isJudged: true,
    isUploaded: true,
    isUpcoming: false,
    winner: ["1"],
    winnerTeamSides: ["1"],
    winnerLabel: "Katana",
    isNoShow: false,
    isDraw: false,
    scoreLabel: "5-2",
    winningVotes: 5,
    losingVotes: 2,
    totalVotes: 7,
    voteMargin: 3,
    decisionKind: "clear-split",
    viewCount: 1_850_000,
    durationSeconds: 2220,
    effectiveDate: "2025-12-13T00:00:00Z",
    effectiveDateMs: Date.parse("2025-12-13T00:00:00Z"),
    yearInt: 2025,
    youtubePublishedAt: "2026-01-10T00:00:00Z",
    primaryYoutubeId: "yt1",
    customCoverUrl: "https://cdn.test/b1-cover.jpg",
    coverUrl: "https://cdn.test/b1-cover.jpg",
    coverFallbackUrl: null,
    posterUrl: "https://cdn.test/b1-poster.jpg",
    posters: [
      {
        id: "bp-1",
        url: "https://cdn.test/b1-poster.jpg",
        alt: "Katana vs Ban Poster",
        caption: "Katana vs Ban",
        credit: "FlipTop",
        sourceUrl: null,
        isMain: true,
      },
    ],
    participants: [
      {
        id: "p-1",
        emceeId: "em-katana",
        stageName: "Katana",
        billedAs: null,
        slug: "katana",
        teamSide: "1",
        avatarUrl: null,
        isUnofficial: false,
      },
      {
        id: "p-2",
        emceeId: "em-ban",
        stageName: "Ban",
        billedAs: null,
        slug: "ban",
        teamSide: "2",
        avatarUrl: null,
        isUnofficial: false,
      },
    ],
    judges: [
      {
        judgeId: "j-1",
        emceeId: "em-loonie",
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
    tournament: {
      id: "trn-isa-25",
      name: "Isabuhay 2025",
      slug: "isabuhay-2025",
      year: 2025,
      stage: "Finals",
      logoUrl: null,
      posterUrl: null,
    },
    organizers: multiDayEvent.organizers,
  },
  {
    id: "b-2",
    slug: "gl-vs-mhot",
    name: null,
    matchupLabel: "GL vs Mhot",
    cardOrderIndex: 1,
    eventId: "evt-ahon-16-d1",
    eventName: "Ahon 16 (Day 1)",
    eventSlug: "ahon-16-day-1",
    eventDate: "2025-12-13T00:00:00Z",
    dayLabel: "Day 1",
    matchFormat: "1v1",
    vocalFormat: "a_cappella",
    primaryLanguage: "Tagalog",
    battleClass: "standard",
    isPromo: false,
    isTryout: false,
    isJudged: true,
    isUploaded: true,
    isUpcoming: false,
    winner: ["2"],
    winnerTeamSides: ["2"],
    winnerLabel: "Mhot",
    isNoShow: false,
    isDraw: false,
    scoreLabel: "3-2",
    winningVotes: 3,
    losingVotes: 2,
    totalVotes: 5,
    voteMargin: 1,
    decisionKind: "close-1-vote",
    viewCount: 2_400_000,
    durationSeconds: 1860,
    effectiveDate: "2025-12-13T00:00:00Z",
    effectiveDateMs: Date.parse("2025-12-13T00:00:00Z"),
    yearInt: 2025,
    youtubePublishedAt: "2026-01-15T00:00:00Z",
    primaryYoutubeId: "yt2",
    customCoverUrl: null,
    coverUrl: "https://img.youtube.com/vi/yt2/maxresdefault.jpg",
    coverFallbackUrl: "https://img.youtube.com/vi/yt2/hqdefault.jpg",
    posterUrl: null,
    posters: [],
    participants: [
      {
        id: "p-3",
        emceeId: "em-gl",
        stageName: "GL",
        billedAs: null,
        slug: "gl",
        teamSide: "1",
        avatarUrl: null,
        isUnofficial: false,
      },
      {
        id: "p-4",
        emceeId: "em-mhot",
        stageName: "Mhot",
        billedAs: null,
        slug: "mhot",
        teamSide: "2",
        avatarUrl: null,
        isUnofficial: false,
      },
    ],
    judges: [
      {
        judgeId: "j-1",
        emceeId: "em-loonie",
        name: "Loonie",
        slug: "loonie",
        avatarUrl: null,
        votedForTeam: "2",
      },
      {
        judgeId: "j-2",
        emceeId: "em-smugglaz",
        name: "Smugglaz",
        slug: "smugglaz",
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
    tournament: null,
    organizers: multiDayEvent.organizers,
  },
  {
    id: "b-3",
    slug: "cripli-towpher-vs-shernan-mzhayt",
    name: null,
    matchupLabel: "CripLi / Towpher vs Shernan / M Zhayt",
    cardOrderIndex: 2,
    eventId: "evt-ahon-16-d2",
    eventName: "Ahon 16 (Day 2)",
    eventSlug: "ahon-16-day-2",
    eventDate: "2025-12-14T00:00:00Z",
    dayLabel: "Day 2",
    matchFormat: "2v2",
    vocalFormat: "beat",
    primaryLanguage: "Tagalog",
    battleClass: "standard",
    isPromo: false,
    isTryout: false,
    isJudged: true,
    isUploaded: true,
    isUpcoming: false,
    winner: ["1"],
    winnerTeamSides: ["1"],
    winnerLabel: "CripLi / Towpher",
    isNoShow: false,
    isDraw: false,
    scoreLabel: "5-0",
    winningVotes: 5,
    losingVotes: 0,
    totalVotes: 5,
    voteMargin: 5,
    decisionKind: "unanimous",
    viewCount: 950_000,
    durationSeconds: 1500,
    effectiveDate: "2025-12-14T00:00:00Z",
    effectiveDateMs: Date.parse("2025-12-14T00:00:00Z"),
    yearInt: 2025,
    youtubePublishedAt: "2026-01-20T00:00:00Z",
    primaryYoutubeId: "yt3",
    customCoverUrl: null,
    coverUrl: "https://img.youtube.com/vi/yt3/maxresdefault.jpg",
    coverFallbackUrl: "https://img.youtube.com/vi/yt3/hqdefault.jpg",
    posterUrl: null,
    posters: [],
    participants: [
      {
        id: "p-5",
        emceeId: "em-cripli",
        stageName: "CripLi",
        billedAs: null,
        slug: "cripli",
        teamSide: "1",
        avatarUrl: null,
        isUnofficial: false,
      },
      {
        id: "p-6",
        emceeId: "em-towpher",
        stageName: "Towpher",
        billedAs: null,
        slug: "towpher",
        teamSide: "1",
        avatarUrl: null,
        isUnofficial: false,
      },
      {
        id: "p-7",
        emceeId: "em-shernan",
        stageName: "Shernan",
        billedAs: null,
        slug: "shernan",
        teamSide: "2",
        avatarUrl: null,
        isUnofficial: false,
      },
      {
        id: "p-8",
        emceeId: "em-mzhayt",
        stageName: "M Zhayt",
        billedAs: null,
        slug: "m-zhayt",
        teamSide: "2",
        avatarUrl: null,
        isUnofficial: false,
      },
    ],
    judges: [],
    host: {
      emceeId: "em-anygma",
      name: "Anygma",
      slug: "anygma",
      avatarUrl: null,
    },
    tournament: null,
    organizers: multiDayEvent.organizers,
  },
];

const seriesEditions: EventSeriesEdition[] = [
  {
    id: "evt-ahon-15",
    eventName: "Ahon 15",
    slug: "ahon-15",
    date: "2024-12-20",
    endDate: "2024-12-21",
    eventDates: ["2024-12-20", "2024-12-21"],
    formattedDate: "Dec 20–21, 2024",
    year: 2024,
    venueName: "Metrotent",
    city: "Pasig",
    country: "Philippines",
    posterUrl: null,
    battlesCount: 16,
    childDaysCount: 2,
    editionNumber: 15,
    isCurrent: false,
  },
  {
    id: "evt-ahon-16",
    eventName: "Ahon 16",
    slug: "ahon-16",
    date: "2025-12-13",
    endDate: "2025-12-14",
    eventDates: ["2025-12-13", "2025-12-14"],
    formattedDate: "Dec 13–14, 2025",
    year: 2025,
    venueName: "Metrotent Convention Center",
    city: "Pasig",
    country: "Philippines",
    posterUrl: "https://cdn.test/ahon-16.jpg",
    battlesCount: 3,
    childDaysCount: 2,
    editionNumber: 16,
    isCurrent: true,
  },
];

function buildMultiDayPayload(): EventPagePayload {
  const stats = buildEventCardStats({
    event: multiDayEvent,
    battles: sampleBattles,
    childDays: multiDayEvent.childDays,
  });

  return {
    event: multiDayEvent,
    battles: sampleBattles,
    seriesEditions,
    prevEdition: seriesEditions[0],
    nextEdition: null,
    currentEditionNumber: 16,
    stats,
    heroBackdropUrl: "https://cdn.test/b1-cover.jpg",
    heroBackdropFallbackUrl: null,
    heroBackdropIsPortrait: false,
  };
}

describe("EventContent", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders multi-day parent header, sidebar dossier KPIs, day filter pills, and tournament banner", () => {
    render(<EventContent data={buildMultiDayPayload()} />);

    const desktopSidebar = screen.getByTestId("event-desktop-sidebar");
    expect(
      within(desktopSidebar).getByTestId("sidebar-battles-count")
    ).toHaveTextContent("3");
    expect(
      within(desktopSidebar).getByTestId("sidebar-views-count")
    ).toHaveTextContent("5.2M");
    expect(
      within(desktopSidebar).getByTestId("sidebar-emcees-count")
    ).toHaveTextContent("8");
    expect(
      within(desktopSidebar).getByTestId("sidebar-fourth-metric")
    ).toHaveTextContent("2");
    expect(
      within(desktopSidebar).getByTestId("sidebar-event-date")
    ).toHaveTextContent("Dec 13–14, 2025");

    // Standardized borderless eyebrow + plain static date (no fake underline)
    const eyebrow = screen.getAllByTestId("detail-hero-eyebrow")[0];
    const leagueEyebrowLink = within(eyebrow).getByRole("link", {
      name: /FlipTop/i,
    });
    expect(leagueEyebrowLink.className).not.toContain("border");
    expect(screen.getByTestId("event-hero-date").className).not.toContain(
      "border-b"
    );

    // Multi-day filter pills filter battles cleanly
    const dayFilterGroup = screen.getAllByTestId("event-day-filter-pills")[0];
    const day2Btn = within(dayFilterGroup).getByRole("button", {
      name: /Day 2/i,
    });
    fireEvent.click(day2Btn);

    const desktopList = screen.getAllByTestId("event-battles-list")[0];
    expect(within(desktopList).getByText("CripLi")).toBeInTheDocument();
    expect(within(desktopList).queryByText("Katana")).not.toBeInTheDocument();
  });

  it("toggles spoilers across Battle Card and hides winner scores when enabled", () => {
    render(<EventContent data={buildMultiDayPayload()} />);

    expect(screen.getAllByTestId("battle-score-pill").length).toBeGreaterThan(
      0
    );

    const spoilerBtns = screen.getAllByTestId("toggle-spoilers-btn");
    fireEvent.click(spoilerBtns[0]);

    expect(spoilerBtns[0]).toHaveTextContent("Show Results");
    expect(screen.queryAllByTestId("battle-score-pill")).toHaveLength(0);
    expect(
      screen.getAllByTestId("spoiler-hidden-pill").length
    ).toBeGreaterThan(0);
  });

  it("switches battle card view modes and persists selection in localStorage", () => {
    render(<EventContent data={buildMultiDayPayload()} />);

    expect(screen.getAllByTestId("event-battles-list").length).toBeGreaterThan(
      0
    );

    const gridButtons = screen.getAllByRole("button", { name: "Grid view" });
    fireEvent.click(gridButtons[0]);

    expect(window.localStorage.getItem("event.battlesViewMode")).toBe("grid");
    expect(screen.getAllByTestId("event-battles-grid")[0]).toHaveAttribute(
      "data-view-mode",
      "grid"
    );
  });

  it("navigates across Lineup, Stats, Posters, Series, and Full Details tabs", () => {
    render(<EventContent data={buildMultiDayPayload()} />);

    // Lineup tab
    fireEvent.click(screen.getAllByRole("tab", { name: /Lineup/i })[0]);
    const lineup = screen.getAllByTestId("event-lineup-tab")[0];
    expect(within(lineup).getByTestId("event-roster-section")).toBeInTheDocument();
    expect(within(lineup).getByTestId("event-judges-section")).toBeInTheDocument();
    expect(within(lineup).getByText("Loonie")).toBeInTheDocument();
    expect(within(lineup).getByText("Anygma")).toBeInTheDocument();

    // Stats tab
    fireEvent.click(screen.getAllByRole("tab", { name: /^Stats$/i })[0]);
    const statsTab = screen.getAllByTestId("event-stats-tab")[0];
    expect(
      within(statsTab).getByTestId("event-judging-breakdown")
    ).toBeInTheDocument();
    expect(
      within(statsTab).getByTestId("event-views-distribution")
    ).toBeInTheDocument();
    expect(
      within(statsTab).getByTestId("event-format-splits")
    ).toBeInTheDocument();
    expect(
      within(statsTab).getByTestId("event-runtime-summary")
    ).toBeInTheDocument();

    // Toggle views chart sort
    const sortByViewsBtn = within(statsTab).getByRole("button", {
      name: /Sort bars by views/i,
    });
    fireEvent.click(sortByViewsBtn);
    expect(
      within(statsTab).getByTestId("event-views-distribution")
    ).toHaveAttribute("data-sort-mode", "views");

    // Posters tab
    fireEvent.click(screen.getAllByRole("tab", { name: /Posters/i })[0]);
    const postersTab = screen.getAllByTestId("event-posters-tab")[0];
    expect(within(postersTab).getAllByTestId("event-poster-card")).toHaveLength(
      3
    );

    // Series tab
    fireEvent.click(screen.getAllByRole("tab", { name: /Series/i })[0]);
    const seriesTab = screen.getAllByTestId("event-series-tab")[0];
    expect(within(seriesTab).getByText("Ahon 15")).toBeInTheDocument();
    expect(within(seriesTab).getByText("Current")).toBeInTheDocument();

    // Full Details tab
    fireEvent.click(screen.getAllByRole("tab", { name: /Full Details/i })[0]);
    const intelTab = screen.getAllByTestId("event-intel-tab")[0];
    expect(
      within(intelTab).getByText("Metrowalk Complex, Meralco Ave")
    ).toBeInTheDocument();
    expect(within(intelTab).getByText("Open in Google Maps")).toBeInTheDocument();
  });

  it("renders child day switcher strip on a child day event", () => {
    const childEvent: EventDetailData = {
      ...multiDayEvent,
      id: "evt-ahon-16-d1",
      eventName: "Ahon 16 (Day 1)",
      slug: "ahon-16-day-1",
      date: "2025-12-13",
      endDate: null,
      eventDates: ["2025-12-13"],
      formattedDate: "Dec 13, 2025",
      isMultiDayParent: false,
      isChildDay: true,
      childDays: [],
      siblingDays: multiDayEvent.childDays,
      parentEvent: {
        id: "evt-ahon-16",
        eventName: "Ahon 16",
        slug: "ahon-16",
        date: null,
        year: 2025,
        venueName: "Metrotent Convention Center",
        address: null,
        city: "Pasig",
        country: "Philippines",
        googleMapsUrl: null,
        poster: multiDayEvent.poster,
        logo: null,
        seriesId: "evt-ahon-root",
        seriesName: "Ahon",
        seriesSlug: "ahon",
      },
    };

    const payload: EventPagePayload = {
      event: childEvent,
      battles: sampleBattles.slice(0, 2),
      seriesEditions: [],
      prevEdition: null,
      nextEdition: null,
      currentEditionNumber: null,
      stats: buildEventCardStats({
        event: childEvent,
        battles: sampleBattles.slice(0, 2),
      }),
      heroBackdropUrl: null,
      heroBackdropFallbackUrl: null,
      heroBackdropIsPortrait: false,
    };

    render(<EventContent data={payload} />);

    const switcher = screen.getAllByTestId("event-child-day-switcher")[0];
    expect(within(switcher).getByText("Ahon 16")).toBeInTheDocument();
    expect(within(switcher).getByText("All Days")).toBeInTheDocument();
    expect(within(switcher).getByText("Day 1")).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(within(switcher).getByText("Day 2")).toBeInTheDocument();
  });

  it("renders upcoming banner and hides empty conditional tabs for an upcoming unannounced event", () => {
    const upcomingEvent: EventDetailData = {
      ...multiDayEvent,
      id: "evt-upcoming",
      eventName: "Zoning 20",
      slug: "zoning-20",
      description: null,
      poster: null,
      childDays: [],
      isMultiDayParent: false,
      isUpcoming: true,
      daysUntilEvent: 12,
      seriesRootId: null,
      seriesName: null,
      seriesSlug: null,
    };

    const payload: EventPagePayload = {
      event: upcomingEvent,
      battles: [],
      seriesEditions: [],
      prevEdition: null,
      nextEdition: null,
      currentEditionNumber: null,
      stats: buildEventCardStats({ event: upcomingEvent, battles: [] }),
      heroBackdropUrl: null,
      heroBackdropFallbackUrl: null,
      heroBackdropIsPortrait: false,
    };

    render(<EventContent data={payload} />);

    expect(
      screen.getAllByTestId("event-upcoming-banner")[0]
    ).toHaveTextContent("In 12 days");
    expect(
      screen.getAllByTestId("event-empty-card")[0]
    ).toHaveTextContent("Battle Card Coming Soon");

    // Conditional tabs hidden when empty
    expect(screen.queryByRole("tab", { name: /Lineup/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /^Stats$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Posters/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Series/i })).not.toBeInTheDocument();
  });
});
