import { LoadingState } from "@/components/ui/loading-state";
import { Suspense, cache } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";

import { Shield, Trophy, Languages } from "@/components/ui/icons";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { BattleContent } from "./battle-content";
import { processTranscriptionWords, processYoutubeTranscriptionWords } from "@/lib/utils/transcription";
import { getBaseUrl, formatMatchFormat, formatDurationISO } from "@/lib/utils";
import { resolveEventOrganizers, formatOrganizersLabel } from "@/lib/utils/event-organizers";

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

const getBattleBySlug = cache(async (slug: string) => {
  const supabase = await createClient();
  return supabase
    .from("battles")
    .select(`
      *,
      poster:poster_id(*),
      battle_posters(id, image_id, is_main, sort_order, image:images!image_id(*)),
      cover_image:cover_image_id(*),
      event:event_id(id, event_name, slug, city, country, venue_name, date, poster_id, poster:poster_id(*), logo_id, logo:logo_id(*), parent_event:parent_event_id(id, event_name, venue_name, city, country, poster_id, poster:poster_id(*), logo_id, logo:logo_id(*)), organization:organization_id(id, name, slug, logo_id, logo:logo_id(*), description, year_established, founder), event_organizations(organization_id, is_primary, sort_order, organization:organization_id(id, name, slug, logo_id, logo:logo_id(*), description, year_established, founder))),
      tournament_battles(stage, tournament:tournaments(id, name, slug, year, logo_id, logo:logo_id(*), series:series_id(id, name, slug))),
      division:division_id(id, name, slug),
      host:host_id(id, stage_name, slug),
      battle_participants(
        id,
        team_side,
        billed_as,
        guest_name,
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
          updated_at,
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
});

async function BattlePageFetcher({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { data: battle, error } = await getBattleBySlug(slug);

  if (error || !battle) {
    return notFound();
  }

  const supabase = await createClient();

  // Fetch total stats for the organization(s) in parallel for better performance
  const organizers = resolveEventOrganizers(battle.event);
  let orgStats: {
    battles: number;
    events: number;
    tournaments: number;
    byId: Record<string, { battles: number; events: number; tournaments: number }>;
    eventBattles: number;
    tournamentBattles: number;
    tournamentEmcees: number;
  } = { battles: 0, events: 0, tournaments: 0, byId: {}, eventBattles: 0, tournamentBattles: 0, tournamentEmcees: 0 };

  if (organizers.length > 0 && battle.event?.id) {
    const eventId = battle.event.id;

    const tournamentBattlesRow = Array.isArray(battle.tournament_battles) ? battle.tournament_battles[0] : battle.tournament_battles;
    const tournament = tournamentBattlesRow?.tournament;
    const tournamentId = tournament?.id;

    // Add tournament details to battle for compatibility
    battle.tournament = tournament;
    battle.tournament_stage = tournamentBattlesRow?.stage || null;

    const [{ count: eventBattleCount }, ...perOrgResults] = await Promise.all([
      supabase.from("battles").select("id", { count: "exact", head: true }).eq("event_id", eventId),
      ...organizers.map(async (org) => {
        const [{ data: orgEvents }, { data: coEvents }, { count: tournamentCount }] = await Promise.all([
          supabase.from("events").select("id").eq("organization_id", org.id),
          supabase.from("event_organizations").select("event_id").eq("organization_id", org.id),
          supabase.from("tournaments").select("id", { count: "exact", head: true }).eq("organization_id", org.id),
        ]);

        const evIds = Array.from(
          new Set([
            ...(orgEvents || []).map((e: any) => e.id),
            ...(coEvents || []).map((e: any) => e.event_id),
          ].filter(Boolean))
        );

        let battleCount = 0;
        if (evIds.length > 0) {
          const { count } = await supabase
            .from("battles")
            .select("id", { count: "exact", head: true })
            .in("event_id", evIds);
          battleCount = count || 0;
        }

        return {
          orgId: org.id,
          stats: {
            battles: battleCount,
            events: evIds.length,
            tournaments: tournamentCount || 0,
          },
        };
      }),
    ]);

    const byId: Record<string, { battles: number; events: number; tournaments: number }> = {};
    for (const entry of perOrgResults) {
      byId[entry.orgId] = entry.stats;
    }
    const primaryStats = byId[organizers[0].id] || { battles: 0, events: 0, tournaments: 0 };

    orgStats = {
      battles: primaryStats.battles,
      events: primaryStats.events,
      tournaments: primaryStats.tournaments,
      byId,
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
          .in("battle_id", trnBattles.map((b: any) => b.battle_id));
        orgStats.tournamentEmcees = emceeCount || 0;
      }
    }
  }

  const videoParts = (battle.battle_youtube_parts || [])
    .sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0));
  const primaryPart = videoParts[0] || null;
  const primaryVideo = primaryPart?.youtube_video ? (Array.isArray(primaryPart.youtube_video) ? primaryPart.youtube_video[0] : primaryPart.youtube_video) : null;

  // Map battle posters
  const rawPosters = Array.isArray(battle.battle_posters) ? battle.battle_posters : [];
  battle.posters = rawPosters
    .map((bp: any) => {
      const img = Array.isArray(bp.image) ? bp.image[0] : bp.image;
      if (!img) return null;
      return {
        id: bp.id,
        image_id: bp.image_id,
        is_main: Boolean(bp.is_main),
        sort_order: Number(bp.sort_order) || 0,
        public_url: img.public_url,
        storage_path: img.storage_path,
        alt_text: img.alt_text,
        caption: img.caption,
        credit: img.credit,
        source_url: img.source_url,
      };
    })
    .filter(Boolean)
    .sort((a: any, b: any) => a.sort_order - b.sort_order);

  if (battle.posters.length === 0 && battle.poster) {
    battle.posters = [{
      public_url: battle.poster.public_url,
      storage_path: battle.poster.storage_path,
      alt_text: battle.poster.alt_text,
      caption: battle.poster.caption,
      credit: battle.poster.credit,
      source_url: battle.poster.source_url,
      is_main: true,
      sort_order: 0,
    }];
  }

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
  const orgName = (organizers.length > 0 ? formatOrganizersLabel(organizers) : battle.event?.organization?.name) || "Bersus";
  const eventName = battle.event?.event_name || "Rap Battle";
  const defaultUrl = getBaseUrl();
  const battleUrl = `${defaultUrl}/battle/${slug}`;

  const videoObjectJsonLd = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: `${matchupText} · ${orgName} ${eventName}`,
    description: `Watch the full video, official judge decision, and synced lyrics for ${matchupText}.`,
    thumbnailUrl: [heroThumbnail, heroThumbnailFallback].filter(Boolean) as string[],
    uploadDate: battle.youtube_published_at || battle.effective_date || battle.created_at,
    embedUrl: primaryVideo ? `https://www.youtube.com/embed/${primaryVideo.youtube_id}` : undefined,
    duration: primaryVideo?.duration_seconds ? formatDurationISO(primaryVideo.duration_seconds) : undefined,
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
    <div className="min-h-[100dvh] bg-background text-foreground selection:bg-muted selection:text-foreground font-sans">
      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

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


    </div>
  );
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug } = await params;
  const { data: battle } = await getBattleBySlug(slug);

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
    acc[side].push(p.billed_as || p.emcee?.stage_name || p.guest_name || "");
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
  const organizers = resolveEventOrganizers(battle.event as any);
  const orgName = organizers.length > 0 ? formatOrganizersLabel(organizers) : (battle.event as any)?.organization?.name;
  const eventName = (battle.event as any)?.event_name;
  const contextSuffix = orgName && eventName ? ` · ${orgName} ${eventName}` : "";
  const title = `${matchupText}${contextSuffix}`;
  const absoluteTitle = `${title} · Bersus`;

  const winnersArray = Array.isArray(battle.winner) ? battle.winner : (battle.winner ? [battle.winner] : []);
  let winnerDisplay: string | null = null;
  if (winnersArray.includes("Draw")) winnerDisplay = "Draw";
  else if (winnersArray.includes("Unjudged")) winnerDisplay = "Unjudged";
  else if (winnersArray.length > 0) {
    const winners = participants.filter((p: any) => winnersArray.includes(p.team_side) && !p.is_unofficial);
    if (winners.length > 0) {
      winnerDisplay = winners.map((w: any) => w.billed_as || w.emcee?.stage_name || w.guest_name || "Unknown").join(" / ");
    }
  }
  if (!winnerDisplay) winnerDisplay = scoreDisplay ? "Draw" : "Unjudged";

  // Check if battle explicitly has a No Show winner
  const isNoShowWinner = winnersArray.includes("No Show");

  const eventDate = (battle.event as any)?.date ? new Date((battle.event as any).date) : null;
  const isUpcoming = eventDate ? eventDate > new Date() : false;

  let decisionText = "";
  if (scoreDisplay) {
    const scores = scoreDisplay.match(/\d+/g)?.map(Number) || [0, 0];
    const score1 = scores[0] || 0;
    const score2 = scores[1] || 0;
    const higherScore = Math.max(score1, score2);
    const lowerScore = Math.min(score1, score2);
    const formattedScore = `${higherScore}-${lowerScore}`;

    if (lowerScore === 0) decisionText = `, ${formattedScore}`;
    else if (higherScore === lowerScore) decisionText = `, ${formattedScore} tie`;
    else decisionText = `, ${formattedScore} split`;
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
    if (p.is_unofficial) return;
    const side = p.team_side;
    if (!officialTeams[side]) officialTeams[side] = [];
    officialTeams[side].push(p.billed_as || p.emcee?.stage_name || p.guest_name || "Unknown");
  });

  const teamNamesLists = Object.keys(officialTeams).sort().map(side => officialTeams[side]);

  const allEmceesNames = teamNamesLists.flat();
  const winners = winnerDisplay && winnerDisplay !== "Draw" && winnerDisplay !== "Unjudged" ? winnerDisplay.split(" / ") : [];
  const losers = allEmceesNames.filter((name: string) => !winners.includes(name));

  // Short context string: "League Event, Date"
  const contextParts = [orgName, eventName].filter(Boolean).join(" ");
  const shortDate = eventDate ? eventDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : "";
  const contextStr = [contextParts, shortDate].filter(Boolean).join(", ");

  let description = "";
  if (isUpcoming) {
    description = `${matchupText} — upcoming. ${contextStr}.`;
  } else if (!winnerDisplay || winnerDisplay === "Unjudged") {
    description = `${matchupText} — ${contextStr}. Watch on Bersus.`;
  } else if (winnerDisplay === "Draw") {
    description = `${matchupText} — Draw${decisionText}. ${contextStr}. Watch on Bersus.`;
  } else if (winners.length > 0 && losers.length > 0) {
    const isNoShowWinner = winnersArray.includes("No Show");
    if (isNoShowWinner) {
      description = `${formatNamesList(winners)} def. ${formatNamesList(losers)} (no-show). ${contextStr}. Watch on Bersus.`;
    } else {
      description = `${formatNamesList(winners)} def. ${formatNamesList(losers)}${decisionText}. ${contextStr}. Watch on Bersus.`;
    }
  } else {
    description = `${matchupText} — ${contextStr}. Watch on Bersus.`;
  }

  // 5. Setup dynamic openGraph and twitter images using cover image or YouTube thumbnail
  const coverImageUrl = battle.cover_image?.public_url || null;
  const videoParts = (battle.battle_youtube_parts || [])
    .sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0));
  const primaryPart = videoParts[0] || null;
  const primaryVideo = primaryPart?.youtube_video || null;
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
