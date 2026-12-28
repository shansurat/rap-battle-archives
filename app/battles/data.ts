import { gunzipSync, gzipSync } from "node:zlib";
import { unstable_cache } from "next/cache";
import {
  FunctionRegion,
  createClient as createSupabaseClient,
} from "@supabase/supabase-js";
import {
  SUPABASE_PAGE_SIZE,
  fetchBattlesArchiveData,
  formatBattleTitle,
  mapBattlesArchive,
  type MappedBattle,
} from "@/supabase/functions/get-battles/mapper";

export { SUPABASE_PAGE_SIZE, formatBattleTitle };

export const BATTLES_SELECT = `
  id,
  slug,
  name,
  match_format,
  view_count,
  vocal_format,
  primary_language,
  is_promo,
  is_tryout,
  guest_host_name,
  created_at,
  updated_at,
  status,
  battle_youtube_parts(
    part_index,
    timestamp_start,
    timestamp_end,
    part_label,
    youtube_video:youtube_video_id(id, youtube_id, status, published_at, created_at)
  ),
    winner,
    battle_participants(
      id,
      team_side,
      billed_as,
      emcee:emcees(id, stage_name, real_name, slug, images!avatar_id(public_url)),
      organization:representing_organization_id(id, name, slug)
  ),
  battle_judgments(id),
  host:host_id(id, stage_name, slug),
  event:event_id(id, event_name, slug, city, country, venue_name, date, year, logo_id, logo:logo_id(public_url, storage_path), parent_event:parent_event_id(logo:logo_id(public_url)), organization:organization_id(id, name, slug, logo_id, logo:logo_id(public_url, storage_path)), event_organizations(organization_id, is_primary, sort_order, organization:organization_id(id, name, slug, logo_id, logo:logo_id(public_url, storage_path)))),
  tournament_battles(stage, tournament:tournaments(id, name, slug, year, logo_id, logo:logo_id(public_url, storage_path), organization:organization_id(id, name, slug, logo_id, logo:logo_id(public_url, storage_path)))),
  division:division_id(id, name, slug),
  poster:poster_id(public_url)
`;

export async function extractEdgeFunctionError(err: any): Promise<string> {
  if (!err) return "Unknown error";

  const meta: string[] = [];
  const ctx = err.context;
  let detail = "";

  if (ctx) {
    if (typeof ctx.status === "number") {
      meta.push(`status=${ctx.status}`);
    }
    const sbErrorCode =
      typeof ctx.headers?.get === "function"
        ? ctx.headers.get("sb-error-code")
        : null;
    if (sbErrorCode) {
      meta.push(`sb-error-code=${sbErrorCode}`);
    }

    const readable =
      typeof ctx.clone === "function" ? ctx.clone() : ctx;
    if (typeof readable.text === "function") {
      try {
        const text = await readable.text();
        if (text) {
          try {
            const json = JSON.parse(text);
            const parts = [json.error || json.message || text];
            if (json.code) parts.push(`code=${json.code}`);
            detail = parts.join(" ");
          } catch {
            detail = text;
          }
        }
      } catch {
        // Ignore unreadable response stream
      }
    }
  }

  const base = err.message || JSON.stringify(err);
  const metaSuffix = meta.length > 0 ? ` [${meta.join(", ")}]` : "";
  return detail ? `${base}${metaSuffix}: ${detail}` : `${base}${metaSuffix}`;
}

export async function fetchBattlesDirectFallback(
  supabase: any
): Promise<MappedBattle[]> {
  try {
    const dataset = await fetchBattlesArchiveData(supabase);
    return mapBattlesArchive(dataset);
  } catch (e) {
    console.error("Direct fallback failed:", e);
    return [];
  }
}

let inFlightBattlesFetch: Promise<MappedBattle[]> | null = null;

