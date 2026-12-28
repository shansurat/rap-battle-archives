import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { MappedTournament } from "./data";
import { TournamentCardCompact } from "./tournament-card-compact";
import { TournamentCardPoster } from "./tournament-card-poster";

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

const CURRENT_YEAR = 2026;

const baseTournament: MappedTournament = {
  id: "t-1",
  name: "Isabuhay 2024",
  slug: "isabuhay-2024",
  yearInt: 2024,
  posterUrl: "https://cdn.test/isabuhay-2024.jpg",
  posterAlt: "Isabuhay 2024",
  posters: [
    {
      url: "https://cdn.test/isabuhay-2024.jpg",
      alt: "Isabuhay 2024",
      caption: "Isabuhay 2024",
      credit: "FlipTop",
      isMain: true,
    },
  ],
  logoUrl: "https://cdn.test/isabuhay-logo.png",
  logoAlt: "Isabuhay 2024 Logo",
  organizationId: "org-1",
  organizationName: "FlipTop",
  organizationSlug: "fliptop",
  organizationLogo: "https://cdn.test/fliptop-logo.png",
  seriesId: "s-isabuhay",
  seriesName: "Isabuhay",
  seriesSlug: "isabuhay",
  champions: [{ id: "em-1", stageName: "GL", slug: "gl" }],
  championNames: "GL",
  runnerUps: [{ id: "em-2", stageName: "Vitrum", slug: "vitrum" }],
  runnerUpNames: "Vitrum",
  isCompleted: true,
  battlesCount: 15,
  uploadedBattlesCount: 12,
  totalViews: 28400000,
  searchIndex: "isabuhay 2024 fliptop isabuhay gl vitrum",
};

