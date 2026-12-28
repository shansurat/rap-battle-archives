import {
  applyEmceeAlias,
  applyEventAlias,
  normalizeLooseName,
  normalizeTightName,
  VERIFIED_GUEST_JUDGES,
} from "./fliptop-aliases";

export type SideColor = "🔵" | "🔴" | "🟡" | "🟢" | "🟣";

export const SIDE_COLORS: readonly SideColor[] = [
  "🔵",
  "🔴",
  "🟡",
  "🟢",
  "🟣",
] as const;

const SIDE_COLOR_SET = new Set<string>(SIDE_COLORS);

const SKIP_PLACEHOLDER_JUDGES = new Set<string>([
  "(default)",
  "(no vote)",
  "(overall)",
]);

const CROWD_JUDGE_LABELS = new Set<string>([
  "(vox populi)",
  "(audience vote)",
  "crowd",
  "audience",
]);

export interface ParsedSheetSide {
  color: SideColor;
  rawLabel: string;
  memberNames: string[];
}

export type ParsedJudgeKind = "named" | "unknown" | "crowd" | "skip_placeholder";

export interface ParsedSheetJudge {
  sortOrder: number;
  rawName: string;
  kind: ParsedJudgeKind;
  votedColor: SideColor | null;
  isTieVote: boolean;
  roundTokens: string[];
}

export type SheetOutcomeKind = "winner" | "draw" | "promo" | "unknown";

export interface ParsedSheetMatch {
  rowNumber: number;
  matchNumber: string;
  sheetMatchId: string;
  category: string;
  language: string;
  eventName: string;
  seriesName: string;
  eventDate: string | null;
  youtubeUrl: string | null;
  youtubeId: string | null;
  sides: ParsedSheetSide[];
  outcomeKind: SheetOutcomeKind;
  winnerColor: SideColor | null;
  winnerRawText: string;
  scoreRaw: string;
  judges: ParsedSheetJudge[];
}

export interface ParsedSheetEvent {
  rowNumber: number;
  eventName: string;
  seriesName: string;
  date: string | null;
  venueName: string | null;
  location: string | null;
  region: string | null;
}

export interface DbEmceeRecord {
  id: string;
  stage_name: string;
  aliases: string[] | null;
}

export interface DbJudgeRecord {
  id: string;
  emcee_id: string | null;
  guest_name: string | null;
}

export interface DbBattleParticipantRecord {
  id: string;
  team_side: string;
  emcee_id: string | null;
  billed_as: string | null;
  guest_name: string | null;
  is_unofficial: boolean | null;
  emcee_stage_name: string | null;
  emcee_aliases: string[] | null;
}

export interface DbBattleJudgmentRecord {
  id: string;
  judge_id: string;
  voted_for_team: string;
  sort_order: number | null;
  judge_emcee_id: string | null;
  judge_guest_name: string | null;
}

export interface DbBattleRecord {
  id: string;
  slug: string;
  name: string | null;
  match_format: string | null;
  is_promo: boolean | null;
  is_tryout: boolean | null;
  winner: string[] | null;
  event_id: string | null;
  event_name: string | null;
  event_date: string | null;
  youtube_ids: string[];
  participants: DbBattleParticipantRecord[];
  judgments: DbBattleJudgmentRecord[];
}

export interface DbEventRecord {
  id: string;
  event_name: string;
  date: string | null;
  venue_name: string | null;
  city: string | null;
}

export type BattleMatchMethod =
  | "youtube_id"
  | "youtube_id_disambiguated"
  | "event_and_participants";

export interface ResolvedJudgmentWrite {
  sort_order: number;
  judge_type: "emcee" | "guest" | "unknown" | "crowd";
  emcee_id: string | null;
  guest_name: string | null;
  existing_judge_id: string | null;
  needs_guest_judge_creation: boolean;
  voted_for_team: string;
  raw_sheet_name: string;
}

export interface WinnerUpdatePlan {
  battleId: string;
  battleSlug: string;
  rowNumber: number;
  sheetMatchId: string;
  matchMethod: BattleMatchMethod;
  currentWinner: string[] | null;
  nextWinner: string[];
  sheetWinnerLabel: string;
  sideMapping: Record<string, string>;
  inferredSideNote: string | null;
}

export interface WinnerConflictItem {
  battleId: string;
  battleSlug: string;
  rowNumber: number;
  sheetMatchId: string;
  currentWinner: string[];
  sheetWinner: string[];
  sheetWinnerLabel: string;
}

export interface PromoSuggestionItem {
  battleId: string;
  battleSlug: string;
  rowNumber: number;
  sheetMatchId: string;
  currentIsPromo: boolean;
  currentWinner: string[] | null;
}

export interface JudgmentsWritePlan {
  battleId: string;
  battleSlug: string;
  rowNumber: number;
  sheetMatchId: string;
  action: "insert_judgments" | "upgrade_unknown_judges";
  allUnknown: boolean;
  existingJudgmentsCount: number;
  judgments: ResolvedJudgmentWrite[];
  skippedTieVotes: number;
  skippedPlaceholderJudges: number;
}

export interface JudgmentTallyDiffItem {
  battleId: string;
  battleSlug: string;
  rowNumber: number;
  sheetMatchId: string;
  existingCount: number;
  sheetCount: number;
  existingSummary: string;
  sheetSummary: string;
}

export interface UnmatchedBattleItem {
  rowNumber: number;
  sheetMatchId: string;
  eventName: string;
  eventDate: string | null;
  youtubeId: string | null;
  matchupSummary: string;
  reason: string;
}

export interface SideMappingIssueItem {
  battleId: string;
  battleSlug: string;
  rowNumber: number;
  sheetMatchId: string;
  matchupSummary: string;
  reason: string;
}

export interface UnmatchedJudgeIssue {
  rawName: string;
  occurrences: number;
  sampleBattles: string[];
}

export interface HeldOutJudgmentBattle {
  battleId: string;
  battleSlug: string;
  rowNumber: number;
  sheetMatchId: string;
  unresolvedJudges: string[];
}

export interface EventBackfillItem {
  eventId: string;
  eventName: string;
  rowNumber: number;
  updates: {
    venue_name?: string;
    city?: string;
    date?: string;
  };
}

export interface Phase1SyncOptions {
  skipUnknownJudges?: boolean;
  overwriteConflicts?: boolean;
  overwriteJudgments?: boolean;
  syncPromo?: boolean;
}