async function fetchBattlesUncached(): Promise<MappedBattle[]> {
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );

  const invokeOptions = {
    method: "POST" as const,
    region: FunctionRegion.ApSoutheast1,
  };

  let battlesRes = await supabase.functions.invoke("get-battles", invokeOptions);

  // Transient retry: If the edge function fails on attempt 1, log full diagnostics and retry once after 1s
  if (battlesRes.error) {
    const firstErrorMsg = await extractEdgeFunctionError(battlesRes.error);
    console.warn(
      "get-battles first invocation failed, retrying in 1s...",
      firstErrorMsg
    );
    await new Promise((r) => setTimeout(r, 1000));
    battlesRes = await supabase.functions.invoke("get-battles", invokeOptions);
  }

  if (battlesRes.error) {
    const errorMsg = await extractEdgeFunctionError(battlesRes.error);
    console.error("get-battles Edge Function Error:", errorMsg);

    // Fallback to direct database query so the site never crashes on edge function downtime
    const fallbackData = await fetchBattlesDirectFallback(supabase);
    if (fallbackData.length > 0) {
      console.warn(
        `Recovered getCachedBattles using direct query fallback (${fallbackData.length} battles)`
      );
      return fallbackData;
    }

    throw new Error(`Edge Function Error: ${errorMsg}`);
  }

  return battlesRes.data || [];
}

export function fetchBattlesSingleFlight(): Promise<MappedBattle[]> {
  if (!inFlightBattlesFetch) {
    inFlightBattlesFetch = fetchBattlesUncached().finally(() => {
      inFlightBattlesFetch = null;
    });
  }
  return inFlightBattlesFetch;
}

const CACHE_SIZE_WARN_BYTES = 1_850_000;

export function encodeBattlesCache(battles: MappedBattle[]): string {
  const compressed = gzipSync(Buffer.from(JSON.stringify(battles), "utf8"), {
    level: 6,
  }).toString("base64");

  if (compressed.length > CACHE_SIZE_WARN_BYTES) {
    console.warn(
      `battles-archive-gz approaching Next.js 2MB unstable_cache limit (${compressed.length} bytes for ${battles.length} battles)`
    );
  }

  return compressed;
}

export function decodeBattlesCache(encoded: string): MappedBattle[] {
  if (!encoded) return [];
  const json = gunzipSync(Buffer.from(encoded, "base64")).toString("utf8");
  return JSON.parse(json) as MappedBattle[];
}

const getCachedBattlesEncoded = unstable_cache(
  async () => {
    const battles = await fetchBattlesSingleFlight();
    return encodeBattlesCache(battles);
  },
  ["battles-archive-gz-v1"],
  { revalidate: 3600, tags: ["battles"] }
);

let lastDecodedCache: { encoded: string; battles: MappedBattle[] } | null = null;

export async function getCachedBattles(): Promise<MappedBattle[]> {
  const encoded = await getCachedBattlesEncoded();
  if (!encoded) return [];

  if (lastDecodedCache && lastDecodedCache.encoded === encoded) {
    return lastDecodedCache.battles.slice();
  }

  const battles = decodeBattlesCache(encoded);
  lastDecodedCache = { encoded, battles };
  return battles.slice();
}

