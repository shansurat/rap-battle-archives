export const MOTUS_PROMPT_VERSION = "v3";

export const UNKNOWN_JUDGE_GUEST_NAME = "Unknown";

const TAGALOG_JUDGE_STOPWORDS = new Set<string>([
  "unknown",
  "crowd",
  "audience",
  "tba",
  "n/a",
  "none",
  "null",
  "judge",
  "judges",
  "hurado",
  "host",
  "emcee",
  "mc",
  "winner",
  "panalo",
  "tabla",
  "draw",
  "tie",
  "promo",
  "tryout",
  "overtime",
  "ot",
  "motus",
  "battle",
  "league",
  "fliptop",
  "pedestal",
  "kuwagagohan",
  "nokturna",
  "boboto",
  "binoto",
  "iboboto",
  "boto",
  "yamado",
  "llamado",
  "dehado",
  "kuya",
  "boss",
  "pare",
  "tol",
  "pre",
  "bro",
  "sir",
  "maam",
  "last",
  "first",
  "second",
  "third",
  "round",
  "round1",
  "round2",
  "round3",
  "allthree",
  "allfive",
  "tagaytay",
  "pasig",
  "manila",
  "cavite",
  "makati",
  "quezon",
  "cebu",
  "laspinas",
  "bulacan",
  "laguna",
  "davao",
  "caloocan",
]);

