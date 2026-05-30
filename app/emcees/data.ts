import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_PAGE_SIZE = 1000;

export const EMCEES_SELECT = `
  id,
  slug,
  stage_name,
  hometown,
  aliases,
  status,
  avatar: images (
    public_url,
    alt_text
  ),
  emcee_crews ( crews ( id, name, slug ) ),
  emcee_tags ( tags ( id, name ) )
`;

export const getCachedEmcees = unstable_cache(
  async () => {
    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );

    const allData: any[] = [];
    let from = 0;

    while (true) {
      const { data, error } = await supabase
        .from("emcees")
        .select(EMCEES_SELECT)
        .eq("status", "published")
        .range(from, from + SUPABASE_PAGE_SIZE - 1);

      if (error) {
        throw error;
      }

      if (!data || data.length === 0) break;

      allData.push(...data);

      if (data.length < SUPABASE_PAGE_SIZE) break;

      from += SUPABASE_PAGE_SIZE;
    }

    return allData.map((row: any) => {
      const crews = row.emcee_crews
        ? row.emcee_crews.map((c: any) => ({
            id: c.crews?.id,
            name: c.crews?.name,
            slug: c.crews?.slug
          })).filter((c: any) => c.name)
        : [];
      const tags = row.emcee_tags
        ? row.emcee_tags.map((t: any) => ({
            id: t.tags?.id,
            name: t.tags?.name
          })).filter((t: any) => t.name)
        : [];

      let avatarUrl = null;
      let avatarAlt = null;

      if (row.avatar) {
        const avatarObj = Array.isArray(row.avatar) ? row.avatar[0] : row.avatar;
        if (avatarObj) {
          avatarUrl = avatarObj.public_url || null;
          avatarAlt = avatarObj.alt_text || row.stage_name;
        }
      }

      const searchIndex = [
        row.stage_name,
        row.slug,
        row.hometown,
        ...(row.aliases || []),
        ...crews.map((c: any) => c.name),
        ...tags.map((t: any) => t.name)
      ].filter(Boolean).join(" ").toLowerCase();

      const emceeObj: any = {
        id: row.id,
        slug: row.slug,
        stageName: row.stage_name || "Unknown Emcee",
        aliases: row.aliases || [],
        hometown: row.hometown,
        crews,
        tags,
        avatarUrl,
        avatarAlt,
        searchIndex,
        // Placeholder counts for now to match UI expectations
        battlesCount: 0,
        eventsCount: 0,
        tournamentsCount: 0,
      };

      return emceeObj;
    });
  },
  ["emcees-archive-list-v1"],
  { revalidate: 3600, tags: ["emcees"] }
);
