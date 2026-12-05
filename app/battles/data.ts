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
  event:event_id(id, event_name, slug, city, country, venue_name, date, year, logo_id, logo:logo_id(public_url, storage_path), parent_event:parent_event_id(logo:logo_id(public_url)), organization:organization_id(id, name, slug, logo_id, logo:logo_id(public_url, storage_path)), event_organizations(organization_id, is_primary, sort_order, organization:organization_id(id, name, slug, logo_id, logo:logo_id(public_url, storage_path)))),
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

async function extractEdgeFunctionError(err: any): Promise<string> {
  if (!err) return "Unknown error";
  let detail = "";
  if (err.context && typeof err.context.text === "function") {
    try {
      const text = await err.context.text();
      if (text) {
        try {
          const json = JSON.parse(text);
          detail = json.error || json.message || text;
        } catch {
          detail = text;
        }
      }
    } catch {}
  }
  return detail ? `${err.message || "Error"}: ${detail}` : (err.message || JSON.stringify(err));
}

async function fetchBattlesDirectFallback(supabase: any) {
  try {
    const { count } = await supabase
      .from("battles")
      .select("id", { count: "exact", head: true })
      .eq("status", "published");

    if (!count) return [];

    const pages = Math.ceil(count / SUPABASE_PAGE_SIZE);
    const promises = [];
    for (let i = 0; i < pages; i++) {
      promises.push(
        supabase
          .from("battles")
          .select(`
            id,
            slug,
            name,
            match_format,
            vocal_format,
            primary_language,
            is_promo,
            is_tryout,
            guest_host_name,
            event_id,
            winner,
            status,
            event:events(id, event_name, slug, date, year, poster:poster_id(public_url), organization:organization_id(id, name, slug, logo:logo_id(public_url)), event_organizations(organization_id, is_primary, sort_order, organization:organization_id(id, name, slug, logo:logo_id(public_url)))),
            host:host_id(id, stage_name, slug),
            division:division_id(id, name, slug),
            poster:poster_id(public_url),
            cover_image:cover_image_id(public_url),
            battle_youtube_parts(
              part_index,
              timestamp_start,
              timestamp_end,
              part_label,
              youtube_video:youtube_video_id(id, youtube_id, status, published_at, created_at, view_count)
            ),
            battle_participants(
              team_side,
              billed_as,
              guest_name,
              is_unofficial,
              emcee:emcees(id, stage_name, slug, images!avatar_id(public_url)),
              organization:representing_organization_id(id, name, slug)
            ),
            tournament_battles(
              stage,
              tournament:tournaments(id, name, slug, year, logo:logo_id(public_url), organization:organization_id(id, name, slug, logo:logo_id(public_url)))
            )
          `)
          .eq("status", "published")
          .range(i * SUPABASE_PAGE_SIZE, (i + 1) * SUPABASE_PAGE_SIZE - 1)
      );
    }

    const results = await Promise.all(promises);
    const rawBattles = results.flatMap((r: any) => r.data || []);

    return rawBattles.map((row: any) => {
      const event = Array.isArray(row.event) ? row.event[0] : row.event;
      const host = Array.isArray(row.host) ? row.host[0] : row.host;
      const tournamentBattle = Array.isArray(row.tournament_battles) ? row.tournament_battles[0] : row.tournament_battles;
      const tournament = Array.isArray(tournamentBattle?.tournament) ? tournamentBattle.tournament[0] : tournamentBattle?.tournament;

      const rawEventOrgs = Array.isArray(event?.event_organizations)
        ? [...event.event_organizations].sort((a: any, b: any) => {
            const primaryDiff = (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0);
            if (primaryDiff !== 0) return primaryDiff;
            return (a.sort_order ?? 0) - (b.sort_order ?? 0);
          })
        : [];
      const seenOrgIds = new Set<string>();
      const organizers: Array<{ id: string; name: string; slug: string | null; logo: string | null; isPrimary: boolean }> = [];
      for (const eo of rawEventOrgs) {
        const eoOrg = Array.isArray(eo.organization) ? eo.organization[0] : eo.organization;
        const eoLogo = Array.isArray(eoOrg?.logo) ? eoOrg.logo[0] : eoOrg?.logo;
        const orgId = eoOrg?.id || eo.organization_id;
        if (!orgId || !eoOrg?.name || seenOrgIds.has(orgId)) continue;
        seenOrgIds.add(orgId);
        organizers.push({
          id: orgId,
          name: eoOrg.name,
          slug: eoOrg.slug || null,
          logo: eoLogo?.public_url || null,
          isPrimary: Boolean(eo.is_primary),
        });
      }
      const fallbackOrgRaw = event?.organization || tournament?.organization || null;
      const fallbackOrg = Array.isArray(fallbackOrgRaw) ? fallbackOrgRaw[0] : fallbackOrgRaw;
      if (organizers.length === 0 && fallbackOrg?.id && fallbackOrg?.name) {
        const fallbackLogo = Array.isArray(fallbackOrg.logo) ? fallbackOrg.logo[0] : fallbackOrg.logo;
        organizers.push({
          id: fallbackOrg.id,
          name: fallbackOrg.name,
          slug: fallbackOrg.slug || null,
          logo: fallbackLogo?.public_url || null,
          isPrimary: true,
        });
      }
      const org = fallbackOrg || null;

      const videoParts = Array.isArray(row.battle_youtube_parts)
        ? [...row.battle_youtube_parts].sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0))
        : [];
      const primaryVideo = videoParts[0]?.youtube_video ? (Array.isArray(videoParts[0].youtube_video) ? videoParts[0].youtube_video[0] : videoParts[0].youtube_video) : null;
      const youtubeId = primaryVideo?.youtube_id || null;

      let totalViews = 0;
      for (const part of videoParts) {
        const vid = Array.isArray(part.youtube_video) ? part.youtube_video[0] : part.youtube_video;
        if (vid?.view_count) totalViews += Number(vid.view_count) || 0;
      }

      const poster = Array.isArray(row.poster) ? row.poster[0] : row.poster;
      const eventPoster = Array.isArray(event?.poster) ? event.poster[0] : event?.poster;
      const coverImage = Array.isArray(row.cover_image) ? row.cover_image[0] : row.cover_image;
      const fallbackPosterUrl = poster?.public_url || eventPoster?.public_url || null;
      const thumbnailUrl = youtubeId
        ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
        : (coverImage?.public_url || fallbackPosterUrl);

      const participants = Array.isArray(row.battle_participants) ? row.battle_participants : [];
      const mappedParticipants = participants.map((p: any) => {
        const emcee = Array.isArray(p.emcee) ? p.emcee[0] : p.emcee;
        const avatarImg = Array.isArray(emcee?.images) ? emcee.images[0] : emcee?.images;
        return {
          teamSide: p.team_side || null,
          billedAs: p.billed_as || null,
          isWinner: Array.isArray(row.winner) ? row.winner.includes(p.team_side) : false,
          isDraw: Array.isArray(row.winner) ? row.winner.includes("Draw") : false,
          emceeName: emcee?.stage_name || p.guest_name || null,
          emceeSlug: emcee?.slug || null,
          emceeAvatar: avatarImg?.public_url || null,
          isGuest: !p.emcee_id,
        };
      });

      const title = row.name || formatBattleTitle(row.slug);
      const safeEventDate = event?.date ? String(event.date).replace(" ", "T") : null;
      const dateMs = safeEventDate ? new Date(safeEventDate).getTime() : 0;

      return {
        id: row.id,
        slug: row.slug,
        title,
        battleFormat: row.match_format || "1v1",
        viewCount: totalViews,
        battleClass: tournament ? "tournament" : (row.is_tryout ? "tryout" : (row.is_promo ? "promo" : "judged")),
        eventName: event?.event_name || null,
        eventDate: safeEventDate,
        organizationName: organizers[0]?.name || org?.name || null,
        organizationLogo: organizers[0]?.logo || org?.logo?.public_url || null,
        organizationNames: organizers.map((o) => o.name),
        organizations: organizers,
        youtubeId,
        thumbnailUrl,
        posterUrl: fallbackPosterUrl,
        coverImageUrl: coverImage?.public_url || null,
        isPoster: !youtubeId && Boolean(fallbackPosterUrl && !coverImage),
        participants: mappedParticipants,
        searchIndex: `${title} ${row.slug} ${event?.event_name || ""} ${organizers.map((o) => o.name).join(" ")}`.toLowerCase(),
        dateMs,
        yearInt: event?.year || (safeEventDate ? new Date(safeEventDate).getFullYear() : new Date().getFullYear()),
      };
    });
  } catch (e) {
    console.error("Direct fallback failed:", e);
    return [];
  }
}

export const getCachedBattles = unstable_cache(
  async () => {
    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );

    let battlesRes = await supabase.functions.invoke("get-battles", { method: 'POST' });

    // Cold-start retry: If the edge function times out or hits a transient error, retry once after 1s
    if (battlesRes.error) {
      console.warn("get-battles first invocation failed, retrying in 1s...", battlesRes.error.message);
      await new Promise((r) => setTimeout(r, 1000));
      battlesRes = await supabase.functions.invoke("get-battles", { method: 'POST' });
    }

    if (battlesRes.error) {
      const errorMsg = await extractEdgeFunctionError(battlesRes.error);
      console.error("get-battles Edge Function Error:", errorMsg);

      // Fallback to direct database query so the site never crashes on edge function cold-starts/downtime
      const fallbackData = await fetchBattlesDirectFallback(supabase);
      if (fallbackData.length > 0) {
        console.warn(`Recovered getCachedBattles using direct query fallback (${fallbackData.length} battles)`);
        return fallbackData;
      }

      throw new Error(`Edge Function Error: ${errorMsg}`);
    }

    return battlesRes.data || [];
  },
  ["battles-archive-list-v16"],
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
