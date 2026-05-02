import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";

// Assign participant letters: a, b, c, ...
function getParticipantLetter(idx: number) {
  return String.fromCharCode(97 + idx); // 97 = 'a'
}

function formatBattleTitle(slug: string | null) {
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
  } catch (e) {
    return "Untitled Battle";
  }
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return null;
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return null;
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch (e) {
    return null;
  }
}

// Group participants by team_side (for team battles)
function groupParticipantsByTeam(participants: any[]) {
  const teamMap: Record<string, any[]> = {};
  participants.forEach((p) => {
    const side = p.teamSide || p.team_side || '';
    if (!teamMap[side]) teamMap[side] = [];
    teamMap[side].push(p);
  });
  return teamMap;
}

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
    const tournament = row.tournament && Array.isArray(row.tournament) ? row.tournament[0] : row.tournament;
    const division = row.division && Array.isArray(row.division) ? row.division[0] : row.division;
    const participants = row.battle_participants && Array.isArray(row.battle_participants) ? row.battle_participants : [];
    const battleTitle = row.slug ? formatBattleTitle(row.slug) : "Untitled Battle";
    const youtubeId = row.battle_videos && Array.isArray(row.battle_videos) && row.battle_videos.length > 0 ? row.battle_videos[0].youtube_id : null;
    const thumbnailUrl = youtubeId ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` : null;
    const youtubePublishedAt = row.battle_videos && Array.isArray(row.battle_videos) && row.battle_videos.length > 0 ? row.battle_videos[0].published_at : null;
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
      eventDate: event?.date || youtubePublishedAt || null,
      tournamentName: tournament?.name || null,
      tournamentYear: tournament?.year || null,
      divisionName: division?.name || null,
      title: battleTitle,
      youtubeId: youtubeId,
      thumbnailUrl: thumbnailUrl,
      participants: participants.map((participant: any) => {
        const emcee = participant.emcee && Array.isArray(participant.emcee) ? participant.emcee[0] : participant.emcee;
        const organization = participant.organization && Array.isArray(participant.organization)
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
// ...existing code...
    if (!battles.length) {
      return (
        <div className="flex h-64 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950/20 text-zinc-400">
          <p>No battles found.</p>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
        {battles.map((battle) => {
          // Assign participant labels: a, b, c, ...
          const participantsWithLabels = battle.participants.map((p: any, idx: number) => ({
            ...p,
            label: getParticipantLetter(idx),
          }));

          return (
            <article key={battle.id} className="group flex h-full flex-col rounded-xl border border-white/5 bg-white/[0.02] overflow-hidden transition-all duration-300 hover:border-red-500/30 hover:bg-white/[0.04] hover:shadow-[0_0_30px_-5px_rgba(220,38,38,0.15)] relative">
              <div className="absolute inset-0 bg-gradient-to-br from-red-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
              <div className="relative overflow-hidden bg-zinc-900 border-b border-white/5">
                {battle.thumbnailUrl ? (
                  <img
                    src={battle.thumbnailUrl}
                    alt={`${battle.eventName || battle.tournamentName || "Battle"} thumbnail`}
                    className="aspect-video w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex aspect-video w-full items-center justify-center bg-zinc-900/50 text-xs uppercase tracking-widest text-zinc-600">
                    No Video Thumbnail
                  </div>
                )}
                {battle.isPromo && (
                  <div className="absolute top-3 right-3 flex flex-col gap-2 items-end">
                    <span className="rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-white shadow-lg backdrop-blur-md">Promo</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col flex-grow p-6 relative z-10">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-2 mb-3">
                  <span className="rounded-full bg-zinc-800/50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-300 border border-zinc-700/50">
                    {battle.divisionName || "Open Division"}
                  </span>
                  <span className="rounded-full bg-zinc-800/50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-300 border border-zinc-700/50">
                    {battle.battleFormat}
                  </span>
                  {battle.language && battle.language !== "Unknown" && (
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                      {battle.language}
                    </span>
                  )}
                </div>

                <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight text-white mb-4 line-clamp-2 leading-none group-hover:text-red-400 transition-colors duration-300">
                  {battle.title}
                </h2>

                {(battle.eventName || battle.eventCity || battle.eventDate) && (
                  <div className="flex items-center gap-3 mb-6 pb-6 border-b border-white/5">
                    <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center flex-shrink-0">
                      <svg className="w-4 h-4 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div className="flex flex-col overflow-hidden">
                      <span className="text-sm font-semibold text-zinc-300 truncate">{battle.eventName || battle.tournamentName || "Event"}</span>
                      <span className="text-xs text-zinc-500 truncate">
                        {[
                          [battle.eventCity, battle.eventCountry].filter(Boolean).join(', '),
                          battle.eventDate ? formatDate(battle.eventDate) : null
                        ].filter(Boolean).join(' • ')}
                      </span>
                    </div>
                  </div>
                )}

                {/* Participants */}
                <div className="mt-auto">
                  <div className="text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-3">The Matchup</div>
                  <div className="flex flex-col gap-2">
                    {participantsWithLabels.map((p: any) => (
                      <div key={p.label} className="flex items-center justify-between group/participant p-2 rounded-lg bg-white/[0.02] hover:bg-white/[0.05] transition-colors border border-transparent hover:border-white/5">
                        <div className="flex items-center gap-3 overflow-hidden">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-800/80 font-mono text-[10px] font-bold text-zinc-400 border border-zinc-700/50">
                            {p.label}
                          </span>
                          <span className="truncate text-sm font-bold text-zinc-200 group-hover/participant:text-white transition-colors">
                            {p.billedAs || p.emceeName || "Unknown"}
                          </span>
                        </div>
                        {p.isWinner && (
                          <span className="ml-2 flex-shrink-0 rounded-full border border-green-500/30 bg-green-500/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-green-400 shadow-[0_0_10px_-2px_rgba(74,222,128,0.2)]">
                            Winner
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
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