export interface Phase1SyncPlan {
  stats: {
    totalSheetRows: number;
    matchedBattles: number;
    matchedByYoutubeId: number;
    matchedByYoutubeDisambiguated: number;
    matchedByEventAndParticipants: number;
    unmatchedBattles: number;
    sideMappingIssues: number;
    winnerUpdates: number;
    winnerUnchanged: number;
    winnerConflicts: number;
    promoSuggestions: number;
    judgmentsInsertNamed: number;
    judgmentsInsertUnknownOnly: number;
    judgmentsUpgradeUnknownToNamed: number;
    judgmentsUnchanged: number;
    judgmentsTallyDiffs: number;
    judgmentsHeldOutUnresolved: number;
    totalTieJudgeVotesSkipped: number;
    totalPlaceholderJudgesSkipped: number;
    distinctUnmatchedJudges: number;
  };
  winnerUpdates: WinnerUpdatePlan[];
  winnerConflicts: WinnerConflictItem[];
  promoSuggestions: PromoSuggestionItem[];
  judgmentsWrites: JudgmentsWritePlan[];
  judgmentTallyDiffs: JudgmentTallyDiffItem[];
  heldOutJudgmentBattles: HeldOutJudgmentBattle[];
  unmatchedBattles: UnmatchedBattleItem[];
  sideMappingIssues: SideMappingIssueItem[];
  unmatchedJudges: UnmatchedJudgeIssue[];
}

/**
 * RFC-4180 compliant CSV parser handling quoted fields, escaped quotes,
 * embedded newlines, and CRLF/LF endings.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];

    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (clean[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

export function extractYoutubeId(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.toUpperCase() === "N/A") return null;

  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/embed\/([A-Za-z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

function parseIsoDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? trimmed : null;
}

function splitSideMembers(rawLabel: string): string[] {
  return rawLabel
    .split(/\s*\/\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function parseJudgeVoteTokens(rawVote: string): {
  votedColor: SideColor | null;
  isTieVote: boolean;
  roundTokens: string[];
} {
  const tokens = Array.from(
    rawVote.matchAll(/🔵|🔴|🟡|🟢|🟣|⚪/g),
    (m) => m[0]
  );

  if (tokens.length === 0) {
    return { votedColor: null, isTieVote: false, roundTokens: [] };
  }

  const colorCounts = new Map<SideColor, number>();
  for (const tok of tokens) {
    if (SIDE_COLOR_SET.has(tok)) {
      const c = tok as SideColor;
      colorCounts.set(c, (colorCounts.get(c) ?? 0) + 1);
    }
  }

  if (colorCounts.size === 0) {
    // All tokens were ⚪ (explicit tie across rounds)
    return { votedColor: null, isTieVote: true, roundTokens: tokens };
  }

  const ranked = Array.from(colorCounts.entries()).sort((a, b) => b[1] - a[1]);
  if (ranked.length >= 2 && ranked[0][1] === ranked[1][1]) {
    return { votedColor: null, isTieVote: true, roundTokens: tokens };
  }

  return { votedColor: ranked[0][0], isTieVote: false, roundTokens: tokens };
}

function classifyJudgeName(rawName: string): ParsedJudgeKind {
  const lowered = rawName.trim().toLowerCase();
  if (lowered === "?") return "unknown";
  if (CROWD_JUDGE_LABELS.has(lowered)) return "crowd";
  if (SKIP_PLACEHOLDER_JUDGES.has(lowered)) return "skip_placeholder";
  return "named";
}

function findHeaderIndex(headers: string[], matcher: (h: string) => boolean): number {
  return headers.findIndex((h) => matcher(h.trim()));
}

/**
 * Parses the 2-row header `01_Matches` sheet into structured match records.
 */
export function parseFliptopMatchesRows(rows: string[][]): ParsedSheetMatch[] {
  if (rows.length < 3) {
    throw new Error("01_Matches requires at least 2 header rows and 1 data row.");
  }

  const headerRow = rows[1].map((h) => h.trim());

  const idxMatchNum = findHeaderIndex(headerRow, (h) => h === "#");
  const idxBlue = findHeaderIndex(headerRow, (h) => h.includes("Emcee") && h.includes("🔵"));
  const idxRed = findHeaderIndex(headerRow, (h) => h.includes("Emcee") && h.includes("🔴"));
  const idxYellow = findHeaderIndex(headerRow, (h) => h.includes("Emcee") && h.includes("🟡"));
  const idxGreen = findHeaderIndex(headerRow, (h) => h.includes("Emcee") && h.includes("🟢"));
  const idxPurple = findHeaderIndex(headerRow, (h) => h.includes("Emcee") && h.includes("🟣"));
  const idxEvent = findHeaderIndex(headerRow, (h) => h === "Event");
  const idxSeries = findHeaderIndex(headerRow, (h) => h === "Series");
  const idxCat = findHeaderIndex(headerRow, (h) => h === "Cat");
  const idxLang = findHeaderIndex(headerRow, (h) => h === "Lang");
  const idxWinnerText = findHeaderIndex(headerRow, (h) => h.startsWith("Winner"));
  const idxScore = findHeaderIndex(headerRow, (h) => h === "Score");
  const idxYtLink = findHeaderIndex(headerRow, (h) => h === "YT Link");
  const idxEventDate = findHeaderIndex(headerRow, (h) => h === "Event Date");

  const required = [
    ["#", idxMatchNum],
    ["Emcee 🔵", idxBlue],
    ["Emcee 🔴", idxRed],
    ["Event", idxEvent],
    ["Cat", idxCat],
    ["Winner", idxWinnerText],
    ["YT Link", idxYtLink],
  ] as const;

  const missing = required.filter(([, idx]) => idx === -1).map(([name]) => name);
  if (missing.length > 0) {
    throw new Error(
      `01_Matches header validation failed; missing columns: ${missing.join(", ")}`
    );
  }

  const idxMatchId = idxMatchNum + 1;
  const idxWinnerColor = idxWinnerText + 1;

  // Detect all (Name, Vote) judge pairs dynamically
  const judgeColumnPairs: Array<{ nameIdx: number; voteIdx: number }> = [];
  for (let i = 0; i < headerRow.length - 1; i += 1) {
    if (headerRow[i] === "Name" && headerRow[i + 1] === "Vote") {
      judgeColumnPairs.push({ nameIdx: i, voteIdx: i + 1 });
    }
  }

  const rawSideColumnDefs: Array<{ color: SideColor; idx: number }> = [
    { color: "🔵", idx: idxBlue },
    { color: "🔴", idx: idxRed },
    { color: "🟡", idx: idxYellow },
    { color: "🟢", idx: idxGreen },
    { color: "🟣", idx: idxPurple },
  ];
  const sideColumnDefs = rawSideColumnDefs.filter((entry) => entry.idx !== -1);

  const results: ParsedSheetMatch[] = [];

  for (let rIdx = 2; rIdx < rows.length; rIdx += 1) {
    const row = rows[rIdx];
    const cell = (idx: number) => (idx >= 0 && idx < row.length ? row[idx].trim() : "");

    const matchNumber = cell(idxMatchNum);
    const sheetMatchId = cell(idxMatchId);
    const blueRaw = cell(idxBlue);
    const redRaw = cell(idxRed);

    // Skip blank / separator / summary rows
    if (!blueRaw && !redRaw && !sheetMatchId) continue;

    const sides: ParsedSheetSide[] = [];
    for (const def of sideColumnDefs) {
      const rawLabel = cell(def.idx);
      if (!rawLabel) continue;
      const memberNames = splitSideMembers(rawLabel);
      if (memberNames.length > 0) {
        sides.push({ color: def.color, rawLabel, memberNames });
      }
    }

    const winnerRawText = cell(idxWinnerText);
    const winnerColorRaw = cell(idxWinnerColor);
    let outcomeKind: SheetOutcomeKind = "unknown";
    let winnerColor: SideColor | null = null;

    if (SIDE_COLOR_SET.has(winnerColorRaw)) {
      outcomeKind = "winner";
      winnerColor = winnerColorRaw as SideColor;
    } else if (/promo/i.test(winnerRawText)) {
      outcomeKind = "promo";
    } else if (/^(draw|tie)$/i.test(winnerRawText)) {
      outcomeKind = "draw";
    }

    const ytRaw = cell(idxYtLink);
    const youtubeId = extractYoutubeId(ytRaw);

    const judges: ParsedSheetJudge[] = [];
    let sortOrder = 0;
    for (const pair of judgeColumnPairs) {
      const rawName = cell(pair.nameIdx);
      const rawVote = cell(pair.voteIdx);
      if (!rawName) continue;

      const kind = classifyJudgeName(rawName);
      const parsedVote = parseJudgeVoteTokens(rawVote);
      judges.push({
        sortOrder,
        rawName,
        kind,
        votedColor: parsedVote.votedColor,
        isTieVote: parsedVote.isTieVote,
        roundTokens: parsedVote.roundTokens,
      });
      sortOrder += 1;
    }

    results.push({
      rowNumber: rIdx + 1,
      matchNumber,
      sheetMatchId,
      category: cell(idxCat),
      language: cell(idxLang),
      eventName: cell(idxEvent),
      seriesName: cell(idxSeries),
      eventDate: parseIsoDate(cell(idxEventDate)),
      youtubeUrl: youtubeId ? ytRaw : null,
      youtubeId,
      sides,
      outcomeKind,
      winnerColor,
      winnerRawText,
      scoreRaw: cell(idxScore),
      judges,
    });
  }

  return results;
}

