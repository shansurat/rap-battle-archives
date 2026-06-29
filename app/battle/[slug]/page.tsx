import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";

import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/global/site-footer";
import { Shield, Trophy, Languages } from "@/components/ui/icons";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { BattleContent } from "./battle-content";
import { processTranscriptionWords, processYoutubeTranscriptionWords } from "@/lib/utils/transcription";
import { getBaseUrl, formatMatchFormat } from "@/lib/utils";

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default async function BattlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<LoadingState />}>
      <BattlePageFetcher params={params} />
    </Suspense>
  );
}

async function BattlePageFetcher({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: battle, error } = await supabase
    .from("battles")
    .select(`
      *,
      poster:poster_id(*),
      cover_image:cover_image_id(*),
      event:event_id(id, event_name, slug, city, country, venue_name, date, poster_id, poster:poster_id(*), logo_id, logo:logo_id(*), parent_event:parent_event_id(id, event_name, venue_name, city, country, logo_id, logo:logo_id(*)), organization:organization_id(id, name, slug, logo_id, logo:logo_id(*), description, year_established, founder)),
      tournament_battles(stage, tournament:tournaments(id, name, slug, year, logo_id, logo:logo_id(*), series:series_id(id, name, slug))),
      division:division_id(id, name, slug),
      host:host_id(id, stage_name, slug),
      battle_participants(
        id,
        team_side,
        billed_as,
        is_unofficial,
        emcee:emcee_id(id, stage_name, slug, avatar_id, avatar:avatar_id(*)),
        battle_participant_crews(
          crew:crew_id(id, name, slug)
        )
      ),
      battle_youtube_parts(
        part_index,
        part_label,
        youtube_video:youtube_video_id(
          id, 
          youtube_id, 
          youtube_title,
          view_count, 
          duration_seconds,
          published_at,
          youtube_video_transcriptions(full_text, utterances, words),
          video_chapters(*)
        )
      ),
      battle_judgments(
        voted_for_team,
        judge:judge_id(
          id,
          emcee_id,
          guest_name,
          guest_image_url,
          emcee:emcee_id(
            id,
            stage_name,
            slug,
            avatar:avatar_id(storage_path)
          )
        )
      ),
      transcriptions(
        emcee_id,
        round_name,
        lyrics,
        timestamp_start,
        timestamp_end,
        is_rebuttal
      )
    `)
    .eq("slug", slug)
    .single();

  if (error || !battle) {
    return notFound();
  }

  // Fetch total stats for the organization in parallel for better performance
  let orgStats = { battles: 0, events: 0, tournaments: 0, eventBattles: 0, tournamentBattles: 0, tournamentEmcees: 0 };
  
  if (battle.event?.organization?.id) {
    const orgId = battle.event.organization.id;
    const eventId = battle.event.id;
    
    const tournamentBattlesRow = Array.isArray(battle.tournament_battles) ? battle.tournament_battles[0] : battle.tournament_battles;
    const tournament = tournamentBattlesRow?.tournament;
    const tournamentId = tournament?.id;
    
    // Add tournament details to battle for compatibility
    battle.tournament = tournament;
    battle.tournament_stage = tournamentBattlesRow?.stage || null;

    // Execute independent queries in parallel
    const [
      { data: orgEvents },
      { count: eventCount },
      { count: tournamentCount },
      { count: eventBattleCount }
    ] = await Promise.all([
      supabase.from("events").select("id").eq("organization_id", orgId),
      supabase.from("events").select("id", { count: "exact", head: true }).eq("organization_id", orgId),
      supabase.from("tournaments").select("id", { count: "exact", head: true }).eq("organization_id", orgId),
      supabase.from("battles").select("id", { count: "exact", head: true }).eq("event_id", eventId)
    ]);

    let battleCount = 0;
    if (orgEvents && orgEvents.length > 0) {
      const { count } = await supabase
        .from("battles")
        .select("id", { count: "exact", head: true })
        .in("event_id", orgEvents.map(e => e.id));
      battleCount = count || 0;
    }

    orgStats = { 
      battles: battleCount, 
      events: eventCount || 0, 
      tournaments: tournamentCount || 0,
      eventBattles: eventBattleCount || 0,
      tournamentBattles: 0,
      tournamentEmcees: 0
    };

    if (tournamentId) {
      const { data: trnBattles } = await supabase
        .from("tournament_battles")
        .select("battle_id")
        .eq("tournament_id", tournamentId)
        .not("battle_id", "is", null);
      
      if (trnBattles && trnBattles.length > 0) {
        orgStats.tournamentBattles = trnBattles.length;
        const { count: emceeCount } = await supabase
          .from("battle_participants")
          .select("emcee_id", { count: "exact", head: true })
          .in("battle_id", trnBattles.map(b => b.battle_id));
        orgStats.tournamentEmcees = emceeCount || 0;
      }
    }
  }

  const videoParts = (battle.battle_youtube_parts || [])
    .sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0));
  const primaryPart = videoParts[0] || null;
  const primaryVideo = primaryPart?.youtube_video ? (Array.isArray(primaryPart.youtube_video) ? primaryPart.youtube_video[0] : primaryPart.youtube_video) : null;

  // Calculate fallback date exactly like the list page
  const youtubePublishedAt = primaryVideo?.published_at || null;
  const rawDate = battle.event?.date || youtubePublishedAt || battle.created_at;
  battle.effective_date = typeof rawDate === 'string' ? rawDate.replace(" ", "T") : rawDate;
  battle.youtube_published_at = typeof youtubePublishedAt === 'string' ? youtubePublishedAt.replace(" ", "T") : youtubePublishedAt;

  const participants = battle.battle_participants || [];
  const judgments = battle.battle_judgments || [];
  const transcriptions = battle.transcriptions || [];
  
  // If no curated transcriptions, try to use raw YouTube transcripts
  let rawTranscription = null;
  let processedLines: any[] = [];

  if (transcriptions.length === 0 && primaryVideo?.youtube_video_transcriptions) {
    const ytTrans = primaryVideo.youtube_video_transcriptions;
    rawTranscription = Array.isArray(ytTrans) ? ytTrans[0] : ytTrans;
    
    if (rawTranscription?.words) {
      const isYoutube = rawTranscription.words.some((w: any) => w.isLineBreak !== undefined);
      processedLines = isYoutube
        ? processYoutubeTranscriptionWords(rawTranscription.words)
        : processTranscriptionWords(rawTranscription.words);
    }
  } else if (transcriptions.length > 0) {
    processedLines = transcriptions;
  }
  
  // Group by team
  const teams = participants.reduce((acc: any, p: any) => {
    const side = p.team_side || "1";
    if (!acc[side]) acc[side] = [];
    acc[side].push(p);
    return acc;
  }, {});

  const teamList = Object.keys(teams).sort().map(side => teams[side]);

  // Calculate score
  const score: Record<string, number> = {};
  judgments.forEach((j: any) => {
    const side = j.voted_for_team;
    if (side) {
      score[side] = (score[side] || 0) + 1;
    }
  });
  
  const scoreDisplay = (teamList.length === 2 && judgments.length > 0)
    ? `${score[Object.keys(teams).sort()[0]] || 0} - ${score[Object.keys(teams).sort()[1]] || 0}`
    : null;
  const coverImageUrl = battle.cover_image?.public_url || null;
  const heroThumbnail = coverImageUrl || (primaryVideo ? `https://img.youtube.com/vi/${primaryVideo.youtube_id}/maxresdefault.jpg` : null);
  const heroThumbnailFallback = coverImageUrl ? null : (primaryVideo ? `https://img.youtube.com/vi/${primaryVideo.youtube_id}/hqdefault.jpg` : null);

  // Calculate matchup text for JSON-LD
  const matchupText = teamList.map(team => team.map((p: any) => p.billed_as || p.emcee?.stage_name).join(" / ")).join(" vs ");
  const orgName = battle.event?.organization?.name || "RBA";
  const eventName = battle.event?.event_name || "Rap Battle";
  const defaultUrl = getBaseUrl();
  const battleUrl = `${defaultUrl}/battle/${slug}`;

  const videoObjectJsonLd = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: `${matchupText} ▪ ${orgName} ${eventName}`,
    description: `Watch the full video, official judge decision, and synced lyrics for ${matchupText}.`,
    thumbnailUrl: [heroThumbnail, heroThumbnailFallback].filter(Boolean) as string[],
    uploadDate: battle.youtube_published_at || battle.effective_date || battle.created_at,
    embedUrl: primaryVideo ? `https://www.youtube.com/embed/${primaryVideo.youtube_id}` : undefined,
    duration: primaryVideo?.duration_seconds ? `PT${primaryVideo.duration_seconds}S` : undefined,
    publisher: {
      "@type": "Organization",
      name: orgName,
      logo: {
        "@type": "ImageObject",
        url: `${defaultUrl}/favicon.ico`,
      }
    },
    ...(battle.event?.date ? {
      "publication": {
        "@type": "BroadcastEvent",
        "name": eventName,
        "isLiveBroadcast": false,
        "startDate": battle.event.date,
      }
    } : {})
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": defaultUrl
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Battles",
        "item": `${defaultUrl}/battles`
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": matchupText,
        "item": battleUrl
      }
    ]
  };

  const jsonLd = [breadcrumbJsonLd, videoObjectJsonLd];

  const { data: { user } } = await supabase.auth.getUser();

  return (
    <div className="min-h-[100dvh] bg-black text-white selection:bg-white text-black/30 font-sans">
      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Suspense fallback={<div className="h-20 border-b border-neutral-900 bg-black/70" />}>
      </Suspense>

      
      <BattleContent 
        battle={battle}
        user={user}
        teamList={teamList}
        judgments={judgments}
        transcriptions={transcriptions}
        rawTranscription={rawTranscription}
        processedLines={processedLines}
        scoreDisplay={scoreDisplay}
        videoParts={videoParts}
        primaryVideo={primaryVideo}
        heroThumbnail={heroThumbnail}
        heroThumbnailFallback={heroThumbnailFallback}
        orgStats={orgStats}
      />

      <SiteFooter />
    </div>
  );
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: battle } = await supabase
    .from("battles")
    .select(`
      *,
      cover_image:cover_image_id(public_url),
      event:event_id(event_name, venue_name, organization:organization_id(name)),
      division:division_id(name),
      tournament_battles(stage, tournament:tournaments(name, year)),
      battle_participants(
        team_side,
        billed_as,
        emcee:emcee_id(stage_name)
      ),
      battle_youtube_parts(
        part_index,
        youtube_video:youtube_video_id(youtube_id, view_count, youtube_video_transcriptions(id))
      ),
      battle_judgments(voted_for_team)
    `)
    .eq("slug", slug)
    .single();

  if (!battle) {
    return {
      title: "Battle Not Found",
      description: "The requested rap battle could not be found.",
    };
  }

  // 1. Resolve Matchup Name
  const participants = battle.battle_participants || [];
  const teams = participants.reduce((acc: any, p: any) => {
    const side = p.team_side || "1";
    if (!acc[side]) acc[side] = [];
    acc[side].push(p.billed_as || p.emcee?.stage_name || "");
    return acc;
  }, {});

  const teamList = Object.keys(teams).sort().map(side => teams[side].join(" / "));
  const matchupText = teamList.join(" vs ");

  // 2. Score Calculation
  const judgments = battle.battle_judgments || [];
  const score: Record<string, number> = {};
  judgments.forEach((j: any) => {
    const side = j.voted_for_team;
    if (side) score[side] = (score[side] || 0) + 1;
  });
  const scoreDisplay = (teamList.length === 2 && judgments.length > 0)
    ? `${score[Object.keys(teams).sort()[0]] || 0}-${score[Object.keys(teams).sort()[1]] || 0}`
    : null;

  // 3. Metadata Context
  const orgName = (battle.event as any)?.organization?.name;
  const eventName = (battle.event as any)?.event_name;
  const contextSuffix = orgName && eventName ? ` ▪ ${orgName} ${eventName}` : "";
  const title = `${matchupText}${contextSuffix}`;
  const absoluteTitle = `${title} ▪ RBA`;

  const winnersArray = Array.isArray(battle.winner) ? battle.winner : (battle.winner ? [battle.winner] : []);
  let winnerDisplay: string | null = null;
  if (winnersArray.includes("Draw")) winnerDisplay = "Draw";
  else if (winnersArray.includes("Unjudged")) winnerDisplay = "Unjudged";
  else if (winnersArray.length > 0) {
    const winners = participants.filter((p: any) => winnersArray.includes(p.team_side) && !p.is_unofficial);
    if (winners.length > 0) {
      winnerDisplay = winners.map((w: any) => w.billed_as || w.emcee?.stage_name || "Unknown").join(" / ");
    }
  }
  if (!winnerDisplay) winnerDisplay = scoreDisplay ? "Draw" : "Unjudged";

  // 4. Description Composition
  const isPromo = battle.is_promo;
  const isTryout = battle.is_tryout;
  
  // Check if battle explicitly has a No Show winner OR any participant is marked unofficial
  const isNoShowWinner = winnersArray.includes("No Show");
  const hasUnofficial = battle.battle_participants?.some((p: any) => p.is_unofficial);
  const isNoShow = isNoShowWinner || hasUnofficial;
  
  // Aggregate view count from all youtube parts
  const totalViews = (battle.battle_youtube_parts || []).reduce((acc: number, p: any) => acc + (p.youtube_video?.view_count || 0), 0);
  const isViral = totalViews > 1000000;
  
  const isClassic = battle.effective_date && (new Date().getFullYear() - new Date(battle.effective_date).getFullYear()) >= 10;
  const language = battle.primary_language ? battle.primary_language : "";
  const format = battle.match_format ? formatMatchFormat(battle.match_format) : "1v1";
  const vocal = battle.vocal_format ? ` (${battle.vocal_format.replace('_', ' ').toLowerCase()})` : "";
  
  const adjectives = [
    isClassic ? "classic" : "",
    isViral ? "viral" : "",
    isPromo ? "promotional" : "",
    isTryout ? "tryout" : "",
    language,
    format
  ].filter(Boolean).join(" ");

  const venueName = (battle.event as any)?.venue_name;
  const locationStr = orgName && eventName ? ` at ${orgName}'s ${eventName}` : (eventName ? ` at ${eventName}` : "");
  const venueStr = venueName ? `, held at ${venueName}` : "";
  
  const eventDate = (battle.event as any)?.date ? new Date((battle.event as any).date) : null;
  const isUpcoming = eventDate ? eventDate > new Date() : false;
  
  const dateStr = eventDate 
    ? (isUpcoming ? " scheduled for " : " on ") + eventDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) 
    : "";

  const trnBattles = Array.isArray(battle.tournament_battles) ? battle.tournament_battles[0] : battle.tournament_battles;
  const tournament = trnBattles?.tournament;
  const division = battle.division;
  
  let tournamentStr = "";
  if (tournament) {
    const stage = trnBattles?.stage ? `${trnBattles.stage} matchup` : "matchup";
    const tournamentYearStr = tournament.year && !tournament.name.includes(String(tournament.year)) ? ` ${tournament.year}` : "";
    tournamentStr = ` This was a ${stage} in the ${tournament.name}${tournamentYearStr} tournament`;
    if (division) tournamentStr += ` (${division.name} Division)`;
    tournamentStr += ".";
  } else if (division) {
    tournamentStr = ` This was a ${division.name} Division matchup.`;
  }

  // Check for transcriptions
  const hasTranscriptions = (battle.battle_youtube_parts || []).some((p: any) => p.youtube_video?.youtube_video_transcriptions && p.youtube_video.youtube_video_transcriptions.length > 0);
  
  const scoreStr = scoreDisplay ? `official judge decisions` : `official judge decisions`;
  const archivesSuffix = hasTranscriptions 
    ? `View full battle statistics, ${scoreStr}, and lyric transcriptions on Rap Battle Archives.`
    : `View full battle statistics and ${scoreStr} on Rap Battle Archives.`;

  let decisionText = "";
  if (scoreDisplay) {
    const scores = scoreDisplay.match(/\d+/g)?.map(Number) || [0, 0];
    const score1 = scores[0] || 0;
    const score2 = scores[1] || 0;
    const higherScore = Math.max(score1, score2);
    const lowerScore = Math.min(score1, score2);
    const formattedScore = `${higherScore}-${lowerScore}`;

    if (lowerScore === 0) decisionText = ` in a unanimous ${formattedScore} decision`;
    else if (higherScore === lowerScore) decisionText = ` in a ${formattedScore} tie`;
    else decisionText = ` by a ${formattedScore} split decision`;
  }

  const formatNamesList = (names: string[]) => {
    if (!names || names.length === 0) return "";
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} and ${names[1]}`;
    return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
  };

  // Filter out unofficial participants for the narrative text
  const officialTeams: Record<string, string[]> = {};
  participants.forEach((p: any) => {
    if (p.is_unofficial) return; // Skip unofficial participants
    const side = p.team_side;
    if (!officialTeams[side]) officialTeams[side] = [];
    officialTeams[side].push(p.billed_as || p.emcee?.stage_name || "Unknown");
  });

  const teamNamesLists = Object.keys(officialTeams).sort().map(side => officialTeams[side]);
  let formattedMatchup = "";
  if (teamNamesLists.length === 2) {
    const hasMultiple = teamNamesLists.some(t => t.length > 1);
    const formattedSides = teamNamesLists.map(t => formatNamesList(t));
    formattedMatchup = formattedSides.join(hasMultiple ? ", and " : " and ");
  } else {
    formattedMatchup = formatNamesList(teamNamesLists.map(t => formatNamesList(t)));
  }

  let description = "";
  const allEmceesNames = teamNamesLists.flat();
  const winners = winnerDisplay && winnerDisplay !== "Draw" && winnerDisplay !== "Unjudged" ? winnerDisplay.split(" / ") : [];
  const losers = allEmceesNames.filter((name: string) => !winners.includes(name));

  if (isUpcoming) {
    description = `An upcoming ${adjectives} rap battle between ${formattedMatchup}${vocal}${locationStr}${venueStr}${dateStr}.${tournamentStr} View details on Rap Battle Archives.`;
  } else if (!winnerDisplay || winnerDisplay === "Unjudged") {
    description = `The ${adjectives} rap battle between ${formattedMatchup}${vocal}${locationStr}${venueStr}${dateStr}.${tournamentStr} ${archivesSuffix}`;
  } else {
    // Explicit Draw check
    if (winnerDisplay === "Draw" && decisionText) {
      const drawText = decisionText;
      description = `A Draw between ${formattedMatchup}${drawText} in a ${adjectives} rap battle${vocal}${locationStr}${venueStr}${dateStr}.${tournamentStr} ${archivesSuffix}`;
    } else if (winners.length > 0 && losers.length > 0) {
      if (isNoShowWinner) {
        description = `${formatNamesList(winners)} won by default (no-show) against ${formatNamesList(losers)} in a ${adjectives} rap battle${vocal}${locationStr}${venueStr}${dateStr}.${tournamentStr} ${archivesSuffix}`;
      } else {
        description = `${formatNamesList(winners)} defeated ${formatNamesList(losers)}${decisionText} in a ${adjectives} rap battle${vocal}${locationStr}${venueStr}${dateStr}.${tournamentStr} ${archivesSuffix}`;
      }
    } else {
      description = `The ${adjectives} rap battle between ${formattedMatchup}${vocal}${locationStr}${venueStr}${dateStr}.${tournamentStr} ${archivesSuffix}`;
    }
  }

  // 5. Setup dynamic openGraph and twitter images using cover image or YouTube thumbnail
  const coverImageUrl = battle.cover_image?.public_url || null;
  const videoParts = (battle.battle_youtube_parts || [])
    .sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0));
  const primaryPart = videoParts[0] || null;
  const primaryVideo = primaryPart?.youtube_video ? (Array.isArray(primaryPart.youtube_video) ? primaryPart.youtube_video[0] : primaryPart.youtube_video) : null;
  const heroThumbnail = coverImageUrl || (primaryVideo ? `https://img.youtube.com/vi/${primaryVideo.youtube_id}/maxresdefault.jpg` : null);
  const heroThumbnailFallback = coverImageUrl ? null : (primaryVideo ? `https://img.youtube.com/vi/${primaryVideo.youtube_id}/hqdefault.jpg` : null);

  return {
    title,
    description,
    alternates: {
      canonical: `/battle/${slug}`,
    },
    openGraph: {
      title: absoluteTitle,
      description,
      type: "video.other",
      images: heroThumbnail ? [
        {
          url: heroThumbnail,
          width: 1200,
          height: 630,
          alt: matchupText,
        }
      ] : (heroThumbnailFallback ? [
        {
          url: heroThumbnailFallback,
          width: 480,
          height: 360,
          alt: matchupText,
        }
      ] : []),
    },
    twitter: {
      card: "summary_large_image",
      title: absoluteTitle,
      description,
      images: heroThumbnail ? [heroThumbnail] : (heroThumbnailFallback ? [heroThumbnailFallback] : []),
    }
  };
}
