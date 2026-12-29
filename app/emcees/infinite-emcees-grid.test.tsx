import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

let intersectionCallback:
  | ((entries: Array<{ isIntersecting: boolean }>) => void)
  | null = null;

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  globalThis.IntersectionObserver = class IntersectionObserver {
    constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
      intersectionCallback = cb;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
    root = null;
    rootMargin = "";
    thresholds = [];
  } as unknown as typeof IntersectionObserver;
});

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/emcees/all",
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

const loadMoreEmceesMock = vi.fn(async (_args: Record<string, unknown>) => ({
  emcees: [],
  totalCount: 1,
  hasNextPage: false,
}));

vi.mock("./actions", () => ({
  loadMoreEmcees: (args: Record<string, unknown>) => loadMoreEmceesMock(args),
}));

import { ArchiveBrowserSkeleton } from "@/components/archive";
import { InfiniteEmceesGrid } from "./infinite-emcees-grid";

const sampleEmcees = [
  {
    id: "e-1",
    slug: "gl",
    stageName: "GL",
    avatarUrl: "https://cdn.test/gl.jpg",
    crews: [{ name: "Old Gods" }],
    battlesCount: 15,
    tournamentsCount: 2,
    tournamentsWon: 1,
    totalViews: 4200000,
    wins: 12,
    losses: 3,
    draws: 0,
    wins1v1: 10,
    losses1v1: 2,
    draws1v1: 0,
  },
];

