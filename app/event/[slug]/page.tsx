import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBaseUrl } from "@/lib/utils";
import { getEventPageData } from "./data";
import { buildNaturalEventSynopsis } from "./stats";
import { EventContent } from "./event-content";
import EventLoading from "./loading";

interface EventPageProps {
  params: Promise<{
    slug: string;
  }>;
}

async function EventPageFetcher({ slug }: { slug: string }) {
  const data = await getEventPageData(slug);

  if (!data) {
    notFound();
  }

  const { event, stats, heroBackdropUrl } = data;
  const baseUrl = getBaseUrl();
  const eventUrl = `${baseUrl}/event/${slug}`;

  const locationParts = [event.venueName, event.city, event.country].filter(
    Boolean
  );

  const schemaOrganizers = event.organizers.map((org) => ({
    "@type": "Organization",
    name: org.name,
    url: org.slug ? `${baseUrl}/league/${org.slug}` : undefined,
  }));

  const description =
    event.description?.slice(0, 160)?.trim() ||
    buildNaturalEventSynopsis(event, stats);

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
        name: "Events",
        item: `${baseUrl}/events`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: event.eventName,
        item: eventUrl,
      },
    ],
  };

  const eventJsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.eventName,
    description,
    startDate: event.date || undefined,
    endDate: event.endDate || undefined,
    url: eventUrl,
    image:
      event.poster?.url || event.logo?.url || heroBackdropUrl || undefined,
    location:
      locationParts.length > 0
        ? {
            "@type": "Place",
            name: event.venueName || undefined,
            address: {
              "@type": "PostalAddress",
              streetAddress: event.address || undefined,
              addressLocality: event.city || undefined,
              addressCountry: event.country || undefined,
            },
          }
        : undefined,
    organizer:
      schemaOrganizers.length > 1
        ? schemaOrganizers
        : schemaOrganizers.length === 1
          ? schemaOrganizers[0]
          : undefined,
  };

  return (
    <div className="min-h-[100dvh] bg-background text-foreground selection:bg-muted selection:text-foreground font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([breadcrumbJsonLd, eventJsonLd]),
        }}
      />
      <EventContent data={data} />
    </div>
  );
}

export async function generateMetadata({
  params,
}: EventPageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getEventPageData(slug);

  if (!data) {
    return {
      title: "Event Not Found",
      description: "The requested event could not be found.",
    };
  }

  const { event, stats, heroBackdropUrl } = data;
  const description =
    event.description?.slice(0, 160)?.trim() ||
    buildNaturalEventSynopsis(event, stats);

  const ogImage =
    event.poster?.url || heroBackdropUrl || event.logo?.url || null;

  return {
    title: event.eventName,
    description,
    alternates: {
      canonical: `/event/${slug}`,
    },
    openGraph: {
      title: `${event.eventName} · Bersus`,
      description,
      type: "website",
      images: ogImage ? [ogImage] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: `${event.eventName} · Bersus`,
      description,
      images: ogImage ? [ogImage] : [],
    },
  };
}

export default async function EventPage({ params }: EventPageProps) {
  const { slug } = await params;

  return (
    <Suspense fallback={<EventLoading />}>
      <EventPageFetcher slug={slug} />
    </Suspense>
  );
}
