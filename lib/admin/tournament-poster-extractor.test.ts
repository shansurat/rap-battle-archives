import { describe, expect, it } from "vitest";
import {
  isTbdName,
  normalizeBracketStage,
  normalizeTournamentExtraction,
} from "./tournament-poster-extractor";

describe("normalizeBracketStage", () => {
  it("normalizes common battle rap bracket labels to canonical stages", () => {
    expect(normalizeBracketStage("ELIMINATION", { bracketSize: 16 })).toBe(
      "Round of 16"
    );
    expect(normalizeBracketStage("Eliminations", { bracketSize: 32 })).toBe(
      "Round of 32"
    );
    expect(normalizeBracketStage("Quarters")).toBe("Quarterfinals");
    expect(normalizeBracketStage("QF")).toBe("Quarterfinals");
    expect(normalizeBracketStage("SEMIS")).toBe("Semifinals");
    expect(normalizeBracketStage("Grand Finals")).toBe("Finals");
    expect(normalizeBracketStage("Battle for 3rd Place")).toBe("3rd Place");
    expect(normalizeBracketStage("Wild Card")).toBe("Play-in");
  });
});

describe("isTbdName", () => {
  it("detects TBD placeholders and keeps real stage names", () => {
    expect(isTbdName("TBD")).toBe(true);
    expect(isTbdName("TBA")).toBe(true);
    expect(isTbdName("???")).toBe(true);
    expect(isTbdName("Winner of Match 1")).toBe(true);
    expect(isTbdName("Poison13")).toBe(false);
    expect(isTbdName("Keelan")).toBe(false);
  });
});

