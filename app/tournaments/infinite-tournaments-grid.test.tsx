import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { MappedTournament } from "./data";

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
  usePathname: () => "/tournaments/all",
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
  loadMoreTournaments: vi.fn(async () => ({
    tournaments: [],
    totalCount: 0,
    hasNextPage: false,
  })),
}));

import { InfiniteTournamentsGrid } from "./infinite-tournaments-grid";
import { TournamentsArchiveSkeleton } from "./tournaments-archive-skeleton";

const sampleTournaments: MappedTournament[] = [
  {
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
    uploadedBattlesCount: 15,
    totalViews: 28400000,
    searchIndex: "isabuhay 2024 fliptop isabuhay gl vitrum",
  },
];

describe("InfiniteTournamentsGrid", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.cookie = "tournaments.viewMode=; path=/; max-age=0";
    pushMock.mockClear();
  });

  it("defaults to compact stacked-banner view and switches cleanly between Landscape Grid View and Compact View while syncing localStorage and cookie", () => {
    render(
      <InfiniteTournamentsGrid
        initialTournaments={sampleTournaments}
        totalCount={1}
        availableYears={["2024"]}
        availableLeagues={["FlipTop"]}
        availableSeries={["Isabuhay"]}
      />
    );

    expect(screen.getByTestId("tournament-compact-card")).toBeInTheDocument();
    expect(
      screen.getByTestId("tournaments-grid-container").className
    ).toContain("md:grid-cols-2 xl:grid-cols-3");

    const gridButtons = screen.getAllByRole("button", {
      name: /^grid view$/i,
    });
    const compactButtons = screen.getAllByRole("button", {
      name: /^compact view$/i,
    });

    expect(gridButtons).toHaveLength(2);
    expect(compactButtons).toHaveLength(2);
    expect(
      screen.queryByRole("button", { name: /^poster view$/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^poster grid view$/i })
    ).not.toBeInTheDocument();
    expect(compactButtons[0]).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(gridButtons[0]);
    expect(gridButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.queryByTestId("tournament-compact-card")
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId("tournaments-grid-container").className
    ).toContain("lg:grid-cols-4");
    expect(window.localStorage.getItem("tournaments.viewMode")).toBe("grid");
    expect(document.cookie).toContain("tournaments.viewMode=grid");

    fireEvent.click(compactButtons[0]);
    expect(compactButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("tournament-compact-card")).toBeInTheDocument();
    expect(window.localStorage.getItem("tournaments.viewMode")).toBe("compact");
    expect(document.cookie).toContain("tournaments.viewMode=compact");
  });

  it("migrates legacy localStorage tournaments.viewMode='poster' cleanly to 'grid'", async () => {
    window.localStorage.setItem("tournaments.viewMode", "poster");

    render(
      <InfiniteTournamentsGrid
        initialTournaments={sampleTournaments}
        totalCount={1}
        availableYears={["2024"]}
        availableLeagues={["FlipTop"]}
        availableSeries={["Isabuhay"]}
      />
    );

    await waitFor(() => {
      expect(window.localStorage.getItem("tournaments.viewMode")).toBe("grid");
    });
    expect(document.cookie).toContain("tournaments.viewMode=grid");
    expect(
      screen.getByTestId("tournaments-grid-container").className
    ).toContain("lg:grid-cols-4");
  });

  it("initializes directly from SSR initialViewMode='grid' without flashing compact view", () => {
    render(
      <InfiniteTournamentsGrid
        initialTournaments={sampleTournaments}
        totalCount={1}
        initialViewMode="grid"
        availableYears={["2024"]}
        availableLeagues={["FlipTop"]}
        availableSeries={["Isabuhay"]}
      />
    );

    expect(
      screen.getByTestId("tournaments-grid-container").className
    ).toContain("lg:grid-cols-4");
    expect(
      screen.queryByTestId("tournament-compact-card")
    ).not.toBeInTheDocument();
  });

  it("toggles Use tournament logo immediately on the client without router.push", async () => {
    render(
      <InfiniteTournamentsGrid
        initialTournaments={sampleTournaments}
        totalCount={1}
        availableYears={["2024"]}
        availableLeagues={["FlipTop"]}
        availableSeries={["Isabuhay"]}
      />
    );

    expect(screen.getByAltText("Isabuhay 2024")).toHaveAttribute(
      "src",
      "https://cdn.test/isabuhay-2024.jpg"
    );

    const filtersTrigger = screen
      .getByText("Filters")
      .closest('[role="button"]')!;
    fireEvent.pointerDown(filtersTrigger, { button: 0, ctrlKey: false });
    fireEvent.click(filtersTrigger);

    const logoSwitch = await screen.findByRole("switch", {
      name: /use tournament logo if existing/i,
    });
    fireEvent.click(logoSwitch);

    expect(screen.getByTestId("tournament-logo-backdrop")).toBeInTheDocument();
    expect(window.localStorage.getItem("tournaments.useTournamentLogo")).toBe(
      "true"
    );
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("splits Ongoing Tournaments and Past Tournaments on default year-desc sort when ongoing tournaments are present", () => {
    const ongoingYear = new Date().getFullYear();
    render(
      <InfiniteTournamentsGrid
        initialTournaments={[
          {
            ...sampleTournaments[0],
            id: "t-ongoing",
            name: `Isabuhay ${ongoingYear}`,
            slug: `isabuhay-${ongoingYear}`,
            yearInt: ongoingYear,
            champions: [],
            championNames: null,
            runnerUps: [],
            runnerUpNames: null,
            isCompleted: false,
          },
          sampleTournaments[0],
        ]}
        totalCount={2}
        availableYears={[String(ongoingYear), "2024"]}
        availableLeagues={["FlipTop"]}
        availableSeries={["Isabuhay"]}
      />
    );

    expect(screen.getByText("Ongoing Tournaments")).toBeInTheDocument();
    expect(screen.getByText("Past Tournaments")).toBeInTheDocument();
  });

  it("renders text-only infinite scroll footer with no spinner when more tournaments exist", () => {
    const { container } = render(
      <InfiniteTournamentsGrid
        initialTournaments={sampleTournaments}
        totalCount={30}
        availableYears={["2024"]}
        availableLeagues={["FlipTop"]}
        availableSeries={["Isabuhay"]}
      />
    );

    expect(screen.getByText(/loading tournaments\.\.\./i)).toBeInTheDocument();
    expect(container.querySelector(".animate-spin")).toBeNull();
  });
});

