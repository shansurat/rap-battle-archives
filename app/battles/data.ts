import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_PAGE_SIZE = 1000;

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
  event:event_id(id, event_name, slug, city, country, venue_name, date, year, logo_id, logo:logo_id(public_url, storage_path), parent_event:parent_event_id(logo:logo_id(public_url)), organization:organization_id(id, name, slug, logo_id, logo:logo_id(public_url, storage_path))),
  tournament_battles(stage, tournament:tournaments(id, name, slug, year, logo_id, logo:logo_id(public_url, storage_path), organization:organization_id(id, name, slug, logo_id, logo:logo_id(public_url, storage_path)))),
  division:division_id(id, name, slug),
  poster:poster_id(public_url)
`;

export function formatBattleTitle(slug: string | null) {
  if (!slug) return "Untitled Battle";
  try {
    return String(slug)
      .split("-")
      .map((word) => {
        if (!word) return "";
        if (word.toLowerCase() === "vs") return "vs";
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(" ");
  } catch {
    return "Untitled Battle";
  }
}

export const getCachedBattles = unstable_cache(
  async () => {
    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );

    const battlesRes = await supabase.functions.invoke("get-battles", { method: 'POST' });

    if (battlesRes.error) {
      throw new Error(`Edge Function Error: ${battlesRes.error.message || JSON.stringify(battlesRes.error)}`);
    }

    return battlesRes.data || [];
  },
  ["battles-archive-list-v15"],
  { revalidate: 3600, tags: ["battles"] }
);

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
        .select("id, is_promo, is_tryout, winner, slug, match_format, event:events(date)")
        .eq("status", "published")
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

        const isUnjudged = row.winner && Array.isArray(row.winner) && row.winner.includes('Unjudged');

        if (!row.is_promo && !row.is_tryout && !isUpcoming && !isUnjudged) {
          const is1v1 = row.match_format === '1v1';
          totalJudgedBattles++;
          if (is1v1) totalJudgedBattles1v1++;

          const hasResult = row.winner && Array.isArray(row.winner) && row.winner.length > 0;
          if (hasResult) {
            battlesWithResults++;
            if (is1v1) battlesWithResults1v1++;
          } else if (row.slug) {
            const prettyName = row.slug.split('-').map((word: string) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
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
        percentage: "0.0", missingRecords: 0, missingBattles: [],
        percentage1v1: "0.0", missingRecords1v1: 0, missingBattles1v1: []
      };
    }
    
    return {
      percentage: ((battlesWithResults / totalJudgedBattles) * 100).toFixed(1),
      missingRecords: totalJudgedBattles - battlesWithResults,
      missingBattles,
      percentage1v1: totalJudgedBattles1v1 > 0 ? ((battlesWithResults1v1 / totalJudgedBattles1v1) * 100).toFixed(1) : "0.0",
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
    
    const availableYears = Array.from({ length: maxYear - minYear + 1 }, (_, i) => String(maxYear - i));
    const availableFormats = Array.from(new Set(mappedBattles.map((b: any) => b.battleFormat).filter(Boolean))) as string[];
    const availableTypes = Array.from(new Set(mappedBattles.map((b: any) => b.battleClass).filter(Boolean))) as string[];
    const availableLeagues = Array.from(new Set(mappedBattles.map((b: any) => b.organizationName).filter(Boolean))) as string[];

    availableFormats.sort();
    availableTypes.sort();
    availableLeagues.sort();

    return {
      availableYears,
      availableFormats,
      availableTypes,
      availableLeagues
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
      .slice(0, 5);
  },
  ["battles-featured-v2"],
  { revalidate: 3600, tags: ["battles"] }
);
