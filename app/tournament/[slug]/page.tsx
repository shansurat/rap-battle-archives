import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import { ChevronLeft, Calendar, Trophy } from "@/components/ui/icons";
import { getBaseUrl } from "@/lib/utils";
import { PublicTournamentBracket } from "./client-bracket";

interface TournamentPageProps {
  params: Promise<{
    slug: string;
  }>;
}

async function TournamentDetail({ slug }: { slug: string }) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("tournaments")
    .select(`
      id,
      name,
      slug,
      year,
      status,
      organization:organizations (
        id,
        name,
        slug,
        logo_image:images!logo_id (
          public_url
        )
      ),
      logo:images!logo_id (
        public_url,
        alt_text
      ),
      poster:images!poster_id (
        public_url,
        alt_text
      ),
      tournament_battles (
        stage,
        match_number,
        battle:battles (
          id,
          slug,
          name,
          status,
          winner,
          battle_participants (
            team_side,
            billed_as,
            emcee:emcees(id, stage_name, slug)
          )
        )
      ),
      tournament_placements (
        placement,
        emcee:emcees (id, stage_name, slug)
      )
    `)
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (error || !data) {
    notFound();
  }

  const tournament = data;
  
  const posterImg = Array.isArray(tournament.poster) ? tournament.poster[0] : tournament.poster;
  const posterUrl = posterImg?.public_url;
  
  const logoImg = Array.isArray(tournament.logo) ? tournament.logo[0] : tournament.logo;
  const logoUrl = logoImg?.public_url;

  const org = Array.isArray(tournament.organization) ? tournament.organization[0] : tournament.organization;
  const orgLogoImg = Array.isArray(org?.logo_image) ? org?.logo_image[0] : org?.logo_image;
  
  const placements = (tournament.tournament_placements || []).map((p: any) => ({
    ...p,
    emcee: Array.isArray(p.emcee) ? p.emcee[0] : p.emcee,
  })).sort((a: any, b: any) => (a.placement || 99) - (b.placement || 99));

  const tournamentBattles = tournament.tournament_battles || [];

  const defaultUrl = getBaseUrl();
  const tournamentUrl = `${defaultUrl}/tournament/${slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: tournament.name || "Unknown Tournament",
    url: tournamentUrl,
    image: posterUrl || logoUrl || undefined,
    startDate: tournament.year ? `${tournament.year}-01-01` : undefined,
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
          href="/tournaments"
          className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-neutral-400 hover:text-neutral-300 transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Tournaments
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
                    alt={posterImg?.alt_text || tournament.name}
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
                    alt={logoImg?.alt_text || tournament.name}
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
                  {tournament.name}
                </h1>
              </div>

              {/* Key Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8 bg-neutral-900/50 border border-neutral-800 p-6">
                {tournament.year && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2 flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      Year
                    </p>
                    <p className="text-base md:text-lg text-neutral-200 font-semibold">
                      {tournament.year}
                    </p>
                  </div>
                )}
              </div>

              {/* Placements */}
              {placements.length > 0 && (
                <div>
                  <h2 className="text-lg font-black uppercase tracking-widest text-white mb-4 flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-yellow-500" />
                    Standings
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {placements.map((placement: any) => (
                      <Link 
                        key={`${placement.placement}-${placement.emcee?.id}`}
                        href={`/emcee/${placement.emcee?.slug}`}
                        className="flex items-center gap-3 p-3 bg-neutral-900/50 border border-neutral-800 hover:bg-neutral-800 hover:border-neutral-700 transition-all"
                      >
                        <span className={`flex items-center justify-center w-6 h-6 rounded-none text-xs font-black ${
                          placement.placement === 1 ? 'bg-yellow-500/20 text-yellow-500' :
                          placement.placement === 2 ? 'bg-neutral-400/20 text-neutral-400' :
                          placement.placement === 3 ? 'bg-amber-700/20 text-amber-600' :
                          'bg-neutral-800 text-neutral-500'
                        }`}>
                          {placement.placement}
                        </span>
                        <span className="text-sm font-bold text-neutral-200">
                          {placement.emcee?.stage_name}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content Sections */}
      <div className="max-w-6xl mx-auto px-6 py-16 md:py-24">
        {/* Bracket */}
        <section>
          <h2 className="text-3xl font-black uppercase tracking-tighter text-white mb-8">
            Bracket
          </h2>
          <div className="bg-neutral-900/30 border border-neutral-800 rounded-none overflow-x-auto">
            <PublicTournamentBracket tournamentBattles={tournamentBattles} />
          </div>
        </section>
      </div>
    </article>
  );
}

export async function generateMetadata(
  { params }: TournamentPageProps
): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("tournaments")
    .select("name, year")
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (!data) {
    return {
      title: "Tournament Not Found",
      description: "The requested tournament could not be found.",
    };
  }

  const description = `Bracket and standings for ${data.name}${data.year ? ` (${data.year})` : ""}.`;

  return {
    title: data.name,
    description,
    alternates: {
      canonical: `/tournament/${slug}`,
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

export default function TournamentPage({ params }: TournamentPageProps) {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-black font-sans text-neutral-100 selection:bg-neutral-800 selection:text-white">
      <Suspense fallback={<div className="h-20 border-b border-neutral-900 bg-black/70" />}>
        <SiteHeader />
      </Suspense>
      <main className="flex-1">
        <Suspense fallback={<LoadingState message="Loading..." />}>
          <TournamentDetailWrapper params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function TournamentDetailWrapper({ params }: TournamentPageProps) {
  const { slug } = await params;
  return <TournamentDetail slug={slug} />;
}
