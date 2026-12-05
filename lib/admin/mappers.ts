import { BattleRow } from "@/types/admin";
import { resolveEventOrganizers } from "@/lib/utils/event-organizers";

export const battleSelectQuery = `
  id, slug, event_id, division_id, match_format, vocal_format, primary_language, is_promo, is_tryout, host_id, guest_host_name, name, status, winner, created_at, updated_at, poster_id,
  event:events(
    id, 
    event_name, 
    slug, 
    date,
    organization:organizations!events_organization_id_fkey(
      id, 
      name, 
      slug, 
      logo_image:logo_id(public_url)
    ),
    event_organizations(
      organization_id,
      is_primary,
      sort_order,
      organization:organizations(
        id,
        name,
        slug,
        logo_image:logo_id(public_url)
      )
    )
  ),
  tournament_battles(stage, tournament_id, tournament:tournaments(id, name, slug, year)),
  division:divisions(id, name),
  host:emcees(id, stage_name),
  battle_participants(id, emcee_id, guest_name, team_side, billed_as, representing_organization_id, is_unofficial, emcee:emcees(id, stage_name, real_name, slug)),
  battle_youtube_parts(id, youtube_video_id, part_index, part_label, timestamp_start, timestamp_end, youtube_video:youtube_videos(id, youtube_id, youtube_title, duration_seconds, published_at, channel:youtube_channel_id(id, channel_title, thumbnail_url, organization:organizations(id, name, slug, logo_image:logo_id(public_url))))),
  battle_judgments(id, voted_for_team, judge_id, sort_order, judge:judges(id, guest_name, emcee_id, emcee:emcees(id, stage_name))),
  poster:images!poster_id(id, public_url, alt_text, caption, credit, source_url),
  battle_posters(id, image_id, is_main, sort_order, image:images!image_id(id, public_url, alt_text, caption, credit, source_url)),
  cover_image:images!cover_image_id(id, public_url, alt_text, caption, credit, source_url)
`;

