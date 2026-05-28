import { Suspense } from "react";
import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Calendar, Trophy, Eye, Shield, ArrowRight, Youtube, Gavel, AlignLeft, LayoutGrid } from "lucide-react";
import { BattleSearch } from "./battle-search";
import { BattleCard } from "./battle-card";
import { BattleViewProvider } from "./battle-view-context";
import { RealtimeBattles } from "./realtime-battles";

export const metadata: Metadata = {
  title: "Battles | Rap Battle Archives",
  description: "Explore the archive of battle rap matchups and recordings.",
};

const SUPABASE_PAGE_SIZE = 1000;

const BATTLES_SELECT = `
  id,
  slug,
  name,
  match_format,
  view_count,
  vocal_format,
  primary_language,
  tournament_stage,
  match_type,
  is_promo,
  guest_host_name,
  created_at,
  updated_at,
  status,
  battle_youtube_parts(
    part_index,
    timestamp_start,
    timestamp_end,
    part_label,
    youtube_video:youtube_video_id(id, youtube_id, status, published_at, created_at)
  ),
  battle_participants(
    team_side,
    billed_as,
    is_winner,
    emcee:emcee_id(id, stage_name, slug),
    organization:representing_organization_id(id, name, slug)
  ),
  battle_judgments(id),
  host:host_id(id, stage_name, slug),
  event:event_id(id, event_name, slug, city, country, venue_name, date, logo_id, logo:logo_id(public_url, storage_path), parent_event:parent_event_id(logo:logo_id(public_url)), organization:organization_id(id, name, slug, logo_id, logo:logo_id(public_url, storage_path))),
  tournament:tournament_id(id, name, slug, year, logo_id, logo:logo_id(public_url, storage_path), organization:organization_id(id, name, slug, logo_id, logo:logo_id(public_url, storage_path))),
  division:division_id(id, name, slug),
  poster:poster_id(public_url)
`;

