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

import { EmceeCard } from "./emcee-card";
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

  it("auto-surfaces win rate and win/loss record when sorting by win-rate or win/loss metrics", () => {
    const winRate = resolveEmceeCardMetadata(championEmcee, {
      showWinLoss: false,
      sortBy: "win-rate",
      compact: false,
    });
    expect(winRate.metadataItems.map((i) => `${i.key}:${i.label}`)).toEqual([
      "trophy:1",
      "win-rate:80%",
      "record:12W–3L",
    ]);

    const winsSort = resolveEmceeCardMetadata(championEmcee, {
      showWinLoss: false,
      sortBy: "wins",
      compact: true,
    });
    expect(winsSort.metadataItems.map((i) => `${i.key}:${i.label}`)).toEqual([
      "record:12W–3L",
      "views:4.2M",
    ]);
    expect(winsSort.metadataItems[1].desktopOnly).toBe(true);
  });

  it("adapts compact metadata cleanly for views, tournaments, and tournaments-won sorts", () => {
    expect(
      resolveEmceeCardMetadata(championEmcee, {
        sortBy: "views",
        compact: true,
      }).metadataItems.map((i) => i.label)
    ).toEqual(["4.2M views"]);

    expect(
      resolveEmceeCardMetadata(championEmcee, {
        sortBy: "tournaments",
        compact: true,
      }).metadataItems.map((i) => i.label)
    ).toEqual(["2 tournaments"]);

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

describe("EmceeCard & EmceeCardCompact", () => {
  it("renders EmceeCard with grayscale-[0.3], h-1/2 gradient, amber champion border, accurate sizes, and hover cross-fade", () => {
    const { container } = render(<EmceeCard emcee={championEmcee} />);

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

  it("renders EmceeCardCompact with square aspect, neutral border for non-champions, fallback initial, and single hover cue", () => {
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

    const article = container.querySelector("article")!;
    expect(article.className).toContain("aspect-square");
    expect(article.className).toContain("border-neutral-900");
    expect(article.className).not.toContain("border-amber-500/40");

    expect(screen.getByTestId("emcee-avatar-fallback")).toHaveTextContent("V");
    expect(screen.getByTestId("emcee-hover-meta").textContent).toBe("3GS");
  });
});
