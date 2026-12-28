import { describe, expect, it } from "vitest";
import type { MappedLeague } from "./data";
import {
  filterAndSortLeagues,
  formatOperatingStatusLabel,
  formatOrganizationTypeLabel,
  getEstablishedEra,
  isInactiveLeague,
  normalizeLeagueSortBy,
} from "./filter-leagues";

const sampleLeagues: MappedLeague[] = [
  {
    id: "l-fliptop",
    name: "FlipTop Battle League",
    slug: "fliptop",
    aliases: ["FlipTop", "FBL"],
    founder: "Anygma",
    country: "Philippines",
    yearEstablished: 2010,
    organizationType: "league",
    operatingStatus: "active",
    createdAtMs: 1_700_000_000_000,
    logoUrl: "https://cdn.test/fliptop.png",
    logoAlt: "FlipTop Logo",
    battlesCount: 1200,
    eventsCount: 150,
    tournamentsCount: 14,
    divisionsCount: 5,
    totalViews: 2_500_000_000,
    subscriberCount: 8_200_000,
    channelViewCount: 2_900_000_000,
    searchIndex:
      "fliptop battle league fliptop fbl anygma philippines 2010 league active",
  },
  {
    id: "l-motus",
    name: "Motus Battle League",
    slug: "motus",
    aliases: ["Motus"],
    founder: "M Zhayt",
    country: "Philippines",
    yearEstablished: 2021,
    organizationType: "league",
    operatingStatus: "active",
    createdAtMs: 1_710_000_000_000,
    logoUrl: "https://cdn.test/motus.png",
    logoAlt: "Motus Logo",
    battlesCount: 320,
    eventsCount: 42,
    tournamentsCount: 6,
    divisionsCount: 2,
    totalViews: 85_000_000,
    subscriberCount: 410_000,
    channelViewCount: 95_000_000,
    searchIndex: "motus battle league motus m zhayt philippines 2021 league active",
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
  {
    id: "l-url",
    name: "Ultimate Rap League",
    slug: "url",
    aliases: ["URLTV", "SMACK"],
    founder: "Smack White",
    country: "United States",
    yearEstablished: 2009,
    organizationType: "league",
    operatingStatus: "active",
    createdAtMs: 1_680_000_000_000,
    logoUrl: "https://cdn.test/url.png",
    logoAlt: "URL Logo",
    battlesCount: 450,
    eventsCount: 65,
    tournamentsCount: 4,
    divisionsCount: 1,
    totalViews: 900_000_000,
    subscriberCount: 1_750_000,
    channelViewCount: 1_100_000_000,
    searchIndex:
      "ultimate rap league urltv smack smack white united states 2009 league active",
  },
  {
    id: "l-defunct",
    name: "Defunct Basement League",
    slug: "defunct-basement",
    aliases: [],
    founder: null,
    country: "Canada",
    yearEstablished: null,
    organizationType: "community",
    operatingStatus: "defunct",
    createdAtMs: 1_670_000_000_000,
    logoUrl: null,
    logoAlt: "Defunct Basement League",
    battlesCount: 0,
    eventsCount: 0,
    tournamentsCount: 0,
    divisionsCount: 0,
    totalViews: 0,
    subscriberCount: 0,
    channelViewCount: 0,
    searchIndex: "defunct basement league canada community defunct",
  },
];

describe("filter-leagues helpers", () => {
  it("normalizes sort keys and formats organization types, statuses, and eras", () => {
    expect(normalizeLeagueSortBy(undefined)).toBe("battles");
    expect(normalizeLeagueSortBy("invalid")).toBe("battles");
    expect(normalizeLeagueSortBy("subscribers")).toBe("subscribers");
    expect(normalizeLeagueSortBy("established")).toBe("established");

    expect(formatOrganizationTypeLabel("league")).toBe("League");
    expect(formatOrganizationTypeLabel("media_production")).toBe(
      "Media Production"
    );
    expect(formatOrganizationTypeLabel("custom_org")).toBe("Custom Org");

    expect(formatOperatingStatusLabel("active")).toBe("Active");
    expect(formatOperatingStatusLabel("hiatus")).toBe("Hiatus");
    expect(formatOperatingStatusLabel("defunct")).toBe("Defunct");
    expect(formatOperatingStatusLabel(null)).toBe("Unknown");

    expect(getEstablishedEra(2024)).toBe("2020s");
    expect(getEstablishedEra(2010)).toBe("2010s");
    expect(getEstablishedEra(2009)).toBe("2000s");
    expect(getEstablishedEra(1998)).toBe("Pre-2000");
    expect(getEstablishedEra(null)).toBeNull();

    expect(isInactiveLeague(sampleLeagues[0])).toBe(false);
    expect(isInactiveLeague(sampleLeagues[2])).toBe(true);
    expect(isInactiveLeague(sampleLeagues[4])).toBe(true);
  });
});

describe("filterAndSortLeagues", () => {
  it("searches across name, aliases, founder, country, and year", () => {
    expect(
      filterAndSortLeagues(sampleLeagues, { searchQuery: "fbl" }).map(
        (l) => l.id
      )
    ).toEqual(["l-fliptop"]);

    expect(
      filterAndSortLeagues(sampleLeagues, { searchQuery: "smack white" }).map(
        (l) => l.id
      )
    ).toEqual(["l-url"]);

    expect(
      filterAndSortLeagues(sampleLeagues, { searchQuery: "2021" }).map(
        (l) => l.id
      )
    ).toEqual(["l-motus"]);
  });

  it("filters by country, status, organization type, and established era", () => {
    expect(
      filterAndSortLeagues(sampleLeagues, { country: "United States" }).map(
        (l) => l.id
      )
    ).toEqual(["l-url"]);

    expect(
      filterAndSortLeagues(sampleLeagues, { status: "hiatus" }).map((l) => l.id)
    ).toEqual(["l-sunugan"]);

    expect(
      filterAndSortLeagues(sampleLeagues, { type: "media_production" }).map(
        (l) => l.id
      )
    ).toEqual(["l-sunugan"]);

    expect(
      filterAndSortLeagues(sampleLeagues, { era: "2000s" }).map((l) => l.id)
    ).toEqual(["l-url", "l-sunugan"]);
  });

  it("applies Eye menu content filters (inactive, nonLeague, empty, logoless)", () => {
    expect(
      filterAndSortLeagues(sampleLeagues, { inactive: "hide" }).map((l) => l.id)
    ).toEqual(["l-fliptop", "l-url", "l-motus"]);

    expect(
      filterAndSortLeagues(sampleLeagues, { nonLeague: "hide" }).map(
        (l) => l.id
      )
    ).toEqual(["l-fliptop", "l-url", "l-motus"]);

    expect(
      filterAndSortLeagues(sampleLeagues, { empty: "hide" }).map((l) => l.id)
    ).toEqual(["l-fliptop", "l-url", "l-motus", "l-sunugan"]);

    expect(
      filterAndSortLeagues(sampleLeagues, { logoless: "hide" }).map((l) => l.id)
    ).toEqual(["l-fliptop", "l-url", "l-motus", "l-sunugan"]);
  });

  it("sorts across all 7 sort modes with nulls sorted last for established year", () => {
    expect(
      filterAndSortLeagues(sampleLeagues, {
        sortBy: "battles",
        sortOrder: "desc",
      }).map((l) => l.id)
    ).toEqual(["l-fliptop", "l-url", "l-motus", "l-sunugan", "l-defunct"]);

    expect(
      filterAndSortLeagues(sampleLeagues, {
        sortBy: "events",
        sortOrder: "desc",
      }).map((l) => l.id)
    ).toEqual(["l-fliptop", "l-url", "l-motus", "l-sunugan", "l-defunct"]);

    expect(
      filterAndSortLeagues(sampleLeagues, {
        sortBy: "views",
        sortOrder: "desc",
      }).map((l) => l.id)
    ).toEqual(["l-fliptop", "l-url", "l-sunugan", "l-motus", "l-defunct"]);

    expect(
      filterAndSortLeagues(sampleLeagues, {
        sortBy: "subscribers",
        sortOrder: "desc",
      }).map((l) => l.id)
    ).toEqual(["l-fliptop", "l-url", "l-sunugan", "l-motus", "l-defunct"]);

    expect(
      filterAndSortLeagues(sampleLeagues, {
        sortBy: "tournaments",
        sortOrder: "desc",
      }).map((l) => l.id)
    ).toEqual(["l-fliptop", "l-motus", "l-url", "l-sunugan", "l-defunct"]);

    // Oldest established first, null year always last
    expect(
      filterAndSortLeagues(sampleLeagues, {
        sortBy: "established",
        sortOrder: "asc",
      }).map((l) => l.id)
    ).toEqual(["l-url", "l-sunugan", "l-fliptop", "l-motus", "l-defunct"]);

    // Newest established first, null year still last
    expect(
      filterAndSortLeagues(sampleLeagues, {
        sortBy: "established",
        sortOrder: "desc",
      }).map((l) => l.id)
    ).toEqual(["l-motus", "l-fliptop", "l-url", "l-sunugan", "l-defunct"]);

    expect(
      filterAndSortLeagues(sampleLeagues, {
        sortBy: "name",
        sortOrder: "asc",
      }).map((l) => l.id)
    ).toEqual(["l-defunct", "l-fliptop", "l-motus", "l-sunugan", "l-url"]);
  });
});
