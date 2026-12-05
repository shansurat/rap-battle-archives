// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";

export const SUPABASE_PAGE_SIZE = 1000;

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

export const BATTLES_SELECT = `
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
    emcee_id,
    representing_organization_id
  ),
  tournament_battles(
    stage,
    tournament_id
  ),
  battle_judgments(id)
`;

Deno.serve(async (req) => {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: req.headers.get("Authorization")! } } }
    );

    // Fetch reference entities and battle count in parallel
    const [eventsRes, eventOrgsRes, tournamentsRes, orgsRes, emceesRes, battlesCountRes] = await Promise.all([
      supabase
        .from("events")
        .select("id, event_name, slug, city, country, venue_name, date, year, poster:poster_id(public_url), logo:logo_id(public_url), parent_event:parent_event_id(poster:poster_id(public_url), logo:logo_id(public_url)), organization:organization_id(id, name, slug, logo:logo_id(public_url))"),
      supabase
        .from("event_organizations")
        .select("event_id, is_primary, sort_order, organization:organization_id(id, name, slug, logo:logo_id(public_url))")
        .order("is_primary", { ascending: false })
        .order("sort_order", { ascending: true }),
      supabase
        .from("tournaments")
        .select("id, name, slug, year, logo:logo_id(public_url), organization:organization_id(id, name, slug, logo:logo_id(public_url))"),
      supabase
        .from("organizations")
        .select("id, name, slug, logo:logo_id(public_url)"),
      supabase
        .from("emcees")
        .select("id, stage_name, slug, images!avatar_id(public_url)"),
      supabase
        .from("battles")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
    ]);

    if (eventsRes.error) throw eventsRes.error;
    if (eventOrgsRes.error) throw eventOrgsRes.error;
    if (tournamentsRes.error) throw tournamentsRes.error;
    if (orgsRes.error) throw orgsRes.error;
    if (emceesRes.error) throw emceesRes.error;
    if (battlesCountRes.error) throw battlesCountRes.error;

    const eventOrgsMap = new Map<string, Array<{ id: string; name: string; slug: string; logo: string | null; isPrimary: boolean; sortOrder: number }>>();
    for (const eo of eventOrgsRes.data || []) {
      const orgRow = Array.isArray(eo.organization) ? eo.organization[0] : eo.organization;
      if (!eo.event_id || !orgRow?.id) continue;
      const logoObj = Array.isArray(orgRow.logo) ? orgRow.logo[0] : orgRow.logo;
      const list = eventOrgsMap.get(eo.event_id) || [];
      if (!list.some((item) => item.id === orgRow.id)) {
        list.push({
          id: orgRow.id,
          name: orgRow.name,
          slug: orgRow.slug,
          logo: logoObj?.public_url || null,
          isPrimary: Boolean(eo.is_primary),
          sortOrder: eo.sort_order ?? 0,
        });
      }
      eventOrgsMap.set(eo.event_id, list);
    }
    for (const [, list] of eventOrgsMap) {
      list.sort((a, b) => {
        if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
        return a.sortOrder - b.sortOrder;
      });
    }

    const count = battlesCountRes.count;
    if (count === null || count === 0) {
      return new Response(JSON.stringify([]), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const eventMap = new Map((eventsRes.data || []).map(e => [e.id, e]));
    const tournamentMap = new Map((tournamentsRes.data || []).map(t => [t.id, t]));
    const orgMap = new Map((orgsRes.data || []).map(o => [o.id, o]));
    const emceeMap = new Map((emceesRes.data || []).map(e => [e.id, e]));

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
    for (const res of results) {
      if (res.error) throw res.error;
    }

    const allData = results.flatMap((res) => res.data || []);

    const mappedData = allData.map((row: any) => {
      const host = Array.isArray(row.host) ? row.host[0] : row.host;
      const event = eventMap.get(row.event_id) || null;
      const eventOrg = Array.isArray(event?.organization) ? event.organization[0] : event?.organization;
      
      const tournamentBattlesRow = Array.isArray(row.tournament_battles) ? row.tournament_battles[0] : row.tournament_battles;
      const tournament = tournamentBattlesRow?.tournament_id ? tournamentMap.get(tournamentBattlesRow.tournament_id) : null;
      const tournamentOrg = Array.isArray(tournament?.organization) ? tournament.organization[0] : tournament?.organization;
      const tournamentStage = tournamentBattlesRow?.stage || null;

      const mappedEventOrgs = (row.event_id ? eventOrgsMap.get(row.event_id) : null) || [];
      const fallbackOrgObj = eventOrg || tournamentOrg || null;
      const fallbackOrgLogo = (Array.isArray(fallbackOrgObj?.logo) ? fallbackOrgObj.logo[0] : fallbackOrgObj?.logo)?.public_url || null;
      const organizers = mappedEventOrgs.length > 0
        ? mappedEventOrgs.map(({ id, name, slug, logo, isPrimary }) => ({ id, name, slug, logo, isPrimary }))
        : fallbackOrgObj?.id
          ? [{
              id: fallbackOrgObj.id,
              name: fallbackOrgObj.name,
              slug: fallbackOrgObj.slug || null,
              logo: fallbackOrgLogo,
              isPrimary: true,
            }]
          : [];
      const primaryOrg = organizers[0] || null;
      const org = primaryOrg
        ? { id: primaryOrg.id, name: primaryOrg.name, slug: primaryOrg.slug, logo: primaryOrg.logo ? { public_url: primaryOrg.logo } : null }
        : fallbackOrgObj;

      const participants = Array.isArray(row.battle_participants) ? row.battle_participants : [];
      const battleTitle = row.name || (row.slug ? formatBattleTitle(row.slug) : "Untitled Battle");
      
      const videoParts = Array.isArray(row.battle_youtube_parts)
        ? [...row.battle_youtube_parts].sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0))
        : [];
      
      const primaryPart = videoParts[0] || null;
      const primaryVideo = primaryPart?.youtube_video ? (Array.isArray(primaryPart.youtube_video) ? primaryPart.youtube_video[0] : primaryPart.youtube_video) : null;
      const youtubeId = primaryVideo?.youtube_id || null;
      
      let totalViews = 0;
      for (const part of videoParts) {
        const vid = Array.isArray(part.youtube_video) ? part.youtube_video[0] : part.youtube_video;
        if (vid?.view_count) totalViews += Number(vid.view_count) || 0;
      }

      const poster = Array.isArray(row.poster) ? row.poster[0] : row.poster;
      const eventPoster = Array.isArray(event?.poster) ? event.poster[0] : event?.poster;
      const parentEventRow = Array.isArray(event?.parent_event) ? event.parent_event[0] : event?.parent_event;
      const parentEventPoster = Array.isArray(parentEventRow?.poster) ? parentEventRow.poster[0] : parentEventRow?.poster;
      const fallbackPosterUrl =
        poster?.public_url ||
        eventPoster?.public_url ||
        parentEventPoster?.public_url ||
        null;
      const coverImage = Array.isArray(row.cover_image) ? row.cover_image[0] : row.cover_image;
      const isPoster = !youtubeId && !coverImage?.public_url && !!fallbackPosterUrl;
      const thumbnailUrl = youtubeId
        ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
        : (coverImage?.public_url || fallbackPosterUrl);
      const youtubePublishedAt = primaryVideo?.published_at || null;
      const safeEventDate = event?.date ? (typeof event.date === 'string' ? event.date.replace(" ", "T") : event.date) : null;
      const safeYoutubeDate = youtubePublishedAt ? (typeof youtubePublishedAt === 'string' ? youtubePublishedAt.replace(" ", "T") : youtubePublishedAt) : null;
      
      const mappedParticipants = participants.map((participant: any) => {
        const emcee = participant.emcee_id ? emceeMap.get(participant.emcee_id) : null;
        const participantOrg = participant.representing_organization_id ? orgMap.get(participant.representing_organization_id) : null;
        const avatarImg = emcee?.images ? (Array.isArray(emcee.images) ? emcee.images[0] : emcee.images) : null;

        const pObj: any = {
          teamSide: participant.team_side || null,
          billedAs: participant.billed_as || null,
          isWinner: Array.isArray(row.winner) ? row.winner.includes(participant.team_side) : false,
          isDraw: Array.isArray(row.winner) ? row.winner.includes('Draw') : false,
          emceeName: emcee?.stage_name || participant.guest_name || null,
          emceeSlug: emcee?.slug || null,
          emceeAvatar: avatarImg?.public_url || null,
          isGuest: !participant.emcee_id,
          organizationName: participantOrg?.name || null,
          representing_organization_id: participant.representing_organization_id || null,
          is_unofficial: Boolean(participant.is_unofficial),
        };
        
        Object.keys(pObj).forEach(key => {
          if (pObj[key] === null || pObj[key] === false) {
            delete pObj[key];
          }
        });
        
        return pObj;
      });

      const eventLogoUrl = (Array.isArray(event?.logo) ? event.logo[0] : event?.logo)?.public_url || 
                           (Array.isArray(event?.parent_event?.logo) ? event.parent_event.logo[0] : event?.parent_event?.logo)?.public_url || null;
      const orgLogoUrl = (Array.isArray(org?.logo) ? org.logo[0] : org?.logo)?.public_url || null;
      const tournamentLogoUrl = (Array.isArray(tournament?.logo) ? tournament.logo[0] : tournament?.logo)?.public_url || null;

      const searchIndex = [
        battleTitle,
        row.slug,
        event?.event_name,
        tournament?.name,
        host?.stage_name,
        row.guest_host_name,
        ...organizers.map((o: any) => o.name),
        ...mappedParticipants.map((p: any) => p.emceeName),
        ...mappedParticipants.map((p: any) => p.billedAs),
        ...mappedParticipants.map((p: any) => p.organizationName)
      ].filter(Boolean).join(" ").toLowerCase();

      const battleObj: any = {
        id: row.id,
        slug: row.slug || null,
        battleFormat: row.match_format || "1v1",
        tournamentStage: tournamentStage || null,
        viewCount: totalViews,
        battleClass: row.is_promo && row.is_tryout ? "promo_tryout" : row.is_promo ? "promo" : row.is_tryout ? "tryout" : tournament ? "tournament" : "judged",
        eventName: event?.event_name || null,
        eventCity: event?.city || null,
        eventVenue: event?.venue_name || null,
        eventDate: safeEventDate,
        tournamentName: tournament?.name || null,
        organizationName: org?.name || null,
        organizationLogo: orgLogoUrl,
        organizationNames: organizers.map((o: any) => o.name).filter(Boolean),
        organizations: organizers,
        eventLogo: eventLogoUrl,
        tournamentLogo: tournamentLogoUrl,
        title: battleTitle,
        youtubeId: youtubeId,
        thumbnailUrl: thumbnailUrl,
        isPoster: isPoster,
        posterUrl: poster?.public_url || null,
        coverImageUrl: coverImage?.public_url || null,
        isPromo: row.is_promo,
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

    return new Response(JSON.stringify(mappedData), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
