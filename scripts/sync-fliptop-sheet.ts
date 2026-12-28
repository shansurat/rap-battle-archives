import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";
import { google } from "googleapis";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  buildEventBackfillPlan,
  buildPhase1SyncPlan,
  parseCsv,
  parseFliptopEventsRows,
  parseFliptopJudgesRows,
  parseFliptopMatchesRows,
  type DbBattleJudgmentRecord,
  type DbBattleParticipantRecord,
  type DbBattleRecord,
  type DbEmceeRecord,
  type DbEventRecord,
  type DbJudgeRecord,
  type EventBackfillItem,
  type JudgmentsWritePlan,
  type Phase1SyncPlan,
} from "../lib/sheets/fliptop-sync";

dotenv.config({ path: path.join(__dirname, "../.env.local") });

const DEFAULT_SPREADSHEET_ID = "1UenynAtkTHv4zcxDKMMjS0-kJeNgNP7irEpT0_y8Zlw";

interface CliArgs {
  source: "csv" | "sheets";
  spreadsheetId: string;
  matchesCsv: string | null;
  judgesCsv: string | null;
  eventsCsv: string | null;
  apply: boolean;
  skipUnknownJudges: boolean;
  includeEvents: boolean;
  syncPromo: boolean;
  overwriteConflicts: boolean;
  overwriteJudgments: boolean;
  onlyMatchIds: Set<string> | null;
  limit: number | null;
  reportOut: string | null;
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

  const sourceRaw = (getVal("--source") || "csv").toLowerCase();
  if (sourceRaw !== "csv" && sourceRaw !== "sheets") {
    throw new Error(`Invalid --source "${sourceRaw}". Use "csv" or "sheets".`);
  }

  const limitStr = getVal("--limit");
  const limit = limitStr ? Number.parseInt(limitStr, 10) : null;
  if (limitStr && (limit === null || Number.isNaN(limit) || limit <= 0)) {
    throw new Error(`Invalid --limit "${limitStr}". Must be a positive integer.`);
  }

  const onlyMatchIdsRaw = getVal("--only-match-ids");
  const onlyMatchIds = onlyMatchIdsRaw
    ? new Set(
        onlyMatchIdsRaw
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      )
    : null;

  return {
    source: sourceRaw,
    spreadsheetId: getVal("--spreadsheet-id") || DEFAULT_SPREADSHEET_ID,
    matchesCsv: getVal("--matches-csv"),
    judgesCsv: getVal("--judges-csv"),
    eventsCsv: getVal("--events-csv"),
    apply: hasFlag("--apply"),
    skipUnknownJudges: hasFlag("--skip-unknown-judges"),
    includeEvents: hasFlag("--include-events"),
    syncPromo: hasFlag("--sync-promo"),
    overwriteConflicts: hasFlag("--overwrite-conflicts"),
    overwriteJudgments: hasFlag("--overwrite-judgments"),
    onlyMatchIds,
    limit,
    reportOut: getVal("--report-out"),
  };
}

async function loadRowsFromSheets(
  spreadsheetId: string,
  includeEvents: boolean
): Promise<{
  matchesRows: string[][];
  judgesRows: string[][];
  eventsRows: string[][];
}> {
  const envCreds = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  const auth = envCreds
    ? new google.auth.GoogleAuth({
        credentials: JSON.parse(envCreds) as Record<string, unknown>,
        scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
      })
    : new google.auth.GoogleAuth({
        keyFile: path.join(__dirname, "google-service-account.json"),
        scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
      });

  const sheets = google.sheets({ version: "v4", auth });

  const ranges = ["'01_Matches'!A1:BL2500", "'Judges'!A1:Z200"];
  if (includeEvents) ranges.push("'03_Events'!A1:K500");

  const res = await sheets.spreadsheets.values.batchGet({
    spreadsheetId,
    ranges,
  });

  const valueRanges = res.data.valueRanges || [];
  const toMatrix = (vr: (typeof valueRanges)[number] | undefined): string[][] =>
    (vr?.values || []).map((row) => row.map((cell) => String(cell ?? "")));

  return {
    matchesRows: toMatrix(valueRanges[0]),
    judgesRows: toMatrix(valueRanges[1]),
    eventsRows: includeEvents ? toMatrix(valueRanges[2]) : [],
  };
}

