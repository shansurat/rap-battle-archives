import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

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

export const getCachedEmcees = unstable_cache(
  async () => {
    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );

    const allData: any[] = [];
    let from = 0;

    while (true) {
      const { data, error } = await supabase
        .from("emcees")
        .select(EMCEES_SELECT)
        .eq("status", "published")
        .range(from, from + SUPABASE_PAGE_SIZE - 1);

      if (error) {
        throw error;
      }

      if (!data || data.length === 0) break;

      allData.push(...data);

      if (data.length < SUPABASE_PAGE_SIZE) break;

      from += SUPABASE_PAGE_SIZE;
    }

    const battleCounts = new Map<string, Set<string>>();
    const tournamentCounts = new Map<string, Set<string>>();
    const tournamentWins = new Map<string, Set<string>>();
    const winCounts = new Map<string, number>();
    const lossCounts = new Map<string, number>();
    const latestBattlePublishedMs = new Map<string, number>();
    const totalViews = new Map<string, number>();
    let battleFrom = 0;

    while (true) {
      const { data, error } = await supabase
        .from("battle_participants")
        .select("emcee_id, is_winner, battle:battle_id(id, view_count, tournament_battles(tournament_id, stage), battle_youtube_parts(youtube_video:youtube_video_id(published_at, created_at)), battle_participants(is_winner))")
        .range(battleFrom, battleFrom + SUPABASE_PAGE_SIZE - 1);

      if (error) {
        throw error;
      }

      if (!data || data.length === 0) break;

      for (const row of data) {
        if (!row.emcee_id) continue;

        if (!battleCounts.has(row.emcee_id)) {
          battleCounts.set(row.emcee_id, new Set<string>());
        }

        const battleRows = Array.isArray(row.battle) ? row.battle : row.battle ? [row.battle] : [];

        for (const battle of battleRows) {
          if (battle?.id) {
            if (!battleCounts.get(row.emcee_id)!.has(battle.id)) {
              battleCounts.get(row.emcee_id)!.add(battle.id);
              if (battle.view_count) {
                totalViews.set(row.emcee_id, (totalViews.get(row.emcee_id) || 0) + battle.view_count);
              }
              
              if (row.is_winner) {
                winCounts.set(row.emcee_id, (winCounts.get(row.emcee_id) || 0) + 1);
              } else {
                const allParticipants = Array.isArray(battle.battle_participants) ? battle.battle_participants : [];
                const hasWinner = allParticipants.some((p: any) => p.is_winner);
                if (hasWinner) {
                  lossCounts.set(row.emcee_id, (lossCounts.get(row.emcee_id) || 0) + 1);
                }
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
          
          if (row.is_winner && tournamentStage && tournamentStage.match(/^finals?$/i)) {
            if (!tournamentWins.has(row.emcee_id)) {
              tournamentWins.set(row.emcee_id, new Set<string>());
            }
            tournamentWins.get(row.emcee_id)!.add(tournamentId);
          }
        }
      }

      if (data.length < SUPABASE_PAGE_SIZE) break;

      battleFrom += SUPABASE_PAGE_SIZE;
    }

    return allData.map((row: any) => {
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

      const emceeObj: any = {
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
        tournamentsCount: tournamentCounts.get(row.id)?.size || 0,
        tournamentsWon: tournamentWins.get(row.id)?.size || 0,
        latestBattlePublishedMs: latestBattlePublishedMs.get(row.id) || null,
        totalViews: totalViews.get(row.id) || 0,
        eventsCount: 0,
      };

      return emceeObj;
    });
  },
  ["emcees-archive-list-v4"],
  { revalidate: 3600, tags: ["emcees"] }
);
