import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { MappedEvent } from "./data";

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
  usePathname: () => "/events/all",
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
  loadMoreEvents: vi.fn(async () => ({
    events: [],
    totalCount: 0,
    hasNextPage: false,
  })),
}));

import { InfiniteEventsGrid } from "./infinite-events-grid";
import { EventsArchiveSkeleton } from "./events-archive-skeleton";

const sampleEvents: MappedEvent[] = [
  {
    id: "e-1",
    eventName: "Ahon 15",
    slug: "ahon-15",
    date: "2024-12-14",
    dateMs: new Date("2024-12-14").getTime(),
    endDate: null,
    endDateMs: new Date("2024-12-14").getTime(),
    eventDates: ["2024-12-14"],
    yearInt: 2024,
    venueName: "The Tent at Villar Sipag",
    address: null,
    city: "Las Pinas",
    country: "Philippines",
    posterUrl: "https://cdn.test/ahon15-poster.jpg",
    posterAlt: "Ahon 15",
    posters: [
      {
        url: "https://cdn.test/ahon15-poster.jpg",
        alt: "Ahon 15",
        caption: "Ahon 15",
        isMain: true,
      },
    ],
    logoUrl: "https://cdn.test/ahon15-logo.png",
    logoAlt: "Ahon 15 Logo",
    organizations: [
      {
        id: "org-1",
        name: "FlipTop",
        slug: "fliptop",
        logo: "https://cdn.test/fliptop-logo.png",
      },
    ],
    organizationNames: ["FlipTop"],
    organizationName: "FlipTop",
    organizationSlug: "fliptop",
    organizationLogo: "https://cdn.test/fliptop-logo.png",
    seriesId: "s-ahon",
    seriesName: "Ahon",
    seriesSlug: "ahon",
    parentEventId: null,
    parentEventName: null,
    parentEventSlug: null,
    isSubEvent: false,
    childDaysCount: 0,
    battlesCount: 18,
    uploadedBattlesCount: 15,
    totalViews: 12400000,
    hasTournament: false,
    tournamentBattlesCount: 0,
    tournaments: [],
    searchIndex: "ahon 15 fliptop las pinas",
  },
];

