import {
  GeminiServiceError,
  generateGeminiContentWithRetry,
} from "@/lib/ai/gemini-client";

export interface TournamentPosterSide {
  team_side: string; // "a" | "b"
  label?: string | null;
  emcees: string[];
  is_eliminated?: boolean;
}

export interface TournamentPosterMatchup {
  slot_key: string;
  stage: string;
  round_index: number;
  match_number: number;
  bracket_side: "left" | "right" | "center";
  feeds_into_slot_key: string | null;
  name?: string | null;
  match_format: "1v1" | "2v2" | "handicap" | "3way" | "royal_rumble" | "3v3" | "5v5" | string;
  vocal_format: "a_cappella" | "with_beat" | "freestyle";
  sides: TournamentPosterSide[];
  winner_side: "a" | "b" | null;
  is_tbd: boolean;
  raw_text?: string;
}

export interface TournamentPosterExtractionResult {
  league_name: string | null;
  tournament_name: string;
  series_name: string | null;
  year: number | null;
  default_match_format: "1v1" | "2v2" | string;
  bracket_size: number | null;
  matchups: TournamentPosterMatchup[];
  champion_emcees: string[];
  runner_up_emcees: string[];
}

const TBD_PATTERNS = [
  /^tbd$/i,
  /^tba$/i,
  /^tbc$/i,
  /^\?+$/,
  /^-+$/,
  /^n\/?a$/i,
  /^unknown$/i,
  /^winner\s+of\b/i,
  /^loser\s+of\b/i,
  /^bye$/i,
];

export function isTbdName(raw: string): boolean {
  const cleaned = raw.trim();
  if (!cleaned) return true;
  return TBD_PATTERNS.some((re) => re.test(cleaned));
}

function normalizeEmceeList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => String(item ?? "").trim())
    .filter((name) => Boolean(name) && !isTbdName(name));
}

function normalizeNameKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function sideMatchesEmceeSet(sideEmcees: string[], targetKeys: Set<string>): boolean {
  if (sideEmcees.length === 0 || targetKeys.size === 0) return false;
  return sideEmcees.every((name) => {
    const key = normalizeNameKey(name);
    return Boolean(key) && targetKeys.has(key);
  });
}

export function normalizeBracketStage(
  rawStage: string | null | undefined,
  options: {
    bracketSize?: number | null;
    roundIndex?: number;
    maxRoundIndex?: number;
  } = {}
): string {
  const cleaned = String(rawStage || "").trim();
  const lower = cleaned.toLowerCase();

  if (/3rd\s*place|third\s*place|battle\s*for\s*(3rd|third)/i.test(lower)) {
    return "3rd Place";
  }
  if (/play[\s-]*in|wild\s*card|wildcard/i.test(lower)) {
    return "Play-in";
  }
  if (/^(grand\s*)?finals?$|championship/i.test(lower)) {
    return "Finals";
  }
  if (/^semi[\s-]*finals?$|^semis?$/i.test(lower)) {
    return "Semifinals";
  }
  if (/^quarter[\s-]*finals?$|^quarters?$|^qf$/i.test(lower)) {
    return "Quarterfinals";
  }

  const roundOfMatch = lower.match(/^(?:round\s*of|top)\s*(\d+)$/i);
  if (roundOfMatch) {
    const count = parseInt(roundOfMatch[1], 10);
    if (count === 2) return "Finals";
    if (count === 4) return "Semifinals";
    if (count === 8) return "Quarterfinals";
    if (count > 8) return `Round of ${count}`;
  }

  // Generic numbered or early-round labels like "Elimination", "ROUND1", "ROUND2", "Round 3", "R2"
  const numberedRoundMatch = lower.match(/^(?:round|r)\s*(\d+)$/i);
  if (numberedRoundMatch) {
    const roundNum = parseInt(numberedRoundMatch[1], 10);
    const effectiveSize =
      options.bracketSize && options.bracketSize >= 4 ? options.bracketSize : 16;
    if (roundNum >= 1) {
      const remainingEntrants = Math.round(effectiveSize / Math.pow(2, roundNum - 1));
      if (remainingEntrants === 2) return "Finals";
      if (remainingEntrants === 4) return "Semifinals";
      if (remainingEntrants === 8) return "Quarterfinals";
      if (remainingEntrants > 8) return `Round of ${remainingEntrants}`;
    }
  }

  if (/^elims?$|^eliminations?$|^first\s*round$/i.test(lower)) {
    if (options.bracketSize && options.bracketSize >= 16) {
      return `Round of ${options.bracketSize}`;
    }
    if (options.bracketSize === 8) return "Quarterfinals";
    if (options.bracketSize === 4) return "Semifinals";
    return "Round of 16";
  }

  if (cleaned) return cleaned;

  // Fallback purely from distance to Finals if stage label omitted
  if (
    typeof options.roundIndex === "number" &&
    typeof options.maxRoundIndex === "number"
  ) {
    const distance = options.maxRoundIndex - options.roundIndex;
    if (distance <= 0) return "Finals";
    if (distance === 1) return "Semifinals";
    if (distance === 2) return "Quarterfinals";
    return `Round of ${Math.pow(2, distance + 1)}`;
  }

  return "Round 1";
}

