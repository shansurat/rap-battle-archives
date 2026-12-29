import { fireEvent, render, screen, within } from "@testing-library/react";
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

import { ArchivePosterTooltipProvider } from "@/components/archive";
import { EmceeCard } from "./emcee-card";
import { EmceeCardAvatar } from "./emcee-card-avatar";
import { EmceeCardCompact } from "./emcee-card-compact";
import { resolveEmceeCardMetadata } from "./emcee-card-shared";

const championEmcee = {
  id: "e-1",
  slug: "gl",
  stageName: "GL",
  avatarUrl: "https://cdn.test/gl.jpg",
  crews: [{ name: "Old Gods" }],
  hometown: "Manila",
  aliases: ["God's Lyricist"],
  battlesCount: 15,
  tournamentsCount: 2,
  tournamentsWon: 1,
  totalViews: 4200000,
  wins: 12,
  losses: 3,
  draws: 0,
};

describe("resolveEmceeCardMetadata", () => {
  it("resolves default standard metadata with champion trophy, battles, views, and crew+hometown hover", () => {
    const meta = resolveEmceeCardMetadata(championEmcee, {
      showWinLoss: false,
      sortBy: "name",
      compact: false,
    });

    expect(meta.isChampion).toBe(true);
    expect(meta.metadataItems.map((i) => `${i.key}:${i.label}`)).toEqual([
      "trophy:1",
      "battles:15 battles",
      "views:4.2M",
    ]);
    expect(meta.hoverItems.map((i) => `${i.key}:${i.label}`)).toEqual([
      "crew:Old Gods",
      "hometown:Manila",
    ]);
  });

  it("auto-surfaces win rate and win/loss record while retaining total battles", () => {
    const winRate = resolveEmceeCardMetadata(championEmcee, {
      showWinLoss: false,
      sortBy: "win-rate",
      compact: false,
    });
    expect(winRate.metadataItems.map((i) => `${i.key}:${i.label}`)).toEqual([
      "trophy:1",
      "win-rate:80%",
      "record:12W–3L",
      "battles:15 battles",
    ]);
    expect(winRate.metadataItems[3].desktopOnly).toBe(true);

    const winsSort = resolveEmceeCardMetadata(championEmcee, {
      showWinLoss: false,
      sortBy: "wins",
      compact: true,
    });
    expect(winsSort.metadataItems.map((i) => `${i.key}:${i.label}`)).toEqual([
      "record:12W–3L",
      "battles:15 battles",
    ]);
    expect(winsSort.metadataItems[1].desktopOnly).toBe(true);

    const showWinLossStandard = resolveEmceeCardMetadata(championEmcee, {
      showWinLoss: true,
      sortBy: "name",
      compact: false,
    });
    expect(
      showWinLossStandard.metadataItems.map((i) => `${i.key}:${i.label}`)
    ).toEqual(["trophy:1", "record:12W–3L", "battles:15 battles"]);
  });

  it("adapts metadata cleanly for views, tournaments, and tournaments-won sorts while keeping battle count", () => {
    expect(
      resolveEmceeCardMetadata(championEmcee, {
        sortBy: "views",
        compact: true,
      }).metadataItems.map((i) => i.label)
    ).toEqual(["4.2M views", "15 battles"]);

    expect(
      resolveEmceeCardMetadata(championEmcee, {
        sortBy: "views",
        compact: false,
      }).metadataItems.map((i) => i.label)
    ).toEqual(["1", "4.2M views", "15 battles"]);

    expect(
      resolveEmceeCardMetadata(championEmcee, {
        sortBy: "tournaments",
        compact: true,
      }).metadataItems.map((i) => i.label)
    ).toEqual(["2 tournaments", "15 battles"]);

    const titles = resolveEmceeCardMetadata(championEmcee, {
      sortBy: "tournaments-won",
      compact: true,
    });
    expect(titles.metadataItems.map((i) => i.label)).toEqual([
      "1 title",
      "15 battles",
    ]);
    expect(titles.metadataItems[0].isTrophy).toBe(true);
    expect(titles.metadataItems[1].desktopOnly).toBe(true);
  });

  it("falls back to AKA alias on hover when crew and hometown are missing, and emits empty hover when none exist", () => {
    const aliasOnly = resolveEmceeCardMetadata(
      { stageName: "Loonie", aliases: ["Hari ng Tugma"], battlesCount: 1 },
      { compact: false }
    );
    expect(aliasOnly.metadataItems.map((i) => i.label)).toEqual(["1 battle"]);
    expect(aliasOnly.hoverItems.map((i) => i.label)).toEqual([
      "AKA Hari ng Tugma",
    ]);

    const bare = resolveEmceeCardMetadata(
      { stageName: "Rookie", battlesCount: 0 },
      { compact: true }
    );
    expect(bare.metadataItems.map((i) => i.label)).toEqual(["0 battles"]);
    expect(bare.hoverItems).toEqual([]);
  });
});