describe("normalizeTournamentExtraction", () => {
  it("cross-verifies winners from strike-through cues and next-round advancement, wires feeder edges, and keeps undecided Finals open", () => {
    const result = normalizeTournamentExtraction({
      league_name: "FlipTop",
      tournament_name: "Isabuhay 2026",
      bracket_size: 8,
      matchups: [
        {
          slot_key: "qf-1",
          stage: "Quarter Finals",
          round_index: 0,
          match_number: 1,
          bracket_side: "left",
          sides: [
            { team_side: "a", emcees: ["Shehyee"], is_eliminated: false },
            { team_side: "b", emcees: ["SlockOne"], is_eliminated: true },
          ],
        },
        {
          slot_key: "qf-2",
          stage: "Quarter Finals",
          round_index: 0,
          match_number: 2,
          bracket_side: "left",
          // Deliberately omit is_eliminated & winner_side to test next-round advancement inference
          sides: [
            { team_side: "a", emcees: ["Keelan"] },
            { team_side: "b", emcees: ["Ruffian"] },
          ],
        },
        {
          slot_key: "qf-3",
          stage: "Quarter Finals",
          round_index: 0,
          match_number: 3,
          bracket_side: "right",
          sides: [
            { team_side: "a", emcees: ["Poison13"], is_eliminated: false },
            { team_side: "b", emcees: ["Yuniko"], is_eliminated: true },
          ],
        },
        {
          slot_key: "qf-4",
          stage: "Quarter Finals",
          round_index: 0,
          match_number: 4,
          bracket_side: "right",
          sides: [
            { team_side: "a", emcees: ["Manda Baliw"], is_eliminated: false },
            { team_side: "b", emcees: ["Sak Maestro"], is_eliminated: true },
          ],
        },
        {
          slot_key: "sf-1",
          stage: "Semis",
          round_index: 1,
          match_number: 1,
          bracket_side: "left",
          sides: [
            { team_side: "a", emcees: ["Shehyee"], is_eliminated: true },
            { team_side: "b", emcees: ["Keelan"], is_eliminated: false },
          ],
        },
        {
          slot_key: "sf-2",
          stage: "Semis",
          round_index: 1,
          match_number: 2,
          bracket_side: "right",
          sides: [
            { team_side: "a", emcees: ["Poison13"], is_eliminated: false },
            { team_side: "b", emcees: ["Manda Baliw"], is_eliminated: true },
          ],
        },
        {
          slot_key: "finals-1",
          stage: "FINALS",
          round_index: 2,
          match_number: 1,
          bracket_side: "center",
          sides: [
            { team_side: "a", emcees: ["Keelan"], is_eliminated: false },
            { team_side: "b", emcees: ["Poison13"], is_eliminated: false },
          ],
        },
      ],
    });

    // Series & year inferred cleanly from title
    expect(result.series_name).toBe("Isabuhay");
    expect(result.year).toBe(2026);
    expect(result.matchups).toHaveLength(7);

    // Stages normalized & feeder links inferred automatically
    const qf1 = result.matchups.find((m) => m.slot_key === "qf-1")!;
    const qf2 = result.matchups.find((m) => m.slot_key === "qf-2")!;
    const sf1 = result.matchups.find((m) => m.slot_key === "sf-1")!;
    const finals = result.matchups.find((m) => m.slot_key === "finals-1")!;

    expect(qf1.stage).toBe("Quarterfinals");
    expect(qf1.feeds_into_slot_key).toBe("sf-1");
    expect(qf1.winner_side).toBe("a");

    // qf-2 had no strike-through flags, yet Keelan advancing into sf-1 infers winner_side = "a"
    expect(qf2.feeds_into_slot_key).toBe("sf-1");
    expect(qf2.winner_side).toBe("a");

    expect(sf1.stage).toBe("Semifinals");
    expect(sf1.feeds_into_slot_key).toBe("finals-1");
    expect(sf1.winner_side).toBe("b");

    // Undecided Finals stays open with empty placements
    expect(finals.stage).toBe("Finals");
    expect(finals.feeds_into_slot_key).toBeNull();
    expect(finals.winner_side).toBeNull();
    expect(result.champion_emcees).toEqual([]);
    expect(result.runner_up_emcees).toEqual([]);
  });

  it("derives 2v2 duo champion & runner-up placements from a decided Finals and handles TBD slots cleanly", () => {
    const result = normalizeTournamentExtraction({
      league_name: "FlipTop",
      tournament_name: "Dos Por Dos 2024",
      matchups: [
        // Completely empty TBD box -> dropped
        {
          slot_key: "empty-1",
          stage: "Semifinals",
          round_index: 0,
          match_number: 1,
          sides: [
            { team_side: "a", emcees: ["TBD"] },
            { team_side: "b", emcees: ["???"] },
          ],
        },
        // Single-sided TBD slot -> preserved with is_tbd = true
        {
          slot_key: "sf-2",
          stage: "Semifinals",
          round_index: 0,
          match_number: 2,
          sides: [
            { team_side: "a", emcees: ["Loonie", "Abra"] },
            { team_side: "b", emcees: ["TBD"] },
          ],
        },
        // Decided 2v2 Finals
        {
          slot_key: "finals-1",
          stage: "Finals",
          round_index: 1,
          match_number: 1,
          sides: [
            { team_side: "a", emcees: ["Loonie", "Abra"], is_eliminated: false },
            {
              team_side: "b",
              emcees: ["Shehyee", "Smugglaz"],
              is_eliminated: true,
            },
          ],
        },
      ],
    });

    expect(result.default_match_format).toBe("2v2");
    expect(result.matchups.map((m) => m.slot_key)).toEqual(["sf-2", "finals-1"]);

    const sf2 = result.matchups.find((m) => m.slot_key === "sf-2")!;
    expect(sf2.is_tbd).toBe(true);
    expect(sf2.winner_side).toBeNull();

    const finals = result.matchups.find((m) => m.slot_key === "finals-1")!;
    expect(finals.match_format).toBe("2v2");
    expect(finals.winner_side).toBe("a");
    expect(result.champion_emcees).toEqual(["Loonie", "Abra"]);
    expect(result.runner_up_emcees).toEqual(["Shehyee", "Smugglaz"]);
  });
});
