import { describe, expect, it } from "vitest";
import type { MappedEvent } from "./data";
import { filterAndSortEvents } from "./filter-events";

const NOW = new Date("2025-06-01T00:00:00Z").getTime();

function makeEvent(overrides: Partial<MappedEvent>): MappedEvent {
  const base: MappedEvent = {
    id: "e-default",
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
    posterUrl: "https://cdn.test/ahon15.jpg",
    posterAlt: "Ahon 15",
    posters: [],
    logoUrl: "https://cdn.test/ahon-logo.png",
    logoAlt: "Ahon 15",
    organizations: [
      { id: "org-1", name: "FlipTop", slug: "fliptop", logo: "https://cdn.test/ft.png" },
    ],
    organizationNames: ["FlipTop"],
    organizationName: "FlipTop",
    organizationSlug: "fliptop",
    organizationLogo: "https://cdn.test/ft.png",
    seriesId: "s-ahon",
    seriesName: "Ahon",
    seriesSlug: "ahon",
    parentEventId: null,
    parentEventName: null,
    parentEventSlug: null,
    isSubEvent: false,
    childDaysCount: 0,
    battlesCount: 18,
    uploadedBattlesCount: 18,
    totalViews: 12000000,
    hasTournament: false,
    tournamentBattlesCount: 0,
    tournaments: [],
    searchIndex: "ahon 15 the tent at villar sipag las pinas philippines ahon fliptop 2024",
  };
  return { ...base, ...overrides };
}

const sampleEvents: MappedEvent[] = [
  makeEvent({
    id: "e-1",
    eventName: "Ahon 15",
    slug: "ahon-15",
    date: "2024-12-14",
    dateMs: new Date("2024-12-14").getTime(),
    endDate: null,
    endDateMs: new Date("2024-12-14").getTime(),
    eventDates: ["2024-12-14"],
    yearInt: 2024,
    city: "Las Pinas",
    seriesName: "Ahon",
    battlesCount: 18,
    uploadedBattlesCount: 18,
    totalViews: 12000000,
  }),
  makeEvent({
    id: "e-2",
    eventName: "Ahon 15 Day 1",
    slug: "ahon-15-day-1",
    date: "2024-12-13",
    dateMs: new Date("2024-12-13").getTime(),
    yearInt: 2024,
    city: "Las Pinas",
    seriesName: "Ahon",
    parentEventId: "e-1",
    parentEventName: "Ahon 15",
    isSubEvent: true,
    battlesCount: 9,
    totalViews: 6500000,
    searchIndex: "ahon 15 day 1 las pinas ahon fliptop 2024",
  }),
  makeEvent({
    id: "e-3",
    eventName: "Gubat 14",
    slug: "gubat-14",
    date: "2025-09-20",
    dateMs: new Date("2025-09-20").getTime(),
    endDate: "2025-09-21",
    endDateMs: new Date("2025-09-21").getTime(),
    eventDates: ["2025-09-20", "2025-09-21"],
    yearInt: 2025,
    venueName: "Cebu Coliseum",
    city: "Cebu",
    seriesName: "Gubat",
    posterUrl: null,
    battlesCount: 0,
    totalViews: 0,
    organizations: [
      { id: "org-1", name: "FlipTop", slug: "fliptop", logo: null },
      { id: "org-2", name: "Motus", slug: "motus", logo: null },
    ],
    organizationNames: ["FlipTop", "Motus"],
    organizationName: "FlipTop",
    searchIndex: "gubat 14 cebu coliseum cebu gubat fliptop motus 2025",
  }),
  makeEvent({
    id: "e-4",
    eventName: "Bwelta Balentong 11",
    slug: "bwelta-balentong-11",
    date: null,
    dateMs: 0,
    endDate: null,
    endDateMs: 0,
    eventDates: [],
    yearInt: 2023,
    city: "Mandaluyong",
    seriesName: "Bwelta Balentong",
    battlesCount: 12,
    totalViews: 18000000,
    searchIndex: "bwelta balentong 11 mandaluyong fliptop 2023",
  }),
];