function loadRowsFromCsv(args: CliArgs): {
  matchesRows: string[][];
  judgesRows: string[][];
  eventsRows: string[][];
} {
  if (!args.matchesCsv) {
    throw new Error(
      "Missing --matches-csv=<path> when using --source=csv."
    );
  }
  const matchesRows = parseCsv(fs.readFileSync(args.matchesCsv, "utf-8"));
  const judgesRows =
    args.judgesCsv && fs.existsSync(args.judgesCsv)
      ? parseCsv(fs.readFileSync(args.judgesCsv, "utf-8"))
      : [];
  const eventsRows =
    args.includeEvents && args.eventsCsv && fs.existsSync(args.eventsCsv)
      ? parseCsv(fs.readFileSync(args.eventsCsv, "utf-8"))
      : [];

  return { matchesRows, judgesRows, eventsRows };
}

async function fetchAllPaginated<T>(
  fetchPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const all: T[] = [];
  const pageSize = 1000;
  let page = 0;

  while (true) {
    const from = page * pageSize;
    const to = from + pageSize - 1;
    const { data, error } = await fetchPage(from, to);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    all.push(...data);
    if (data.length < pageSize) break;
    page += 1;
  }

  return all;
}

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

interface RawBattleQueryRow {
  id: string;
  slug: string;
  name: string | null;
  match_format: string | null;
  is_promo: boolean | null;
  is_tryout: boolean | null;
  winner: string[] | string | null;
  event_id: string | null;
  event:
    | { event_name: string | null; date: string | null }
    | Array<{ event_name: string | null; date: string | null }>
    | null;
  battle_youtube_parts:
    | Array<{
        youtube_video:
          | { youtube_id: string | null }
          | Array<{ youtube_id: string | null }>
          | null;
      }>
    | null;
  battle_participants:
    | Array<{
        id: string;
        team_side: string;
        emcee_id: string | null;
        billed_as: string | null;
        guest_name: string | null;
        is_unofficial: boolean | null;
        emcee:
          | { stage_name: string | null; aliases: string[] | null }
          | Array<{ stage_name: string | null; aliases: string[] | null }>
          | null;
      }>
    | null;
  battle_judgments:
    | Array<{
        id: string;
        judge_id: string;
        voted_for_team: string;
        sort_order: number | null;
        judge:
          | { emcee_id: string | null; guest_name: string | null }
          | Array<{ emcee_id: string | null; guest_name: string | null }>
          | null;
      }>
    | null;
}

async function loadDatabaseState(
  supabase: SupabaseClient,
  includeEvents: boolean
): Promise<{
  dbBattles: DbBattleRecord[];
  dbEmcees: DbEmceeRecord[];
  dbJudges: DbJudgeRecord[];
  dbEvents: DbEventRecord[];
}> {
  const [rawBattles, dbEmcees, dbJudges, dbEvents] = await Promise.all([
    fetchAllPaginated<RawBattleQueryRow>((from, to) =>
      supabase
        .from("battles")
        .select(
          `
          id,
          slug,
          name,
          match_format,
          is_promo,
          is_tryout,
          winner,
          event_id,
          event:event_id(event_name, date),
          battle_youtube_parts(
            youtube_video:youtube_video_id(youtube_id)
          ),
          battle_participants(
            id,
            team_side,
            emcee_id,
            billed_as,
            guest_name,
            is_unofficial,
            emcee:emcee_id(stage_name, aliases)
          ),
          battle_judgments(
            id,
            judge_id,
            voted_for_team,
            sort_order,
            judge:judge_id(emcee_id, guest_name)
          )
        `
        )
        .range(from, to)
    ),
    fetchAllPaginated<DbEmceeRecord>((from, to) =>
      supabase.from("emcees").select("id, stage_name, aliases").range(from, to)
    ),
    fetchAllPaginated<DbJudgeRecord>((from, to) =>
      supabase.from("judges").select("id, emcee_id, guest_name").range(from, to)
    ),
    includeEvents
      ? fetchAllPaginated<DbEventRecord>((from, to) =>
          supabase
            .from("events")
            .select("id, event_name, date, venue_name, city")
            .range(from, to)
        )
      : Promise.resolve<DbEventRecord[]>([]),
  ]);

  const dbBattles: DbBattleRecord[] = rawBattles.map((row) => {
    const ev = unwrapSingle(row.event);
    const youtubeIds = (row.battle_youtube_parts || [])
      .map((part) => unwrapSingle(part.youtube_video)?.youtube_id || "")
      .filter(Boolean);

    const participants: DbBattleParticipantRecord[] = (
      row.battle_participants || []
    ).map((p) => {
      const em = unwrapSingle(p.emcee);
      return {
        id: p.id,
        team_side: p.team_side,
        emcee_id: p.emcee_id,
        billed_as: p.billed_as,
        guest_name: p.guest_name,
        is_unofficial: p.is_unofficial,
        emcee_stage_name: em?.stage_name ?? null,
        emcee_aliases: em?.aliases ?? null,
      };
    });

    const judgments: DbBattleJudgmentRecord[] = (row.battle_judgments || []).map(
      (j) => {
        const judge = unwrapSingle(j.judge);
        return {
          id: j.id,
          judge_id: j.judge_id,
          voted_for_team: j.voted_for_team,
          sort_order: j.sort_order,
          judge_emcee_id: judge?.emcee_id ?? null,
          judge_guest_name: judge?.guest_name ?? null,
        };
      }
    );

    const winnerArr = Array.isArray(row.winner)
      ? row.winner
      : row.winner
        ? [row.winner]
        : null;

    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      match_format: row.match_format,
      is_promo: row.is_promo,
      is_tryout: row.is_tryout,
      winner: winnerArr,
      event_id: row.event_id,
      event_name: ev?.event_name ?? null,
      event_date: ev?.date ?? null,
      youtube_ids: youtubeIds,
      participants,
      judgments,
    };
  });

  return { dbBattles, dbEmcees, dbJudges, dbEvents };
}