describe("TournamentsArchiveSkeleton", () => {
  it("renders real toolbar chrome and landscape 2:1 view-matched skeleton cards across both tournament view modes", () => {
    const { container, rerender } = render(<TournamentsArchiveSkeleton />);

    expect(screen.getByTestId("tournaments-archive-skeleton")).toHaveAttribute(
      "aria-busy",
      "true"
    );
    expect(screen.getByTestId("tournaments-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "tournament-compact"
    );
    expect(screen.getByText(/loading tournaments\.\.\./i)).toBeInTheDocument();
    expect(screen.getByText("League")).toBeInTheDocument();
    expect(screen.getByText("Series")).toBeInTheDocument();
    expect(screen.getByText("Year")).toBeInTheDocument();
    expect(screen.getByText("Sort By")).toBeInTheDocument();
    expect(screen.getByTestId("archive-skeleton-grid").className).toContain(
      "md:grid-cols-2 xl:grid-cols-3"
    );
    const compactCards = screen.getAllByTestId("tournament-skeleton-card");
    expect(compactCards).toHaveLength(9);
    expect(compactCards[0].className).toContain("flex-col");
    expect(compactCards[0].innerHTML).toContain("aspect-[2/1]");
    expect(container.querySelector(".animate-spin")).toBeNull();

    rerender(<TournamentsArchiveSkeleton viewMode="grid" />);
    expect(screen.getByTestId("tournaments-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "tournament-grid"
    );
    expect(screen.getByTestId("archive-skeleton-grid").className).toContain(
      "lg:grid-cols-4"
    );
    const gridCards = screen.getAllByTestId("tournament-skeleton-card");
    expect(gridCards).toHaveLength(12);
    expect(gridCards[0].className).toContain("aspect-[2/1]");
  });
});