function stageOrderRank(stage: string): number {
  const lower = stage.toLowerCase();
  if (lower.includes("play-in")) return -1;
  const roundOf = lower.match(/round of (\d+)/);
  if (roundOf) {
    const entrants = parseInt(roundOf[1], 10);
    // Larger entrant count = earlier round (smaller rank)
    return 100 - Math.round(Math.log2(Math.max(2, entrants)));
  }
  if (lower.includes("quarter")) return 97;
  if (lower.includes("semi")) return 98;
  if (lower.includes("3rd") || lower.includes("third")) return 99;
  if (lower.includes("final")) return 100;
  return 50;
}

function inferSeriesName(tournamentName: string): string | null {
  const stripped = tournamentName
    .replace(/\b(19|20)\d{2}\b/g, "")
    .replace(/\s+\d+$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!stripped || stripped.toLowerCase() === tournamentName.trim().toLowerCase()) {
    return null;
  }
  return stripped;
}

function inferYearFromName(tournamentName: string): number | null {
  const match = tournamentName.match(/\b((?:19|20)\d{2})\b/);
  if (!match) return null;
  const num = parseInt(match[1], 10);
  return Number.isFinite(num) ? num : null;
}

function parseGeminiJson(text: string): Record<string, unknown> {
  try {
    const cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    console.error("Failed to parse Gemini tournament poster response:", text);
    throw new Error("AI returned invalid JSON formatting while parsing tournament poster.");
  }
}

/**
 * Pure deterministic normalizer & winner/feeder cross-verifier for raw AI tournament extractions.
 * Exported directly for unit testing.
 */
