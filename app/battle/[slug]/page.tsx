import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import { Calendar, Trophy, Eye, Shield, User, MapPin, Languages, Share2, Youtube } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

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

export default async function BattlePage({
  params,
}: {
  params: { slug: string };
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: battle, error } = await supabase
    .from("battles")
    .select(`
      *,
      event:event_id(id, event_name, slug, city, country, date, organization:organization_id(id, name, slug, logo_id)),
      tournament:tournament_id(id, name, slug, year),
      division:division_id(id, name, slug),
      host:host_id(id, stage_name, slug),
      battle_participants(
        team_side,
        billed_as,
        is_winner,
        emcee:emcee_id(id, stage_name, slug, avatar_id)
      ),
      battle_youtube_parts(
        part_index,
        part_label,
        youtube_video:youtube_video_id(id, youtube_id, view_count, duration_seconds)
      )
    `)
    .eq("slug", slug)
    .single();

  if (error || !battle) {
    return notFound();
  }

  const videoParts = (battle.battle_youtube_parts || [])
    .sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0));
  const primaryVideo = videoParts[0]?.youtube_video;
  const participants = battle.battle_participants || [];
  
  // Group by team
  const teams = participants.reduce((acc: any, p: any) => {
    const side = p.team_side || 1;
    if (!acc[side]) acc[side] = [];
    acc[side].push(p);
    return acc;
  }, {});

  const teamList = Object.keys(teams).sort().map(side => teams[side]);

  return (
    <div className="min-h-screen bg-zinc-950 text-white selection:bg-red-500/30">
      <SiteHeader />

      <main className="container mx-auto max-w-7xl px-4 sm:px-8 py-12">
        {/* Breadcrumbs / Back */}
        <Link 
          href="/battles" 
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors mb-8"
        >
          <span className="text-lg leading-none">←</span>
          <span>Back to Archive</span>
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Main Content Column */}
          <div className="lg:col-span-8 space-y-12">
            {/* Header / Title */}
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                {battle.is_promo && (
                  <span className="bg-red-600 text-white px-3 py-1 rounded text-[10px] font-black uppercase tracking-widest">
                    Promo
                  </span>
                )}
                {battle.battle_format && (
                  <span className="bg-zinc-800 text-zinc-400 px-3 py-1 rounded text-[10px] font-black uppercase tracking-widest">
                    {battle.battle_format}
                  </span>
                )}
              </div>
              
              <h1 className="text-4xl md:text-6xl font-black tracking-tighter leading-[0.9]">
                {battle.name}
              </h1>

              <div className="flex flex-wrap items-center gap-6 text-zinc-500 uppercase font-bold text-[11px] tracking-widest">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  <span>{battle.effective_date ? formatDate(battle.effective_date) : (battle.event?.date ? formatDate(battle.event.date) : "Unknown Date")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4" />
                  <span>{formatViews(battle.view_count || 0)} Views</span>
                </div>
                <div className="flex items-center gap-2">
                  <Languages className="w-4 h-4" />
                  <span>{battle.primary_language || "Unknown Language"}</span>
                </div>
              </div>
            </div>

            {/* Video Player Section */}
            <div className="space-y-6">
              {primaryVideo ? (
                <div className="aspect-video w-full bg-zinc-900 rounded-2xl overflow-hidden shadow-2xl border border-zinc-800 ring-1 ring-white/5">
                  <iframe
                    src={`https://www.youtube.com/embed/${primaryVideo.youtube_id}?rel=0&modestbranding=1`}
                    title={battle.name}
                    className="w-full h-full"
                    allowFullScreen
                  ></iframe>
                </div>
              ) : (
                <div className="aspect-video w-full bg-zinc-900 rounded-2xl flex flex-col items-center justify-center border border-dashed border-zinc-800">
                  <Youtube className="w-12 h-12 text-zinc-800 mb-4" />
                  <p className="text-zinc-600 font-bold uppercase tracking-widest text-xs">Video Unavailable</p>
                </div>
              )}

              {videoParts.length > 1 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {videoParts.map((part: any, idx: number) => (
                    <button 
                      key={idx}
                      className={cn(
                        "p-4 rounded-xl border text-left transition-all",
                        idx === 0 ? "bg-zinc-900 border-red-900/50" : "bg-zinc-950 border-zinc-900 hover:border-zinc-800"
                      )}
                    >
                      <span className="block text-[10px] font-black uppercase tracking-widest text-zinc-600 mb-1">Part {part.part_index || idx + 1}</span>
                      <span className="block text-xs font-bold text-zinc-300 truncate">{part.part_label || "Watch Now"}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Participants / Matchup Details */}
            <section className="space-y-8 pt-6">
              <h3 className="text-sm font-black uppercase tracking-[0.2em] text-zinc-600 flex items-center gap-3">
                <div className="h-[1px] flex-1 bg-zinc-900" />
                <span>The Matchup</span>
                <div className="h-[1px] flex-1 bg-zinc-900" />
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                {teamList.map((team: any, tIdx: number) => (
                  <div key={tIdx} className="space-y-6">
                    <div className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-700 mb-4">
                      {team.length > 1 ? `Team ${tIdx + 1}` : `Participant ${tIdx + 1}`}
                    </div>
                    {team.map((p: any, pIdx: number) => (
                      <Link 
                        key={pIdx} 
                        href={`/emcee/${p.emcee?.slug}`}
                        className="group flex items-center gap-6 p-6 bg-zinc-950 border border-zinc-900 rounded-2xl transition-all hover:border-zinc-700 hover:bg-zinc-900/30"
                      >
                        <div className="relative w-20 h-20 flex-shrink-0">
                          {p.emcee?.avatar_id ? (
                            <img 
                              src={`https://wsrv.nl/?url=https://supabase.com/storage/v1/object/public/emcee-avatars/${p.emcee.avatar_id}&w=200&h=200&fit=cover`}
                              alt={p.emcee.stage_name}
                              className="w-full h-full object-cover rounded-xl grayscale group-hover:grayscale-0 transition-all duration-500"
                            />
                          ) : (
                            <div className="w-full h-full bg-zinc-900 rounded-xl flex items-center justify-center">
                              <User className="w-8 h-8 text-zinc-800" />
                            </div>
                          )}
                          {p.is_winner && (
                            <div className="absolute -top-2 -right-2 bg-yellow-500 text-black p-1 rounded-full shadow-lg">
                              <Trophy className="w-3.5 h-3.5" />
                            </div>
                          )}
                        </div>
                        <div className="space-y-1">
                          <div className="text-xl font-black tracking-tight group-hover:text-red-500 transition-colors">
                            {p.emcee?.stage_name}
                          </div>
                          {p.billed_as && (
                            <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest italic">
                              Billed as: {p.billed_as}
                            </div>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Sidebar Column */}
          <aside className="lg:col-span-4 space-y-8">
            {/* Action Bar */}
            <div className="p-6 bg-zinc-900/50 rounded-2xl border border-zinc-800 space-y-6">
              <button className="w-full py-4 bg-white text-black font-black uppercase tracking-widest text-xs rounded-xl hover:bg-red-600 hover:text-white transition-all shadow-xl active:scale-95">
                Share Battle
              </button>
              <div className="flex items-center justify-between px-2">
                <button className="p-3 bg-zinc-800 hover:bg-zinc-700 rounded-full transition-colors">
                  <Share2 className="w-4 h-4" />
                </button>
                <button className="p-3 bg-zinc-800 hover:bg-zinc-700 rounded-full transition-colors">
                  <Youtube className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Event & League Context */}
            <div className="space-y-4">
              <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600">Event Context</h4>
              <div className="p-6 bg-zinc-950 border border-zinc-900 rounded-2xl space-y-6">
                {battle.event && (
                  <div className="space-y-4">
                    <div className="flex items-start gap-4">
                      <Calendar className="w-5 h-5 text-zinc-700 mt-1" />
                      <div>
                        <div className="text-sm font-black tracking-tight">{battle.event.event_name}</div>
                        <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">Main Event</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-4">
                      <MapPin className="w-5 h-5 text-zinc-700 mt-1" />
                      <div>
                        <div className="text-sm font-black tracking-tight">{battle.event.city}, {battle.event.country}</div>
                        <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">Location</div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="h-[1px] bg-zinc-900" />

                {battle.event?.organization && (
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-zinc-900 rounded-xl flex items-center justify-center border border-zinc-800 overflow-hidden">
                      {battle.event.organization.logo_id ? (
                        <img 
                          src={`https://wsrv.nl/?url=https://supabase.com/storage/v1/object/public/org-logos/${battle.event.organization.logo_id}&w=100&h=100&fit=contain`}
                          alt={battle.event.organization.name}
                          className="w-full h-full object-contain p-2"
                        />
                      ) : (
                        <Shield className="w-6 h-6 text-zinc-800" />
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-black tracking-tight">{battle.event.organization.name}</div>
                      <Link 
                        href={`/leagues/${battle.event.organization.slug}`}
                        className="text-[10px] font-bold text-red-600 uppercase tracking-widest hover:underline"
                      >
                        View League
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Tournament Details */}
            {battle.tournament && (
              <div className="space-y-4">
                <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600">Tournament Data</h4>
                <div className="p-6 bg-red-950/10 border border-red-900/20 rounded-2xl space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-red-600 rounded-xl">
                      <Trophy className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <div className="text-sm font-black tracking-tight uppercase">{battle.tournament.name}</div>
                      <div className="text-[10px] font-bold text-red-500/80 uppercase tracking-widest">
                        {battle.tournament_stage || "Official Brackets"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Meta Info */}
            <div className="p-6 bg-zinc-900/20 rounded-2xl border border-zinc-900/50 space-y-4">
              <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-zinc-600">
                <span>Vocal Style</span>
                <span className="text-zinc-400">{battle.vocal_format?.replace('_', ' ') || "A Cappella"}</span>
              </div>
              <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-zinc-600">
                <span>ID</span>
                <span className="text-zinc-800 font-mono">{battle.id}</span>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