export function normalizeLoose(raw: string | null | undefined): string {
  return (raw || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normalizeTight(raw: string | null | undefined): string {
  return normalizeLoose(raw).replace(/\s+/g, "");
}

export function normalizeLeetspeakTight(raw: string | null | undefined): string {
  return (raw || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\$/g, "s")
    .replace(/@/g, "a")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

export interface MotusBattleSide {
  side: string;
  label: string;
  emceeIds: string[];
  memberNames: string[];
}

export interface MotusBattleTarget {
  id: string;
  slug: string;
  eventName: string | null;
  eventYear: number | null;
  eventDate: string | null;
  matchFormat: string | null;
  existingWinner: string[];
  existingIsPromo: boolean;
  existingIsTryout: boolean;
  existingJudgmentsCount: number;
  youtubeId: string | null;
  youtubeTitle: string | null;
  durationSeconds: number;
  expectedJudges?: string[];
  sides: MotusBattleSide[];
  inTournament: boolean;
  tournamentId: string | null;
  tournamentName: string | null;
  tournamentStage: string | null;
  tournamentBattleId: string | null;
  nextMatchId: string | null;
}

export interface MotusTournamentPlacementRow {
  tournamentId: string;
  emceeId: string;
  placement: number;
}

export interface PedestalExpectedWinner {
  battleId: string;
  expectedSide: string;
  expectedLabel: string;
  source: "next_match" | "placement_1";
}

export interface DbEmceeLookup {
  id: string;
  stage_name: string;
  aliases: string[] | null;
}

export interface DbJudgeLookup {
  id: string;
  emcee_id: string | null;
  guest_name: string | null;
}

export interface TranscriptSegment {
  offset: number;
  duration?: number;
  text: string;
}

export interface GeminiExtractedJudge {
  name: string;
  voted_for_side: string;
  name_confidence: "high" | "medium" | "unknown";
  evidence: string;
}

export type MotusBattleType =
  | "judged"
  | "promo"
  | "tryout"
  | "draw"
  | "unjudged"
  | "no_show";

export interface GeminiExtractionOutput {
  status: "extracted" | "announcement_not_found";
  battle_type: MotusBattleType | null;
  winner_side: string | null;
  winner_name: string | null;
  announced_tally: string | null;
  tally_by_side: Record<string, number> | null;
  host_quote: string | null;
  judges: GeminiExtractedJudge[];
  confidence: "high" | "medium" | "low";
  notes: string | null;
}

export type ExtractionMethod =
  | "transcript_text"
  | "youtube_video_pass1"
  | "youtube_video_pass2"
  | "manual_override";

export interface MotusExtractionRecord {
  battleId: string;
  slug: string;
  youtubeId: string | null;
  promptVersion: string;
  extractedAt: string;
  method: ExtractionMethod;
  windowStartSec: number | null;
  windowEndSec: number | null;
  modelUsed: string | null;
  totalTokens: number;
  transcriptEndingHasVerdictCue?: boolean | null;
  pass1HadNoVerdict?: boolean;
  raw: GeminiExtractionOutput;
}

export interface ResolvedJudgeVote {
  judgeType: "emcee" | "guest" | "unknown";
  emceeId?: string;
  guestName?: string;
  displayName: string;
  votedForTeam: string;
  sortOrder: number;
}

export interface ValidatedMotusDecision {
  battleId: string;
  slug: string;
  action:
    | "apply"
    | "needs_review"
    | "skip_already_filled"
    | "skip_no_video";
  reasons: string[];
  battleType: MotusBattleType | null;
  nextWinner: string[] | null;
  nextIsPromo: boolean | null;
  nextIsTryout: boolean | null;
  judgments: ResolvedJudgeVote[];
  tallyLabel: string | null;
  namedJudgesCount: number;
  unknownJudgesCount: number;
  pedestalExpectedSide: string | null;
  pedestalVerified: boolean;
  hostQuote: string | null;
  method: ExtractionMethod | null;
  confidence: "high" | "medium" | "low" | null;
}

/**
 * Derives authoritative ground-truth winners for Pedestal tournament battles
 * from bracket advancement edges (`next_match_id`) and champion placements (`placement = 1`).
 */
export function derivePedestalExpectedWinners(
  battles: MotusBattleTarget[],
  placements: MotusTournamentPlacementRow[]
): Map<string, PedestalExpectedWinner> {
  const result = new Map<string, PedestalExpectedWinner>();
  const byTournamentBattleId = new Map<string, MotusBattleTarget>();
  for (const b of battles) {
    if (b.tournamentBattleId) {
      byTournamentBattleId.set(b.tournamentBattleId, b);
    }
  }

  const championEmceeIdsByTournament = new Map<string, Set<string>>();
  for (const p of placements) {
    if (p.placement !== 1) continue;
    let set = championEmceeIdsByTournament.get(p.tournamentId);
    if (!set) {
      set = new Set<string>();
      championEmceeIdsByTournament.set(p.tournamentId, set);
    }
    set.add(p.emceeId);
  }

  for (const b of battles) {
    if (!b.inTournament) continue;

    // 1. Advancement edge: which side's emcee appears in the next match?
    if (b.nextMatchId) {
      const nextBattle = byTournamentBattleId.get(b.nextMatchId);
      if (nextBattle) {
        const nextEmceeIds = new Set(
          nextBattle.sides.flatMap((s) => s.emceeIds)
        );
        const advancingSides = b.sides.filter((s) =>
          s.emceeIds.some((id) => nextEmceeIds.has(id))
        );
        if (advancingSides.length === 1) {
          result.set(b.id, {
            battleId: b.id,
            expectedSide: advancingSides[0].side,
            expectedLabel: advancingSides[0].label,
            source: "next_match",
          });
          continue;
        }
      }
    }

    // 2. Finals champion placement
    if (
      b.tournamentId &&
      b.tournamentStage &&
      /^finals?$|^championship$/i.test(b.tournamentStage.trim())
    ) {
      const champs = championEmceeIdsByTournament.get(b.tournamentId);
      if (champs && champs.size > 0) {
        const winningSides = b.sides.filter((s) =>
          s.emceeIds.some((id) => champs.has(id))
        );
        if (winningSides.length === 1) {
          result.set(b.id, {
            battleId: b.id,
            expectedSide: winningSides[0].side,
            expectedLabel: winningSides[0].label,
            source: "placement_1",
          });
        }
      }
    }
  }

  return result;
}

const HOST_CLOSING_CUE_REGEX =
  /\b(boto ng hurado|hurado|panalo|mag[- ]?ingay para kay|promo battle|promo lang|walang hurado|split decision|unanimous|all three|all five|overtime|tabla|draw|5-0|3-0|3-2|4-1|5-2|2-1|7-0|4-3|6-1)\b/i;

/**
 * Extracts compact intro + ending/judging slices from YouTube auto-captions
 * so Layer 1 text extraction is fast, cheap, and captures promo intros + full judging.
 */
export function selectTranscriptWindow(
  segments: TranscriptSegment[],
  durationSeconds: number
): {
  introText: string;
  endingText: string;
  endingStartSec: number;
  endingEndSec: number;
} {
  if (segments.length === 0) {
    return { introText: "", endingText: "", endingStartSec: 0, endingEndSec: 0 };
  }

  // youtube-transcript returns offset in ms; normalize defensively if seconds were provided
  const maxRawOffset = segments[segments.length - 1]?.offset || 0;
  const isMilliseconds =
    durationSeconds > 0
      ? maxRawOffset > durationSeconds * 3
      : maxRawOffset > 5000;
  const toSec = (offset: number) =>
    isMilliseconds ? Math.floor(offset / 1000) : Math.floor(offset);

  const normalized = segments.map((s) => ({
    sec: toSec(s.offset),
    text: (s.text || "").replace(/\s+/g, " ").trim(),
  }));

  const totalEndSec = Math.max(
    durationSeconds || 0,
    normalized[normalized.length - 1]?.sec || 0
  );

  // Intro slice: first 120 seconds (catches promo/tryout announcements at start)
  const introText = normalized
    .filter((s) => s.sec <= 120 && s.text)
    .map((s) => `[${s.sec}s] ${s.text}`)
    .join(" ")
    .slice(0, 2000);

  // Ending slice: anchor on earliest host-closing keyword in final 45%, or fallback to last 420s
  const searchFloorSec = Math.floor(totalEndSec * 0.55);
  let anchorSec = Math.max(0, totalEndSec - 420);
  for (const seg of normalized) {
    if (seg.sec < searchFloorSec) continue;
    if (HOST_CLOSING_CUE_REGEX.test(seg.text)) {
      anchorSec = Math.max(0, Math.min(anchorSec, seg.sec - 25));
      break;
    }
  }
  // Cap maximum ending span at 720s so transcripts stay focused and cheap
  anchorSec = Math.max(anchorSec, Math.max(0, totalEndSec - 720));

  const endingText = normalized
    .filter((s) => s.sec >= anchorSec && s.text)
    .map((s) => `[${s.sec}s] ${s.text}`)
    .join(" ")
    .slice(0, 18000);

  return {
    introText,
    endingText,
    endingStartSec: anchorSec,
    endingEndSec: totalEndSec,
  };
}

export function parseDescriptionJudges(
  description: string | null | undefined
): string[] {
  if (!description) return [];
  const normalized = `${description.replace(/\r/g, "")}\n\n`;
  const match = normalized.match(
    /judged\s+by\s*:\s*\n([\s\S]*?)(?:\n\s*\n|\n(?:instrumental|music|video|beat|played|sponsored|introduction|follow|subscribe|special|edited|directed|bahay|facebook|youtube|camera|audio|sound|hosted))/i
  );
  if (!match) return [];

  const seen = new Set<string>();
  const judges: string[] = [];
  for (const rawLine of match[1].split("\n")) {
    const cleaned = rawLine
      .replace(/https?:\/\/\S+/gi, "")
      .replace(/^\s*[-,&•*]+\s*|\s*[-,&•*]+\s*$/g, "")
      .trim();
    if (!cleaned) continue;
    if (/^(?:https?:|www\.|fb\.|and|&)$/i.test(cleaned)) continue;
    const key = cleaned.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    judges.push(cleaned);
  }
  return judges;
}

export interface ExtractionPromptOptions {
  leagueName?: string;
  tournamentLabel?: string;
}

/**
 * Builds the strict structured extraction prompt shared across Layer 1 (transcript)
 * and Layer 2 (Gemini direct YouTube video/audio).
 */
export function buildMotusExtractionPrompt(
  battle: MotusBattleTarget,
  knownJudgeNames: string[],
  mode: "transcript_text" | "youtube_video",
  transcriptContext?: { introText: string; endingText: string },
  promptOptions?: ExtractionPromptOptions
): string {
  const leagueName = promptOptions?.leagueName || "Motus Battle League";
  const tournamentLabel = promptOptions?.tournamentLabel || "Pedestal";
  const hostHint = /motus/i.test(leagueName)
    ? "typically M Zhayt or event emcee"
    : /bahay\s*katay/i.test(leagueName)
      ? "typically Abaddon, Flict-G, M Zhayt, or Yan-E"
      : "the event host";

  const sidesDesc = battle.sides
    .map((s) => `- Side "${s.side}": ${s.label}`)
    .join("\n");
  const validSideCodes = battle.sides.map((s) => `"${s.side}"`).join(" | ");
  const competitorNamesList = battle.sides
    .flatMap((s) => s.memberNames)
    .join(", ");

  const expectedJudgesBlock =
    battle.expectedJudges && battle.expectedJudges.length > 0
      ? `\nOfficial video description credited judges (${battle.expectedJudges.length} listed): ${battle.expectedJudges.join(", ")}\nUse these exact spellings when attributing each judge's spoken vote. Still verify each judge's actual spoken vote and the host's official tally from the clip — NEVER invent a verdict or guess votes if the video does not show/announce them.\n`
      : "";

  const tournamentContext = battle.inTournament
    ? `Tournament Context: ${battle.tournamentName || tournamentLabel}${battle.tournamentStage ? ` (${battle.tournamentStage})` : ""}. (Tournament matches are NEVER promo battles.)`
    : "Tournament Context: Non-tournament / regular card match (could be judged, promo, tryout, draw, or unjudged).";

  const sourceInstructions =
    mode === "transcript_text"
      ? `You are analyzing auto-generated Tagalog/English YouTube captions from the intro and ending of this battle. Auto-captions may misspell emcee/judge names phonetically (e.g., "Casper" for "Caspher", "Jesu" for "Jezu", "har" for "Harm A"). Use the exact competitor names above to resolve phonetic spellings.`
      : `Watch AND listen carefully to the audio/video segment, focusing on the host's closing announcement after the final round and each judge's spoken vote.`;

  const transcriptBlock =
    mode === "transcript_text" && transcriptContext
      ? `\n\n=== INTRO TRANSCRIPT (first ~2 min) ===\n${transcriptContext.introText || "(empty)"}\n\n=== ENDING / JUDGING TRANSCRIPT ===\n${transcriptContext.endingText || "(empty)"}`
      : "";

  return `You are a meticulous Filipino battle rap archivist analyzing a ${leagueName} match.
Battle: ${battle.slug}${battle.eventName ? ` | Event: ${battle.eventName}` : ""}${battle.eventYear ? ` (${battle.eventYear})` : ""} | Format: ${battle.matchFormat || "1v1"}
${tournamentContext}

Competitor Sides (USE THESE EXACT SIDE CODES):
${sidesDesc}
${expectedJudgesBlock}
Known Filipino battle rap judges/emcees for spelling reference (NOT exhaustive):
${knownJudgeNames.slice(0, 260).join(", ")}

${sourceInstructions}

CRITICAL RULES:
1. If the provided clip/transcript does NOT contain the end of the battle or any host verdict/closing announcement (for example, it starts mid-judging after the host already announced the result, cuts off mid-round, or ends right after the last rapper's verse with outro music and NO host verdict), return "status": "announcement_not_found" with "confidence": "low". NEVER guess "promo" and NEVER treat a rapper's own battle verse, bragging bars, or post-round trash talk as a host verdict! Only the HOST (${hostHint} after all rounds finish) announces the official verdict ("ang boto ng hurado", "mag-ingay para kay...", "promo battle", etc.).
2. Classify "battle_type":
   - "judged": Host explicitly announces a winner and/or vote tally (e.g. "3-0", "2-1", "5-0", "4-1", "3-2", "7-0", "5-2", "4-3", "all 3 votes", "split decision") or judges cast deciding votes. Note: in YouTube Tagalog auto-captions, spoken tallies are often concatenated without a hyphen ("21" = 2-1, "30" = 3-0, "32" = 3-2, "41" = 4-1, "43" = 4-3, "50" = 5-0, "52" = 5-2, "61" = 6-1, "70" = 7-0); pay close attention to split decisions like 2-1, 3-2, 4-1, 4-3, 5-2 and NEVER default a split decision to unanimous!
   - "promo": ONLY when the host explicitly announces it is a promo/exhibition battle with no judging ("promo battle lang 'to", "walang hurado", "exhibition", "di judged") OR explicitly closes the battle right after Round 3 thanking the crowd/emcees with zero judging segment. You MUST provide a verbatim "host_quote" proving promo status!
   - "tryout": Host explicitly calls it a tryout battle.
   - "draw": Host announces an official draw / tie ("tabla", "draw", e.g., "2-2" with no tiebreaker).
   - "no_show": Won by default / opponent no-show.
   - "unjudged": Battle clearly ends after rounds with the host closing out the battle with no decision announced and not called a promo.
3. For "winner_side", use ONLY one of the exact side codes: ${validSideCodes} (or "draw" for draws, null for promo/tryout/unjudged).
4. For "tally_by_side", output an object mapping each side code to its integer vote count (e.g., {"a": 1, "b": 2} for a 2-1 win by Side b, or {"a": 0, "b": 5} for a 5-0 win by Side b) ONLY when the exact numeric tally is announced by the host or clearly countable from all judges. If the winner is clearly announced without a score tally, set "announced_tally": null and "tally_by_side": null.
5. For "judges":
   - Each entry represents ONE judge's vote with "voted_for_side": ${validSideCodes} | "draw".
   - If the host announces an exact tally (e.g., "5-0" -> 5 judges), output exactly that many judge entries so the counts match the tally.
   - ONLY set a judge's "name" to a real stage name if they explicitly introduce themselves ("Yo, [Name] 'to", "Ako si [Name]"), or the host calls them by name, with "name_confidence": "high".
   - Write the judge's EXACT spoken stage name (fixing only obvious 1-letter spelling typos). NEVER force-match an unclear spoken word to a loosely similar name from the reference list — if unsure, set "name": "Unknown" and "name_confidence": "unknown".
   - NEVER use Tagalog filler words ("Boboto", "Yamado", "Llamado", "Kuya", "Last", "Boss", "Pare") or the battle's own competitors (${competitorNamesList}) as judge names!
   - If a judge's name is not explicitly and clearly stated, set "name": "Unknown" and "name_confidence": "unknown".

Return ONLY valid JSON with fields in THIS EXACT ORDER (always transcribe host_quote FIRST before deciding winner_side and tally_by_side!):
{
  "status": "extracted" | "announcement_not_found",
  "host_quote": string | null,
  "battle_type": "judged" | "promo" | "tryout" | "draw" | "unjudged" | "no_show" | null,
  "winner_name": string | null,
  "winner_side": string | null,
  "announced_tally": string | null,
  "tally_by_side": { "<side>": number } | null,
  "judges": [
    {
      "name": string,
      "voted_for_side": string,
      "name_confidence": "high" | "medium" | "unknown",
      "evidence": string
    }
  ],
  "confidence": "high" | "medium" | "low",
  "notes": string | null
}
DOUBLE-CHECK BEFORE FINISHING: Confirm that winner_side matches the EXACT side code of the emcee named in host_quote (e.g., if host_quote says "para kay [Emcee on Side a]", winner_side MUST be "a" and tally_by_side MUST give Side "a" the winning vote count, NOT Side "b"!).${transcriptBlock}`;
}

/**
 * Safely parses and normalizes Gemini JSON responses.
 */
export function parseGeminiExtractionJson(rawText: string): GeminiExtractionOutput {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;

  const status =
    parsed.status === "announcement_not_found"
      ? "announcement_not_found"
      : "extracted";

  const validTypes = new Set<MotusBattleType>([
    "judged",
    "promo",
    "tryout",
    "draw",
    "unjudged",
    "no_show",
  ]);
  const battleType =
    typeof parsed.battle_type === "string" &&
    validTypes.has(parsed.battle_type as MotusBattleType)
      ? (parsed.battle_type as MotusBattleType)
      : null;

  const confidence =
    parsed.confidence === "high" ||
    parsed.confidence === "medium" ||
    parsed.confidence === "low"
      ? parsed.confidence
      : "low";

  let tallyBySide: Record<string, number> | null = null;
  if (
    parsed.tally_by_side &&
    typeof parsed.tally_by_side === "object" &&
    !Array.isArray(parsed.tally_by_side)
  ) {
    const cleanMap: Record<string, number> = {};
    let hasAny = false;
    for (const [k, v] of Object.entries(
      parsed.tally_by_side as Record<string, unknown>
    )) {
      const n = typeof v === "number" ? v : Number(v);
      if (Number.isInteger(n) && n >= 0) {
        cleanMap[k.trim().toLowerCase()] = n;
        hasAny = true;
      }
    }
    if (hasAny) tallyBySide = cleanMap;
  }

  const judgesRaw = Array.isArray(parsed.judges) ? parsed.judges : [];
  const judges: GeminiExtractedJudge[] = judgesRaw
    .filter((j): j is Record<string, unknown> => Boolean(j && typeof j === "object"))
    .map((j) => ({
      name: typeof j.name === "string" && j.name.trim() ? j.name.trim() : UNKNOWN_JUDGE_GUEST_NAME,
      voted_for_side:
        typeof j.voted_for_side === "string"
          ? j.voted_for_side.trim().toLowerCase()
          : "",
      name_confidence:
        j.name_confidence === "high" ||
        j.name_confidence === "medium" ||
        j.name_confidence === "unknown"
          ? j.name_confidence
          : "unknown",
      evidence: typeof j.evidence === "string" ? j.evidence.trim() : "",
    }));

  return {
    status,
    battle_type: battleType,
    winner_side:
      typeof parsed.winner_side === "string" && parsed.winner_side.trim()
        ? parsed.winner_side.trim().toLowerCase()
        : null,
    winner_name:
      typeof parsed.winner_name === "string" && parsed.winner_name.trim()
        ? parsed.winner_name.trim()
        : null,
    announced_tally:
      typeof parsed.announced_tally === "string" && parsed.announced_tally.trim()
        ? parsed.announced_tally.trim()
        : null,
    tally_by_side: tallyBySide,
    host_quote:
      typeof parsed.host_quote === "string" && parsed.host_quote.trim()
        ? parsed.host_quote.trim()
        : null,
    judges,
    confidence,
    notes:
      typeof parsed.notes === "string" && parsed.notes.trim()
        ? parsed.notes.trim()
        : null,
  };
}

export interface JudgeEntityIndex {
  emceeByLoose: Map<string, DbEmceeLookup>;
  emceeByTight: Map<string, DbEmceeLookup>;
  guestJudgeByLoose: Map<string, DbJudgeLookup>;
  guestJudgeByTight: Map<string, DbJudgeLookup>;
}

export function buildJudgeEntityIndex(
  emcees: DbEmceeLookup[],
  judges: DbJudgeLookup[]
): JudgeEntityIndex {
  const emceeByLoose = new Map<string, DbEmceeLookup>();
  const emceeByTight = new Map<string, DbEmceeLookup>();
  const guestJudgeByLoose = new Map<string, DbJudgeLookup>();
  const guestJudgeByTight = new Map<string, DbJudgeLookup>();

  for (const em of emcees) {
    const names = [em.stage_name, ...(em.aliases || [])].filter(Boolean);
    for (const n of names) {
      const loose = normalizeLoose(n);
      const tight = normalizeTight(n);
      if (loose && !emceeByLoose.has(loose)) emceeByLoose.set(loose, em);
      if (tight && !emceeByTight.has(tight)) emceeByTight.set(tight, em);
    }
  }

  for (const j of judges) {
    if (j.emcee_id || !j.guest_name) continue;
    const loose = normalizeLoose(j.guest_name);
    const tight = normalizeTight(j.guest_name);
    if (!loose || TAGALOG_JUDGE_STOPWORDS.has(tight)) continue;
    if (!guestJudgeByLoose.has(loose)) guestJudgeByLoose.set(loose, j);
    if (!guestJudgeByTight.has(tight)) guestJudgeByTight.set(tight, j);
  }

  return { emceeByLoose, emceeByTight, guestJudgeByLoose, guestJudgeByTight };
}

/**
 * Strictly matches an extracted judge name against existing DB emcees/judges.
 * Rejects Tagalog filler words, competitor names, and low-confidence guesses.
 */
export function matchJudgeNameStrict(
  rawName: string,
  competitorNamesTight: Set<string>,
  index: JudgeEntityIndex,
  expectedJudges?: string[]
): { judgeType: "emcee" | "guest"; emceeId?: string; guestName?: string; displayName: string } | null {
  const loose = normalizeLoose(rawName);
  const tight = normalizeTight(rawName);
  if (!loose || !tight || tight.length < 2) return null;
  if (TAGALOG_JUDGE_STOPWORDS.has(loose) || TAGALOG_JUDGE_STOPWORDS.has(tight)) {
    return null;
  }
  if (competitorNamesTight.has(tight)) {
    return null;
  }

  const matchedEmcee =
    index.emceeByLoose.get(loose) || index.emceeByTight.get(tight);
  if (matchedEmcee) {
    const matchedTight = normalizeTight(matchedEmcee.stage_name);
    if (competitorNamesTight.has(matchedTight)) return null;
    return {
      judgeType: "emcee",
      emceeId: matchedEmcee.id,
      displayName: matchedEmcee.stage_name,
    };
  }

  const matchedGuest =
    index.guestJudgeByLoose.get(loose) || index.guestJudgeByTight.get(tight);
  if (matchedGuest?.guest_name) {
    return {
      judgeType: "guest",
      guestName: matchedGuest.guest_name,
      displayName: matchedGuest.guest_name,
    };
  }

  if (expectedJudges && expectedJudges.length > 0) {
    const matchedExpected = expectedJudges.find((cand) => {
      const cLoose = normalizeLoose(cand);
      const cTight = normalizeTight(cand);
      return Boolean(cTight && (cLoose === loose || cTight === tight));
    });
    if (matchedExpected) {
      const cTight = normalizeTight(matchedExpected);
      if (!competitorNamesTight.has(cTight)) {
        return {
          judgeType: "guest",
          guestName: matchedExpected.trim(),
          displayName: matchedExpected.trim(),
        };
      }
    }
  }

  return null;
}

function parseAnnouncedTallyNumbers(raw: string | null): number[] | null {
  if (!raw) return null;
  const match = raw.match(/(\d+)\s*[-–]\s*(\d+)(?:\s*[-–]\s*(\d+))?/);
  if (!match) return null;
  const nums = [parseInt(match[1], 10), parseInt(match[2], 10)];
  if (match[3]) nums.push(parseInt(match[3], 10));
  return nums.sort((a, b) => b - a);
}

function doesWinnerNameMatchSide(
  winnerName: string,
  side: MotusBattleSide
): boolean {
  const wTight = normalizeTight(winnerName);
  const wLeet = normalizeLeetspeakTight(winnerName);
  const wLoose = normalizeLoose(winnerName);
  if (!wTight && !wLeet) return true;

  const sideTight = normalizeTight(side.label);
  const sideLeet = normalizeLeetspeakTight(side.label);
  if (
    (wTight && (sideTight.includes(wTight) || wTight.includes(sideTight))) ||
    (wLeet && (sideLeet.includes(wLeet) || wLeet.includes(sideLeet)))
  ) {
    return true;
  }

  for (const m of side.memberNames) {
    const mTight = normalizeTight(m);
    const mLeet = normalizeLeetspeakTight(m);
    const mLoose = normalizeLoose(m);
    if (!mTight && !mLeet) continue;
    if (
      (wTight &&
        (mTight === wTight ||
          mTight.includes(wTight) ||
          wTight.includes(mTight))) ||
      (wLeet &&
        (mLeet === wLeet || mLeet.includes(wLeet) || wLeet.includes(mLeet))) ||
      mLoose === wLoose
    ) {
      return true;
    }
    // Tolerate 1-2 char phonetic difference on names >= 5 chars (e.g., Caspher vs Casper, Jezu vs Jesu)
    const a = mLeet || mTight;
    const b = wLeet || wTight;
    if (a.length >= 5 && b.length >= 5) {
      let commonPrefix = 0;
      const minLen = Math.min(a.length, b.length);
      for (let i = 0; i < minLen; i++) {
        if (a[i] === b[i]) commonPrefix++;
        else break;
      }
      if (commonPrefix >= Math.min(4, minLen - 1)) return true;
    }
  }
  return false;
}

/**
 * Checks whether a verbatim host_quote explicitly names a DIFFERENT side as winner
 * than `claimedSide` (catches side-swap hallucinations where quote says "para kay A"
 * but winner_side was set to "b").
 */
function findHostQuoteContradictingSide(
  hostQuote: string | null,
  claimedSide: MotusBattleSide,
  allSides: MotusBattleSide[]
): MotusBattleSide | null {
  if (!hostQuote) return null;
  // Prefer the clause right after "para kay / para kina / nanalo / cheer for" if present
  const clauseMatch = hostQuote.match(
    /(?:para\s+kay|para\s+kina|cheer\s+for|nanalo[^,.!?\n]*?(?:kay|si)?|winner[^,.!?\n]*?(?:is)?)\s+([^.!?\n]{2,60})/i
  );
  const targetText = clauseMatch ? clauseMatch[1] : hostQuote;
  const quoteLeet = normalizeLeetspeakTight(targetText);
  if (!quoteLeet) return null;

  const sideAppearsInQuote = (s: MotusBattleSide): boolean => {
    const looseTarget = normalizeLoose(
      targetText.replace(/\$/g, "s").replace(/@/g, "a")
    );
    for (const m of s.memberNames) {
      const mLeet = normalizeLeetspeakTight(m);
      if (mLeet.length < 2) continue;
      if (mLeet.length >= 4 && quoteLeet.includes(mLeet)) return true;
      // Word-boundary match for short 2-3 char names (e.g. "7K", "SY", "BCY", "AZ") and spaced names
      const mLoose = normalizeLoose(
        m.replace(/\$/g, "s").replace(/@/g, "a")
      );
      if (mLoose.length >= 2) {
        const re = new RegExp(
          `\\b${mLoose.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
          "i"
        );
        if (re.test(looseTarget)) return true;
      }
    }
    return false;
  };

  if (sideAppearsInQuote(claimedSide)) {
    return null; // Quote explicitly confirms claimedSide!
  }

  const otherMatchedSides = allSides.filter(
    (s) => s.side !== claimedSide.side && sideAppearsInQuote(s)
  );
  if (otherMatchedSides.length === 1) {
    return otherMatchedSides[0];
  }
  return null;
}

const PROMO_EVIDENCE_REGEX =
  /\b(promo|exhibition|walang hurado|no judg|hindi judged|di judged|not judged|for fun|friendly)\b/i;

const HOST_VERDICT_FRAMING_REGEX =
  /\b(boto|vote|votes|hurado|urado|orado|murado|hado|nanalo|panalo|mag-?\s*ingay|magingay|mag-?\s*ingat|nagingay|mang-?\s*ingay|advance|winner|decision|tied|cheer|unanimous|sweep|split|champion|default|no[- ]?show)\b|\b[1-7]\s*[-–]\s*[0-6]\b|\b(?:30|50|70|21|32|41|43|52|61)\b/i;

export function hasExplicitTallyInQuote(hostQuote: string | null): boolean {
  if (!hostQuote) return false;
  return (
    /\b[1-7]\s*[-–]\s*[0-6]\b/.test(hostQuote) ||
    /\b(?:30|50|70|21|32|41|43|52|61)\b/.test(hostQuote) ||
    /\b(three|five|seven|four|six|two)[- ]?(zero|one|two|three)\b/i.test(hostQuote) ||
    /\b(unanimous|sweep|all\s+[357]|split\s+decision)\b/i.test(hostQuote)
  );
}

function hasTallyOrSweepCueInQuote(hostQuote: string | null): boolean {
  if (!hostQuote) return false;
  if (hasExplicitTallyInQuote(hostQuote)) return true;
  return /\b(?:boto|vote|hurado|urado|orado|murado|hado)\b[^.!?\n]{0,45}\b[357]\b/i.test(
    hostQuote
  );
}

const TRANSCRIPT_ENDING_VERDICT_CUE_REGEX =
  /\b(boto|hurado|urado|orado|murado|hado|ngurado|ngado|mag-?\s*ingay|magingay|mang-?\s*ingay|nagingay|mag-?\s*ingat|promo|tryout|exhibition|walang hurado|tabla|draw|no[- ]?show|vote|votes|cheer\s+for|advance\s+sa|ang\s+nanalo|panalo\s+si)\b/i;

/**
 * Checks whether a complete YouTube transcript (covering up to the last 45s of the video)
 * contains ANY verdict/host closing keywords in the final 10 minutes.
 * Returns null if transcript is incomplete/unavailable, true if cues exist, false if definitely absent.
 */
export function transcriptHasEndingVerdictCue(
  segments: TranscriptSegment[],
  durationSeconds: number
): boolean | null {
  if (!Array.isArray(segments) || segments.length < 20) return null;
  const maxRawOffset = Math.max(...segments.map((s) => s.offset || 0));
  const isMilliseconds =
    durationSeconds > 0
      ? maxRawOffset > durationSeconds * 3
      : maxRawOffset > 5000;
  const toSec = (offset: number) =>
    isMilliseconds ? offset / 1000 : offset;

  const lastSec = toSec(maxRawOffset);
  if (durationSeconds > 60 && lastSec < durationSeconds - 45) {
    return null; // Captions cut off early; cannot trust absence
  }
  const cutoffSec = Math.max(0, Math.max(durationSeconds, lastSec) - 600);
  const endingText = segments
    .filter((s) => toSec(s.offset || 0) >= cutoffSec)
    .map((s) => s.text)
    .join(" ");
  return TRANSCRIPT_ENDING_VERDICT_CUE_REGEX.test(endingText);
}

export function countDistinctJudgeInterviewQuotes(
  judges: GeminiExtractedJudge[]
): number {
  const distinct = new Set<string>();
  for (const j of judges) {
    const ev = j.evidence.trim().toLowerCase();
    if (!ev) continue;
    // Ignore generic boilerplate explanations written by the model instead of judge quotes
    if (/^(host |judge |part of |implied by |1-3gs)/i.test(ev)) continue;
    if (/\b(binoto|binok|boto|vote|voted|rounds?|point|all\s+three|all\s+3)\b/i.test(ev)) {
      distinct.add(ev);
    }
  }
  return distinct.size;
}

export interface ValidateOptions {
  judgeIndex: JudgeEntityIndex;
  pedestalExpected?: PedestalExpectedWinner | null;
  tallyOnly?: boolean;
  overwrite?: boolean;
  fillMissingJudgments?: boolean;
  unjudgedAsPromo?: boolean;
}

/**
 * Validates an extracted battle result against all deterministic guards
 * (exact DB team_side, winner name alignment, tally math, promo evidence, tournament bracket)
 * and produces a safe dry-run / apply write decision.
 */
export function validateAndPlanBattleResult(
  battle: MotusBattleTarget,
  record: MotusExtractionRecord | null,
  options: ValidateOptions
): ValidatedMotusDecision {
  const {
    judgeIndex,
    pedestalExpected = null,
    tallyOnly = false,
    overwrite = false,
    fillMissingJudgments = false,
    unjudgedAsPromo = false,
  } = options;

  const base: ValidatedMotusDecision = {
    battleId: battle.id,
    slug: battle.slug,
    action: "needs_review",
    reasons: [],
    battleType: record?.raw.battle_type ?? null,
    nextWinner: null,
    nextIsPromo: null,
    nextIsTryout: null,
    judgments: [],
    tallyLabel: null,
    namedJudgesCount: 0,
    unknownJudgesCount: 0,
    pedestalExpectedSide: pedestalExpected?.expectedSide ?? null,
    pedestalVerified: false,
    hostQuote: record?.raw.host_quote ?? null,
    method: record?.method ?? null,
    confidence: record?.raw.confidence ?? null,
  };

  const hasExistingWinner = battle.existingWinner.length > 0;
  const hasExistingJudgments = battle.existingJudgmentsCount > 0;
  const isFillMissingJudgmentsTarget =
    !overwrite &&
    fillMissingJudgments &&
    hasExistingWinner &&
    !hasExistingJudgments;

  if (!overwrite) {
    if (fillMissingJudgments) {
      if (hasExistingJudgments) {
        return {
          ...base,
          action: "skip_already_filled",
          reasons: ["already_has_judgments"],
        };
      }
      if (
        !hasExistingWinner &&
        (battle.existingIsPromo || battle.existingIsTryout)
      ) {
        return {
          ...base,
          action: "skip_already_filled",
          reasons: ["already_flagged_promo_or_tryout"],
        };
      }
      if (
        hasExistingWinner &&
        (battle.matchFormat || "").toLowerCase() === "1v1_noshow"
      ) {
        return {
          ...base,
          action: "skip_already_filled",
          reasons: ["existing_noshow_no_tally"],
        };
      }
    } else if (hasExistingWinner || hasExistingJudgments) {
      return {
        ...base,
        action: "skip_already_filled",
        reasons: ["already_has_result"],
      };
    }
  }

  const finalizeDecision = (
    decision: ValidatedMotusDecision
  ): ValidatedMotusDecision => {
    if (!isFillMissingJudgmentsTarget || decision.action !== "apply") {
      return decision;
    }

    const dbPrimary = battle.existingWinner[0]?.trim().toLowerCase() || "";
    const extractedPrimary = decision.nextWinner?.[0]?.trim().toLowerCase() || "";

    if (!extractedPrimary || extractedPrimary !== dbPrimary) {
      return {
        ...decision,
        action: "needs_review",
        nextWinner: null,
        nextIsPromo: null,
        nextIsTryout: null,
        judgments: [],
        namedJudgesCount: 0,
        unknownJudgesCount: 0,
        tallyLabel: null,
        reasons: [
          `existing_winner_conflict(db=${battle.existingWinner.join(",")},extracted=${decision.nextWinner?.join(",") || decision.battleType || "none"})`,
        ],
      };
    }

    if (decision.judgments.length === 0) {
      return {
        ...decision,
        action: "needs_review",
        nextWinner: null,
        nextIsPromo: null,
        nextIsTryout: null,
        reasons: ["missing_tally_for_existing_winner"],
      };
    }

    return {
      ...decision,
      action: "apply",
      nextWinner: null,
      nextIsPromo: null,
      nextIsTryout: null,
      reasons: ["fill_missing_judgments_only"],
    };
  };

  if (!battle.youtubeId && !record) {
    return {
      ...base,
      action: "skip_no_video",
      reasons: ["no_youtube_video"],
    };
  }

  if (!record) {
    return {
      ...base,
      action: "needs_review",
      reasons: ["missing_extraction"],
    };
  }

  const raw = record.raw;
  const isManualOverride = record.method === "manual_override";
  const sideMap = new Map(
    battle.sides.map((s) => [s.side.trim().toLowerCase(), s])
  );
  const competitorNamesTight = new Set(
    battle.sides.flatMap((s) => s.memberNames.map((n) => normalizeTight(n))).filter(Boolean)
  );

  if (raw.status === "announcement_not_found") {
    return {
      ...base,
      action: "needs_review",
      reasons: ["announcement_not_found"],
    };
  }

  if (!isManualOverride && raw.confidence === "low") {
    return {
      ...base,
      action: "needs_review",
      reasons: ["low_confidence"],
    };
  }

  // Case 1: Promo / Tryout
  if (raw.battle_type === "promo" || raw.battle_type === "tryout") {
    if (battle.inTournament) {
      return {
        ...base,
        action: "needs_review",
        reasons: ["tournament_cannot_be_promo"],
      };
    }

    const quote = (raw.host_quote || "").trim();
    const hasExplicitPromoQuote =
      PROMO_EVIDENCE_REGEX.test(quote) ||
      (raw.battle_type === "tryout" && /\btryout|try[- ]?out\b/i.test(quote));

    if (!isManualOverride && (!quote || !hasExplicitPromoQuote)) {
      return {
        ...base,
        action: "needs_review",
        reasons: ["promo_missing_explicit_quote"],
      };
    }

    return finalizeDecision({
      ...base,
      action: "apply",
      nextWinner: [],
      nextIsPromo: raw.battle_type === "promo" ? true : battle.existingIsPromo,
      nextIsTryout:
        raw.battle_type === "tryout" ? true : battle.existingIsTryout,
      judgments: [],
    });
  }

  // Case 2: Unjudged
  if (raw.battle_type === "unjudged") {
    if (battle.inTournament) {
      return {
        ...base,
        action: "needs_review",
        reasons: ["tournament_cannot_be_unjudged"],
      };
    }
    if (!isManualOverride) {
      return {
        ...base,
        action: "needs_review",
        reasons: ["unjudged_requires_review"],
      };
    }
    return finalizeDecision({
      ...base,
      action: "apply",
      nextWinner: unjudgedAsPromo ? [] : ["unjudged"],
      nextIsPromo: unjudgedAsPromo ? true : false,
      nextIsTryout: false,
      judgments: [],
    });
  }

  // Helper to construct validated judgment rows from tally_by_side + extracted judges
  const buildValidatedJudgments = (
    tallyBySide: Record<string, number>
  ): {
    judgments: ResolvedJudgeVote[];
    namedCount: number;
    unknownCount: number;
    tallyLabel: string;
  } => {
    const usedJudgeKeys = new Set<string>();
    const namedBySide = new Map<
      string,
      Array<{
        judgeType: "emcee" | "guest";
        emceeId?: string;
        guestName?: string;
        displayName: string;
      }>
    >();

    if (!tallyOnly) {
      for (const j of raw.judges) {
        if (j.name_confidence !== "high") continue;
        const votedSide = j.voted_for_side.trim().toLowerCase();
        if (!votedSide) continue;
        if (votedSide !== "draw" && !sideMap.has(votedSide)) continue;

        const matched = matchJudgeNameStrict(
          j.name,
          competitorNamesTight,
          judgeIndex,
          battle.expectedJudges
        );
        if (!matched) continue;

        const dedupeKey =
          matched.judgeType === "emcee"
            ? `emcee:${matched.emceeId}`
            : `guest:${normalizeTight(matched.guestName)}`;
        if (usedJudgeKeys.has(dedupeKey)) continue;
        usedJudgeKeys.add(dedupeKey);

        const list = namedBySide.get(votedSide) || [];
        list.push(matched);
        namedBySide.set(votedSide, list);
      }
    }

    const judgments: ResolvedJudgeVote[] = [];
    let namedCount = 0;
    let unknownCount = 0;
    let sortOrder = 0;

    // Order sides by vote count descending so winning side appears first
    const orderedSides = Object.entries(tallyBySide)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

    for (const [sideKey, count] of orderedSides) {
      const targetSide =
        sideKey === "draw" ? "draw" : sideMap.get(sideKey)?.side || sideKey;
      const namedPool = namedBySide.get(sideKey) || [];
      for (let i = 0; i < count; i++) {
        const named = namedPool[i];
        if (named) {
          judgments.push({
            judgeType: named.judgeType,
            emceeId: named.emceeId,
            guestName: named.guestName,
            displayName: named.displayName,
            votedForTeam: targetSide,
            sortOrder: sortOrder++,
          });
          namedCount++;
        } else {
          judgments.push({
            judgeType: "unknown",
            guestName: UNKNOWN_JUDGE_GUEST_NAME,
            displayName: UNKNOWN_JUDGE_GUEST_NAME,
            votedForTeam: targetSide,
            sortOrder: sortOrder++,
          });
          unknownCount++;
        }
      }
    }

    const sortedCounts = Object.values(tallyBySide)
      .filter((n) => n >= 0)
      .sort((a, b) => b - a);
    const tallyLabel =
      sortedCounts.length >= 2
        ? `${sortedCounts[0]}-${sortedCounts[1]}`
        : sortedCounts.length === 1
          ? `${sortedCounts[0]}-0`
          : "";

    return { judgments, namedCount, unknownCount, tallyLabel };
  };

  // Case 3: Official Draw
  if (raw.battle_type === "draw") {
    if (pedestalExpected) {
      return {
        ...base,
        action: "needs_review",
        reasons: ["pedestal_conflict_draw"],
      };
    }

    let judgments: ResolvedJudgeVote[] = [];
    let namedCount = 0;
    let unknownCount = 0;
    let tallyLabel: string | null = null;

    if (raw.tally_by_side) {
      const validSideCounts = Object.entries(raw.tally_by_side).filter(
        ([k, v]) => (k === "draw" || sideMap.has(k)) && v >= 0
      );
      const total = validSideCounts.reduce((sum, [, v]) => sum + v, 0);
      if (total >= 1 && total <= 9) {
        const built = buildValidatedJudgments(
          Object.fromEntries(validSideCounts)
        );
        judgments = built.judgments;
        namedCount = built.namedCount;
        unknownCount = built.unknownCount;
        tallyLabel = built.tallyLabel || null;
      }
    }

    return finalizeDecision({
      ...base,
      action: "apply",
      nextWinner: ["draw"],
      nextIsPromo: false,
      nextIsTryout: false,
      judgments,
      namedJudgesCount: namedCount,
      unknownJudgesCount: unknownCount,
      tallyLabel,
    });
  }

  // Case 4: Judged or No-Show (requires valid winner_side)
  if (raw.battle_type === "judged" || raw.battle_type === "no_show") {
    const winnerKey = raw.winner_side?.trim().toLowerCase() || "";
    const matchedSide = sideMap.get(winnerKey);

    if (!matchedSide) {
      return {
        ...base,
        action: "needs_review",
        reasons: ["invalid_or_missing_winner_side"],
      };
    }

    // Verify winner_name aligns with winner_side (catches side-swap hallucinations!)
    if (
      raw.winner_name &&
      !doesWinnerNameMatchSide(raw.winner_name, matchedSide)
    ) {
      // Check if winner_name actually matched a DIFFERENT side -> definite side-swap bug!
      const otherSideMatch = battle.sides.find(
        (s) =>
          s.side !== matchedSide.side &&
          doesWinnerNameMatchSide(raw.winner_name!, s)
      );
      if (otherSideMatch) {
        return {
          ...base,
          action: "needs_review",
          reasons: [
            `winner_side_name_mismatch(side=${matchedSide.side},name=${raw.winner_name},matched_other=${otherSideMatch.side})`,
          ],
        };
      }
    }

    // Verify verbatim host_quote actually has host verdict framing (prevents rapper verse/brag hallucinations!)
    if (!isManualOverride) {
      const quoteHasFraming = Boolean(
        raw.host_quote && HOST_VERDICT_FRAMING_REGEX.test(raw.host_quote)
      );
      const distinctJudgeQuotes = countDistinctJudgeInterviewQuotes(raw.judges);
      if (!quoteHasFraming && distinctJudgeQuotes < 2) {
        return {
          ...base,
          action: "needs_review",
          reasons: ["host_quote_lacks_verdict_framing"],
        };
      }

      // If full YouTube transcript reached the end of the video with ZERO verdict keywords,
      // do not let a video-only pass hallucinate a judged verdict (e.g., unjudged Royal Rumble)
      if (
        !pedestalExpected &&
        record.method !== "transcript_text" &&
        record.transcriptEndingHasVerdictCue === false
      ) {
        return {
          ...base,
          action: "needs_review",
          reasons: ["video_verdict_uncorroborated_by_transcript"],
        };
      }

      // If Pass 1 (last 7m) found NO announcement and Pass 2 (13m) claims judged without judge interviews
      // or transcript/Pedestal corroboration, quarantine for manual review rather than trusting 50k-tok guess
      if (
        !pedestalExpected &&
        record.method === "youtube_video_pass2" &&
        record.pass1HadNoVerdict &&
        distinctJudgeQuotes < 2 &&
        record.transcriptEndingHasVerdictCue !== true
      ) {
        return {
          ...base,
          action: "needs_review",
          reasons: ["pass2_unverified_after_pass1_empty"],
        };
      }
    }

    // Verify verbatim host_quote does NOT explicitly name a different side as winner!
    const quoteContradictingSide = findHostQuoteContradictingSide(
      raw.host_quote,
      matchedSide,
      battle.sides
    );
    if (!isManualOverride && quoteContradictingSide) {
      return {
        ...base,
        action: "needs_review",
        reasons: [
          `host_quote_winner_mismatch(claimed=${matchedSide.side}:${matchedSide.label},quote_mentions=${quoteContradictingSide.side}:${quoteContradictingSide.label})`,
        ],
      };
    }

    // Cross-check against Pedestal bracket ground truth
    let pedestalVerified = false;
    if (pedestalExpected) {
      if (
        pedestalExpected.expectedSide.toLowerCase() !==
        matchedSide.side.toLowerCase()
      ) {
        return {
          ...base,
          action: "needs_review",
          reasons: [
            `pedestal_conflict(expected=${pedestalExpected.expectedSide}:${pedestalExpected.expectedLabel},got=${matchedSide.side}:${matchedSide.label})`,
          ],
        };
      }
      pedestalVerified = true;
    }

    // Validate judge tally (if present)
    let judgments: ResolvedJudgeVote[] = [];
    let namedCount = 0;
    let unknownCount = 0;
    let tallyLabel: string | null = null;

    if (raw.battle_type === "judged" && raw.tally_by_side) {
      const cleanedTally: Record<string, number> = {};
      let invalidSideKey = false;
      for (const [k, v] of Object.entries(raw.tally_by_side)) {
        const key = k.trim().toLowerCase();
        if (key !== "draw" && !sideMap.has(key)) {
          invalidSideKey = true;
          break;
        }
        cleanedTally[key] = v;
      }

      if (invalidSideKey) {
        return {
          ...base,
          action: "needs_review",
          reasons: ["invalid_tally_side_key"],
        };
      }

      const totalVotes = Object.values(cleanedTally).reduce(
        (sum, n) => sum + n,
        0
      );
      const winnerVotes = cleanedTally[matchedSide.side.toLowerCase()] || 0;
      const otherSideMax = Math.max(
        0,
        ...Object.entries(cleanedTally)
          .filter(([k]) => k !== matchedSide.side.toLowerCase() && k !== "draw")
          .map(([, v]) => v)
      );

      if (totalVotes < 1 || totalVotes > 9) {
        return {
          ...base,
          action: "needs_review",
          reasons: [`invalid_total_votes(${totalVotes})`],
        };
      }

      if (winnerVotes <= otherSideMax) {
        return {
          ...base,
          action: "needs_review",
          reasons: [
            `winner_does_not_lead_tally(winner=${winnerVotes},other=${otherSideMax})`,
          ],
        };
      }

      // Cross-check announced_tally string if provided (e.g. "5-0" must match [5, 0])
      const announcedNums = parseAnnouncedTallyNumbers(raw.announced_tally);
      if (announcedNums) {
        const tallyNums = Object.entries(cleanedTally)
          .filter(([k]) => k !== "draw")
          .map(([, v]) => v)
          .sort((a, b) => b - a);
        const topTwoMatches =
          announcedNums[0] === (tallyNums[0] ?? 0) &&
          announcedNums[1] === (tallyNums[1] ?? 0);
        if (!topTwoMatches) {
          return {
            ...base,
            action: "needs_review",
            reasons: [
              `announced_tally_mismatch(announced=${raw.announced_tally},map=${JSON.stringify(cleanedTally)})`,
            ],
          };
        }
      }

      // Cross-check judge array side counts against tally_by_side (catches swaps like threb-vs-ets / jbp-vs-hex-magus)
      if (!isManualOverride && raw.judges.length > 0) {
        const judgeVoteCounts: Record<string, number> = {};
        let countedVotes = 0;
        for (const j of raw.judges) {
          const vs = j.voted_for_side.trim().toLowerCase();
          if (vs && (vs === "draw" || sideMap.has(vs))) {
            judgeVoteCounts[vs] = (judgeVoteCounts[vs] || 0) + 1;
            countedVotes++;
          }
        }
        if (countedVotes > 0) {
          const positiveTally = Object.fromEntries(
            Object.entries(cleanedTally).filter(([, n]) => n > 0)
          );
          const keysMatch =
            Object.keys(judgeVoteCounts).length ===
              Object.keys(positiveTally).length &&
            Object.entries(judgeVoteCounts).every(
              ([k, v]) => positiveTally[k] === v
            );
          if (!keysMatch) {
            return {
              ...base,
              action: "needs_review",
              reasons: [
                `judge_votes_tally_mismatch(tally=${JSON.stringify(positiveTally)},judges=${JSON.stringify(judgeVoteCounts)})`,
              ],
            };
          }
        }
      }

      // Require tally/sweep phrasing inside host_quote (or Pedestal bracket verification) before committing numeric tally
      if (
        !isManualOverride &&
        !pedestalVerified &&
        !hasTallyOrSweepCueInQuote(raw.host_quote)
      ) {
        return {
          ...base,
          action: "needs_review",
          reasons: ["tally_missing_from_host_quote"],
        };
      }

      const built = buildValidatedJudgments(cleanedTally);
      judgments = built.judgments;
      namedCount = built.namedCount;
      unknownCount = built.unknownCount;
      tallyLabel = built.tallyLabel;
    }

    // Require medium+ confidence (or high confidence if no Pedestal oracle and no tally)
    if (
      !isManualOverride &&
      !pedestalVerified &&
      raw.confidence === "medium" &&
      judgments.length === 0
    ) {
      return {
        ...base,
        action: "needs_review",
        reasons: ["medium_confidence_without_tally"],
      };
    }

    return finalizeDecision({
      ...base,
      action: "apply",
      nextWinner:
        raw.battle_type === "no_show"
          ? [matchedSide.side, "no-show"]
          : [matchedSide.side],
      nextIsPromo: false,
      nextIsTryout: false,
      judgments,
      namedJudgesCount: namedCount,
      unknownJudgesCount: unknownCount,
      tallyLabel,
      pedestalVerified,
    });
  }

  return {
    ...base,
    action: "needs_review",
    reasons: ["unrecognized_battle_type"],
  };
}

/**
 * Selects a balanced 20-battle stratified pilot cohort:
 * - 5 Pedestal tournament battles (with bracket ground-truth winners)
 * - 5 recent 2024–2026 regular battles (exercises Layer 1 transcript-first)
 * - 5 older 2021–2023 battles (exercises Layer 2 captionless Gemini video/audio)
 * - 5 edge cases (known promo control `jonas-vs-kedo`, Royal Rumble, 2v2, longest & earliest battles)
 */
export function selectPilotBattles(
  battles: MotusBattleTarget[],
  expectedWinners: Map<string, PedestalExpectedWinner>,
  targetCount = 20
): MotusBattleTarget[] {
  const withVideo = battles.filter((b) => Boolean(b.youtubeId));
  const selected: MotusBattleTarget[] = [];
  const seen = new Set<string>();

  const add = (b: MotusBattleTarget | undefined) => {
    if (!b || seen.has(b.id) || selected.length >= targetCount) return;
    seen.add(b.id);
    selected.push(b);
  };

  // Bucket 1: 5 Pedestal tournament battles across different editions
  const pedestalPool = withVideo
    .filter((b) => expectedWinners.has(b.id))
    .sort((a, b) => (a.eventYear || 0) - (b.eventYear || 0) || a.slug.localeCompare(b.slug));
  const pickedTournaments = new Set<string>();
  for (const b of pedestalPool) {
    if (selected.length >= 5) break;
    if (b.tournamentId && !pickedTournaments.has(b.tournamentId)) {
      pickedTournaments.add(b.tournamentId);
      add(b);
    }
  }
  for (const b of pedestalPool) {
    if (selected.length >= 5) break;
    add(b);
  }

  // Bucket 2: 5 edge cases (known promo control, Royal Rumble, 2v2, longest, oldest)
  add(withVideo.find((b) => b.slug === "jonas-vs-kedo" || b.existingIsPromo));
  add(withVideo.find((b) => (b.matchFormat || "").toLowerCase() === "royal_rumble"));
  add(withVideo.find((b) => (b.matchFormat || "").toLowerCase() === "2v2"));
  const sortedByDurationDesc = [...withVideo].sort(
    (a, b) => b.durationSeconds - a.durationSeconds
  );
  add(sortedByDurationDesc.find((b) => !seen.has(b.id)));
  const sortedByYearAsc = [...withVideo].sort(
    (a, b) => (a.eventYear || 9999) - (b.eventYear || 9999) || a.slug.localeCompare(b.slug)
  );
  add(sortedByYearAsc.find((b) => !seen.has(b.id)));

  // Bucket 3: 5 regular 2024-2026 battles (Layer 1 transcript-first)
  let recentAdded = 0;
  const recentPool = withVideo
    .filter((b) => !b.inTournament && (b.eventYear || 0) >= 2024)
    .sort((a, b) => (b.eventYear || 0) - (a.eventYear || 0) || a.slug.localeCompare(b.slug));
  for (const b of recentPool) {
    if (recentAdded >= 5) break;
    if (!seen.has(b.id)) {
      add(b);
      recentAdded++;
    }
  }

  // Bucket 4: 5 regular 2021-2023 captionless battles (Layer 2 Gemini video/audio)
  let oldAdded = 0;
  const oldPool = withVideo
    .filter((b) => !b.inTournament && (b.eventYear || 0) > 0 && (b.eventYear || 0) <= 2023)
    .sort((a, b) => (a.eventYear || 0) - (b.eventYear || 0) || a.slug.localeCompare(b.slug));
  for (const b of oldPool) {
    if (oldAdded >= 5) break;
    if (!seen.has(b.id)) {
      add(b);
      oldAdded++;
    }
  }

  // Fill any remaining slots deterministically
  for (const b of withVideo) {
    if (selected.length >= targetCount) break;
    add(b);
  }

  return selected;
}
