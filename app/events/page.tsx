import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Calendar, MapPin, Shield, ArrowRight, Music, Users, ExternalLink } from "lucide-react";

export const metadata: Metadata = {
  title: "Events | Rap Battle Archives",
  description: "Explore the live events, regional cards, and landmark battle nights.",
};

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

async function EventsGrid() {
  const supabase = await createClient();
  
  const { data: events, error } = await supabase
    .from("events")
    .select(`
      id,
      event_name,
      slug,
      date,
      city,
      country,
      organization:organization_id(id, name, slug, logo:logo_id(public_url))
    `)
    .order("date", { ascending: false })
    .order("event_name", { ascending: true });

  if (error) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-red-900 bg-red-950/20 text-red-500">
        <p>Database Error: {error.message}</p>
      </div>
    );
  }

  if (!events || events.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950/20 text-zinc-400">
        <p>No events found.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
      {events.map((event) => {
        const org = Array.isArray(event.organization) ? event.organization[0] : event.organization;
        const logo = org?.logo && (Array.isArray(org.logo) ? org.logo[0] : org.logo);

        return (
          <Link key={event.id} href={`/event/${event.slug}`} className="block h-full group">
            <article className="relative h-full bg-zinc-950 border border-zinc-900 rounded-xl overflow-hidden transition-all duration-500 hover:border-zinc-700 hover:shadow-[0_20px_50px_-20px_rgba(0,0,0,0.8)] flex flex-col">
              <div className="p-8 flex flex-col gap-6 flex-1">
                <div className="flex justify-between items-start">
                  <div className="size-14 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center shadow-inner overflow-hidden relative">
                    {logo?.public_url ? (
                      <img src={logo.public_url} alt={org.name} className="size-full object-cover grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-500" />
                    ) : (
                      <Calendar className="size-6 text-zinc-700 group-hover:text-white transition-colors" />
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-[10px] font-black font-mono text-zinc-600 uppercase tracking-widest leading-none">Status</span>
                    <span className="text-[10px] font-black text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 uppercase tracking-widest leading-none">Archived</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className="text-2xl font-black tracking-tighter text-white group-hover:text-red-500 transition-colors leading-tight line-clamp-2">
                    {event.event_name}
                  </h2>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">
                    <Shield className="size-3 text-zinc-700" />
                    <span className="truncate">{org?.name || "Independent"}</span>
                  </div>
                </div>

                <div className="space-y-3 pt-6 border-t border-zinc-900/50 mt-auto">
                  <div className="flex items-center gap-3 text-zinc-400">
                    <Calendar className="size-3.5 text-zinc-700 shrink-0" />
                    <span className="text-xs font-semibold tabular-nums">{event.date ? formatDate(event.date) : "Unknown Date"}</span>
                  </div>
                  {(event.city || event.country) && (
                    <div className="flex items-center gap-3 text-zinc-400">
                      <MapPin className="size-3.5 text-zinc-700 shrink-0" />
                      <span className="text-xs font-semibold truncate">
                        {event.city}{event.city && event.country ? ", " : ""}{event.country}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="px-8 py-4 bg-zinc-900/30 border-t border-zinc-900 flex items-center justify-between group-hover:bg-zinc-900 transition-colors">
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 group-hover:text-zinc-200 transition-colors">Event Details</span>
                <ArrowRight className="size-4 text-zinc-700 group-hover:text-red-500 group-hover:translate-x-1 transition-all" />
              </div>
            </article>
          </Link>
        );
      })}
    </div>
  );
}

export default function EventsPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-zinc-950 font-sans text-zinc-100 selection:bg-red-900 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-16 md:py-24">
        <header className="mb-20 flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-[10px] font-black uppercase tracking-[0.2em] mb-6">
            <Calendar className="size-3" />
            Battle Night Cards
          </div>
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-black uppercase tracking-tighter text-white mb-6">
            The <span className="text-red-600">Events</span>
          </h1>
          <p className="max-w-2xl text-lg text-zinc-400">
            From regional showcases to stadium-sized landmark cards. The live history of the culture.
          </p>
        </header>

        <Suspense fallback={<div className="py-20 text-center text-zinc-600 font-mono text-[10px] uppercase tracking-[0.2em]">Gathering Event Records...</div>}>
          <EventsGrid />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