export const getWinLossAccuracy = unstable_cache(
  async () => {
    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );

    let totalJudgedBattles = 0;
    let battlesWithResults = 0;
    let from = 0;
    const missingBattles: string[] = [];

    let totalJudgedBattles1v1 = 0;
    let battlesWithResults1v1 = 0;
    const missingBattles1v1: string[] = [];

    const nowMs = Date.now();

    while (true) {
      const { data, error } = await supabase
        .from("battles")
        .select(
          "id, is_promo, is_tryout, winner, slug, match_format, event:events(date)"
        )
        .eq("status", "published")
        .order("id", { ascending: true })
        .range(from, from + SUPABASE_PAGE_SIZE - 1);

      if (error) {
        throw error;
      }

      if (!data || data.length === 0) break;

      for (const row of data) {
        let isUpcoming = false;
        // The event object might be an array or an object depending on the relationship
        const eventData = Array.isArray(row.event) ? row.event[0] : row.event;
        if (eventData && eventData.date) {
          const dateMs = new Date(eventData.date).getTime();
          if (dateMs > nowMs) {
            isUpcoming = true;
          }
        }

        const isUnjudged =
          row.winner &&
          Array.isArray(row.winner) &&
          row.winner.includes("Unjudged");

        if (!row.is_promo && !row.is_tryout && !isUpcoming && !isUnjudged) {
          const is1v1 = row.match_format === "1v1";
          totalJudgedBattles++;
          if (is1v1) totalJudgedBattles1v1++;

          const hasResult =
            row.winner && Array.isArray(row.winner) && row.winner.length > 0;
          if (hasResult) {
            battlesWithResults++;
            if (is1v1) battlesWithResults1v1++;
          } else if (row.slug) {
            const prettyName = row.slug
              .split("-")
              .map(
                (word: string) => word.charAt(0).toUpperCase() + word.slice(1)
              )
              .join(" ");
            missingBattles.push(prettyName);
            if (is1v1) missingBattles1v1.push(prettyName);
          }
        }
      }

      if (data.length < SUPABASE_PAGE_SIZE) break;

      from += SUPABASE_PAGE_SIZE;
    }

    if (totalJudgedBattles === 0) {
      return {
        percentage: "0.0",
        missingRecords: 0,
        missingBattles: [],
        percentage1v1: "0.0",
        missingRecords1v1: 0,
        missingBattles1v1: [],
      };
    }

    return {
      percentage: ((battlesWithResults / totalJudgedBattles) * 100).toFixed(1),
      missingRecords: totalJudgedBattles - battlesWithResults,
      missingBattles,
      percentage1v1:
        totalJudgedBattles1v1 > 0
          ? ((battlesWithResults1v1 / totalJudgedBattles1v1) * 100).toFixed(1)
          : "0.0",
      missingRecords1v1: totalJudgedBattles1v1 - battlesWithResults1v1,
      missingBattles1v1,
    };
  },
  ["win-loss-accuracy-v1"],
  { revalidate: 3600, tags: ["battles"] }
);

export const getBattlesMetadata = unstable_cache(
  async () => {
    const mappedBattles = await getCachedBattles();

    let minYear = new Date().getFullYear();
    let maxYear = minYear;
    mappedBattles.forEach((b: any) => {
      const y = b.yearInt;
      if (y && !isNaN(y) && y > 1980 && y <= new Date().getFullYear() + 5) {
        if (y < minYear) minYear = y;
        if (y > maxYear) maxYear = y;
      }
    });

    const availableYears = Array.from(
      { length: maxYear - minYear + 1 },
      (_, i) => String(maxYear - i)
    );
    const availableFormats = Array.from(
      new Set(mappedBattles.map((b: any) => b.battleFormat).filter(Boolean))
    ) as string[];
    const availableTypes = Array.from(
      new Set(mappedBattles.map((b: any) => b.battleClass).filter(Boolean))
    ) as string[];
    const availableLeagues = Array.from(
      new Set(
        mappedBattles.flatMap((b: any) =>
          Array.isArray(b.organizationNames) && b.organizationNames.length > 0
            ? b.organizationNames
            : b.organizationName
              ? [b.organizationName]
              : []
        )
      )
    ) as string[];

    availableFormats.sort();
    availableTypes.sort();
    availableLeagues.sort();

    return {
      availableYears,
      availableFormats,
      availableTypes,
      availableLeagues,
    };
  },
  ["battles-metadata-v1"],
  { revalidate: 3600, tags: ["battles"] }
);

export const getFeaturedBattles = unstable_cache(
  async () => {
    const mappedBattles = await getCachedBattles();

    return [...mappedBattles]
      .sort((a, b) => {
        return (b.publishedMs || 0) - (a.publishedMs || 0);
      })
      .slice(0, 6);
  },
  ["battles-featured-v4"],
  { revalidate: 3600, tags: ["battles"] }
);
