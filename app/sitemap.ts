import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";
import { getBaseUrl } from "@/lib/utils";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const defaultUrl = getBaseUrl();

  const supabase = await createClient();

  // Helper function to safely fetch records
  const fetchSafe = async (table: string) => {
    let { data, error } = await supabase
      .from(table)
      .select("slug, updated_at")
      .eq("status", "published")
      .order("updated_at", { ascending: false })
      .limit(10000);

    if (error) {
      // Fallback if 'status' column doesn't exist or other database error
      const res = await supabase
        .from(table)
        .select("slug, updated_at")
        .order("updated_at", { ascending: false })
        .limit(10000);
      data = res.data;
    }
    return data || [];
  };

  const safeBattles = await fetchSafe("battles");
  const safeEmcees = await fetchSafe("emcees");

  const battleUrls: MetadataRoute.Sitemap = safeBattles.map((battle) => ({
    url: `${defaultUrl}/battle/${battle.slug}`,
    lastModified: battle.updated_at ? new Date(battle.updated_at) : new Date(),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const emceeUrls: MetadataRoute.Sitemap = safeEmcees.map((emcee) => ({
    url: `${defaultUrl}/emcee/${emcee.slug}`,
    lastModified: emcee.updated_at ? new Date(emcee.updated_at) : new Date(),
    changeFrequency: "weekly",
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

  return [...staticRoutes, ...battleUrls, ...emceeUrls];
}
