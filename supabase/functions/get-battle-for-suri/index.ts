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

export const GET_BATTLE_SELECT = `
  id,
  slug,
  name,
  match_format,
  vocal_format,
  primary_language,
  winner,
  is_promo,
  is_tryout,
  guest_host_name,
  poster:poster_id(public_url),
  cover_image:cover_image_id(public_url),
  battle_youtube_parts!inner(
    youtube_video:youtube_video_id!inner(youtube_id)
  ),
  host:host_id(slug, stage_name, avatar:avatar_id(public_url)),
  division:division_id(name),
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
    year,
    date,
    venue_name,
    city,
    country,
    logo:logo_id(public_url),
    poster:poster_id(public_url),
    parent_event:parent_event_id(
      logo:logo_id(public_url),
      poster:poster_id(public_url),
      venue_name,
      city,
      country,
      date,
      year
    ),
    organization:organization_id(id, name, logo:logo_id(public_url))
  ),
  tournament_battles(
    stage,
    tournament:tournaments(
      id,
      name,
      year,
      logo:logo_id(public_url),
      organization:organization_id(id, name, logo:logo_id(public_url))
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
      if (error.code === 'PGRST116') {
        // No rows returned
        return new Response(JSON.stringify({ error: "Battle not found" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 404,
        });
      }
      throw error;
    }

    // Mapping logic
    const event = Array.isArray(row.event) ? row.event[0] : row.event;
    const tournamentBattlesRow = Array.isArray(row.tournament_battles) ? row.tournament_battles[0] : row.tournament_battles;
    const tournament = tournamentBattlesRow?.tournament;
    const tournamentStage = tournamentBattlesRow?.stage || null;

    const org = (event?.organization && (Array.isArray(event.organization) ? event.organization[0] : event.organization)) ||
      (tournament?.organization && (Array.isArray(tournament.organization) ? tournament.organization[0] : tournament.organization));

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
        isDraw: Array.isArray(row.winner) ? row.winner.includes('Draw') : false,
        billedAs: p.billed_as || null,
        isUnofficial: p.is_unofficial || false,
        slug: emcee?.slug || null,
        avatarUrl: emcee?.avatar?.public_url || null,
        crews: Array.isArray(p.battle_participant_crews) ? p.battle_participant_crews.map(c => c.crew?.name).filter(Boolean) : []
      };
    });

    const battleTitle = row.name || (row.slug ? formatBattleTitle(row.slug) : "Untitled Battle");
    const matchup = row.name ? row.name : battleTitle;

    const battlePoster = Array.isArray(row.poster) ? row.poster[0] : row.poster;
    const eventPoster = event?.poster || event?.parent_event?.poster;
    const poster = battlePoster || eventPoster;

    const coverImage = Array.isArray(row.cover_image) ? row.cover_image[0] : row.cover_image;
    const thumbnailUrl = coverImage?.public_url || poster?.public_url || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

    const safeEventDateStr = event?.date || event?.parent_event?.date;
    const safeEventDate = safeEventDateStr ? (typeof safeEventDateStr === 'string' ? safeEventDateStr.replace(" ", "T") : safeEventDateStr) : null;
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
        avatarUrl: emcee?.avatar?.public_url || judge?.guest_image_url || null,
      };
    });

    const archiveUrl = `https://rap-battle-archives.vercel.app/battles/${row.slug}`;

    let tournamentData = null;
    if (tournament) {
      tournamentData = {
        id: tournament.id || null,
        name: tournament.name || "",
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

    if (orgId) {
      promises.push(
        supabase.from("organizations")
          .select("events(id, battles(id)), tournaments(id)")
          .eq("id", orgId)
          .single()
          .then(({ data }) => {
            if (data) {
              const eventsCount = Array.isArray(data.events) ? data.events.length : 0;
              const tournamentsCount = Array.isArray(data.tournaments) ? data.tournaments.length : 0;
              let battlesCount = 0;
              if (Array.isArray(data.events)) {
                data.events.forEach((ev: any) => {
                  if (Array.isArray(ev.battles)) battlesCount += ev.battles.length;
                });
              }
              leagueStats = { eventsCount, tournamentsCount, battlesCount };
            }
          })
      );
    }

    if (evId) {
      promises.push(
        supabase.from("events")
          .select("venue_name, city, country, date, year, parent_event:parent_event_id(venue_name, city, country, date, year), battles(id, tournament_id)")
          .eq("id", evId)
          .single()
          .then(({ data }) => {
            if (data) {
              let battlesCount = 0;
              let tournamentBattlesCount = 0;
              if (Array.isArray(data.battles)) {
                battlesCount = data.battles.length;
                tournamentBattlesCount = data.battles.filter((b: any) => b.tournament_id !== null).length;
              }

              const pe = data.parent_event || {};
              const venue = data.venue_name || pe.venue_name || null;
              const city = data.city || pe.city || null;
              const country = data.country || pe.country || null;
              const date = data.date || pe.date || null;
              const year = data.year || pe.year || null;

              let locationParts = [];
              if (venue) locationParts.push(venue);
              if (city) locationParts.push(city);
              const location = locationParts.join(", ") || "Unknown Location";

              eventStats = {
                battlesCount,
                tournamentBattlesCount,
                venue,
                location,
                date,
                year
              };
            }
          })
      );
    }

    if (tId) {
      promises.push(
        supabase.from("tournaments")
          .select("tournament_battles(id)")
          .eq("id", tId)
          .single()
          .then(({ data }) => {
            if (data) {
              tournamentStats = { battlesCount: Array.isArray(data.tournament_battles) ? data.tournament_battles.length : 0 };
            }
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

    const contextParts = [org?.name, event?.event_name].filter(Boolean).join("'s ");
    const eventDateObj = safeEventDate ? new Date(safeEventDate) : null;
    const longDate = eventDateObj ? eventDateObj.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : "";

    let locationParts = [];
    if (event?.venue_name) locationParts.push(event.venue_name);
    if (event?.city) locationParts.push(event.city);
    if (event?.country) locationParts.push(event.country);
    const locationStr = locationParts.join(", ");

    const rawMatchFormat = row.match_format || "1v1";
    const isNoShowFormat = rawMatchFormat.toLowerCase().includes("noshow");
    
    // Correct format string cleaning and capitalization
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

    // Host, Division, Tournament string
    let hostContext = [];
    const hostName = row.guest_host_name || (Array.isArray(row.host) ? row.host[0]?.name : row.host?.name);
    if (hostName) hostContext.push(`hosted by ${hostName}`);

    const divisionName = Array.isArray(row.division) ? row.division[0]?.name : row.division?.name;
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
      generatedDescription = `Upcoming ${languageStr}${formatName} ${matchFormatName} rap battle between ${matchupTextStr}. Scheduled for ${longDate}${locationStr ? ` at ${locationStr}` : ''}.`;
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
        const decisionSuffix = decisionText ? ` in a ${decisionText.replace(', ', '')} decision` : "";
        generatedDescription += `${formatNamesList(winnersNames)} emerged victorious, defeating ${formatNamesList(losersNames)}${decisionSuffix}.`;
      }
    } else if (!winnerDisplay || winnerDisplay === "Unjudged") {
      generatedDescription += `This was an unjudged promotional exhibition match.`;
    }
    // --- End Synopsis Generation ---

    // Build main venue string with city
    const mainVenueName = event?.venue_name || event?.parent_event?.venue_name || null;
    const mainCity = event?.city || event?.parent_event?.city || null;
    let mainVenueParts = [];
    if (mainVenueName) mainVenueParts.push(mainVenueName);
    if (mainCity) mainVenueParts.push(mainCity);
    const finalVenue = mainVenueParts.length > 0 ? mainVenueParts.join(", ") : "Unknown Venue";

    const battleData = {
      leagueId: org?.id || null,
      league: org?.name || "Unknown League",
      leagueLogo: org?.logo?.public_url || null,
      eventId: event?.id || null,
      event: event?.event_name || "Unknown Event",
      eventLogo: event?.logo?.public_url || event?.parent_event?.logo?.public_url || null,
      year: year,
      venue: finalVenue,
      dateStr: safeEventDate ? new Date(safeEventDate).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : null,
      matchup: matchup,
      participants: mappedParticipants,
      matchFormat: row.match_format || "1v1",
      vocalFormat: row.vocal_format || "Acappella",
      primaryLanguage: row.primary_language || "Unknown",
      isPromo: row.is_promo || false,
      isTryout: row.is_tryout || false,
      guestHostName: row.guest_host_name || null,
      description: generatedDescription,
      host: Array.isArray(row.host) ? row.host[0] : row.host || null,
      division: Array.isArray(row.division) ? row.division[0] : row.division || null,
      judges: mappedJudges,
      coverImage: thumbnailUrl,
      posterUrl: poster?.public_url || null,
      tournament: tournamentData,
      leagueStats,
      eventStats,
      tournamentStats,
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
