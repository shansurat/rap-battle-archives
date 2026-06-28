import { LoadingState } from "@/components/ui/loading-state";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import { ChevronLeft, ExternalLink, MapPin, Calendar, Users } from "@/components/ui/icons";
import { getBaseUrl } from "@/lib/utils";

interface CrewPageProps {
  params: Promise<{
    slug: string;
  }>;
}

async function CrewDetail({ slug }: { slug: string }) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("crews")
    .select(`
      id,
      name,
      slug,
      aliases,
      region,
      country,
      description,
      founded_year,
      is_active,
      status,
      socials,
      logo_id,
      logo_image:logo_id (
        id,
        public_url,
        alt_text
      ),
      emcee_crews (
        emcee_id,
        is_active_member,
        emcee:emcee_id (
          id,
          stage_name,
          slug,
          avatar_image:avatar_id (public_url)
        )
      )
    `)
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (error || !data) {
    notFound();
  }

  const crew = data;
  const logoImage = Array.isArray(crew.logo_image) ? crew.logo_image[0] : crew.logo_image;
  const logoUrl = logoImage?.public_url;
  const logoAlt = logoImage?.alt_text || crew.name || "Crew Logo";

  const socials = Object.entries((crew.socials || {}) as Record<string, string>).map(([platform_name, url]) => ({
    platform_name,
    url,
  }));

  const aliases = typeof crew.aliases === "string"
    ? crew.aliases.split(",").map((a: string) => a.trim()).filter(Boolean)
    : Array.isArray(crew.aliases)
    ? crew.aliases.filter(Boolean)
    : [];

  const members = (crew.emcee_crews || [])
    .map((ec: any) => ({
      ...ec,
      emcee: Array.isArray(ec.emcee) ? ec.emcee[0] : ec.emcee,
    }))
    .filter((ec: any) => ec.emcee?.stage_name)
    .sort((a: any, b: any) => (a.emcee?.stage_name || "").localeCompare(b.emcee?.stage_name || ""));

  const defaultUrl = getBaseUrl();
  const crewUrl = `${defaultUrl}/crew/${slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: crew.name || "Unknown Crew",
    alternateName: aliases.length > 0 ? aliases : undefined,
    image: logoUrl || undefined,
    description: crew.description?.substring(0, 160) || undefined,
    url: crewUrl,
    sameAs: socials.map((s: any) => s.url).filter(Boolean),
    foundingDate: crew.founded_year || undefined,
    member: members.map((m: any) => ({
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
          href="/crews"
          className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-neutral-400 hover:text-neutral-300 transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Crews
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
                    alt={logoAlt}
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
                    className={`inline-flex items-center rounded-none px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${crew.is_active ? "bg-green-500/10 text-green-400 border border-green-500/20" : "bg-neutral-800 text-neutral-500 border border-neutral-700"}`}
                  >
                    {crew.is_active ? "Active Crew" : "Inactive"}
                  </span>
                </div>
                <h1 className="text-5xl md:text-6xl lg:text-7xl font-black uppercase tracking-tighter text-white leading-none mb-3">
                  {crew.name || "Unknown Crew"}
                </h1>
              </div>

              {/* Key Metadata Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 mb-8">
                {(crew.region || crew.country) && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2 flex items-center gap-1.5">
                      <MapPin className="w-3 h-3" />
                      Location
                    </p>
                    <p className="text-sm md:text-base text-neutral-300 font-semibold">
                      {[crew.region, crew.country].filter(Boolean).join(", ")}
                    </p>
                  </div>
                )}

                {crew.founded_year && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2 flex items-center gap-1.5">
                      <Calendar className="w-3 h-3" />
                      Founded
                    </p>
                    <p className="text-sm md:text-base text-neutral-300 font-semibold">
                      {crew.founded_year}
                    </p>
                  </div>
                )}
                
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 mb-2 flex items-center gap-1.5">
                    <Users className="w-3 h-3" />
                    Members
                  </p>
                  <p className="text-sm md:text-base text-neutral-300 font-semibold">
                    {members.length} {members.length === 1 ? 'Emcee' : 'Emcees'}
                  </p>
                </div>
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
            {crew.description && (
              <section>
                <h2 className="text-3xl font-black uppercase tracking-tighter text-white mb-6">
                  About
                </h2>
                <div className="prose prose-invert max-w-none">
                  <div className="text-neutral-300 leading-relaxed space-y-4 text-base md:text-lg">
                    {crew.description.split("\n\n").map((paragraph: string, idx: number) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Roster */}
            {members.length > 0 && (
              <section>
                <h2 className="text-3xl font-black uppercase tracking-tighter text-white mb-6 flex items-center gap-3">
                  <Users className="w-6 h-6 text-neutral-500" />
                  Roster
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {members.map((member: any) => {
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
                          <span className={`text-[10px] font-bold uppercase tracking-widest mt-0.5 ${member.is_active_member ? "text-neutral-500" : "text-neutral-600 line-through"}`}>
                            {member.is_active_member ? "Active" : "Former"}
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
  { params }: CrewPageProps
): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("crews")
    .select("name, description")
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (!data) {
    return {
      title: "Crew Not Found",
      description: "The requested crew could not be found.",
    };
  }

  const description =
    data.description?.substring(0, 160)?.concat("...") ||
    `Learn more about ${data.name}, a rap battle crew.`;

  return {
    title: data.name,
    description,
    alternates: {
      canonical: `/crew/${slug}`,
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

export default function CrewPage({ params }: CrewPageProps) {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-black font-sans text-neutral-100 selection:bg-neutral-800 selection:text-white">
      <Suspense fallback={<div className="h-20 border-b border-neutral-900 bg-black/70" />}>
        <SiteHeader />
      </Suspense>
      <main className="flex-1">
        <Suspense fallback={<LoadingState message="Loading..." />}>
          <CrewDetailWrapper params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function CrewDetailWrapper({ params }: CrewPageProps) {
  const { slug } = await params;
  return <CrewDetail slug={slug} />;
}
