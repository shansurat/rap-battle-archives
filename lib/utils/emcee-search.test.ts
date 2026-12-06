import { describe, expect, it, vi } from "vitest";
import type { ScopedMutator } from "swr";
import {
  EmceeOption,
  escapeIlikePattern,
  filterAndRankEmceeOptions,
  getEmceeMatchRank,
  getMatchedEmceeAlias,
  invalidateEmceeOptionsCache,
  quotePostgrestFilterValue,
} from "./emcee-search";

const makeEmcee = (overrides: Partial<EmceeOption> & { id: string }): EmceeOption => ({
  stage_name: null,
  real_name: null,
  slug: null,
  aliases: null,
  status: "published",
  avatar_url: null,
  avatar_alt_text: null,
  battle_count: 0,
  organization_count: 0,
  crew_count: 0,
  ...overrides,
});

describe("emcee-search helpers", () => {
  it("ranks exact match RA #1 even behind 30+ alphabetical A-Q substring and real-name matches", () => {
    const alphabeticalDistractors: EmceeOption[] = Array.from({ length: 30 }, (_, index) => {
      const prefix = String.fromCharCode(65 + (index % 16)); // A-P
      return makeEmcee({
        id: `dist-${index}`,
        stage_name: `${prefix}ra-${index}`,
        real_name: `Abraham Ramos ${index}`,
        slug: `${prefix.toLowerCase()}ra-${index}`,
        battle_count: 40 - index,
      });
    });

    const flict = makeEmcee({
      id: "flict-g",
      stage_name: "Flict-G",
      real_name: "Raymond Rivera",
      battle_count: 35,
    });
    const abra = makeEmcee({
      id: "abra",
      stage_name: "Abra",
      battle_count: 50,
    });
    const kRam = makeEmcee({
      id: "k-ram",
      stage_name: "K-Ram",
      battle_count: 15,
    });
    const mcRa = makeEmcee({
      id: "mc-ra",
      stage_name: "MC RA",
      battle_count: 5,
    });
    const rapido = makeEmcee({
      id: "rapido",
      stage_name: "Rapido",
      battle_count: 30,
    });
    const raOne = makeEmcee({
      id: "ra-one",
      stage_name: "RA One",
      battle_count: 3,
    });
    const rDotA = makeEmcee({
      id: "r-dot-a",
      stage_name: "R.A.",
      battle_count: 4,
    });
    const exactRa = makeEmcee({
      id: "ra",
      stage_name: "RA",
      battle_count: 2,
    });

    const ranked = filterAndRankEmceeOptions(
      [...alphabeticalDistractors, flict, abra, kRam, mcRa, rapido, raOne, rDotA, exactRa],
      "RA",
    );

    expect(ranked[0].id).toBe("ra");
    expect(ranked[1].id).toBe("r-dot-a");
    expect(ranked[2].id).toBe("ra-one");
    expect(ranked[3].id).toBe("rapido");
    expect(ranked[4].id).toBe("mc-ra");
    expect(ranked[5].id).toBe("k-ram");
    expect(ranked.findIndex((e) => e.id === "abra")).toBeGreaterThan(
      ranked.findIndex((e) => e.id === "k-ram"),
    );
    expect(ranked.findIndex((e) => e.id === "flict-g")).toBeGreaterThan(
      ranked.findIndex((e) => e.id === "abra"),
    );
  });

  it("suppresses noisy mid-word real_name and slug matches on short <3 char queries", () => {
    const miranda = makeEmcee({
      id: "miranda",
      stage_name: "Loonie",
      real_name: "John Miranda",
      slug: "loonie-miranda",
    });
    const raymond = makeEmcee({
      id: "raymond",
      stage_name: "Flict-G",
      real_name: "Raymond Rivera",
      slug: "flict-g",
    });
    const slugToken = makeEmcee({
      id: "slug-ra",
      stage_name: "R.A.",
      slug: "mc-ra",
    });

    const twoChar = filterAndRankEmceeOptions([miranda, raymond, slugToken], "RA");
    expect(twoChar.map((e) => e.id)).toEqual(["slug-ra", "raymond"]);

    const fiveChar = filterAndRankEmceeOptions([miranda, raymond], "miran");
    expect(fiveChar.map((e) => e.id)).toEqual(["miranda"]);
  });

  it("prioritizes published and higher battle_count within the same match tier", () => {
    const draftRa = makeEmcee({
      id: "ra-draft",
      stage_name: "RA",
      status: "draft",
      battle_count: 0,
    });
    const lowBattleRa = makeEmcee({
      id: "ra-low",
      stage_name: "RA",
      status: "published",
      battle_count: 2,
    });
    const mainRa = makeEmcee({
      id: "ra-main",
      stage_name: "RA",
      status: "published",
      battle_count: 14,
    });

    const ranked = filterAndRankEmceeOptions([draftRa, lowBattleRa, mainRa], "ra");
    expect(ranked.map((e) => e.id)).toEqual(["ra-main", "ra-low", "ra-draft"]);
  });

  it("matches aliases and reports alias match hint only when stage_name did not match", () => {
    const aliasMatch = makeEmcee({
      id: "alias-ra",
      stage_name: "Rhythmic Assassin",
      aliases: ["RA", "Double R"],
      battle_count: 8,
    });
    const stageMatch = makeEmcee({
      id: "stage-ra",
      stage_name: "RA",
      aliases: ["Rhyme Artist"],
      battle_count: 8,
    });

    expect(getEmceeMatchRank(aliasMatch, "RA")).toBe(2);
    expect(getMatchedEmceeAlias(aliasMatch, "RA")).toBe("RA");
    expect(getMatchedEmceeAlias(stageMatch, "RA")).toBeNull();
  });

  it("handles BLKD <-> B.L.K.D. normalized matching and special characters safely", () => {
    const blkd = makeEmcee({
      id: "blkd",
      stage_name: "B.L.K.D.",
      battle_count: 20,
    });
    const special = makeEmcee({
      id: "special",
      stage_name: "50% (Test)_1",
      battle_count: 1,
    });

    expect(getEmceeMatchRank(blkd, "BLKD")).toBe(1);
    expect(getEmceeMatchRank(special, "50% (Test)_1")).toBe(0);
    expect(escapeIlikePattern("50%_\\ra")).toBe("50\\%\\_\\\\ra");
    expect(quotePostgrestFilterValue('RA, "test" (1)')).toBe('"RA, \\"test\\" (1)"');
  });

  it("avoids matching mid-word substrings on 1-character queries", () => {
    const rapido = makeEmcee({ id: "rapido", stage_name: "Rapido" });
    const abra = makeEmcee({ id: "abra", stage_name: "Abra" });

    const oneChar = filterAndRankEmceeOptions([abra, rapido], "r");
    expect(oneChar.map((e) => e.id)).toEqual(["rapido"]);
  });

  it("invalidates both array and string SWR cache keys for dropdown-emcee-options", () => {
    const mutateMock = vi.fn();
    invalidateEmceeOptionsCache(mutateMock as unknown as ScopedMutator);

    expect(mutateMock).toHaveBeenCalledTimes(1);
    const matcher = mutateMock.mock.calls[0][0] as (key: unknown) => boolean;
    expect(matcher(["dropdown-emcee-options", "RA", 30, false])).toBe(true);
    expect(matcher("dropdown-emcee-options")).toBe(true);
    expect(matcher("admin-emcees")).toBe(false);
  });
});