async function ensureJudgesExist(
  supabase: SupabaseClient,
  writes: JudgmentsWritePlan[]
): Promise<Map<string, string>> {
  const neededEmceeIds = new Set<string>();
  const neededGuestNames = new Map<string, string>(); // lower -> canonical

  for (const w of writes) {
    for (const j of w.judgments) {
      if (j.judge_type === "emcee" && j.emcee_id) {
        neededEmceeIds.add(j.emcee_id);
      } else {
        const guestName =
          j.judge_type === "unknown"
            ? "Unknown"
            : j.judge_type === "crowd"
              ? "Crowd"
              : (j.guest_name || "").trim();
        if (guestName) {
          neededGuestNames.set(guestName.toLowerCase(), guestName);
        }
      }
    }
  }

  const judgeMap = new Map<string, string>();
  const allJudges = await fetchAllPaginated<DbJudgeRecord>((from, to) =>
    supabase.from("judges").select("id, emcee_id, guest_name").range(from, to)
  );

  for (const row of allJudges) {
    if (row.emcee_id) judgeMap.set(`emcee:${row.emcee_id}`, row.id);
    if (row.guest_name) {
      judgeMap.set(`guest:${row.guest_name.trim().toLowerCase()}`, row.id);
    }
  }

  const missingRows: Array<{ emcee_id?: string; guest_name?: string }> = [];
  for (const emceeId of neededEmceeIds) {
    if (!judgeMap.has(`emcee:${emceeId}`)) {
      missingRows.push({ emcee_id: emceeId });
    }
  }
  for (const [lower, canonical] of neededGuestNames.entries()) {
    if (!judgeMap.has(`guest:${lower}`)) {
      missingRows.push({ guest_name: canonical });
    }
  }

  if (missingRows.length > 0) {
    const chunkSize = 100;
    for (let i = 0; i < missingRows.length; i += chunkSize) {
      const chunk = missingRows.slice(i, i + chunkSize);
      const { data, error } = await supabase
        .from("judges")
        .insert(chunk)
        .select("id, emcee_id, guest_name");
      if (error) {
        throw new Error(`Failed creating missing judges: ${error.message}`);
      }
      for (const row of (data || []) as DbJudgeRecord[]) {
        if (row.emcee_id) judgeMap.set(`emcee:${row.emcee_id}`, row.id);
        if (row.guest_name) {
          judgeMap.set(`guest:${row.guest_name.trim().toLowerCase()}`, row.id);
        }
      }
    }
  }

  return judgeMap;
}

