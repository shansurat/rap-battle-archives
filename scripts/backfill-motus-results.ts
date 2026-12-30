import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { YoutubeTranscript } from "youtube-transcript";
import {
  buildJudgeEntityIndex,
  buildMotusExtractionPrompt,
  countDistinctJudgeInterviewQuotes,
  derivePedestalExpectedWinners,
  hasExplicitTallyInQuote,
  MOTUS_PROMPT_VERSION,
  parseDescriptionJudges,
  parseGeminiExtractionJson,
  selectPilotBattles,
  selectTranscriptWindow,
  transcriptHasEndingVerdictCue,
  UNKNOWN_JUDGE_GUEST_NAME,
  validateAndPlanBattleResult,
  type DbEmceeLookup,
  type DbJudgeLookup,
  type ExtractionPromptOptions,
  type GeminiExtractionOutput,
  type JudgeEntityIndex,
  type MotusBattleSide,
  type MotusBattleTarget,
  type MotusExtractionRecord,
  type MotusTournamentPlacementRow,
  type PedestalExpectedWinner,
  type ValidatedMotusDecision,
} from "../lib/motus/results-backfill";

dotenv.config({ path: path.join(__dirname, "../.env.local") });

interface CliArgs {
  orgSlug: string;
  pilot: boolean;
  apply: boolean;
  overwrite: boolean;
  fillMissingJudgments: boolean;
  unjudgedAsPromo: boolean;
  tallyOnly: boolean;
  skipExtract: boolean;
  videoOnly: boolean;
  limit: number | null;
  year: number | null;
  concurrency: number;
  onlySlugs: Set<string> | null;
  checkpointPath: string;
  reportOut: string | null;
  overridesPath: string | null;
}