export function normalizeTournamentExtraction(
  parsed: Record<string, unknown>
): TournamentPosterExtractionResult {
  const tournamentName = String(parsed.tournament_name || "").trim() || "Untitled Tournament";
  const leagueNameRaw = typeof parsed.league_name === "string" ? parsed.league_name.trim() : "";
  const leagueName = leagueNameRaw || null;

  const rawYear =
    typeof parsed.year === "number" && Number.isFinite(parsed.year)
      ? Math.trunc(parsed.year)
      : typeof parsed.year === "string" && /^\d{4}$/.test(parsed.year.trim())
        ? parseInt(parsed.year.trim(), 10)
        : inferYearFromName(tournamentName);

  const rawSeriesName =
    typeof parsed.series_name === "string" && parsed.series_name.trim()
      ? parsed.series_name.trim()
      : inferSeriesName(tournamentName);

  const rawBracketSize =
    typeof parsed.bracket_size === "number" && Number.isFinite(parsed.bracket_size)
      ? Math.trunc(parsed.bracket_size)
      : null;

  const rawDefaultFormat =
    typeof parsed.default_match_format === "string" && parsed.default_match_format.trim()
      ? parsed.default_match_format.trim()
      : "1v1";

  const rawMatchups = Array.isArray(parsed.matchups)
    ? (parsed.matchups as Array<Record<string, unknown>>)
    : [];

  // Infer bracket size from earliest-round match count if AI omitted it
  const firstPassRoundIndices = rawMatchups.map((m) =>
    typeof m.round_index === "number" && Number.isFinite(m.round_index)
      ? Math.trunc(m.round_index)
      : 0
  );
  const maxRawRound =
    firstPassRoundIndices.length > 0 ? Math.max(...firstPassRoundIndices) : 0;
  const minRawRound =
    firstPassRoundIndices.length > 0 ? Math.min(...firstPassRoundIndices) : 0;
  const roundZeroCount = rawMatchups.filter((m) => {
    const r = typeof m.round_index === "number" ? Math.trunc(m.round_index) : 0;
    return r === minRawRound;
  }).length;

  let inferredBracketSize = rawBracketSize;
  if (!inferredBracketSize && roundZeroCount > 0) {
    const pow2 = Math.pow(2, Math.ceil(Math.log2(roundZeroCount * 2)));
    if (pow2 >= 4 && pow2 <= 64) {
      inferredBracketSize = pow2;
    }
  }

  const normalizedMatchups: TournamentPosterMatchup[] = [];

  for (let idx = 0; idx < rawMatchups.length; idx++) {
    const m = rawMatchups[idx];
    const rawSides = Array.isArray(m.sides) ? (m.sides as Array<Record<string, unknown>>) : [];

    let sideAEmcees: string[] = [];
    let sideBEmcees: string[] = [];
    let sideAEliminated = false;
    let sideBEliminated = false;

    if (rawSides.length > 0) {
      const sideAObj =
        rawSides.find((s) => String(s.team_side || "").toLowerCase() === "a") ||
        rawSides[0];
      const sideBObj =
        rawSides.find((s) => String(s.team_side || "").toLowerCase() === "b") ||
        rawSides[1];

      sideAEmcees = normalizeEmceeList(sideAObj?.emcees);
      sideBEmcees = normalizeEmceeList(sideBObj?.emcees);
      sideAEliminated = Boolean(sideAObj?.is_eliminated);
      sideBEliminated = Boolean(sideBObj?.is_eliminated);
    } else {
      sideAEmcees = normalizeEmceeList(m.side_a);
      sideBEmcees = normalizeEmceeList(m.side_b);
    }

    // Drop completely empty TBD vs TBD slots
    if (sideAEmcees.length === 0 && sideBEmcees.length === 0) {
      continue;
    }

    const isTbd = sideAEmcees.length === 0 || sideBEmcees.length === 0 || Boolean(m.is_tbd);

    const roundIndex =
      typeof m.round_index === "number" && Number.isFinite(m.round_index)
        ? Math.trunc(m.round_index)
        : 0;

    const stage = normalizeBracketStage(
      typeof m.stage === "string" ? m.stage : null,
      {
        bracketSize: inferredBracketSize,
        roundIndex,
        maxRoundIndex: maxRawRound,
      }
    );

    const matchNumber =
      typeof m.match_number === "number" && Number.isFinite(m.match_number) && m.match_number > 0
        ? Math.trunc(m.match_number)
        : idx + 1;

    const rawBracketSide = String(m.bracket_side || "").toLowerCase();
    const bracketSide: "left" | "right" | "center" =
      rawBracketSide === "left" || rawBracketSide === "right" || rawBracketSide === "center"
        ? rawBracketSide
        : stage === "Finals" || stage === "3rd Place"
          ? "center"
          : "left";

    const slotKey =
      typeof m.slot_key === "string" && m.slot_key.trim()
        ? m.slot_key.trim()
        : `r${roundIndex}-m${matchNumber}`;

    let matchFormat =
      typeof m.match_format === "string" && m.match_format.trim()
        ? m.match_format.trim()
        : rawDefaultFormat;
    if (sideAEmcees.length === 2 && sideBEmcees.length === 2) {
      matchFormat = "2v2";
    } else if (
      sideAEmcees.length > 0 &&
      sideBEmcees.length > 0 &&
      sideAEmcees.length !== sideBEmcees.length &&
      (sideAEmcees.length > 1 || sideBEmcees.length > 1)
    ) {
      matchFormat = "handicap";
    } else if (sideAEmcees.length === 3 && sideBEmcees.length === 3) {
      matchFormat = "3v3";
    }

    const vocalFormat =
      m.vocal_format === "with_beat" || m.vocal_format === "freestyle"
        ? m.vocal_format
        : "a_cappella";

    // Infer winner from explicit winner_side OR strike-through eliminated cues
    let winnerSide: "a" | "b" | null = null;
    const rawWinner = String(m.winner_side || "").toLowerCase().trim();
    if (rawWinner === "a" || rawWinner === "b") {
      winnerSide = rawWinner;
    } else if (!isTbd) {
      if (sideAEliminated && !sideBEliminated) {
        winnerSide = "b";
      } else if (sideBEliminated && !sideAEliminated) {
        winnerSide = "a";
      }
    }

    const sides: TournamentPosterSide[] = [
      {
        team_side: "a",
        label: "Side A",
        emcees: sideAEmcees,
        is_eliminated: sideAEliminated,
      },
      {
        team_side: "b",
        label: "Side B",
        emcees: sideBEmcees,
        is_eliminated: sideBEliminated,
      },
    ];

    const name =
      typeof m.name === "string" && m.name.trim()
        ? m.name.trim()
        : `${sideAEmcees.join(" & ") || "TBD"} vs ${sideBEmcees.join(" & ") || "TBD"}`;

    normalizedMatchups.push({
      slot_key: slotKey,
      stage,
      round_index: roundIndex,
      match_number: matchNumber,
      bracket_side: bracketSide,
      feeds_into_slot_key:
        typeof m.feeds_into_slot_key === "string" && m.feeds_into_slot_key.trim()
          ? m.feeds_into_slot_key.trim()
          : null,
      name,
      match_format: matchFormat,
      vocal_format: vocalFormat,
      sides,
      winner_side: isTbd ? null : winnerSide,
      is_tbd: isTbd,
      raw_text: typeof m.raw_text === "string" ? m.raw_text : "",
    });
  }

  // Sort deterministically by stage order → round_index → match_number
  normalizedMatchups.sort((a, b) => {
    const stageDiff = stageOrderRank(a.stage) - stageOrderRank(b.stage);
    if (stageDiff !== 0) return stageDiff;
    if (a.round_index !== b.round_index) return a.round_index - b.round_index;
    return a.match_number - b.match_number;
  });

  // Re-index normalized round_index by distinct stage order and infer missing feeds_into_slot_key
  const distinctStages = Array.from(
    new Set(normalizedMatchups.filter((m) => m.stage !== "3rd Place").map((m) => m.stage))
  );
  const stageToRoundIdx = new Map<string, number>();
  distinctStages.forEach((stage, i) => stageToRoundIdx.set(stage, i));

  for (const m of normalizedMatchups) {
    if (stageToRoundIdx.has(m.stage)) {
      m.round_index = stageToRoundIdx.get(m.stage)!;
    }
  }

  const bySlotKey = new Map<string, TournamentPosterMatchup>();
  const byRoundAndNum = new Map<string, TournamentPosterMatchup>();
  for (const m of normalizedMatchups) {
    bySlotKey.set(m.slot_key, m);
    byRoundAndNum.set(`${m.round_index}:${m.match_number}`, m);
  }

  // Validate/backfill feeds_into_slot_key using explicit references or standard Math.ceil(match_number / 2)
  for (const m of normalizedMatchups) {
    if (m.stage === "Finals" || m.stage === "3rd Place") {
      m.feeds_into_slot_key = null;
      continue;
    }
    if (m.feeds_into_slot_key && bySlotKey.has(m.feeds_into_slot_key)) {
      continue;
    }
    const nextRound = m.round_index + 1;
    const expectedParentNum = Math.ceil(m.match_number / 2);
    const parentCandidate = byRoundAndNum.get(`${nextRound}:${expectedParentNum}`);
    if (parentCandidate && parentCandidate.slot_key !== m.slot_key) {
      m.feeds_into_slot_key = parentCandidate.slot_key;
    } else {
      // Fallback: look for a match in the next round containing either side's emcees
      const nextRoundMatches = normalizedMatchups.filter(
        (cand) => cand.round_index === nextRound && cand.stage !== "3rd Place"
      );
      const sideA = m.sides[0]?.emcees || [];
      const sideB = m.sides[1]?.emcees || [];
      const matchedParent = nextRoundMatches.find((cand) => {
        const candKeys = new Set(
          cand.sides.flatMap((s) => s.emcees).map(normalizeNameKey).filter(Boolean)
        );
        return (
          sideMatchesEmceeSet(sideA, candKeys) ||
          sideMatchesEmceeSet(sideB, candKeys)
        );
      });
      m.feeds_into_slot_key = matchedParent?.slot_key || null;
    }
  }

  // Cross-verify winners deterministically from next-round advancement
  for (const m of normalizedMatchups) {
    if (m.is_tbd || m.stage === "Finals" || m.stage === "3rd Place") continue;
    const sideA = m.sides[0]?.emcees || [];
    const sideB = m.sides[1]?.emcees || [];

    // Check linked parent match first, then all matches in the next round
    const parentMatch = m.feeds_into_slot_key ? bySlotKey.get(m.feeds_into_slot_key) : null;
    const nextRoundMatches = parentMatch
      ? [parentMatch]
      : normalizedMatchups.filter(
          (cand) => cand.round_index === m.round_index + 1 && cand.stage !== "3rd Place"
        );

    const nextRoundKeys = new Set(
      nextRoundMatches
        .flatMap((cand) => cand.sides.flatMap((s) => s.emcees))
        .map(normalizeNameKey)
        .filter(Boolean)
    );

    const aAdvanced = sideMatchesEmceeSet(sideA, nextRoundKeys);
    const bAdvanced = sideMatchesEmceeSet(sideB, nextRoundKeys);

    if (aAdvanced && !bAdvanced) {
      m.winner_side = "a";
    } else if (bAdvanced && !aAdvanced) {
      m.winner_side = "b";
    }
  }

  // Resolve Champion & Runner-Up from explicit AI fields AND Finals matchup cross-check
  let championEmcees = normalizeEmceeList(parsed.champion_emcees);
  let runnerUpEmcees = normalizeEmceeList(parsed.runner_up_emcees);

  const finalsMatch = normalizedMatchups.find(
    (m) => m.stage === "Finals" && !m.is_tbd
  );
  if (finalsMatch) {
    const sideA = finalsMatch.sides[0]?.emcees || [];
    const sideB = finalsMatch.sides[1]?.emcees || [];

    if (!finalsMatch.winner_side && championEmcees.length > 0) {
      const champKeys = new Set(championEmcees.map(normalizeNameKey).filter(Boolean));
      if (sideMatchesEmceeSet(sideA, champKeys)) {
        finalsMatch.winner_side = "a";
      } else if (sideMatchesEmceeSet(sideB, champKeys)) {
        finalsMatch.winner_side = "b";
      }
    }

    if (finalsMatch.winner_side === "a") {
      if (championEmcees.length === 0) championEmcees = [...sideA];
      if (runnerUpEmcees.length === 0) runnerUpEmcees = [...sideB];
    } else if (finalsMatch.winner_side === "b") {
      if (championEmcees.length === 0) championEmcees = [...sideB];
      if (runnerUpEmcees.length === 0) runnerUpEmcees = [...sideA];
    }
  }

  const effectiveDefaultFormat =
    normalizedMatchups.some((m) => m.match_format === "2v2")
      ? "2v2"
      : rawDefaultFormat;

  return {
    league_name: leagueName,
    tournament_name: tournamentName,
    series_name: rawSeriesName,
    year: rawYear,
    default_match_format: effectiveDefaultFormat,
    bracket_size: inferredBracketSize,
    matchups: normalizedMatchups,
    champion_emcees: championEmcees,
    runner_up_emcees: runnerUpEmcees,
  };
}