async function applyPhase1Plan(
  supabase: SupabaseClient,
  plan: Phase1SyncPlan,
  eventBackfills: EventBackfillItem[],
  args: CliArgs
) {
  const limit = args.limit ?? Infinity;

  const winnerQueue = plan.winnerUpdates.slice(0, limit);
  const judgmentsQueue = plan.judgmentsWrites.slice(0, limit);
  const promoQueue = args.syncPromo ? plan.promoSuggestions.slice(0, limit) : [];
  const eventsQueue = args.includeEvents ? eventBackfills.slice(0, limit) : [];

  console.log("\nApplying Phase 1 changes to Supabase...");

  // 1. Ensure judge records exist
  const judgeMap = await ensureJudgesExist(supabase, judgmentsQueue);

  // 2. Update battles.winner
  let winnersApplied = 0;
  for (const item of winnerQueue) {
    const { error } = await supabase
      .from("battles")
      .update({ winner: item.nextWinner })
      .eq("id", item.battleId);
    if (error) {
      throw new Error(
        `Failed updating winner for ${item.battleSlug}: ${error.message}`
      );
    }
    winnersApplied += 1;
  }

  // 3. Optional promo flags
  let promosApplied = 0;
  for (const item of promoQueue) {
    const { error } = await supabase
      .from("battles")
      .update({ is_promo: true })
      .eq("id", item.battleId);
    if (error) {
      throw new Error(
        `Failed marking promo for ${item.battleSlug}: ${error.message}`
      );
    }
    promosApplied += 1;
  }

  // 4. Insert / upgrade battle_judgments
  let judgmentsInsertedBattles = 0;
  let judgmentsUpgradedBattles = 0;
  let totalJudgmentRowsInserted = 0;

  for (const item of judgmentsQueue) {
    if (item.action === "upgrade_unknown_judges") {
      const { error: delErr } = await supabase
        .from("battle_judgments")
        .delete()
        .eq("battle_id", item.battleId);
      if (delErr) {
        throw new Error(
          `Failed clearing placeholder judgments for ${item.battleSlug}: ${delErr.message}`
        );
      }
    }

    const payload = item.judgments
      .map((j) => {
        const key =
          j.judge_type === "emcee"
            ? `emcee:${j.emcee_id}`
            : `guest:${(j.judge_type === "unknown"
                ? "Unknown"
                : j.judge_type === "crowd"
                  ? "Crowd"
                  : j.guest_name || ""
              )
                .trim()
                .toLowerCase()}`;
        const judgeId = judgeMap.get(key);
        if (!judgeId) {
          throw new Error(
            `Missing judge_id for key "${key}" on battle ${item.battleSlug}`
          );
        }
        return {
          battle_id: item.battleId,
          judge_id: judgeId,
          voted_for_team: j.voted_for_team,
          sort_order: j.sort_order,
        };
      });

    if (payload.length > 0) {
      const { error: insErr } = await supabase
        .from("battle_judgments")
        .insert(payload);
      if (insErr) {
        throw new Error(
          `Failed inserting judgments for ${item.battleSlug}: ${insErr.message}`
        );
      }
      totalJudgmentRowsInserted += payload.length;
      if (item.action === "upgrade_unknown_judges") {
        judgmentsUpgradedBattles += 1;
      } else {
        judgmentsInsertedBattles += 1;
      }
    }
  }

  // 5. Optional 03_Events backfill
  let eventsUpdated = 0;
  for (const ev of eventsQueue) {
    const { error } = await supabase
      .from("events")
      .update(ev.updates)
      .eq("id", ev.eventId);
    if (error) {
      throw new Error(
        `Failed updating event "${ev.eventName}": ${error.message}`
      );
    }
    eventsUpdated += 1;
  }

  console.log("Apply complete:");
  console.log(`  battles.winner updated:         ${winnersApplied}`);
  console.log(`  battles.is_promo updated:       ${promosApplied}`);
  console.log(`  battles w/ judgments inserted:  ${judgmentsInsertedBattles}`);
  console.log(`  battles w/ Unknown upgraded:    ${judgmentsUpgradedBattles}`);
  console.log(`  total judgment rows written:    ${totalJudgmentRowsInserted}`);
  if (args.includeEvents) {
    console.log(`  events backfilled:              ${eventsUpdated}`);
  }
}

