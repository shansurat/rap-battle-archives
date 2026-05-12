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
        id,
        team_side,
        billed_as,
        is_winner,
        emcee:emcee_id(id, stage_name, slug, avatar_id),
        battle_participant_crews(
          crew:crew_id(id, name, slug)
        )
      ),
      battle_youtube_parts(
        part_index,
        part_label,
        youtube_video:youtube_video_id(id, youtube_id, view_count, duration_seconds)
      ),
      battle_judgments(
        voted_for_team,
        judge:judge_id(
          emcee:emcee_id(stage_name),
          guest_name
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

  const videoParts = (battle.battle_youtube_parts || [])
    .sort((a: any, b: any) => (a.part_index || 0) - (b.part_index || 0));
  const primaryVideo = videoParts[0]?.youtube_video;
  const participants = battle.battle_participants || [];
  const judgments = battle.battle_judgments || [];
  const transcriptions = battle.transcriptions || [];
  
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

  return (
    <div className="min-h-screen bg-zinc-950 text-white selection:bg-red-500/30 font-sans">
      <SiteHeader />

      {/* Cinematic Hero Section */}
      <header className="relative w-full overflow-hidden bg-zinc-950 pt-16 pb-24 md:pt-24 md:pb-32 border-b border-zinc-900">
        {/* Background Atmosphere */}
        {heroThumbnail && (
          <div className="absolute inset-0 z-0">
            <img 
              src={heroThumbnail} 
              alt="" 
              className="w-full h-full object-cover opacity-20 blur-3xl scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/80 to-transparent" />
          </div>
        )}

        <div className="container relative z-10 mx-auto max-w-7xl px-6 sm:px-8">
          <nav className="mb-12">
            <Link 
              href="/battles" 
              className="group inline-flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 hover:text-white transition-all"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-md border border-zinc-800 bg-zinc-900 group-hover:border-red-900 transition-colors">
                <span className="text-lg leading-none mt-[-2px]">←</span>
              </div>
              <span>Back to Archive</span>
            </Link>
          </nav>

          <div className="flex flex-col items-center text-center">
            {/* Primary Status Badge */}
            {(battle.is_promo || battle.tournament) && (
              <div className="mb-6">
                <span className={cn(
                  "px-4 py-1.5 rounded-md text-[10px] font-black uppercase tracking-[0.2em] backdrop-blur-md border",
                  battle.is_promo ? "bg-red-600/10 text-red-500 border-red-500/20" : "bg-yellow-500/10 text-yellow-500 border-yellow-500/20"
                )}>
                  {battle.is_promo ? "Promo Battle" : (battle.tournament?.name || "Tournament")}
                </span>
              </div>
            )}

            {/* Dynamic Matchup Title */}
            <div className="relative mb-8">
              <h1 className="text-4xl md:text-7xl lg:text-8xl font-black tracking-tighter leading-[0.85] uppercase text-white max-w-5xl mx-auto drop-shadow-2xl">
                {teamList.map((team, idx) => (
                  <span key={idx} className="block sm:inline">
                    {idx > 0 && <span className="text-red-600 mx-4 sm:mx-8">VS</span>}
                    <span className="inline-block transition-transform hover:scale-105 duration-300">
                      {team.map((p: any) => p.emcee?.stage_name).join(" & ")}
                    </span>
                  </span>
                ))}
              </h1>
            </div>

            {/* Context Subheader */}
            <div className="flex items-center gap-4 text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-16">
              {battle.event?.organization && (
                <Link 
                  href={`/leagues/${battle.event.organization.slug}`}
                  className="hover:text-red-500 transition-colors"
                >
                  {battle.event.organization.name}
                </Link>
              )}
              {(battle.event?.organization && battle.event) && (
                <span className="text-zinc-800 font-normal">//</span>
              )}
              {battle.event && (
                <span className="text-zinc-400">{battle.event.event_name}</span>
              )}
            </div>

            {/* Streamlined Metadata Bar */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 md:gap-12 w-full max-w-4xl p-8 rounded-lg border border-zinc-800 bg-zinc-900/30 backdrop-blur-md">
              <div className="flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Broadcast Date</span>
                <span className="text-sm font-bold text-zinc-200">
                  {battle.effective_date ? formatDate(battle.effective_date) : (battle.event?.date ? formatDate(battle.event.date) : "TBA")}
                </span>
              </div>
              <div className="flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Total Views</span>
                <span className="text-sm font-bold text-zinc-200">{formatViews(battle.view_count || 0)}</span>
              </div>
              <div className="flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Official Score</span>
                <span className={cn("text-sm font-bold", scoreDisplay ? "text-yellow-500" : "text-zinc-500")}>
                  {scoreDisplay || "Unjudged"}
                </span>
              </div>
              <div className="flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Lyrics Status</span>
                <div className="flex items-center gap-2">
                  <div className={cn("w-1.5 h-1.5 rounded-full", transcriptions.length > 0 ? "bg-green-500 animate-pulse" : "bg-zinc-800")} />
                  <span className={cn("text-sm font-bold", transcriptions.length > 0 ? "text-zinc-200" : "text-zinc-500")}>
                    {transcriptions.length > 0 ? "Transcribed" : "Pending"}
                  </span>
                </div>
              </div>
              <div className="hidden lg:flex flex-col gap-2 items-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Vocal Style</span>
                <span className="text-sm font-bold text-zinc-200 truncate">{battle.vocal_format?.replace('_', ' ') || "A Cappella"}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto max-w-7xl px-6 sm:px-8 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
          
          {/* Left Column: Visuals & Lyrics */}
          <div className="lg:col-span-8 space-y-20">
            
            {/* Video Player Section */}
            <section className="space-y-6">
              <div className="flex items-center gap-4 mb-6">
                <div className="h-px flex-1 bg-zinc-900" />
                <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600">Cinematic Broadcast</h2>
                <div className="h-px flex-1 bg-zinc-900" />
              </div>
              
              {primaryVideo ? (
                <div className="relative group">
                  <div className="absolute -inset-1 bg-gradient-to-r from-red-600 to-zinc-800 rounded-lg blur opacity-10 group-hover:opacity-20 transition duration-1000 group-hover:duration-200"></div>
                  <div className="relative aspect-video w-full bg-black rounded-lg overflow-hidden border border-zinc-800 shadow-2xl shadow-red-900/5">
                    <iframe
                      src={`https://www.youtube.com/embed/${primaryVideo.youtube_id}?rel=0&modestbranding=1&autoplay=0`}
                      title={battle.name}
                      className="w-full h-full"
                      allowFullScreen
                    ></iframe>
                  </div>
                </div>
              ) : (
                <div className="aspect-video w-full bg-zinc-900 rounded-lg flex flex-col items-center justify-center border border-dashed border-zinc-800">
                  <Youtube className="w-16 h-16 text-zinc-800 mb-6" />
                  <p className="text-zinc-600 font-black uppercase tracking-widest text-xs">Footage Pending</p>
                </div>
              )}

              {videoParts.length > 1 && (
                <div className="flex flex-wrap gap-3">
                  {videoParts.map((part: any, idx: number) => (
                    <button 
                      key={idx}
                      className={cn(
                        "px-6 py-3 rounded-md border text-xs font-black uppercase tracking-widest transition-all",
                        idx === 0 ? "bg-red-600 text-white border-red-500 shadow-lg shadow-red-900/20" : "bg-zinc-900/50 border-zinc-800 text-zinc-500 hover:text-white hover:border-zinc-700"
                      )}
                    >
                      Part {part.part_index || idx + 1}: {part.part_label || "Watch"}
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* The Matchup Section */}
            <section className="space-y-12">
              <div className="flex items-center gap-4">
                <h2 className="text-xl font-black tracking-tight uppercase">The Combatants</h2>
                <div className="h-px flex-1 bg-zinc-900" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {teamList.map((team: any, tIdx: number) => (
                  <div key={tIdx} className="space-y-6">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-700">
                        {team.length > 1 ? `Team ${tIdx + 1}` : `Participant ${tIdx + 1}`}
                      </span>
                      {team.some((p: any) => p.is_winner) && (
                        <span className="text-[9px] font-black uppercase tracking-widest text-yellow-500 bg-yellow-500/10 px-2 py-1 rounded border border-yellow-500/20">Winner</span>
                      )}
                    </div>
                    
                    {team.map((p: any, pIdx: number) => (
                      <Link 
                        key={pIdx} 
                        href={`/emcee/${p.emcee?.slug}`}
                        className="group relative block"
                      >
                        <div className="absolute -inset-px bg-gradient-to-r from-red-900/20 to-transparent rounded-lg opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="relative flex items-center gap-6 p-6 bg-zinc-950 border border-zinc-900 rounded-lg transition-all group-hover:border-zinc-700">
                          <div className="relative w-24 h-24 flex-shrink-0">
                            <div className="absolute inset-0 bg-red-600 rounded-md blur-lg opacity-0 group-hover:opacity-10 transition-opacity" />
                            {p.emcee?.avatar_id ? (
                              <img 
                                src={`https://wsrv.nl/?url=https://supabase.com/storage/v1/object/public/emcee-avatars/${p.emcee.avatar_id}&w=300&h=300&fit=cover`}
                                alt={p.emcee.stage_name}
                                className="relative w-full h-full object-cover rounded-md grayscale group-hover:grayscale-0 transition-all duration-700"
                              />
                            ) : (
                              <div className="relative w-full h-full bg-zinc-900 rounded-md flex items-center justify-center border border-zinc-800">
                                <User className="w-10 h-10 text-zinc-800" />
                              </div>
                            )}
                            {p.is_winner && (
                              <div className="absolute -top-3 -right-3 bg-yellow-500 text-black p-2 rounded-md shadow-2xl rotate-12 z-20">
                                <Trophy className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                          <div className="space-y-2">
                            <div className="text-2xl font-black tracking-tighter group-hover:text-red-500 transition-colors uppercase">
                              {p.emcee?.stage_name}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {p.battle_participant_crews?.map((c: any) => (
                                <span key={c.crew?.id} className="text-[9px] font-bold text-zinc-600 bg-zinc-900 px-2 py-0.5 rounded uppercase tracking-widest">
                                  {c.crew?.name}
                                </span>
                              ))}
                              {p.billed_as && (
                                <span className="text-[9px] font-bold text-red-500/60 italic tracking-widest uppercase">
                                  Billed as {p.billed_as}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            </section>

            {/* Transcription & Lyrics Section */}
            <section className="space-y-10">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-md bg-zinc-900 border border-zinc-800">
                    <Languages className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black tracking-tight uppercase">Lyrics & Transcriptions</h2>
                    <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">Verbatim performance log</p>
                  </div>
                </div>
                {transcriptions.length > 0 && (
                  <span className="px-3 py-1 rounded-full bg-green-500/10 text-green-500 border border-green-500/20 text-[9px] font-black uppercase tracking-widest">Verified</span>
                )}
              </div>

              {transcriptions.length > 0 ? (
                <div className="space-y-8 p-8 bg-zinc-950 border border-zinc-900 rounded-lg">
                  {transcriptions.map((t: any, idx: number) => (
                    <div key={idx} className="space-y-4 border-l-2 border-zinc-900 pl-8 relative">
                      <div className="absolute left-[-5px] top-0 w-2 h-2 rounded-full bg-red-600" />
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-black text-red-600 uppercase tracking-[0.2em]">{t.round_name || "Round"}</span>
                        {t.is_rebuttal && (
                          <span className="text-[9px] font-black text-yellow-500 uppercase tracking-widest italic">Rebuttal</span>
                        )}
                      </div>
                      <p className="text-zinc-300 font-mono text-sm leading-relaxed whitespace-pre-wrap">
                        {t.lyrics}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-16 bg-zinc-950 border border-dashed border-zinc-900 rounded-lg text-center">
                  <div className="w-12 h-12 rounded-full bg-zinc-900 flex items-center justify-center mb-4">
                    <Languages className="w-6 h-6 text-zinc-800" />
                  </div>
                  <h3 className="text-sm font-black uppercase tracking-widest text-zinc-600 mb-2">No Transcripts Yet</h3>
                  <p className="text-xs text-zinc-700 max-w-xs mx-auto">This battle is pending transcription. Check back soon for the full bars.</p>
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Context & Judging */}
          <aside className="lg:col-span-4 space-y-12">
            
            {/* Final Verdict Section */}
            <section className="space-y-6">
              <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 px-2">Final Verdict</h4>
              <div className="p-8 bg-zinc-900/30 border border-zinc-800 rounded-lg space-y-8 backdrop-blur-sm">
                {judgments.length > 0 ? (
                  <div className="space-y-6">
                    <div className="text-center py-6 bg-zinc-950/50 rounded-lg border border-zinc-900">
                      <div className="text-[10px] font-black text-zinc-600 uppercase tracking-widest mb-2">Official Score</div>
                      <div className="text-5xl font-black tracking-tighter text-white">{scoreDisplay}</div>
                    </div>
                    
                    <div className="space-y-4">
                      <div className="text-[9px] font-black text-zinc-700 uppercase tracking-widest">Individual Ballots</div>
                      {judgments.map((j: any, idx: number) => (
                        <div key={idx} className="flex items-center justify-between p-3 bg-zinc-950/50 border border-zinc-900 rounded-md">
                          <span className="text-xs font-bold text-zinc-400">{j.judge?.emcee?.stage_name || j.judge?.guest_name || "Judge"}</span>
                          <span className="text-[10px] font-black text-red-500 uppercase tracking-widest">Team {j.voted_for_team}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Trophy className="w-10 h-10 text-zinc-800 mx-auto mb-4" />
                    <div className="text-xs font-black text-zinc-600 uppercase tracking-widest">No Verdict Recorded</div>
                    <p className="text-[10px] text-zinc-700 mt-2">This may be a promotional battle or the scores haven't been uploaded.</p>
                  </div>
                )}
                
                <div className="pt-6 border-t border-zinc-800">
                  <button className="w-full py-4 bg-white text-black font-black uppercase tracking-widest text-[10px] rounded-md hover:bg-red-600 hover:text-white transition-all shadow-xl active:scale-95 flex items-center justify-center gap-3">
                    <Share2 className="w-3.5 h-3.5" />
                    Share This Battle
                  </button>
                </div>
              </div>
            </section>

            {/* Event & League Context */}
            <section className="space-y-6">
              <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 px-2">Battle Metadata</h4>
              <div className="p-8 bg-zinc-950 border border-zinc-900 rounded-lg space-y-8">
                {battle.event && (
                  <div className="space-y-6">
                    <div className="flex items-start gap-4">
                      <div className="mt-1 p-2 bg-zinc-900 rounded-md border border-zinc-800">
                        <Calendar className="w-4 h-4 text-zinc-600" />
                      </div>
                      <div>
                        <div className="text-xs font-black uppercase tracking-wider text-white">{battle.event.event_name}</div>
                        <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest mt-1">Official Event</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-4">
                      <div className="mt-1 p-2 bg-zinc-900 rounded-md border border-zinc-800">
                        <MapPin className="w-4 h-4 text-zinc-600" />
                      </div>
                      <div>
                        <div className="text-xs font-black uppercase tracking-wider text-white">{battle.event.city}, {battle.event.country}</div>
                        <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest mt-1">Venue Location</div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="h-px bg-zinc-900" />

                {battle.event?.organization && (
                  <div className="flex items-center gap-5 group">
                    <div className="w-14 h-14 bg-zinc-900 rounded-md flex items-center justify-center border border-zinc-800 overflow-hidden group-hover:border-red-900 transition-colors">
                      {battle.event.organization.logo_id ? (
                        <img 
                          src={`https://wsrv.nl/?url=https://supabase.com/storage/v1/object/public/org-logos/${battle.event.organization.logo_id}&w=100&h=100&fit=contain`}
                          alt={battle.event.organization.name}
                          className="w-full h-full object-contain p-2 grayscale group-hover:grayscale-0 transition-all"
                        />
                      ) : (
                        <Shield className="w-6 h-6 text-zinc-800" />
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-black tracking-tight text-white">{battle.event.organization.name}</div>
                      <Link 
                        href={`/leagues/${battle.event.organization.slug}`}
                        className="text-[10px] font-black text-red-600 uppercase tracking-[0.2em] hover:text-red-500 transition-colors"
                      >
                        Visit League →
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Tournament Details */}
            {battle.tournament && (
              <section className="space-y-6">
                <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 px-2">Bracket Information</h4>
                <div className="p-8 bg-red-950/10 border border-red-900/20 rounded-lg">
                  <div className="flex items-center gap-5">
                    <div className="p-4 bg-red-600 rounded-md shadow-lg shadow-red-900/40">
                      <Trophy className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <div className="text-sm font-black tracking-tighter uppercase text-white">{battle.tournament.name}</div>
                      <div className="text-[10px] font-bold text-red-500 uppercase tracking-widest mt-1">
                        {battle.tournament_stage || "Tournament Match"}
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Technical Data */}
            <section className="p-8 bg-zinc-900/10 border border-zinc-900/50 rounded-lg">
              <div className="text-[9px] font-black uppercase tracking-[0.4em] text-zinc-800 mb-6 text-center">System Metadata</div>
              <div className="space-y-4">
                <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-zinc-600">
                  <span>Vocal Profile</span>
                  <span className="text-zinc-400">{battle.vocal_format?.replace('_', ' ') || "A Cappella"}</span>
                </div>
                <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-zinc-600">
                  <span>Entry ID</span>
                  <span className="text-zinc-800 font-mono select-all cursor-copy hover:text-zinc-500 transition-colors">{battle.id}</span>
                </div>
              </div>
            </section>

          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
