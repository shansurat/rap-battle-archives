import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";

import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import { Shield, Trophy, Languages } from "@/components/ui/icons";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { BattleContent } from "./battle-content";
import { processTranscriptionWords, processYoutubeTranscriptionWords } from "@/lib/utils/transcription";
import { getBaseUrl } from "@/lib/utils";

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
  const { slug } = await params;
  const supabase = await createClient();

  const { data: battle, error } = await supabase
    .from("battles")
    .select(`
      *,
      poster:poster_id(*),
      event:event_id(id, event_name, slug, city, country, date, poster_id, poster:poster_id(*), logo_id, logo:logo_id(*), parent_event:parent_event_id(id, event_name, logo_id, logo:logo_id(*)), organization:organization_id(id, name, slug, logo_id, logo:logo_id(*), description, year_established, founder)),
      tournament_battles(stage, tournament:tournaments(id, name, slug, year, logo_id, logo:logo_id(*), series:series_id(id, name, slug))),
      division:division_id(id, name, slug),
      host:host_id(id, stage_name, slug),
      battle_participants(
        id,
        team_side,
        billed_as,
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
  
  const scoreDisplay = teamList.length === 2 
    ? `${score[Object.keys(teams).sort()[0]] || 0} - ${score[Object.keys(teams).sort()[1]] || 0}`
    : null;
  const heroThumbnail = primaryVideo ? `https://img.youtube.com/vi/${primaryVideo.youtube_id}/maxresdefault.jpg` : null;
  const heroThumbnailFallback = primaryVideo ? `https://img.youtube.com/vi/${primaryVideo.youtube_id}/hqdefault.jpg` : null;

  // Calculate matchup text for JSON-LD
  const matchupText = teamList.map(team => team.map((p: any) => p.emcee?.stage_name || p.billed_as).join(" / ")).join(" vs ");
  const orgName = battle.event?.organization?.name || "RBA";
  const eventName = battle.event?.event_name || "Rap Battle";
  const defaultUrl = getBaseUrl();
  const battleUrl = `${defaultUrl}/battle/${slug}`;

  const videoObjectJsonLd = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: `${matchupText} | ${orgName} ${eventName}`,
    description: `Watch the full video, official judge decision, and synced lyrics for ${matchupText}.`,
    thumbnailUrl: heroThumbnail ? [heroThumbnail, heroThumbnailFallback] : [],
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

  return (
    <div className="min-h-[100dvh] bg-black text-white selection:bg-white text-black/30 font-sans">
      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Suspense fallback={<div className="h-20 border-b border-neutral-900 bg-black/70" />}>
        <SiteHeader />
      </Suspense>

      
      <BattleContent 
        battle={battle}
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
      event:event_id(event_name, organization:organization_id(name)),
      battle_participants(
        team_side,
        billed_as,
        emcee:emcee_id(stage_name)
      ),
      battle_youtube_parts(
        youtube_video:youtube_video_id(youtube_id)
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
    acc[side].push(p.emcee?.stage_name || p.billed_as || "");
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
  const scoreDisplay = teamList.length === 2 
    ? `${score[Object.keys(teams).sort()[0]] || 0}-${score[Object.keys(teams).sort()[1]] || 0}`
    : null;

  // 3. Metadata Context
  const orgName = (battle.event as any)?.organization?.name;
  const eventName = (battle.event as any)?.event_name;
  const contextSuffix = orgName && eventName ? ` | ${orgName} ${eventName}` : "";
  const title = `${matchupText}${contextSuffix}`;
  const absoluteTitle = `${title} ▪ RBA`;

  // 4. Description Composition
  const dateStr = battle.date ? ` on ${new Date(battle.date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}` : "";
  const scoreStr = scoreDisplay ? ` (Score: ${scoreDisplay})` : "";
  const description = `Watch the full video, official judge decision${scoreStr}, detailed stats, and line-by-line synced lyric transcriptions for ${matchupText}${dateStr} at ${orgName || "RBA"} ${eventName || ""}.`;

  // 5. OpenGraph Images are automatically handled by opengraph-image.tsx
  // We don't need to specify them here unless we want to fallback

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
    },
    twitter: {
      card: "summary_large_image",
      title: absoluteTitle,
      description,
    }
  };
}
