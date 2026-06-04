"use client";

import { createClient } from "@/lib/supabase/client";
import useSWR from "swr";
import { Skeleton } from "@/components/ui/skeleton";
import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Trophy, Calendar, Swords } from "lucide-react";

interface TournamentSeriesTournamentsTabProps {
  seriesId: string;
}

export default function TournamentSeriesTournamentsTab({
  seriesId,
}: TournamentSeriesTournamentsTabProps) {
  const fetchSeriesTournaments = async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("tournaments")
      .select(`
        id,
        name,
        slug,
        year,
        status,
        logo:logo_id(public_url, alt_text),
        placements:tournament_placements(
          placement,
          emcee:emcees(stage_name)
        ),
        battles:battles(count)
      `)
      .eq("series_id", seriesId)
      .order("year", { ascending: false });

    if (error) throw error;
    
    return data?.map((t: any) => ({
      ...t,
      champion: (() => {
        const p = t.placements?.find((p: any) => p.placement === 1);
        if (!p || !p.emcee) return null;
        return Array.isArray(p.emcee) ? p.emcee : [p.emcee];
      })(),
      runner_up: (() => {
        const p = t.placements?.find((p: any) => p.placement === 2);
        if (!p || !p.emcee) return null;
        return Array.isArray(p.emcee) ? p.emcee : [p.emcee];
      })(),
    }));
  };

  const {
    data: tournaments,
    error,
    isLoading,
  } = useSWR(
    seriesId ? `series-tournaments-${seriesId}` : null,
    fetchSeriesTournaments
  );

  if (isLoading) {
    return (
      <div className="space-y-3 p-6">
        {[1, 2, 3].map((i) => (
          <Skeleton
            key={i}
            className="h-24 w-full rounded-none border border-neutral-800 bg-neutral-900/50"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-center">
        <p className="text-sm text-neutral-400">
          Error loading tournaments: {error.message}
        </p>
      </div>
    );
  }

  if (!tournaments || tournaments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-none border border-neutral-800 bg-neutral-900">
          <Trophy className="text-neutral-600" size={24} />
        </div>
        <h3 className="font-medium text-neutral-300">No tournaments found</h3>
        <p className="mt-1 text-sm text-neutral-500">
          This series doesn't have any linked tournaments yet.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex shrink-0 items-center justify-between border-b border-neutral-800 bg-black/50 px-6 py-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-neutral-100">
          <Trophy size={16} className="text-neutral-500" />
          {tournaments.length} {tournaments.length === 1 ? "Tournament" : "Tournaments"}
        </h3>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-6">
        {tournaments.map((tournament: any) => (
          <div
            key={tournament.id}
            className="group flex flex-col gap-4 rounded-none border border-neutral-800 bg-neutral-900/30 p-4 transition-all duration-300 hover:bg-neutral-800/40"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-none border border-neutral-800 bg-black">
                  {tournament.logo?.public_url ? (
                    <Image
                      src={tournament.logo.public_url}
                      alt={tournament.logo.alt_text || tournament.name}
                      fill
                      className="object-cover transition-transform duration-300"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-neutral-900 to-neutral-950 text-neutral-600">
                      <Trophy size={20} />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-bold text-neutral-100 transition-colors group-hover:text-white">
                      {tournament.name}
                    </h4>
                    {tournament.year && (
                      <span className="rounded-none border border-purple-500/20 bg-white text-black/10 px-1.5 py-0.5 text-[10px] font-black tracking-tighter text-neutral-300 uppercase">
                        {tournament.year}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    {tournament.champion && tournament.champion.length > 0 && (
                      <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                        <Trophy size={12} className="shrink-0 text-yellow-500" />
                        <span className="font-semibold">{tournament.champion.map((c: any) => c.stage_name).join(" & ")}</span>
                      </div>
                    )}
                    {tournament.runner_up && tournament.runner_up.length > 0 && (
                      <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 font-medium">
                        <span className="text-neutral-600 italic">Runner up:</span>
                        <span>{tournament.runner_up.map((r: any) => r.stage_name).join(" & ")}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-end gap-2">
                <div className="flex items-center gap-1.5 rounded-none border border-neutral-800 bg-black px-2 py-1">
                  <Swords size={12} className="text-neutral-500" />
                  <span className="text-xs font-bold text-neutral-300">
                    {tournament.battles?.[0]?.count || 0}
                  </span>
                </div>
                {tournament.slug && (
                  <Link
                    href={`/tournaments/${tournament.slug}`}
                    target="_blank"
                    className="rounded-none p-1.5 text-neutral-500 opacity-0 transition-all hover:bg-neutral-800 hover:text-white group-hover:opacity-100"
                    title="View public page"
                  >
                    <ExternalLink size={14} />
                  </Link>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-neutral-800/50 pt-3">
              <span
                className={`rounded-none border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest ${
                  tournament.status === "published"
                    ? "border-green-500/20 bg-green-500/10 text-green-500"
                    : tournament.status === "unlisted"
                      ? "border-amber-500/20 bg-amber-500/10 text-amber-500"
                      : "border-neutral-500/20 bg-neutral-500/10 text-neutral-500"
                }`}
              >
                {tournament.status}
              </span>
              <span className="font-mono text-[10px] text-neutral-600">
                {tournament.id}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