function printSummary(
  plan: Phase1SyncPlan,
  eventBackfills: EventBackfillItem[],
  args: CliArgs
) {
  const s = plan.stats;
  console.log("\n=== FlipTop Sheet Phase 1 Sync Summary ===");
  console.log(`Mode:                             ${args.apply ? "APPLY" : "DRY RUN (no writes)"}`);
  console.log(`Total 01_Matches rows parsed:     ${s.totalSheetRows}`);
  console.log(`Matched DB battles:               ${s.matchedBattles}`);
  console.log(`  - via YouTube ID:               ${s.matchedByYoutubeId}`);
  console.log(`  - via YouTube disambiguated:    ${s.matchedByYoutubeDisambiguated}`);
  console.log(`  - via Event + Participants:     ${s.matchedByEventAndParticipants}`);
  console.log(`Unmatched sheet rows:             ${s.unmatchedBattles}`);
  console.log(`Side mapping issues (held out):   ${s.sideMappingIssues}`);
  console.log("--- Winners ---");
  console.log(`  Ready to fill battles.winner:   ${s.winnerUpdates}`);
  console.log(`  Already matching in DB:         ${s.winnerUnchanged}`);
  console.log(`  Winner conflicts (skipped):     ${s.winnerConflicts}`);
  console.log(`  [PROMO] suggestions (opt-in):   ${s.promoSuggestions}`);
  console.log("--- Judgments ---");
  console.log(`  Insert named judgments:         ${s.judgmentsInsertNamed}`);
  console.log(`  Insert Unknown-only judgments:  ${s.judgmentsInsertUnknownOnly}`);
  console.log(`  Upgrade Unknown -> named:       ${s.judgmentsUpgradeUnknownToNamed}`);
  console.log(`  Already matching in DB:         ${s.judgmentsUnchanged}`);
  console.log(`  Existing tally diffs (kept):    ${s.judgmentsTallyDiffs}`);
  console.log(`  Held out (unresolved judge):    ${s.judgmentsHeldOutUnresolved}`);
  console.log(`  Distinct unmatched judge names: ${s.distinctUnmatchedJudges}`);
  console.log(`  Split-tie votes skipped:        ${s.totalTieJudgeVotesSkipped}`);
  console.log(`  Placeholder markers skipped:    ${s.totalPlaceholderJudgesSkipped}`);
  if (args.includeEvents) {
    console.log(`--- Events (03_Events) ---`);
    console.log(`  Events w/ empty fields to fill: ${eventBackfills.length}`);
  }

  if (plan.unmatchedJudges.length > 0) {
    console.log("\nTop unmatched judge names (add to SHEET_EMCEE_ALIASES if emcees):");
    for (const u of plan.unmatchedJudges.slice(0, 25)) {
      console.log(
        `  - ${u.rawName} (${u.occurrences}x) e.g. ${u.sampleBattles.slice(0, 2).join(", ")}`
      );
    }
  }

  if (plan.winnerConflicts.length > 0) {
    console.log("\nSample winner conflicts (DB kept untouched):");
    for (const c of plan.winnerConflicts.slice(0, 10)) {
      console.log(
        `  - ${c.sheetMatchId} ${c.battleSlug}: DB=${JSON.stringify(c.currentWinner)} vs Sheet=${JSON.stringify(c.sheetWinner)} (${c.sheetWinnerLabel})`
      );
    }
  }

  if (plan.sideMappingIssues.length > 0) {
    console.log("\nSample side mapping issues (held out):");
    for (const issue of plan.sideMappingIssues.slice(0, 10)) {
      console.log(
        `  - ${issue.sheetMatchId} ${issue.battleSlug} (${issue.matchupSummary}): ${issue.reason}`
      );
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
    );
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { matchesRows, judgesRows, eventsRows } =
    args.source === "sheets"
      ? await loadRowsFromSheets(args.spreadsheetId, args.includeEvents)
      : loadRowsFromCsv(args);

  const parsedSheetMatches = parseFliptopMatchesRows(matchesRows);
  const sheetMatches = args.onlyMatchIds
    ? parsedSheetMatches.filter((m) =>
        args.onlyMatchIds!.has(m.sheetMatchId.trim().toLowerCase())
      )
    : parsedSheetMatches;
  const verifiedGuestJudges = parseFliptopJudgesRows(judgesRows);
  const sheetEvents = args.includeEvents
    ? parseFliptopEventsRows(eventsRows)
    : [];

  const { dbBattles, dbEmcees, dbJudges, dbEvents } = await loadDatabaseState(
    supabase,
    args.includeEvents
  );

  const plan = buildPhase1SyncPlan({
    sheetMatches,
    dbBattles,
    dbEmcees,
    dbJudges,
    verifiedGuestJudges,
    options: {
      skipUnknownJudges: args.skipUnknownJudges,
      overwriteConflicts: args.overwriteConflicts,
      overwriteJudgments: args.overwriteJudgments,
      syncPromo: args.syncPromo,
    },
  });

  const eventBackfills = args.includeEvents
    ? buildEventBackfillPlan(sheetEvents, dbEvents)
    : [];

  printSummary(plan, eventBackfills, args);

  if (args.reportOut) {
    fs.writeFileSync(
      args.reportOut,
      JSON.stringify({ stats: plan.stats, plan, eventBackfills }, null, 2),
      "utf-8"
    );
    console.log(`\nDetailed report written to: ${args.reportOut}`);
  }

  if (args.apply) {
    await applyPhase1Plan(supabase, plan, eventBackfills, args);
  }
}

main().catch((err) => {
  console.error("Sync failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
