import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { MappedLeague } from "./data";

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
  usePathname: () => "/leagues/all",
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
  loadMoreLeagues: vi.fn(async () => ({
    leagues: [],
    totalCount: 0,
    hasNextPage: false,
  })),
}));

import { InfiniteLeaguesGrid } from "./infinite-leagues-grid";
import { LeaguesArchiveSkeleton } from "./leagues-archive-skeleton";

const sampleLeagues: MappedLeague[] = [
  {
    id: "l-fliptop",
    name: "FlipTop Battle League",
    slug: "fliptop",
    aliases: ["FlipTop"],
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
    searchIndex: "fliptop battle league anygma philippines 2010 league active",
  },
  {
    id: "l-sunugan",
    name: "Sunugan",
    slug: "sunugan",
    aliases: [],
    founder: "Mike Swift",
    country: "Philippines",
    yearEstablished: 2009,
    organizationType: "media_production",
    operatingStatus: "hiatus",
    createdAtMs: 1_690_000_000_000,
    logoUrl: "https://cdn.test/sunugan.png",
    logoAlt: "Sunugan Logo",
    battlesCount: 180,
    eventsCount: 28,
    tournamentsCount: 2,
    divisionsCount: 0,
    totalViews: 120_000_000,
    subscriberCount: 540_000,
    channelViewCount: 140_000_000,
    searchIndex: "sunugan mike swift philippines 2009 media production hiatus",
  },
];

describe("InfiniteLeaguesGrid", () => {
  beforeEach(() => {
    pushMock.mockReset();
    window.localStorage.clear();
    document.cookie =
      "leagues.viewMode=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
  });

  it("defaults to compact view, switches cleanly to grid view, and persists to localStorage and cookie", () => {
    render(
      <InfiniteLeaguesGrid
        initialLeagues={sampleLeagues}
        totalCount={sampleLeagues.length}
        availableCountries={["Philippines"]}
        availableStatuses={["active", "hiatus"]}
        availableTypes={["league", "media_production"]}
        availableEras={["2010s", "2000s"]}
      />
    );

    expect(screen.getAllByTestId("league-compact-card")).toHaveLength(2);
    expect(screen.queryAllByTestId("league-grid-card")).toHaveLength(0);

    const gridButtons = screen.getAllByRole("button", { name: "Grid view" });
    const compactButtons = screen.getAllByRole("button", {
      name: "Compact view",
    });

    expect(compactButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(gridButtons[0]).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(gridButtons[0]);

    expect(screen.getAllByTestId("league-grid-card")).toHaveLength(2);
    expect(screen.queryAllByTestId("league-compact-card")).toHaveLength(0);
    expect(window.localStorage.getItem("leagues.viewMode")).toBe("grid");
    expect(document.cookie).toContain("leagues.viewMode=grid");
  });

  it("fades inactive leagues when fadeInactive is enabled", () => {
    const { container } = render(
      <InfiniteLeaguesGrid
        initialLeagues={sampleLeagues}
        totalCount={sampleLeagues.length}
        fadeInactive
      />
    );

    const fadedWrappers = container.querySelectorAll('[data-faded="true"]');
    expect(fadedWrappers).toHaveLength(1);
    expect(fadedWrappers[0].textContent).toContain("Sunugan");
  });

  it("renders empty state with reset action when filters match no leagues", () => {
    render(
      <InfiniteLeaguesGrid
        initialLeagues={[]}
        totalCount={0}
        country="Japan"
      />
    );

    const resetButton = screen.getByRole("button", {
      name: /reset filters/i,
    });
    fireEvent.click(resetButton);
    expect(pushMock).toHaveBeenCalledWith("/leagues/all", { scroll: false });
  });

  it("renders view-aligned archive skeletons for both compact and grid modes", () => {
    const { rerender } = render(<LeaguesArchiveSkeleton viewMode="compact" />);
    expect(screen.getByTestId("leagues-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "league-compact"
    );
    expect(screen.getAllByTestId("league-skeleton-card")).toHaveLength(9);

    rerender(<LeaguesArchiveSkeleton viewMode="grid" />);
    expect(screen.getByTestId("leagues-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "league-grid"
    );
    expect(screen.getAllByTestId("league-skeleton-card")).toHaveLength(12);
  });
});
