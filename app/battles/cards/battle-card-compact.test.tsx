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
  resolveCompactEntityBadges,
  resolveCompactTopBadges,
} from "./battle-card-compact";

describe("resolveCompactTopBadges", () => {
  it("hides 1v1 format and formats non-1v1 match formats", () => {
    expect(resolveCompactTopBadges({ battleFormat: "1v1" }).formatLabel).toBeNull();
    expect(resolveCompactTopBadges({ battleFormat: "2v2" }).formatLabel).toBe("2v2");
    expect(resolveCompactTopBadges({ battleFormat: "1v1_noshow" }).formatLabel).toBe(
      "1v1 (No-Show)"
    );
    expect(resolveCompactTopBadges({ battleFormat: "royal_rumble" }).formatLabel).toBe(
      "Royal Rumble"
    );
  });

  it("handles tournament stages and promo_tryout explicitly", () => {
    expect(
      resolveCompactTopBadges({
        battleClass: "tournament",
        tournamentStage: "Finals",
      })
    ).toEqual({
      formatLabel: null,
      classType: "tournament",
      classLabel: "Tournament",
      stageLabel: "Finals",
    });

    expect(
      resolveCompactTopBadges({ battleClass: "promo_tryout" })
    ).toEqual({
      formatLabel: null,
      classType: "promo_tryout",
      classLabel: "Promo Tryout",
      stageLabel: null,
    });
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

  it("renders top-right format & tournament stage pills, instant CSS tooltips, exact hqdefault crop, hover event context, and borderless entity links", () => {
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
          youtubePublishedAt: "2025-01-01T10:00:00",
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

    // No nested <a> inside <a>
    expect(container.querySelectorAll("a a")).toHaveLength(0);

    // Thumbnail uses exact hqdefault 16:9 crop & responsive sizes
    const thumbImg = screen.getByAltText("GL vs Vitrum");
    expect(thumbImg.className).toContain("scale-[1.34]");
    expect(thumbImg).toHaveAttribute(
      "sizes",
      "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
    );

    // Top-right format & tournament stage pills share exact height and align with right-2.5 edge
    const topBadges = screen.getByTestId("compact-top-badges");
    expect(topBadges.className).toContain("top-2.5");
    expect(topBadges.className).toContain("right-2.5");

    const formatBadge = screen.getByTestId("compact-format-badge");
    expect(formatBadge).toHaveTextContent("2v2");
    expect(formatBadge.className).toContain("h-[22px]");

    const classBadge = screen.getByTestId("compact-battle-class-badge");
    expect(classBadge).toHaveTextContent("Finals");
    expect(classBadge.className).toContain("h-[22px]");
    expect(classBadge).toHaveAttribute("title", "Tournament • Finals");

    // Hover event cross-fade layer
    expect(screen.getByTestId("compact-hover-event")).toHaveTextContent(
      "Ahon 15 • Manila"
    );

    // Entity icons order, links, instant CSS tooltips, and no borders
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
    expect(leagueLink).not.toHaveAttribute("title");
    expect(leagueLink.className).toContain("w-8 h-8 sm:w-9 sm:h-9");
    expect(leagueLink.className).not.toMatch(/\bborder\b/);
    expect(leagueLink.innerHTML).not.toContain("scale-105");
    expect(within(leagueLink).getByAltText("FlipTop")).toHaveAttribute("sizes", "36px");

    const leagueTooltip = within(leagueLink).getByRole("tooltip");
    expect(leagueTooltip).toHaveTextContent("FlipTop");
    expect(leagueTooltip.className).toContain("top-full");
    expect(leagueTooltip.style.filter).toContain("drop-shadow");
    expect(leagueTooltip.innerHTML).toContain("bg-neutral-800");
    expect(leagueTooltip.innerHTML).toContain("border-neutral-700");
    const caret = within(leagueTooltip).getByTestId("compact-tooltip-caret");
    expect(caret.style.top).toBe("-5.5px");
    expect(caret.style.borderTopWidth).toBe("1px");
    expect(caret.style.borderLeftWidth).toBe("1px");

    const eventLink = screen.getByTestId("compact-event-icon");
    expect(eventLink).toHaveAttribute("href", "/event/ahon-15");
    expect(eventLink.className).toContain("w-8 h-8 sm:w-9 sm:h-9");
    expect(eventLink.innerHTML).not.toContain("scale-105");
    expect(within(eventLink).getByRole("tooltip")).toHaveTextContent("Ahon 15");

    const tournamentLink = screen.getByTestId("compact-tournament-icon");
    expect(tournamentLink).toHaveAttribute("href", "/tournament/isabuhay-2024");
    expect(tournamentLink.className).toContain("w-8 h-8 sm:w-9 sm:h-9");
    expect(tournamentLink.innerHTML).not.toContain("scale-105");
    expect(within(tournamentLink).getByRole("tooltip")).toHaveTextContent(
      "Isabuhay 2024 • Finals"
    );

    const bottomBar = screen.getByTestId("compact-bottom-bar");
    expect(bottomBar.className).toContain("items-center");
    expect(bottomBar.className).toContain("bottom-2.5");
  });

  it("applies scale-100 for custom cover images and handles promo_tryout badge properly", () => {
    render(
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
            { id: "org-1", name: "FlipTop", slug: "fliptop", logo: "https://cdn.test/fliptop.png" },
          ],
          participants: baseParticipants,
        }}
        participantsWithLabels={baseParticipants}
      />
    );

    const thumbImg = screen.getByAltText("Emcee A vs Emcee B");
    expect(thumbImg).toHaveAttribute("src", "https://cdn.test/custom-cover.jpg");
    expect(thumbImg.className).toContain("scale-100");
    expect(thumbImg.className).not.toContain("scale-[1.34]");

    expect(screen.queryByTestId("compact-format-badge")).not.toBeInTheDocument();
    const classBadge = screen.getByTestId("compact-battle-class-badge");
    expect(classBadge).toHaveAttribute("title", "Promo Tryout");
    expect(classBadge.className).toContain("text-amber-300");

    // No eventName -> no hover event cross-fade layer
    expect(screen.queryByTestId("compact-hover-event")).not.toBeInTheDocument();
  });

  it("caps icons to primary league and omits format/stage pills & hover event in dense mode", () => {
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
          youtubePublishedAt: "2025-01-01T10:00:00",
          battleClass: "tournament",
          organizations: [
            { id: "org-1", name: "FlipTop", slug: "fliptop", logo: "https://cdn.test/fliptop.png" },
            { id: "org-2", name: "PSP", slug: "psp", logo: "https://cdn.test/psp.png" },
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
    expect(screen.queryByTestId("compact-format-badge")).not.toBeInTheDocument();
    expect(screen.getByTestId("compact-battle-class-badge")).not.toHaveTextContent(
      "Finals"
    );
    expect(screen.queryByTestId("compact-hover-event")).not.toBeInTheDocument();

    const leagueGroup = screen.getByTestId("compact-league-icon");
    const denseLeagueLink = within(leagueGroup).getByRole("link", { name: "FlipTop" });
    expect(denseLeagueLink).toBeInTheDocument();
    expect(denseLeagueLink.className).toContain("w-7 h-7");
    expect(within(leagueGroup).queryByRole("link", { name: "PSP" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("compact-event-icon")).not.toBeInTheDocument();
    expect(screen.queryByTestId("compact-tournament-icon")).not.toBeInTheDocument();
  });

  it("renders non-link fallback when slug is missing and preserves unreleased metadata", () => {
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
    expect(screen.getByText("Unreleased")).toBeInTheDocument();
  });
});
