import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (typeof globalThis.IntersectionObserver === "undefined") {
    globalThis.IntersectionObserver = class IntersectionObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
      root = null;
      rootMargin = "";
      thresholds = [];
    };
  }
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/battles/all",
  useSearchParams: () => new URLSearchParams(),
}));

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

vi.mock("./actions", () => ({
  loadMoreBattles: vi.fn(async () => ({ battles: [], count: 0 })),
}));

import { InfiniteBattlesGrid } from "./infinite-battles-grid";

const sampleBattles = [
  {
    id: "b-1",
    slug: "gl-vs-vitrum",
    title: "GL vs Vitrum",
    battleFormat: "1v1",
    battleClass: "tournament",
    tournamentStage: "Finals",
    youtubeId: "abc123",
    thumbnailUrl: "https://img.youtube.com/vi/abc123/hqdefault.jpg",
    posterUrl: "https://cdn.test/poster.jpg",
    viewCount: 250000,
    dateMs: new Date("2024-12-14T00:00:00Z").getTime(),
    eventDate: "2024-12-14T00:00:00Z",
    participants: [
      { teamSide: "A", emceeName: "GL" },
      { teamSide: "B", emceeName: "Vitrum" },
    ],
  },
];

describe("InfiniteBattlesGrid view switcher", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("defaults to compact view and removes the Grid View button while rendering both mobile and desktop Compact/Poster toggles", () => {
    render(
      <InfiniteBattlesGrid
        initialBattles={sampleBattles}
        totalCount={1}
        availableYears={["2024"]}
        availableFormats={["1v1"]}
        availableTypes={["tournament"]}
        availableLeagues={["FlipTop"]}
      />
    );

    // Compact view is rendered by default
    expect(screen.getByTestId("compact-bottom-bar")).toBeInTheDocument();

    // Grid View button is gone; both mobile & desktop Poster/Compact toggles exist
    expect(screen.queryByRole("button", { name: /grid view/i })).not.toBeInTheDocument();
    const posterButtons = screen.getAllByRole("button", { name: /poster view/i });
    const compactButtons = screen.getAllByRole("button", { name: /compact view/i });
    expect(posterButtons).toHaveLength(2);
    expect(compactButtons).toHaveLength(2);

    // Switching to Poster View updates view and localStorage
    fireEvent.click(posterButtons[0]);
    expect(screen.queryByTestId("compact-bottom-bar")).not.toBeInTheDocument();
    expect(window.localStorage.getItem("battles.viewMode")).toBe("poster");

    // Switching back to Compact View restores compact cards
    fireEvent.click(compactButtons[0]);
    expect(screen.getByTestId("compact-bottom-bar")).toBeInTheDocument();
    expect(window.localStorage.getItem("battles.viewMode")).toBe("compact");
  });

  it("migrates legacy localStorage battles.viewMode='standard' cleanly to 'compact'", async () => {
    window.localStorage.setItem("battles.viewMode", "standard");

    render(
      <InfiniteBattlesGrid
        initialBattles={sampleBattles}
        totalCount={1}
        availableYears={["2024"]}
        availableFormats={["1v1"]}
        availableTypes={["tournament"]}
        availableLeagues={["FlipTop"]}
      />
    );

    await waitFor(() => {
      expect(window.localStorage.getItem("battles.viewMode")).toBe("compact");
    });
    expect(screen.getByTestId("compact-bottom-bar")).toBeInTheDocument();
  });

  it("restores saved 'poster' view mode from localStorage", async () => {
    window.localStorage.setItem("battles.viewMode", "poster");

    render(
      <InfiniteBattlesGrid
        initialBattles={sampleBattles}
        totalCount={1}
        availableYears={["2024"]}
        availableFormats={["1v1"]}
        availableTypes={["tournament"]}
        availableLeagues={["FlipTop"]}
      />
    );

    await waitFor(() => {
      expect(screen.queryByTestId("compact-bottom-bar")).not.toBeInTheDocument();
    });
    expect(screen.getByAltText("GL vs Vitrum")).toHaveAttribute(
      "src",
      "https://cdn.test/poster.jpg"
    );
  });
});
