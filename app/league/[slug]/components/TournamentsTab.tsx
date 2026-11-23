"use client";

import Link from "next/link";
import Image from "next/image";
import { Trophy, Calendar } from "@/components/ui/icons";
import { LeagueTournament } from "./types";

interface TournamentsTabProps {
  tournaments: LeagueTournament[];
}

export function TournamentsTab({ tournaments }: TournamentsTabProps) {
  if (tournaments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 border border-border bg-card rounded-none text-center px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
        <Trophy className="w-8 h-8 text-muted-foreground/40 mb-3" />
        <p className="text-sm font-bold uppercase tracking-wider text-foreground">
          No tournaments found
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          No tournaments are currently recorded for this league.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
        {tournaments.map((tournament) => (
          <Link
            key={tournament.id}
            href={`/tournament/${tournament.slug}`}
            className="group flex items-center gap-4 p-4 border border-border bg-card hover:bg-accent/40 hover:border-foreground/30 transition-all rounded-none"
          >
            {/* Logo / Poster Icon */}
            <div className="relative w-16 h-16 bg-muted overflow-hidden shrink-0 border border-border rounded-none">
              {tournament.logoUrl || tournament.posterUrl ? (
                <Image
                  src={tournament.logoUrl || tournament.posterUrl!}
                  alt={tournament.name}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="flex items-center justify-center w-full h-full text-muted-foreground">
                  <Trophy className="w-6 h-6" />
                </div>
              )}
            </div>

            {/* Info */}
            <div className="flex flex-col min-w-0 flex-1">
              <h3 className="text-sm font-black uppercase tracking-tight text-foreground truncate group-hover:text-foreground">
                {tournament.name}
              </h3>
              {tournament.year && (
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-1">
                  <Calendar className="w-3 h-3 text-muted-foreground" />
                  <span>{tournament.year}</span>
                </div>
              )}
              {tournament.status && (
                <span className="text-[9px] uppercase tracking-widest text-muted-foreground/70 mt-1">
                  {tournament.status}
                </span>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
