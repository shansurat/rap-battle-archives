import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import { ChevronLeft, MapPin, Calendar, ExternalLink } from "@/components/ui/icons";
import { getBaseUrl } from "@/lib/utils";
import { formatBattleTitle } from "@/app/battles/data";

interface EventPageProps {
  params: Promise<{
    slug: string;
  }>;
}

async function EventDetail({ slug }: { slug: string }) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("events")
    .select(`
      id,
      event_name,
      slug,
      venue_name,
      address,
      city,
      country,
      date,
      google_maps_url,
      status,
      poster_id,
      poster:images!poster_id (
        id,
        public_url,
        alt_text
      ),
      logo_id,
      logo:images!logo_id (
        id,
        public_url,
        alt_text
      ),
      organization:organizations (
        id,
        name,
        slug,
        logo_image:images!logo_id (
          public_url
        )
      ),
      battles (
        id,
        slug,
        name,
        match_format,
        vocal_format,
        status,
        battle_participants (
          team_side,
          billed_as,
          emcee:emcees(id, stage_name, slug)
        )
      )
    `)
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (error || !data) {
    notFound();
  }

  const event = data;
  
  const posterImg = Array.isArray(event.poster) ? event.poster[0] : event.poster;
  const posterUrl = posterImg?.public_url;
  
  const logoImg = Array.isArray(event.logo) ? event.logo[0] : event.logo;
  const logoUrl = logoImg?.public_url;

  const org = Array.isArray(event.organization) ? event.organization[0] : event.organization;
  const orgLogoImg = Array.isArray(org?.logo_image) ? org?.logo_image[0] : org?.logo_image;
  
  const battles = (event.battles || []).filter((b: any) => b.status === 'published');

  const locationParts = [event.venue_name, event.city, event.country].filter(Boolean);
  
  const defaultUrl = getBaseUrl();
  const eventUrl = `${defaultUrl}/event/${slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.event_name || "Unknown Event",
    startDate: event.date || undefined,
    url: eventUrl,
    image: posterUrl || logoUrl || undefined,
    location: locationParts.length > 0 ? {
      "@type": "Place",
      name: event.venue_name || undefined,
      address: {
        "@type": "PostalAddress",
        streetAddress: event.address || undefined,
        addressLocality: event.city || undefined,
        addressCountry: event.country || undefined,
      }
    } : undefined,
    organizer: org ? {
      "@type": "Organization",
      name: org.name,
      url: `${defaultUrl}/league/${org.slug}`
    } : undefined,
  };

  return (
    <article className="w-full">
      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      
      {/* Back Button */}
      <div className="max-w-6xl mx-auto px-6 pt-6 mb-8">
        <Link
          href="/events"
          className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-neutral-400 hover:text-neutral-300 transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Events
        </Link>
      </div>

      {/* Hero Section */}
      <div className="w-full bg-gradient-to-b from-neutral-900 to-neutral-950 border-b border-neutral-800">
        <div className="max-w-6xl mx-auto px-6 py-12 md:py-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12 items-start">
            {/* Poster Image - Left Side */}
            <div className="md:col-span-1">
              {posterUrl ? (
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-none border border-neutral-800 bg-neutral-900 shadow-2xl">
                  <Image
                    src={posterUrl}
                    alt={posterImg?.alt_text || event.event_name}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, 33vw"
                    priority
                  />
                </div>
              ) : logoUrl ? (
                <div className="relative aspect-square w-full overflow-hidden rounded-none border border-neutral-800 bg-neutral-900 shadow-2xl flex items-center justify-center p-8">
                   <Image
                    src={logoUrl}
                    alt={logoImg?.alt_text || event.event_name}
                    fill
                    className="object-contain p-8 opacity-50"
                  />
                </div>
              ) : (
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-none border border-neutral-800 bg-neutral-900 flex items-center justify-center">
                  <span className="font-mono text-xs uppercase tracking-widest text-neutral-700">
                    No Poster
                  </span>
                </div>
              )}
            </div>

            {/* Header & Meta Info - Right Side */}
            <div className="md:col-span-2 flex flex-col justify-start">
              {/* Organization Label */}
              {org && (
                <div className="mb-4">
                  <Link href={`/league/${org.slug}`} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-none border border-neutral-800 bg-neutral-900 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:border-neutral-700 hover:bg-neutral-800 transition-all">
                    {orgLogoImg?.public_url && (
                      <Image
                        src={orgLogoImg.public_url}
                        alt={org.name}
                        width={16}
                        height={16}
                        className="rounded-none object-contain"
                      />
                    )}
                    {org.name}
                  </Link>
                </div>
              )}

              {/* Title Section */}
              <div className="mb-8">
                <h1 className="text-5xl md:text-6xl lg:text-7xl font-black uppercase tracking-tighter text-white leading-none mb-4">
                  {event.event_name}
                </h1>
              </div>

              {/* Key Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8 bg-neutral-900/50 border border-neutral-800 p-6">
                {event.date && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2 flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      Date
                    </p>
                    <p className="text-base md:text-lg text-neutral-200 font-semibold">
                      {new Date(event.date).toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </p>
                  </div>
                )}

                {locationParts.length > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2 flex items-center gap-2">
                      <MapPin className="w-4 h-4" />
                      Location
                    </p>
                    <p className="text-base text-neutral-200 font-semibold mb-1">
                      {event.venue_name || "Venue TBA"}
                    </p>
                    <p className="text-sm text-neutral-400">
                      {[event.city, event.country].filter(Boolean).join(", ")}
                    </p>
                    {event.address && (
                      <p className="text-xs text-neutral-500 mt-1">{event.address}</p>
                    )}
                    {event.google_maps_url && (
                      <a href={event.google_maps_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 mt-2">
                        View on Maps <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content Sections */}
      <div className="max-w-6xl mx-auto px-6 py-16 md:py-24">
        {/* Battles List */}
        <section>
          <h2 className="text-3xl font-black uppercase tracking-tighter text-white mb-8 flex items-center gap-3">
            Battle Card
            <span className="text-sm rounded-none bg-neutral-800 px-2 py-1 text-neutral-400 font-bold ml-2">
              {battles.length}
            </span>
          </h2>

          {battles.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {battles.map((battle: any) => {
                const title = formatBattleTitle(battle.slug);
                return (
                  <Link
                    key={battle.id}
                    href={`/battle/${battle.slug}`}
                    className="group block p-5 rounded-none border border-neutral-800 bg-neutral-900/40 hover:bg-neutral-800 hover:border-neutral-700 transition-all"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <h3 className="text-lg font-black uppercase tracking-tighter text-neutral-200 group-hover:text-white transition-colors">
                        {title}
                      </h3>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {battle.match_format && (
                        <span className="inline-flex rounded-none bg-neutral-800 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                          {battle.match_format}
                        </span>
                      )}
                      {battle.vocal_format && (
                        <span className="inline-flex rounded-none bg-neutral-800 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                          {battle.vocal_format}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center border border-neutral-800 bg-neutral-900/30">
              <p className="text-neutral-500 font-bold uppercase tracking-widest text-sm">No battles announced yet</p>
            </div>
          )}
        </section>
      </div>
    </article>
  );
}

export async function generateMetadata(
  { params }: EventPageProps
): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("events")
    .select("event_name, city, country, date")
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (!data) {
    return {
      title: "Event Not Found",
      description: "The requested event could not be found.",
    };
  }

  const dateStr = data.date ? new Date(data.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric'}) : "";
  const locationStr = [data.city, data.country].filter(Boolean).join(", ");
  
  const description = `Details and battle card for ${data.event_name}${dateStr ? ` taking place on ${dateStr}` : ""}${locationStr ? ` in ${locationStr}` : ""}.`;

  return {
    title: data.event_name,
    description,
    alternates: {
      canonical: `/event/${slug}`,
    },
    openGraph: {
      title: `${data.event_name} ▪ RBA`,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${data.event_name} ▪ RBA`,
      description,
    }
  };
}

export default function EventPage({ params }: EventPageProps) {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-black font-sans text-neutral-100 selection:bg-neutral-800 selection:text-white">
      <Suspense fallback={<div className="h-20 border-b border-neutral-900 bg-black/70" />}>
        <SiteHeader />
      </Suspense>
      <main className="flex-1">
        <Suspense fallback={<LoadingState message="Loading..." />}>
          <EventDetailWrapper params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function EventDetailWrapper({ params }: EventPageProps) {
  const { slug } = await params;
  return <EventDetail slug={slug} />;
}
