// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";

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

export function getBaseUrl(): string {
  const siteUrl = Deno.env.get("SITE_URL") || Deno.env.get("NEXT_PUBLIC_SITE_URL");
  if (siteUrl) return siteUrl.replace(/\/+$/, "");
  return "https://rapbattlearchives.site";
}

export const GET_BATTLE_SELECT = `
  id,
  slug,
  name,
  match_format,
  vocal_format,
  primary_language,
  view_count,
  winner,
  is_promo,
  is_tryout,
  guest_host_name,
  poster:poster_id(public_url),
  cover_image:cover_image_id(public_url),
  battle_posters(
    id,
    is_main,
    sort_order,
    image:images!image_id(public_url)
  ),
  battle_youtube_parts!inner(
    part_index,
    youtube_video:youtube_video_id!inner(
      id,
      youtube_id,
      view_count,
      duration_seconds,
      published_at
    )
  ),
  host:host_id(slug, stage_name, avatar:avatar_id(public_url)),
  division:division_id(id, name, slug),
  battle_participants(
    team_side,
    billed_as,
    guest_name,
    is_unofficial,
    battle_participant_crews(crew:crew_id(name)),
    emcee:emcee_id(slug, stage_name, avatar:avatar_id(public_url))
  ),
  battle_judgments(
    voted_for_team,
    judge:judge_id(
      guest_name,
      guest_image_url,
      emcee:emcee_id(slug, stage_name, avatar:avatar_id(public_url))
    )
  ),
  event:event_id(
    id,
    event_name,
    slug,
    year,
    date,
    venue_name,
    city,
    country,
    logo:logo_id(public_url),
    poster:poster_id(public_url),
    parent_event:parent_event_id(
      slug,
      logo:logo_id(public_url),
      poster:poster_id(public_url),
      venue_name,
      city,
      country,
      date,
      year
    ),
    organization:organization_id(id, name, slug, logo:logo_id(public_url)),
    event_organizations(organization_id, is_primary, sort_order, organization:organization_id(id, name, slug, logo:logo_id(public_url)))
  ),
  tournament_battles(
    stage,
    tournament:tournaments(
      id,
      name,
      slug,
      year,
      logo:logo_id(public_url),
      organization:organization_id(id, name, slug, logo:logo_id(public_url))
    )
  )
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
    const url = new URL(req.url);
    const videoId = url.searchParams.get("videoId");

    if (!videoId) {
      return new Response(JSON.stringify({ error: "Missing videoId parameter" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: req.headers.get("Authorization")! } } }
    );

    const { data: row, error } = await supabase
      .from("battles")
      .select(GET_BATTLE_SELECT)
      .eq("status", "published")
      .eq("battle_youtube_parts.youtube_video.youtube_id", videoId)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return new Response(JSON.stringify({ error: "Battle not found" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 404,
        });
      }
      throw error;
    }

    const baseUrl = getBaseUrl();

    // Mapping logic
    const event = Array.isArray(row.event) ? row.event[0] : row.event;
    const tournamentBattlesRow = Array.isArray(row.tournament_battles) ? row.tournament_battles[0] : row.tournament_battles;
    const tournament = tournamentBattlesRow?.tournament;
    const tournamentStage = tournamentBattlesRow?.stage || null;

    const rawEventOrgs = Array.isArray(event?.event_organizations)
      ? [...event.event_organizations].sort((a: any, b: any) => {
          const pDiff = (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0);
          if (pDiff !== 0) return pDiff;
          return (a.sort_order ?? 0) - (b.sort_order ?? 0);
        })
      : [];
    const seenOrgIds = new Set<string>();
    const organizers: Array<{ id: string; name: string; slug: string | null; logo: string | null; isPrimary: boolean }> = [];
    for (const eo of rawEventOrgs) {
      const eoOrg = Array.isArray(eo.organization) ? eo.organization[0] : eo.organization;
      const eoLogo = Array.isArray(eoOrg?.logo) ? eoOrg.logo[0] : eoOrg?.logo;
      const eoOrgId = eoOrg?.id || eo.organization_id;
      if (!eoOrgId || !eoOrg?.name || seenOrgIds.has(eoOrgId)) continue;
      seenOrgIds.add(eoOrgId);
      organizers.push({
        id: eoOrgId,
        name: eoOrg.name,
        slug: eoOrg.slug || null,
        logo: eoLogo?.public_url || null,
        isPrimary: Boolean(eo.is_primary),
      });
    }
    const fallbackOrg = (event?.organization && (Array.isArray(event.organization) ? event.organization[0] : event.organization)) ||
      (tournament?.organization && (Array.isArray(tournament.organization) ? tournament.organization[0] : tournament.organization)) || null;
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
    const primaryOrganizer = organizers[0] || null;
    const org = primaryOrganizer
      ? { id: primaryOrganizer.id, name: primaryOrganizer.name, slug: primaryOrganizer.slug, logo: primaryOrganizer.logo ? { public_url: primaryOrganizer.logo } : null }
      : fallbackOrg;
    const leaguesLabel = organizers.length > 1 ? organizers.map((o) => o.name).join(" × ") : (org?.name || "Unknown League");

    const leagueSlug = org?.slug || null;
    const leagueUrl = leagueSlug ? `${baseUrl}/league/${leagueSlug}` : null;

    const eventSlug = event?.slug || null;
    const eventUrl = eventSlug ? `${baseUrl}/event/${eventSlug}` : null;

    const rawParticipants = Array.isArray(row.battle_participants) ? row.battle_participants : [];

    const teamToEmceeNames = {};
    const mappedParticipants = rawParticipants.map((p) => {
      const emcee = Array.isArray(p.emcee) ? p.emcee[0] : p.emcee;
      const name = emcee?.stage_name || p.billed_as || p.guest_name || "Guest";
      const teamSide = p.team_side || null;

      if (teamSide) {
        if (!teamToEmceeNames[teamSide]) teamToEmceeNames[teamSide] = [];
        teamToEmceeNames[teamSide].push(name);
      }

      return {
        emceeName: name,
        teamSide: teamSide,
        isWinner: Array.isArray(row.winner) ? row.winner.includes(teamSide) : false,
        isDraw: Array.isArray(row.winner) ? row.winner.includes("Draw") : false,
        billedAs: p.billed_as || null,
        isUnofficial: p.is_unofficial || false,
        slug: emcee?.slug || null,
        url: emcee?.slug ? `${baseUrl}/emcee/${emcee.slug}` : null,
        avatarUrl: emcee?.avatar?.public_url || null,
        crews: Array.isArray(p.battle_participant_crews) ? p.battle_participant_crews.map(c => c.crew?.name).filter(Boolean) : []
      };
    });

    const battleTitle = row.name || (row.slug ? formatBattleTitle(row.slug) : "Untitled Battle");
    const matchup = row.name ? row.name : battleTitle;

    // Resolve posters: check battle_posters (main) first, then legacy poster, then event poster
    const rawPosters = Array.isArray(row.battle_posters) ? row.battle_posters : [];
    const mainBattlePoster = rawPosters.find((bp: any) => bp.is_main) || rawPosters[0];
    const battlePosterImage = mainBattlePoster?.image?.public_url
      || (Array.isArray(row.poster) ? row.poster[0]?.public_url : row.poster?.public_url);
    const eventPoster = event?.poster?.public_url || event?.parent_event?.poster?.public_url;
    const resolvedPoster = battlePosterImage || eventPoster || null;

    const coverImage = Array.isArray(row.cover_image) ? row.cover_image[0] : row.cover_image;
    const thumbnailUrl = coverImage?.public_url || resolvedPoster || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

    // Calculate views and duration from video parts
    const videoParts = (row.battle_youtube_parts || []).sort(
      (a: any, b: any) => (a.part_index || 0) - (b.part_index || 0)
    );
    const durationSeconds = videoParts.reduce((sum: number, p: any) => {
      const vid = Array.isArray(p.youtube_video) ? p.youtube_video[0] : p.youtube_video;
      return sum + (vid?.duration_seconds || 0);
    }, 0);
    const ytViews = videoParts.reduce((sum: number, p: any) => {
      const vid = Array.isArray(p.youtube_video) ? p.youtube_video[0] : p.youtube_video;
      return sum + (vid?.view_count || 0);
    }, 0);
    const viewCount = row.view_count || ytViews || 0;

    const safeEventDateStr = event?.date || event?.parent_event?.date;
    const safeEventDate = safeEventDateStr ? (typeof safeEventDateStr === "string" ? safeEventDateStr.replace(" ", "T") : safeEventDateStr) : null;
    const year = event?.year || event?.parent_event?.year || (safeEventDate ? new Date(safeEventDate).getFullYear() : "Unknown");

    const judgments = Array.isArray(row.battle_judgments) ? row.battle_judgments : [];
    const mappedJudges = judgments.map((j) => {
      const judge = Array.isArray(j.judge) ? j.judge[0] : j.judge;
      const emcee = judge?.emcee && (Array.isArray(judge.emcee) ? judge.emcee[0] : judge.emcee);
      const name = emcee?.stage_name || judge?.guest_name || "Official Judge";
      return {
        name,
        votedForTeam: j.voted_for_team || null,
        votedForNames: j.voted_for_team && teamToEmceeNames[j.voted_for_team]
          ? teamToEmceeNames[j.voted_for_team].join(" and ")
          : null,
        slug: emcee?.slug || null,
        url: emcee?.slug ? `${baseUrl}/emcee/${emcee.slug}` : null,
        avatarUrl: emcee?.avatar?.public_url || judge?.guest_image_url || null,
      };
    });

    const archiveUrl = `${baseUrl}/battle/${row.slug}`;

    let tournamentData = null;
    if (tournament) {
      const tSlug = tournament.slug || null;
      tournamentData = {
        id: tournament.id || null,
        name: tournament.name || "",
        slug: tSlug,
        url: tSlug ? `${baseUrl}/tournament/${tSlug}` : null,
        stage: tournamentStage || null,
        logo: tournament.logo?.public_url || null
      };
    }

    const orgId = org?.id || null;
    const evId = event?.id || null;
    const tId = tournamentData?.id || null;

    let leagueStats = null;
    let eventStats = null;
    let tournamentStats = null;

    const promises = [];

    // Optimized Headless Exact Counts for League Stats
    if (orgId) {
      promises.push(
        (async () => {
          const [orgEventsRes, coHostedEventsRes, tournamentsRes] = await Promise.all([
            supabase.from("events").select("id").eq("organization_id", orgId).eq("status", "published"),
            supabase.from("event_organizations").select("event_id, event:events!inner(id, status)").eq("organization_id", orgId),
            supabase.from("tournaments").select("id", { count: "exact", head: true }).eq("organization_id", orgId).eq("status", "published"),
          ]);

          const evIdSet = new Set<string>((orgEventsRes.data || []).map((e: any) => e.id).filter(Boolean));
          for (const eoRow of coHostedEventsRes.data || []) {
            const ev = Array.isArray((eoRow as any).event) ? (eoRow as any).event[0] : (eoRow as any).event;
            if (ev?.id && ev.status === "published") evIdSet.add(ev.id);
          }
          const evIds = Array.from(evIdSet);

          let battlesCount = 0;
          if (evIds.length > 0) {
            const { count } = await supabase
              .from("battles")
              .select("id", { count: "exact", head: true })
              .in("event_id", evIds)
              .eq("status", "published");
            battlesCount = count || 0;
          }

          leagueStats = {
            eventsCount: evIds.length,
            tournamentsCount: tournamentsRes.count || 0,
            battlesCount,
          };
        })()
      );
    }

    // Optimized Headless Exact Counts for Event Stats
    if (evId) {
      promises.push(
        (async () => {
          const [eventBattlesRes, trnBattlesRes] = await Promise.all([
            supabase.from("battles").select("id", { count: "exact", head: true }).eq("event_id", evId).eq("status", "published"),
            supabase.from("battles").select("id", { count: "exact", head: true }).eq("event_id", evId).eq("status", "published").not("tournament_id", "is", null),
          ]);

          const pe = event?.parent_event || {};
          const venue = event?.venue_name || pe.venue_name || null;
          const city = event?.city || pe.city || null;
          const country = event?.country || pe.country || null;
          const date = event?.date || pe.date || null;
          const yearVal = event?.year || pe.year || null;

          const locationParts = [];
          if (venue) locationParts.push(venue);
          if (city) locationParts.push(city);
          const location = locationParts.join(", ") || "Unknown Location";

          eventStats = {
            battlesCount: eventBattlesRes.count || 0,
            tournamentBattlesCount: trnBattlesRes.count || 0,
            venue,
            location,
            date,
            year: yearVal
          };
        })()
      );
    }

    // Tournament Stats
    if (tId) {
      promises.push(
        supabase.from("tournament_battles")
          .select("id", { count: "exact", head: true })
          .eq("tournament_id", tId)
          .then(({ count }) => {
            tournamentStats = { battlesCount: count || 0 };
          })
      );
    }

    await Promise.all(promises);

    // --- Natural Synopsis Generation ---
    const winnersArray = Array.isArray(row.winner) ? row.winner : (row.winner ? [row.winner] : []);
    let winnerDisplay = null;
    if (winnersArray.includes("Draw")) winnerDisplay = "Draw";
    else if (winnersArray.includes("Unjudged")) winnerDisplay = "Unjudged";
    else if (winnersArray.length > 0) {
      const wParticipants = rawParticipants.filter((p: any) => winnersArray.includes(p.team_side) && !p.is_unofficial);
      if (wParticipants.length > 0) {
        winnerDisplay = wParticipants.map((w: any) => {
          const emcee = Array.isArray(w.emcee) ? w.emcee[0] : w.emcee;
          return w.billed_as || emcee?.stage_name || "Unknown";
        }).join(" / ");
      }
    }

    const scoreMap = {};
    const judgmentsList = Array.isArray(row.battle_judgments) ? row.battle_judgments : [];
    judgmentsList.forEach((j: any) => {
      const side = j.voted_for_team;
      if (side) scoreMap[side] = (scoreMap[side] || 0) + 1;
    });

    const teamSides = Object.keys(teamToEmceeNames).sort();
    const scoreDisplay = (teamSides.length === 2 && judgmentsList.length > 0)
      ? `${scoreMap[teamSides[0]] || 0}-${scoreMap[teamSides[1]] || 0}`
      : null;

    if (!winnerDisplay) winnerDisplay = scoreDisplay ? "Draw" : "Unjudged";

    let decisionText = "";
    if (scoreDisplay) {
      const scores = scoreDisplay.match(/\d+/g)?.map(Number) || [0, 0];
      const higherScore = Math.max(scores[0] || 0, scores[1] || 0);
      const lowerScore = Math.min(scores[0] || 0, scores[1] || 0);
      const formattedScore = `${higherScore}-${lowerScore}`;
      if (lowerScore === 0) decisionText = `, ${formattedScore} unanimous`;
      else if (higherScore === lowerScore) decisionText = `, ${formattedScore} tie`;
      else decisionText = `, ${formattedScore} split`;
    }

    const formatNamesList = (names: string[]) => {
      if (!names || names.length === 0) return "";
      if (names.length === 1) return names[0];
      if (names.length === 2) return `${names[0]} and ${names[1]}`;
      return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
    };

    const officialTeams = {};
    rawParticipants.forEach((p: any) => {
      if (p.is_unofficial) return;
      const side = p.team_side;
      if (!officialTeams[side]) officialTeams[side] = [];
      const emcee = Array.isArray(p.emcee) ? p.emcee[0] : p.emcee;
      officialTeams[side].push(p.billed_as || emcee?.stage_name || "Unknown");
    });

    const teamNamesLists = Object.keys(officialTeams).sort().map(side => officialTeams[side]);
    const allEmceesNames = teamNamesLists.flat();
    const winnersNames = winnerDisplay && winnerDisplay !== "Draw" && winnerDisplay !== "Unjudged" ? winnerDisplay.split(" / ") : [];
    const losersNames = allEmceesNames.filter((name: string) => !winnersNames.includes(name));

    const unofficialParticipants = rawParticipants.filter((p: any) => p.is_unofficial);
    const unofficialNames = unofficialParticipants.map((p: any) => {
      const emcee = Array.isArray(p.emcee) ? p.emcee[0] : p.emcee;
      return p.billed_as || emcee?.stage_name || "Unknown";
    });

    const contextParts = [organizers.length > 0 ? leaguesLabel : org?.name, event?.event_name].filter(Boolean).join("'s ");
    const eventDateObj = safeEventDate ? new Date(safeEventDate) : null;
    const longDate = eventDateObj ? eventDateObj.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "";

    const locationParts = [];
    if (event?.venue_name) locationParts.push(event.venue_name);
    if (event?.city) locationParts.push(event.city);
    if (event?.country) locationParts.push(event.country);
    const locationStr = locationParts.join(", ");

    const rawMatchFormat = row.match_format || "1v1";
    const isNoShowFormat = rawMatchFormat.toLowerCase().includes("noshow");
    
    const cleanFormat = (fmt: string, def: string) => {
      if (!fmt) return def;
      return fmt.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase());
    };
    
    const cleanedMatchFormat = rawMatchFormat.replace(/_?noshow/i, "");
    const formatName = cleanFormat(row.vocal_format, "Acappella");
    const matchFormatName = cleanFormat(cleanedMatchFormat, "1v1");

    const matchupTextStr = teamNamesLists.map((names: string[]) => names.join(" / ")).join(" and ");
    const isUpcoming = eventDateObj ? eventDateObj > new Date() : false;
    const languageStr = row.primary_language ? `${row.primary_language} ` : "";

    let generatedDescription = `A ${languageStr}${formatName} ${matchFormatName} rap battle between ${matchupTextStr}.`;

    // Host, Division, Tournament string (Bug fix: host?.stage_name instead of host?.name)
    const hostObj = Array.isArray(row.host) ? row.host[0] : row.host;
    const hostName = row.guest_host_name || hostObj?.stage_name || null;
    const hostContext = [];
    if (hostName) hostContext.push(`hosted by ${hostName}`);

    const divisionObj = Array.isArray(row.division) ? row.division[0] : row.division;
    const divisionName = divisionObj?.name || null;
    if (divisionName) hostContext.push(`as part of the ${divisionName} division`);

    const tournamentBattle = Array.isArray(row.tournament_battles) ? row.tournament_battles[0] : row.tournament_battles;
    if (tournamentBattle?.tournament?.name) {
      const tName = tournamentBattle.tournament.name;
      const tStage = tournamentBattle.stage ? ` (${tournamentBattle.stage})` : "";
      hostContext.push(`for the ${tName} tournament${tStage}`);
    }

    if (hostContext.length > 0) {
      generatedDescription += ` It was ${hostContext.join(" ")}.`;
    }

    if (contextParts) {
      generatedDescription += ` This matchup took place at ${contextParts}`;
      if (longDate) generatedDescription += ` on ${longDate}`;
      if (locationStr) generatedDescription += `, hosted at ${locationStr}`;
      generatedDescription += ". ";
    }

    if (isUpcoming) {
      generatedDescription = `Upcoming ${languageStr}${formatName} ${matchFormatName} rap battle between ${matchupTextStr}. Scheduled for ${longDate}${locationStr ? ` at ${locationStr}` : ""}.`;
    } else if (winnerDisplay === "Draw") {
      generatedDescription += `The judges ruled the battle a Draw${decisionText}.`;
    } else if (winnersNames.length > 0 && losersNames.length > 0) {
      const isNoShowWinner = winnersArray.includes("No Show") || isNoShowFormat;
      if (isNoShowWinner) {
        generatedDescription += `${formatNamesList(winnersNames)} won by default due to a no-show from ${formatNamesList(losersNames)}.`;
        if (unofficialNames.length > 0) {
          generatedDescription += ` As a result, ${formatNamesList(unofficialNames)} stepped in to rap onstage alongside ${formatNamesList(winnersNames)}, delivering verses aimed at the absent ${formatNamesList(losersNames)}.`;
        }
      } else {
        const decisionSuffix = decisionText ? ` in a ${decisionText.replace(", ", "")} decision` : "";
        generatedDescription += `${formatNamesList(winnersNames)} emerged victorious, defeating ${formatNamesList(losersNames)}${decisionSuffix}.`;
      }
    } else if (!winnerDisplay || winnerDisplay === "Unjudged") {
      generatedDescription += `This was an unjudged promotional exhibition match.`;
    }
    // --- End Synopsis Generation ---

    const mainVenueName = event?.venue_name || event?.parent_event?.venue_name || null;
    const mainCity = event?.city || event?.parent_event?.city || null;
    const mainVenueParts = [];
    if (mainVenueName) mainVenueParts.push(mainVenueName);
    if (mainCity) mainVenueParts.push(mainCity);
    const finalVenue = mainVenueParts.length > 0 ? mainVenueParts.join(", ") : "Unknown Venue";

    const host = hostObj ? {
      slug: hostObj.slug || null,
      stageName: hostObj.stage_name || hostName || "Host",
      url: hostObj.slug ? `${baseUrl}/emcee/${hostObj.slug}` : null,
      avatarUrl: hostObj.avatar?.public_url || null,
    } : null;

    const division = divisionObj ? {
      id: divisionObj.id || null,
      name: divisionObj.name,
      slug: divisionObj.slug || null,
    } : null;

    const battleData = {
      // League Details & Links
      leagueId: org?.id || null,
      league: organizers.length > 1 ? leaguesLabel : (org?.name || "Unknown League"),
      leagueSlug: leagueSlug,
      leagueUrl: leagueUrl,
      leagueLogo: org?.logo?.public_url || null,
      organizers: organizers.map((o) => ({
        id: o.id,
        name: o.name,
        slug: o.slug,
        url: o.slug ? `${baseUrl}/league/${o.slug}` : null,
        logo: o.logo,
        isPrimary: o.isPrimary,
      })),

      // Event Details & Links
      eventId: event?.id || null,
      event: event?.event_name || "Unknown Event",
      eventSlug: eventSlug,
      eventUrl: eventUrl,
      eventLogo: event?.logo?.public_url || event?.parent_event?.logo?.public_url || null,

      // Year & Location
      year: year,
      venue: finalVenue,
      dateStr: safeEventDate ? new Date(safeEventDate).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : null,

      // Matchup Info
      slug: row.slug,
      matchup: matchup,
      participants: mappedParticipants,
      matchFormat: row.match_format || "1v1",
      vocalFormat: row.vocal_format || "Acappella",
      primaryLanguage: row.primary_language || "Unknown",
      isPromo: row.is_promo || false,
      isTryout: row.is_tryout || false,
      guestHostName: row.guest_host_name || null,
      description: generatedDescription,

      // Metrics
      viewCount: viewCount,
      durationSeconds: durationSeconds,

      // Entities & Media
      host: host,
      division: division,
      judges: mappedJudges,
      coverImage: thumbnailUrl,
      posterUrl: resolvedPoster,
      tournament: tournamentData,

      // Aggregated Stats
      leagueStats,
      eventStats,
      tournamentStats,

      // Canonical Archive URL
      archiveUrl: archiveUrl
    };

    return new Response(JSON.stringify({ success: true, data: battleData }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