/**
 * Parses the `Judges` tab to collect canonical non-battler official judge names.
 */
export function parseFliptopJudgesRows(rows: string[][]): Map<string, string> {
  const verifiedGuests = new Map<string, string>();
  if (rows.length < 2) return verifiedGuests;

  const headers = rows[0].map((h) => h.trim());
  const idxName = findHeaderIndex(headers, (h) => h === "MC" || h === "Name" || h === "Judge");
  if (idxName === -1) return verifiedGuests;

  for (let i = 1; i < rows.length; i += 1) {
    const raw = (rows[i]?.[idxName] || "").trim();
    if (!raw) continue;
    const tight = normalizeTightName(raw);
    if (tight && !verifiedGuests.has(tight)) {
      verifiedGuests.set(tight, raw);
    }
  }

  return verifiedGuests;
}

/**
 * Parses the `03_Events` tab for optional venue/city/date backfill.
 */
export function parseFliptopEventsRows(rows: string[][]): ParsedSheetEvent[] {
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());

  const idxEvent = findHeaderIndex(headers, (h) => h === "Event");
  const idxSeries = findHeaderIndex(headers, (h) => h === "Series");
  const idxDate = findHeaderIndex(headers, (h) => h === "Date");
  const idxVenue = findHeaderIndex(headers, (h) => h === "Venue");
  const idxLocation = findHeaderIndex(headers, (h) => h === "Location");
  const idxRegion = findHeaderIndex(headers, (h) => h === "Region");

  if (idxEvent === -1) return [];

  const events: ParsedSheetEvent[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    const cell = (idx: number) => (idx >= 0 && idx < row.length ? row[idx].trim() : "");
    const eventName = cell(idxEvent);
    if (!eventName) continue;

    const cleanField = (val: string) => {
      if (!val || val === "?" || val === "-" || val.toUpperCase() === "N/A") {
        return null;
      }
      return val;
    };

    events.push({
      rowNumber: i + 1,
      eventName,
      seriesName: cell(idxSeries),
      date: parseIsoDate(cell(idxDate)),
      venueName: cleanField(cell(idxVenue)),
      location: cleanField(cell(idxLocation)),
      region: cleanField(cell(idxRegion)),
    });
  }

  return events;
}

function collectParticipantTightNames(p: DbBattleParticipantRecord): Set<string> {
  const names = new Set<string>();
  const add = (val: string | null | undefined) => {
    if (!val) return;
    const tight = normalizeTightName(val);
    if (tight) names.add(tight);
  };
  add(p.emcee_stage_name);
  add(p.billed_as);
  add(p.guest_name);
  if (Array.isArray(p.emcee_aliases)) {
    for (const alias of p.emcee_aliases) add(alias);
  }
  return names;
}

function collectBattleAllParticipantNames(battle: DbBattleRecord): Set<string> {
  const all = new Set<string>();
  for (const p of battle.participants) {
    for (const n of collectParticipantTightNames(p)) all.add(n);
  }
  return all;
}

function collectSheetAllParticipantNames(match: ParsedSheetMatch): string[] {
  const names: string[] = [];
  for (const side of match.sides) {
    for (const member of side.memberNames) {
      const tight = normalizeTightName(applyEmceeAlias(member));
      if (tight) names.push(tight);
    }
  }
  return names;
}

function countParticipantOverlap(
  sheetNames: string[],
  dbNames: Set<string>
): number {
  let hits = 0;
  for (const name of sheetNames) {
    if (dbNames.has(name)) hits += 1;
  }
  return hits;
}

function dateDiffDays(a: string | null, b: string | null): number | null {
  if (!a || !b) return null;
  const msA = Date.parse(`${a}T00:00:00Z`);
  const msB = Date.parse(`${b}T00:00:00Z`);
  if (Number.isNaN(msA) || Number.isNaN(msB)) return null;
  return Math.abs(Math.round((msA - msB) / 86_400_000));
}

function normalizeEventKey(raw: string | null | undefined): string {
  if (!raw) return "";
  return normalizeTightName(applyEventAlias(raw));
}

