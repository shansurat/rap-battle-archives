import { describe, expect, it } from "vitest";
import {
  buildJudgeEntityIndex,
  buildMotusExtractionPrompt,
  derivePedestalExpectedWinners,
  matchJudgeNameStrict,
  MOTUS_PROMPT_VERSION,
  parseDescriptionJudges,
  parseGeminiExtractionJson,
  selectPilotBattles,
  selectTranscriptWindow,
  transcriptHasEndingVerdictCue,
  validateAndPlanBattleResult,
  type DbEmceeLookup,
  type DbJudgeLookup,
  type GeminiExtractionOutput,
  type MotusBattleTarget,
  type MotusExtractionRecord,
} from "./results-backfill";

const sampleEmcees: DbEmceeLookup[] = [
  { id: "em-blzr", stage_name: "BLZR", aliases: ["Blazer"] },
  { id: "em-jawz", stage_name: "Jawz", aliases: null },
  { id: "em-negho", stage_name: "Negho Gy", aliases: ["Negho"] },
  { id: "em-romano", stage_name: "Romano", aliases: null },
  { id: "em-katana", stage_name: "Katana", aliases: null },
  { id: "em-caspher", stage_name: "Caspher", aliases: null },
];

const sampleJudges: DbJudgeLookup[] = [
  { id: "jdg-unk", emcee_id: null, guest_name: "Unknown" },
  { id: "jdg-guest", emcee_id: null, guest_name: "DJ Supreme" },
];

function makeBattle(
  overrides: Partial<MotusBattleTarget> = {}
): MotusBattleTarget {
  return {
    id: "btl-1",
    slug: "katana-vs-caspher",
    eventName: "Hudyat 3",
    eventYear: 2024,
    eventDate: "2024-05-11",
    matchFormat: "1v1",
    existingWinner: [],
    existingIsPromo: false,
    existingIsTryout: false,
    existingJudgmentsCount: 0,
    youtubeId: "gST0yBJxGmo",
    youtubeTitle: "Motus Battle - KATANA vs CASPHER | Pedestal 3 Quarters",
    durationSeconds: 1687,
    sides: [
      { side: "a", label: "Katana", emceeIds: ["em-katana"], memberNames: ["Katana"] },
      { side: "b", label: "Caspher", emceeIds: ["em-caspher"], memberNames: ["Caspher"] },
    ],
    inTournament: false,
    tournamentId: null,
    tournamentName: null,
    tournamentStage: null,
    tournamentBattleId: null,
    nextMatchId: null,
    ...overrides,
  };
}

function makeRecord(
  rawOverrides: Partial<GeminiExtractionOutput>,
  method: MotusExtractionRecord["method"] = "youtube_video_pass1"
): MotusExtractionRecord {
  return {
    battleId: "btl-1",
    slug: "katana-vs-caspher",
    youtubeId: "gST0yBJxGmo",
    promptVersion: MOTUS_PROMPT_VERSION,
    extractedAt: "2026-12-29T00:00:00Z",
    method,
    windowStartSec: 1267,
    windowEndSec: 1687,
    modelUsed: "gemini-2.5-flash",
    totalTokens: 12000,
    raw: {
      status: "extracted",
      battle_type: "judged",
      winner_side: "b",
      winner_name: "Caspher",
      announced_tally: "5-0",
      tally_by_side: { a: 0, b: 5 },
      host_quote: "Ang boto ng hurado, 5-0, mag-ingay para kay Caspher!",
      judges: [],
      confidence: "high",
      notes: null,
      ...rawOverrides,
    },
  };
}