export async function extractTournamentFromPosterImage(
  imageBase64: string,
  mimeType: string = "image/jpeg"
): Promise<TournamentPosterExtractionResult> {
  const prompt = `
You are an expert archivist and historian for battle rap leagues, specializing in Filipino rap battle tournaments (such as FlipTop Isabuhay, FlipTop Dos Por Dos, Motus Pedestal, PSP Matira Mayaman, Sunugan, Bahay Katay, Pulo, etc.).

Analyze this uploaded rap battle TOURNAMENT BRACKET poster image in detail. Extract the tournament metadata, every bracket matchup across all rounds, crossed-out/eliminated visual cues, bracket progression links, and champion/runner-up standings if crowned.

CRITICAL INSTRUCTIONS & DOMAIN RULES:
1. TOURNAMENT METADATA:
   - "league_name": Organizing league shown on the poster (e.g. "FlipTop", "Motus", "PSP", "Sunugan", "Bahay Katay", "Pulo").
   - "tournament_name": Full tournament title including year/edition if printed (e.g. "Isabuhay 2026", "Dos Por Dos 2024", "Pedestal 5", "Matira Mayaman"). Do NOT prefix with the league name unless part of the title.
   - "series_name": Recurring tournament series name without the year/edition number (e.g. "Isabuhay", "Dos Por Dos", "Pedestal"). Null if one-off.
   - "year": 4-digit integer year (e.g. 2026) or null if not shown.
   - "default_match_format": "1v1" for solo tournaments (Isabuhay, Pedestal) or "2v2" for duo/tag-team tournaments (Dos Por Dos).
   - "bracket_size": Number of total starting entrants/teams (e.g. 8, 16, 32).

2. READING SYMMETRIC SPLIT BRACKETS & MATCH NUMBERING (CRITICAL):
   - Many battle rap brackets (like FlipTop Isabuhay) are symmetric: the LEFT half progresses left-to-right toward the center Finals, and the RIGHT half progresses right-to-left toward the center Finals.
   - Order matchups within each round consistently:
     - First all LEFT-half matches from TOP to BOTTOM (match_number 1, 2, 3, 4...),
     - Then all RIGHT-half matches from TOP to BOTTOM (continuing match_number 5, 6, 7, 8...).
   - Assign a unique deterministic "slot_key" per matchup (e.g., "r16-1".."r16-8", "qf-1".."qf-4", "sf-1".."sf-2", "finals-1").
   - Set "feeds_into_slot_key" to the exact "slot_key" of the next-round match that this match's winner advances into (null for Finals / 3rd Place).
     - Example for 16-person bracket:
       - "r16-1" & "r16-2" -> "qf-1"
       - "r16-3" & "r16-4" -> "qf-2"
       - "r16-5" & "r16-6" -> "qf-3"
       - "r16-7" & "r16-8" -> "qf-4"
       - "qf-1" & "qf-2" -> "sf-1"
       - "qf-3" & "qf-4" -> "sf-2"
       - "sf-1" & "sf-2" -> "finals-1"

3. STAGE NAMES (USE STANDARDIZED LABELS):
   - Use "Round of 32", "Round of 16", "Quarterfinals", "Semifinals", "Finals", "3rd Place", or "Play-in".
   - If the poster says "ELIMINATION" for an 8-match opening round (16 entrants), use "Round of 16".

4. DETECTING WINNERS, CROSSED-OUT LOSERS & TBD SLOTS:
   - Carefully inspect each name box for visual elimination cues: torn/ripped bars, strike-through lines, X marks, dimmed/grayed-out text.
   - Set "is_eliminated": true on any side that is crossed out / ripped / eliminated, and false on surviving sides.
   - Also cross-check against the next round: if an emcee appears in the next round, they WON the feeder match ("winner_side": "a" or "b").
   - If a match has NOT been decided yet (neither side crossed out and neither appears in the next round — e.g. an upcoming Finals match like "KEELAN vs POISON13"), set "winner_side": null!
   - SKIP completely empty "TBD vs TBD" future boxes. If a match has only 1 known side and 1 empty/TBD side, include it with "is_tbd": true and empty "emcees": [] on the unknown side.
   - For 2v2 tag-team brackets (e.g. "Loonie & Abra vs Shehyee & Smugglaz"), put BOTH partner stage names in the side's "emcees" array: ["Loonie", "Abra"].
   - NEVER extract sponsor logos (e.g. Real Jokes, HGHMNDS, KRWN, Blvck MNL, Linya-Linya, FlipTop Beer, Hype Beat, Ulap, SevenFour, Unhngd) as emcees!

5. CHAMPION & RUNNER-UP:
   - ONLY populate "champion_emcees" and "runner_up_emcees" if the Finals match is clearly decided (one Finals side is crossed out/eliminated, or a Champion is explicitly crowned/highlighted on the graphic). Otherwise return empty arrays [].

Return a JSON object conforming strictly to this structure:
{
  "league_name": "FlipTop",
  "tournament_name": "Isabuhay 2026",
  "series_name": "Isabuhay",
  "year": 2026,
  "default_match_format": "1v1",
  "bracket_size": 16,
  "champion_emcees": [],
  "runner_up_emcees": [],
  "matchups": [
    {
      "slot_key": "r16-1",
      "stage": "Round of 16",
      "round_index": 0,
      "match_number": 1,
      "bracket_side": "left",
      "feeds_into_slot_key": "qf-1",
      "name": "Shehyee vs Bagsik",
      "match_format": "1v1",
      "vocal_format": "a_cappella",
      "winner_side": "a",
      "is_tbd": false,
      "raw_text": "SHEHYEE vs BAGSIK",
      "sides": [
        { "team_side": "a", "label": "Side A", "emcees": ["Shehyee"], "is_eliminated": false },
        { "team_side": "b", "label": "Side B", "emcees": ["Bagsik"], "is_eliminated": true }
      ]
    }
  ]
}
`;

  try {
    const { text } = await generateGeminiContentWithRetry({
      kind: "vision",
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
      contents: [
        prompt,
        {
          inlineData: {
            mimeType,
            data: imageBase64,
          },
        },
      ],
    });

    const parsed = parseGeminiJson(text);
    return normalizeTournamentExtraction(parsed);
  } catch (err: unknown) {
    if (err instanceof GeminiServiceError) {
      throw err;
    }
    const message = err instanceof Error ? err.message : String(err);
    console.error("Gemini Tournament Poster Extraction Error:", err);
    throw new Error(`Failed to extract tournament bracket from poster: ${message}`);
  }
}
