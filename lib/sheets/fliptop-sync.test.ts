import { describe, expect, it } from "vitest";
import {
  buildEventBackfillPlan,
  buildPhase1SyncPlan,
  extractYoutubeId,
  parseCsv,
  parseFliptopEventsRows,
  parseFliptopJudgesRows,
  parseFliptopMatchesRows,
  type DbBattleRecord,
  type DbEmceeRecord,
  type DbEventRecord,
  type DbJudgeRecord,
} from "./fliptop-sync";

function buildHeaderRows(): [string[], string[]] {
  const row0 = new Array<string>(63).fill("");
  row0[9] = "Event Details";
  row0[40] = "Judge 1";
  row0[42] = "Judge 2";
  row0[44] = "Judge 3";
  row0[46] = "Judge 4";
  row0[48] = "Judge 5";

  const row1 = new Array<string>(63).fill("");
  row1[0] = "#";
  row1[1] = "";
  row1[2] = "Emcee 🔵";
  row1[3] = "W-L";
  row1[4] = "Emcee 🔴";
  row1[5] = "W-L";
  row1[6] = "Emcee 🟡";
  row1[7] = "Emcee 🟢";
  row1[8] = "Emcee 🟣";
  row1[9] = "Event";
  row1[10] = "Series";
  row1[11] = "Billing";
  row1[12] = "Yr";
  row1[13] = "Cat";
  row1[14] = "Lang";
  row1[15] = "Views";
  row1[16] = "Winner 🏆";
  row1[17] = "";
  row1[18] = "VA";
  row1[19] = "VB";
  row1[20] = "VC";
  row1[21] = "VD";
  row1[22] = "VE";
  row1[23] = "Score";
  row1[24] = "Tourna";
  row1[26] = "YT Link";
  row1[40] = "Name";
  row1[41] = "Vote";
  row1[42] = "Name";
  row1[43] = "Vote";
  row1[44] = "Name";
  row1[45] = "Vote";
  row1[46] = "Name";
  row1[47] = "Vote";
  row1[48] = "Name";
  row1[49] = "Vote";
  row1[62] = "Event Date";
  return [row0, row1];
}

function makeSheetRow(overrides: Record<number, string>): string[] {
  const row = new Array<string>(63).fill("");
  for (const [idxStr, val] of Object.entries(overrides)) {
    row[Number(idxStr)] = val;
  }
  return row;
}