describe("TournamentCardCompact", () => {
  it("renders stacked 2:1 banner card with tight 2-row matte dark footer, views/upload/runner-up on desktop hover, adaptive banner fit, and league link", () => {
    render(
      <TournamentCardCompact
        tournament={baseTournament}
        currentYear={CURRENT_YEAR}
      />
    );

    const cardLink = screen.getByRole("link", { name: "Isabuhay 2024" });
    expect(cardLink).toHaveAttribute("href", "/tournament/isabuhay-2024");

    const card = screen.getByTestId("tournament-compact-card");
    expect(card.className).toContain("flex-col");
    expect(card.className).not.toContain("overflow-hidden");

    // Top 2:1 unobstructed banner starts in full-bleed cover mode
    const media = screen.getByTestId("tournament-compact-media");
    expect(media.className).toContain("aspect-[2/1]");

    const posterFrame = screen.getByTestId("tournament-compact-poster-frame");
    expect(posterFrame).toHaveAttribute("data-fit-mode", "cover");

    const posterImg = screen.getByAltText("Isabuhay 2024") as HTMLImageElement;
    expect(posterImg).toHaveAttribute(
      "src",
      "https://cdn.test/isabuhay-2024.jpg"
    );

    // 2000x1000 (exact 2:1 bracket) stays in cover mode without ambient bars
    Object.defineProperty(posterImg, "naturalWidth", {
      value: 2000,
      configurable: true,
    });
    Object.defineProperty(posterImg, "naturalHeight", {
      value: 1000,
      configurable: true,
    });
    fireEvent.load(posterImg);
    expect(
      screen.getByTestId("tournament-compact-poster-frame")
    ).toHaveAttribute("data-fit-mode", "cover");
    expect(
      screen.queryByTestId("tournament-banner-backdrop")
    ).not.toBeInTheDocument();

    // 1:1 square narrower poster switches to narrow mode with horizontal blurred backdrop
    Object.defineProperty(posterImg, "naturalWidth", {
      value: 1000,
      configurable: true,
    });
    Object.defineProperty(posterImg, "naturalHeight", {
      value: 1000,
      configurable: true,
    });
    fireEvent.load(posterImg);
    expect(
      screen.getByTestId("tournament-compact-poster-frame")
    ).toHaveAttribute("data-fit-mode", "narrow");
    expect(screen.getByTestId("tournament-banner-backdrop")).toBeInTheDocument();
    expect(
      screen.getByTestId("tournament-banner-vignette").className
    ).toContain("bg-gradient-to-r");

    // Ultra-wide panorama switches to ultra-wide mode with vertical blurred backdrop
    const narrowImg = screen.getByAltText("Isabuhay 2024") as HTMLImageElement;
    Object.defineProperty(narrowImg, "naturalWidth", {
      value: 2500,
      configurable: true,
    });
    Object.defineProperty(narrowImg, "naturalHeight", {
      value: 1000,
      configurable: true,
    });
    fireEvent.load(narrowImg);
    expect(
      screen.getByTestId("tournament-compact-poster-frame")
    ).toHaveAttribute("data-fit-mode", "ultra-wide");
    expect(
      screen.getByTestId("tournament-banner-vignette").className
    ).toContain("bg-gradient-to-b");

    // Footer is clean solid dark plaque (no blurred backdrop behind footer text)
    expect(
      screen.queryByTestId("tournament-compact-backdrop")
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("tournament-compact-body").className).toContain(
      "items-center"
    );

    // Row 2 Rest: Year + Champion (views kept on hover by default)
    const restRow = screen.getByTestId("tournament-metadata-row");
    expect(restRow.textContent).toContain("2024");
    expect(restRow.textContent).toContain("GL");
    expect(restRow.textContent).not.toContain("28.4M views");
    expect(screen.getByTestId("tournament-champion-name").textContent).toBe(
      "GL"
    );

    // Row 2 Hover: Views + Upload Progress + Runner-Up
    const hoverRow = screen.getByTestId("tournament-hover-stats");
    expect(hoverRow.textContent).toContain("28.4M views");
    expect(hoverRow.textContent).toContain("12/15 uploaded");
    expect(screen.getByTestId("tournament-hover-runner-up").textContent).toBe(
      "2nd Vitrum"
    );

    // League icon links to /league/fliptop with underneath tooltip
    const leagueLink = screen.getByRole("link", { name: "FlipTop" });
    expect(leagueLink).toHaveAttribute("href", "/league/fliptop");
    expect(
      screen.getAllByTestId("tournament-tooltip-caret").length
    ).toBeGreaterThan(0);
  });

  it("promotes views or battles to rest row when explicitly sorting by views or battles", () => {
    const { rerender } = render(
      <TournamentCardCompact
        tournament={baseTournament}
        metric="views"
        currentYear={CURRENT_YEAR}
      />
    );

    const viewsRest = screen.getByTestId("tournament-metadata-row");
    expect(viewsRest.textContent).toContain("28.4M views");
    expect(viewsRest.textContent).toContain("GL");
    const viewsHover = screen.getByTestId("tournament-hover-stats");
    expect(viewsHover.textContent).toContain("2024");
    expect(viewsHover.textContent).toContain("12/15 uploaded");

    rerender(
      <TournamentCardCompact
        tournament={baseTournament}
        metric="battles"
        currentYear={CURRENT_YEAR}
      />
    );

    const battlesRest = screen.getByTestId("tournament-metadata-row");
    expect(battlesRest.textContent).toContain("15 battles");
    expect(battlesRest.textContent).toContain("GL");
    expect(screen.getByTestId("tournament-hover-stats").textContent).toContain(
      "28.4M views"
    );
  });

  it("renders 2v2 duo champions cleanly and switches banner to centered tournament logo when useTournamentLogo is enabled", () => {
    render(
      <TournamentCardCompact
        tournament={{
          ...baseTournament,
          name: "Dos Por Dos 2024",
          championNames: "Shernan & M Zhayt",
          runnerUpNames: null,
        }}
        useTournamentLogo
        currentYear={CURRENT_YEAR}
      />
    );

    expect(screen.getByTestId("tournament-logo-backdrop")).toBeInTheDocument();
    expect(
      screen.queryByTestId("tournament-lightbox-button")
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("tournament-champion-name").textContent).toBe(
      "Shernan & M Zhayt"
    );
    expect(
      screen.queryByTestId("tournament-hover-runner-up")
    ).not.toBeInTheDocument();
  });

  it("highlights ongoing tournaments with amber border, inline Ongoing badge, and emerald 100% upload progress on hover", () => {
    render(
      <TournamentCardCompact
        tournament={{
          ...baseTournament,
          name: "Isabuhay 2026",
          yearInt: 2026,
          champions: [],
          championNames: null,
          runnerUps: [],
          runnerUpNames: null,
          isCompleted: false,
          totalViews: 0,
          battlesCount: 8,
          uploadedBattlesCount: 8,
        }}
        currentYear={CURRENT_YEAR}
      />
    );

    expect(screen.getByTestId("tournament-compact-card").className).toContain(
      "border-amber-500/40"
    );
    expect(screen.getByTestId("tournament-ongoing-badge")).toHaveTextContent(
      /ongoing/i
    );
    const restRow = screen.getByTestId("tournament-metadata-row");
    expect(restRow.textContent).toContain("2026");
    expect(restRow.textContent).toContain("8 battles");

    const hoverStats = screen.getByTestId("tournament-hover-stats");
    expect(hoverStats.textContent).toContain("8/8 uploaded");
    expect(hoverStats.querySelector("span")!.className).toContain(
      "text-emerald-400"
    );
  });

  it("does not fade Row 2 on hover when there are no views, battles, or runner-up to show", () => {
    render(
      <TournamentCardCompact
        tournament={{
          ...baseTournament,
          name: "Isabuhay 2026",
          yearInt: 2026,
          champions: [],
          championNames: null,
          runnerUps: [],
          runnerUpNames: null,
          isCompleted: false,
          totalViews: 0,
          battlesCount: 0,
          uploadedBattlesCount: 0,
        }}
        currentYear={CURRENT_YEAR}
      />
    );

    const restRow = screen.getByTestId("tournament-metadata-row");
    expect(restRow.className).not.toContain("sm:group-hover:opacity-0");
    expect(
      screen.queryByTestId("tournament-hover-stats")
    ).not.toBeInTheDocument();
  });

  it("opens and closes the poster lightbox via the dedicated quick-zoom button without hijacking card navigation", async () => {
    render(
      <TournamentCardCompact
        tournament={baseTournament}
        currentYear={CURRENT_YEAR}
      />
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const zoomBtn = screen.getByTestId("tournament-lightbox-button");
    expect(zoomBtn).toHaveAttribute("aria-label", "View Isabuhay 2024 poster");
    fireEvent.click(zoomBtn);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(dialog.textContent).toContain("FlipTop");

    fireEvent.click(screen.getByRole("button", { name: /^close$/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("TournamentCardPoster", () => {
  it("renders aspect-[2/1] unobstructed bracket poster with Pulso tooltip and adapts cleanly to narrow/ultra-wide ratios", async () => {
    const { container, rerender } = render(
      <TournamentCardPoster
        tournament={baseTournament}
        currentYear={CURRENT_YEAR}
      />
    );

    const article = container.querySelector("article")!;
    expect(article.className).toContain("aspect-[2/1]");
    expect(article.className).not.toContain("border-neutral-800");

    const frame = screen.getByTestId("tournament-poster-frame");
    expect(frame).toHaveAttribute("href", "/tournament/isabuhay-2024");
    expect(frame).toHaveAttribute("data-fit-mode", "cover");
    expect(frame).not.toHaveAttribute("title");
    expect(
      screen.queryByTestId("tournament-poster-backdrop")
    ).not.toBeInTheDocument();

    fireEvent.focus(frame);
    const tooltip = await screen.findByTestId("poster-pulso-tooltip");
    expect(tooltip.textContent).toContain("Isabuhay 2024");
    expect(tooltip.textContent).toContain("GL");
    expect(screen.getByTestId("poster-tooltip-caret")).toBeInTheDocument();

    const posterImg = screen.getByAltText("Isabuhay 2024") as HTMLImageElement;
    Object.defineProperty(posterImg, "naturalWidth", {
      value: 800,
      configurable: true,
    });
    Object.defineProperty(posterImg, "naturalHeight", {
      value: 1000,
      configurable: true,
    });
    fireEvent.load(posterImg);
    expect(screen.getByTestId("tournament-poster-frame")).toHaveAttribute(
      "data-fit-mode",
      "narrow"
    );
    expect(screen.getByTestId("tournament-poster-backdrop")).toBeInTheDocument();
    expect(
      screen.getByTestId("tournament-poster-vignette").className
    ).toContain("bg-gradient-to-r");

    rerender(
      <TournamentCardPoster
        tournament={{ ...baseTournament, posterUrl: null }}
        currentYear={CURRENT_YEAR}
      />
    );
    expect(container.querySelector("article")!.className).toContain(
      "aspect-[2/1]"
    );
    expect(
      screen.getByTestId("tournament-poster-fallback")
    ).toBeInTheDocument();
    expect(screen.getByText("Isabuhay 2024")).toBeInTheDocument();
    expect(screen.getByText("GL")).toBeInTheDocument();
    expect(screen.getByText("2024")).toBeInTheDocument();
  });

  it("shows Ongoing in the Pulso tooltip and amber border for active uncompleted tournaments", async () => {
    render(
      <TournamentCardPoster
        tournament={{
          ...baseTournament,
          name: "Isabuhay 2026",
          yearInt: 2026,
          champions: [],
          championNames: null,
          isCompleted: false,
        }}
        currentYear={CURRENT_YEAR}
      />
    );

    const frame = screen.getByTestId("tournament-poster-frame");
    expect(frame.className).toContain("border-amber-500/40");

    fireEvent.focus(frame);
    const tooltip = await screen.findByTestId("poster-pulso-tooltip");
    expect(tooltip.textContent).toContain("Isabuhay 2026");
    expect(tooltip.textContent).toContain("Ongoing");
  });
});
