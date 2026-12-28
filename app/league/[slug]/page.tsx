import { LoadingState } from "@/components/ui/loading-state";
import { Suspense, cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getBaseUrl, getStorageUrl } from "@/lib/utils";
import { resolveEventOrganizers } from "@/lib/utils/event-organizers";
import { LeagueContent } from "./league-content";
import {
  LeagueData,
  LeagueBattle,
  LeagueEvent,
  LeagueTournament,
  LeagueEmcee,
  LeagueStats,
} from "./components/types";

interface LeaguePageProps {
  params: Promise<{
    slug: string;
  }>;
}

// Cached fetcher for complete league data and related archives
const getLeagueArchiveData = cache(async (slug: string) => {
  const supabase = await createClient();

  // 1. Fetch organization
  const { data: org, error: orgError } = await supabase
    .from("organizations")
    .select(`
      id,
      name,
      slug,
      aliases,
      description,
      status,
      founder,
      country,
      year_established,
      organization_type,
      operating_status,
      socials,
      logo_id,
      logo:images!logo_id (
        id,
        public_url,
        storage_path,
        alt_text
      ),
      divisions (
        id,
        name,
        slug,
        status,
        description
      ),
      youtube_channels (
        id,
        channel_id,
        channel_title,
        channel_handle,
        view_count,
        subscriber_count,
        video_count,
        thumbnail_url
      )
    `)
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (orgError || !org) {
    return null;
  }

  const orgId = org.id;

  const LEAGUE_EVENT_SELECT = `
    id,
    event_name,
    slug,
    date,
    year,
    venue_name,
    city,
    country,
    status,
    poster_id,
    poster:images!poster_id (
      id,
      public_url,
      storage_path,
      alt_text
    ),
    logo_id,
    logo:images!logo_id (
      id,
      public_url,
      storage_path,
      alt_text
    ),
    event_organizations (
      organization_id,
      is_primary,
      sort_order,
      organization:organizations (
        id,
        name,
        slug
      )
    )
  `;

  // 2. Fetch direct events, co-organized event IDs, tournaments, and emcee_leagues in parallel
  const [
    { data: directEventsData },
    { data: junctionEventRows },
    { data: tournamentsData },
    { data: emceeLeaguesData },
  ] = await Promise.all([
    supabase
      .from("events")
      .select(LEAGUE_EVENT_SELECT)
      .eq("organization_id", orgId)
      .eq("status", "published")
      .order("date", { ascending: false, nullsFirst: false }),

    supabase
      .from("event_organizations")
      .select("event_id")
      .eq("organization_id", orgId),

    supabase
      .from("tournaments")
      .select(`
        id,
        name,
        slug,
        year,
        status,
        logo_id,
        logo:images!logo_id (
          public_url,
          storage_path,
          alt_text
        ),
        poster_id,
        poster:images!poster_id (
          public_url,
          storage_path,
          alt_text
        )
      `)
      .eq("organization_id", orgId)
      .eq("status", "published")
      .order("year", { ascending: false, nullsFirst: false }),

    supabase
      .from("emcee_leagues")
      .select(`
        emcee_id,
        is_active,
        debut_year,
        division_id,
        division:divisions(name),
        emcee:emcees (
          id,
          stage_name,
          slug,
          avatar_id,
          avatar_image:avatar_id (
            public_url,
            storage_path,
            alt_text
          )
        )
      `)
      .eq("organization_id", orgId),
  ]);

  const directIds = new Set((directEventsData || []).map((e) => e.id));
  const extraJunctionIds = (junctionEventRows || [])
    .map((r) => r.event_id)
    .filter((id): id is string => Boolean(id) && !directIds.has(id));

  let extraEventsData: any[] = [];
  if (extraJunctionIds.length > 0) {
    const { data: extraData } = await supabase
      .from("events")
      .select(LEAGUE_EVENT_SELECT)
      .in("id", extraJunctionIds)
      .eq("status", "published");
    extraEventsData = extraData || [];
  }

  const rawEvents = [...(directEventsData || []), ...extraEventsData].sort((a, b) => {
    if (!a.date && !b.date) return 0;
    if (!a.date) return 1;
    if (!b.date) return -1;
    return String(b.date).localeCompare(String(a.date));
  });
  const rawTournaments = tournamentsData || [];
  const rawEmceeLeagues = emceeLeaguesData || [];
  const eventIds = rawEvents.map((e) => e.id);

  // 3. Fetch battles for this league (via event IDs)
  let rawBattles: any[] = [];
  if (eventIds.length > 0) {
    const { data: battlesData } = await supabase
      .from("battles")
      .select(`
        id,
        slug,
        name,
        match_format,
        vocal_format,
        primary_language,
        view_count,
        is_promo,
        is_tryout,
        status,
        created_at,
        winner,
        event_id,
        event:event_id (
          id,
          event_name,
          slug,
          date
        ),
        poster:poster_id (
          public_url,
          storage_path
        ),
        cover_image:cover_image_id (
          public_url,
          storage_path
        ),
        battle_participants (
          id,
          team_side,
          billed_as,
          is_unofficial,
          emcee:emcee_id (
            id,
            stage_name,
            slug,
            avatar_image:avatar_id (
              public_url,
              storage_path
            )
          )
        ),
        battle_youtube_parts (
          part_index,
          youtube_video:youtube_video_id (
            id,
            youtube_id,
            view_count,
            duration_seconds,
            published_at
          )
        )
      `)
      .in("event_id", eventIds)
      .eq("status", "published")
      .order("created_at", { ascending: false });

    rawBattles = battlesData || [];
  }

  // 4. Transform and aggregate data
  const eventBattleCountMap: Record<string, number> = {};
  const emceeBattleCountMap: Record<string, number> = {};
  let totalViews = 0;

  const battles: LeagueBattle[] = rawBattles.map((b) => {
    // Count per event
    if (b.event_id) {
      eventBattleCountMap[b.event_id] = (eventBattleCountMap[b.event_id] || 0) + 1;
    }

    // Video parts & duration
    const videoParts = (b.battle_youtube_parts || []).sort(
      (p1: any, p2: any) => (p1.part_index || 0) - (p2.part_index || 0)
    );
    const duration_seconds = videoParts.reduce(
      (sum: number, p: any) => sum + (p.youtube_video?.duration_seconds || 0),
      0
    );

    const ytViews = videoParts.reduce(
      (sum: number, p: any) => sum + (p.youtube_video?.view_count || 0),
      0
    );
    const resolvedViews = b.view_count || ytViews || 0;
    totalViews += resolvedViews;

    // Poster & Cover resolution
    const posterUrl = b.poster?.storage_path
      ? getStorageUrl(b.poster.storage_path)
      : b.poster?.public_url || null;

    const primaryYt = videoParts[0]?.youtube_video;
    const ytThumb = primaryYt?.youtube_id
      ? `https://img.youtube.com/vi/${primaryYt.youtube_id}/mqdefault.jpg`
      : null;

    const coverUrl = b.cover_image?.storage_path
      ? getStorageUrl(b.cover_image.storage_path)
      : b.cover_image?.public_url || ytThumb || posterUrl || null;

    // Participants
    const participants = (b.battle_participants || []).map((p: any) => {
      const emcee = Array.isArray(p.emcee) ? p.emcee[0] : p.emcee;
      if (emcee?.id) {
        emceeBattleCountMap[emcee.id] = (emceeBattleCountMap[emcee.id] || 0) + 1;
      }
      return {
        id: p.id,
        team_side: p.team_side || "1",
        billed_as: p.billed_as || emcee?.stage_name || null,
        is_unofficial: Boolean(p.is_unofficial),
        emcee: emcee
          ? {
              id: emcee.id,
              stage_name: emcee.stage_name,
              slug: emcee.slug,
              avatarUrl: emcee.avatar_image?.storage_path
                ? getStorageUrl(emcee.avatar_image.storage_path)
                : emcee.avatar_image?.public_url || null,
            }
          : null,
      };
    });

    const event = Array.isArray(b.event) ? b.event[0] : b.event;

    return {
      id: b.id,
      slug: b.slug,
      name: b.name,
      match_format: b.match_format,
      vocal_format: b.vocal_format,
      primary_language: b.primary_language,
      view_count: resolvedViews,
      is_promo: Boolean(b.is_promo),
      is_tryout: Boolean(b.is_tryout),
      status: b.status,
      created_at: b.created_at,
      winner: b.winner,
      event: event
        ? {
            id: event.id,
            event_name: event.event_name,
            slug: event.slug,
            date: event.date,
          }
        : null,
      posterUrl,
      coverUrl,
      participants,
      duration_seconds,
    };
  });

  // Map events
  const events: LeagueEvent[] = rawEvents.map((e) => {
    const poster = Array.isArray(e.poster) ? e.poster[0] : e.poster;
    const logo = Array.isArray(e.logo) ? e.logo[0] : e.logo;

    const posterUrl = poster?.storage_path
      ? getStorageUrl(poster.storage_path)
      : poster?.public_url || null;

    const logoUrl = logo?.storage_path
      ? getStorageUrl(logo.storage_path)
      : logo?.public_url || null;

    const coOrganizers = resolveEventOrganizers(e)
      .filter((o) => o.id !== orgId)
      .map((o) => ({ id: o.id, name: o.name, slug: o.slug }));

    return {
      id: e.id,
      event_name: e.event_name,
      slug: e.slug,
      date: e.date,
      year: e.year,
      venue_name: e.venue_name,
      city: e.city,
      country: e.country,
      status: e.status,
      posterUrl,
      logoUrl,
      battlesCount: eventBattleCountMap[e.id] || 0,
      coOrganizers,
    };
  });

  // Map tournaments
  const tournaments: LeagueTournament[] = rawTournaments.map((t) => {
    const logo = Array.isArray(t.logo) ? t.logo[0] : t.logo;
    const poster = Array.isArray(t.poster) ? t.poster[0] : t.poster;

    const logoUrl = logo?.storage_path
      ? getStorageUrl(logo.storage_path)
      : logo?.public_url || null;

    const posterUrl = poster?.storage_path
      ? getStorageUrl(poster.storage_path)
      : poster?.public_url || null;

    return {
      id: t.id,
      name: t.name,
      slug: t.slug,
      year: t.year,
      status: t.status,
      logoUrl,
      posterUrl,
    };
  });

  // Map emcees (incorporate both emcee_leagues and battle participants)
  const emceeMap = new Map<string, LeagueEmcee>();

  // Add from emcee_leagues
  rawEmceeLeagues.forEach((el: any) => {
    const emcee = Array.isArray(el.emcee) ? el.emcee[0] : el.emcee;
    if (!emcee?.id || !emcee.stage_name) return;

    const division = Array.isArray(el.division) ? el.division[0] : el.division;
    const avatar = Array.isArray(emcee.avatar_image)
      ? emcee.avatar_image[0]
      : emcee.avatar_image;

    const avatarUrl = avatar?.storage_path
      ? getStorageUrl(avatar.storage_path)
      : avatar?.public_url || null;

    emceeMap.set(emcee.id, {
      id: emcee.id,
      stage_name: emcee.stage_name,
      slug: emcee.slug,
      avatarUrl,
      isActive: Boolean(el.is_active),
      debutYear: el.debut_year || null,
      divisionName: division?.name || null,
      battlesCount: emceeBattleCountMap[emcee.id] || 0,
    });
  });

  // Add any emcees from battles who weren't in emcee_leagues table
  battles.forEach((b) => {
    b.participants.forEach((p) => {
      if (p.emcee?.id && !emceeMap.has(p.emcee.id)) {
        emceeMap.set(p.emcee.id, {
          id: p.emcee.id,
          stage_name: p.emcee.stage_name,
          slug: p.emcee.slug,
          avatarUrl: p.emcee.avatarUrl || null,
          isActive: true,
          debutYear: null,
          divisionName: null,
          battlesCount: emceeBattleCountMap[p.emcee.id] || 0,
        });
      }
    });
  });

  const emcees: LeagueEmcee[] = Array.from(emceeMap.values()).sort(
    (a, b) => (b.battlesCount || 0) - (a.battlesCount || 0)
  );

  // Format league info
  const logo = Array.isArray(org.logo) ? org.logo[0] : org.logo;
  const logoUrl = logo?.storage_path
    ? getStorageUrl(logo.storage_path)
    : logo?.public_url || null;

  const ytChannels = Array.isArray(org.youtube_channels)
    ? org.youtube_channels
    : org.youtube_channels
    ? [org.youtube_channels]
    : [];
  const primaryYtChannel = ytChannels[0] || null;

  const aliases =
    typeof org.aliases === "string"
      ? org.aliases.split(",").map((a: string) => a.trim()).filter(Boolean)
      : Array.isArray(org.aliases)
      ? org.aliases.filter(Boolean)
      : [];

  const leagueData: LeagueData = {
    id: org.id,
    name: org.name,
    slug: org.slug,
    aliases,
    description: org.description,
    status: org.status,
    founder: org.founder,
    country: org.country,
    year_established: org.year_established,
    organization_type: org.organization_type,
    operating_status: org.operating_status,
    socials: org.socials,
    logoUrl,
    logoAlt: logo?.alt_text || org.name,
    coverUrl: null,
    divisions: (org.divisions || []).map((d: any) => ({
      id: d.id,
      name: d.name,
      slug: d.slug,
      status: d.status,
      description: d.description,
    })),
    youtubeChannel: primaryYtChannel
      ? {
          id: primaryYtChannel.id,
          channel_id: primaryYtChannel.channel_id,
          channel_title: primaryYtChannel.channel_title,
          channel_handle: primaryYtChannel.channel_handle,
          view_count: primaryYtChannel.view_count,
          subscriber_count: primaryYtChannel.subscriber_count,
          video_count: primaryYtChannel.video_count,
          thumbnail_url: primaryYtChannel.thumbnail_url,
        }
      : null,
  };

  const stats: LeagueStats = {
    totalBattles: battles.length,
    totalViews,
    totalEvents: events.length,
    totalTournaments: tournaments.length,
    totalEmcees: emcees.length,
  };

  return {
    league: leagueData,
    battles,
    events,
    tournaments,
    emcees,
    stats,
  };
});

