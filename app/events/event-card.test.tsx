import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { MappedEvent } from "./data";
import { EventCardCompact, formatEventDates } from "./event-card-compact";
import { EventCardPoster } from "./event-card-poster";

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

const NOW = new Date("2025-06-01T00:00:00Z").getTime();

const baseEvent: MappedEvent = {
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
  address: "C5 Extension, Brgy. Pulang Lupa Uno",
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
};

describe("formatEventDates", () => {
  it("formats consecutive multi-day runs with en-dashes and non-consecutive multi-week dates with ampersands/commas", () => {
    // Single day & year-only fallback
    expect(formatEventDates(["2024-12-14"])).toBe("Dec 14, 2024");
    expect(formatEventDates([], null, null, 2023)).toBe("2023");

    // Consecutive multi-day runs (1-day gap)
    expect(formatEventDates(["2026-12-19", "2026-12-20"])).toBe(
      "Dec 19–20, 2026"
    );
    expect(formatEventDates(["2026-11-30", "2026-12-01"])).toBe(
      "Nov 30 – Dec 1, 2026"
    );
    expect(formatEventDates(["2025-12-31", "2026-01-01"])).toBe(
      "Dec 31, 2025 – Jan 1, 2026"
    );

    // Non-consecutive multi-day events across different weeks
    expect(formatEventDates(["2026-10-25", "2026-10-31"])).toBe(
      "Oct 25 & 31, 2026"
    );
    expect(formatEventDates(["2026-08-01", "2026-08-08"])).toBe(
      "Aug 1 & 8, 2026"
    );
    expect(formatEventDates(["2026-10-31", "2026-11-07"])).toBe(
      "Oct 31 & Nov 7, 2026"
    );
    expect(formatEventDates(["2025-12-28", "2026-01-04"])).toBe(
      "Dec 28, 2025 & Jan 4, 2026"
    );

    // 3+ scattered dates & mixed consecutive + gap
    expect(formatEventDates(["2026-08-01", "2026-08-08", "2026-08-15"])).toBe(
      "Aug 1, 8 & 15, 2026"
    );
    expect(formatEventDates(["2026-08-01", "2026-08-02", "2026-08-08"])).toBe(
      "Aug 1–2 & 8, 2026"
    );
    expect(formatEventDates(["2026-08-01", "2026-08-08", "2026-09-05"])).toBe(
      "Aug 1, 8 & Sep 5, 2026"
    );
  });
});