const getCachedBattles = unstable_cache(
  async () => {
    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );

    // Supabase caps results at 1,000 rows by default.
    // Paginate through all rows to get the full dataset.
    const allData: any[] = [];
    let from = 0;

    while (true) {
      const { data, error } = await supabase
        .from("battles")
        .select(BATTLES_SELECT)
        .eq("status", "published")
        .range(from, from + SUPABASE_PAGE_SIZE - 1);

      if (error) {
        throw error;
      }

      if (!data || data.length === 0) break;

      allData.push(...data);

      // If we got fewer rows than the page size, we've reached the end
      if (data.length < SUPABASE_PAGE_SIZE) break;

      from += SUPABASE_PAGE_SIZE;
    }

    // Map data BEFORE caching to drastically reduce the payload size (fixes Next.js 2MB cache limit)
    return allData.map((row: any) => {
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
      const poster = Array.isArray(row.poster) ? row.poster[0] : row.poster;
      const isPoster = !youtubeId && !!poster?.public_url;
      const thumbnailUrl = youtubeId ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` : (poster?.public_url || null);
      const youtubePublishedAt = primaryVideo?.published_at || (Array.isArray(row.youtube_videos) && row.youtube_videos.length > 0 ? row.youtube_videos[0].published_at : null);

      return {
        id: row.id,
        slug: row.slug || null,
        battleFormat: row.match_format || "1v1",
        vocalFormat: row.vocal_format || "a_cappella",
        language: row.primary_language || "Unknown",
        tournamentStage: row.tournament_stage || null,
        viewCount: row.view_count || 0,
        battleClass: row.match_type || "non_tournament_judged",
        isPromo: !!row.is_promo,
        guestHostName: row.guest_host_name || null,
        hostName: host?.stage_name || null,
        eventName: event?.event_name || null,
        eventCity: event?.city || null,
        eventCountry: event?.country || null,
        eventVenue: event?.venue_name || null,
        eventDate: event?.date ? (typeof event.date === 'string' ? event.date.replace(" ", "T") : event.date) : null,
        tournamentName: tournament?.name || null,
        tournamentYear: tournament?.year || null,
        divisionName: division?.name || null,
        organizationName: org?.name || null,
        organizationLogo: org?.logo?.public_url || null,
        eventLogo: event?.logo?.public_url || event?.parent_event?.logo?.public_url || null,
        tournamentLogo: tournament?.logo?.public_url || null,
        title: battleTitle,
        youtubeId: youtubeId,
        thumbnailUrl: thumbnailUrl,
        isPoster: isPoster,
        youtubePublishedAt: youtubePublishedAt ? (typeof youtubePublishedAt === 'string' ? youtubePublishedAt.replace(" ", "T") : youtubePublishedAt) : null,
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
        judgeCount: row.battle_judgments ? row.battle_judgments.length : 0,
      };
    });
  },
  ["battles-archive-list-v6"],
  { revalidate: 3600, tags: ["battles"] }
);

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
  } catch {
    return "Untitled Battle";
  }
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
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

async function BattlesGrid({ page = 1, searchQuery = "", sortBy = "date", sortOrder = "desc" }: { page?: number, searchQuery?: string, sortBy?: string, sortOrder?: "asc" | "desc" }) {
  const PAGE_SIZE = 12;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedBattles: any[] = [];
  try {
    mappedBattles = await getCachedBattles();
  } catch (error: any) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-red-900 bg-red-950/20 text-red-500">
        <p>Database Error: {error.message || "Failed to load battles."}</p>
      </div>
    );
  }

  // Filter based on search query
  let filtered = mappedBattles;
  if (searchQuery) {
    const q = searchQuery.toLowerCase().trim();
    filtered = mappedBattles.filter(b => {
      const nameMatch = b.title?.toLowerCase().includes(q) || b.slug?.toLowerCase().includes(q);
      const eventMatch = b.eventName?.toLowerCase().includes(q);
      const tournamentMatch = b.tournamentName?.toLowerCase().includes(q);
      const hostMatch = b.hostName?.toLowerCase().includes(q);
      const guestHostMatch = b.guestHostName?.toLowerCase().includes(q);
      const organizationMatch = b.organizationName?.toLowerCase().includes(q);
      const participantMatch = b.participants?.some((p: any) =>
        p.emceeName?.toLowerCase().includes(q) ||
        p.billedAs?.toLowerCase().includes(q) ||
        p.organizationName?.toLowerCase().includes(q)
      );
      return nameMatch || eventMatch || tournamentMatch || hostMatch || guestHostMatch || organizationMatch || participantMatch;
    });
  }

  const dir = sortOrder === "asc" ? 1 : -1;
  if (sortBy === "views") {
    filtered.sort((a, b) => dir * ((a.viewCount || 0) - (b.viewCount || 0)));
  } else {
    filtered.sort((a, b) => {
      if (!a.eventDate && b.eventDate) return 1;
      if (a.eventDate && !b.eventDate) return -1;
      if (!a.eventDate && !b.eventDate) return 0;
      
      const safeA = typeof a.eventDate === 'string' ? a.eventDate.replace(" ", "T") : a.eventDate;
      const safeB = typeof b.eventDate === 'string' ? b.eventDate.replace(" ", "T") : b.eventDate;
      const dateA = new Date(safeA).getTime();
      const dateB = new Date(safeB).getTime();
      
      if (dateA === dateB) {
        const pubA = a.youtubePublishedAt ? new Date(a.youtubePublishedAt).getTime() : 0;
        const pubB = b.youtubePublishedAt ? new Date(b.youtubePublishedAt).getTime() : 0;
        return dir * (pubA - pubB);
      }
      
      return dir * (dateA - dateB);
    });
  }

  // Build query string helper
  const buildQuery = (params: Record<string, string | number>) => {
    const parts = Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`);
    return parts.length ? `?${parts.join("&")}` : "";
  };
  const sortParams = {
    ...(sortBy !== "date" ? { sort: sortBy } : {}),
    ...(sortOrder !== "desc" ? { order: sortOrder } : {}),
  };
  const linkParams = (pg: number) => buildQuery({ page: pg, ...(searchQuery ? { q: searchQuery } : {}), ...sortParams });

  const count = filtered.length;
  const battles = filtered.slice(from, to + 1);

  if (!battles.length) {
    return (
      <div className="flex h-64 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950/20 text-zinc-400">
        <p>No battles found.</p>
      </div>
    );
  }

  const totalPages = Math.ceil(count / PAGE_SIZE);
  const tournamentCount = filtered.filter(b => b.battleClass === "tournament").length;
  const promoCount = filtered.filter(b => b.battleClass === "promo").length;

  return (
    <div className="flex flex-col gap-8">
      <div className="sticky top-20 z-40 flex flex-wrap items-center justify-between gap-4 px-2 py-4 border-b border-zinc-900/50 bg-zinc-950/95 backdrop-blur-sm">
        <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em]">
          <span className="text-zinc-100 font-mono">{battles.length.toLocaleString()}</span>
          <span className="text-zinc-600">/</span>
          <span className="text-zinc-400 font-mono">{count.toLocaleString()}</span>
          <span className="text-zinc-500">battles</span>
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

          <div className="h-4 w-px bg-zinc-800" />

          {/* Sort toggle */}
          <div className="flex items-center gap-1">
            <Link
              href={`/battles${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), ...(sortBy === "date" ? { order: sortOrder === "desc" ? "asc" : "desc" } : {}) })}`}
              scroll={false}
              className={cn(
                "flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-widest transition-colors",
                sortBy === "date" ? "text-zinc-200 bg-zinc-800/60" : "text-zinc-600 hover:text-zinc-400"
              )}
            >
              Date
              {sortBy === "date" && (
                <svg className="w-2.5 h-2.5 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d={sortOrder === "desc" ? "M19 9l-7 7-7-7" : "M5 15l7-7 7 7"} />
                </svg>
              )}
            </Link>
            <Link
              href={`/battles${buildQuery({ page: 1, ...(searchQuery ? { q: searchQuery } : {}), sort: "views", ...(sortBy === "views" ? { order: sortOrder === "desc" ? "asc" : "desc" } : {}) })}`}
              scroll={false}
              className={cn(
                "flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-widest transition-colors",
                sortBy === "views" ? "text-zinc-200 bg-zinc-800/60" : "text-zinc-600 hover:text-zinc-400"
              )}
            >
              Views
              {sortBy === "views" && (
                <svg className="w-2.5 h-2.5 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d={sortOrder === "desc" ? "M19 9l-7 7-7-7" : "M5 15l7-7 7 7"} />
                </svg>
              )}
            </Link>
          </div>

          {totalPages > 1 && (
            <>
              <div className="h-4 w-px bg-zinc-800" />
              <div className="flex items-center gap-1">
                <Link
                  href={`/battles${linkParams(Math.max(1, page - 1))}`}
                  scroll={false}
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded text-zinc-600 transition-colors hover:text-zinc-300",
                    page <= 1 && "pointer-events-none opacity-20"
                  )}
                  aria-label="Previous page"
                >
                  <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
                </Link>
                <span className="text-[10px] font-bold text-zinc-500 font-mono tabular-nums">{page}<span className="text-zinc-700 mx-px">/</span>{totalPages}</span>
                <Link
                  href={`/battles${linkParams(page + 1)}`}
                  scroll={false}
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded text-zinc-600 transition-colors hover:text-zinc-300",
                    page >= totalPages && "pointer-events-none opacity-20"
                  )}
                  aria-label="Next page"
                >
                  <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                </Link>
              </div>
            </>
          )}
        </div>
      </div>

      <BattleViewProvider>
        {(() => {
          const cards = battles.map((battle) => {
            const participantsWithLabels = battle.participants.map((p: any, idx: number) => ({
              ...p,
              label: getParticipantLetter(idx),
            }));
            return <BattleCard key={battle.id} battle={battle} participantsWithLabels={participantsWithLabels} />;
          });

          const renderCols = (numCols: number) => {
            const columns = Array.from({ length: numCols }, () => [] as React.ReactNode[]);
            cards.forEach((child, i) => {
              columns[i % numCols].push(child);
            });
            return (
              <div className={cn("grid gap-8 items-start", numCols === 1 ? "grid-cols-1" : numCols === 2 ? "grid-cols-2" : "grid-cols-3")}>
                {columns.map((col, i) => (
                  <div key={i} className="flex flex-col gap-8">
                    {col}
                  </div>
                ))}
              </div>
            );
          };

          return (
            <>
              <div className="block sm:hidden">
                {renderCols(1)}
              </div>
              <div className="hidden sm:block lg:hidden">
                {renderCols(2)}
              </div>
              <div className="hidden lg:block">
                {renderCols(3)}
              </div>
            </>
          );
        })()}
      </BattleViewProvider>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-2 py-8 border-t border-zinc-900 mt-8">
          <Link
            href={`/battles${linkParams(Math.max(1, page - 1))}`}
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
            href={`/battles${linkParams(page + 1)}`}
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
  searchParams: Promise<{ page?: string; q?: string; sort?: string; order?: string }>;
}) {
  const { page, q, sort, order } = await searchParams;
  const currentPage = Number(page) || 1;
  const searchQuery = q || "";
  const sortBy = sort === "views" ? "views" : "date";
  const sortOrder = order === "asc" ? "asc" : "desc";

  return (
    <div className="flex flex-col gap-12">
      <RealtimeBattles />
      <BattleSearch defaultValue={searchQuery} />
      <BattlesGrid page={currentPage} searchQuery={searchQuery} sortBy={sortBy} sortOrder={sortOrder} />
    </div>
  );
}

export default async function BattlesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; sort?: string; order?: string }>;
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
