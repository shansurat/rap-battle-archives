import { Suspense } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Roster | Rap Battle Archives",
  description: "A comprehensive archive of battle rappers — the roster.",
};
import { createClient } from "@/lib/supabase/server";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import { Swords, Calendar, Trophy } from "lucide-react";

async function EmceeGrid() {
  const supabase = await createClient();

  // Robustly fetch deeply joined database elements
  const { data, error } = await supabase
    .from("emcees")
    .select(`
      id,
      slug,
      stage_name,
      hometown,
      aliases,
      avatar: images (
        public_url,
        alt_text
      ),
      emcee_crews ( crews ( name ) ),
      emcee_tags ( tags ( name ) ),
      battle_participants (
        battle:battle_id (
          id,
          event_id,
          tournament_id
        )
      )
    `)
    .eq("status", "published")
    .order("stage_name", { ascending: true });

  if (error) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-red-900 bg-red-950/20 text-red-500">
        <p>Database Error: {error.message}</p>
      </div>
    );
  }

  // Pre-process and strictly sanitize the data layer
  const emcees = (data || []).map((row: any) => {
    const crews = row.emcee_crews
      ? row.emcee_crews.map((c: any) => c.crews?.name).filter(Boolean)
      : [];
    const tags = row.emcee_tags
      ? row.emcee_tags.map((t: any) => t.tags?.name).filter(Boolean)
      : [];

    let avatarUrl = null;
    let avatarAlt = null;

    // Unconditionally safely parse avatar object
    if (row.avatar) {
      const avatarObj = Array.isArray(row.avatar) ? row.avatar[0] : row.avatar;
      if (avatarObj) {
        avatarUrl = avatarObj.public_url || null;
        avatarAlt = avatarObj.alt_text || row.stage_name;
      }
    }

    const battleParticipants = row.battle_participants || [];
    let battlesCount = 0;
    const eventsSet = new Set();
    const tournamentsSet = new Set();

    battleParticipants.forEach((bp: any) => {
      const battle = Array.isArray(bp.battle) ? bp.battle[0] : bp.battle;
      if (battle) {
        battlesCount++;
        if (battle.event_id) eventsSet.add(battle.event_id);
        if (battle.tournament_id) tournamentsSet.add(battle.tournament_id);
      }
    });

    return {
      id: row.id,
      slug: row.slug,
      stageName: row.stage_name || "Unknown Emcee",
      aliases: row.aliases || [],
      hometown: row.hometown,
      crews,
      tags,
      avatarUrl,
      avatarAlt,
      battlesCount,
      eventsCount: eventsSet.size,
      tournamentsCount: tournamentsSet.size,
    };
  });

  if (emcees.length === 0) {
    return (
      <div className="flex h-64 w-full flex-col items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/40 text-zinc-500">
        <p className="text-xl font-bold uppercase tracking-wider text-zinc-400">The roster is empty</p>
        <p className="mt-2 text-sm">No emcees have been published yet.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {emcees.map((emcee) => (
        <Link
          href={emcee.slug ? `/emcee/${emcee.slug}` : `#`}
          key={emcee.id}
          className="group block h-full outline-none"
        >
          <article className="flex h-full flex-col overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 transition-all duration-300 group-hover:-translate-y-1 group-hover:border-red-900 group-hover:shadow-[0_10px_40px_-15px_rgba(220,38,38,0.5)] group-focus-visible:ring-2 group-focus-visible:ring-red-500 transform-gpu">

            <figure className="relative aspect-square w-full overflow-hidden rounded-t-lg bg-zinc-900 m-0 transform-gpu">
              {emcee.avatarUrl ? (
                <Image
                  src={emcee.avatarUrl}
                  alt={emcee.avatarAlt}
                  fill
                  className="object-cover transition-all duration-700 ease-in-out group-hover:scale-105 group-hover:opacity-90 grayscale group-hover:grayscale-0"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-zinc-900">
                  <span className="font-mono text-xs uppercase tracking-widest text-zinc-700">No Image</span>
                </div>
              )}
              {/* Fade gradient spanning over the bottom of the image behind the text */}
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent" />
            </figure>

            <div className="relative z-10 -mt-20 flex flex-1 flex-col p-6 pt-0">
              <h2 className="mb-1 text-3xl font-black tracking-tighter text-white drop-shadow-md transition-colors group-hover:text-red-500 line-clamp-2">
                {emcee.stageName}
              </h2>

              {emcee.crews.length > 0 && (
                <p className="mb-4 text-xs font-bold uppercase tracking-widest text-red-500 line-clamp-1">
                  {emcee.crews.join(" • ")}
                </p>
              )}

              <div className="mt-auto flex flex-col gap-4 opacity-80 transition-opacity group-hover:opacity-100">
                {/* Stats Row */}
                <div className="flex flex-wrap items-center gap-4 text-zinc-400">
                  <div className="flex items-center gap-1.5" title="Battles">
                    <Swords className="h-4 w-4" />
                    <span className="text-sm font-bold font-mono">{emcee.battlesCount}</span>
                  </div>
                  <div className="flex items-center gap-1.5" title="Events">
                    <Calendar className="h-4 w-4" />
                    <span className="text-sm font-bold font-mono">{emcee.eventsCount}</span>
                  </div>
                  <div className="flex items-center gap-1.5" title="Tournaments">
                    <Trophy className="h-4 w-4" />
                    <span className="text-sm font-bold font-mono">{emcee.tournamentsCount}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  {emcee.hometown && (
                    <p className="text-sm text-zinc-300">
                      <span className="font-bold text-zinc-600 mr-2 text-xs tracking-wider">FROM</span>
                      {emcee.hometown}
                    </p>
                  )}
                  {emcee.aliases.length > 0 && (
                    <p className="line-clamp-1 text-sm text-zinc-300">
                      <span className="font-bold text-zinc-600 mr-2 text-xs tracking-wider">AKA</span>
                      {emcee.aliases.join(", ")}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </article>
        </Link>
      ))}
    </div>
  );
}

export default function EmceesRosterPage() {
  return (
    <div className="min-h-screen flex flex-col bg-zinc-950 font-sans text-zinc-100 selection:bg-red-900 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-16 md:py-24">
        <header className="mb-16 md:mb-24 flex flex-col items-center text-center">
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-black uppercase tracking-tighter text-white mb-6">
            The <span className="text-red-600 block sm:inline">Roster</span>
          </h1>
          <p className="max-w-2xl text-lg md:text-xl text-zinc-400">
            A comprehensive archive of the greatest battle rap legends, heavyweights, and rising prospects.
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
          <EmceeGrid />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
