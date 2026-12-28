import { describe, expect, it } from "vitest";
import type { MappedTournament } from "./data";
import {
  filterAndSortTournaments,
  isOngoingTournament,
} from "./filter-tournaments";

const CURRENT_YEAR = 2026;

function makeTournament(
  overrides: Partial<MappedTournament>
): MappedTournament {
  const base: MappedTournament = {
    id: "t-default",
    name: "Isabuhay 2024",
    slug: "isabuhay-2024",
    yearInt: 2024,
    posterUrl: "https://cdn.test/isabuhay-2024.jpg",
    posterAlt: "Isabuhay 2024",
    posters: [],
    logoUrl: "https://cdn.test/isabuhay-logo.png",
    logoAlt: "Isabuhay 2024 Logo",
    organizationId: "org-1",
    organizationName: "FlipTop",
    organizationSlug: "fliptop",
    organizationLogo: "https://cdn.test/fliptop.png",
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
    searchIndex: "isabuhay 2024 2024 fliptop isabuhay gl vitrum",
  };
  return { ...base, ...overrides };
}

const sampleTournaments: MappedTournament[] = [
  makeTournament({
    id: "t-1",
    name: "Isabuhay 2024",
    slug: "isabuhay-2024",
    yearInt: 2024,
    organizationName: "FlipTop",
    seriesName: "Isabuhay",
    champions: [{ id: "em-1", stageName: "GL", slug: "gl" }],
    championNames: "GL",
    runnerUps: [{ id: "em-2", stageName: "Vitrum", slug: "vitrum" }],
    runnerUpNames: "Vitrum",
    isCompleted: true,
    battlesCount: 15,
    uploadedBattlesCount: 15,
    totalViews: 28400000,
    searchIndex: "isabuhay 2024 fliptop isabuhay gl vitrum",
  }),
  makeTournament({
    id: "t-2",
    name: "Isabuhay 2026",
    slug: "isabuhay-2026",
    yearInt: 2026,
    organizationName: "FlipTop",
    seriesName: "Isabuhay",
    champions: [],
    championNames: null,
    runnerUps: [],
    runnerUpNames: null,
    isCompleted: false,
    posterUrl: null,
    battlesCount: 0,
    uploadedBattlesCount: 0,
    totalViews: 0,
    searchIndex: "isabuhay 2026 fliptop isabuhay",
  }),
  makeTournament({
    id: "t-3",
    name: "Pedestal 5",
    slug: "pedestal-5",
    yearInt: 2025,
    organizationName: "Motus",
    seriesName: "Pedestal",
    champions: [
      { id: "em-3", stageName: "Katana", slug: "katana" },
      { id: "em-4", stageName: "M Zhayt", slug: "m-zhayt" },
    ],
    championNames: "Katana & M Zhayt",
    runnerUps: [],
    runnerUpNames: null,
    isCompleted: true,
    battlesCount: 19,
    uploadedBattlesCount: 14,
    totalViews: 9500000,
    searchIndex: "pedestal 5 2025 motus pedestal katana m zhayt",
  }),
  makeTournament({
    id: "t-4",
    name: "Legacy Invitational",
    slug: "legacy-invitational",
    yearInt: null,
    organizationName: "PSP",
    seriesName: null,
    champions: [],
    championNames: null,
    runnerUps: [],
    runnerUpNames: null,
    isCompleted: false,
    battlesCount: 7,
    uploadedBattlesCount: 7,
    totalViews: 41000000,
    searchIndex: "legacy invitational psp",
  }),
];

describe("isOngoingTournament", () => {
  it("marks current/future uncompleted tournaments as ongoing and excludes past or completed ones", () => {
    expect(isOngoingTournament(sampleTournaments[1], CURRENT_YEAR)).toBe(true);
    expect(isOngoingTournament(sampleTournaments[0], CURRENT_YEAR)).toBe(false);
    expect(isOngoingTournament(sampleTournaments[3], CURRENT_YEAR)).toBe(false);
    expect(
      isOngoingTournament(
        { isCompleted: false, yearInt: 2021 },
        CURRENT_YEAR
      )
    ).toBe(false);
  });
});

