import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { formatDurationISO, getBaseUrl } from "@/lib/utils";
import { formatOrganizersLabel } from "@/lib/utils/event-organizers";
import { getBattlePageData } from "./data";
import { buildBattleSynopsis } from "./stats";
import { BattleContent } from "./battle-content";
import BattleLoading from "./loading";

interface BattlePageProps {
  params: Promise<{ slug: string }>;
}

async function BattlePageFetcher({ slug }: { slug: string }) {
  const data = await getBattlePageData(slug);

  if (!data) {
    notFound();
  }

  const { battle } = data;
  const baseUrl = getBaseUrl();
  const battleUrl = `${baseUrl}/battle/${slug}`;
  const orgName =
    (battle.organizers.length > 0
      ? formatOrganizersLabel(battle.organizers)
      : null) || "Bersus";
  const eventName = battle.event?.eventName || "Rap Battle";
  const primaryVideo = battle.videoParts[0] || null;

  const videoObjectJsonLd = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: `${battle.matchupLabel} · ${orgName} ${eventName}`,
    description: buildBattleSynopsis(battle, { includeOutcome: true }),
    thumbnailUrl: [battle.heroThumbnail, battle.heroThumbnailFallback].filter(
      Boolean
    ) as string[],
    uploadDate: battle.youtubePublishedAt || battle.heldDate || undefined,
    embedUrl: primaryVideo
      ? `https://www.youtube.com/embed/${primaryVideo.youtubeId}`
      : undefined,
    duration:
      battle.totalDurationSeconds > 0
        ? formatDurationISO(battle.totalDurationSeconds)
        : undefined,
    publisher: {
      "@type": "Organization",
      name: orgName,
      logo: {
        "@type": "ImageObject",
        url: `${baseUrl}/favicon.ico`,
      },
    },
    ...(battle.heldDate
      ? {
          publication: {
            "@type": "BroadcastEvent",
            name: eventName,
            isLiveBroadcast: false,
            startDate: battle.heldDate,
          },
        }
      : {}),
  };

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
        name: "Battles",
        item: `${baseUrl}/battles`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: battle.matchupLabel,
        item: battleUrl,
      },
    ],
  };

  return (
    <div className="min-h-[100dvh] bg-background text-foreground selection:bg-muted selection:text-foreground font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([breadcrumbJsonLd, videoObjectJsonLd]),
        }}
      />
      <BattleContent data={data} />
    </div>
  );
}

export async function generateMetadata({
  params,
}: BattlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getBattlePageData(slug);

  if (!data) {
    return {
      title: "Battle Not Found",
      description: "The requested rap battle could not be found.",
    };
  }

  const { battle } = data;
  const orgName =
    battle.organizers.length > 0
      ? formatOrganizersLabel(battle.organizers)
      : null;
  const eventName = battle.event?.eventName || null;
  const contextSuffix =
    orgName && eventName
      ? ` · ${orgName} ${eventName}`
      : eventName
        ? ` · ${eventName}`
        : "";
  const title = `${battle.matchupLabel}${contextSuffix}`;
  const absoluteTitle = `${title} · Bersus`;
  const description = `${buildBattleSynopsis(battle, { includeOutcome: true })} Watch on Bersus.`;

  const ogImages = battle.heroThumbnail
    ? [
        {
          url: battle.heroThumbnail,
          width: 1200,
          height: 630,
          alt: battle.matchupLabel,
        },
      ]
    : battle.heroThumbnailFallback
      ? [
          {
            url: battle.heroThumbnailFallback,
            width: 480,
            height: 360,
            alt: battle.matchupLabel,
          },
        ]
      : battle.mainPoster?.url
        ? [{ url: battle.mainPoster.url, alt: battle.matchupLabel }]
        : [];

  return {
    title,
    description,
    alternates: {
      canonical: `/battle/${slug}`,
    },
    openGraph: {
      title: absoluteTitle,
      description,
      type: "video.other",
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: absoluteTitle,
      description,
      images: ogImages.map((img) => img.url),
    },
  };
}

export default async function BattlePage({ params }: BattlePageProps) {
  const { slug } = await params;

  return (
    <Suspense fallback={<BattleLoading />}>
      <BattlePageFetcher slug={slug} />
    </Suspense>
  );
}
