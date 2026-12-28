import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBaseUrl } from "@/lib/utils";
import { getEmceePageData } from "./data";
import { buildNaturalCareerSynopsis } from "./stats";
import { EmceeContent } from "./emcee-content";
import EmceeLoading from "./loading";

interface EmceePageProps {
  params: Promise<{
    slug: string;
  }>;
}

async function EmceePageFetcher({ slug }: { slug: string }) {
  const data = await getEmceePageData(slug);

  if (!data) {
    notFound();
  }

  const { profile, stats } = data;
  const baseUrl = getBaseUrl();
  const emceeUrl = `${baseUrl}/emcee/${slug}`;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: baseUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Emcees",
        item: `${baseUrl}/emcees`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: profile.stageName,
        item: emceeUrl,
      },
    ],
  };

  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.stageName,
    alternateName: profile.aliases.length > 0 ? profile.aliases : undefined,
    givenName: profile.realName || undefined,
    birthDate: profile.birthdate || undefined,
    deathDate: profile.deathDate || undefined,
    image: profile.avatar.url || undefined,
    description:
      profile.bioMarkdown?.slice(0, 160) ||
      buildNaturalCareerSynopsis(profile, stats),
    url: emceeUrl,
    sameAs:
      profile.socials.length > 0
        ? profile.socials.map((s) => s.url)
        : undefined,
    memberOf:
      profile.crews.length > 0
        ? profile.crews.map((c) => ({
            "@type": "Organization",
            name: c.name,
          }))
        : undefined,
    affiliation:
      stats.leagueBreakdown.length > 0
        ? stats.leagueBreakdown.map((l) => ({
            "@type": "Organization",
            name: l.name,
          }))
        : undefined,
  };

  return (
    <div className="min-h-[100dvh] bg-background text-foreground selection:bg-muted selection:text-foreground font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([breadcrumbJsonLd, personJsonLd]),
        }}
      />
      <EmceeContent data={data} />
    </div>
  );
}

export async function generateMetadata({
  params,
}: EmceePageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getEmceePageData(slug);

  if (!data) {
    return {
      title: "Emcee Not Found",
      description: "The requested emcee could not be found.",
    };
  }

  const { profile, stats } = data;
  const description =
    profile.bioMarkdown?.slice(0, 160)?.trim() ||
    buildNaturalCareerSynopsis(profile, stats);

  const ogImage = data.heroBackdropUrl || profile.avatar.url;

  return {
    title: profile.stageName,
    description,
    alternates: {
      canonical: `/emcee/${slug}`,
    },
    openGraph: {
      title: `${profile.stageName} · Bersus`,
      description,
      type: "profile",
      images: ogImage ? [ogImage] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: `${profile.stageName} · Bersus`,
      description,
      images: ogImage ? [ogImage] : [],
    },
  };
}

export default async function EmceePage({ params }: EmceePageProps) {
  const { slug } = await params;

  return (
    <Suspense fallback={<EmceeLoading />}>
      <EmceePageFetcher slug={slug} />
    </Suspense>
  );
}