function stripEventDaySuffix(raw: string): string {
  return raw.replace(/\s*\(?\s*day\s*\d+\s*\)?\s*$/i, "").trim();
}

function eventsMatchLoosely(
  sheetEvent: string,
  sheetDate: string | null,
  dbEvent: string | null,
  dbDate: string | null
): boolean {
  const days = dateDiffDays(sheetDate, dbDate);
  if (days !== null && days <= 2) return true;

  const sKey = normalizeEventKey(sheetEvent);
  const dKey = normalizeEventKey(dbEvent);
  if (sKey && dKey) {
    if (sKey === dKey) return true;
    const sBase = normalizeEventKey(stripEventDaySuffix(sheetEvent));
    const dBase = normalizeEventKey(stripEventDaySuffix(dbEvent || ""));
    if (sBase && dBase && sBase === dBase) return true;
  }

  return false;
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += 1) {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const perm of permutations(rest)) {
      result.push([items[i], ...perm]);
    }
  }
  return result;
}

interface SideMappingResult {
  ok: true;
  colorToTeamSide: Map<SideColor, string>;
  inferredSideNote: string | null;
}

interface SideMappingFailure {
  ok: false;
  reason: string;
}

/**
 * Solves an exact 1-to-1 bijection from sheet colors (🔵/🔴/🟡/🟢/🟣)
 * to the matched battle's real `battle_participants.team_side` keys.
 */
export function solveSideColorMapping(
  match: ParsedSheetMatch,
  battle: DbBattleRecord,
  matchMethod: BattleMatchMethod
): SideMappingResult | SideMappingFailure {
  const dbSideMap = new Map<string, Set<string>>();
  for (const p of battle.participants) {
    if (!p.team_side) continue;
    const set = dbSideMap.get(p.team_side) ?? new Set<string>();
    for (const n of collectParticipantTightNames(p)) set.add(n);
    dbSideMap.set(p.team_side, set);
  }

  const dbSides = Array.from(dbSideMap.keys()).sort();
  if (dbSides.length === 0) {
    return { ok: false, reason: "DB battle has no battle_participants." };
  }

  const sheetSides = match.sides;
  if (sheetSides.length === 0) {
    return { ok: false, reason: "Sheet row has no participant sides." };
  }

  if (dbSides.length < sheetSides.length) {
    return {
      ok: false,
      reason: `DB battle has ${dbSides.length} sides but sheet lists ${sheetSides.length} sides.`,
    };
  }

  // Score each (sheetSideIdx, dbSide) pair by matched member count + exact-all bonus
  const pairScore = (sheetSide: ParsedSheetSide, dbSide: string): number => {
    const dbNames = dbSideMap.get(dbSide)!;
    let hits = 0;
    for (const rawMember of sheetSide.memberNames) {
      const tight = normalizeTightName(applyEmceeAlias(rawMember));
      if (tight && dbNames.has(tight)) hits += 1;
    }
    if (hits === 0) return 0;
    const allMatchedBonus = hits === sheetSide.memberNames.length ? 0.5 : 0;
    return hits + allMatchedBonus;
  };

  // Enumerate all injective assignments of sheetSides -> dbSides (max 5! = 120)
  const dbSidePerms = permutations(dbSides);
  const seenAssignments = new Set<string>();
  let bestScore = -1;
  let bestAssignments: Array<Map<SideColor, string>> = [];

  for (const perm of dbSidePerms) {
    const slice = perm.slice(0, sheetSides.length);
    const key = slice.join("|");
    if (seenAssignments.has(key)) continue;
    seenAssignments.add(key);

    let total = 0;
    const mapping = new Map<SideColor, string>();
    for (let i = 0; i < sheetSides.length; i += 1) {
      total += pairScore(sheetSides[i], slice[i]);
      mapping.set(sheetSides[i].color, slice[i]);
    }

    if (total > bestScore) {
      bestScore = total;
      bestAssignments = [mapping];
    } else if (total === bestScore) {
      bestAssignments.push(mapping);
    }
  }

  if (bestScore <= 0 || bestAssignments.length !== 1) {
    return {
      ok: false,
      reason:
        bestScore <= 0
          ? "No sheet participant names matched any DB battle_participants."
          : "Ambiguous side mapping (multiple equally scored side assignments).",
    };
  }

  const chosen = bestAssignments[0];

  // Collect every color actually referenced by winner or judge votes
  const referencedColors = new Set<SideColor>();
  if (match.winnerColor) referencedColors.add(match.winnerColor);
  for (const j of match.judges) {
    if (j.votedColor) referencedColors.add(j.votedColor);
  }

  const unmatchedSides: ParsedSheetSide[] = [];
  for (const s of sheetSides) {
    const mappedDbSide = chosen.get(s.color)!;
    if (pairScore(s, mappedDbSide) === 0) {
      unmatchedSides.push(s);
    }
  }

  // Safe single-side inference ONLY for 2-side battles matched by YouTube ID where the other side matched cleanly
  let inferredSideNote: string | null = null;
  if (unmatchedSides.length > 0) {
    const canInferSecondSide =
      (matchMethod === "youtube_id" ||
        matchMethod === "youtube_id_disambiguated") &&
      sheetSides.length === 2 &&
      dbSides.length === 2 &&
      unmatchedSides.length === 1;

    if (canInferSecondSide) {
      const inferred = unmatchedSides[0];
      const mappedSide = chosen.get(inferred.color)!;
      inferredSideNote = `Inferred ${inferred.color} "${inferred.rawLabel}" -> side "${mappedSide}" via YouTube ID + opposite side match`;
    } else {
      const blocksReferenced = unmatchedSides.some((s) =>
        referencedColors.has(s.color)
      );
      if (blocksReferenced || unmatchedSides.length > 0) {
        return {
          ok: false,
          reason: `Could not match sheet side(s): ${unmatchedSides
            .map((s) => `${s.color} "${s.rawLabel}"`)
            .join(", ")}`,
        };
      }
    }
  }

  for (const color of referencedColors) {
    if (!chosen.has(color)) {
      return {
        ok: false,
        reason: `Referenced color ${color} has no corresponding side in DB battle.`,
      };
    }
  }

  return { ok: true, colorToTeamSide: chosen, inferredSideNote };
}

interface JudgeLookupIndexes {
  emceeByLoose: Map<string, DbEmceeRecord[]>;
  emceeByTight: Map<string, DbEmceeRecord[]>;
  judgeByEmceeId: Map<string, DbJudgeRecord>;
  guestJudgeByLoose: Map<string, DbJudgeRecord>;
  guestJudgeByTight: Map<string, DbJudgeRecord>;
  verifiedGuestJudges: Map<string, string>;
}