describe("InfiniteEmceesGrid", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.cookie = "emcees.viewMode=; path=/; max-age=0";
    pushMock.mockClear();
    loadMoreEmceesMock.mockClear();
    intersectionCallback = null;
  });

  it("renders 3-way mobile & desktop view switchers with aria-pressed and persists emcees.viewMode", () => {
    render(
      <InfiniteEmceesGrid
        initialEmcees={sampleEmcees}
        totalCount={1}
        availableCrews={["Old Gods"]}
        availableRegions={["Manila"]}
      />
    );

    const avatarsButtons = screen.getAllByRole("button", {
      name: /^avatar grid view$/i,
    });
    const compactButtons = screen.getAllByRole("button", {
      name: /^compact view$/i,
    });
    const standardButtons = screen.getAllByRole("button", {
      name: /^standard view$/i,
    });
    expect(avatarsButtons).toHaveLength(2);
    expect(compactButtons).toHaveLength(2);
    expect(standardButtons).toHaveLength(2);
    expect(standardButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("emcees-grid-container").className).toContain(
      "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
    );

    fireEvent.click(compactButtons[0]);
    expect(compactButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(standardButtons[0]).toHaveAttribute("aria-pressed", "false");
    expect(window.localStorage.getItem("emcees.viewMode")).toBe("compact");
    expect(document.cookie).toContain("emcees.viewMode=compact");
    expect(screen.getByTestId("emcees-grid-container").className).toContain(
      "grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
    );

    fireEvent.click(avatarsButtons[0]);
    expect(avatarsButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(compactButtons[0]).toHaveAttribute("aria-pressed", "false");
    expect(window.localStorage.getItem("emcees.viewMode")).toBe("avatars");
    expect(document.cookie).toContain("emcees.viewMode=avatars");
    expect(screen.getByTestId("emcees-grid-container").className).toContain(
      "grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10"
    );
    expect(screen.getByTestId("emcee-avatar-card")).toBeInTheDocument();
  });

  it("initializes directly from SSR initialViewMode='compact' and 'avatars' without flashing standard view", () => {
    const { rerender } = render(
      <InfiniteEmceesGrid
        initialEmcees={sampleEmcees}
        totalCount={1}
        initialViewMode="compact"
        availableCrews={["Old Gods"]}
        availableRegions={["Manila"]}
      />
    );

    expect(screen.getByTestId("emcees-grid-container").className).toContain(
      "grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
    );

    rerender(
      <InfiniteEmceesGrid
        initialEmcees={sampleEmcees}
        totalCount={1}
        initialViewMode="avatars"
        availableCrews={["Old Gods"]}
        availableRegions={["Manila"]}
      />
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: /^avatar grid view$/i })[0]
    );
    expect(screen.getByTestId("emcees-grid-container").className).toContain(
      "grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10"
    );
  });

  it("toggles Show win/loss and 1v1-only immediately on the client without rendering an accuracy disclaimer banner", async () => {
    render(
      <InfiniteEmceesGrid
        initialEmcees={sampleEmcees}
        totalCount={1}
        sortBy="name"
        availableCrews={["Old Gods"]}
        availableRegions={["Manila"]}
      />
    );

    // Default shows battle count (15 battles), not win/loss record (12W–3L)
    expect(screen.getByTestId("emcee-metadata-row").textContent).toContain(
      "15 battles"
    );
    expect(screen.getByTestId("emcee-metadata-row").textContent).not.toContain(
      "12W–3L"
    );

    const filtersTrigger = screen.getByText("Filters").closest('[role="button"]')!;
    fireEvent.pointerDown(filtersTrigger, { button: 0, ctrlKey: false });
    fireEvent.click(filtersTrigger);

    const winLossSwitch = await screen.findByRole("switch", {
      name: /show win\/loss record/i,
    });
    fireEvent.click(winLossSwitch);

    expect(screen.getByTestId("emcee-metadata-row").textContent).toContain(
      "12W–3L"
    );
    expect(screen.getByTestId("emcee-metadata-row").textContent).toContain(
      "15 battles"
    );
    expect(
      screen.queryByText(/Win\/Loss records are based on available/i)
    ).toBeNull();
    expect(window.localStorage.getItem("emcees.showWinLoss")).toBe("true");
    expect(pushMock).not.toHaveBeenCalled();

    // Turning on 1v1 battles only switches record to 10W–2L instantaneously without router.push
    const soloSwitch = await screen.findByRole("switch", {
      name: /1v1 battles only/i,
    });
    fireEvent.click(soloSwitch);
    expect(screen.getByTestId("emcee-metadata-row").textContent).toContain(
      "10W–2L"
    );
    expect(pushMock).not.toHaveBeenCalled();

    // Turning off 1v1 battles only restores overall 12W–3L cleanly
    fireEvent.click(soloSwitch);
    expect(screen.getByTestId("emcee-metadata-row").textContent).toContain(
      "12W–3L"
    );
  });

  it("forwards all content filters and soloWinLoss to loadMoreEmcees and renders text-only infinite scroll footer", async () => {
    const { container } = render(
      <InfiniteEmceesGrid
        initialEmcees={sampleEmcees}
        totalCount={30}
        avatarless="hide"
        zeroBattles="hide"
        nonTournament="hide"
        nonWinners="hide"
        soloWinLoss
        availableCrews={["Old Gods"]}
        availableRegions={["Manila"]}
      />
    );

    expect(screen.getByText(/loading emcees\.\.\./i)).toBeInTheDocument();
    expect(container.querySelector(".animate-spin")).toBeNull();

    intersectionCallback?.([{ isIntersecting: true }]);

    await waitFor(() => {
      expect(loadMoreEmceesMock).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 2,
          avatarless: "hide",
          zeroBattles: "hide",
          nonTournament: "hide",
          nonWinners: "hide",
          soloWinLoss: "true",
        })
      );
    });
  });

  it("renders emcee-standard, emcee-compact, and emcee-avatars ArchiveBrowserSkeleton with real toolbar labels and view-matched cards", () => {
    const { container, rerender } = render(
      <ArchiveBrowserSkeleton
        mode="emcee-standard"
        loadingLabel="Loading emcees..."
        searchPlaceholder="Search emcees..."
        filterLabels={["Crew", "Region", "Battles"]}
        testId="emcees-archive-skeleton"
        cardTestId="emcee-skeleton-card"
      />
    );

    expect(screen.getByTestId("emcees-archive-skeleton")).toHaveAttribute(
      "aria-busy",
      "true"
    );
    expect(screen.getByTestId("emcees-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "emcee-standard"
    );
    expect(screen.getByText(/loading emcees\.\.\./i)).toBeInTheDocument();
    expect(screen.getByText("Crew")).toBeInTheDocument();
    expect(screen.getByText("Region")).toBeInTheDocument();
    expect(screen.getByText("Battles")).toBeInTheDocument();
    expect(screen.getByText("Sort By")).toBeInTheDocument();
    expect(screen.getByTestId("archive-skeleton-grid").className).toContain(
      "xl:grid-cols-5"
    );
    const standardCards = screen.getAllByTestId("emcee-skeleton-card");
    expect(standardCards).toHaveLength(10);
    expect(standardCards[0].className).toContain("aspect-[4/5]");
    expect(container.querySelector(".animate-spin")).toBeNull();

    rerender(
      <ArchiveBrowserSkeleton
        mode="emcee-compact"
        loadingLabel="Loading emcees..."
        searchPlaceholder="Search emcees..."
        filterLabels={["Crew", "Region", "Battles"]}
        testId="emcees-archive-skeleton"
        cardTestId="emcee-skeleton-card"
      />
    );

    expect(screen.getByTestId("emcees-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "emcee-compact"
    );
    expect(screen.getByTestId("archive-skeleton-grid").className).toContain(
      "xl:grid-cols-6"
    );
    const compactCards = screen.getAllByTestId("emcee-skeleton-card");
    expect(compactCards).toHaveLength(12);
    expect(compactCards[0].className).toContain("aspect-square");

    rerender(
      <ArchiveBrowserSkeleton
        mode="emcee-avatars"
        loadingLabel="Loading emcees..."
        searchPlaceholder="Search emcees..."
        filterLabels={["Crew", "Region", "Battles"]}
        testId="emcees-archive-skeleton"
        cardTestId="emcee-skeleton-card"
      />
    );

    expect(screen.getByTestId("emcees-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "emcee-avatars"
    );
    expect(screen.getByTestId("archive-skeleton-grid").className).toContain(
      "xl:grid-cols-10"
    );
    const avatarCards = screen.getAllByTestId("emcee-skeleton-card");
    expect(avatarCards).toHaveLength(20);
    expect(avatarCards[0].className).toContain("aspect-square");
  });
});
