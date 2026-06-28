import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import { ChevronLeft, MapPin, Calendar, ExternalLink, Users } from "@/components/ui/icons";
import { getBaseUrl } from "@/lib/utils";

interface LeaguePageProps {
  params: Promise<{
    slug: string;
  }>;
}

async function LeagueDetail({ slug }: { slug: string }) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("organizations")
    .select(`
      id,
      name,
      slug,
      aliases,
      description,
      status,
      founder,
      country,
      year_established,
      organization_type,
      operating_status,
      socials,
      logo_id,
      logo:images!logo_id (
        id,
        public_url,
        alt_text
      ),
      events (
        id,
        event_name,
        slug,
        date,
        status,
        poster_id,
        poster:images!poster_id (
          public_url
        )
      ),
      emcee_leagues (
        emcee_id,
        is_active,
        emcee:emcees(
          id,
          stage_name,
          slug,
          avatar_image:avatar_id(public_url)
        )
      )
    `)
    .eq("slug", slug)
    .eq("organization_type", "league")
    .eq("status", "published")
    .single();

  if (error || !data) {
    notFound();
  }

  const league = data;
  
  const logoImg = Array.isArray(league.logo) ? league.logo[0] : league.logo;
  const logoUrl = logoImg?.public_url;

  const socials = Object.entries((league.socials || {}) as Record<string, string>).map(([platform_name, url]) => ({
    platform_name,
    url,
  }));

  const aliases = typeof league.aliases === "string"
    ? league.aliases.split(",").map((a: string) => a.trim()).filter(Boolean)
    : Array.isArray(league.aliases)
    ? league.aliases.filter(Boolean)
    : [];

  const roster = (league.emcee_leagues || [])
    .map((el: any) => ({
      ...el,
      emcee: Array.isArray(el.emcee) ? el.emcee[0] : el.emcee,
    }))
    .filter((el: any) => el.emcee?.stage_name)
    .sort((a: any, b: any) => (a.emcee?.stage_name || "").localeCompare(b.emcee?.stage_name || ""));

  const events = (league.events || [])
    .filter((e: any) => e.status === "published")
    .sort((a: any, b: any) => {
      const dateA = a.date ? new Date(a.date).getTime() : 0;
      const dateB = b.date ? new Date(b.date).getTime() : 0;
      return dateB - dateA;
    });
  
  const defaultUrl = getBaseUrl();
  const leagueUrl = `${defaultUrl}/league/${slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsOrganization",
    name: league.name || "Unknown League",
    alternateName: aliases.length > 0 ? aliases : undefined,
    url: leagueUrl,
    image: logoUrl || undefined,
    description: league.description?.substring(0, 160) || undefined,
    foundingDate: league.year_established || undefined,
    founder: league.founder ? {
      "@type": "Person",
      name: league.founder
    } : undefined,
    sameAs: socials.map((s: any) => s.url).filter(Boolean),
    member: roster.map((m: any) => ({
      "@type": "Person",
      name: m.emcee?.stage_name,
      url: m.emcee?.slug ? `${defaultUrl}/emcee/${m.emcee.slug}` : undefined,
    }))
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
          href="/leagues"
          className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-neutral-400 hover:text-neutral-300 transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Leagues
        </Link>
      </div>

      {/* Hero Section */}
      <div className="w-full bg-gradient-to-b from-neutral-900 to-neutral-950 border-b border-neutral-800">
        <div className="max-w-6xl mx-auto px-6 py-12 md:py-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12 items-start">
            {/* Logo Image - Left Side */}
            <div className="md:col-span-1">
              {logoUrl ? (
                <div className="relative aspect-square w-full overflow-hidden rounded-none border border-neutral-800 bg-neutral-900">
                  <Image
                    src={logoUrl}
                    alt={logoImg?.alt_text || league.name}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, 33vw"
                    priority
                  />
                </div>
              ) : (
                <div className="relative aspect-square w-full overflow-hidden rounded-none border border-neutral-800 bg-neutral-900 flex items-center justify-center">
                  <span className="font-mono text-xs uppercase tracking-widest text-neutral-700">
                    No Logo
                  </span>
                </div>
              )}
            </div>

            {/* Header & Meta Info - Right Side */}
            <div className="md:col-span-2 flex flex-col justify-start">
              {/* Title Section */}
              <div className="mb-6">
                <div className="flex items-center gap-3 mb-3">
                  <span
                    className={`inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${league.operating_status === 'active' ? "bg-green-500/10 text-green-400 border border-green-500/20" : "bg-neutral-800 text-neutral-500 border border-neutral-700"}`}
                  >
                    {league.operating_status === 'active' ? "Active League" : league.operating_status}
                  </span>
                </div>
                <h1 className="text-5xl md:text-6xl lg:text-7xl font-black uppercase tracking-tighter text-white leading-none mb-3">
                  {league.name}
                </h1>
              </div>

              {/* Key Metadata Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 mb-8">
                {league.country && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2 flex items-center gap-1.5">
                      <MapPin className="w-3 h-3" />
                      Country
                    </p>
                    <p className="text-sm md:text-base text-neutral-300 font-semibold">
                      {league.country}
                    </p>
                  </div>
                )}

                {league.year_established && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2 flex items-center gap-1.5">
                      <Calendar className="w-3 h-3" />
                      Established
                    </p>
                    <p className="text-sm md:text-base text-neutral-300 font-semibold">
                      {league.year_established}
                    </p>
                  </div>
                )}
                
                {league.founder && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2 flex items-center gap-1.5">
                      <Users className="w-3 h-3" />
                      Founder
                    </p>
                    <p className="text-sm md:text-base text-neutral-300 font-semibold">
                      {league.founder}
                    </p>
                  </div>
                )}
              </div>

              {/* Aliases */}
              {aliases.length > 0 && (
                <div className="mb-8">
                  <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2">
                    Also Known As
                  </p>
                  <p className="text-sm text-neutral-300">{aliases.join(", ")}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content Sections */}
      <div className="max-w-6xl mx-auto px-6 py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 lg:gap-16">
          <div className="lg:col-span-2 space-y-16">
            {/* Description */}
            {league.description && (
              <section>
                <h2 className="text-3xl font-black uppercase tracking-tighter text-white mb-6">
                  About
                </h2>
                <div className="prose prose-invert max-w-none">
                  <div className="text-neutral-300 leading-relaxed space-y-4 text-base md:text-lg">
                    {league.description.split("\\n\\n").map((paragraph: string, idx: number) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Events */}
            {events.length > 0 && (
              <section>
                <h2 className="text-3xl font-black uppercase tracking-tighter text-white mb-6 flex items-center gap-3">
                  <Calendar className="w-6 h-6 text-neutral-500" />
                  Events
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {events.map((event: any) => {
                    const posterImg = Array.isArray(event.poster) ? event.poster[0] : event.poster;
                    return (
                      <Link
                        key={event.id}
                        href={`/event/${event.slug}`}
                        className="group flex gap-4 p-3 rounded-none border border-neutral-800 bg-neutral-900/40 hover:bg-neutral-800 hover:border-neutral-700 transition-all"
                      >
                        <div className="relative w-16 h-24 rounded-none overflow-hidden bg-neutral-950 shrink-0">
                          {posterImg?.public_url ? (
                            <Image
                              src={posterImg.public_url}
                              alt={event.event_name}
                              fill
                              className="object-cover transition-transform group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex items-center justify-center w-full h-full text-[10px] font-bold text-neutral-600 bg-neutral-900 p-2 text-center uppercase">
                              No Poster
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col min-w-0 justify-center">
                          <span className="text-base font-black uppercase tracking-tighter text-neutral-200 group-hover:text-white leading-tight line-clamp-2 mb-2">
                            {event.event_name}
                          </span>
                          {event.date && (
                            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                              {new Date(event.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric'})}
                            </span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Roster */}
            {roster.length > 0 && (
              <section>
                <h2 className="text-3xl font-black uppercase tracking-tighter text-white mb-6 flex items-center gap-3">
                  <Users className="w-6 h-6 text-neutral-500" />
                  Affiliated Emcees
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {roster.map((member: any) => {
                    const avatarImg = Array.isArray(member.emcee?.avatar_image) ? member.emcee?.avatar_image[0] : member.emcee?.avatar_image;
                    return (
                      <Link
                        key={member.emcee_id}
                        href={member.emcee?.slug ? `/emcee/${member.emcee.slug}` : "#"}
                        className="group flex items-center gap-3 p-3 rounded-none border border-neutral-800 bg-neutral-900/40 hover:bg-neutral-800 hover:border-neutral-700 transition-all"
                      >
                        <div className="relative w-12 h-12 rounded-none overflow-hidden bg-neutral-950 shrink-0">
                          {avatarImg?.public_url ? (
                            <Image
                              src={avatarImg.public_url}
                              alt={member.emcee.stage_name}
                              fill
                              className="object-cover transition-transform group-hover:scale-110"
                            />
                          ) : (
                            <div className="flex items-center justify-center w-full h-full text-[10px] font-bold text-neutral-600 bg-neutral-900">
                              {(member.emcee?.stage_name || "M").charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-sm font-bold text-neutral-200 group-hover:text-white truncate">
                            {member.emcee?.stage_name}
                          </span>
                          <span className={`text-[10px] font-bold uppercase tracking-widest mt-0.5 ${member.is_active ? "text-neutral-500" : "text-neutral-600 line-through"}`}>
                            {member.is_active ? "Active" : "Inactive"}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          <div className="space-y-12">
            {/* Socials */}
            {socials.length > 0 && (
              <section className="bg-neutral-900/50 border border-neutral-800 p-6">
                <h2 className="text-sm font-bold uppercase tracking-widest text-neutral-400 mb-5">
                  Connect
                </h2>
                <div className="flex flex-col gap-3">
                  {socials.map((social) => (
                    <a
                      key={`${social.platform_name}-${social.url}`}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-between gap-2 px-4 py-3 rounded-none border border-neutral-800 bg-black text-xs font-semibold uppercase tracking-wider text-neutral-300 hover:border-neutral-700 hover:text-white transition-all"
                    >
                      {social.platform_name}
                      <ExternalLink className="h-4 w-4 text-neutral-600" />
                    </a>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export async function generateMetadata(
  { params }: LeaguePageProps
): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("organizations")
    .select("name, description")
    .eq("slug", slug)
    .eq("organization_type", "league")
    .eq("status", "published")
    .single();

  if (!data) {
    return {
      title: "League Not Found",
      description: "The requested league could not be found.",
    };
  }

  const description =
    data.description?.substring(0, 160)?.concat("...") ||
    `Learn more about ${data.name}, a rap battle league.`;

  return {
    title: data.name,
    description,
    alternates: {
      canonical: `/league/${slug}`,
    },
    openGraph: {
      title: `${data.name} ▪ RBA`,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${data.name} ▪ RBA`,
      description,
    }
  };
}

export default function LeaguePage({ params }: LeaguePageProps) {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-black font-sans text-neutral-100 selection:bg-neutral-800 selection:text-white">
      <Suspense fallback={<div className="h-20 border-b border-neutral-900 bg-black/70" />}>
        <SiteHeader />
      </Suspense>
      <main className="flex-1">
        <Suspense fallback={<LoadingState message="Loading..." />}>
          <LeagueDetailWrapper params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function LeagueDetailWrapper({ params }: LeaguePageProps) {
  const { slug } = await params;
  return <LeagueDetail slug={slug} />;
}