function buildJudgeLookupIndexes(
  emcees: DbEmceeRecord[],
  judges: DbJudgeRecord[],
  verifiedGuestJudges: Map<string, string>
): JudgeLookupIndexes {
  const emceeByLoose = new Map<string, DbEmceeRecord[]>();
  const emceeByTight = new Map<string, DbEmceeRecord[]>();

  const indexEmceeName = (name: string, emcee: DbEmceeRecord) => {
    const loose = normalizeLooseName(name);
    const tight = normalizeTightName(name);
    if (loose) {
      const list = emceeByLoose.get(loose) ?? [];
      if (!list.some((e) => e.id === emcee.id)) list.push(emcee);
      emceeByLoose.set(loose, list);
    }
    if (tight) {
      const list = emceeByTight.get(tight) ?? [];
      if (!list.some((e) => e.id === emcee.id)) list.push(emcee);
      emceeByTight.set(tight, list);
    }
  };

  for (const emcee of emcees) {
    indexEmceeName(emcee.stage_name, emcee);
    if (Array.isArray(emcee.aliases)) {
      for (const alias of emcee.aliases) indexEmceeName(alias, emcee);
    }
  }

  const judgeByEmceeId = new Map<string, DbJudgeRecord>();
  const guestJudgeByLoose = new Map<string, DbJudgeRecord>();
  const guestJudgeByTight = new Map<string, DbJudgeRecord>();

  for (const j of judges) {
    if (j.emcee_id) {
      judgeByEmceeId.set(j.emcee_id, j);
    } else if (j.guest_name) {
      const loose = normalizeLooseName(j.guest_name);
      const tight = normalizeTightName(j.guest_name);
      if (loose && !guestJudgeByLoose.has(loose)) {
        guestJudgeByLoose.set(loose, j);
      }
      if (tight && !guestJudgeByTight.has(tight)) {
        guestJudgeByTight.set(tight, j);
      }
    }
  }

  const mergedVerifiedGuestJudges = new Map<string, string>();
  for (const name of VERIFIED_GUEST_JUDGES) {
    const tight = normalizeTightName(name);
    if (tight) mergedVerifiedGuestJudges.set(tight, name);
  }
  for (const [tight, name] of verifiedGuestJudges.entries()) {
    mergedVerifiedGuestJudges.set(tight, name);
  }

  return {
    emceeByLoose,
    emceeByTight,
    judgeByEmceeId,
    guestJudgeByLoose,
    guestJudgeByTight,
    verifiedGuestJudges: mergedVerifiedGuestJudges,
  };
}

function resolveJudgeRecord(
  parsed: ParsedSheetJudge,
  votedTeamSide: string,
  indexes: JudgeLookupIndexes
): ResolvedJudgmentWrite | null {
  if (parsed.kind === "unknown") {
    const existing =
      indexes.guestJudgeByLoose.get("unknown") ??
      indexes.guestJudgeByTight.get("unknown") ??
      null;
    return {
      sort_order: parsed.sortOrder,
      judge_type: "unknown",
      emcee_id: null,
      guest_name: "Unknown",
      existing_judge_id: existing?.id ?? null,
      needs_guest_judge_creation: !existing,
      voted_for_team: votedTeamSide,
      raw_sheet_name: parsed.rawName,
    };
  }

  if (parsed.kind === "crowd") {
    const existing =
      indexes.guestJudgeByLoose.get("crowd") ??
      indexes.guestJudgeByTight.get("crowd") ??
      null;
    return {
      sort_order: parsed.sortOrder,
      judge_type: "crowd",
      emcee_id: null,
      guest_name: "Crowd",
      existing_judge_id: existing?.id ?? null,
      needs_guest_judge_creation: !existing,
      voted_for_team: votedTeamSide,
      raw_sheet_name: parsed.rawName,
    };
  }

  const aliasedName = applyEmceeAlias(parsed.rawName);
  const loose = normalizeLooseName(aliasedName);
  const tight = normalizeTightName(aliasedName);

  // 1. Match emcee (exact loose first, then tight alphanumeric)
  const looseEmcees = indexes.emceeByLoose.get(loose) ?? [];
  const tightEmcees =
    looseEmcees.length === 1
      ? looseEmcees
      : (indexes.emceeByTight.get(tight) ?? []);

  if (tightEmcees.length === 1) {
    const emcee = tightEmcees[0];
    const existingJudge = indexes.judgeByEmceeId.get(emcee.id) ?? null;
    return {
      sort_order: parsed.sortOrder,
      judge_type: "emcee",
      emcee_id: emcee.id,
      guest_name: null,
      existing_judge_id: existingJudge?.id ?? null,
      needs_guest_judge_creation: false,
      voted_for_team: votedTeamSide,
      raw_sheet_name: parsed.rawName,
    };
  }

  // 2. Match existing guest judge in DB
  const existingGuest =
    indexes.guestJudgeByLoose.get(loose) ??
    indexes.guestJudgeByTight.get(tight) ??
    null;
  if (existingGuest) {
    return {
      sort_order: parsed.sortOrder,
      judge_type: "guest",
      emcee_id: null,
      guest_name: existingGuest.guest_name,
      existing_judge_id: existingGuest.id,
      needs_guest_judge_creation: false,
      voted_for_team: votedTeamSide,
      raw_sheet_name: parsed.rawName,
    };
  }

  // 3. Verified non-battler official judge from the spreadsheet's Judges tab
  const verifiedGuest = indexes.verifiedGuestJudges.get(tight);
  if (verifiedGuest) {
    return {
      sort_order: parsed.sortOrder,
      judge_type: "guest",
      emcee_id: null,
      guest_name: verifiedGuest,
      existing_judge_id: null,
      needs_guest_judge_creation: true,
      voted_for_team: votedTeamSide,
      raw_sheet_name: parsed.rawName,
    };
  }

  return null;
}

function isWinnerEmpty(winner: string[] | null | undefined): boolean {
  if (!winner || winner.length === 0) return true;
  return winner.every((w) => {
    const norm = (w || "").trim().toLowerCase();
    return !norm || norm === "unjudged";
  });
}

function winnersEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const normA = a.map((x) => x.trim().toLowerCase()).sort();
  const normB = b.map((x) => x.trim().toLowerCase()).sort();
  return normA.every((val, idx) => val === normB[idx]);
}

function isUnknownJudgment(j: DbBattleJudgmentRecord): boolean {
  if (j.judge_emcee_id) return false;
  return (j.judge_guest_name || "").trim().toLowerCase() === "unknown";
}

