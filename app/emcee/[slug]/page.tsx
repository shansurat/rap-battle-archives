import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import { ChevronLeft, ExternalLink } from "lucide-react";

interface EmceePageProps {
  params: Promise<{
    slug: string;
  }>;
}

async function EmceeDetail({ slug }: { slug: string }) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("emcees")
    .select(`
      id,
      slug,
      stage_name,
      real_name,
      aliases,
      hometown,
      birthdate,
      death_date,
      gender_identity,
      bio_markdown,
      status,
      updated_at,
      avatar_id,
      avatar_image:avatar_id (
        id,
        public_url,
        alt_text,
        caption,
        credit,
        source_url
      ),
      emcee_crews (
        crew_id,
        is_active_member,
        crew:crew_id (
          id,
          name,
          slug,
          logo_id,
          logo_image:logo_id (public_url)
        )
      ),
      emcee_leagues (
        organization_id,
        division_id,
        debut_year,
        is_active,
        organization:organization_id (
          id,
          name,
          slug
        ),
        division:division_id (
          id,
          name,
          slug
        )
      ),
      emcee_socials (platform_name, url)
    `)
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (error || !data) {
    notFound();
  }

  const emcee = data;
  const crews = emcee.emcee_crews || [];
  const leagues = emcee.emcee_leagues || [];
  const socials = emcee.emcee_socials || [];
  const aliases = typeof emcee.aliases === "string"
    ? emcee.aliases.split(",").map((a: string) => a.trim()).filter(Boolean)
    : Array.isArray(emcee.aliases)
    ? emcee.aliases.filter(Boolean)
    : [];

  const avatarImage = Array.isArray(emcee.avatar_image) ? emcee.avatar_image[0] : emcee.avatar_image;
  const avatarUrl = avatarImage?.public_url;
  const avatarAlt = avatarImage?.alt_text || emcee.stage_name || "Emcee Avatar";

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  return (
    <article className="w-full">
      {/* Back Button */}
      <div className="max-w-6xl mx-auto px-6 pt-6 mb-8">
        <Link
          href="/emcees"
          className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-400 hover:text-red-500 transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Roster
        </Link>
      </div>

      {/* Hero Section */}
      <div className="w-full bg-gradient-to-b from-zinc-900 to-zinc-950 border-b border-zinc-800">
        <div className="max-w-6xl mx-auto px-6 py-12 md:py-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12 items-start">
            {/* Avatar Image - Left Side */}
            <div className="md:col-span-1">
              {avatarUrl ? (
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 shadow-2xl">
                  <Image
                    src={avatarUrl}
                    alt={avatarAlt}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, 33vw"
                    priority
                  />
                </div>
              ) : (
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 flex items-center justify-center shadow-2xl">
                  <span className="font-mono text-xs uppercase tracking-widest text-zinc-700">
                    No Image
                  </span>
                </div>
              )}
            </div>

            {/* Header & Meta Info - Right Side */}
            <div className="md:col-span-2 flex flex-col justify-start">
              {/* Title Section */}
              <div className="mb-8">
                <h1 className="text-6xl md:text-7xl lg:text-8xl font-black uppercase tracking-tighter text-white mb-3 leading-none">
                  {emcee.stage_name || "Unknown Emcee"}
                </h1>

                {emcee.real_name && (
                  <p className="text-xl md:text-2xl text-zinc-400 font-semibold">
                    {emcee.real_name}
                  </p>
                )}
              </div>

              {/* Key Metadata Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 mb-8">
                {emcee.hometown && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-2">
                      Hometown
                    </p>
                    <p className="text-sm md:text-base text-zinc-300 font-semibold">
                      {emcee.hometown}
                    </p>
                  </div>
                )}

                {emcee.gender_identity && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-2">
                      Gender
                    </p>
                    <p className="text-sm md:text-base text-zinc-300 font-semibold">
                      {emcee.gender_identity
                        .split("_")
                        .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1))
                        .join(" ")}
                    </p>
                  </div>
                )}

                {emcee.birthdate && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-2">
                      Born
                    </p>
                    <p className="text-sm md:text-base text-zinc-300 font-semibold">
                      {formatDate(emcee.birthdate)}
                    </p>
                  </div>
                )}

                {emcee.death_date && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-2">
                      Died
                    </p>
                    <p className="text-sm md:text-base text-zinc-300 font-semibold">
                      {formatDate(emcee.death_date)}
                    </p>
                  </div>
                )}
              </div>

              {/* Aliases */}
              {aliases.length > 0 && (
                <div className="mb-8">
                  <p className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-2">
                    Also Known As
                  </p>
                  <p className="text-sm text-zinc-300">{aliases.join(", ")}</p>
                </div>
              )}

              {/* Crews */}
              {crews.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-3">
                    Crews
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {crews
                      .map((c: any) => ({ ...c, crew: Array.isArray(c.crew) ? c.crew[0] : c.crew }))
                      .filter((c: any) => c.crew?.name)
                      .map((crew: any) => {
                        const logoImage = Array.isArray(crew.crew?.logo_image) ? crew.crew?.logo_image[0] : crew.crew?.logo_image;
                        return (
                        <Link
                          key={crew.crew_id}
                          href={`/crew/${crew.crew?.slug}` || "#"}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-red-900/50 bg-red-950/20 text-xs font-bold uppercase tracking-wider text-red-400 hover:border-red-700 hover:bg-red-950/40 transition-all"
                        >
                          {logoImage?.public_url && (
                            <Image
                              src={logoImage.public_url}
                              alt={crew.crew.name || ""}
                              width={16}
                              height={16}
                              className="rounded-sm"
                            />
                          )}
                          {crew.crew?.name}
                        </Link>
                      )})}
                  </div>
                </div>
              )}

              {leagues.length > 0 && (
                <div className="mt-8">
                  <p className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-3">
                    League Affiliations
                  </p>
                  <div className="grid gap-3 md:grid-cols-2">
                    {leagues.map((league: any, index: number) => {
                      const organization = Array.isArray(league.organization) ? league.organization[0] : league.organization;
                      const division = Array.isArray(league.division) ? league.division[0] : league.division;
                      return (
                        <div
                          key={`${league.organization_id}:${league.division_id || index}`}
                          className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-zinc-100">
                                {organization?.name || "Unknown League"}
                              </p>
                              <p className="text-xs text-zinc-400 mt-1">
                                {division?.name ? `Division: ${division.name}` : "No division set"}
                              </p>
                            </div>
                            <span
                              className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${league.is_active ? "bg-green-500/10 text-green-400" : "bg-zinc-800 text-zinc-500"}`}
                            >
                              {league.is_active ? "Active" : "Inactive"}
                            </span>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                            {league.debut_year ? <span>Debut year: {league.debut_year}</span> : null}
                            {organization?.slug ? <span>League slug: {organization.slug}</span> : null}
                            {division?.slug ? <span>Division slug: {division.slug}</span> : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content Sections */}
      <div className="max-w-6xl mx-auto px-6 py-16 md:py-24">
        {/* Bio / Description */}
        {emcee.bio_markdown && (
          <section className="mb-16 md:mb-24">
            <h2 className="text-3xl font-black uppercase tracking-tighter text-white mb-6">
              Biography
            </h2>
            <div className="prose prose-invert max-w-none">
              <div className="text-zinc-300 leading-relaxed space-y-4 text-base md:text-lg">
                {emcee.bio_markdown.split("\n\n").map((paragraph: string, idx: number) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Socials */}
        {socials.length > 0 && (
          <section>
            <h2 className="text-lg font-bold uppercase tracking-widest text-white mb-6">
              Connect
            </h2>
            <div className="flex flex-wrap gap-3">
              {socials.map((social) => (
                <a
                  key={`${social.platform_name}-${social.url}`}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-zinc-800 bg-zinc-900/50 text-xs font-semibold uppercase tracking-wider text-zinc-300 hover:border-red-900 hover:text-red-400 transition-all"
                >
                  {social.platform_name}
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}

export async function generateMetadata(
  { params }: EmceePageProps
): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("emcees")
    .select("stage_name, bio_markdown")
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (!data) {
    return {
      title: "Emcee Not Found",
      description: "The requested emcee could not be found.",
    };
  }

  const description =
    data.bio_markdown?.substring(0, 160)?.concat("...") ||
    `Learn more about ${data.stage_name}, a rapper in the Rap Battle Archives.`;

  return {
    title: data.stage_name,
    description,
    openGraph: {
      title: `${data.stage_name} | Rap Battle Archives`,
      description,
      type: "profile",
    },
  };
}

export default function EmceePage({ params }: EmceePageProps) {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-zinc-950 font-sans text-zinc-100 selection:bg-red-900 selection:text-white">
      <Suspense fallback={<div className="h-20 border-b border-zinc-900 bg-zinc-950/70" />}>
        <SiteHeader />
      </Suspense>
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-16 md:py-24">

        <Suspense
          fallback={
            <div className="flex flex-col items-center justify-center py-32 opacity-50">
              <div className="h-1 w-64 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full w-1/2 animate-[loading-bar_1.5s_infinite_linear] bg-red-600 origin-left" />
              </div>
              <style>{`
                @keyframes loading-bar {
                  0% { transform: translateX(-100%); }
                  100% { transform: translateX(200%); }
                }
              `}</style>
              <p className="mt-6 text-xs font-bold uppercase tracking-widest text-zinc-600">
                Loading Emcee Profile...
              </p>
            </div>
          }
        >
          <EmceeDetailWrapper params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function EmceeDetailWrapper({ params }: EmceePageProps) {
  const { slug } = await params;
  return <EmceeDetail slug={slug} />;
}
