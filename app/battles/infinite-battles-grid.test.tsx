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

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), refresh: vi.fn() }),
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

vi.mock("./actions", () => ({
  loadMoreBattles: vi.fn(async () => ({ battles: [], count: 0 })),
}));

import { InfiniteBattlesGrid } from "./infinite-battles-grid";
import { BattlesArchiveSkeleton } from "./battles-archive-skeleton";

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
    document.cookie = "battles.viewMode=; path=/; max-age=0";
    pushMock.mockClear();
  });

  it("defaults to compact view and switches cleanly between Poster, Poster Grid, Compact, and Grid views on mobile and desktop", () => {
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

    // Compact view (3-col) is rendered by default
    expect(screen.getByTestId("compact-bottom-bar")).toBeInTheDocument();
    expect(screen.getByTestId("battles-grid-container").className).toContain(
      "lg:grid-cols-3"
    );

    // All 4 toggles render on both mobile and desktop with accurate aria-pressed state
    const posterButtons = screen.getAllByRole("button", { name: /^poster view$/i });
    const posterGridButtons = screen.getAllByRole("button", { name: /^poster grid view$/i });
    const compactButtons = screen.getAllByRole("button", { name: /^compact view$/i });
    const gridButtons = screen.getAllByRole("button", { name: /^grid view$/i });
    expect(posterButtons).toHaveLength(2);
    expect(posterGridButtons).toHaveLength(2);
    expect(compactButtons).toHaveLength(2);
    expect(gridButtons).toHaveLength(2);
    expect(compactButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(gridButtons[0]).toHaveAttribute("aria-pressed", "false");

    // Switching to Grid View switches to 2/3/4/5 dense compact cards
    fireEvent.click(gridButtons[0]);
    expect(gridButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(compactButtons[0]).toHaveAttribute("aria-pressed", "false");
    expect(window.localStorage.getItem("battles.viewMode")).toBe("grid");
    expect(document.cookie).toContain("battles.viewMode=grid");
    expect(screen.getByTestId("battles-grid-container").className).toContain(
      "xl:grid-cols-5"
    );
    expect(screen.getByTestId("compact-bottom-bar").className).toContain(
      "bottom-2 left-2 right-2"
    );

    // Switching to Poster View renders 5-col posters
    fireEvent.click(posterButtons[0]);
    expect(posterButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByTestId("compact-bottom-bar")).not.toBeInTheDocument();
    expect(screen.getByTestId("battles-grid-container").className).toContain(
      "xl:grid-cols-5"
    );
    expect(screen.getByAltText("GL vs Vitrum")).toHaveAttribute(
      "sizes",
      "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
    );
    expect(window.localStorage.getItem("battles.viewMode")).toBe("poster");

    // Switching to Poster Grid View renders dense 3/4/6/8 posters
    fireEvent.click(posterGridButtons[0]);
    expect(posterGridButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByTestId("compact-bottom-bar")).not.toBeInTheDocument();
    expect(screen.getByTestId("battles-grid-container").className).toContain(
      "grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8"
    );
    expect(screen.getByAltText("GL vs Vitrum")).toHaveAttribute(
      "sizes",
      "(max-width: 640px) 33vw, (max-width: 1024px) 25vw, (max-width: 1280px) 17vw, 13vw"
    );
    expect(window.localStorage.getItem("battles.viewMode")).toBe("poster-grid");
    expect(document.cookie).toContain("battles.viewMode=poster-grid");

    // Switching back to Compact View restores 3-col compact cards
    fireEvent.click(compactButtons[0]);
    expect(compactButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("compact-bottom-bar")).toBeInTheDocument();
    expect(screen.getByTestId("battles-grid-container").className).toContain(
      "lg:grid-cols-3"
    );
    expect(window.localStorage.getItem("battles.viewMode")).toBe("compact");
    expect(document.cookie).toContain("battles.viewMode=compact");
  });

  it("initializes directly from SSR initialViewMode without flashing compact view", () => {
    render(
      <InfiniteBattlesGrid
        initialBattles={sampleBattles}
        totalCount={1}
        initialViewMode="poster-grid"
        availableYears={["2024"]}
        availableFormats={["1v1"]}
        availableTypes={["tournament"]}
        availableLeagues={["FlipTop"]}
      />
    );

    expect(screen.getByTestId("battles-grid-container").className).toContain(
      "xl:grid-cols-8"
    );
    expect(screen.queryByTestId("compact-bottom-bar")).not.toBeInTheDocument();
  });

  it("migrates legacy localStorage battles.viewMode='standard' cleanly to 'grid'", async () => {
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
      expect(window.localStorage.getItem("battles.viewMode")).toBe("grid");
    });
    expect(screen.getByTestId("battles-grid-container").className).toContain(
      "xl:grid-cols-5"
    );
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

  it("restores saved 'poster-grid' view mode from localStorage", async () => {
    window.localStorage.setItem("battles.viewMode", "poster-grid");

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
      expect(screen.getByTestId("battles-grid-container").className).toContain(
        "xl:grid-cols-8"
      );
    });
    expect(screen.queryByTestId("compact-bottom-bar")).not.toBeInTheDocument();
    expect(screen.getByAltText("GL vs Vitrum")).toHaveAttribute(
      "src",
      "https://cdn.test/poster.jpg"
    );
  });

  it("passes views denseMetric to Grid View cards when sortBy='views'", async () => {
    window.localStorage.setItem("battles.viewMode", "grid");

    render(
      <InfiniteBattlesGrid
        initialBattles={sampleBattles}
        totalCount={1}
        sortBy="views"
        availableYears={["2024"]}
        availableFormats={["1v1"]}
        availableTypes={["tournament"]}
        availableLeagues={["FlipTop"]}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId("battles-grid-container").className).toContain(
        "xl:grid-cols-5"
      );
    });

    const metadataRow = screen.getByTestId("compact-metadata-row");
    expect(metadataRow.textContent).toContain("250.0K views");
    expect(metadataRow.textContent).not.toContain("Finals");
  });

  it("renders text-only infinite scroll footer with no spinner when more battles exist", () => {
    const { container } = render(
      <InfiniteBattlesGrid
        initialBattles={sampleBattles}
        totalCount={30}
        availableYears={["2024"]}
        availableFormats={["1v1"]}
        availableTypes={["tournament"]}
        availableLeagues={["FlipTop"]}
      />
    );

    expect(screen.getByText(/loading battles\.\.\./i)).toBeInTheDocument();
    expect(container.querySelector(".animate-spin")).toBeNull();
  });

  it("toggles Use cover image immediately on the client without router.push and persists to localStorage", async () => {
    render(
      <InfiniteBattlesGrid
        initialBattles={[
          {
            ...sampleBattles[0],
            coverImageUrl: "https://cdn.test/custom-cover.jpg",
          },
        ]}
        totalCount={1}
        availableYears={["2024"]}
        availableFormats={["1v1"]}
        availableTypes={["tournament"]}
        availableLeagues={["FlipTop"]}
      />
    );

    expect(screen.getByAltText("GL vs Vitrum")).toHaveAttribute(
      "src",
      "https://img.youtube.com/vi/abc123/hqdefault.jpg"
    );

    // Open Filters (Eye) dropdown
    const filtersTrigger = screen.getByText("Filters").closest('[role="button"]')!;
    fireEvent.pointerDown(filtersTrigger, { button: 0, ctrlKey: false });
    fireEvent.click(filtersTrigger);

    const coverSwitch = await screen.findByRole("switch", {
      name: /use cover image if existing/i,
    });
    fireEvent.click(coverSwitch);

    expect(screen.getByAltText("GL vs Vitrum")).toHaveAttribute(
      "src",
      "https://cdn.test/custom-cover.jpg"
    );
    expect(window.localStorage.getItem("battles.useCoverImage")).toBe("true");
    expect(pushMock).not.toHaveBeenCalled();
  });
});