describe("filterAndSortEvents", () => {
  it("hides multi-day sub-events by default, sorts by date descending, and places undated events at the end without mutating input", () => {
    const originalOrder = sampleEvents.map((e) => e.id);
    const result = filterAndSortEvents(sampleEvents, { nowMs: NOW });

    expect(result.map((e) => e.id)).toEqual(["e-3", "e-1", "e-4"]);
    expect(sampleEvents.map((e) => e.id)).toEqual(originalOrder);
  });

  it("filters by searchQuery, year, upcoming, league (collab-aware), city, and series", () => {
    expect(
      filterAndSortEvents(sampleEvents, { searchQuery: "cebu", nowMs: NOW }).map(
        (e) => e.id
      )
    ).toEqual(["e-3"]);

    expect(
      filterAndSortEvents(sampleEvents, { year: "upcoming", nowMs: NOW }).map(
        (e) => e.id
      )
    ).toEqual(["e-3"]);

    expect(
      filterAndSortEvents(sampleEvents, {
        year: "2024",
        subEvents: "show",
        nowMs: NOW,
      }).map((e) => e.id)
    ).toEqual(["e-1", "e-2"]);

    expect(
      filterAndSortEvents(sampleEvents, { league: "Motus", nowMs: NOW }).map(
        (e) => e.id
      )
    ).toEqual(["e-3"]);

    expect(
      filterAndSortEvents(sampleEvents, { city: "Mandaluyong", nowMs: NOW }).map(
        (e) => e.id
      )
    ).toEqual(["e-4"]);

    expect(
      filterAndSortEvents(sampleEvents, { series: "Ahon", nowMs: NOW }).map(
        (e) => e.id
      )
    ).toEqual(["e-1"]);
  });

  it("applies Eye menu content filters (upcoming, empty, posterless, subEvents)", () => {
    expect(
      filterAndSortEvents(sampleEvents, {
        upcoming: "hide",
        subEvents: "show",
        nowMs: NOW,
      }).map((e) => e.id)
    ).toEqual(["e-1", "e-2", "e-4"]);

    expect(
      filterAndSortEvents(sampleEvents, {
        empty: "hide",
        subEvents: "show",
        nowMs: NOW,
      }).map((e) => e.id)
    ).toEqual(["e-1", "e-2", "e-4"]);

    expect(
      filterAndSortEvents(sampleEvents, {
        posterless: "hide",
        subEvents: "show",
        nowMs: NOW,
      }).map((e) => e.id)
    ).toEqual(["e-1", "e-2", "e-4"]);

    expect(
      filterAndSortEvents(sampleEvents, { subEvents: "show", nowMs: NOW }).map(
        (e) => e.id
      )
    ).toEqual(["e-3", "e-1", "e-2", "e-4"]);
  });

  it("sorts cleanly by name, battles, views, and date ascending", () => {
    expect(
      filterAndSortEvents(sampleEvents, {
        sortBy: "name",
        sortOrder: "asc",
        subEvents: "show",
        nowMs: NOW,
      }).map((e) => e.id)
    ).toEqual(["e-1", "e-2", "e-4", "e-3"]);

    expect(
      filterAndSortEvents(sampleEvents, {
        sortBy: "battles",
        sortOrder: "desc",
        subEvents: "show",
        nowMs: NOW,
      }).map((e) => e.id)
    ).toEqual(["e-1", "e-4", "e-2", "e-3"]);

    expect(
      filterAndSortEvents(sampleEvents, {
        sortBy: "views",
        sortOrder: "desc",
        subEvents: "show",
        nowMs: NOW,
      }).map((e) => e.id)
    ).toEqual(["e-4", "e-1", "e-2", "e-3"]);

    expect(
      filterAndSortEvents(sampleEvents, {
        sortBy: "date",
        sortOrder: "asc",
        subEvents: "show",
        nowMs: NOW,
      }).map((e) => e.id)
    ).toEqual(["e-2", "e-1", "e-3", "e-4"]);
  });
});