async function LeagueDetail({ slug }: { slug: string }) {
  const archive = await getLeagueArchiveData(slug);

  if (!archive) {
    notFound();
  }

  const { league, battles, events, tournaments, emcees, stats } = archive;
  const defaultUrl = getBaseUrl();
  const canonicalUrl = `${defaultUrl}/league/${slug}`;

  // Structured Data (JSON-LD) for Search Engines
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsOrganization",
    name: league.name || "Rap Battle League",
    alternateName: league.aliases && league.aliases.length > 0 ? league.aliases : undefined,
    url: canonicalUrl,
    image: league.logoUrl || undefined,
    description: league.description?.substring(0, 160) || undefined,
    foundingDate: league.year_established?.toString() || undefined,
    founder: league.founder
      ? {
          "@type": "Person",
          name: league.founder,
        }
      : undefined,
    sameAs: Object.values(league.socials || {}).filter(Boolean),
    member: emcees.slice(0, 50).map((m) => ({
      "@type": "Person",
      name: m.stage_name,
      url: `${defaultUrl}/emcee/${m.slug}`,
    })),
  };

  return (
    <article className="w-full">
      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <LeagueContent
        league={league}
        battles={battles}
        events={events}
        tournaments={tournaments}
        emcees={emcees}
        stats={stats}
      />
    </article>
  );
}

