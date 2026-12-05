"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useInView } from "react-intersection-observer";
import { fetchEventsPage } from "./actions";
import { Loader2 } from "lucide-react";
import { Calendar, MapPin, Shield, ArrowRight } from "@/components/ui/icons";
import {
  formatOrganizersLabel,
  resolveEventOrganizers,
} from "@/lib/utils/event-organizers";

interface EventItem {
  id: string;
  event_name: string;
  slug: string;
  date: string | null;
  city: string | null;
  country: string | null;
  organization: any;
  event_organizations?: any;
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function EventsListClient({ initialEvents, initialCount }: { initialEvents: EventItem[], initialCount: number }) {
  const [events, setEvents] = useState<EventItem[]>(initialEvents);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(initialEvents.length < initialCount);
  const [isLoading, setIsLoading] = useState(false);

  const { ref, inView } = useInView({
    threshold: 0,
    rootMargin: '100px',
  });

  const loadMore = useCallback(async () => {
    if (isLoading || !hasMore) return;
    
    setIsLoading(true);
    try {
      const nextPage = page + 1;
      const { events: newEvents } = await fetchEventsPage(nextPage, 12);
      
      if (newEvents.length === 0) {
        setHasMore(false);
      } else {
        setEvents(prev => [...prev, ...newEvents]);
        setPage(nextPage);
        if (newEvents.length < 12) {
          setHasMore(false);
        }
      }
    } catch (error) {
      console.error("Failed to load more events:", error);
    } finally {
      setIsLoading(false);
    }
  }, [page, hasMore, isLoading]);

  useEffect(() => {
    if (inView) {
      loadMore();
    }
  }, [inView, loadMore]);

  if (events.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-neutral-800 bg-black/20 text-neutral-400">
        <p>No events found.</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {events.map((event) => {
          const organizers = resolveEventOrganizers(event);
          const primaryOrg = organizers[0] || null;
          const isCollab = organizers.length > 1;
          const orgLabel = formatOrganizersLabel(organizers) || "Independent";

          return (
            <Link key={event.id} href={`/event/${event.slug}`} className="block h-full group">
              <article className="relative h-full bg-black border border-neutral-950 rounded-none overflow-hidden transition-all duration-300 hover:border-neutral-700 flex flex-col">
                <div className="p-8 flex flex-col gap-6 flex-1">
                  <div className="flex justify-between items-start">
                    {isCollab ? (
                      <div className="flex -space-x-2 items-center">
                        {organizers.slice(0, 2).map((org) => (
                          <div
                            key={org.id}
                            className="size-11 rounded-none bg-neutral-900 border border-neutral-800 flex items-center justify-center overflow-hidden relative"
                          >
                            {org.logoUrl ? (
                              <img
                                src={org.logoUrl}
                                alt={org.name}
                                className="size-full object-cover grayscale opacity-60 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-300"
                              />
                            ) : (
                              <span className="text-xs font-black text-neutral-500 uppercase">
                                {org.name.charAt(0)}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="size-14 rounded-none bg-neutral-900 border border-neutral-800 flex items-center justify-center overflow-hidden relative">
                        {primaryOrg?.logoUrl ? (
                          <img src={primaryOrg.logoUrl} alt={primaryOrg.name} className="size-full object-cover grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-300" />
                        ) : (
                          <Calendar className="size-6 text-neutral-700 group-hover:text-white transition-colors" />
                        )}
                      </div>
                    )}
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[10px] font-black font-mono text-neutral-600 uppercase tracking-widest leading-none">Status</span>
                      <span className="text-[10px] font-black text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-none border border-emerald-500/20 uppercase tracking-widest leading-none">Archived</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-2xl font-black tracking-tighter text-white group-hover:text-neutral-300 transition-colors leading-tight line-clamp-2">
                      {event.event_name}
                    </h2>
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-500">
                      <Shield className="size-3 text-neutral-700 shrink-0" />
                      <span className="truncate">{orgLabel}</span>
                    </div>
                  </div>

                  <div className="space-y-3 pt-6 border-t border-neutral-950/50 mt-auto">
                    <div className="flex items-center gap-3 text-neutral-400">
                      <Calendar className="size-3.5 text-neutral-700 shrink-0" />
                      <span className="text-xs font-semibold tabular-nums">{event.date ? formatDate(event.date) : "Unknown Date"}</span>
                    </div>
                    {(event.city || event.country) && (
                      <div className="flex items-center gap-3 text-neutral-400">
                        <MapPin className="size-3.5 text-neutral-700 shrink-0" />
                        <span className="text-xs font-semibold truncate">
                          {event.city}{event.city && event.country ? ", " : ""}{event.country}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-8 py-4 bg-neutral-900/30 border-t border-neutral-950 flex items-center justify-between group-hover:bg-neutral-900 transition-colors">
                  <span className="text-[10px] font-black uppercase tracking-widest text-neutral-500 group-hover:text-neutral-200 transition-colors">Event Details</span>
                  <ArrowRight className="size-4 text-neutral-700 group-hover:text-neutral-300 transition-all" />
                </div>
              </article>
            </Link>
          );
        })}
      </div>
      
      {hasMore && (
        <div ref={ref} className="w-full flex justify-center py-12">
          {isLoading && <Loader2 className="w-6 h-6 text-neutral-500 animate-spin" />}
        </div>
      )}
    </>
  );
}
