import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { MappedEvent } from "./data";
import { EventCardCompact } from "./event-card-compact";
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
  yearInt: 2024,
  venueName: "The Tent at Villar Sipag",
  city: "Las Pinas",
  country: "Philippines",
  posterUrl: "https://cdn.test/ahon15-poster.jpg",
  posterAlt: "Ahon 15",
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
  totalViews: 12400000,
  searchIndex: "ahon 15 fliptop las pinas",
};

describe("EventCardCompact", () => {
  it("renders poster hero, battle count + date metadata, hover venue/city, and clickable league + event icon links with underneath tooltips", () => {
    render(<EventCardCompact event={baseEvent} nowMs={NOW} />);

    // Card stretches to /event/<slug>
    const cardLink = screen.getByRole("link", { name: "Ahon 15" });
    expect(cardLink).toHaveAttribute("href", "/event/ahon-15");

    // Poster hero rendered by default
    expect(screen.getByAltText("Ahon 15")).toHaveAttribute(
      "src",
      "https://cdn.test/ahon15-poster.jpg"
    );

    // Metadata row shows battle count and formatted date
    const meta = screen.getByTestId("event-metadata-row");
    expect(meta.textContent).toContain("18 battles");
    expect(screen.getByTestId("event-primary-date")).toBeInTheDocument();

    // Hover metadata shows venue + city
    const hover = screen.getByTestId("event-hover-meta");
    expect(hover.textContent).toContain("The Tent at Villar Sipag");
    expect(hover.textContent).toContain("Las Pinas");

    // League icon links to /league/fliptop with underneath tooltip
    const leagueLink = screen.getByRole("link", { name: "FlipTop" });
    expect(leagueLink).toHaveAttribute("href", "/league/fliptop");
    expect(screen.getAllByTestId("event-tooltip-caret").length).toBeGreaterThan(0);
  });

  it("switches to centered event logo backdrop when useEventLogo is enabled and omits duplicate event icon", () => {
    render(<EventCardCompact event={baseEvent} useEventLogo nowMs={NOW} />);

    expect(screen.getByTestId("event-logo-backdrop")).toBeInTheDocument();
    expect(screen.getByAltText("Ahon 15 Logo")).toHaveAttribute(
      "src",
      "https://cdn.test/ahon15-logo.png"
    );
    expect(screen.queryByTestId("event-logo-icon")).not.toBeInTheDocument();
  });

  it("highlights upcoming events with amber border and Upcoming tag", () => {
    const upcomingEvent: MappedEvent = {
      ...baseEvent,
      date: "2025-12-20",
      dateMs: new Date("2025-12-20").getTime(),
      yearInt: 2025,
    };
    const { container } = render(
      <EventCardCompact event={upcomingEvent} nowMs={NOW} />
    );

    const article = container.querySelector("article")!;
    expect(article.className).toContain("border-amber-500/40");
    expect(screen.getByTestId("event-metadata-row").textContent).toContain(
      "Upcoming"
    );
  });

  it("renders minimal single-metric views row in dense grid mode when denseMetric='views'", () => {
    render(
      <EventCardCompact
        event={baseEvent}
        dense
        denseMetric="views"
        nowMs={NOW}
      />
    );

    const meta = screen.getByTestId("event-metadata-row");
    expect(meta.textContent).toContain("12.4M views");
    expect(meta.textContent).not.toContain("18 battles");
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
});
