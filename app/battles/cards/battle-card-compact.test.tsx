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
      { key: "type", label: "Promo", colorClass: "text-violet-400" },
    ]);
    expect(resolveCompactMetadataTags({ battleClass: "tryout" }).tags).toEqual([
      { key: "type", label: "Tryout", colorClass: "text-amber-400" },
    ]);
    expect(
      resolveCompactMetadataTags({ battleClass: "promo_tryout" }).tags
    ).toEqual([
      { key: "type", label: "Promo Tryout", colorClass: "text-amber-300" },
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
      "text-amber-300"
    );
    expect(screen.queryByTestId("compact-hover-event")).not.toBeInTheDocument();
  });

  it("omits inline exception prefixes, hover event, and secondary icons in dense mode", () => {
    render(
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

    expect(screen.getByAltText("GL vs Vitrum")).toHaveAttribute("sizes", "50vw");
    const metadataRow = screen.getByTestId("compact-metadata-row");
    expect(within(metadataRow).queryByText("2v2")).not.toBeInTheDocument();
    expect(within(metadataRow).queryByText("Finals")).not.toBeInTheDocument();
    expect(within(metadataRow).getByText("250.0K views")).toBeInTheDocument();
    expect(screen.queryByTestId("compact-hover-event")).not.toBeInTheDocument();

    const leagueGroup = screen.getByTestId("compact-league-icon");
    const denseLeagueLink = within(leagueGroup).getByRole("link", {
      name: "FlipTop",
    });
    expect(denseLeagueLink.className).toContain("w-7 h-7");
    expect(
      within(leagueGroup).queryByRole("link", { name: "PSP" })
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId("compact-event-icon")).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("compact-tournament-icon")
    ).not.toBeInTheDocument();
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
