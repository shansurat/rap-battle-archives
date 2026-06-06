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
  primary_language,
  match_type,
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
  battle_participants(
    team_side,
    billed_as,
    is_winner,
    emcee:emcee_id(id, stage_name, slug),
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

    // Supabase caps results at 1,000 rows by default.
    // First, get the exact count of published battles.
    const { count, error: countError } = await supabase
      .from("battles")
      .select("*", { count: "exact", head: true })
      .eq("status", "published");

    if (countError) {
      throw countError;
    }

    if (count === null || count === 0) {
      return [];
    }

    const pages = Math.ceil(count / SUPABASE_PAGE_SIZE);
    const promises = [];

    for (let i = 0; i < pages; i++) {
      promises.push(
        supabase
          .from("battles")
          .select(BATTLES_SELECT)
          .eq("status", "published")
          .range(i * SUPABASE_PAGE_SIZE, (i + 1) * SUPABASE_PAGE_SIZE - 1)
      );
    }

    const results = await Promise.all(promises);
    
    // Check for errors in any of the parallel requests
    for (const res of results) {
      if (res.error) throw res.error;
    }

    const allData = results.flatMap((res) => res.data || []);

    return allData.map((row: any) => {
      const host = Array.isArray(row.host) ? row.host[0] : row.host;
      const event = Array.isArray(row.event) ? row.event[0] : row.event;
      
      const tournamentBattlesRow = Array.isArray(row.tournament_battles) ? row.tournament_battles[0] : row.tournament_battles;
      const tournament = tournamentBattlesRow?.tournament;
      const tournamentStage = tournamentBattlesRow?.stage || null;
      
      const division = row.division && Array.isArray(row.division) ? row.division[0] : row.division;

      const org = (event?.organization && (Array.isArray(event.organization) ? event.organization[0] : event.organization)) ||
        (tournament?.organization && (Array.isArray(tournament.organization) ? tournament.organization[0] : tournament.organization));

      const participants = row.battle_participants && Array.isArray(row.battle_participants) ? row.battle_participants : [];
      const battleTitle = row.name || (row.slug ? formatBattleTitle(row.slug) : "Untitled Battle");
      const videoParts = Array.isArray(row.battle_youtube_parts)
        ? [...row.battle_youtube_parts].sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0))
        : [];
      const primaryPart = videoParts[0] || null;
      const primaryVideo = primaryPart?.youtube_video ? (Array.isArray(primaryPart.youtube_video) ? primaryPart.youtube_video[0] : primaryPart.youtube_video) : null;
      const youtubeId = primaryVideo?.youtube_id || (Array.isArray(row.youtube_videos) && row.youtube_videos.length > 0 ? row.youtube_videos[0].youtube_id : null);
      const poster = Array.isArray(row.poster) ? row.poster[0] : row.poster;
      const isPoster = !youtubeId && !!poster?.public_url;
      const thumbnailUrl = youtubeId ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` : (poster?.public_url || null);
      const youtubePublishedAt = primaryVideo?.published_at || (Array.isArray(row.youtube_videos) && row.youtube_videos.length > 0 ? row.youtube_videos[0].published_at : null);
      const safeEventDate = event?.date ? (typeof event.date === 'string' ? event.date.replace(" ", "T") : event.date) : null;
      const safeYoutubeDate = youtubePublishedAt ? (typeof youtubePublishedAt === 'string' ? youtubePublishedAt.replace(" ", "T") : youtubePublishedAt) : null;
      
      const mappedParticipants = participants.map((participant: any) => {
        const emcee = participant.emcee && Array.isArray(participant.emcee) ? participant.emcee[0] : participant.emcee;
        const organization = participant.organization && Array.isArray(participant.organization)
          ? participant.organization[0]
          : participant.organization;
          
        const pObj: any = {
          teamSide: participant.team_side || null,
          billedAs: participant.billed_as || null,
          isWinner: !!participant.is_winner,
          emceeName: emcee?.stage_name || null,
          emceeSlug: emcee?.slug || null,
          organizationName: organization?.name || null,
        };
        
        Object.keys(pObj).forEach(key => {
          if (pObj[key] === null || pObj[key] === false) {
            delete pObj[key];
          }
        });
        
        return pObj;
      });

      const searchIndex = [
        battleTitle,
        row.slug,
        event?.event_name,
        tournament?.name,
        host?.stage_name,
        row.guest_host_name,
        org?.name,
        ...mappedParticipants.map((p: any) => p.emceeName),
        ...mappedParticipants.map((p: any) => p.billedAs),
        ...mappedParticipants.map((p: any) => p.organizationName)
      ].filter(Boolean).join(" ").toLowerCase();

      const battleObj: any = {
        id: row.id,
        slug: row.slug || null,
        battleFormat: row.match_format || "1v1",
        tournamentStage: tournamentStage || null,
        viewCount: row.view_count || 0,
        battleClass: row.match_type || "non_tournament_judged",
        eventName: event?.event_name || null,
        eventCity: event?.city || null,
        eventVenue: event?.venue_name || null,
        eventDate: safeEventDate,
        tournamentName: tournament?.name || null,
        organizationName: org?.name || null,
        organizationLogo: org?.logo?.public_url || null,
        eventLogo: event?.logo?.public_url || event?.parent_event?.logo?.public_url || null,
        tournamentLogo: tournament?.logo?.public_url || null,
        title: battleTitle,
        youtubeId: youtubeId,
        thumbnailUrl: thumbnailUrl,
        isPoster: isPoster,
        posterUrl: poster?.public_url || null,
        isPromo: row.match_type === 'promo',
        youtubePublishedAt: safeYoutubeDate,
        participants: mappedParticipants,
        judgeCount: row.battle_judgments ? row.battle_judgments.length : 0,
        searchIndex,
        dateMs: safeEventDate ? new Date(safeEventDate).getTime() : 0,
        publishedMs: safeYoutubeDate ? new Date(safeYoutubeDate).getTime() : 0,
        yearInt: event?.year || (safeEventDate ? new Date(safeEventDate).getFullYear() : null)
      };

      Object.keys(battleObj).forEach(key => {
        if (battleObj[key] === null || battleObj[key] === 0 || battleObj[key] === false) {
          delete battleObj[key];
        }
      });

      return battleObj;
    });
  },
  ["battles-archive-list-v6"],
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

    while (true) {
      const { data, error } = await supabase
        .from("battles")
        .select("id, match_type, battle_participants(is_winner)")
        .eq("status", "published")
        .range(from, from + SUPABASE_PAGE_SIZE - 1);

      if (error) {
        throw error;
      }

      if (!data || data.length === 0) break;

      for (const row of data) {
        if (row.match_type !== 'promo') {
          totalJudgedBattles++;
          const participants = Array.isArray(row.battle_participants) ? row.battle_participants : [];
          if (participants.some((p: any) => p.is_winner)) {
            battlesWithResults++;
          }
        }
      }

      if (data.length < SUPABASE_PAGE_SIZE) break;

      from += SUPABASE_PAGE_SIZE;
    }

    if (totalJudgedBattles === 0) return "0.0";
    return ((battlesWithResults / totalJudgedBattles) * 100).toFixed(1);
  },
  ["win-loss-accuracy-v1"],
  { revalidate: 3600, tags: ["battles"] }
);
