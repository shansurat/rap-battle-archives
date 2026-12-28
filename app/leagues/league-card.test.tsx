import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { ArchivePosterTooltipProvider } from "@/components/archive";
import type { MappedLeague } from "./data";
import { LeagueCardCompact } from "./league-card-compact";
import { LeagueCardGrid } from "./league-card-grid";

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

const baseLeague: MappedLeague = {
  id: "l-fliptop",
  name: "FlipTop Battle League",
  slug: "fliptop",
  aliases: ["FlipTop", "FBL"],
  founder: "Anygma",
  country: "Philippines",
  yearEstablished: 2010,
  organizationType: "league",
  operatingStatus: "active",
  createdAtMs: 1_700_000_000_000,
  logoUrl: "https://cdn.test/fliptop.png",
  logoAlt: "FlipTop Logo",
  battlesCount: 1240,
  eventsCount: 142,
  tournamentsCount: 14,
  divisionsCount: 5,
  totalViews: 2_400_000_000,
  subscriberCount: 8_200_000,
  channelViewCount: 2_800_000_000,
  searchIndex:
    "fliptop battle league fliptop fbl anygma philippines 2010 league active",
};

describe("LeagueCardCompact", () => {
  it("renders horizontal split card with inset square logo, blurred backdrop, origin/founder hover cross-fade, and sort-aware stats without emojis", () => {
    const { container } = render(
      <LeagueCardCompact league={baseLeague} sortBy="battles" />
    );

    const cardLink = screen.getByRole("link", {
      name: /FlipTop Battle League/i,
    });
    expect(cardLink).toHaveAttribute("href", "/league/fliptop");

    expect(screen.getByTestId("league-compact-card")).toBeInTheDocument();
    expect(screen.getByTestId("league-compact-backdrop")).toBeInTheDocument();

    // Active leagues stay uncluttered (no status badge)
    expect(screen.queryByTestId("league-status-badge")).not.toBeInTheDocument();

    // Identity row prioritizes Est. year + founder at rest (not country), revealing country + aliases on hover
    const originRest = screen.getByTestId("league-origin-rest");
    expect(originRest.textContent).toContain("Est. 2010");
    expect(originRest.textContent).toContain("Founded by Anygma");
    expect(originRest.textContent).not.toContain("Philippines");

    const hoverIdentity = screen.getByTestId("league-hover-identity");
    expect(hoverIdentity.textContent).toContain("Philippines");
    expect(hoverIdentity.textContent).toContain("AKA FlipTop, FBL");

    // Default rest stats show battles & events; hover stats round billions (2.4B) + subs + tournaments
    const restStats = screen.getByTestId("league-metadata-row");
    expect(restStats.textContent).toContain("1,240 battles");
    expect(restStats.textContent).toContain("142 events");

    const hoverStats = screen.getByTestId("league-hover-stats");
    expect(hoverStats.textContent).toContain("2.4B views");
    expect(hoverStats.textContent).toContain("8.2M subs");
    expect(hoverStats.textContent).toContain("14");

    // Adaptive logo fit switches to contain for wide wordmarks
    const logoFrame = screen.getByTestId("league-compact-logo-frame");
    expect(logoFrame).toHaveAttribute("data-fit-mode", "cover");
    const logoImg = screen.getByAltText("FlipTop Logo") as HTMLImageElement;
    Object.defineProperty(logoImg, "naturalWidth", {
      configurable: true,
      value: 1200,
    });
    Object.defineProperty(logoImg, "naturalHeight", {
      configurable: true,
      value: 400,
    });
    fireEvent.load(logoImg);
    expect(logoFrame).toHaveAttribute("data-fit-mode", "contain");

    // Strictly zero emoji characters anywhere in card output
    expect(container.textContent).not.toMatch(/[\p{Emoji_Presentation}]/u);
  });

  it("adapts rest stats to views and subscribers sorts and displays non-active status badge & monogram fallback", () => {
    const { rerender } = render(
      <LeagueCardCompact league={baseLeague} sortBy="subscribers" />
    );
    expect(screen.getByTestId("league-metadata-row").textContent).toContain(
      "8.2M subs"
    );

    const inactiveLogoless: MappedLeague = {
      ...baseLeague,
      id: "l-inactive",
      name: "Sunugan",
      slug: "sunugan",
      founder: null,
      aliases: ["SNG"],
      organizationType: "media_production",
      operatingStatus: "hiatus",
      logoUrl: null,
      battlesCount: 0,
      eventsCount: 0,
      tournamentsCount: 0,
      totalViews: 0,
      subscriberCount: 0,
    };

    rerender(<LeagueCardCompact league={inactiveLogoless} sortBy="battles" />);

    expect(screen.getByTestId("league-status-badge").textContent).toBe(
      "Hiatus"
    );
    expect(screen.getByTestId("league-logo-fallback").textContent).toBe("S");
    expect(screen.getByTestId("league-origin-rest").textContent).toContain(
      "Est. 2010"
    );
    expect(screen.getByTestId("league-origin-rest").textContent).toContain(
      "Media Production"
    );
    expect(screen.getByTestId("league-hover-identity").textContent).toContain(
      "Philippines"
    );
    expect(screen.getByTestId("league-hover-identity").textContent).toContain(
      "AKA SNG"
    );
    expect(screen.getByTestId("league-metadata-row").textContent).toContain(
      "Media Production"
    );
  });
});

describe("LeagueCardGrid", () => {
  it("renders clean square logo tile with adaptive fit and logoless typographic fallback", () => {
    const { rerender } = render(
      <ArchivePosterTooltipProvider>
        <LeagueCardGrid league={baseLeague} />
      </ArchivePosterTooltipProvider>
    );

    const frame = screen.getByTestId("league-grid-frame");
    expect(frame).toHaveAttribute("href", "/league/fliptop");
    expect(frame).toHaveAttribute("data-fit-mode", "cover");

    const logoImg = screen.getByAltText("FlipTop Logo") as HTMLImageElement;
    Object.defineProperty(logoImg, "naturalWidth", {
      configurable: true,
      value: 1000,
    });
    Object.defineProperty(logoImg, "naturalHeight", {
      configurable: true,
      value: 350,
    });
    fireEvent.load(logoImg);
    expect(frame).toHaveAttribute("data-fit-mode", "contain");
    expect(screen.getByTestId("league-grid-backdrop")).toBeInTheDocument();

    rerender(
      <ArchivePosterTooltipProvider>
        <LeagueCardGrid league={{ ...baseLeague, logoUrl: null }} />
      </ArchivePosterTooltipProvider>
    );

    const fallback = screen.getByTestId("league-grid-fallback");
    expect(fallback.textContent).toContain("FlipTop Battle League");
    expect(fallback.textContent).toContain("Est. 2010");
    expect(fallback.textContent).not.toContain("Philippines");
  });
});