describe("InfiniteEventsGrid", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.cookie = "events.viewMode=; path=/; max-age=0";
    pushMock.mockClear();
  });

  it("defaults to compact view and switches cleanly across Poster Grid, Poster, and Compact (with no Grid View) while syncing localStorage and cookie", () => {
    render(
      <InfiniteEventsGrid
        initialEvents={sampleEvents}
        totalCount={1}
        availableYears={["2024"]}
        availableLeagues={["FlipTop"]}
        availableCities={["Las Pinas"]}
        availableSeries={["Ahon"]}
      />
    );

    expect(screen.getByTestId("event-compact-card")).toBeInTheDocument();
    expect(screen.getByTestId("events-grid-container").className).toContain(
      "md:grid-cols-2 xl:grid-cols-3"
    );

    const posterButtons = screen.getAllByRole("button", { name: /^poster view$/i });
    const posterGridButtons = screen.getAllByRole("button", {
      name: /^poster grid view$/i,
    });
    const compactButtons = screen.getAllByRole("button", {
      name: /^compact view$/i,
    });

    expect(posterButtons).toHaveLength(2);
    expect(posterGridButtons).toHaveLength(2);
    expect(compactButtons).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /^grid view$/i })).not.toBeInTheDocument();
    expect(compactButtons[0]).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(posterButtons[0]);
    expect(posterButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByTestId("event-compact-card")).not.toBeInTheDocument();
    expect(window.localStorage.getItem("events.viewMode")).toBe("poster");
    expect(document.cookie).toContain("events.viewMode=poster");

    fireEvent.click(posterGridButtons[0]);
    expect(posterGridButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("events-grid-container").className).toContain(
      "xl:grid-cols-8"
    );
    expect(window.localStorage.getItem("events.viewMode")).toBe("poster-grid");
    expect(document.cookie).toContain("events.viewMode=poster-grid");

    fireEvent.click(compactButtons[0]);
    expect(compactButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("event-compact-card")).toBeInTheDocument();
    expect(window.localStorage.getItem("events.viewMode")).toBe("compact");
    expect(document.cookie).toContain("events.viewMode=compact");
  });

  it("migrates legacy localStorage events.viewMode='grid' cleanly to 'compact'", async () => {
    window.localStorage.setItem("events.viewMode", "grid");

    render(
      <InfiniteEventsGrid
        initialEvents={sampleEvents}
        totalCount={1}
        availableYears={["2024"]}
        availableLeagues={["FlipTop"]}
        availableCities={["Las Pinas"]}
        availableSeries={["Ahon"]}
      />
    );

    await waitFor(() => {
      expect(window.localStorage.getItem("events.viewMode")).toBe("compact");
    });
    expect(document.cookie).toContain("events.viewMode=compact");
    expect(screen.getByTestId("event-compact-card")).toBeInTheDocument();
  });

  it("initializes directly from SSR initialViewMode without flashing compact view", () => {
    render(
      <InfiniteEventsGrid
        initialEvents={sampleEvents}
        totalCount={1}
        initialViewMode="poster-grid"
        availableYears={["2024"]}
        availableLeagues={["FlipTop"]}
        availableCities={["Las Pinas"]}
        availableSeries={["Ahon"]}
      />
    );

    expect(screen.getByTestId("events-grid-container").className).toContain(
      "xl:grid-cols-8"
    );
    expect(screen.queryByTestId("event-compact-card")).not.toBeInTheDocument();
  });

  it("toggles Use event logo immediately on the client without router.push", async () => {
    render(
      <InfiniteEventsGrid
        initialEvents={sampleEvents}
        totalCount={1}
        availableYears={["2024"]}
        availableLeagues={["FlipTop"]}
        availableCities={["Las Pinas"]}
        availableSeries={["Ahon"]}
      />
    );

    expect(screen.getByAltText("Ahon 15")).toHaveAttribute(
      "src",
      "https://cdn.test/ahon15-poster.jpg"
    );

    const filtersTrigger = screen.getByText("Filters").closest('[role="button"]')!;
    fireEvent.pointerDown(filtersTrigger, { button: 0, ctrlKey: false });
    fireEvent.click(filtersTrigger);

    const logoSwitch = await screen.findByRole("switch", {
      name: /use event logo if existing/i,
    });
    fireEvent.click(logoSwitch);

    expect(screen.getByTestId("event-logo-backdrop")).toBeInTheDocument();
    expect(window.localStorage.getItem("events.useEventLogo")).toBe("true");
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("renders text-only infinite scroll footer with no spinner when more events exist", () => {
    const { container } = render(
      <InfiniteEventsGrid
        initialEvents={sampleEvents}
        totalCount={30}
        availableYears={["2024"]}
        availableLeagues={["FlipTop"]}
        availableCities={["Las Pinas"]}
        availableSeries={["Ahon"]}
      />
    );

    expect(screen.getByText(/loading events\.\.\./i)).toBeInTheDocument();
    expect(container.querySelector(".animate-spin")).toBeNull();
  });
});

describe("EventsArchiveSkeleton", () => {
  it("renders real toolbar chrome and view-matched skeleton cards across all 3 event view modes", () => {
    const { container, rerender } = render(<EventsArchiveSkeleton />);

    expect(screen.getByTestId("events-archive-skeleton")).toHaveAttribute(
      "aria-busy",
      "true"
    );
    expect(screen.getByTestId("events-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "event-compact"
    );
    expect(screen.getByText(/loading events\.\.\./i)).toBeInTheDocument();
    expect(screen.getByText("League")).toBeInTheDocument();
    expect(screen.getByText("Series")).toBeInTheDocument();
    expect(screen.getByText("City")).toBeInTheDocument();
    expect(screen.getByText("Year")).toBeInTheDocument();
    expect(screen.getByText("Sort By")).toBeInTheDocument();
    expect(screen.getByTestId("archive-skeleton-grid").className).toContain(
      "md:grid-cols-2 xl:grid-cols-3"
    );
    const compactCards = screen.getAllByTestId("event-skeleton-card");
    expect(compactCards).toHaveLength(9);
    expect(compactCards[0].className).toContain("flex-row");
    expect(container.querySelector(".animate-spin")).toBeNull();

    rerender(<EventsArchiveSkeleton viewMode="poster" />);
    expect(screen.getByTestId("events-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "event-poster"
    );
    expect(screen.getAllByTestId("event-skeleton-card")).toHaveLength(10);
    expect(screen.getAllByTestId("event-skeleton-card")[0].className).toContain(
      "aspect-[4/5]"
    );

    rerender(<EventsArchiveSkeleton viewMode="poster-grid" />);
    expect(screen.getByTestId("events-archive-skeleton")).toHaveAttribute(
      "data-view-mode",
      "event-poster-grid"
    );
    expect(screen.getByTestId("archive-skeleton-grid").className).toContain(
      "xl:grid-cols-8"
    );
    expect(screen.getAllByTestId("event-skeleton-card")).toHaveLength(16);
  });
});
