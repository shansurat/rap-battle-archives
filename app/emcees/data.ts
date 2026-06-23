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

    const { data, error } = await supabase.functions.invoke("get-emcees", {
      method: 'POST'
    });

    if (error) {
      throw new Error(`Edge Function Error: ${error.message || JSON.stringify(error)}`);
    }

    return data || [];
  },
  ["emcees-archive-list-v5"],
  { revalidate: 3600, tags: ["emcees"] }
);

export const getEmceesMetadata = unstable_cache(
  async () => {
    const mappedEmcees = await getCachedEmcees();
    
    const availableCrews = Array.from(
      new Set(mappedEmcees.flatMap((e: any) => (e.crews || []).map((c: any) => c.name)))
    )
      .filter(Boolean)
      .sort() as string[];

    return {
      availableCrews
    };
  },
  ["emcees-metadata-v1"],
  { revalidate: 3600, tags: ["emcees"] }
);

export const getFeaturedEmcees = unstable_cache(
  async () => {
    const mappedEmcees = await getCachedEmcees();
    
    return [...mappedEmcees]
      .sort((a, b) => (b.latestBattlePublishedMs || 0) - (a.latestBattlePublishedMs || 0))
      .slice(0, 4);
  },
  ["emcees-featured-v2"],
  { revalidate: 3600, tags: ["emcees"] }
);
