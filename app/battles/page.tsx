import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";

async function BattlesGrid() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("battles")
    .select(`
      id,
      slug,
      battle_format,
      vocal_format,
      primary_language,
      tournament_stage,
      is_promo,
      guest_host_name,
      created_at,
      updated_at,
      battle_videos(youtube_id, status, published_at, created_at),
      battle_participants(
        team_side,
        billed_as,
        is_winner,
        emcee:emcee_id(id, stage_name, slug),
        organization:representing_organization_id(id, name, slug)
      ),
      host:host_id(id, stage_name, slug),
      event:event_id(id, event_name, slug, city, country, date),
      tournament:tournament_id(id, name, slug, year),
      division:division_id(id, name, slug)
    `)
    .eq("status", "published")
    .order("updated_at", { ascending: false });

  if (error) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-red-900 bg-red-950/20 text-red-500">
        <p>Database Error: {error.message}</p>
      </div>
    );
  }

  const battles = (data || []).map((row: any) => {
    const host = Array.isArray(row.host) ? row.host[0] : row.host;
    const event = Array.isArray(row.event) ? row.event[0] : row.event;
    const tournament = Array.isArray(row.tournament)
      ? row.tournament[0]
      : row.tournament;
    const division = Array.isArray(row.division) ? row.division[0] : row.division;
    const videos = Array.isArray(row.battle_videos) ? row.battle_videos : [];
    const participants = Array.isArray(row.battle_participants)
      ? row.battle_participants
      : [];

    const sortedVideos = [...videos].sort((a: any, b: any) => {
      const aTime = new Date(a.published_at || a.created_at || 0).getTime();
      const bTime = new Date(b.published_at || b.created_at || 0).getTime();
      return bTime - aTime;
    });

    const preferredVideo =
      sortedVideos.find((video: any) => video.youtube_id && video.status === "active") ||
      sortedVideos.find((video: any) => video.youtube_id);
    const youtubeId = preferredVideo?.youtube_id || null;
    const thumbnailUrl = youtubeId
      ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`
      : null;
    const primaryParticipants = participants.slice(0, 2).map((participant: any) => {
      return participant.billed_as || participant.emcee?.stage_name || "Unknown participant";
    });
    const battleTitle =
      primaryParticipants.length >= 2
        ? `${primaryParticipants[0]} vs ${primaryParticipants[1]}`
        : primaryParticipants[0] || event?.event_name || tournament?.name || "Battle";

    return {
      id: row.id,
      slug: row.slug || null,
      battleFormat: row.battle_format || "1v1",
      vocalFormat: row.vocal_format || "a_cappella",
      language: row.primary_language || "Unknown",
      tournamentStage: row.tournament_stage || null,
      isPromo: !!row.is_promo,
      guestHostName: row.guest_host_name || null,
      hostName: host?.stage_name || null,
      eventName: event?.event_name || null,
      eventCity: event?.city || null,
      eventCountry: event?.country || null,
      eventDate: event?.date || null,
      tournamentName: tournament?.name || null,
      tournamentYear: tournament?.year || null,
      divisionName: division?.name || null,
      title: battleTitle,
      youtubeId,
      thumbnailUrl,
      participants: participants.map((participant: any) => {
        const emcee = Array.isArray(participant.emcee) ? participant.emcee[0] : participant.emcee;
        const organization = Array.isArray(participant.organization)
          ? participant.organization[0]
          : participant.organization;

        return {
          teamSide: participant.team_side || null,
          billedAs: participant.billed_as || null,
          isWinner: !!participant.is_winner,
          emceeName: emcee?.stage_name || null,
          emceeSlug: emcee?.slug || null,
          organizationName: organization?.name || null,
        };
      }),
      updatedAt: row.updated_at || null,
      createdAt: row.created_at || null,
    };
  });

  if (battles.length === 0) {
    return (
      <div className="flex h-64 w-full flex-col items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/40 text-zinc-500">
        <p className="text-xl font-bold uppercase tracking-wider text-zinc-400">No battles yet</p>
        <p className="mt-2 text-sm">No battles have been published yet.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
      {battles.map((battle) => (
        <article
          key={battle.id}
          className="group flex h-full flex-col rounded-lg border border-zinc-800 bg-zinc-950 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-red-900 hover:shadow-[0_10px_40px_-15px_rgba(220,38,38,0.5)]"
        >
          <div className="mb-4 overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900">
            {battle.thumbnailUrl ? (
              <img
                src={battle.thumbnailUrl}
                alt={`${battle.eventName || battle.tournamentName || "Battle"} thumbnail`}
                className="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                loading="lazy"
              />
            ) : (
              <div className="flex aspect-video w-full items-center justify-center text-xs uppercase tracking-widest text-zinc-600">
                No Video Thumbnail
              </div>
            )}
          </div>

          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="line-clamp-2 text-2xl font-black uppercase tracking-tight text-white transition-colors group-hover:text-red-500">
                {battle.title}
              </h2>
              <p className="mt-1 text-xs uppercase tracking-widest text-zinc-500">
                {battle.divisionName || "Open Division"}
                {battle.tournamentStage ? ` • ${battle.tournamentStage}` : ""}
              </p>
            </div>
            {battle.isPromo ? (
              <span className="shrink-0 rounded-full border border-yellow-500/40 bg-yellow-500/15 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-yellow-300">
                Promo
              </span>
            ) : null}
          </div>

          <div className="space-y-2 text-sm text-zinc-300">
            <p>
              <span className="mr-2 text-xs font-bold tracking-wider text-zinc-600">FORMAT</span>
              {battle.battleFormat} • {battle.vocalFormat}
            </p>
            <p>
              <span className="mr-2 text-xs font-bold tracking-wider text-zinc-600">LANGUAGE</span>
              {battle.language}
            </p>
            {(battle.eventCity || battle.eventCountry) && (
              <p>
                <span className="mr-2 text-xs font-bold tracking-wider text-zinc-600">LOCATION</span>
                {[battle.eventCity, battle.eventCountry].filter(Boolean).join(", ")}
              </p>
            )}
            {battle.hostName || battle.guestHostName ? (
              <p>
                <span className="mr-2 text-xs font-bold tracking-wider text-zinc-600">HOST</span>
                {battle.hostName || battle.guestHostName}
              </p>
            ) : null}
          </div>

          {battle.participants.length > 0 ? (
            <div className="mt-5 grid gap-2 border-t border-zinc-800 pt-4 text-sm">
              {battle.participants.slice(0, 2).map((participant: any, index: number) => (
                <div
                  key={`${battle.id}:${participant.teamSide || index}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/40 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-zinc-100">
                      {participant.billedAs || participant.emceeName || "Unknown participant"}
                    </p>
                    <p className="truncate text-xs uppercase tracking-widest text-zinc-500">
                      {participant.teamSide || `Side ${index + 1}`}
                      {participant.organizationName ? ` • ${participant.organizationName}` : ""}
                    </p>
                  </div>
                  {participant.isWinner ? (
                    <span className="shrink-0 rounded-full border border-green-500/40 bg-green-500/15 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-green-300">
                      Winner
                    </span>
                  ) : null}
                </div>
              ))}
              {battle.participants.length > 2 ? (
                <p className="pt-1 text-[10px] uppercase tracking-widest text-zinc-600">
                  +{battle.participants.length - 2} more participant{battle.participants.length - 2 === 1 ? "" : "s"}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-auto pt-5 text-xs font-mono text-zinc-500">
            <p>{battle.slug ? `/battles/${battle.slug}` : battle.id}</p>
            <p className="mt-1 text-[10px] uppercase tracking-widest text-zinc-600">
              {battle.updatedAt
                ? `Updated ${new Date(battle.updatedAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}`
                : battle.createdAt
                  ? `Created ${new Date(battle.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}`
                  : ""}
            </p>
          </div>
        </article>
      ))}
    </div>
  );
}

export default function BattlesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-zinc-950 font-sans text-zinc-100 selection:bg-red-900 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-16 md:py-24">
        <header className="mb-16 md:mb-24 flex flex-col items-center text-center">
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-black uppercase tracking-tighter text-white mb-6">
            The <span className="text-red-600 block sm:inline">Battles</span>
          </h1>
          <p className="max-w-2xl text-lg md:text-xl text-zinc-400">
            The archive of matchups, classics, and landmark moments.
          </p>
        </header>

        <Suspense
          fallback={
            <div className="flex flex-col items-center justify-center py-32 opacity-50">
              <div className="h-1 w-64 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full w-1/2 animate-[loading-bar_1.5s_infinite_linear] bg-red-600 origin-left" />
              </div>
              <style>{`
                @keyframes loading-bar {
                  0% { transform: translateX(-100%); }
                  100% { transform: translateX(200%); }
                }
              `}</style>
              <p className="mt-6 text-xs font-bold uppercase tracking-widest text-zinc-600">Connecting to Database...</p>
            </div>
          }
        >
          <BattlesGrid />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