function parseArgs(argv: string[]): CliArgs {
  const getVal = (prefix: string): string | null => {
    const exact = argv.find((a) => a.startsWith(`${prefix}=`));
    if (exact) return exact.slice(prefix.length + 1);
    const idx = argv.indexOf(prefix);
    if (idx !== -1 && argv[idx + 1] && !argv[idx + 1].startsWith("--")) {
      return argv[idx + 1];
    }
    return null;
  };
  const hasFlag = (flag: string) => argv.includes(flag);

  const parsePosInt = (raw: string | null, name: string): number | null => {
    if (!raw) return null;
    const n = Number.parseInt(raw, 10);
    if (Number.isNaN(n) || n <= 0) {
      throw new Error(`Invalid ${name} "${raw}". Must be a positive integer.`);
    }
    return n;
  };

  const onlySlugsRaw = getVal("--only-slugs");
  const onlySlugs = onlySlugsRaw
    ? new Set(
        onlySlugsRaw
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      )
    : null;

  const orgSlug = (getVal("--org") || "motus").trim().toLowerCase();

  return {
    orgSlug,
    pilot: hasFlag("--pilot"),
    apply: hasFlag("--apply"),
    overwrite: hasFlag("--overwrite"),
    fillMissingJudgments: hasFlag("--fill-missing-judgments"),
    unjudgedAsPromo: hasFlag("--unjudged-as-promo"),
    tallyOnly: hasFlag("--tally-only"),
    skipExtract: hasFlag("--skip-extract"),
    videoOnly: hasFlag("--video-only"),
    limit: parsePosInt(getVal("--limit"), "--limit"),
    year: parsePosInt(getVal("--year"), "--year"),
    concurrency: parsePosInt(getVal("--concurrency"), "--concurrency") ?? 3,
    onlySlugs,
    checkpointPath:
      getVal("--checkpoint") ||
      path.join(__dirname, `../.tmp/${orgSlug}-results-checkpoint.jsonl`),
    reportOut: getVal("--report-out"),
    overridesPath: getVal("--overrides"),
  };
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

async function fetchAllPaginated<T>(
  fetchPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const pageSize = 1000;
  const rows: T[] = [];
  let from = 0;
  while (true) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw new Error(`Supabase query failed: ${error.message}`);
    const page = data || [];
    rows.push(...page);
    if (page.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

function loadCheckpoint(
  checkpointPath: string
): Map<string, MotusExtractionRecord> {
  const map = new Map<string, MotusExtractionRecord>();
  if (!fs.existsSync(checkpointPath)) return map;
  const lines = fs
    .readFileSync(checkpointPath, "utf-8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines) {
    try {
      const rec = JSON.parse(line) as MotusExtractionRecord;
      if (rec.battleId && rec.promptVersion === MOTUS_PROMPT_VERSION) {
        map.set(rec.battleId, rec);
      }
    } catch {
      // Ignore partial/malformed checkpoint lines
    }
  }
  return map;
}

function appendCheckpoint(
  checkpointPath: string,
  record: MotusExtractionRecord
) {
  fs.mkdirSync(path.dirname(checkpointPath), { recursive: true });
  fs.appendFileSync(checkpointPath, `${JSON.stringify(record)}\n`, "utf-8");
}

function loadOverrides(
  overridesPath: string | null
): Map<string, Partial<GeminiExtractionOutput>> {
  const map = new Map<string, Partial<GeminiExtractionOutput>>();
  if (!overridesPath) return map;
  if (!fs.existsSync(overridesPath)) {
    throw new Error(`Overrides file not found: ${overridesPath}`);
  }
  const raw = JSON.parse(fs.readFileSync(overridesPath, "utf-8")) as Record<
    string,
    Partial<GeminiExtractionOutput>
  >;
  for (const [k, v] of Object.entries(raw)) {
    map.set(k.trim().toLowerCase(), v);
  }
  return map;
}

interface GeminiCallResult {
  output: GeminiExtractionOutput;
  modelUsed: string;
  totalTokens: number;
}

class DailyQuotaExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DailyQuotaExceededError";
  }
}

function isDailyQuotaMessage(msg: string): boolean {
  return /requests per day|free_tier_requests|PerDay|retry in \d+h/i.test(msg);
}

function toVertexParts(
  parts: Array<Record<string, unknown>>
): Array<Record<string, unknown>> {
  return parts.map((p) => {
    const fd = p.file_data as { file_uri?: string } | undefined;
    if (fd?.file_uri) {
      const vm = p.video_metadata as
        | { start_offset?: string; end_offset?: string; fps?: number }
        | undefined;
      return {
        fileData: { mimeType: "video/mp4", fileUri: fd.file_uri },
        ...(vm
          ? {
              videoMetadata: {
                ...(vm.start_offset ? { startOffset: vm.start_offset } : {}),
                ...(vm.end_offset ? { endOffset: vm.end_offset } : {}),
                ...(typeof vm.fps === "number" ? { fps: vm.fps } : {}),
              },
            }
          : {}),
      };
    }
    return p;
  });
}

async function callGeminiApi(
  apiKey: string,
  parts: Array<Record<string, unknown>>,
  models?: string[]
): Promise<GeminiCallResult> {
  const isVertex = apiKey.startsWith("AQ.");
  const vertexProject = process.env.VERTEX_PROJECT_ID || "1041105390709";
  const modelList =
    models || (isVertex ? ["gemini-3.5-flash", "gemini-3.8-flash"] : ["gemini-2.5-flash"]);
  let lastError: Error | null = null;

  for (const model of modelList) {
    const url = isVertex
      ? `https://aiplatform.googleapis.com/v1/projects/${vertexProject}/locations/global/publishers/google/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`
      : `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const maxAttempts = isVertex ? 4 : 6;
    const reqParts = isVertex ? toVertexParts(parts) : parts;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ ...(isVertex ? { role: "user" } : {}), parts: reqParts }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0,
            },
          }),
        });

        const json = (await res.json().catch(() => ({}))) as {
          error?: { code?: number; message?: string; status?: string };
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
            finishReason?: string;
          }>;
          usageMetadata?: { totalTokenCount?: number };
        };

        if (!res.ok) {
          const msg = json.error?.message || `HTTP ${res.status}`;
          if (res.status === 429 && isDailyQuotaMessage(msg)) {
            throw new DailyQuotaExceededError(`${model} daily quota exceeded: ${msg}`);
          }
          const retryable =
            res.status === 429 ||
            res.status === 500 ||
            res.status === 502 ||
            res.status === 503 ||
            res.status === 504;
          if (res.status === 404) {
            lastError = new Error(`${model} 404: ${msg}`);
            break; // try fallback model
          }
          if (retryable && attempt < maxAttempts) {
            const delayMs = Math.min(
              30000,
              Math.round(
                2000 * Math.pow(2, attempt - 1) * (0.85 + Math.random() * 0.3)
              )
            );
            await sleep(delayMs);
            continue;
          }
          throw new Error(`${model} failed (${res.status}): ${msg}`);
        }

        const text = json.candidates?.[0]?.content?.parts?.[0]?.text || "";
        if (!text.trim()) {
          throw new Error(
            `${model} returned empty text (finishReason=${json.candidates?.[0]?.finishReason || "unknown"})`
          );
        }

        const output = parseGeminiExtractionJson(text);
        return {
          output,
          modelUsed: model,
          totalTokens: json.usageMetadata?.totalTokenCount || 0,
        };
      } catch (err) {
        if (err instanceof DailyQuotaExceededError) throw err;
        lastError = err instanceof Error ? err : new Error(String(err));
        const msgLower = lastError.message.toLowerCase();
        const isTransient =
          msgLower.includes("fetch failed") ||
          msgLower.includes("econnreset") ||
          msgLower.includes("etimedout") ||
          msgLower.includes("json");
        if (isTransient && attempt < maxAttempts) {
          await sleep(2000 * attempt);
          continue;
        }
        if (attempt >= maxAttempts) break;
      }
    }
  }

  throw lastError || new Error("All Gemini extraction attempts failed.");
}

async function extractMotusBattle(
  battle: MotusBattleTarget,
  apiKey: string,
  knownJudgeNames: string[],
  judgeIndex: JudgeEntityIndex,
  pedestalExpected: PedestalExpectedWinner | null,
  tallyOnly: boolean,
  videoOnly = false,
  promptOptions?: ExtractionPromptOptions,
  validateFlags?: { fillMissingJudgments?: boolean; unjudgedAsPromo?: boolean }
): Promise<MotusExtractionRecord> {
  if (!battle.youtubeId) {
    throw new Error(`Battle ${battle.slug} has no YouTube video.`);
  }

  const youtubeUrl = `https://www.youtube.com/watch?v=${battle.youtubeId}`;
  const durationSec = battle.durationSeconds > 0 ? battle.durationSeconds : 1800;

  const isCleanlyResolved = (rec: MotusExtractionRecord): boolean => {
    const check = validateAndPlanBattleResult(battle, rec, {
      judgeIndex,
      pedestalExpected,
      tallyOnly,
      overwrite: true,
      unjudgedAsPromo: validateFlags?.unjudgedAsPromo,
    });
    if (check.action !== "apply") return false;
    if (rec.raw.confidence !== "high") return false;
    // Never accept "unjudged" solely from auto-captions (YouTube captions often drop the final 20s over crowd noise)
    if (rec.method === "transcript_text" && rec.raw.battle_type === "unjudged") {
      return false;
    }
    // If judged without a tally on transcript/pass1, escalate once to verify whether host stated a tally
    if (rec.raw.battle_type === "judged" && check.judgments.length === 0) {
      return false;
    }
    // If transcript_text auto-caption dropped the second digit (e.g. bare "3" or "5" with no judge interviews),
    // escalate to audio/video Pass 1 so we hear whether the host said 3-0 vs 3-2 vs 2-1
    if (
      rec.method === "transcript_text" &&
      rec.raw.battle_type === "judged" &&
      check.judgments.length > 0 &&
      !hasExplicitTallyInQuote(rec.raw.host_quote) &&
      countDistinctJudgeInterviewQuotes(rec.raw.judges) < check.judgments.length
    ) {
      return false;
    }
    // If video description credits specific judges yet auto-captions yielded 0 named judge votes,
    // escalate to video pass so we attribute each credited judge's spoken vote cleanly.
    if (
      rec.method === "transcript_text" &&
      (battle.expectedJudges?.length ?? 0) > 0 &&
      check.judgments.length > 0 &&
      check.namedJudgesCount === 0
    ) {
      return false;
    }
    return true;
  };

  let bestRecord: MotusExtractionRecord | null = null;
  let transcriptEndingCue: boolean | null = null;

  // Layer 1: Free YouTube transcript + Gemini TEXT (skipped when --video-only is set)
  if (!videoOnly) try {
    const segments = await YoutubeTranscript.fetchTranscript(battle.youtubeId);
    if (Array.isArray(segments) && segments.length >= 20) {
      transcriptEndingCue = transcriptHasEndingVerdictCue(segments, durationSec);
      const win = selectTranscriptWindow(segments, durationSec);
      const prompt = buildMotusExtractionPrompt(
        battle,
        knownJudgeNames,
        "transcript_text",
        win,
        promptOptions
      );
      const res = await callGeminiApi(apiKey, [{ text: prompt }]);
      const rec: MotusExtractionRecord = {
        battleId: battle.id,
        slug: battle.slug,
        youtubeId: battle.youtubeId,
        promptVersion: MOTUS_PROMPT_VERSION,
        extractedAt: new Date().toISOString(),
        method: "transcript_text",
        windowStartSec: win.endingStartSec,
        windowEndSec: win.endingEndSec,
        modelUsed: res.modelUsed,
        totalTokens: res.totalTokens,
        transcriptEndingHasVerdictCue: transcriptEndingCue,
        raw: res.output,
      };
      bestRecord = rec;
      if (isCleanlyResolved(rec)) {
        return rec;
      }
    }
  } catch {
    // Expected for 2021-2023 captionless videos -> proceed directly to Layer 2
  }

  // Layer 2 Pass 1: Direct Gemini YouTube Audio/Video (last 7 minutes, fps 0.15)
  const pass1Start = Math.max(0, durationSec - 420);
  const videoPrompt = buildMotusExtractionPrompt(
    battle,
    knownJudgeNames,
    "youtube_video",
    undefined,
    promptOptions
  );

  const pass1Res = await callGeminiApi(apiKey, [
    {
      file_data: { file_uri: youtubeUrl },
      video_metadata: {
        start_offset: `${pass1Start}s`,
        end_offset: `${durationSec}s`,
        fps: 0.15,
      },
    },
    { text: videoPrompt },
  ]);

  const pass1Rec: MotusExtractionRecord = {
    battleId: battle.id,
    slug: battle.slug,
    youtubeId: battle.youtubeId,
    promptVersion: MOTUS_PROMPT_VERSION,
    extractedAt: new Date().toISOString(),
    method: "youtube_video_pass1",
    windowStartSec: pass1Start,
    windowEndSec: durationSec,
    modelUsed: pass1Res.modelUsed,
    totalTokens: (bestRecord?.totalTokens || 0) + pass1Res.totalTokens,
    transcriptEndingHasVerdictCue: transcriptEndingCue,
    raw: pass1Res.output,
  };
  bestRecord = pass1Rec;
  if (isCleanlyResolved(pass1Rec)) {
    return pass1Rec;
  }

  // Layer 2 Pass 2 (Auto-Widen): Last 13 minutes (or full video if shorter) at fps 0.12
  // Skip expensive 13-min widen if complete transcript already confirmed ZERO ending verdict cues and Pass 1 found nothing
  const pass1HadNoVerdict = pass1Rec.raw.status === "announcement_not_found";
  if (pass1Start > 30 && !(transcriptEndingCue === false && pass1HadNoVerdict)) {
    const pass2Start = Math.max(0, durationSec - 780);
    const pass2Res = await callGeminiApi(apiKey, [
      {
        file_data: { file_uri: youtubeUrl },
        video_metadata: {
          start_offset: `${pass2Start}s`,
          end_offset: `${durationSec}s`,
          fps: 0.12,
        },
      },
      { text: videoPrompt },
    ]);

    const pass2Rec: MotusExtractionRecord = {
      battleId: battle.id,
      slug: battle.slug,
      youtubeId: battle.youtubeId,
      promptVersion: MOTUS_PROMPT_VERSION,
      extractedAt: new Date().toISOString(),
      method: "youtube_video_pass2",
      windowStartSec: pass2Start,
      windowEndSec: durationSec,
      modelUsed: pass2Res.modelUsed,
      totalTokens: pass1Rec.totalTokens + pass2Res.totalTokens,
      transcriptEndingHasVerdictCue: transcriptEndingCue,
      pass1HadNoVerdict,
      raw: pass2Res.output,
    };

    const pass2Check = validateAndPlanBattleResult(battle, pass2Rec, {
      judgeIndex,
      pedestalExpected,
      tallyOnly,
      overwrite: true,
    });
    const pass1Check = validateAndPlanBattleResult(battle, pass1Rec, {
      judgeIndex,
      pedestalExpected,
      tallyOnly,
      overwrite: true,
    });

    if (
      pass2Check.action === "apply" ||
      pass1Check.action !== "apply" ||
      pass2Check.judgments.length > pass1Check.judgments.length
    ) {
      bestRecord = pass2Rec;
    }
  }

  // Optional intro check if still unresolved (catches early "Promo battle" intro announcements)
  const currentCheck = validateAndPlanBattleResult(battle, bestRecord, {
    judgeIndex,
    pedestalExpected,
    tallyOnly,
    overwrite: true,
  });
  if (
    currentCheck.action !== "apply" &&
    !battle.inTournament &&
    (bestRecord.raw.status === "announcement_not_found" ||
      bestRecord.raw.battle_type === "promo" ||
      bestRecord.raw.battle_type === "unjudged")
  ) {
    const introEnd = Math.min(120, durationSec);
    const introPrompt = `${videoPrompt}\n\nNOTE: This clip is the INTRO (first 2 minutes) of the video. Only return battle_type "promo" or "tryout" if the host explicitly announces it is a promo/exhibition/tryout battle with a verbatim host_quote. Otherwise return status "announcement_not_found".`;
    const introRes = await callGeminiApi(apiKey, [
      {
        file_data: { file_uri: youtubeUrl },
        video_metadata: {
          start_offset: "0s",
          end_offset: `${introEnd}s`,
          fps: 0.1,
        },
      },
      { text: introPrompt },
    ]);

    if (
      introRes.output.status === "extracted" &&
      (introRes.output.battle_type === "promo" ||
        introRes.output.battle_type === "tryout") &&
      introRes.output.host_quote
    ) {
      return {
        battleId: battle.id,
        slug: battle.slug,
        youtubeId: battle.youtubeId,
        promptVersion: MOTUS_PROMPT_VERSION,
        extractedAt: new Date().toISOString(),
        method: "youtube_video_pass2",
        windowStartSec: 0,
        windowEndSec: introEnd,
        modelUsed: introRes.modelUsed,
        totalTokens: bestRecord.totalTokens + introRes.totalTokens,
        raw: introRes.output,
      };
    }
  }

  return bestRecord;
}

async function runPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, idx: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;

  async function loop() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from(
    { length: Math.min(Math.max(1, concurrency), items.length) },
    () => loop()
  );
  await Promise.all(workers);
  return results;
}

async function loadOrgDataset(supabase: SupabaseClient, orgSlug: string) {
  let orgs: Array<{ id: string; name: string; slug: string }> = [];
  const { data: exactOrgs, error: exactErr } = await supabase
    .from("organizations")
    .select("id, name, slug")
    .eq("slug", orgSlug);
  if (exactErr) {
    throw new Error(`Could not query organization "${orgSlug}": ${exactErr.message}`);
  }
  orgs = (exactOrgs || []) as Array<{ id: string; name: string; slug: string }>;

  if (orgs.length === 0 && orgSlug === "motus") {
    const { data: motusOrgs, error: orgErr } = await supabase
      .from("organizations")
      .select("id, name, slug")
      .ilike("name", "%motus%");
    if (orgErr) {
      throw new Error(`Could not locate Motus organization: ${orgErr.message}`);
    }
    orgs = (motusOrgs || []) as Array<{ id: string; name: string; slug: string }>;
  }

  if (orgs.length === 0) {
    throw new Error(`Could not locate organization for slug "${orgSlug}".`);
  }
  const orgIds = orgs.map((o) => o.id);
  const orgName = orgs[0].name;

  const [{ data: directEvents }, { data: coEvents }] = await Promise.all([
    supabase
      .from("events")
      .select("id, event_name, date, year")
      .in("organization_id", orgIds),
    supabase
      .from("event_organizations")
      .select("event_id")
      .in("organization_id", orgIds),
  ]);

  const eventIds = Array.from(
    new Set([
      ...(directEvents || []).map((e) => e.id as string),
      ...(coEvents || []).map((e) => e.event_id as string),
    ])
  );

  // Fetch all Motus battles in chunks
  interface RawBattle {
    id: string;
    slug: string;
    match_format: string | null;
    winner: string[] | string | null;
    is_promo: boolean | null;
    is_tryout: boolean | null;
    event:
      | { id?: string; event_name?: string | null; date?: string | null; year?: number | null }
      | Array<{ id?: string; event_name?: string | null; date?: string | null; year?: number | null }>
      | null;
    battle_participants: Array<{
      team_side: string | null;
      emcee_id: string | null;
      billed_as: string | null;
      guest_name: string | null;
      is_unofficial: boolean | null;
      emcee: { stage_name?: string | null } | Array<{ stage_name?: string | null }> | null;
    }> | null;
    battle_judgments: Array<{ id: string }> | null;
    battle_youtube_parts: Array<{
      part_index: number | null;
      youtube_video:
        | { youtube_id?: string | null; youtube_title?: string | null; youtube_description?: string | null; duration_seconds?: number | null }
        | Array<{ youtube_id?: string | null; youtube_title?: string | null; youtube_description?: string | null; duration_seconds?: number | null }>
        | null;
    }> | null;
    tournament_battles: Array<{
      id: string;
      stage: string | null;
      next_match_id: string | null;
      tournament:
        | { id?: string; name?: string | null }
        | Array<{ id?: string; name?: string | null }>
        | null;
    }> | null;
  }

  const rawBattles: RawBattle[] = [];
  for (let i = 0; i < eventIds.length; i += 50) {
    const chunk = eventIds.slice(i, i + 50);
    const { data, error } = await supabase
      .from("battles")
      .select(`
        id,
        slug,
        match_format,
        winner,
        is_promo,
        is_tryout,
        event:event_id(id, event_name, date, year),
        battle_participants(team_side, emcee_id, billed_as, guest_name, is_unofficial, emcee:emcee_id(stage_name)),
        battle_judgments(id),
        battle_youtube_parts(
          part_index,
          youtube_video:youtube_video_id(youtube_id, youtube_title, youtube_description, duration_seconds)
        ),
        tournament_battles(
          id,
          stage,
          next_match_id,
          tournament:tournament_id(id, name)
        )
      `)
      .in("event_id", chunk);
    if (error) throw new Error(`Failed loading Motus battles: ${error.message}`);
    rawBattles.push(...((data || []) as unknown as RawBattle[]));
  }

  const unwrap = <T,>(v: T | T[] | null | undefined): T | null =>
    Array.isArray(v) ? (v[0] ?? null) : (v ?? null);

  const battles: MotusBattleTarget[] = rawBattles.map((b) => {
    const ev = unwrap(b.event);
    const parts = (b.battle_youtube_parts || [])
      .slice()
      .sort((a, c) => (a.part_index ?? 0) - (c.part_index ?? 0));
    const lastPart = parts[parts.length - 1];
    const vid = unwrap(lastPart?.youtube_video);
    const tb = (b.tournament_battles || [])[0] || null;
    const trn = unwrap(tb?.tournament);

    const bySide = new Map<
      string,
      { emceeIds: string[]; memberNames: string[] }
    >();
    for (const p of b.battle_participants || []) {
      if (p.is_unofficial) continue;
      const side = (p.team_side || "a").trim();
      const em = unwrap(p.emcee);
      const displayName = (
        p.billed_as ||
        em?.stage_name ||
        p.guest_name ||
        "Unknown"
      ).trim();
      let entry = bySide.get(side);
      if (!entry) {
        entry = { emceeIds: [], memberNames: [] };
        bySide.set(side, entry);
      }
      if (p.emcee_id) entry.emceeIds.push(p.emcee_id);
      entry.memberNames.push(displayName);
      if (em?.stage_name && em.stage_name.trim() !== displayName) {
        entry.memberNames.push(em.stage_name.trim());
      }
    }

    const sides: MotusBattleSide[] = Array.from(bySide.keys())
      .sort()
      .map((side) => {
        const entry = bySide.get(side)!;
        const uniqueNames = Array.from(new Set(entry.memberNames));
        return {
          side,
          label: uniqueNames.slice(0, Math.max(1, entry.emceeIds.length)).join(" / "),
          emceeIds: entry.emceeIds,
          memberNames: uniqueNames,
        };
      });

    const existingWinner = Array.isArray(b.winner)
      ? b.winner.map((w) => String(w || "").trim()).filter(Boolean)
      : b.winner
        ? [String(b.winner).trim()].filter(Boolean)
        : [];

    return {
      id: b.id,
      slug: b.slug,
      eventName: ev?.event_name || null,
      eventYear: ev?.year ?? null,
      eventDate: ev?.date || null,
      matchFormat: b.match_format || null,
      existingWinner,
      existingIsPromo: Boolean(b.is_promo),
      existingIsTryout: Boolean(b.is_tryout),
      existingJudgmentsCount: (b.battle_judgments || []).length,
      youtubeId: vid?.youtube_id || null,
      youtubeTitle: vid?.youtube_title || null,
      durationSeconds: vid?.duration_seconds || 0,
      expectedJudges: parseDescriptionJudges(vid?.youtube_description),
      sides,
      inTournament: Boolean(tb),
      tournamentId: trn?.id || null,
      tournamentName: trn?.name || null,
      tournamentStage: tb?.stage || null,
      tournamentBattleId: tb?.id || null,
      nextMatchId: tb?.next_match_id || null,
    };
  });

  // Load Pedestal tournament placements + all emcees & judges
  const tournamentIds = Array.from(
    new Set(battles.map((b) => b.tournamentId).filter((x): x is string => Boolean(x)))
  );
  const [placementsRaw, emcees, judges] = await Promise.all([
    tournamentIds.length > 0
      ? supabase
          .from("tournament_placements")
          .select("tournament_id, emcee_id, placement")
          .in("tournament_id", tournamentIds)
          .then((r) => r.data || [])
      : Promise.resolve([]),
    fetchAllPaginated<DbEmceeLookup>((from, to) =>
      supabase.from("emcees").select("id, stage_name, aliases").range(from, to)
    ),
    fetchAllPaginated<DbJudgeLookup>((from, to) =>
      supabase.from("judges").select("id, emcee_id, guest_name").range(from, to)
    ),
  ]);

  const placements: MotusTournamentPlacementRow[] = (
    placementsRaw as Array<{
      tournament_id?: string | null;
      emcee_id?: string | null;
      placement?: number | null;
    }>
  )
    .filter((p) => p.tournament_id && p.emcee_id && typeof p.placement === "number")
    .map((p) => ({
      tournamentId: p.tournament_id!,
      emceeId: p.emcee_id!,
      placement: p.placement!,
    }));

  return { orgName, battles, placements, emcees, judges };
}

async function ensureJudgesExist(
  supabase: SupabaseClient,
  decisions: ValidatedMotusDecision[],
  existingJudges: DbJudgeLookup[]
): Promise<Map<string, string>> {
  const judgeMap = new Map<string, string>();
  for (const j of existingJudges) {
    if (j.emcee_id) judgeMap.set(`emcee:${j.emcee_id}`, j.id);
    if (j.guest_name) {
      judgeMap.set(`guest:${j.guest_name.trim().toLowerCase()}`, j.id);
    }
  }

  const missing: Array<{ emcee_id?: string; guest_name?: string }> = [];
  const queuedKeys = new Set<string>();

  for (const d of decisions) {
    for (const j of d.judgments) {
      if (j.judgeType === "emcee" && j.emceeId) {
        const key = `emcee:${j.emceeId}`;
        if (!judgeMap.has(key) && !queuedKeys.has(key)) {
          queuedKeys.add(key);
          missing.push({ emcee_id: j.emceeId });
        }
      } else {
        const guestName =
          j.judgeType === "unknown"
            ? UNKNOWN_JUDGE_GUEST_NAME
            : (j.guestName || UNKNOWN_JUDGE_GUEST_NAME).trim();
        const key = `guest:${guestName.toLowerCase()}`;
        if (!judgeMap.has(key) && !queuedKeys.has(key)) {
          queuedKeys.add(key);
          missing.push({ guest_name: guestName });
        }
      }
    }
  }

  if (missing.length > 0) {
    const { data, error } = await supabase
      .from("judges")
      .insert(missing)
      .select("id, emcee_id, guest_name");
    if (error) throw new Error(`Failed creating missing judge rows: ${error.message}`);
    for (const row of (data || []) as DbJudgeLookup[]) {
      if (row.emcee_id) judgeMap.set(`emcee:${row.emcee_id}`, row.id);
      if (row.guest_name) {
        judgeMap.set(`guest:${row.guest_name.trim().toLowerCase()}`, row.id);
      }
    }
  }

  return judgeMap;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const geminiKey = process.env.VERTEX_API_KEY || process.env.GEMINI_API_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  }
  if (!args.skipExtract && !geminiKey) {
    throw new Error("Missing GEMINI_API_KEY in .env.local");
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  console.log(`Loading "${args.orgSlug}" battles, tournament brackets, emcees, and judges...`);
  const { orgName, battles, placements, emcees, judges } = await loadOrgDataset(
    supabase,
    args.orgSlug
  );
  const promptOptions: ExtractionPromptOptions = {
    leagueName: orgName,
    tournamentLabel:
      args.orgSlug === "kuwagagohan"
        ? "Nokturna"
        : args.orgSlug === "bahaykatay"
          ? "Giniling Festival"
          : "Pedestal",
  };
  const expectedWinners = derivePedestalExpectedWinners(battles, placements);
  const judgeIndex = buildJudgeEntityIndex(emcees, judges);

  const knownJudgeNames = Array.from(
    new Set([
      ...judges
        .map((j) => {
          if (j.emcee_id) {
            return emcees.find((e) => e.id === j.emcee_id)?.stage_name || "";
          }
          return j.guest_name || "";
        })
        .filter((n) => n && !/^(unknown|crowd|tba)$/i.test(n)),
      ...emcees.map((e) => e.stage_name).filter(Boolean),
    ])
  ).slice(0, 260);

  console.log(
    `Loaded ${battles.length} ${orgName} battles (${battles.filter((b) => b.youtubeId).length} with YouTube, ${expectedWinners.size} bracket ground-truth winners), ${emcees.length} emcees, ${judges.length} judges.`
  );

  // Select target cohort
  let cohort = battles;
  if (args.pilot) {
    cohort = selectPilotBattles(battles, expectedWinners, args.limit ?? 20);
    console.log(`\n[PILOT MODE] Selected ${cohort.length} stratified battles.`);
  } else {
    if (args.onlySlugs) {
      cohort = cohort.filter((b) => args.onlySlugs!.has(b.slug.toLowerCase()));
    }
    if (args.year) {
      cohort = cohort.filter((b) => b.eventYear === args.year);
    }
    if (args.limit) {
      cohort = cohort.slice(0, args.limit);
    }
  }

  const checkpoint = loadCheckpoint(args.checkpointPath);
  const overrides = loadOverrides(args.overridesPath);
  console.log(
    `Target cohort: ${cohort.length} battles | Cached in checkpoint: ${checkpoint.size} | Overrides: ${overrides.size}`
  );

  // Apply manual overrides directly as records
  for (const b of cohort) {
    const ov = overrides.get(b.slug.toLowerCase()) || overrides.get(b.id.toLowerCase());
    if (ov) {
      const existing = checkpoint.get(b.id);
      const merged: MotusExtractionRecord = {
        battleId: b.id,
        slug: b.slug,
        youtubeId: b.youtubeId,
        promptVersion: MOTUS_PROMPT_VERSION,
        extractedAt: new Date().toISOString(),
        method: "manual_override",
        windowStartSec: existing?.windowStartSec ?? null,
        windowEndSec: existing?.windowEndSec ?? null,
        modelUsed: "manual",
        totalTokens: existing?.totalTokens ?? 0,
        raw: {
          status: "extracted",
          battle_type: ov.battle_type ?? existing?.raw.battle_type ?? null,
          winner_side: ov.winner_side !== undefined ? ov.winner_side : (existing?.raw.winner_side ?? null),
          winner_name: ov.winner_name !== undefined ? ov.winner_name : (existing?.raw.winner_name ?? null),
          announced_tally: ov.announced_tally !== undefined ? ov.announced_tally : (existing?.raw.announced_tally ?? null),
          tally_by_side: ov.tally_by_side !== undefined ? ov.tally_by_side : (existing?.raw.tally_by_side ?? null),
          host_quote: ov.host_quote !== undefined ? ov.host_quote : (existing?.raw.host_quote ?? null),
          judges: ov.judges ?? existing?.raw.judges ?? [],
          confidence: ov.confidence ?? "high",
          notes: ov.notes ?? "Manual override",
        },
      };
      checkpoint.set(b.id, merged);
    }
  }

  // Extract missing battles from YouTube via Layer 1 + Layer 2
  const toExtract = args.skipExtract
    ? []
    : cohort.filter((b) => {
        if (!b.youtubeId || checkpoint.has(b.id)) return false;
        if (args.overwrite) return true;
        if (args.fillMissingJudgments) {
          if (b.existingJudgmentsCount > 0) return false;
          if (b.existingWinner.length === 0) {
            return !b.existingIsPromo && !b.existingIsTryout;
          }
          return (b.matchFormat || "").toLowerCase() !== "1v1_noshow";
        }
        return b.existingWinner.length === 0 && b.existingJudgmentsCount === 0;
      });

  let totalTokensUsed = 0;
  let completedExtractCount = 0;
  let quotaAbortError: DailyQuotaExceededError | null = null;

  if (toExtract.length > 0) {
    console.log(
      `\nExtracting ${toExtract.length} battles (concurrency=${args.concurrency})...`
    );
    await runPool(toExtract, args.concurrency, async (battle) => {
      if (quotaAbortError) return;
      try {
        const rec = await extractMotusBattle(
          battle,
          geminiKey!,
          knownJudgeNames,
          judgeIndex,
          expectedWinners.get(battle.id) || null,
          args.tallyOnly,
          args.videoOnly,
          promptOptions,
          {
            fillMissingJudgments: args.fillMissingJudgments,
            unjudgedAsPromo: args.unjudgedAsPromo,
          }
        );
        checkpoint.set(battle.id, rec);
        appendCheckpoint(args.checkpointPath, rec);
        totalTokensUsed += rec.totalTokens;
        completedExtractCount++;

        const preview = validateAndPlanBattleResult(battle, rec, {
          judgeIndex,
          pedestalExpected: expectedWinners.get(battle.id) || null,
          tallyOnly: args.tallyOnly,
          overwrite: args.overwrite,
          fillMissingJudgments: args.fillMissingJudgments,
          unjudgedAsPromo: args.unjudgedAsPromo,
        });
        const winnerDisplay =
          preview.battleType === "promo"
            ? "PROMO"
            : preview.battleType === "tryout"
              ? "TRYOUT"
              : preview.nextWinner?.length
                ? `${preview.nextWinner.join(",")}${preview.tallyLabel ? ` (${preview.tallyLabel})` : ""}`
                : "NONE";
        const tag =
          preview.action === "apply"
            ? preview.pedestalVerified
              ? "OK+BRACKET"
              : preview.reasons.includes("fill_missing_judgments_only")
                ? "OK+JUDGMENTS"
                : "OK"
            : `REVIEW[${preview.reasons.join(",")}]`;
        console.log(
          `  [${completedExtractCount}/${toExtract.length}] ${battle.slug} (${battle.eventYear || "?"}) | ${rec.method} | ${tag} | ${winnerDisplay} | named=${preview.namedJudgesCount} unk=${preview.unknownJudgesCount} | tok=${rec.totalTokens}`
        );
      } catch (err) {
        if (err instanceof DailyQuotaExceededError) {
          if (!quotaAbortError) {
            quotaAbortError = err;
            console.error(
              `\n[ABORT] Gemini daily quota exceeded; stopping cleanly. Checkpoint saved.\n${err.message}`
            );
          }
          return;
        }
        completedExtractCount++;
        console.error(
          `  [ERR ${completedExtractCount}/${toExtract.length}] ${battle.slug}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    });
  }

  // Validate full cohort & produce summary
  const decisions = cohort.map((b) =>
    validateAndPlanBattleResult(b, checkpoint.get(b.id) || null, {
      judgeIndex,
      pedestalExpected: expectedWinners.get(b.id) || null,
      tallyOnly: args.tallyOnly,
      overwrite: args.overwrite,
      fillMissingJudgments: args.fillMissingJudgments,
      unjudgedAsPromo: args.unjudgedAsPromo,
    })
  );

  const applyQueue = decisions.filter((d) => d.action === "apply");
  const needsReview = decisions.filter((d) => d.action === "needs_review");
  const skippedFilled = decisions.filter((d) => d.action === "skip_already_filled");
  const skippedNoVideo = decisions.filter((d) => d.action === "skip_no_video");

  const summary = {
    cohortTotal: cohort.length,
    applyReady: applyQueue.length,
    judgedWithTally: applyQueue.filter(
      (d) => d.battleType === "judged" && d.judgments.length > 0
    ).length,
    judgedWithoutTally: applyQueue.filter(
      (d) => d.battleType === "judged" && d.judgments.length === 0
    ).length,
    promosDetected: applyQueue.filter((d) => d.battleType === "promo").length,
    tryoutsDetected: applyQueue.filter((d) => d.battleType === "tryout").length,
    drawsDetected: applyQueue.filter((d) => d.battleType === "draw").length,
    unjudgedDetected: applyQueue.filter((d) => d.battleType === "unjudged").length,
    pedestalVerified: applyQueue.filter((d) => d.pedestalVerified).length,
    totalNamedJudges: applyQueue.reduce((s, d) => s + d.namedJudgesCount, 0),
    totalUnknownJudges: applyQueue.reduce((s, d) => s + d.unknownJudgesCount, 0),
    needsReview: needsReview.length,
    skippedAlreadyFilled: skippedFilled.length,
    skippedNoVideo: skippedNoVideo.length,
    totalTokensThisRun: totalTokensUsed,
  };

  console.log(`\n=== ${args.orgSlug.toUpperCase()} BACKFILL SUMMARY ===`);
  console.log(JSON.stringify(summary, null, 2));

  if (args.pilot || cohort.length <= 30) {
    console.log("\n=== DETAILED RESULTS ===");
    for (const d of decisions) {
      const b = battles.find((x) => x.id === d.battleId)!;
      const sideLookup = new Map(b.sides.map((s) => [s.side, s.label]));
      const winnerLabel = d.nextWinner?.length
        ? d.nextWinner.map((w) => sideLookup.get(w) || w).join(" / ")
        : d.battleType?.toUpperCase() || "—";
      const namedList = d.judgments
        .filter((j) => j.judgeType !== "unknown")
        .map((j) => `${j.displayName}->${sideLookup.get(j.votedForTeam) || j.votedForTeam}`);
      console.log(
        `• ${d.slug} (${b.eventYear || "?"}, ${b.matchFormat || "1v1"}${b.inTournament ? `, ${b.tournamentName} ${b.tournamentStage || ""}` : ""})`
      );
      console.log(
        `    action=${d.action} | method=${d.method || "-"} | result=${winnerLabel}${d.tallyLabel ? ` [${d.tallyLabel}]` : ""} | judges=${d.judgments.length} (named=${d.namedJudgesCount}, unk=${d.unknownJudgesCount})${namedList.length ? ` [${namedList.join(", ")}]` : ""}${d.pedestalVerified ? " | BRACKET_OK" : ""}${d.reasons.includes("fill_missing_judgments_only") ? " | JUDGMENTS_ONLY" : ""}`
      );
      if (d.hostQuote) {
        console.log(`    quote: "${d.hostQuote.slice(0, 180)}"`);
      }
      if (d.reasons.length > 0) {
        console.log(`    reasons: ${d.reasons.join("; ")}`);
      }
    }
  } else if (needsReview.length > 0) {
    console.log(`\n=== NEEDS REVIEW (${needsReview.length}) ===`);
    for (const d of needsReview.slice(0, 40)) {
      console.log(`  - ${d.slug}: ${d.reasons.join(", ")} | quote="${(d.hostQuote || "").slice(0, 100)}"`);
    }
  }

  if (args.reportOut) {
    fs.mkdirSync(path.dirname(args.reportOut), { recursive: true });
    fs.writeFileSync(
      args.reportOut,
      JSON.stringify({ summary, applyQueue, needsReview, skippedNoVideo }, null, 2),
      "utf-8"
    );
    console.log(`\nReport written to: ${args.reportOut}`);
  }

  if (!args.apply) {
    console.log("\n[DRY RUN] No changes written to Supabase. Pass --apply to commit.");
    return;
  }

  // Apply to Supabase
  console.log(`\nApplying ${applyQueue.length} validated ${orgName} battle updates to Supabase...`);
  const judgeMap = await ensureJudgesExist(supabase, applyQueue, judges);

  let battlesUpdated = 0;
  let judgmentsInserted = 0;

  for (const d of applyQueue) {
    const updatePayload: Record<string, unknown> = {};
    if (d.nextWinner !== null) updatePayload.winner = d.nextWinner;
    if (d.nextIsPromo !== null) updatePayload.is_promo = d.nextIsPromo;
    if (d.nextIsTryout !== null) updatePayload.is_tryout = d.nextIsTryout;

    if (Object.keys(updatePayload).length > 0) {
      const { error: uErr } = await supabase
        .from("battles")
        .update(updatePayload)
        .eq("id", d.battleId);
      if (uErr) {
        throw new Error(`Failed updating battle ${d.slug}: ${uErr.message}`);
      }
    }

    if (d.judgments.length > 0) {
      if (args.overwrite) {
        const { error: delErr } = await supabase
          .from("battle_judgments")
          .delete()
          .eq("battle_id", d.battleId);
        if (delErr) {
          throw new Error(`Failed clearing judgments for ${d.slug}: ${delErr.message}`);
        }
      }

      const rows = d.judgments.map((j) => {
        const key =
          j.judgeType === "emcee" && j.emceeId
            ? `emcee:${j.emceeId}`
            : `guest:${(j.judgeType === "unknown"
                ? UNKNOWN_JUDGE_GUEST_NAME
                : j.guestName || UNKNOWN_JUDGE_GUEST_NAME
              )
                .trim()
                .toLowerCase()}`;
        const judgeId = judgeMap.get(key);
        if (!judgeId) {
          throw new Error(`Missing judge_id for key "${key}" on ${d.slug}`);
        }
        return {
          battle_id: d.battleId,
          judge_id: judgeId,
          voted_for_team: j.votedForTeam,
          sort_order: j.sortOrder,
        };
      });

      const { error: insErr } = await supabase
        .from("battle_judgments")
        .insert(rows);
      if (insErr) {
        throw new Error(`Failed inserting judgments for ${d.slug}: ${insErr.message}`);
      }
      judgmentsInserted += rows.length;
    }

    battlesUpdated++;
  }

  console.log(
    `\n[APPLIED] Updated ${battlesUpdated} ${orgName} battles and inserted ${judgmentsInserted} battle_judgments rows.`
  );
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
