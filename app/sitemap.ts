import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const defaultUrl = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000";

  const supabase = await createClient();

  // Fetch slugs for battles and emcees (limit to recent or all if size is manageable)
  // For now we'll fetch up to 10,000 for a single sitemap limit, ordered by updated_at
  const [{ data: battles }, { data: emcees }] = await Promise.all([
    supabase
      .from("battles")
      .select("slug, updated_at")
      .eq("status", "PUBLISHED") // Assuming status exists, but let's fall back gracefully if it fails
      .order("updated_at", { ascending: false })
      .limit(10000),
    supabase
      .from("emcees")
      .select("slug, updated_at")
      .eq("status", "PUBLISHED")
      .order("updated_at", { ascending: false })
      .limit(5000),
  ]);

  // If status="PUBLISHED" fails because status column doesn't exist, we might get an error.
  // Let's do a safe fetch
  const fetchSafe = async (table: string) => {
    let { data, error } = await supabase
      .from(table)
      .select("slug, updated_at")
      .eq("status", "PUBLISHED")
      .order("updated_at", { ascending: false })
      .limit(10000);

    if (error) {
      // Fallback if 'status' column doesn't exist or other error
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
