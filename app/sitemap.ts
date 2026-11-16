import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";
import { getBaseUrl } from "@/lib/utils";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const defaultUrl = getBaseUrl();

  const supabase = await createClient();

  const fetchSlugs = async (table: string) => {
    const { data } = await supabase
      .from(table)
      .select("slug, updated_at")
      .eq("status", "published")
      .order("updated_at", { ascending: false })
      .limit(10000);

    return data || [];
  };

  const battles = await fetchSlugs("battles");
  const emcees = await fetchSlugs("emcees");
  const events = await fetchSlugs("events");
  const leagues = await fetchSlugs("organizations");
  const crews = await fetchSlugs("crews");
  const tournaments = await fetchSlugs("tournaments");

  const battleUrls: MetadataRoute.Sitemap = battles.map((battle) => ({
    url: `${defaultUrl}/battle/${battle.slug}`,
    lastModified: battle.updated_at ? new Date(battle.updated_at) : new Date(),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const emceeUrls: MetadataRoute.Sitemap = emcees.map((emcee) => ({
    url: `${defaultUrl}/emcee/${emcee.slug}`,
    lastModified: emcee.updated_at ? new Date(emcee.updated_at) : new Date(),
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const eventUrls: MetadataRoute.Sitemap = events.map((event) => ({
    url: `${defaultUrl}/events/${event.slug}`,
    lastModified: event.updated_at ? new Date(event.updated_at) : new Date(),
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  const leagueUrls: MetadataRoute.Sitemap = leagues.map((league) => ({
    url: `${defaultUrl}/leagues/${league.slug}`,
    lastModified: league.updated_at ? new Date(league.updated_at) : new Date(),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const crewUrls: MetadataRoute.Sitemap = crews.map((crew) => ({
    url: `${defaultUrl}/crews/${crew.slug}`,
    lastModified: crew.updated_at ? new Date(crew.updated_at) : new Date(),
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  const tournamentUrls: MetadataRoute.Sitemap = tournaments.map((tournament) => ({
    url: `${defaultUrl}/tournaments/${tournament.slug}`,
    lastModified: tournament.updated_at ? new Date(tournament.updated_at) : new Date(),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/battles",
    "/emcees",
    "/events",
    "/leagues",
    "/tournaments",
    "/crews"
  ].map((route) => ({
    url: `${defaultUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "daily",
    priority: route === "" ? 1 : 0.9,
  }));

  return [...staticRoutes, ...battleUrls, ...emceeUrls, ...eventUrls, ...leagueUrls, ...crewUrls, ...tournamentUrls];
}
