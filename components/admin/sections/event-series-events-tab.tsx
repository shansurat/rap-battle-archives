"use client";

import { createClient } from "@/lib/supabase/client";
import useSWR from "swr";
import { Skeleton } from "@/components/ui/skeleton";
import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Calendar, MapPin, Swords } from "lucide-react";
import { format } from "date-fns";

interface EventSeriesEventsTabProps {
  seriesId: string;
}

export default function EventSeriesEventsTab({ seriesId }: EventSeriesEventsTabProps) {
  const fetchSeriesEvents = async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("events")
      .select(`
        id,
        event_name,
        date,
        venue_name,
        city,
        edition_number,
        slug,
        status,
        logo:logo_id(public_url, alt_text),
        battles:battles(count)
      `)
      .eq("series_id", seriesId)
      .order("edition_number", { ascending: false, nullsFirst: false })
      .order("date", { ascending: false });

    if (error) throw error;
    return data;
  };

  const { data: events, error, isLoading } = useSWR(
    seriesId ? `series-events-${seriesId}` : null,
    fetchSeriesEvents
  );

  if (isLoading) {
    return (
      <div className="space-y-3 p-6">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 w-full bg-zinc-900/50 rounded-lg border border-zinc-800" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-center">
        <p className="text-red-400 text-sm">Error loading events: {error.message}</p>
      </div>
    );
  }

  if (!events || events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center">
        <div className="h-12 w-12 rounded-full bg-zinc-900 flex items-center justify-center mb-4 border border-zinc-800">
          <Calendar className="text-zinc-600" size={24} />
        </div>
        <h3 className="text-zinc-300 font-medium">No events found</h3>
        <p className="text-zinc-500 text-sm mt-1">
          This series doesn't have any linked events yet.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col overflow-hidden h-full">
      <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-3 shrink-0 bg-zinc-950/50">
        <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
          <Calendar size={16} className="text-zinc-500" />
          {events.length} {events.length === 1 ? "Event" : "Events"}
        </h3>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-3">
        {events.map((event: any) => (
          <div
            key={event.id}
            className="group flex flex-col gap-4 p-4 rounded-xl border border-zinc-800 bg-zinc-900/30 hover:bg-zinc-800/40 transition-all duration-300"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 shadow-inner">
                  {event.logo?.public_url ? (
                    <Image
                      src={event.logo.public_url}
                      alt={event.logo.alt_text || event.event_name}
                      fill
                      className="object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-900 to-zinc-950 text-zinc-600">
                      <Calendar size={20} />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-bold text-zinc-100 group-hover:text-white transition-colors">
                      {event.event_name}
                    </h4>
                    {event.edition_number && (
                      <span className="text-[10px] font-black uppercase tracking-tighter text-red-500 bg-red-500/10 px-1.5 py-0.5 rounded border border-red-500/20">
                        Ed. {event.edition_number}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                      <Calendar size={12} className="shrink-0" />
                      <span>{event.date ? format(new Date(event.date), "MMM d, yyyy") : "Date TBA"}</span>
                    </div>
                    {(event.venue_name || event.city) && (
                      <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                        <MapPin size={12} className="shrink-0" />
                        <span className="truncate max-w-[150px]">
                          {[event.venue_name, event.city].filter(Boolean).join(", ")}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-end gap-2">
                <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-zinc-950 border border-zinc-800">
                  <Swords size={12} className="text-zinc-500" />
                  <span className="text-xs font-bold text-zinc-300">
                    {event.battles?.[0]?.count || 0}
                  </span>
                </div>
                {event.slug && (
                  <Link
                    href={`/events/${event.slug}`}
                    target="_blank"
                    className="p-1.5 rounded-full text-zinc-500 hover:text-white hover:bg-zinc-800 transition-all opacity-0 group-hover:opacity-100"
                    title="View public page"
                  >
                    <ExternalLink size={14} />
                  </Link>
                )}
              </div>
            </div>
            
            <div className="flex items-center justify-between border-t border-zinc-800/50 pt-3">
              <span className={`text-[9px] uppercase tracking-widest font-bold px-1.5 py-0.5 rounded ${
                event.status === 'published' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 
                event.status === 'unlisted' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' : 
                'bg-zinc-500/10 text-zinc-500 border border-zinc-500/20'
              }`}>
                {event.status}
              </span>
              <span className="text-[10px] font-mono text-zinc-600">
                {event.id}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
