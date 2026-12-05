"use client";

import Link from "next/link";
import Image from "next/image";
import { Calendar, MapPin } from "@/components/ui/icons";
import { formatDate } from "@/lib/utils";
import { LeagueEvent } from "./types";

interface EventsTabProps {
  events: LeagueEvent[];
}

export function EventsTab({ events }: EventsTabProps) {
  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 border border-border bg-card rounded-none text-center px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
        <Calendar className="w-8 h-8 text-muted-foreground/40 mb-3" />
        <p className="text-sm font-bold uppercase tracking-wider text-foreground">
          No events archived
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          No events have been published yet for this league.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        {events.map((event) => (
          <Link
            key={event.id}
            href={`/event/${event.slug}`}
            className="group flex flex-col border border-border bg-card hover:bg-accent/40 hover:border-foreground/30 transition-all rounded-none overflow-hidden"
          >
            {/* Poster Thumbnail */}
            <div className="relative aspect-[3/4] w-full bg-muted overflow-hidden">
              {event.posterUrl ? (
                <Image
                  src={event.posterUrl}
                  alt={event.event_name}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="flex items-center justify-center w-full h-full text-xs font-bold uppercase text-muted-foreground">
                  No Poster
                </div>
              )}
              {event.battlesCount > 0 && (
                <div className="absolute top-2 right-2 bg-black/80 backdrop-blur-sm text-[10px] font-mono font-bold text-white px-2 py-0.5 border border-white/10 rounded-none">
                  {event.battlesCount} Battles
                </div>
              )}
              {event.coOrganizers && event.coOrganizers.length > 0 && (
                <div className="absolute bottom-2 left-2 bg-black/80 backdrop-blur-sm text-[10px] font-bold uppercase tracking-wider text-neutral-200 px-2 py-0.5 border border-white/15 rounded-none truncate max-w-[calc(100%-1rem)]">
                  × {event.coOrganizers.map((o) => o.name).join(" × ")}
                </div>
              )}
            </div>

            {/* Event Info */}
            <div className="p-4 flex flex-col gap-1.5">
              <h3 className="text-sm font-black uppercase tracking-tight text-foreground line-clamp-1 group-hover:text-foreground">
                {event.event_name}
              </h3>

              {event.date && (
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <Calendar className="w-3 h-3 text-muted-foreground" />
                  <span>{formatDate(event.date)}</span>
                </div>
              )}

              {(event.venue_name || event.city) && (
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground/80 truncate">
                  <MapPin className="w-3 h-3 text-muted-foreground shrink-0" />
                  <span className="truncate">
                    {[event.venue_name, event.city].filter(Boolean).join(", ")}
                  </span>
                </div>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
