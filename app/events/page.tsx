import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Calendar, MapPin, Shield, ArrowRight, Music, Users, ExternalLink } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "Events",
  description: "Explore the live events, regional cards, and landmark battle nights.",
  openGraph: {
    title: "Events ▪ RBA",
    description: "Explore the live events, regional cards, and landmark battle nights.",
  },
  twitter: {
    title: "Events ▪ RBA",
    description: "Explore the live events, regional cards, and landmark battle nights.",
  }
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
      <div className="flex h-64 items-center justify-center rounded-none border border-neutral-800 bg-neutral-900 text-neutral-300">
        <p>Database Error: {error.message}</p>
      </div>
    );
  }

  if (!events || events.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-none border border-neutral-800 bg-black/20 text-neutral-400">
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
            <article className="relative h-full bg-black border border-neutral-900 rounded-none overflow-hidden transition-all duration-300 hover:border-neutral-700 flex flex-col">
              <div className="p-8 flex flex-col gap-6 flex-1">
                <div className="flex justify-between items-start">
                  <div className="size-14 rounded-none bg-neutral-900 border border-neutral-800 flex items-center justify-center overflow-hidden relative">
                    {logo?.public_url ? (
                      <img src={logo.public_url} alt={org.name} className="size-full object-cover grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-300" />
                    ) : (
                      <Calendar className="size-6 text-neutral-700 group-hover:text-white transition-colors" />
                    )}
                  </div>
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
                    <Shield className="size-3 text-neutral-700" />
                    <span className="truncate">{org?.name || "Independent"}</span>
                  </div>
                </div>

                <div className="space-y-3 pt-6 border-t border-neutral-900/50 mt-auto">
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

              <div className="px-8 py-4 bg-neutral-900/30 border-t border-neutral-900 flex items-center justify-between group-hover:bg-neutral-900 transition-colors">
                <span className="text-[10px] font-black uppercase tracking-widest text-neutral-500 group-hover:text-neutral-200 transition-colors">Event Details</span>
                <ArrowRight className="size-4 text-neutral-700 group-hover:text-neutral-300 transition-all" />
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
    <div className="min-h-[100dvh] flex flex-col bg-black font-sans text-neutral-100 selection:bg-neutral-800 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="mb-10 md:mb-14 text-center mt-2 md:mt-4">
          <h1 className="text-xl md:text-[26px] font-normal text-neutral-300 tracking-wide font-sans">
            The Events — <span className="text-neutral-400">from regional showcases to stadium-sized landmark cards.</span>
          </h1>
        </div>

        <Suspense fallback={<LoadingState message="Loading..." />}>
          <EventsGrid />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