describe("Motus results backfill core logic", () => {
  const judgeIndex = buildJudgeEntityIndex(sampleEmcees, sampleJudges);

  it("derives Pedestal expected winners from next_match advancement edges and Finals placements", () => {
    const qf = makeBattle({
      id: "btl-qf",
      slug: "katana-vs-caspher",
      inTournament: true,
      tournamentId: "trn-p3",
      tournamentName: "Pedestal 3",
      tournamentStage: "Quarterfinals",
      tournamentBattleId: "tb-qf",
      nextMatchId: "tb-sf",
    });
    const sf = makeBattle({
      id: "btl-sf",
      slug: "caspher-vs-jawz",
      inTournament: true,
      tournamentId: "trn-p3",
      tournamentName: "Pedestal 3",
      tournamentStage: "Finals",
      tournamentBattleId: "tb-sf",
      nextMatchId: null,
      sides: [
        { side: "a", label: "Caspher", emceeIds: ["em-caspher"], memberNames: ["Caspher"] },
        { side: "b", label: "Jawz", emceeIds: ["em-jawz"], memberNames: ["Jawz"] },
      ],
    });

    const expected = derivePedestalExpectedWinners(
      [qf, sf],
      [{ tournamentId: "trn-p3", emceeId: "em-jawz", placement: 1 }]
    );

    expect(expected.get("btl-qf")).toEqual({
      battleId: "btl-qf",
      expectedSide: "b",
      expectedLabel: "Caspher",
      source: "next_match",
    });
    expect(expected.get("btl-sf")).toEqual({
      battleId: "btl-sf",
      expectedSide: "b",
      expectedLabel: "Jawz",
      source: "placement_1",
    });
  });

  it("strictly matches known judges while rejecting Tagalog filler words, competitors, and unknown names", () => {
    const competitors = new Set(["katana", "caspher"]);

    expect(matchJudgeNameStrict("BLZR", competitors, judgeIndex)).toMatchObject({
      judgeType: "emcee",
      emceeId: "em-blzr",
      displayName: "BLZR",
    });
    expect(matchJudgeNameStrict("Blazer", competitors, judgeIndex)).toMatchObject({
      judgeType: "emcee",
      emceeId: "em-blzr",
    });
    expect(matchJudgeNameStrict("DJ Supreme", competitors, judgeIndex)).toMatchObject({
      judgeType: "guest",
      guestName: "DJ Supreme",
    });

    // Rejects hallucinations, Tagalog words, and competitors
    expect(matchJudgeNameStrict("Boboto", competitors, judgeIndex)).toBeNull();
    expect(matchJudgeNameStrict("Yamado", competitors, judgeIndex)).toBeNull();
    expect(matchJudgeNameStrict("Katana", competitors, judgeIndex)).toBeNull();
    expect(matchJudgeNameStrict("Caspher", competitors, judgeIndex)).toBeNull();
    expect(matchJudgeNameStrict("RandomUnverifiedName", competitors, judgeIndex)).toBeNull();
  });

  it("plans validated 5-0 Pedestal battle with verified named judges + Unknown fallback slots", () => {
    const battle = makeBattle({
      inTournament: true,
      tournamentId: "trn-p3",
      tournamentName: "Pedestal 3",
      tournamentStage: "Quarterfinals",
    });
    const record = makeRecord({
      judges: [
        { name: "Jawz", voted_for_side: "b", name_confidence: "high", evidence: "Jawz 'to" },
        { name: "Negho Gy", voted_for_side: "b", name_confidence: "high", evidence: "Negho Gy" },
        { name: "Boboto", voted_for_side: "b", name_confidence: "high", evidence: "filler" },
        { name: "Katana", voted_for_side: "b", name_confidence: "high", evidence: "competitor" },
        { name: "Unknown", voted_for_side: "b", name_confidence: "unknown", evidence: "" },
      ],
    });

    const plan = validateAndPlanBattleResult(battle, record, {
      judgeIndex,
      pedestalExpected: {
        battleId: battle.id,
        expectedSide: "b",
        expectedLabel: "Caspher",
        source: "next_match",
      },
    });

    expect(plan.action).toBe("apply");
    expect(plan.pedestalVerified).toBe(true);
    expect(plan.nextWinner).toEqual(["b"]);
    expect(plan.tallyLabel).toBe("5-0");
    expect(plan.judgments).toHaveLength(5);
    expect(plan.namedJudgesCount).toBe(2);
    expect(plan.unknownJudgesCount).toBe(3);
    expect(plan.judgments.map((j) => j.displayName)).toEqual([
      "Jawz",
      "Negho Gy",
      "Unknown",
      "Unknown",
      "Unknown",
    ]);
    expect(plan.judgments.every((j) => j.votedForTeam === "b")).toBe(true);

    // tallyOnly forces all 5 votes to Unknown
    const tallyOnlyPlan = validateAndPlanBattleResult(battle, record, {
      judgeIndex,
      tallyOnly: true,
    });
    expect(tallyOnlyPlan.namedJudgesCount).toBe(0);
    expect(tallyOnlyPlan.unknownJudgesCount).toBe(5);
  });

  it("quarantines side-swap mismatches, Pedestal conflicts, tally mismatches, and unverified promos", () => {
    const battle = makeBattle();

    // Side-swap: winner_side="a" (Katana) but winner_name="Caspher" (side b)
    const swapped = validateAndPlanBattleResult(
      battle,
      makeRecord({
        winner_side: "a",
        winner_name: "Caspher",
        tally_by_side: { a: 5, b: 0 },
      }),
      { judgeIndex }
    );
    expect(swapped.action).toBe("needs_review");
    expect(swapped.reasons[0]).toContain("winner_side_name_mismatch");

    // Pedestal bracket conflict
    const pedestalConflict = validateAndPlanBattleResult(
      battle,
      makeRecord({ winner_side: "b", winner_name: "Caspher" }),
      {
        judgeIndex,
        pedestalExpected: {
          battleId: battle.id,
          expectedSide: "a",
          expectedLabel: "Katana",
          source: "next_match",
        },
      }
    );
    expect(pedestalConflict.action).toBe("needs_review");
    expect(pedestalConflict.reasons[0]).toContain("pedestal_conflict");

    // Tally mismatch: announced "5-0" vs map { a: 2, b: 3 }
    const tallyBad = validateAndPlanBattleResult(
      battle,
      makeRecord({
        announced_tally: "5-0",
        tally_by_side: { a: 2, b: 3 },
      }),
      { judgeIndex }
    );
    expect(tallyBad.action).toBe("needs_review");
    expect(tallyBad.reasons[0]).toContain("announced_tally_mismatch");

    // Promo without host_quote is quarantined (prevents BLZR vs Hespero false positive!)
    const promoNoQuote = validateAndPlanBattleResult(
      battle,
      makeRecord({
        battle_type: "promo",
        winner_side: null,
        winner_name: null,
        announced_tally: null,
        tally_by_side: null,
        host_quote: null,
      }),
      { judgeIndex }
    );
    expect(promoNoQuote.action).toBe("needs_review");
    expect(promoNoQuote.reasons).toContain("promo_missing_explicit_quote");

    // Promo with explicit host_quote passes on regular match
    const promoValid = validateAndPlanBattleResult(
      battle,
      makeRecord({
        battle_type: "promo",
        winner_side: null,
        winner_name: null,
        announced_tally: null,
        tally_by_side: null,
        host_quote: "Promo battle lang ito mga kaibigan!",
      }),
      { judgeIndex }
    );
    expect(promoValid.action).toBe("apply");
    expect(promoValid.nextIsPromo).toBe(true);
    expect(promoValid.nextWinner).toEqual([]);

    // Tournament battle can NEVER be marked promo
    const promoTournament = validateAndPlanBattleResult(
      makeBattle({ inTournament: true }),
      makeRecord({
        battle_type: "promo",
        host_quote: "Promo battle lang ito!",
      }),
      { judgeIndex }
    );
    expect(promoTournament.action).toBe("needs_review");
    expect(promoTournament.reasons).toContain("tournament_cannot_be_promo");

    // Host quote contradiction: winner_side="b" (Archer) but host_quote says "para kay Bisente" (side a = Bi$ente)
    const bisenteBattle = makeBattle({
      slug: "bi-ente-vs-archer",
      sides: [
        { side: "a", label: "Bi$ente", emceeIds: ["em-bis"], memberNames: ["Bi$ente"] },
        { side: "b", label: "Archer", emceeIds: ["em-arc"], memberNames: ["Archer"] },
      ],
    });
    const quoteMismatch = validateAndPlanBattleResult(
      bisenteBattle,
      makeRecord({
        winner_side: "b",
        winner_name: "Archer",
        tally_by_side: { a: 0, b: 5 },
        host_quote: "Boto ng Hurado 5-0 para kay Bisente",
      }),
      { judgeIndex }
    );
    expect(quoteMismatch.action).toBe("needs_review");
    expect(quoteMismatch.reasons[0]).toContain("host_quote_winner_mismatch");

    // Verse-as-verdict hallucination (like Royal Rumble rapper bragging with no host verdict framing)
    const verseHallucination = validateAndPlanBattleResult(
      bisenteBattle,
      makeRecord({
        winner_side: "a",
        winner_name: "Bisente",
        tally_by_side: { a: 5, b: 0 },
        host_quote: "Tapos kayo sa akin tang ina niyo, Bisente na lahat ng baby boys number one!",
      }),
      { judgeIndex }
    );
    expect(verseHallucination.action).toBe("needs_review");
    expect(verseHallucination.reasons).toContain("host_quote_lacks_verdict_framing");

    // Uncorroborated Pass 2 video hallucination when full transcript had zero verdict cues
    const uncorroboratedPass2 = validateAndPlanBattleResult(
      bisenteBattle,
      {
        ...makeRecord(
          {
            winner_side: "a",
            winner_name: "Bisente",
            tally_by_side: { a: 5, b: 0 },
            host_quote: "Ang boto, 5-0 para kay Bisente.",
          },
          "youtube_video_pass2"
        ),
        transcriptEndingHasVerdictCue: false,
      },
      { judgeIndex }
    );
    expect(uncorroboratedPass2.action).toBe("needs_review");
    expect(uncorroboratedPass2.reasons).toContain(
      "video_verdict_uncorroborated_by_transcript"
    );

    // transcriptHasEndingVerdictCue handles both seconds (ESM) and milliseconds (CJS)
    const secSegsNoCue = Array.from({ length: 25 }, (_, i) => ({
      offset: i * 100,
      text: "rap battle verse bar line",
    }));
    expect(transcriptHasEndingVerdictCue(secSegsNoCue, 2400)).toBe(false);
    const msSegsWithCue = Array.from({ length: 25 }, (_, i) => ({
      offset: i * 100_000,
      text: i === 24 ? "ang boto ng hurado 3-0 para kay Bisente" : "verse bar",
    }));
    expect(transcriptHasEndingVerdictCue(msSegsWithCue, 2400)).toBe(true);

    // Promo with high confidence but NO promo keyword in quote is quarantined (blocks verse/outro false promos)
    const fakePromo = validateAndPlanBattleResult(
      bisenteBattle,
      makeRecord({
        battle_type: "promo",
        winner_side: null,
        winner_name: null,
        announced_tally: null,
        tally_by_side: null,
        confidence: "high",
        host_quote: "Motus Battle League! Mag-ingay sa napaka-solid na laban!",
      }),
      { judgeIndex }
    );
    expect(fakePromo.action).toBe("needs_review");
    expect(fakePromo.reasons).toContain("promo_missing_explicit_quote");

    // Judge array vote counts contradicting tally_by_side are quarantined
    const judgeTallyMismatch = validateAndPlanBattleResult(
      bisenteBattle,
      makeRecord({
        winner_side: "b",
        winner_name: "Archer",
        announced_tally: "2-1",
        tally_by_side: { a: 1, b: 2 },
        host_quote: "Ang boto ng hurado 2-1 mag-ingay para kay Archer!",
        judges: [
          { name: "Unknown", voted_for_side: "a", name_confidence: "unknown", evidence: "r1" },
          { name: "Unknown", voted_for_side: "a", name_confidence: "unknown", evidence: "r2" },
          { name: "Unknown", voted_for_side: "b", name_confidence: "unknown", evidence: "r3" },
        ],
      }),
      { judgeIndex }
    );
    expect(judgeTallyMismatch.action).toBe("needs_review");
    expect(judgeTallyMismatch.reasons[0]).toContain("judge_votes_tally_mismatch");

    // Tally absent from host_quote (e.g. winner announced with no score tally) is quarantined when not Pedestal-verified
    const missingTallyQuote = validateAndPlanBattleResult(
      bisenteBattle,
      makeRecord({
        winner_side: "b",
        winner_name: "Archer",
        announced_tally: "3-0",
        tally_by_side: { a: 0, b: 3 },
        host_quote: "Mag-ingay para kay Archer!",
      }),
      { judgeIndex }
    );
    expect(missingTallyQuote.action).toBe("needs_review");
    expect(missingTallyQuote.reasons).toContain("tally_missing_from_host_quote");
  });

  it("handles Royal Rumble (a-e sides), skips already-filled battles, anchors transcripts, and parses fenced JSON", () => {
    const rumble = makeBattle({
      id: "btl-rr",
      slug: "motus-royal-rumble",
      matchFormat: "royal_rumble",
      sides: [
        { side: "a", label: "Katana", emceeIds: ["em-katana"], memberNames: ["Katana"] },
        { side: "b", label: "Caspher", emceeIds: ["em-caspher"], memberNames: ["Caspher"] },
        { side: "c", label: "Jawz", emceeIds: ["em-jawz"], memberNames: ["Jawz"] },
        { side: "d", label: "BLZR", emceeIds: ["em-blzr"], memberNames: ["BLZR"] },
        { side: "e", label: "Romano", emceeIds: ["em-romano"], memberNames: ["Romano"] },
      ],
    });

    const rrPlan = validateAndPlanBattleResult(
      rumble,
      makeRecord({
        winner_side: "d",
        winner_name: "BLZR",
        announced_tally: "3-2",
        tally_by_side: { a: 0, b: 0, c: 2, d: 3, e: 0 },
        host_quote: "Boto ng hurado 3-2 para kay BLZR!",
      }),
      { judgeIndex }
    );
    expect(rrPlan.action).toBe("apply");
    expect(rrPlan.nextWinner).toEqual(["d"]);
    expect(rrPlan.judgments.filter((j) => j.votedForTeam === "d")).toHaveLength(3);
    expect(rrPlan.judgments.filter((j) => j.votedForTeam === "c")).toHaveLength(2);

    // Idempotent skip when battle already has winner
    const skipped = validateAndPlanBattleResult(
      makeBattle({ existingWinner: ["b"] }),
      makeRecord({}),
      { judgeIndex }
    );
    expect(skipped.action).toBe("skip_already_filled");

    // Transcript window anchoring + prompt builder + fenced JSON parse
    const win = selectTranscriptWindow(
      [
        { offset: 15000, text: "Welcome sa Motus Battle League" },
        { offset: 1470000, text: "Pero ang boto ng hurado 5-0 para kay Casper" },
        { offset: 1600000, text: "Binoto ko si Casper" },
      ],
      1687
    );
    expect(win.introText).toContain("Welcome sa Motus");
    expect(win.endingText).toContain("boto ng hurado");

    const prompt = buildMotusExtractionPrompt(rumble, ["BLZR", "Jawz"], "transcript_text", win);
    expect(prompt).toContain('Side "d": BLZR');

    const parsed = parseGeminiExtractionJson(
      '```json\n{"status":"extracted","battle_type":"judged","winner_side":"B","winner_name":"Caspher","tally_by_side":{"A":0,"B":5},"confidence":"high","judges":[]}\n```'
    );
    expect(parsed.winner_side).toBe("b");
    expect(parsed.tally_by_side).toEqual({ a: 0, b: 5 });

    // Stratified pilot selection returns unique battles with video
    const pilot = selectPilotBattles([makeBattle(), rumble], new Map(), 2);
    expect(pilot).toHaveLength(2);
  });

  it("supports league prompt customization, fillMissingJudgments reconciliation, and unjudgedAsPromo", () => {
    const prompt = buildMotusExtractionPrompt(
      makeBattle({ inTournament: true, tournamentName: "Nokturna 2026" }),
      ["BLZR"],
      "youtube_video",
      undefined,
      { leagueName: "Kuwagagohan Battle League", tournamentLabel: "Nokturna" }
    );
    expect(prompt).toContain("Kuwagagohan Battle League");
    expect(prompt).toContain("Nokturna 2026");
    expect(prompt).toContain("the event host");

    // Kuwagagohan stopword check
    expect(matchJudgeNameStrict("Kuwagagohan", new Set(), judgeIndex)).toBeNull();
    expect(matchJudgeNameStrict("Nokturna", new Set(), judgeIndex)).toBeNull();

    // fillMissingJudgments: matching existing winner -> inserts judgments ONLY without overwriting winner/flags
    const prefilled = makeBattle({ existingWinner: ["b"], existingJudgmentsCount: 0 });
    const matchPlan = validateAndPlanBattleResult(prefilled, makeRecord({}), {
      judgeIndex,
      fillMissingJudgments: true,
    });
    expect(matchPlan.action).toBe("apply");
    expect(matchPlan.nextWinner).toBeNull();
    expect(matchPlan.nextIsPromo).toBeNull();
    expect(matchPlan.nextIsTryout).toBeNull();
    expect(matchPlan.judgments).toHaveLength(5);
    expect(matchPlan.reasons).toContain("fill_missing_judgments_only");

    // fillMissingJudgments: conflict with existing DB winner -> quarantined!
    const conflicting = makeBattle({ existingWinner: ["a"], existingJudgmentsCount: 0 });
    const conflictPlan = validateAndPlanBattleResult(conflicting, makeRecord({}), {
      judgeIndex,
      fillMissingJudgments: true,
    });
    expect(conflictPlan.action).toBe("needs_review");
    expect(conflictPlan.reasons[0]).toContain("existing_winner_conflict");

    // fillMissingJudgments: skips already-flagged promo without winner and 1v1_noshow with winner
    expect(
      validateAndPlanBattleResult(
        makeBattle({ existingIsPromo: true, existingWinner: [] }),
        makeRecord({}),
        { judgeIndex, fillMissingJudgments: true }
      ).action
    ).toBe("skip_already_filled");
    expect(
      validateAndPlanBattleResult(
        makeBattle({ matchFormat: "1v1_noshow", existingWinner: ["a"] }),
        makeRecord({}),
        { judgeIndex, fillMissingJudgments: true }
      ).action
    ).toBe("skip_already_filled");

    // unjudgedAsPromo: manual_override unjudged maps to is_promo=true, winner=[]
    const unjudgedPromo = validateAndPlanBattleResult(
      makeBattle(),
      makeRecord(
        {
          battle_type: "unjudged",
          winner_side: null,
          winner_name: null,
          announced_tally: null,
          tally_by_side: null,
          host_quote: "No judge announcement",
        },
        "manual_override"
      ),
      { judgeIndex, unjudgedAsPromo: true }
    );
    expect(unjudgedPromo.action).toBe("apply");
    expect(unjudgedPromo.nextWinner).toEqual([]);
    expect(unjudgedPromo.nextIsPromo).toBe(true);
  });

  it("parses Bahay Katay description judge rosters, injects them into prompts, and allows verified description guest judges", () => {
    const desc = [
      'Bahay Katay Tournament present\'s "Kalye Pugot Ulo"',
      "February 23, 2018",
      "",
      "Hosted by:",
      "Abaddon",
      "https://www.facebook.com/Abaddonity/",
      "",
      "Judged By:",
      "Skant Vee",
      "https://www.facebook.com/PinoySkant",
      "Romano",
      "https://www.facebook.com/romano",
      "Tsunami",
      "https://www.facebook.com/fernando",
      "",
      "Instrumental by:",
      "Ochomil",
    ].join("\n");

    const parsed = parseDescriptionJudges(desc);
    expect(parsed).toEqual(["Skant Vee", "Romano", "Tsunami"]);

    const bkBattle = makeBattle({ expectedJudges: parsed });
    const prompt = buildMotusExtractionPrompt(
      bkBattle,
      ["Romano"],
      "youtube_video",
      undefined,
      { leagueName: "Bahay Katay Entertainment", tournamentLabel: "Giniling Festival" }
    );
    expect(prompt).toContain("typically Abaddon, Flict-G, M Zhayt, or Yan-E");
    expect(prompt).toContain("Official video description credited judges (3 listed): Skant Vee, Romano, Tsunami");

    // Romano resolves as DB emcee; Skant Vee resolves as verified guest judge because he is in expectedJudges
    expect(matchJudgeNameStrict("Romano", new Set(), judgeIndex, parsed)).toEqual({
      judgeType: "emcee",
      emceeId: "em-romano",
      displayName: "Romano",
    });
    expect(matchJudgeNameStrict("Skant Vee", new Set(), judgeIndex, parsed)).toEqual({
      judgeType: "guest",
      guestName: "Skant Vee",
      displayName: "Skant Vee",
    });
    // Uncredited unknown name still rejected
    expect(matchJudgeNameStrict("Random Stranger", new Set(), judgeIndex, parsed)).toBeNull();
  });
});
