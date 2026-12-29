import { render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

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
    ...rest
  }: {
    src: string;
    alt: string;
    fill?: boolean;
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
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import {
  BattleCardCompact,
  resolveCompactDates,
  resolveCompactEntityBadges,
  resolveCompactMetadataTags,
  resolveDenseMetadata,
} from "./battle-card-compact";

describe("resolveCompactDates", () => {
  it("uses eventDate by default (dateContext='event') and emits Uploaded secondary hover label", () => {
    const info = resolveCompactDates(
      {
        eventDate: "2024-12-14T00:00:00",
        youtubePublishedAt: "2025-02-08T10:00:00",
      },
      "event",
      false,
      false
    );

    expect(info.primary?.kind).toBe("event");
    expect(info.primary?.label).toContain("Dec");
    expect(info.primary?.label).toContain("2024");
    expect(info.secondaryHoverLabel).toMatch(/^Uploaded .*2025/);
  });

  it("uses youtubePublishedAt when dateContext='published' and emits Held secondary hover label", () => {
    const info = resolveCompactDates(
      {
        eventDate: "2024-12-14T00:00:00",
        youtubePublishedAt: "2025-02-08T10:00:00",
      },
      "published",
      false,
      false
    );

    expect(info.primary?.kind).toBe("published");
    expect(info.primary?.label).toContain("Feb");
    expect(info.primary?.label).toContain("2025");
    expect(info.secondaryHoverLabel).toMatch(/^Held .*2024/);
  });

  it("suppresses redundant secondary hover date when event and published fall on the same day", () => {
    const info = resolveCompactDates(
      {
        eventDate: "2025-02-08T00:00:00Z",
        youtubePublishedAt: "2025-02-08T18:00:00Z",
      },
      "event",
      false,
      false
    );

    expect(info.primary?.kind).toBe("event");
    expect(info.secondaryHoverLabel).toBeNull();
  });

  it("falls back to yearInt then youtubePublishedAt when eventDate is missing, and omits Uploaded for unreleased battles", () => {
    const yearFallback = resolveCompactDates(
      { yearInt: 2023, youtubePublishedAt: "2024-01-05T00:00:00" },
      "event",
      false,
      false
    );
    expect(yearFallback.primary).toEqual({ kind: "event", label: "2023" });
    expect(yearFallback.secondaryHoverLabel).toMatch(/^Uploaded .*2024/);

    const pubFallback = resolveCompactDates(
      { youtubePublishedAt: "2024-01-05T00:00:00" },
      "event",
      false,
      false
    );
    expect(pubFallback.primary?.kind).toBe("published");
    expect(pubFallback.secondaryHoverLabel).toBeNull();

    const unreleased = resolveCompactDates(
      { eventDate: "2024-12-14T00:00:00", youtubePublishedAt: "2025-02-08T00:00:00" },
      "published",
      false,
      true
    );
    expect(unreleased.primary?.kind).toBe("event");
    expect(unreleased.secondaryHoverLabel).toBeNull();
  });
});

describe("resolveCompactMetadataTags", () => {
  it("omits 1v1 format and judged class for clean default battles", () => {
    expect(
      resolveCompactMetadataTags({ battleFormat: "1v1", battleClass: "judged" })
    ).toEqual({
      isTournament: false,
      tags: [],
    });
  });

  it("emits non-1v1 format and tournament stage (or Tournament fallback)", () => {
    expect(
      resolveCompactMetadataTags({
        battleFormat: "2v2",
        battleClass: "tournament",
        tournamentStage: "Finals",
      })
    ).toEqual({
      isTournament: true,
      tags: [
        { key: "format", label: "2v2", colorClass: "text-neutral-200" },
        { key: "type", label: "Finals", colorClass: "text-purple-400" },
      ],
    });

    expect(
      resolveCompactMetadataTags({ battleClass: "tournament" })
    ).toEqual({
      isTournament: true,
      tags: [{ key: "type", label: "Tournament", colorClass: "text-purple-400" }],
    });
  });

  it("emits colored tags for promo, tryout, and promo_tryout", () => {
    expect(resolveCompactMetadataTags({ battleClass: "promo" }).tags).toEqual([
      { key: "type", label: "Promo", colorClass: "text-indigo-400" },
    ]);
    expect(resolveCompactMetadataTags({ battleClass: "tryout" }).tags).toEqual([
      { key: "type", label: "Tryout", colorClass: "text-slate-400" },
    ]);
    expect(
      resolveCompactMetadataTags({ battleClass: "promo_tryout" }).tags
    ).toEqual([
      { key: "type", label: "Promo Tryout", colorClass: "text-indigo-300" },
    ]);
  });
});

describe("resolveCompactEntityBadges", () => {
  it("normalizes organizers, event, and tournament logos/slugs and deduplicates identical URLs", () => {
    const badges = resolveCompactEntityBadges({
      organizations: [
        {
          id: "org-1",
          name: "FlipTop",
          slug: "fliptop",
          logo: "https://cdn.test/fliptop.png",
        },
      ],
      eventName: "Ahon 15",
      eventSlug: "ahon-15",
      eventLogo: "https://cdn.test/fliptop.png", // duplicate of org logo
      tournamentName: "Isabuhay 2024",
      tournamentSlug: "isabuhay-2024",
      tournamentStage: "Finals",
      tournamentLogo: "https://cdn.test/isabuhay.png",
    });

    expect(badges.orgDisplayLabel).toBe("FlipTop");
    expect(badges.event).toBeNull();
    expect(badges.tournament).toEqual({
      name: "Isabuhay 2024",
      slug: "isabuhay-2024",
      stage: "Finals",
      logo: "https://cdn.test/isabuhay.png",
      label: "Isabuhay 2024 • Finals",
    });
  });

  it("supports legacy single-org fields when organizations array is absent", () => {
    const badges = resolveCompactEntityBadges({
      organizationName: "Sunugan",
      organizationSlug: "sunugan",
      organizationLogo: "https://cdn.test/sunugan.png",
      eventName: "Kalye",
      eventSlug: "kalye",
      eventLogo: null,
      tournamentName: null,
      tournamentLogo: null,
    });

    expect(badges.organizers).toEqual([
      { name: "Sunugan", slug: "sunugan", logo: "https://cdn.test/sunugan.png" },
    ]);
    expect(badges.orgDisplayLabel).toBe("Sunugan");
    expect(badges.event).toBeNull();
    expect(badges.tournament).toBeNull();
  });
});

describe("resolveDenseMetadata", () => {
  it("shows only event date in event mode and event-name-only hover", () => {
    const battle = {
      eventName: "Ahon 15",
      eventCity: "Manila",
      eventDate: "2024-12-14T00:00:00Z",
      youtubePublishedAt: "2025-02-08T10:00:00Z",
      viewCount: 250000,
    };
    const dateInfo = resolveCompactDates(battle, "event", false, false);
    const result = resolveDenseMetadata(battle, {
      metric: "event",
      isUpcoming: false,
      isUnreleased: false,
      dateInfo,
    });

    expect(result.metadataItems).toHaveLength(1);
    expect(result.metadataItems[0]).toMatchObject({
      key: "date",
      dateKind: "event",
    });
    expect(result.hoverItems).toEqual([
      {
        key: "event",
        label: "Ahon 15",
        className: "truncate text-neutral-300",
      },
    ]);
  });

  it("shows only published date in published mode", () => {
    const battle = {
      eventDate: "2024-12-14T00:00:00Z",
      youtubePublishedAt: "2025-02-08T10:00:00Z",
      viewCount: 250000,
    };
    const dateInfo = resolveCompactDates(battle, "published", false, false);
    const result = resolveDenseMetadata(battle, {
      metric: "published",
      isUpcoming: false,
      isUnreleased: false,
      dateInfo,
    });

    expect(result.metadataItems).toHaveLength(1);
    expect(result.metadataItems[0]).toMatchObject({
      key: "date",
      dateKind: "published",
    });
    expect(result.hoverItems).toEqual([]);
  });

  it("shows views + sm+ year in views mode and falls back to date when views are 0", () => {
    const withViews = {
      eventName: "Ahon 15",
      eventDate: "2024-12-14T00:00:00Z",
      viewCount: 5300000,
    };
    const viewsResult = resolveDenseMetadata(withViews, {
      metric: "views",
      isUpcoming: false,
      isUnreleased: false,
      dateInfo: resolveCompactDates(withViews, "event", false, false),
    });

    expect(viewsResult.metadataItems).toEqual([
      {
        key: "views",
        label: "5.3M views",
        className: "shrink-0 text-neutral-400",
      },
      {
        key: "year",
        label: "2024",
        desktopOnly: true,
        className: "hidden sm:inline shrink-0 text-neutral-500",
      },
    ]);

    const zeroViews = {
      eventDate: "2024-12-14T00:00:00Z",
      viewCount: 0,
    };
    const fallbackResult = resolveDenseMetadata(zeroViews, {
      metric: "views",
      isUpcoming: false,
      isUnreleased: false,
      dateInfo: resolveCompactDates(zeroViews, "event", false, false),
    });
    expect(fallbackResult.metadataItems).toHaveLength(1);
    expect(fallbackResult.metadataItems[0]).toMatchObject({
      key: "date",
      dateKind: "event",
    });
  });

  it("shows status + sm+-only date for upcoming and unreleased battles", () => {
    const upcomingBattle = { eventDate: "2099-12-24T00:00:00Z" };
    const upcoming = resolveDenseMetadata(upcomingBattle, {
      metric: "event",
      isUpcoming: true,
      isUnreleased: true,
      dateInfo: resolveCompactDates(upcomingBattle, "event", true, true),
    });
    expect(upcoming.metadataItems.map((i) => i.key)).toEqual(["status", "date"]);
    expect(upcoming.metadataItems[0].label).toBe("Upcoming");
    expect(upcoming.metadataItems[1].desktopOnly).toBe(true);

    const unreleasedBattle = { eventDate: "2024-05-01T00:00:00Z" };
    const unreleased = resolveDenseMetadata(unreleasedBattle, {
      metric: "views",
      isUpcoming: false,
      isUnreleased: true,
      dateInfo: resolveCompactDates(unreleasedBattle, "event", false, true),
    });
    expect(unreleased.metadataItems.map((i) => i.key)).toEqual([
      "status",
      "date",
    ]);
    expect(unreleased.metadataItems[0].label).toBe("Unreleased");
    expect(unreleased.metadataItems[1].desktopOnly).toBe(true);
  });
});

describe("BattleCardCompact", () => {
  const baseParticipants = [
    { teamSide: "A", emceeName: "GL", label: "a" },
    { teamSide: "B", emceeName: "Vitrum", label: "b" },
  ];

  it("keeps the thumbnail unobstructed, renders inline format & stage prefixes, purple tournament border, and underneath Pulso tooltips", () => {
    const { container } = render(
      <BattleCardCompact
        battle={{
          id: "b-1",
          slug: "gl-vs-vitrum",
          title: "GL vs Vitrum",
          battleFormat: "2v2",
          youtubeId: "abc123",
          thumbnailUrl: "https://img.youtube.com/vi/abc123/hqdefault.jpg",
          viewCount: 250000,
          eventDate: "2024-12-14T00:00:00",
          youtubePublishedAt: "2025-02-08T10:00:00",
          battleClass: "tournament",
          organizations: [
            {
              id: "org-1",
              name: "FlipTop",
              slug: "fliptop",
              logo: "https://cdn.test/fliptop.png",
            },
          ],
          eventName: "Ahon 15",
          eventCity: "Manila",
          eventSlug: "ahon-15",
          eventLogo: "https://cdn.test/ahon15.png",
          tournamentName: "Isabuhay 2024",
          tournamentSlug: "isabuhay-2024",
          tournamentStage: "Finals",
          tournamentLogo: "https://cdn.test/isabuhay.png",
          participants: baseParticipants,
        }}
        participantsWithLabels={baseParticipants}
      />
    );

    // No nested <a> inside <a> and no top-right floating badge boxes
    expect(container.querySelectorAll("a a")).toHaveLength(0);
    expect(screen.queryByTestId("compact-top-badges")).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("compact-battle-class-badge")
    ).not.toBeInTheDocument();

    // Tournament battle keeps purple border
    const article = container.querySelector("article")!;
    expect(article.className).toContain("border-purple-500/40");
    expect(article.className).toContain("hover:border-purple-400/80");

    // Thumbnail uses exact hqdefault 16:9 crop & responsive sizes
    const thumbImg = screen.getByAltText("GL vs Vitrum");
    expect(thumbImg.className).toContain("scale-[1.34]");
    expect(thumbImg).toHaveAttribute(
      "sizes",
      "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
    );

    // Inline metadata tokens appear in order: 2v2 -> Finals -> 250.0K views -> Event Date (default context)
    const metadataRow = screen.getByTestId("compact-metadata-row");
    expect(within(metadataRow).getByText("2v2")).toBeInTheDocument();
    const stageEl = within(metadataRow).getByText("Finals");
    expect(stageEl.className).toContain("text-purple-400");
    expect(within(metadataRow).getByText("250.0K views")).toBeInTheDocument();

    const primaryDate = screen.getByTestId("compact-primary-date");
    expect(primaryDate).toHaveAttribute("data-date-kind", "event");
    expect(primaryDate.textContent).toContain("2024");

    // Hover line shows Event + Uploaded secondary date
    const hoverRow = screen.getByTestId("compact-hover-event");
    expect(hoverRow.textContent).toContain("Ahon 15");
    expect(hoverRow.textContent).toMatch(/Uploaded .*2025/);

    // Entity icons order, links, underneath Pulso tooltips, and no borders/zoom
    const iconGroup = screen.getByTestId("compact-entity-icons");
    const testIds = Array.from(iconGroup.children).map((el) =>
      el.getAttribute("data-testid")
    );
    expect(testIds).toEqual([
      "compact-league-icon",
      "compact-event-icon",
      "compact-tournament-icon",
    ]);

    const leagueLink = within(
      screen.getByTestId("compact-league-icon")
    ).getByRole("link", { name: "FlipTop" });
    expect(leagueLink).toHaveAttribute("href", "/league/fliptop");
    expect(leagueLink.className).toContain("w-8 h-8 sm:w-9 sm:h-9");
    expect(leagueLink.className).not.toMatch(/\bborder\b/);
    expect(leagueLink.innerHTML).not.toContain("scale-105");
    expect(within(leagueLink).getByAltText("FlipTop")).toHaveAttribute(
      "sizes",
      "36px"
    );

    const leagueTooltip = within(leagueLink).getByRole("tooltip");
    expect(leagueTooltip).toHaveTextContent("FlipTop");
    expect(leagueTooltip.className).toContain("top-full");
    const caret = within(leagueTooltip).getByTestId("compact-tooltip-caret");
    expect(caret.style.top).toBe("-5.5px");
    expect(caret.style.borderTopWidth).toBe("1px");
    expect(caret.style.borderLeftWidth).toBe("1px");
  });

  it("applies scale-100 for custom covers and renders inline Promo Tryout prefix with neutral border", () => {
    const { container } = render(
      <BattleCardCompact
        useCoverImage
        battle={{
          id: "b-cover",
          slug: "promo-tryout-battle",
          title: "Emcee A vs Emcee B",
          battleFormat: "1v1",
          youtubeId: "xyz789",
          thumbnailUrl: "https://img.youtube.com/vi/xyz789/hqdefault.jpg",
          coverImageUrl: "https://cdn.test/custom-cover.jpg",
          viewCount: 5000,
          eventDate: "2024-06-01T00:00:00",
          battleClass: "promo_tryout",
          organizations: [
            {
              id: "org-1",
              name: "FlipTop",
              slug: "fliptop",
              logo: "https://cdn.test/fliptop.png",
            },
          ],
          participants: baseParticipants,
        }}
        participantsWithLabels={baseParticipants}
      />
    );

    const thumbImg = screen.getByAltText("Emcee A vs Emcee B");
    expect(thumbImg).toHaveAttribute("src", "https://cdn.test/custom-cover.jpg");
    expect(thumbImg.className).toContain("scale-100");

    const article = container.querySelector("article")!;
    expect(article.className).toContain("border-neutral-900");
    expect(article.className).not.toContain("border-purple-500/40");

    const metadataRow = screen.getByTestId("compact-metadata-row");
    expect(within(metadataRow).getByText("Promo Tryout").className).toContain(
      "text-indigo-300"
    );
    expect(screen.queryByTestId("compact-hover-event")).not.toBeInTheDocument();
  });

  it("uses smart minimal metadata, lighter gradient, event-only hover, and primary league icon only in dense mode", () => {
    const { container } = render(
      <BattleCardCompact
        dense
        battle={{
          id: "b-dense",
          slug: "dense-battle",
          title: "GL vs Vitrum",
          battleFormat: "2v2",
          youtubeId: "abc123",
          thumbnailUrl: "https://img.youtube.com/vi/abc123/hqdefault.jpg",
          viewCount: 250000,
          eventDate: "2024-12-14T00:00:00Z",
          youtubePublishedAt: "2025-02-08T10:00:00Z",
          battleClass: "tournament",
          organizations: [
            {
              id: "org-1",
              name: "FlipTop",
              slug: "fliptop",
              logo: "https://cdn.test/fliptop.png",
            },
            {
              id: "org-2",
              name: "PSP",
              slug: "psp",
              logo: "https://cdn.test/psp.png",
            },
          ],
          eventName: "Ahon 15",
          eventCity: "Manila",
          eventSlug: "ahon-15",
          eventLogo: "https://cdn.test/ahon15.png",
          tournamentName: "Isabuhay 2024",
          tournamentSlug: "isabuhay-2024",
          tournamentStage: "Finals",
          tournamentLogo: "https://cdn.test/isabuhay.png",
          participants: baseParticipants,
        }}
        participantsWithLabels={baseParticipants}
      />
    );

    expect(screen.getByAltText("GL vs Vitrum")).toHaveAttribute(
      "sizes",
      "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
    );

    // Tournament purple border stays, bottom gradient is lighter/shorter in dense mode
    const article = container.querySelector("article")!;
    expect(article.className).toContain("border-purple-500/40");
    expect(screen.getByTestId("compact-bottom-gradient").className).toContain(
      "h-1/2"
    );

    const bottomBar = screen.getByTestId("compact-bottom-bar");
    expect(bottomBar.className).toContain("bottom-2 left-2 right-2");

    // Dense mode drops inline exception tags and shows only primary event date at rest
    const metadataRow = screen.getByTestId("compact-metadata-row");
    expect(within(metadataRow).queryByText("2v2")).not.toBeInTheDocument();
    expect(within(metadataRow).queryByText("Finals")).not.toBeInTheDocument();
    expect(
      within(metadataRow).queryByText("250.0K views")
    ).not.toBeInTheDocument();
    const primaryDate = screen.getByTestId("compact-primary-date");
    expect(primaryDate).toHaveAttribute("data-date-kind", "event");
    expect(primaryDate.textContent).toContain("2024");

    // Hover row shows event name only (no Uploaded secondary date or city)
    const hoverRow = screen.getByTestId("compact-hover-event");
    expect(hoverRow.textContent).toBe("Ahon 15");

    const leagueGroup = screen.getByTestId("compact-league-icon");
    const denseLeagueLink = within(leagueGroup).getByRole("link", {
      name: "FlipTop",
    });
    expect(denseLeagueLink.className).toContain("w-6 h-6 sm:w-7 sm:h-7");
    expect(
      within(denseLeagueLink).getByTestId("compact-tooltip-caret").className
    ).toContain("right-[7px] sm:right-[9px]");
    expect(
      within(leagueGroup).queryByRole("link", { name: "PSP" })
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId("compact-event-icon")).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("compact-tournament-icon")
    ).not.toBeInTheDocument();
  });

  it("renders views + sm+ year in dense mode when denseMetric='views'", () => {
    render(
      <BattleCardCompact
        dense
        denseMetric="views"
        battle={{
          id: "b-dense-views",
          slug: "dense-views-battle",
          title: "GL vs Vitrum",
          youtubeId: "abc123",
          thumbnailUrl: "https://img.youtube.com/vi/abc123/hqdefault.jpg",
          viewCount: 5300000,
          eventDate: "2024-12-14T00:00:00Z",
          eventName: "Ahon 15",
          participants: baseParticipants,
        }}
        participantsWithLabels={baseParticipants}
      />
    );

    const metadataRow = screen.getByTestId("compact-metadata-row");
    expect(within(metadataRow).getByText("5.3M views")).toBeInTheDocument();
    expect(within(metadataRow).getByText("2024").className).toContain(
      "hidden sm:inline"
    );
    expect(
      screen.queryByTestId("compact-primary-date")
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("compact-hover-event").textContent).toBe(
      "Ahon 15"
    );
  });

  it("defaults denseMetric to dateContext='published' when denseMetric is omitted", () => {
    render(
      <BattleCardCompact
        dense
        dateContext="published"
        battle={{
          id: "b-dense-pub",
          slug: "dense-pub-battle",
          title: "GL vs Vitrum",
          youtubeId: "abc123",
          thumbnailUrl: "https://img.youtube.com/vi/abc123/hqdefault.jpg",
          viewCount: 150000,
          eventDate: "2024-12-14T00:00:00Z",
          youtubePublishedAt: "2025-02-08T10:00:00Z",
          participants: baseParticipants,
        }}
        participantsWithLabels={baseParticipants}
      />
    );

    const primaryDate = screen.getByTestId("compact-primary-date");
    expect(primaryDate).toHaveAttribute("data-date-kind", "published");
    expect(primaryDate.textContent).toContain("2025");
    expect(screen.queryByTestId("compact-hover-event")).not.toBeInTheDocument();
  });

  it("shows published date at rest and Held event date on hover when dateContext='published'", () => {
    render(
      <BattleCardCompact
        dateContext="published"
        battle={{
          id: "b-pub",
          slug: "published-sort-battle",
          title: "GL vs Vitrum",
          battleFormat: "1v1",
          battleClass: "judged",
          youtubeId: "abc123",
          thumbnailUrl: "https://img.youtube.com/vi/abc123/hqdefault.jpg",
          viewCount: 150000,
          eventName: "Ahon 15",
          eventCity: "Manila",
          eventDate: "2024-12-14T00:00:00",
          youtubePublishedAt: "2025-02-08T10:00:00",
          participants: baseParticipants,
        }}
        participantsWithLabels={baseParticipants}
      />
    );

    const primaryDate = screen.getByTestId("compact-primary-date");
    expect(primaryDate).toHaveAttribute("data-date-kind", "published");
    expect(primaryDate.textContent).toContain("2025");

    const hoverRow = screen.getByTestId("compact-hover-event");
    expect(hoverRow.textContent).toContain("Ahon 15");
    expect(hoverRow.textContent).toMatch(/Held .*2024/);
  });

  it("renders clean unreleased metadata without judged prefix and non-link fallback when slug is missing", () => {
    render(
      <BattleCardCompact
        battle={{
          id: "b-3",
          slug: "unreleased-battle",
          title: "Emcee A vs Emcee B",
          youtubeId: null,
          eventDate: "2024-01-10T00:00:00",
          battleClass: "judged",
          organizationName: "Motus",
          organizationLogo: null,
          participants: baseParticipants,
        }}
        participantsWithLabels={baseParticipants}
      />
    );

    const leagueGroup = screen.getByTestId("compact-league-icon");
    expect(within(leagueGroup).queryByRole("link")).not.toBeInTheDocument();
    expect(within(leagueGroup).getByText("M")).toBeInTheDocument();

    const metadataRow = screen.getByTestId("compact-metadata-row");
    expect(within(metadataRow).getByText("Unreleased")).toBeInTheDocument();
    expect(within(metadataRow).queryByText("Judged")).not.toBeInTheDocument();
  });
});
