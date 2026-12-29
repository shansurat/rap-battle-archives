// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";

export const SUPABASE_PAGE_SIZE = 1000;

export const EMCEES_SELECT = `
  id,
  slug,
  stage_name,
  hometown,
  aliases,
  status,
  avatar: images (
    public_url,
    alt_text
  ),
  emcee_crews ( crews ( id, name, slug ) ),
  emcee_tags ( tags ( id, name ) )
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

    const { count, error: countError } = await supabase
      .from("emcees")
      .select("*", { count: "exact", head: true })
      .eq("status", "published");

    if (countError) throw countError;
    if (!count) {
      return new Response(JSON.stringify([]), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const pages = Math.ceil(count / SUPABASE_PAGE_SIZE);
    const promises = [];
    for (let i = 0; i < pages; i++) {
      promises.push(
        supabase
          .from("emcees")
          .select(EMCEES_SELECT)
          .eq("status", "published")
          .order("id", { ascending: true })
          .range(i * SUPABASE_PAGE_SIZE, (i + 1) * SUPABASE_PAGE_SIZE - 1)
      );
    }
    const results = await Promise.all(promises);
    for (const res of results) if (res.error) throw res.error;
    const allData = results.flatMap((res) => res.data || []);

    const { count: bpCount, error: bpCountError } = await supabase
      .from("battle_participants")
      .select("id, battle:battle_id!inner(status)", { count: "exact", head: true })
      .not("emcee_id", "is", null)
      .eq("battle.status", "published");

    if (bpCountError) throw bpCountError;
    
    let allBpData: any[] = [];
    if (bpCount) {
      const bpPages = Math.ceil(bpCount / SUPABASE_PAGE_SIZE);
      const bpPromises = [];
      for (let i = 0; i < bpPages; i++) {
        bpPromises.push(
          supabase
            .from("battle_participants")
            .select("id, emcee_id, team_side, is_unofficial, battle:battle_id!inner(id, status, winner, match_format, is_tryout, is_promo, tournament_battles(tournament_id, stage), battle_youtube_parts(youtube_video:youtube_video_id(published_at, created_at, view_count)))")
            .not("emcee_id", "is", null)
            .eq("battle.status", "published")
            .order("id", { ascending: true })
            .range(i * SUPABASE_PAGE_SIZE, (i + 1) * SUPABASE_PAGE_SIZE - 1)
        );
      }
      const bpResults = await Promise.all(bpPromises);
      for (const res of bpResults) if (res.error) throw res.error;
      allBpData = bpResults.flatMap((res) => res.data || []);
    }

    const battleCounts = new Map<string, Set<string>>();
    const tournamentCounts = new Map<string, Set<string>>();
    const tournamentWins = new Map<string, Set<string>>();
    const winCounts = new Map<string, number>();
    const lossCounts = new Map<string, number>();
    const drawCounts = new Map<string, number>();
    const winCounts1v1 = new Map<string, number>();
    const lossCounts1v1 = new Map<string, number>();
    const drawCounts1v1 = new Map<string, number>();
    const latestBattlePublishedMs = new Map<string, number>();
    const totalViews = new Map<string, number>();

    for (const row of allBpData) {
      if (!row.emcee_id) continue;

      if (!battleCounts.has(row.emcee_id)) {
        battleCounts.set(row.emcee_id, new Set<string>());
      }

      const battleRows = Array.isArray(row.battle) ? row.battle : row.battle ? [row.battle] : [];

      for (const battle of battleRows) {
        if (!battle?.id || battle.status !== "published") continue;

        if (!battleCounts.get(row.emcee_id)!.has(battle.id)) {
          battleCounts.get(row.emcee_id)!.add(battle.id);
          // Sum view_count from youtube_videos via battle_youtube_parts
          const parts = Array.isArray(battle.battle_youtube_parts) ? battle.battle_youtube_parts : [];
          let battleViews = 0;
          for (const part of parts) {
            const video = Array.isArray(part?.youtube_video) ? part.youtube_video[0] : part?.youtube_video;
            if (video?.view_count) battleViews += Number(video.view_count) || 0;
          }
          if (battleViews > 0) {
            totalViews.set(row.emcee_id, (totalViews.get(row.emcee_id) || 0) + battleViews);
          }
          const winnersArray = Array.isArray(battle.winner) ? battle.winner : (battle.winner ? [battle.winner] : []);
          const isNonCompetitive =
            Boolean(battle.is_tryout) ||
            Boolean(battle.is_promo) ||
            winnersArray.includes("Unjudged");
          if (!row.is_unofficial && !isNonCompetitive) {
            const is1v1 = battle.match_format === '1v1';
            if (winnersArray.includes(row.team_side) || winnersArray.includes('Draw')) {
              winCounts.set(row.emcee_id, (winCounts.get(row.emcee_id) || 0) + 1);
              if (is1v1) winCounts1v1.set(row.emcee_id, (winCounts1v1.get(row.emcee_id) || 0) + 1);
              if (winnersArray.includes('Draw')) {
                drawCounts.set(row.emcee_id, (drawCounts.get(row.emcee_id) || 0) + 1);
                if (is1v1) drawCounts1v1.set(row.emcee_id, (drawCounts1v1.get(row.emcee_id) || 0) + 1);
              }
            } else if (winnersArray.length > 0 && !winnersArray.includes(row.team_side)) {
              lossCounts.set(row.emcee_id, (lossCounts.get(row.emcee_id) || 0) + 1);
              if (is1v1) lossCounts1v1.set(row.emcee_id, (lossCounts1v1.get(row.emcee_id) || 0) + 1);
            }
          }
        }

        const parts = Array.isArray(battle?.battle_youtube_parts) ? battle.battle_youtube_parts : [];
        for (const part of parts) {
          const video = Array.isArray(part?.youtube_video) ? part.youtube_video[0] : part?.youtube_video;
          const publishedAtRaw = video?.published_at || video?.created_at;
          if (!publishedAtRaw) continue;

          const publishedMs = new Date(String(publishedAtRaw).replace(" ", "T")).getTime();
          if (Number.isNaN(publishedMs)) continue;

          const currentLatest = latestBattlePublishedMs.get(row.emcee_id) ?? 0;
          if (publishedMs > currentLatest) {
            latestBattlePublishedMs.set(row.emcee_id, publishedMs);
          }
        }

        const tbRow = Array.isArray(battle?.tournament_battles) ? battle.tournament_battles[0] : battle?.tournament_battles;
        const tournamentId = tbRow?.tournament_id;
        const tournamentStage = tbRow?.stage;

        if (!tournamentId) continue;

        if (!tournamentCounts.has(row.emcee_id)) {
          tournamentCounts.set(row.emcee_id, new Set<string>());
        }

        tournamentCounts.get(row.emcee_id)!.add(tournamentId);
        
        const winnersArray = Array.isArray(battle.winner) ? battle.winner : (battle.winner ? [battle.winner] : []);
        if (!row.is_unofficial && winnersArray.includes(row.team_side) && tournamentStage && tournamentStage.match(/^finals?$/i)) {
          if (!tournamentWins.has(row.emcee_id)) {
            tournamentWins.set(row.emcee_id, new Set<string>());
          }
          tournamentWins.get(row.emcee_id)!.add(tournamentId);
        }
      }
    }

    const mappedData = allData.map((row: any) => {
      const crews = row.emcee_crews
        ? row.emcee_crews.map((c: any) => ({
            id: c.crews?.id,
            name: c.crews?.name,
            slug: c.crews?.slug
          })).filter((c: any) => c.name)
        : [];
      const tags = row.emcee_tags
        ? row.emcee_tags.map((t: any) => ({
            id: t.tags?.id,
            name: t.tags?.name
          })).filter((t: any) => t.name)
        : [];

      let avatarUrl = null;
      let avatarAlt = null;

      if (row.avatar) {
        const avatarObj = Array.isArray(row.avatar) ? row.avatar[0] : row.avatar;
        if (avatarObj) {
          avatarUrl = avatarObj.public_url || null;
          avatarAlt = avatarObj.alt_text || row.stage_name;
        }
      }

      const searchIndex = [
        row.stage_name,
        row.slug,
        row.hometown,
        ...(row.aliases || []),
        ...crews.map((c: any) => c.name),
        ...tags.map((t: any) => t.name)
      ].filter(Boolean).join(" ").toLowerCase();

      return {
        id: row.id,
        slug: row.slug,
        stageName: row.stage_name || "Unknown Emcee",
        aliases: row.aliases || [],
        hometown: row.hometown,
        crews,
        tags,
        avatarUrl,
        avatarAlt,
        searchIndex,
        battlesCount: battleCounts.get(row.id)?.size || 0,
        wins: winCounts.get(row.id) || 0,
        losses: lossCounts.get(row.id) || 0,
        draws: drawCounts.get(row.id) || 0,
        wins1v1: winCounts1v1.get(row.id) || 0,
        losses1v1: lossCounts1v1.get(row.id) || 0,
        draws1v1: drawCounts1v1.get(row.id) || 0,
        tournamentsCount: tournamentCounts.get(row.id)?.size || 0,
        tournamentsWon: tournamentWins.get(row.id)?.size || 0,
        latestBattlePublishedMs: latestBattlePublishedMs.get(row.id) || null,
        totalViews: totalViews.get(row.id) || 0,
        eventsCount: 0,
      };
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
