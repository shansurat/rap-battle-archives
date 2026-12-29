import { describe, expect, it } from "vitest";
import {
  filterAndSortEmcees,
  resolveEmceeWinLossRecord,
} from "./filter-emcees";

const fixtureEmcees = [
  {
    id: "e-1",
    slug: "abaddon",
    stageName: "Abaddon",
    searchIndex: "abaddon",
    hometown: "Manila",
    avatarUrl: "https://cdn.test/abaddon.jpg",
    crews: [{ name: "3GS", slug: "3gs" }],
    battlesCount: 18,
    tournamentsCount: 2,
    tournamentsWon: 0,
    totalViews: 5000000,
    wins: 10,
    losses: 6,
    draws: 0,
    wins1v1: 8,
    losses1v1: 4,
    draws1v1: 0,
  },
  {
    id: "e-2",
    slug: "ra",
    stageName: "RA",
    searchIndex: "ra",
    hometown: "Cebu",
    avatarUrl: null,
    crews: [],
    battlesCount: 0,
    tournamentsCount: 0,
    tournamentsWon: 0,
    totalViews: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    wins1v1: 0,
    losses1v1: 0,
    draws1v1: 0,
  },
  {
    id: "e-3",
    slug: "abra",
    stageName: "Abra",
    searchIndex: "abra",
    hometown: "Manila",
    avatarUrl: "https://cdn.test/abra.jpg",
    crews: [{ name: "LDP", slug: "ldp" }],
    battlesCount: 12,
    tournamentsCount: 3,
    tournamentsWon: 1,
    totalViews: 12000000,
    wins: 9,
    losses: 3,
    draws: 0,
    wins1v1: 7,
    losses1v1: 2,
    draws1v1: 0,
  },
  {
    id: "e-4",
    slug: "rapido",
    stageName: "Rapido",
    searchIndex: "rapido",
    hometown: "Cavite",
    avatarUrl: "https://cdn.test/rapido.jpg",
    crews: [],
    battlesCount: 14,
    tournamentsCount: 1,
    tournamentsWon: 0,
    totalViews: 3000000,
    wins: 6,
    losses: 5,
    draws: 0,
    wins1v1: 5,
    losses1v1: 5,
    draws1v1: 0,
  },
];

describe("filterAndSortEmcees", () => {
  it("does not mutate the cached input array when sorting", () => {
    const originalOrder = fixtureEmcees.map((e) => e.id);
    const sorted = filterAndSortEmcees(fixtureEmcees, {
      sortBy: "views",
      sortOrder: "desc",
    });

    expect(sorted.map((e) => e.id)).toEqual(["e-3", "e-1", "e-4", "e-2"]);
    expect(fixtureEmcees.map((e) => e.id)).toEqual(originalOrder);
  });

  it("ranks exact name match above prefix and substring matches when searching", () => {
    const result = filterAndSortEmcees(fixtureEmcees, {
      searchQuery: "ra",
      sortBy: "name",
      sortOrder: "asc",
    });

    expect(result.map((e) => e.stageName)).toEqual(["RA", "Rapido", "Abra"]);
  });

  it("applies avatarless, zeroBattles, nonTournament, nonWinners, crew, region, and battleRange filters", () => {
    expect(
      filterAndSortEmcees(fixtureEmcees, { avatarless: "hide" }).map(
        (e) => e.id
      )
    ).toEqual(["e-1", "e-3", "e-4"]);

    expect(
      filterAndSortEmcees(fixtureEmcees, { zeroBattles: "hide" }).map(
        (e) => e.id
      )
    ).toEqual(["e-1", "e-3", "e-4"]);

    expect(
      filterAndSortEmcees(fixtureEmcees, { nonTournament: "hide" }).map(
        (e) => e.id
      )
    ).toEqual(["e-1", "e-3", "e-4"]);

    expect(
      filterAndSortEmcees(fixtureEmcees, { nonWinners: "hide" }).map(
        (e) => e.id
      )
    ).toEqual(["e-3"]);

    expect(
      filterAndSortEmcees(fixtureEmcees, {
        crew: "3GS",
        region: "Manila",
        battleRange: "15-20",
      }).map((e) => e.id)
    ).toEqual(["e-1"]);
  });

  it("switches reversibly between all and 1v1 win/loss records without losing overall counts", () => {
    const solo = resolveEmceeWinLossRecord(fixtureEmcees[0], true);
    expect(solo.wins).toBe(8);
    expect(solo.losses).toBe(4);

    const restored = resolveEmceeWinLossRecord(solo, false);
    expect(restored.wins).toBe(10);
    expect(restored.losses).toBe(6);
  });

  it("sorts by battlesCount with deterministic totalViews and stageName tie-breakers", () => {
    const tiedFixture = [
      { id: "a", stageName: "Jonas", battlesCount: 44, totalViews: 10_000_000 },
      { id: "b", stageName: "Poison13", battlesCount: 45, totalViews: 8_000_000 },
      { id: "c", stageName: "M Zhayt", battlesCount: 45, totalViews: 12_000_000 },
      { id: "d", stageName: "Pistolero", battlesCount: 44, totalViews: 10_000_000 },
    ];

    const desc = filterAndSortEmcees(tiedFixture, {
      sortBy: "battles",
      sortOrder: "desc",
    });
    expect(desc.map((e) => e.stageName)).toEqual([
      "M Zhayt",
      "Poison13",
      "Jonas",
      "Pistolero",
    ]);

    const asc = filterAndSortEmcees(tiedFixture, {
      sortBy: "battles",
      sortOrder: "asc",
    });
    expect(asc.map((e) => e.stageName)).toEqual([
      "Jonas",
      "Pistolero",
      "Poison13",
      "M Zhayt",
    ]);
  });
});