describe("filterAndSortTournaments", () => {
  it("sorts by year descending with un-yeared tournaments at the end without mutating input", () => {
    const originalOrder = sampleTournaments.map((t) => t.id);
    const result = filterAndSortTournaments(sampleTournaments, {
      currentYear: CURRENT_YEAR,
    });

    expect(result.map((t) => t.id)).toEqual(["t-2", "t-3", "t-1", "t-4"]);
    expect(sampleTournaments.map((t) => t.id)).toEqual(originalOrder);
  });

  it("filters by searchQuery (including champion/runner-up), year, ongoing, league, and series", () => {
    expect(
      filterAndSortTournaments(sampleTournaments, {
        searchQuery: "vitrum",
        currentYear: CURRENT_YEAR,
      }).map((t) => t.id)
    ).toEqual(["t-1"]);

    expect(
      filterAndSortTournaments(sampleTournaments, {
        year: "ongoing",
        currentYear: CURRENT_YEAR,
      }).map((t) => t.id)
    ).toEqual(["t-2"]);

    expect(
      filterAndSortTournaments(sampleTournaments, {
        year: "2025",
        currentYear: CURRENT_YEAR,
      }).map((t) => t.id)
    ).toEqual(["t-3"]);

    expect(
      filterAndSortTournaments(sampleTournaments, {
        league: "Motus",
        currentYear: CURRENT_YEAR,
      }).map((t) => t.id)
    ).toEqual(["t-3"]);

    expect(
      filterAndSortTournaments(sampleTournaments, {
        series: "Isabuhay",
        currentYear: CURRENT_YEAR,
      }).map((t) => t.id)
    ).toEqual(["t-2", "t-1"]);
  });

  it("applies Eye menu content filters (ongoing, completed, empty, posterless)", () => {
    expect(
      filterAndSortTournaments(sampleTournaments, {
        ongoing: "hide",
        currentYear: CURRENT_YEAR,
      }).map((t) => t.id)
    ).toEqual(["t-3", "t-1", "t-4"]);

    expect(
      filterAndSortTournaments(sampleTournaments, {
        completed: "hide",
        currentYear: CURRENT_YEAR,
      }).map((t) => t.id)
    ).toEqual(["t-2", "t-4"]);

    expect(
      filterAndSortTournaments(sampleTournaments, {
        empty: "hide",
        currentYear: CURRENT_YEAR,
      }).map((t) => t.id)
    ).toEqual(["t-3", "t-1", "t-4"]);

    expect(
      filterAndSortTournaments(sampleTournaments, {
        posterless: "hide",
        currentYear: CURRENT_YEAR,
      }).map((t) => t.id)
    ).toEqual(["t-3", "t-1", "t-4"]);
  });

  it("sorts cleanly by name, battles, views, and year ascending", () => {
    expect(
      filterAndSortTournaments(sampleTournaments, {
        sortBy: "name",
        sortOrder: "asc",
        currentYear: CURRENT_YEAR,
      }).map((t) => t.id)
    ).toEqual(["t-1", "t-2", "t-4", "t-3"]);

    expect(
      filterAndSortTournaments(sampleTournaments, {
        sortBy: "battles",
        sortOrder: "desc",
        currentYear: CURRENT_YEAR,
      }).map((t) => t.id)
    ).toEqual(["t-3", "t-1", "t-4", "t-2"]);

    expect(
      filterAndSortTournaments(sampleTournaments, {
        sortBy: "views",
        sortOrder: "desc",
        currentYear: CURRENT_YEAR,
      }).map((t) => t.id)
    ).toEqual(["t-4", "t-1", "t-3", "t-2"]);

    expect(
      filterAndSortTournaments(sampleTournaments, {
        sortBy: "year",
        sortOrder: "asc",
        currentYear: CURRENT_YEAR,
      }).map((t) => t.id)
    ).toEqual(["t-1", "t-3", "t-2", "t-4"]);
  });
});