export function mapBattleRow(row: any): BattleRow {
  // Defensive check for nested relationships that might come as arrays
  const eventRow = Array.isArray(row.event) ? row.event[0] : row.event;
  const tournamentBattlesRow = Array.isArray(row.tournament_battles) ? row.tournament_battles[0] : row.tournament_battles;
  const tournamentRow = tournamentBattlesRow?.tournament;
  const tournamentStage = tournamentBattlesRow?.stage || null;
  const divisionRow = Array.isArray(row.division) ? row.division[0] : row.division;
  const hostRow = Array.isArray(row.host) ? row.host[0] : row.host;

  const participants = (row.battle_participants || []).map((p: any) => ({
    id: p.id,
    emcee_id: p.emcee_id || null,
    guest_name: p.guest_name || null,
    team_side: p.team_side,
    representing_organization_id: p.representing_organization_id,
    billed_as: p.billed_as,
    emcee_name: p.billed_as || p.emcee?.stage_name || p.emcee?.real_name || p.guest_name || "Guest",
    emcee_slug: p.emcee?.slug || null,
    is_unofficial: Boolean(p.is_unofficial),
  }));

  const youtube_parts = (row.battle_youtube_parts || []).map((p: any) => ({
    id: p.id,
    youtube_video_id: p.youtube_video_id,
    part_index: p.part_index,
    part_label: p.part_label,
    timestamp_start: p.timestamp_start,
    timestamp_end: p.timestamp_end,
    youtube_video: p.youtube_video ? {
      id: p.youtube_video.id,
      youtube_id: p.youtube_video.youtube_id,
      youtube_title: p.youtube_video.youtube_title,
      duration_seconds: p.youtube_video.duration_seconds,
      published_at: p.youtube_video.published_at,
    } : null,
  }));

  let visual_title = row.name || row.slug || "Unknown Battle";
  if (!row.name && participants.length > 0) {
    const sides = Array.from(new Set(participants.map((p: any) => p.team_side))).sort() as string[];
    const sideStrings = sides.map(side =>
      participants
        .filter((p: any) => p.team_side === side)
        .map((p: any) => p.emcee_name)
        .join(" / ")
    );

    if (sideStrings.length > 1) {
      visual_title = sideStrings.join(" vs ");
    } else if (sideStrings.length === 1) {
      visual_title = `${sideStrings[0]} Exhibition`;
    }
  }

  const resolvedOrganizers = resolveEventOrganizers(eventRow);
  const primaryOrganizer = resolvedOrganizers[0] || null;

  const leagueRowRaw = eventRow?.organization;
  const leagueRow = Array.isArray(leagueRowRaw) ? leagueRowRaw[0] : leagueRowRaw;

  const logoRowRaw = leagueRow?.logo_image;
  const logoRow = Array.isArray(logoRowRaw) ? logoRowRaw[0] : logoRowRaw;

  const eventOrg = primaryOrganizer
    ? {
        id: primaryOrganizer.id,
        name: primaryOrganizer.name,
        slug: primaryOrganizer.slug,
        logo: primaryOrganizer.logoUrl ? { public_url: primaryOrganizer.logoUrl } : null,
      }
    : leagueRow
      ? {
          id: leagueRow.id,
          name: leagueRow.name,
          slug: leagueRow.slug,
          logo: logoRow ? { public_url: logoRow.public_url } : null,
        }
      : null;

  // Fallback to linked YouTube channel's organization (and record primary channel details)
  let channelOrg: {
    id: string;
    name: string | null;
    slug: string | null;
    logo: { public_url: string } | null;
  } | null = null;
  let sourceChannel: {
    id: string;
    title: string;
    thumbnail_url: string | null;
  } | null = null;

  for (const part of row.battle_youtube_parts || []) {
    const yt = Array.isArray(part.youtube_video) ? part.youtube_video[0] : part.youtube_video;
    const ch = Array.isArray(yt?.channel) ? yt.channel[0] : yt?.channel;
    if (!ch?.id) continue;

    if (!sourceChannel) {
      sourceChannel = {
        id: ch.id,
        title: ch.channel_title || "YouTube Channel",
        thumbnail_url: ch.thumbnail_url || null,
      };
    }

    if (!eventOrg && !channelOrg) {
      const orgRaw = ch.organization;
      const org = Array.isArray(orgRaw) ? orgRaw[0] : orgRaw;
      if (org?.id) {
        const orgLogoRaw = org.logo_image;
        const orgLogo = Array.isArray(orgLogoRaw) ? orgLogoRaw[0] : orgLogoRaw;
        channelOrg = {
          id: org.id,
          name: org.name,
          slug: org.slug,
          logo: orgLogo ? { public_url: orgLogo.public_url } : null,
        };
      }
    }

    if (sourceChannel && (eventOrg || channelOrg)) break;
  }

  const resolvedOrg = eventOrg || channelOrg;

  const judgments = row.battle_judgments || [];
  let tally_str = "";

  if (judgments.length > 0) {
    const score: Record<string, number> = {};
    judgments.forEach((j: any) => {
      const side = j.voted_for_team;
      if (side) {
        score[side] = (score[side] || 0) + 1;
      }
    });
    const sidesFromParticipants = Array.from(new Set(participants.map((p: any) => p.team_side).filter(Boolean))) as string[];
    const sidesFromJudgments = Object.keys(score);
    const allSides = Array.from(new Set([...sidesFromParticipants, ...sidesFromJudgments])).sort();

    if (allSides.length > 0) {
      tally_str = allSides.map(side => score[side] || 0).join(" - ");
    } else {
      tally_str = "0 - 0";
    }
  }

  let winner_name = "";
  const winnersArray = Array.isArray(row.winner) ? row.winner : (row.winner ? [row.winner] : []);
  if (winnersArray.includes("Draw")) {
    winner_name = "Draw";
  } else if (winnersArray.includes("Unjudged")) {
    winner_name = "Unjudged";
  } else if (winnersArray.length > 0) {
    winner_name = participants
      .filter((p: any) => winnersArray.includes(p.team_side) && !p.is_unofficial)
      .map((p: any) => p.emcee_name)
      .join(" / ");
    if (!winner_name) {
      winner_name = `Side ${winnersArray.map((w: string) => w.toUpperCase()).join(" / ")}`;
    }
  }

  const publishedDates = youtube_parts
    .map((p: any) => p.youtube_video?.published_at)
    .filter((date: any): date is string => !!date);

  let broadcast_date: string | null = null;
  if (publishedDates.length > 0) {
    publishedDates.sort((a: string, b: string) => new Date(b).getTime() - new Date(a).getTime());
    broadcast_date = publishedDates[0];
  }

  const rawPosters = Array.isArray(row.battle_posters) ? row.battle_posters : [];
  const posters = rawPosters
    .map((bp: any) => {
      const img = Array.isArray(bp.image) ? bp.image[0] : bp.image;
      if (!img) return null;
      return {
        id: bp.id,
        image_id: bp.image_id,
        is_main: Boolean(bp.is_main),
        sort_order: Number(bp.sort_order) || 0,
        public_url: img.public_url,
        alt_text: img.alt_text || null,
        caption: img.caption || null,
        credit: img.credit || null,
        source_url: img.source_url || null,
      };
    })
    .filter(Boolean)
    .sort((a: any, b: any) => a.sort_order - b.sort_order);

  const posterRowRaw = row.poster;
  const posterRow = Array.isArray(posterRowRaw) ? posterRowRaw[0] : posterRowRaw;

  // Resolve main poster for backward compatibility
  const resolvedMainPoster = posters.find((p: any) => p.is_main) || posters[0] || (posterRow ? {
    public_url: posterRow.public_url,
    alt_text: posterRow.alt_text,
    caption: posterRow.caption,
    credit: posterRow.credit,
    source_url: posterRow.source_url,
  } : null);

  const coverImageRowRaw = row.cover_image;
  const coverImageRow = Array.isArray(coverImageRowRaw) ? coverImageRowRaw[0] : coverImageRowRaw;

  return {
    ...row,
    tournament_id: tournamentRow?.id || null,
    tournament_stage: tournamentStage,
    event: eventRow ? {
      id: eventRow.id,
      event_name: eventRow.event_name,
      slug: eventRow.slug,
      date: eventRow.date,
      organization: eventOrg,
      organizers: resolvedOrganizers,
    } : null,
    organization: resolvedOrg,
    source_channel: sourceChannel,
    event_date: eventRow?.date || null,
    broadcast_date,
    tournament: tournamentRow ? {
      id: tournamentRow.id,
      name: tournamentRow.name,
      slug: tournamentRow.slug,
      year: tournamentRow.year
    } : null,
    division: divisionRow ? {
      name: divisionRow.name
    } : null,
    host: hostRow ? {
      stage_name: hostRow.stage_name
    } : null,
    participants,
    visual_title,
    youtube_parts,
    tally_str,
    winner_name,
    score_tally: tally_str || winner_name ? `${tally_str} ${winner_name}`.trim() : null,
    poster: resolvedMainPoster ? {
      public_url: resolvedMainPoster.public_url,
      alt_text: resolvedMainPoster.alt_text,
      caption: resolvedMainPoster.caption,
      credit: resolvedMainPoster.credit,
      source_url: resolvedMainPoster.source_url,
    } : null,
    posters,
    cover_image: coverImageRow ? {
      public_url: coverImageRow.public_url,
      alt_text: coverImageRow.alt_text,
      caption: coverImageRow.caption,
      credit: coverImageRow.credit,
      source_url: coverImageRow.source_url,
    } : null,
    battle_judgments: (row.battle_judgments || []).map((j: any) => {
      let judgeType = "guest";
      if (j.judge?.emcee_id) {
        judgeType = "emcee";
      } else if (j.judge?.guest_name === "Unknown") {
        judgeType = "unknown";
      } else if (j.judge?.guest_name === "Crowd") {
        judgeType = "crowd";
      }

      return {
        ...j,
        id: j.id,
        judge_type: judgeType,
        emcee_id: j.judge?.emcee_id || "",
        guest_name: j.judge?.guest_name || "",
        voted_for_team: j.voted_for_team || "a",
        emcee_name: j.judge?.emcee?.stage_name || "",
        sort_order: j.sort_order || 0,
      };
    }).sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0)),
  };
}