describe("EventCardCompact", () => {
  it("renders horizontal split layout with left 4:5 poster, visible date and venue/city, battle count, and clickable league links with underneath tooltips", () => {
    render(<EventCardCompact event={baseEvent} nowMs={NOW} />);

    // Card stretches to /event/<slug>
    const cardLink = screen.getByRole("link", { name: "Ahon 15" });
    expect(cardLink).toHaveAttribute("href", "/event/ahon-15");

    // Horizontal split structure with single unified blurred backdrop and inset framed poster (no divider seam)
    const card = screen.getByTestId("event-compact-card");
    expect(card.className).toContain("flex-row");
    expect(card.className).not.toContain("overflow-hidden");
    const backdrop = screen.getByTestId("event-compact-backdrop");
    expect(backdrop).toBeInTheDocument();
    expect(backdrop.querySelector("img")!.className).toContain("blur-2xl");
    expect(backdrop.querySelector("img")!.className).toContain("brightness-50");

    const media = screen.getByTestId("event-compact-media");
    expect(media.className).not.toContain("border-r");
    const posterFrame = screen.getByTestId("event-compact-poster-frame");
    expect(posterFrame.tagName).toBe("BUTTON");
    expect(posterFrame).toHaveAttribute("data-fit-mode", "wide");
    expect(posterFrame.className).toContain("border-0");
    expect(posterFrame.className).not.toContain("border-white/15");
    expect(screen.queryByTestId("event-logo-icon")).not.toBeInTheDocument();

    // Poster rendered uncropped by default in inset frame
    const posterImg = screen.getByAltText("Ahon 15") as HTMLImageElement;
    expect(posterImg).toHaveAttribute(
      "src",
      "https://cdn.test/ahon15-poster.jpg"
    );
    expect(posterImg.className).toContain("w-full h-auto");

    // Near-portrait load snaps inset frame to full-bleed 4:5 cover
    Object.defineProperty(posterImg, "naturalWidth", {
      value: 900,
      configurable: true,
    });
    Object.defineProperty(posterImg, "naturalHeight", {
      value: 1200,
      configurable: true,
    });
    fireEvent.load(posterImg);
    expect(screen.getByTestId("event-compact-poster-frame")).toHaveAttribute(
      "data-fit-mode",
      "cover"
    );

    // Date, default venue-only location, and hover full address are rendered cleanly
    expect(screen.getByTestId("event-primary-date")).toBeInTheDocument();
    const location = screen.getByTestId("event-location-row");
    expect(location.textContent).toContain("The Tent at Villar Sipag");
    expect(screen.getByTestId("event-hover-location").textContent).toBe(
      "C5 Extension, Brgy. Pulang Lupa Uno, Las Pinas"
    );

    // Bottom stats show 1 crisp primary stat (total views when > 0, no truncation) and hover shows upload progress
    const meta = screen.getByTestId("event-metadata-row");
    expect(meta.textContent).toContain("12.4M views");
    expect(meta.textContent).not.toContain("18 battles");
    expect(screen.getByTestId("event-hover-stats").textContent).toContain(
      "15/18 uploaded"
    );

    // League icon links to /league/fliptop with underneath tooltip
    const leagueLink = screen.getByRole("link", { name: "FlipTop" });
    expect(leagueLink).toHaveAttribute("href", "/league/fliptop");
    expect(screen.getAllByTestId("event-tooltip-caret").length).toBeGreaterThan(0);
  });

  it("switches left thumbnail to centered event logo when useEventLogo is enabled and omits duplicate event icon", () => {
    render(<EventCardCompact event={baseEvent} useEventLogo nowMs={NOW} />);

    expect(screen.getByTestId("event-logo-backdrop")).toBeInTheDocument();
    expect(screen.getByAltText("Ahon 15 Logo")).toHaveAttribute(
      "src",
      "https://cdn.test/ahon15-logo.png"
    );
    expect(screen.queryByTestId("event-logo-icon")).not.toBeInTheDocument();
  });

  it("highlights upcoming events with amber border and inline Upcoming badge", () => {
    const upcomingEvent: MappedEvent = {
      ...baseEvent,
      date: "2025-12-19",
      dateMs: new Date("2025-12-19").getTime(),
      endDate: "2025-12-20",
      endDateMs: new Date("2025-12-20").getTime(),
      eventDates: ["2025-12-19", "2025-12-20"],
      yearInt: 2025,
      hasTournament: true,
      tournamentBattlesCount: 2,
    };
    render(<EventCardCompact event={upcomingEvent} nowMs={NOW} />);

    // Amber border takes priority for upcoming, while keeping filled Trophy + count and multi-day date range
    expect(screen.getByTestId("event-compact-card").className).toContain(
      "border-amber-500/40"
    );
    expect(screen.getByTestId("event-upcoming-badge")).toHaveTextContent(
      /upcoming/i
    );
    expect(screen.getByTestId("event-primary-date")).toHaveTextContent(
      "Dec 19–20, 2025"
    );
    const indicator = screen.getByTestId("event-tournament-indicator");
    expect(indicator).toHaveTextContent("2");
    expect(indicator.textContent).not.toMatch(/tournament/i);
    expect(indicator).toHaveAttribute("aria-label", "2 tournament battles");
  });

  it("renders purple border, filled Trophy icon + battle count (no word), and clickable tournament icon link when event hosts tournament battles", () => {
    const tournamentEvent: MappedEvent = {
      ...baseEvent,
      hasTournament: true,
      tournamentBattlesCount: 4,
      tournaments: [
        {
          id: "t-1",
          name: "Isabuhay 2024",
          slug: "isabuhay-2024",
          logo: "https://cdn.test/isabuhay.png",
        },
      ],
    };
    render(<EventCardCompact event={tournamentEvent} nowMs={NOW} />);

    expect(screen.getByTestId("event-compact-card").className).toContain(
      "border-purple-500/40"
    );
    const indicator = screen.getByTestId("event-tournament-indicator");
    expect(indicator).toHaveTextContent("4");
    expect(indicator.textContent).not.toMatch(/tournament/i);
    expect(indicator).toHaveAttribute("aria-label", "4 tournament battles");
    const tournamentLink = screen.getByTestId("event-tournament-icon");
    expect(tournamentLink).toHaveAttribute("href", "/tournament/isabuhay-2024");
  });

  it("falls back to battle count when totalViews is 0 or metric='battles', and highlights full upload completion in emerald on hover", () => {
    const { rerender } = render(
      <EventCardCompact
        event={{ ...baseEvent, totalViews: 0, uploadedBattlesCount: 18 }}
        nowMs={NOW}
      />
    );

    expect(screen.getByTestId("event-metadata-row").textContent).toContain(
      "18 battles"
    );
    const hoverStats = screen.getByTestId("event-hover-stats");
    expect(hoverStats.textContent).toContain("18/18 uploaded");
    expect(hoverStats.querySelector("span")!.className).toContain(
      "text-emerald-400"
    );

    rerender(
      <EventCardCompact event={baseEvent} metric="battles" nowMs={NOW} />
    );
    expect(screen.getByTestId("event-metadata-row").textContent).toContain(
      "18 battles"
    );
    expect(screen.getByTestId("event-metadata-row").textContent).not.toContain(
      "12.4M views"
    );
  });

  it("does not display event series name in bottom stats fallback when event has 0 battles", () => {
    render(
      <EventCardCompact
        event={{
          ...baseEvent,
          battlesCount: 0,
          totalViews: 0,
          organizations: [],
          organizationName: null,
          seriesName: "Ahon",
        }}
        nowMs={NOW}
      />
    );

    expect(screen.getByTestId("event-metadata-row").textContent).not.toContain(
      "Ahon"
    );
    expect(screen.queryByTestId("event-logo-icon")).not.toBeInTheDocument();
  });

  it("opens the posters lightbox when clicking the compact poster thumbnail and supports multi-poster navigation", async () => {
    const multiPosterEvent: MappedEvent = {
      ...baseEvent,
      posters: [
        {
          url: "https://cdn.test/ahon15-poster.jpg",
          alt: "Ahon 15 Main",
          caption: "Ahon 15",
          credit: "FlipTop",
          isMain: true,
        },
        {
          url: "https://cdn.test/ahon15-day1.jpg",
          alt: "Ahon 15 Day 1",
          caption: "Ahon 15 Day 1",
          isMain: false,
        },
      ],
    };

    render(<EventCardCompact event={multiPosterEvent} nowMs={NOW} />);

    // Lightbox is closed initially
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Clicking the poster opens the lightbox with 1 / 2 counter
    const posterBtn = screen.getByTestId("event-compact-poster-frame");
    expect(posterBtn).toHaveAttribute(
      "aria-label",
      "View Ahon 15 posters (2)"
    );
    fireEvent.click(posterBtn);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(dialog.textContent).toContain("1 / 2");
    expect(dialog.textContent).toContain("FlipTop");

    // Advance to the second poster
    fireEvent.click(screen.getByRole("button", { name: /next image/i }));
    expect(dialog.textContent).toContain("2 / 2");
    expect(dialog.textContent).toContain("Ahon 15 Day 1");

    // Close the lightbox
    fireEvent.click(screen.getByRole("button", { name: /^close$/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("EventCardPoster", () => {
  it("renders a deep saturated blurred backdrop + vignette and puts border and hover strictly on the main poster frame", () => {
    const { container, rerender } = render(
      <EventCardPoster event={baseEvent} nowMs={NOW} />
    );
    const article = container.querySelector("article")!;
    expect(article.className).toContain("aspect-[4/5]");
    expect(article.className).not.toContain("border-neutral-800");

    const backdrop = screen.getByTestId("event-poster-backdrop");
    expect(backdrop).toHaveAttribute(
      "src",
      "https://cdn.test/ahon15-poster.jpg"
    );
    expect(backdrop).toHaveAttribute("aria-hidden", "true");
    expect(backdrop.className).toContain("blur-2xl");
    expect(backdrop.className).toContain("saturate-150");
    expect(backdrop.className).toContain("brightness-[0.3]");
    expect(backdrop.className).not.toContain("group-hover:");

    const vignette = screen.getByTestId("event-poster-vignette");
    expect(vignette.className).toContain("bg-gradient-to-b");

    const frame = screen.getByTestId("event-poster-frame");
    expect(frame.className).toContain("border-neutral-800");
    expect(frame.className).toContain("group-hover:border-neutral-500");

    const posterImg = screen.getByAltText("Ahon 15") as HTMLImageElement;
    expect(posterImg).toHaveAttribute(
      "src",
      "https://cdn.test/ahon15-poster.jpg"
    );
    expect(posterImg.className).toContain("w-full h-auto");
    expect(posterImg.className).toContain("group-hover:brightness-110");

    // Simulate a 16:9 wide flyer load -> stays in wide mode with ambient backdrop
    Object.defineProperty(posterImg, "naturalWidth", {
      value: 1600,
      configurable: true,
    });
    Object.defineProperty(posterImg, "naturalHeight", {
      value: 900,
      configurable: true,
    });
    fireEvent.load(posterImg);
    expect(screen.getByTestId("event-poster-frame")).toHaveAttribute(
      "data-fit-mode",
      "wide"
    );
    expect(screen.getByTestId("event-poster-backdrop")).toBeInTheDocument();

    // Simulate a 3:4 near-portrait poster load -> snaps cleanly to full-bleed cover
    Object.defineProperty(posterImg, "naturalWidth", {
      value: 900,
      configurable: true,
    });
    Object.defineProperty(posterImg, "naturalHeight", {
      value: 1200,
      configurable: true,
    });
    fireEvent.load(posterImg);
    expect(screen.getByTestId("event-poster-frame")).toHaveAttribute(
      "data-fit-mode",
      "cover"
    );
    expect(screen.getByAltText("Ahon 15").className).toContain("object-cover");
    expect(screen.queryByTestId("event-poster-backdrop")).not.toBeInTheDocument();

    // Posterless fallback retains 4:5 container and border
    rerender(
      <EventCardPoster
        event={{ ...baseEvent, posterUrl: null }}
        dense
        nowMs={NOW}
      />
    );
    expect(container.querySelector("article")!.className).toContain(
      "aspect-[4/5]"
    );
    expect(screen.getByTestId("event-poster-fallback")).toBeInTheDocument();
    expect(screen.getByText("Ahon 15")).toBeInTheDocument();
    expect(screen.getByText("2024")).toBeInTheDocument();
  });

  it("shows the Pulso tooltip with event name and smart date label on focus without native title attribute", async () => {
    render(
      <EventCardPoster
        event={{
          ...baseEvent,
          eventName: "Himakasan 2",
          date: "2026-10-25",
          endDate: "2026-10-31",
          eventDates: ["2026-10-25", "2026-10-31"],
          yearInt: 2026,
        }}
        nowMs={NOW}
      />
    );

    const link = screen.getByRole("link", { name: "Himakasan 2" });
    expect(link).not.toHaveAttribute("title");
    expect(link).toHaveAttribute("data-testid", "event-poster-frame");

    fireEvent.focus(link);
    const tooltip = await screen.findByTestId("poster-pulso-tooltip");
    expect(tooltip.textContent).toContain("Himakasan 2");
    expect(tooltip.textContent).toContain("Oct 25 & 31, 2026");
    expect(screen.getByTestId("poster-tooltip-caret")).toBeInTheDocument();
  });
});