function summarizeTally(votes: string[]): string {
  const counts = new Map<string, number>();
  for (const v of votes) {
    const key = v.trim().toLowerCase();
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([side, cnt]) => `${side}:${cnt}`)
    .join(", ");
}

function formatMatchupSummary(match: ParsedSheetMatch): string {
  return match.sides.map((s) => s.rawLabel).join(" vs ");
}

/**
 * Pure Phase 1 diff planner: matches parsed sheet matches to existing DB battles,
 * resolves side bijections and judge records, and builds a safe write plan.
 */
export function buildPhase1SyncPlan({
  sheetMatches,
  dbBattles,
  dbEmcees,
  dbJudges,
  verifiedGuestJudges = new Map<string, string>(),
  options = {},
}: {
  sheetMatches: ParsedSheetMatch[];
  dbBattles: DbBattleRecord[];
  dbEmcees: DbEmceeRecord[];
  dbJudges: DbJudgeRecord[];
  verifiedGuestJudges?: Map<string, string>;
  options?: Phase1SyncOptions;
}): Phase1SyncPlan {
  const skipUnknownJudges = Boolean(options.skipUnknownJudges);
  const overwriteConflicts = Boolean(options.overwriteConflicts);
  const overwriteJudgments = Boolean(options.overwriteJudgments);

  // Build YouTube ID -> DB battles index
  const battlesByYtId = new Map<string, DbBattleRecord[]>();
  const battleParticipantSets = new Map<string, Set<string>>();

  for (const battle of dbBattles) {
    battleParticipantSets.set(
      battle.id,
      collectBattleAllParticipantNames(battle)
    );
    for (const ytId of battle.youtube_ids) {
      if (!ytId) continue;
      const list = battlesByYtId.get(ytId) ?? [];
      if (!list.some((b) => b.id === battle.id)) list.push(battle);
      battlesByYtId.set(ytId, list);
    }
  }

  // Count how many sheet rows reference each YouTube ID (for double-feature detection)
  const sheetYtCounts = new Map<string, number>();
  for (const m of sheetMatches) {
    if (m.youtubeId) {
      sheetYtCounts.set(m.youtubeId, (sheetYtCounts.get(m.youtubeId) ?? 0) + 1);
    }
  }

  const judgeIndexes = buildJudgeLookupIndexes(
    dbEmcees,
    dbJudges,
    verifiedGuestJudges
  );

  const winnerUpdates: WinnerUpdatePlan[] = [];
  const winnerConflicts: WinnerConflictItem[] = [];
  const promoSuggestions: PromoSuggestionItem[] = [];
  const judgmentsWrites: JudgmentsWritePlan[] = [];
  const judgmentTallyDiffs: JudgmentTallyDiffItem[] = [];
  const heldOutJudgmentBattles: HeldOutJudgmentBattle[] = [];
  const unmatchedBattles: UnmatchedBattleItem[] = [];
  const sideMappingIssues: SideMappingIssueItem[] = [];

  const unmatchedJudgeTracker = new Map<
    string,
    { rawName: string; occurrences: number; sampleBattles: string[] }
  >();

  let matchedBattles = 0;
  let matchedByYoutubeId = 0;
  let matchedByYoutubeDisambiguated = 0;
  let matchedByEventAndParticipants = 0;
  let winnerUnchanged = 0;
  let judgmentsUnchanged = 0;
  let totalTieJudgeVotesSkipped = 0;
  let totalPlaceholderJudgesSkipped = 0;

  const claimedBattleIds = new Set<string>();

  for (const match of sheetMatches) {
    const sheetNames = collectSheetAllParticipantNames(match);
    const matchupSummary = formatMatchupSummary(match);

    let matchedBattle: DbBattleRecord | null = null;
    let matchMethod: BattleMatchMethod | null = null;

    // Pass 1: YouTube ID match
    if (match.youtubeId) {
      const ytCandidates = (battlesByYtId.get(match.youtubeId) ?? []).filter(
        (b) => !claimedBattleIds.has(b.id)
      );
      const isSharedYt = (sheetYtCounts.get(match.youtubeId) ?? 0) > 1;
      const minRequiredOverlap =
        sheetNames.length <= 2
          ? sheetNames.length
          : Math.max(2, Math.ceil(sheetNames.length * 0.75));

      if (ytCandidates.length === 1 && !isSharedYt) {
        const candidate = ytCandidates[0];
        const overlap = countParticipantOverlap(
          sheetNames,
          battleParticipantSets.get(candidate.id)!
        );
        const eventMatches = eventsMatchLoosely(
          match.eventName,
          match.eventDate,
          candidate.event_name,
          candidate.event_date
        );
        // Guard against copy-pasted YouTube URLs pointing to a different event + opponent
        if (
          sheetNames.length < 2 ||
          overlap >= minRequiredOverlap ||
          eventMatches
        ) {
          matchedBattle = candidate;
          matchMethod = "youtube_id";
        }
      } else if (ytCandidates.length >= 1) {
        // Disambiguate shared / double-feature YouTube upload requiring full/majority participant overlap
        const scored = ytCandidates
          .map((b) => ({
            battle: b,
            overlap: countParticipantOverlap(
              sheetNames,
              battleParticipantSets.get(b.id)!
            ),
          }))
          .filter((item) => item.overlap >= Math.max(1, minRequiredOverlap))
          .sort((a, b) => b.overlap - a.overlap);

        if (
          scored.length === 1 ||
          (scored.length >= 2 && scored[0].overlap > scored[1].overlap)
        ) {
          matchedBattle = scored[0].battle;
          matchMethod = "youtube_id_disambiguated";
        }
      }
    }

    // Pass 2: Event / Date + Participant fallback (e.g. N/A unreleased battles)
    if (!matchedBattle && sheetNames.length >= 2) {
      const minRequiredOverlap =
        sheetNames.length <= 2
          ? sheetNames.length
          : Math.max(2, Math.ceil(sheetNames.length * 0.75));

      const fallbackCandidates = dbBattles
        .filter((b) => !claimedBattleIds.has(b.id))
        .map((b) => {
          const overlap = countParticipantOverlap(
            sheetNames,
            battleParticipantSets.get(b.id)!
          );
          if (overlap < minRequiredOverlap) return null;
          if (
            !eventsMatchLoosely(
              match.eventName,
              match.eventDate,
              b.event_name,
              b.event_date
            )
          ) {
            return null;
          }
          const exactDateBonus =
            match.eventDate && b.event_date === match.eventDate ? 2 : 0;
          const exactEventBonus =
            normalizeEventKey(match.eventName) ===
            normalizeEventKey(b.event_name)
              ? 1
              : 0;
          return {
            battle: b,
            score: overlap * 10 + exactDateBonus + exactEventBonus,
          };
        })
        .filter(
          (item): item is { battle: DbBattleRecord; score: number } =>
            item !== null
        )
        .sort((a, b) => b.score - a.score);

      if (
        fallbackCandidates.length === 1 ||
        (fallbackCandidates.length >= 2 &&
          fallbackCandidates[0].score > fallbackCandidates[1].score)
      ) {
        matchedBattle = fallbackCandidates[0].battle;
        matchMethod = "event_and_participants";
      }
    }

    if (!matchedBattle || !matchMethod) {
      unmatchedBattles.push({
        rowNumber: match.rowNumber,
        sheetMatchId: match.sheetMatchId,
        eventName: match.eventName,
        eventDate: match.eventDate,
        youtubeId: match.youtubeId,
        matchupSummary,
        reason: match.youtubeId
          ? "YouTube ID not linked to any DB battle and fallback event+participant match did not find a unique battle."
          : "No YouTube link and fallback event+participant match did not find a unique battle.",
      });
      continue;
    }

    claimedBattleIds.add(matchedBattle.id);
    matchedBattles += 1;
    if (matchMethod === "youtube_id") matchedByYoutubeId += 1;
    else if (matchMethod === "youtube_id_disambiguated") {
      matchedByYoutubeDisambiguated += 1;
    } else {
      matchedByEventAndParticipants += 1;
    }

    // Handle [PROMO] rows without requiring winner color mapping
    if (match.outcomeKind === "promo") {
      if (!matchedBattle.is_promo) {
        promoSuggestions.push({
          battleId: matchedBattle.id,
          battleSlug: matchedBattle.slug,
          rowNumber: match.rowNumber,
          sheetMatchId: match.sheetMatchId,
          currentIsPromo: Boolean(matchedBattle.is_promo),
          currentWinner: matchedBattle.winner,
        });
      }
      continue;
    }

    // Solve dynamic color -> DB team_side bijection
    const mappingResult = solveSideColorMapping(
      match,
      matchedBattle,
      matchMethod
    );
    if (!mappingResult.ok) {
      sideMappingIssues.push({
        battleId: matchedBattle.id,
        battleSlug: matchedBattle.slug,
        rowNumber: match.rowNumber,
        sheetMatchId: match.sheetMatchId,
        matchupSummary,
        reason: mappingResult.reason,
      });
      continue;
    }

    const { colorToTeamSide, inferredSideNote } = mappingResult;
    const sideMappingObj = Object.fromEntries(colorToTeamSide.entries());

    // 1. Plan battles.winner update
    let desiredWinner: string[] | null = null;
    if (match.outcomeKind === "winner" && match.winnerColor) {
      const mappedSide = colorToTeamSide.get(match.winnerColor);
      if (mappedSide) desiredWinner = [mappedSide];
    } else if (match.outcomeKind === "draw") {
      desiredWinner = ["Draw"];
    }

    let hasUnresolvedWinnerConflict = false;
    if (desiredWinner) {
      const dbEmpty = isWinnerEmpty(matchedBattle.winner);
      if (dbEmpty) {
        winnerUpdates.push({
          battleId: matchedBattle.id,
          battleSlug: matchedBattle.slug,
          rowNumber: match.rowNumber,
          sheetMatchId: match.sheetMatchId,
          matchMethod,
          currentWinner: matchedBattle.winner,
          nextWinner: desiredWinner,
          sheetWinnerLabel: match.winnerRawText,
          sideMapping: sideMappingObj,
          inferredSideNote,
        });
      } else if (winnersEqual(matchedBattle.winner!, desiredWinner)) {
        winnerUnchanged += 1;
      } else if (overwriteConflicts) {
        winnerUpdates.push({
          battleId: matchedBattle.id,
          battleSlug: matchedBattle.slug,
          rowNumber: match.rowNumber,
          sheetMatchId: match.sheetMatchId,
          matchMethod,
          currentWinner: matchedBattle.winner,
          nextWinner: desiredWinner,
          sheetWinnerLabel: match.winnerRawText,
          sideMapping: sideMappingObj,
          inferredSideNote,
        });
      } else {
        hasUnresolvedWinnerConflict = true;
        winnerConflicts.push({
          battleId: matchedBattle.id,
          battleSlug: matchedBattle.slug,
          rowNumber: match.rowNumber,
          sheetMatchId: match.sheetMatchId,
          currentWinner: matchedBattle.winner!,
          sheetWinner: desiredWinner,
          sheetWinnerLabel: match.winnerRawText,
        });
      }
    }

    // 2. Plan battle_judgments writes (skip on winner conflict or draw-only battles)
    if (
      hasUnresolvedWinnerConflict ||
      match.outcomeKind === "draw" ||
      match.judges.length === 0
    ) {
      continue;
    }

    const resolvedJudgments: ResolvedJudgmentWrite[] = [];
    const unresolvedNamesForBattle: string[] = [];
    let skippedTieVotes = 0;
    let skippedPlaceholderJudges = 0;

    for (const j of match.judges) {
      if (j.kind === "skip_placeholder") {
        skippedPlaceholderJudges += 1;
        totalPlaceholderJudgesSkipped += 1;
        continue;
      }

      if (j.isTieVote || !j.votedColor) {
        if (j.isTieVote) {
          skippedTieVotes += 1;
          totalTieJudgeVotesSkipped += 1;
        }
        continue;
      }

      const mappedTeamSide = colorToTeamSide.get(j.votedColor);
      if (!mappedTeamSide) {
        unresolvedNamesForBattle.push(`${j.rawName} (unmapped ${j.votedColor})`);
        continue;
      }

      const resolved = resolveJudgeRecord(j, mappedTeamSide, judgeIndexes);
      if (!resolved) {
        unresolvedNamesForBattle.push(j.rawName);
        const key = normalizeTightName(j.rawName);
        const existingTracker = unmatchedJudgeTracker.get(key);
        if (existingTracker) {
          existingTracker.occurrences += 1;
          if (existingTracker.sampleBattles.length < 5) {
            existingTracker.sampleBattles.push(
              `${match.sheetMatchId} (${matchedBattle.slug})`
            );
          }
        } else {
          unmatchedJudgeTracker.set(key, {
            rawName: j.rawName,
            occurrences: 1,
            sampleBattles: [`${match.sheetMatchId} (${matchedBattle.slug})`],
          });
        }
        continue;
      }

      resolvedJudgments.push({
        ...resolved,
        sort_order: resolvedJudgments.length,
      });
    }

    // All-or-nothing guard per battle: never insert partial judge panels
    if (unresolvedNamesForBattle.length > 0) {
      heldOutJudgmentBattles.push({
        battleId: matchedBattle.id,
        battleSlug: matchedBattle.slug,
        rowNumber: match.rowNumber,
        sheetMatchId: match.sheetMatchId,
        unresolvedJudges: unresolvedNamesForBattle,
      });
      continue;
    }

    if (resolvedJudgments.length === 0) continue;

    const allSheetJudgesUnknown = resolvedJudgments.every(
      (j) => j.judge_type === "unknown"
    );
    const existingJudgments = matchedBattle.judgments;
    const existingAllUnknown =
      existingJudgments.length > 0 &&
      existingJudgments.every(isUnknownJudgment);

    if (existingJudgments.length === 0) {
      if (allSheetJudgesUnknown && skipUnknownJudges) {
        continue;
      }
      judgmentsWrites.push({
        battleId: matchedBattle.id,
        battleSlug: matchedBattle.slug,
        rowNumber: match.rowNumber,
        sheetMatchId: match.sheetMatchId,
        action: "insert_judgments",
        allUnknown: allSheetJudgesUnknown,
        existingJudgmentsCount: 0,
        judgments: resolvedJudgments,
        skippedTieVotes,
        skippedPlaceholderJudges,
      });
    } else if (existingAllUnknown && !allSheetJudgesUnknown) {
      // Upgrade Unknown placeholder judgments to real named judges
      judgmentsWrites.push({
        battleId: matchedBattle.id,
        battleSlug: matchedBattle.slug,
        rowNumber: match.rowNumber,
        sheetMatchId: match.sheetMatchId,
        action: "upgrade_unknown_judges",
        allUnknown: false,
        existingJudgmentsCount: existingJudgments.length,
        judgments: resolvedJudgments,
        skippedTieVotes,
        skippedPlaceholderJudges,
      });
    } else if (overwriteJudgments && !allSheetJudgesUnknown) {
      judgmentsWrites.push({
        battleId: matchedBattle.id,
        battleSlug: matchedBattle.slug,
        rowNumber: match.rowNumber,
        sheetMatchId: match.sheetMatchId,
        action: "upgrade_unknown_judges",
        allUnknown: false,
        existingJudgmentsCount: existingJudgments.length,
        judgments: resolvedJudgments,
        skippedTieVotes,
        skippedPlaceholderJudges,
      });
    } else {
      const existingTally = summarizeTally(
        existingJudgments.map((j) => j.voted_for_team)
      );
      const sheetTally = summarizeTally(
        resolvedJudgments.map((j) => j.voted_for_team)
      );
      if (existingTally !== sheetTally) {
        judgmentTallyDiffs.push({
          battleId: matchedBattle.id,
          battleSlug: matchedBattle.slug,
          rowNumber: match.rowNumber,
          sheetMatchId: match.sheetMatchId,
          existingCount: existingJudgments.length,
          sheetCount: resolvedJudgments.length,
          existingSummary: existingTally,
          sheetSummary: sheetTally,
        });
      } else {
        judgmentsUnchanged += 1;
      }
    }
  }

  const unmatchedJudges = Array.from(unmatchedJudgeTracker.values()).sort(
    (a, b) => b.occurrences - a.occurrences || a.rawName.localeCompare(b.rawName)
  );

  const judgmentsInsertNamed = judgmentsWrites.filter(
    (w) => w.action === "insert_judgments" && !w.allUnknown
  ).length;
  const judgmentsInsertUnknownOnly = judgmentsWrites.filter(
    (w) => w.action === "insert_judgments" && w.allUnknown
  ).length;
  const judgmentsUpgradeUnknownToNamed = judgmentsWrites.filter(
    (w) => w.action === "upgrade_unknown_judges"
  ).length;

  return {
    stats: {
      totalSheetRows: sheetMatches.length,
      matchedBattles,
      matchedByYoutubeId,
      matchedByYoutubeDisambiguated,
      matchedByEventAndParticipants,
      unmatchedBattles: unmatchedBattles.length,
      sideMappingIssues: sideMappingIssues.length,
      winnerUpdates: winnerUpdates.length,
      winnerUnchanged,
      winnerConflicts: winnerConflicts.length,
      promoSuggestions: promoSuggestions.length,
      judgmentsInsertNamed,
      judgmentsInsertUnknownOnly,
      judgmentsUpgradeUnknownToNamed,
      judgmentsUnchanged,
      judgmentsTallyDiffs: judgmentTallyDiffs.length,
      judgmentsHeldOutUnresolved: heldOutJudgmentBattles.length,
      totalTieJudgeVotesSkipped,
      totalPlaceholderJudgesSkipped,
      distinctUnmatchedJudges: unmatchedJudges.length,
    },
    winnerUpdates,
    winnerConflicts,
    promoSuggestions,
    judgmentsWrites,
    judgmentTallyDiffs,
    heldOutJudgmentBattles,
    unmatchedBattles,
    sideMappingIssues,
    unmatchedJudges,
  };
}

