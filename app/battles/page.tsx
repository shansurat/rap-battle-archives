import { Suspense } from "react";
import type { Metadata } from "next";


export const metadata: Metadata = {
  title: "Battles | Rap Battle Archives",
  description: "Explore the archive of battle rap matchups and recordings.",
};
import { createClient } from "@/lib/supabase/server";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Search, X, Calendar, Trophy, Eye, Shield, ArrowRight } from "lucide-react";
import { BattleSearch } from "./battle-search";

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

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatViews(count: number) {
  if (count >= 1000000) {
    return (count / 1000000).toFixed(1) + 'M';
  }
  if (count >= 1000) {
    return (count / 1000).toFixed(1) + 'K';
  }
  return count.toString();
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

async function BattlesGrid({ page = 1, searchQuery = "" }: { page?: number, searchQuery?: string }) {
  const PAGE_SIZE = 12;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createClient();
  
  let queryBuilder = supabase
    .from("battles_pagination_view")
    .select(`
      id,
      slug,
      name,
      matchup_setup,
      view_count,
      vocal_format,
      primary_language,
      tournament_stage,
      match_type,
      battle_class,
      is_promo,
      guest_host_name,
      created_at,
      updated_at,
      effective_date,
      battle_youtube_parts(
        part_index,
        timestamp_start,
        timestamp_end,
        part_label,
        youtube_video:youtube_videos(id, youtube_id, status, published_at, created_at)
      ),
      battle_participants(
        team_side,
        billed_as,
        is_winner,
        emcee:emcee_id(id, stage_name, slug),
        organization:representing_organization_id(id, name, slug)
      ),
      host:host_id(id, stage_name, slug),
      event:event_id(id, event_name, slug, city, country, date, organization:organization_id(id, name, slug)),
      tournament:tournament_id(id, name, slug, year, organization:organization_id(id, name, slug)),
      division:division_id(id, name, slug)
    `, { count: "exact" })
    .eq("status", "published");

  if (searchQuery) {
    queryBuilder = queryBuilder.ilike("search_text", `%${searchQuery.toLowerCase()}%`);
  }

  const { data, count, error } = await queryBuilder
    .order("effective_date", { ascending: false })
    .range(from, to);

  // Fetch breakdown stats for the current search using separate queries to avoid filter pollution
  const [tournamentStats, promoStats] = await Promise.all([
    (() => {
      let q = supabase
        .from("battles_pagination_view")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
        .eq("match_type", "tournament");
      if (searchQuery) q = q.ilike("search_text", `%${searchQuery.toLowerCase()}%`);
      return q;
    })(),
    (() => {
      let q = supabase
        .from("battles_pagination_view")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
        .eq("match_type", "promo");
      if (searchQuery) q = q.ilike("search_text", `%${searchQuery.toLowerCase()}%`);
      return q;
    })()
  ]);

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

    const org = (event?.organization && (Array.isArray(event.organization) ? event.organization[0] : event.organization)) || 
                (tournament?.organization && (Array.isArray(tournament.organization) ? tournament.organization[0] : tournament.organization));
    
    const participants = row.battle_participants && Array.isArray(row.battle_participants) ? row.battle_participants : [];
    const battleTitle = row.name || (row.slug ? formatBattleTitle(row.slug) : "Untitled Battle");
    const videoParts = Array.isArray(row.battle_youtube_parts)
      ? [...row.battle_youtube_parts].sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0))
      : [];
    const primaryPart = videoParts[0] || null;
    const primaryVideo = primaryPart?.youtube_video ? (Array.isArray(primaryPart.youtube_video) ? primaryPart.youtube_video[0] : primaryPart.youtube_video) : null;
    const youtubeId = primaryVideo?.youtube_id || (Array.isArray(row.youtube_videos) && row.youtube_videos.length > 0 ? row.youtube_videos[0].youtube_id : null);
    const thumbnailUrl = youtubeId ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` : null;
    const youtubePublishedAt = primaryVideo?.published_at || (Array.isArray(row.youtube_videos) && row.youtube_videos.length > 0 ? row.youtube_videos[0].published_at : null);
    return {
      id: row.id,
      slug: row.slug || null,
      battleFormat: row.matchup_setup || "1v1",
      vocalFormat: row.vocal_format || "a_cappella",
      language: row.primary_language || "Unknown",
      tournamentStage: row.tournament_stage || null,
      viewCount: row.view_count || 0,
      battleClass: row.match_type || row.battle_class || "non_tournament_judged",
      isPromo: !!row.is_promo,
      guestHostName: row.guest_host_name || null,
      hostName: host?.stage_name || null,
      eventName: event?.event_name || null,
      eventCity: event?.city || null,
      eventCountry: event?.country || null,
      eventDate: row.effective_date || event?.date || youtubePublishedAt || null,
      tournamentName: tournament?.name || null,
      tournamentYear: tournament?.year || null,
      divisionName: division?.name || null,
      organizationName: org?.name || null,
      title: battleTitle,
      youtubeId: youtubeId,
      thumbnailUrl: thumbnailUrl,
      videoParts,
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

  // Removed in-memory sort logic as it is now handled by the database view
// ...existing code...
    if (!battles.length) {
      return (
        <div className="flex h-64 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950/20 text-zinc-400">
          <p>No battles found.</p>
        </div>
      );
    }

    const totalPages = count ? Math.ceil(count / PAGE_SIZE) : 0;
    const tournamentCount = tournamentStats.count || 0;
    const promoCount = promoStats.count || 0;

    return (
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-4 px-2 py-4 border-b border-zinc-900/50">
          <div className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-[0.2em]">
            <span className="text-zinc-500">Search Results</span>
            <div className="h-1 w-1 rounded-full bg-zinc-800" />
            <span className="text-zinc-100">{count?.toLocaleString()} Battles</span>
          </div>
          
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <span className="text-zinc-600 text-[10px] font-bold uppercase tracking-widest">Tournament</span>
              <span className="text-xs font-black text-red-500 font-mono bg-red-500/10 px-2 py-0.5 rounded-md border border-red-500/20">{tournamentCount.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-600 text-[10px] font-bold uppercase tracking-widest">Promo</span>
              <span className="text-xs font-black text-zinc-400 font-mono bg-zinc-800 px-2 py-0.5 rounded-md border border-zinc-700">{promoCount.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
        {battles.map((battle) => {
          // Assign participant labels: a, b, c, ...
          const participantsWithLabels = battle.participants.map((p: any, idx: number) => ({
            ...p,
            label: getParticipantLetter(idx),
          }));

          return (
            <Link key={battle.id} href={`/battle/${battle.slug}`} className="block h-full">
              <article className="group relative flex flex-col h-full bg-zinc-950 border border-zinc-900 rounded-xl overflow-hidden transition-all duration-500 hover:border-red-900/50 hover:shadow-[0_20px_50px_-20px_rgba(220,38,38,0.15)] transform-gpu">
                <figure className="relative aspect-[3/1] w-full overflow-hidden m-0">
                  {battle.thumbnailUrl ? (
                    <img
                      src={battle.thumbnailUrl}
                      alt={battle.title}
                      className="absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-out group-hover:scale-105 group-hover:opacity-80 grayscale-[0.5] group-hover:grayscale-0"
                      loading="lazy"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-zinc-900">
                      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-700">No Signal</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/20 to-transparent opacity-60" />
                  
                  <div className="absolute top-4 right-4 z-20">
                    <span
                      className={cn(
                        "rounded-md backdrop-blur-md border px-2 py-1 text-[9px] font-black uppercase tracking-[0.15em] leading-none",
                        battle.battleClass === "tournament"
                          ? "bg-red-500/20 text-red-400 border-red-500/30"
                          : battle.battleClass === "promo"
                            ? "bg-violet-500/20 text-violet-300 border-violet-500/30"
                            : battle.battleClass === "tryout"
                              ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                              : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                      )}
                    >
                      {battle.battleClass ? battle.battleClass.replace(/_/g, " ") : "Judged"}
                    </span>
                  </div>
                </figure>

                <div className="flex flex-col flex-1 p-5 gap-5">
                  <div className="space-y-2">
                    <h2 className="text-xl font-black tracking-normal text-white leading-tight transition-colors group-hover:text-red-500 line-clamp-2">
                      {battle.title.split(' ').map((word: string, i: number) => (
                        <span key={i}>
                          {word.toLowerCase() === 'vs' ? (
                            <span className="text-[12px] font-black uppercase tracking-normal text-zinc-500 px-1 italic opacity-60">vs</span>
                          ) : (
                            word
                          )}
                          {i < battle.title.split(' ').length - 1 && ' '}
                        </span>
                      ))}
                    </h2>
                    <div className="flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-500">
                      <span>{battle.eventDate ? formatDate(battle.eventDate) : "Unknown Date"}</span>
                      {battle.viewCount > 0 && (
                        <>
                          <div className="h-1 w-1 rounded-full bg-zinc-800" />
                          <div className="flex items-center gap-1">
                            <Eye className="w-3 h-3 text-zinc-700" />
                            <span>{formatViews(battle.viewCount)}</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-3">
                    {battle.organizationName && (
                      <div className="flex items-center gap-3 text-zinc-400">
                        <Shield className="w-3.5 h-3.5 text-zinc-700 flex-shrink-0" />
                        <span className="text-xs font-semibold truncate leading-none">{battle.organizationName}</span>
                      </div>
                    )}

                    {(battle.eventName || battle.tournamentName) && (
                      <div className="flex items-center gap-3 text-zinc-400">
                        {battle.tournamentName ? (
                          <Trophy className="w-3.5 h-3.5 text-zinc-700 flex-shrink-0" />
                        ) : (
                          <Calendar className="w-3.5 h-3.5 text-zinc-700 flex-shrink-0" />
                        )}
                        <div className="flex items-center gap-2 overflow-hidden text-xs font-semibold leading-none">
                          {battle.tournamentName && (
                            <div className="flex items-center gap-2 overflow-hidden">
                              <span className="truncate">{battle.tournamentName}</span>
                              {battle.tournamentStage && (
                                <span className="text-[8px] font-black text-zinc-100 bg-zinc-800 px-1.5 py-0.5 rounded uppercase tracking-[0.1em] whitespace-nowrap">
                                  {battle.tournamentStage}
                                </span>
                              )}
                            </div>
                          )}
                          {battle.tournamentName && battle.eventName && (
                            <div className="h-1 w-1 rounded-full bg-zinc-800 flex-shrink-0" />
                          )}
                          {battle.eventName && (
                            <span className="truncate">{battle.eventName}</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Hover Action Button */}
                <div className="absolute bottom-5 right-5 z-20 translate-x-4 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">
                  <div className="flex h-10 w-10 items-center justify-center rounded-md bg-red-600 text-white shadow-[0_10px_20px_-5px_rgba(220,38,38,0.5)]">
                    <ArrowRight className="w-5 h-5" />
                  </div>
                </div>

                {/* Decorative corner element on hover */}
                <div className="absolute top-0 right-0 w-24 h-24 bg-red-600/5 blur-[40px] opacity-0 group-hover:opacity-100 transition-opacity" />
              </article>
            </Link>
          );
        })}
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <nav className="flex items-center justify-center gap-2 py-8 border-t border-zinc-900 mt-8">
            <Link
              href={`/battles?page=${Math.max(1, page - 1)}${searchQuery ? `&q=${searchQuery}` : ""}`}
              className={cn(
                "flex h-10 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 px-4 text-sm font-bold uppercase tracking-widest text-zinc-400 transition-all hover:bg-zinc-900 hover:text-white active:scale-95",
                page <= 1 && "pointer-events-none opacity-20"
              )}
            >
              Prev
            </Link>
            
            <div className="flex items-center gap-1 px-4">
              <span className="text-zinc-600 text-[10px] uppercase font-bold tracking-widest mr-2">Page</span>
              <span className="text-sm font-black text-red-600 font-mono">{page}</span>
              <span className="text-zinc-600 text-sm font-mono mx-1">/</span>
              <span className="text-sm font-bold text-zinc-500 font-mono">{totalPages}</span>
            </div>

            <Link
              href={`/battles?page=${page + 1}${searchQuery ? `&q=${searchQuery}` : ""}`}
              className={cn(
                "flex h-10 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 px-4 text-sm font-bold uppercase tracking-widest text-zinc-400 transition-all hover:bg-zinc-900 hover:text-white active:scale-95",
                page >= totalPages && "pointer-events-none opacity-20"
              )}
            >
              Next
            </Link>
          </nav>
        )}
      </div>
    );
}

async function BattlesSection({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const { page, q } = await searchParams;
  const currentPage = Number(page) || 1;
  const searchQuery = q || "";

  return (
    <div className="flex flex-col gap-12">
      <BattleSearch defaultValue={searchQuery} />
      <BattlesGrid page={currentPage} searchQuery={searchQuery} />
    </div>
  );
}

export default async function BattlesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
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
          <BattlesSection searchParams={searchParams} />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