describe("fliptop-sync pure engine", () => {
  it("parses RFC-4180 CSV with embedded newlines and quoted commas", () => {
    const csv = `MC,"Last\nActive",Location\n"Anygma",2026,"Pasig, Metro Manila"\n"B-Roc","","Makati ""NCR"""`;
    const rows = parseCsv(csv);
    expect(rows).toEqual([
      ["MC", "Last\nActive", "Location"],
      ["Anygma", "2026", "Pasig, Metro Manila"],
      ["B-Roc", "", 'Makati "NCR"'],
    ]);
    expect(
      extractYoutubeId("https://www.youtube.com/watch?v=CBE74j5juP8&t=12s")
    ).toBe("CBE74j5juP8");
    expect(extractYoutubeId("https://youtu.be/1k6hPM09Qac")).toBe(
      "1k6hPM09Qac"
    );
    expect(extractYoutubeId("N/A")).toBeNull();
  });

  it("maps flipped color sides accurately, resolves emcees + verified guest judges + crowd/unknown, skips split-tie votes, and upgrades Unknown placeholders", () => {
    const [h0, h1] = buildHeaderRows();

    // Row 3: 1v1 where Sheet Blue = Vitrum & Red = Zend Luke,
    // BUT in DB team_side "a" = Zend Luke & team_side "b" = Vitrum (FLIPPED!).
    // Includes 1 split-tie judge vote (🔴 🔵 ⚪) and 1 verified non-battler guest judge (Anygma).
    const rowFlipped1v1 = makeSheetRow({
      0: "1345",
      1: "A1283",
      2: "Vitrum",
      4: "Zend Luke",
      9: "Second Sight 15 (Day 1)",
      10: "Second Sight",
      13: "1v1",
      14: "FIL",
      16: "Zend Luke",
      17: "🔴",
      23: "4-0",
      26: "https://www.youtube.com/watch?v=CBE74j5juP8",
      40: "Flict-G",
      41: "🔴 🔴 🔴",
      42: "Anygma",
      43: "🔴 🔵 🔴",
      44: "Tipsy D",
      45: "🔴 🔵 ⚪", // split tie -> skipped
      46: "(vox populi)",
      47: "⚪ 🔴 🔴",
      62: "2026-04-25",
    });

    // Row 4: 2v2 with existing Unknown-only judgments in DB -> should upgrade to named judges
    const row2v2Upgrade = makeSheetRow({
      0: "1341",
      1: "B77",
      2: "Shernan/Hazky",
      4: "CripLi/Towpher",
      9: "Second Sight 15 (Day 1)",
      13: "2v2",
      16: "CripLi/Towpher",
      17: "🔴",
      23: "3-0",
      26: "https://www.youtube.com/watch?v=OERJTazLFOk",
      40: "Flict-G",
      41: "🔴 🔴 🔴",
      42: "Tipsy D",
      43: "🔴 🔵 🔴",
      44: "Anygma",
      45: "⚪ ⚪ 🔴",
      62: "2026-04-25",
    });

    // Row 5: Unreleased N/A battle with "?" unknown judges -> matched via Event Date + Participants
    const rowUnreleased = makeSheetRow({
      0: "1459",
      1: "A1391",
      2: "Sur Henyo",
      4: "Mastafeat",
      9: "Ahon 17 (Day 2)",
      13: "1v1",
      16: "Sur Henyo",
      17: "🔵",
      23: "2-0",
      26: "N/A",
      40: "?",
      41: "🔵 🔵 🔵",
      42: "?",
      43: "🔵 🔵 🔵",
      62: "2026-12-20",
    });

    const parsedMatches = parseFliptopMatchesRows([
      h0,
      h1,
      rowFlipped1v1,
      row2v2Upgrade,
      rowUnreleased,
    ]);
    const verifiedGuests = parseFliptopJudgesRows([
      ["MC", "Division"],
      ["Anygma", "Metro Manila"],
      ["B-Roc", "Metro Manila"],
    ]);

    const dbEmcees: DbEmceeRecord[] = [
      { id: "em-flict", stage_name: "Flict G", aliases: ["Flict-G"] },
      { id: "em-tipsy", stage_name: "Tipsy D", aliases: null },
      { id: "em-masta", stage_name: "MastaFeat", aliases: null },
      { id: "em-sur", stage_name: "Sur Henyo", aliases: null },
    ];

    const dbJudges: DbJudgeRecord[] = [
      { id: "j-flict", emcee_id: "em-flict", guest_name: null },
      { id: "j-unknown", emcee_id: null, guest_name: "Unknown" },
    ];

    const dbBattles: DbBattleRecord[] = [
      {
        id: "b-flipped",
        slug: "zend-luke-vs-vitrum",
        name: null,
        match_format: "1v1",
        is_promo: false,
        is_tryout: false,
        winner: null,
        event_id: "ev-1",
        event_name: "Second Sight 15 (Day 1)",
        event_date: "2026-04-25",
        youtube_ids: ["CBE74j5juP8"],
        participants: [
          {
            id: "p1",
            team_side: "a",
            emcee_id: "em-zend",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Zend Luke",
            emcee_aliases: null,
          },
          {
            id: "p2",
            team_side: "b",
            emcee_id: "em-vitrum",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Vitrum",
            emcee_aliases: null,
          },
        ],
        judgments: [],
      },
      {
        id: "b-2v2",
        slug: "shernan-hazky-vs-cripli-towpher",
        name: null,
        match_format: "2v2",
        is_promo: false,
        is_tryout: false,
        winner: ["b"],
        event_id: "ev-1",
        event_name: "Second Sight 15 (Day 1)",
        event_date: "2026-04-25",
        youtube_ids: ["OERJTazLFOk"],
        participants: [
          {
            id: "p3",
            team_side: "a",
            emcee_id: "em-shernan",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Shernan",
            emcee_aliases: null,
          },
          {
            id: "p4",
            team_side: "a",
            emcee_id: "em-hazky",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Hazky",
            emcee_aliases: null,
          },
          {
            id: "p5",
            team_side: "b",
            emcee_id: "em-cripli",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "CripLi",
            emcee_aliases: null,
          },
          {
            id: "p6",
            team_side: "b",
            emcee_id: "em-towpher",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Towpher",
            emcee_aliases: null,
          },
        ],
        judgments: [
          {
            id: "bj-old-1",
            judge_id: "j-unknown",
            voted_for_team: "b",
            sort_order: 0,
            judge_emcee_id: null,
            judge_guest_name: "Unknown",
          },
        ],
      },
      {
        id: "b-ahon17",
        slug: "sur-henyo-vs-mastafeat",
        name: null,
        match_format: "1v1",
        is_promo: false,
        is_tryout: false,
        winner: ["Unjudged"],
        event_id: "ev-2",
        event_name: "Ahon 17",
        event_date: "2026-12-19", // Day 1 parent date within ±2 days
        youtube_ids: [],
        participants: [
          {
            id: "p7",
            team_side: "a",
            emcee_id: "em-sur",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Sur Henyo",
            emcee_aliases: null,
          },
          {
            id: "p8",
            team_side: "b",
            emcee_id: "em-masta",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "MastaFeat",
            emcee_aliases: null,
          },
        ],
        judgments: [],
      },
    ];

    const plan = buildPhase1SyncPlan({
      sheetMatches: parsedMatches,
      dbBattles,
      dbEmcees,
      dbJudges,
      verifiedGuestJudges: verifiedGuests,
    });

    expect(plan.stats.matchedBattles).toBe(3);
    expect(plan.stats.matchedByYoutubeId).toBe(2);
    expect(plan.stats.matchedByEventAndParticipants).toBe(1);
    expect(plan.stats.totalTieJudgeVotesSkipped).toBe(1);

    // Flipped 1v1: Red (Zend Luke) MUST map to DB side "a" (NOT "b"!)
    const flippedWinner = plan.winnerUpdates.find(
      (u) => u.battleId === "b-flipped"
    )!;
    expect(flippedWinner.nextWinner).toEqual(["a"]);
    expect(flippedWinner.sideMapping).toEqual({ "🔵": "b", "🔴": "a" });

    const flippedJudgments = plan.judgmentsWrites.find(
      (w) => w.battleId === "b-flipped"
    )!;
    expect(flippedJudgments.action).toBe("insert_judgments");
    expect(flippedJudgments.skippedTieVotes).toBe(1);
    expect(flippedJudgments.judgments).toHaveLength(3);
    expect(flippedJudgments.judgments[0]).toMatchObject({
      judge_type: "emcee",
      emcee_id: "em-flict",
      voted_for_team: "a",
    });
    expect(flippedJudgments.judgments[1]).toMatchObject({
      judge_type: "guest",
      guest_name: "Anygma",
      needs_guest_judge_creation: true,
      voted_for_team: "a",
    });
    expect(flippedJudgments.judgments[2]).toMatchObject({
      judge_type: "crowd",
      guest_name: "Crowd",
      voted_for_team: "a",
    });

    // 2v2: Existing Unknown judgment upgraded to 3 named judges
    const upgrade2v2 = plan.judgmentsWrites.find((w) => w.battleId === "b-2v2")!;
    expect(upgrade2v2.action).toBe("upgrade_unknown_judges");
    expect(upgrade2v2.judgments).toHaveLength(3);
    expect(plan.stats.winnerUnchanged).toBe(1);

    // Unreleased battle: winner updated from ["Unjudged"] -> ["a"], Unknown judges inserted
    const ahonWinner = plan.winnerUpdates.find(
      (u) => u.battleId === "b-ahon17"
    )!;
    expect(ahonWinner.nextWinner).toEqual(["a"]);
    const ahonJudgments = plan.judgmentsWrites.find(
      (w) => w.battleId === "b-ahon17"
    )!;
    expect(ahonJudgments.allUnknown).toBe(true);
    expect(ahonJudgments.judgments).toHaveLength(2);
  });

  it("disambiguates duplicate double-feature YouTube URLs, flags conflicts, holds out battles with unresolved judges, and handles DRAW/[PROMO]/(default)", () => {
    const [h0, h1] = buildHeaderRows();

    const rowDoubleA = makeSheetRow({
      0: "1298.5",
      1: "A1251",
      2: "Shehyee",
      4: "Batang Rebelde",
      9: "Zoning 21",
      13: "1v1",
      16: "[PROMO]",
      17: "-",
      23: "-",
      26: "https://www.youtube.com/watch?v=TyBEJX4RysQ",
      62: "2025-11-15",
    });

    const rowDoubleB = makeSheetRow({
      0: "1298",
      1: "A1252",
      2: "Deadpan",
      4: "Mia Sonin",
      9: "Zoning 21",
      13: "1v1",
      16: "DRAW",
      17: "-",
      23: "-",
      26: "https://www.youtube.com/watch?v=TyBEJX4RysQ",
      40: "?",
      41: "⚪ ⚪ ⚪",
      62: "2025-11-15",
    });

    // Conflict on winner -> both winner AND judgments are skipped so DB never has winner/judgments mismatch
    const rowConflict = makeSheetRow({
      0: "498",
      1: "A465",
      2: "Rapido",
      4: "Romano",
      9: "Grain Assault 7",
      13: "1v1",
      16: "Rapido",
      17: "🔵",
      23: "5-0",
      26: "https://www.youtube.com/watch?v=CONFLICT123",
      40: "?",
      41: "🔵 🔵 🔵",
      62: "2016-02-06",
    });

    // Matching winner + placeholder "(default)" + unresolved judge -> placeholder skipped & battle held out
    const rowUnresolvedJudge = makeSheetRow({
      0: "499",
      1: "A466",
      2: "Rapido",
      4: "Romano",
      9: "Grain Assault 8",
      13: "1v1",
      16: "Rapido",
      17: "🔵",
      23: "5-0",
      26: "https://www.youtube.com/watch?v=UNRES123456",
      40: "(default)",
      41: "🔵 🔵 🔵",
      42: "MisspelledJudgeXYZ",
      43: "🔵 🔵 🔵",
      62: "2016-03-06",
    });

    const parsedMatches = parseFliptopMatchesRows([
      h0,
      h1,
      rowDoubleA,
      rowDoubleB,
      rowConflict,
      rowUnresolvedJudge,
    ]);

    const dbBattles: DbBattleRecord[] = [
      {
        id: "b-shehyee",
        slug: "shehyee-vs-batang-rebelde",
        name: null,
        match_format: "1v1",
        is_promo: false,
        is_tryout: false,
        winner: null,
        event_id: "ev-z",
        event_name: "Zoning 21",
        event_date: "2025-11-15",
        youtube_ids: ["TyBEJX4RysQ"],
        participants: [
          {
            id: "pa",
            team_side: "a",
            emcee_id: "e1",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Shehyee",
            emcee_aliases: null,
          },
          {
            id: "pb",
            team_side: "b",
            emcee_id: "e2",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Batang Rebelde",
            emcee_aliases: null,
          },
        ],
        judgments: [],
      },
      {
        id: "b-deadpan",
        slug: "deadpan-vs-mia-sonin",
        name: null,
        match_format: "1v1",
        is_promo: false,
        is_tryout: false,
        winner: null,
        event_id: "ev-z",
        event_name: "Zoning 21",
        event_date: "2025-11-15",
        youtube_ids: ["TyBEJX4RysQ"],
        participants: [
          {
            id: "pc",
            team_side: "a",
            emcee_id: "e3",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Deadpan",
            emcee_aliases: null,
          },
          {
            id: "pd",
            team_side: "b",
            emcee_id: "e4",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Mia Sonin",
            emcee_aliases: null,
          },
        ],
        judgments: [],
      },
      {
        id: "b-conflict",
        slug: "rapido-vs-romano",
        name: null,
        match_format: "1v1",
        is_promo: false,
        is_tryout: false,
        winner: ["b"], // DB says Romano, sheet says Rapido ("a") -> conflict!
        event_id: "ev-ga",
        event_name: "Grain Assault 7",
        event_date: "2016-02-06",
        youtube_ids: ["CONFLICT123"],
        participants: [
          {
            id: "pe",
            team_side: "a",
            emcee_id: "e5",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Rapido",
            emcee_aliases: null,
          },
          {
            id: "pf",
            team_side: "b",
            emcee_id: "e6",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Romano",
            emcee_aliases: null,
          },
        ],
        judgments: [],
      },
      {
        id: "b-unresolved",
        slug: "rapido-vs-romano-2",
        name: null,
        match_format: "1v1",
        is_promo: false,
        is_tryout: false,
        winner: ["a"],
        event_id: "ev-ga2",
        event_name: "Grain Assault 8",
        event_date: "2016-03-06",
        youtube_ids: ["UNRES123456"],
        participants: [
          {
            id: "pg",
            team_side: "a",
            emcee_id: "e5",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Rapido",
            emcee_aliases: null,
          },
          {
            id: "ph",
            team_side: "b",
            emcee_id: "e6",
            billed_as: null,
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Romano",
            emcee_aliases: null,
          },
        ],
        judgments: [],
      },
    ];

    const plan = buildPhase1SyncPlan({
      sheetMatches: parsedMatches,
      dbBattles,
      dbEmcees: [],
      dbJudges: [],
    });

    expect(plan.stats.matchedByYoutubeDisambiguated).toBe(2);
    expect(plan.promoSuggestions).toHaveLength(1);
    expect(plan.promoSuggestions[0].battleId).toBe("b-shehyee");

    // DRAW sets winner = ["Draw"] and inserts 0 judgments
    expect(plan.winnerUpdates).toHaveLength(1);
    expect(plan.winnerUpdates[0]).toMatchObject({
      battleId: "b-deadpan",
      nextWinner: ["Draw"],
    });

    // Conflict is NOT overwritten; placeholder "(default)" is skipped; unresolved judge holds out battle
    expect(plan.winnerConflicts).toHaveLength(1);
    expect(plan.winnerConflicts[0]).toMatchObject({
      battleId: "b-conflict",
      currentWinner: ["b"],
      sheetWinner: ["a"],
    });
    expect(plan.stats.totalPlaceholderJudgesSkipped).toBe(1);
    expect(plan.heldOutJudgmentBattles).toHaveLength(1);
    expect(plan.heldOutJudgmentBattles[0].unresolvedJudges).toEqual([
      "MisspelledJudgeXYZ",
    ]);
    expect(plan.judgmentsWrites).toHaveLength(0);
  });

  it("plans non-destructive 03_Events backfill only for empty venue, city, or date fields", () => {
    const sheetEvents = parseFliptopEventsRows([
      ["Event", "Series", "#", "Date", "Venue", "Location", "Region"],
      [
        "Grain Assault",
        "Grain Assault",
        "1",
        "2010-02-06",
        "Quantum Cafe",
        "Makati City, NCR",
        "Metro Manila",
      ],
      [
        "Second Sight",
        "Second Sight",
        "1",
        "2010-03-20",
        "B-Side Bar",
        "Makati City, NCR",
        "Metro Manila",
      ],
    ]);

    const dbEvents: DbEventRecord[] = [
      {
        id: "ev-1",
        event_name: "Grain Assault",
        date: "2010-02-06",
        venue_name: null,
        city: "Makati", // already populated -> must NOT be overwritten
      },
      {
        id: "ev-2",
        event_name: "Second Sight",
        date: "2010-03-20",
        venue_name: "B-Side",
        city: "Makati",
      },
    ];

    const plan = buildEventBackfillPlan(sheetEvents, dbEvents);
    expect(plan).toEqual([
      {
        eventId: "ev-1",
        eventName: "Grain Assault",
        rowNumber: 2,
        updates: { venue_name: "Quantum Cafe" },
      },
    ]);
  });

  it("recovers cleanly when a sheet row accidentally copies another battle's YouTube URL (e.g. A761 vs A692)", () => {
    const [h0, h1] = buildHeaderRows();

    const rowTypoA761 = makeSheetRow({
      0: "761",
      1: "A761",
      2: "Sixth Threat",
      4: "Poison13",
      9: "Bwelta Balentong 6",
      13: "1v1",
      16: "Sixth Threat",
      17: "🔵",
      23: "6-1",
      26: "https://www.youtube.com/watch?v=1x2LTkW2768", // mistakenly copied from A692
      40: "?",
      41: "🔵 🔵 🔵",
      62: "2019-10-12",
    });

    const rowRealA692 = makeSheetRow({
      0: "692",
      1: "A692",
      2: "Poison13",
      4: "Dosage",
      9: "Pakusganay 5",
      13: "1v1",
      16: "Poison13",
      17: "🔵",
      23: "7-0",
      26: "https://www.youtube.com/watch?v=1x2LTkW2768",
      40: "?",
      41: "🔵 🔵 🔵",
      62: "2019-03-30",
    });

    const parsedMatches = parseFliptopMatchesRows([
      h0,
      h1,
      rowTypoA761,
      rowRealA692,
    ]);

    const dbBattles: DbBattleRecord[] = [
      {
        id: "b-dosage",
        slug: "poison13-vs-dosage",
        name: null,
        match_format: "1v1",
        is_promo: false,
        is_tryout: false,
        winner: ["a"],
        event_id: "ev-p5",
        event_name: "Pakusganay 5",
        event_date: "2019-03-30",
        youtube_ids: ["1x2LTkW2768"],
        participants: [
          {
            id: "p1",
            team_side: "a",
            emcee_id: "e-p13",
            billed_as: "Poison13",
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Poison13",
            emcee_aliases: null,
          },
          {
            id: "p2",
            team_side: "b",
            emcee_id: "e-dos",
            billed_as: "Dosage",
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Dosage",
            emcee_aliases: null,
          },
        ],
        judgments: [],
      },
      {
        id: "b-st",
        slug: "sixth-threat-vs-poison13",
        name: null,
        match_format: "1v1",
        is_promo: false,
        is_tryout: false,
        winner: ["a"],
        event_id: "ev-bb6",
        event_name: "Bwelta Balentong 6",
        event_date: "2019-10-12",
        youtube_ids: ["gkNYlG4e8hY"],
        participants: [
          {
            id: "p3",
            team_side: "a",
            emcee_id: "e-st",
            billed_as: "Sixth Threat",
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Sixth Threat",
            emcee_aliases: null,
          },
          {
            id: "p4",
            team_side: "b",
            emcee_id: "e-p13",
            billed_as: "Poison13",
            guest_name: null,
            is_unofficial: false,
            emcee_stage_name: "Poison13",
            emcee_aliases: null,
          },
        ],
        judgments: [],
      },
    ];

    const plan = buildPhase1SyncPlan({
      sheetMatches: parsedMatches,
      dbBattles,
      dbEmcees: [],
      dbJudges: [],
    });

    expect(plan.stats.matchedBattles).toBe(2);
    expect(plan.stats.winnerConflicts).toBe(0);
    expect(plan.stats.winnerUnchanged).toBe(2);
    expect(plan.judgmentsWrites.map((w) => w.battleSlug).sort()).toEqual([
      "poison13-vs-dosage",
      "sixth-threat-vs-poison13",
    ]);
  });
});