/**
 * Optional 03_Events backfill planner: fills ONLY empty venue_name, city, or date.
 */
export function buildEventBackfillPlan(
  sheetEvents: ParsedSheetEvent[],
  dbEvents: DbEventRecord[]
): EventBackfillItem[] {
  const byName = new Map<string, DbEventRecord[]>();
  for (const ev of dbEvents) {
    const key = normalizeEventKey(ev.event_name);
    if (!key) continue;
    const list = byName.get(key) ?? [];
    list.push(ev);
    byName.set(key, list);
  }

  const updates: EventBackfillItem[] = [];
  const seenEventIds = new Set<string>();

  for (const sEv of sheetEvents) {
    const key = normalizeEventKey(sEv.eventName);
    const candidates = byName.get(key) ?? [];
    if (candidates.length === 0) continue;

    let chosen: DbEventRecord | null = null;
    if (candidates.length === 1) {
      chosen = candidates[0];
    } else if (sEv.date) {
      const exactDate = candidates.filter((c) => c.date === sEv.date);
      if (exactDate.length === 1) chosen = exactDate[0];
    }

    if (!chosen || seenEventIds.has(chosen.id)) continue;

    const patch: EventBackfillItem["updates"] = {};
    if (!chosen.venue_name?.trim() && sEv.venueName) {
      patch.venue_name = sEv.venueName;
    }
    if (!chosen.city?.trim() && sEv.location) {
      patch.city = sEv.location;
    }
    if (!chosen.date?.trim() && sEv.date) {
      patch.date = sEv.date;
    }

    if (Object.keys(patch).length > 0) {
      seenEventIds.add(chosen.id);
      updates.push({
        eventId: chosen.id,
        eventName: chosen.event_name,
        rowNumber: sEv.rowNumber,
        updates: patch,
      });
    }
  }

  return updates;
}