describe("EmceeCard, EmceeCardCompact & EmceeCardAvatar", () => {
  it("renders EmceeCard with grayscale-[0.3], h-1/2 gradient, amber champion border, aria-label (no native title), accurate sizes, and hover cross-fade", () => {
    const { container } = render(<EmceeCard emcee={championEmcee} />);

    const link = screen.getByRole("link", { name: "GL" });
    expect(link).not.toHaveAttribute("title");
    expect(link).toHaveAttribute("aria-label", "GL");

    const article = container.querySelector("article")!;
    expect(article.className).toContain("aspect-[4/5]");
    expect(article.className).toContain("border-amber-500/40");
    expect(article.className).toContain("hover:border-amber-400/80");

    const img = screen.getByAltText("GL");
    expect(img.className).toContain("grayscale-[0.3]");
    expect(img.className).toContain("group-hover:grayscale-0");
    expect(img).toHaveAttribute(
      "sizes",
      "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
    );

    expect(screen.getByTestId("emcee-bottom-gradient").className).toContain(
      "h-1/2"
    );

    const metadataRow = screen.getByTestId("emcee-metadata-row");
    expect(within(metadataRow).getByText("15 battles")).toBeInTheDocument();
    expect(within(metadataRow).getByText("4.2M")).toBeInTheDocument();

    const hoverRow = screen.getByTestId("emcee-hover-meta");
    expect(hoverRow.textContent).toContain("Old Gods");
    expect(hoverRow.textContent).toContain("Manila");
  });

  it("renders EmceeCardCompact with square aspect, neutral border for non-champions, no native title, fallback initial, and single hover cue", () => {
    const { container } = render(
      <EmceeCardCompact
        emcee={{
          id: "e-2",
          slug: "vitrum",
          stageName: "Vitrum",
          avatarUrl: null,
          crews: [{ name: "3GS" }],
          hometown: "Cavite",
          battlesCount: 10,
          tournamentsWon: 0,
          totalViews: 1500000,
        }}
      />
    );

    const link = screen.getByRole("link", { name: "Vitrum" });
    expect(link).not.toHaveAttribute("title");

    const article = container.querySelector("article")!;
    expect(article.className).toContain("aspect-square");
    expect(article.className).toContain("border-neutral-900");
    expect(article.className).not.toContain("border-amber-500/40");

    expect(screen.getByTestId("emcee-avatar-fallback")).toHaveTextContent("V");
    expect(screen.getByTestId("emcee-hover-meta").textContent).toBe("3GS");
  });

  it("renders EmceeCardAvatar with unobstructed square avatar, amber champion border, and Pulso tooltip on focus without native title", async () => {
    const { container } = render(
      <ArchivePosterTooltipProvider delayDuration={0}>
        <EmceeCardAvatar emcee={championEmcee} showWinLoss />
      </ArchivePosterTooltipProvider>
    );

    const link = screen.getByRole("link", { name: "GL" });
    expect(link).not.toHaveAttribute("title");
    expect(link).toHaveAttribute("aria-label", "GL");

    const article = container.querySelector("article")!;
    expect(article.className).toContain("aspect-square");
    expect(article.className).toContain("border-amber-500/40");
    expect(screen.queryByTestId("emcee-bottom-bar")).toBeNull();
    expect(screen.queryByTestId("emcee-bottom-gradient")).toBeNull();

    fireEvent.focus(link);
    const tooltip = await screen.findByTestId("poster-pulso-tooltip");
    expect(tooltip.textContent).toContain("GL");
    expect(tooltip.textContent).toContain("12W–3L");
    expect(tooltip.textContent).toContain("15 battles");
  });

  it("renders EmceeCardAvatar fallback tile when avatarUrl is missing", () => {
    render(
      <ArchivePosterTooltipProvider delayDuration={0}>
        <EmceeCardAvatar
          emcee={{
            id: "e-2",
            slug: "vitrum",
            stageName: "Vitrum",
            avatarUrl: null,
            battlesCount: 10,
            tournamentsWon: 0,
          }}
        />
      </ArchivePosterTooltipProvider>
    );

    const fallback = screen.getByTestId("emcee-avatar-fallback");
    expect(fallback).toHaveTextContent("V");
    expect(fallback).toHaveTextContent("Vitrum");
  });
});