export async function generateMetadata({
  params,
}: LeaguePageProps): Promise<Metadata> {
  const { slug } = await params;
  const archive = await getLeagueArchiveData(slug);

  if (!archive) {
    return {
      title: "League Not Found · Bersus",
      description: "The requested rap battle league could not be found.",
    };
  }

  const { league, stats } = archive;
  const title = `${league.name} · Bersus`;
  const description =
    league.description?.substring(0, 160) ||
    `Explore ${league.name} on Bersus. Featuring ${stats.totalBattles} battles, ${stats.totalEvents} events, and ${stats.totalEmcees} emcees.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/league/${slug}`,
    },
    openGraph: {
      title,
      description,
      type: "website",
      images: league.logoUrl ? [{ url: league.logoUrl }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: league.logoUrl ? [league.logoUrl] : undefined,
    },
  };
}

export default function LeaguePage({ params }: LeaguePageProps) {
  return (
    <div className="min-h-[100dvh] flex flex-col font-sans text-foreground selection:bg-muted selection:text-foreground">
      <main className="flex-1">
        <Suspense fallback={<LoadingState message="Loading league archive..." />}>
          <LeagueDetailWrapper params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function LeagueDetailWrapper({ params }: LeaguePageProps) {
  const { slug } = await params;
  return <LeagueDetail slug={slug} />;
}