describe("BattlesArchiveSkeleton", () => {
  it("renders real toolbar labels and 9 aspect-video cards in default compact mode without any spinner", () => {
    const { container } = render(<BattlesArchiveSkeleton />);

    expect(screen.getByTestId("battles-archive-skeleton")).toHaveAttribute(
      "aria-busy",
      "true"
    );
    expect(screen.getByTestId("battles-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "battle-compact"
    );
    expect(screen.getByText(/loading battles\.\.\./i)).toBeInTheDocument();
    expect(screen.getByText("League")).toBeInTheDocument();
    expect(screen.getByText("Format")).toBeInTheDocument();
    expect(screen.getByText("Type")).toBeInTheDocument();
    expect(screen.getByText("Year")).toBeInTheDocument();
    expect(screen.getByText("Sort By")).toBeInTheDocument();
    expect(screen.getByTestId("archive-skeleton-grid").className).toContain(
      "lg:grid-cols-3"
    );
    expect(screen.getAllByTestId("battle-skeleton-card")).toHaveLength(9);
    expect(container.querySelector(".animate-spin")).toBeNull();
  });

  it("aligns skeleton grid columns and card counts for grid, poster, and poster-grid modes", () => {
    const { rerender } = render(<BattlesArchiveSkeleton viewMode="grid" />);
    expect(screen.getByTestId("battles-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "battle-grid"
    );
    expect(screen.getByTestId("archive-skeleton-grid").className).toContain(
      "xl:grid-cols-5"
    );
    expect(screen.getAllByTestId("battle-skeleton-card")).toHaveLength(15);

    rerender(<BattlesArchiveSkeleton viewMode="poster" />);
    expect(screen.getByTestId("battles-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "battle-poster"
    );
    expect(screen.getByTestId("archive-skeleton-grid").className).toContain(
      "xl:grid-cols-5"
    );
    const posterCards = screen.getAllByTestId("battle-skeleton-card");
    expect(posterCards).toHaveLength(10);
    expect(posterCards[0].className).toContain("aspect-[4/5]");

    rerender(<BattlesArchiveSkeleton viewMode="poster-grid" />);
    expect(screen.getByTestId("battles-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "battle-poster-grid"
    );
    expect(screen.getByTestId("archive-skeleton-grid").className).toContain(
      "xl:grid-cols-8"
    );
    const posterGridCards = screen.getAllByTestId("battle-skeleton-card");
    expect(posterGridCards).toHaveLength(16);
    expect(posterGridCards[0].className).toContain("aspect-[4/5]");
  });
});
