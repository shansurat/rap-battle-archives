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

async function extractEdgeFunctionError(err: any): Promise<string> {
  if (!err) return "Unknown error";
  let detail = "";
  if (err.context && typeof err.context.text === "function") {
    try {
      const text = await err.context.text();
      if (text) {
        try {
          const json = JSON.parse(text);
          detail = json.error || json.message || text;
        } catch {
          detail = text;
        }
      }
    } catch {}
  }
  return detail ? `${err.message || "Error"}: ${detail}` : (err.message || JSON.stringify(err));
}

export const getCachedEmcees = unstable_cache(
  async () => {
    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );

    let res = await supabase.functions.invoke("get-emcees", {
      method: 'POST'
    });

    if (res.error) {
      console.warn("get-emcees first invocation failed, retrying in 1s...", res.error.message);
      await new Promise((r) => setTimeout(r, 1000));
      res = await supabase.functions.invoke("get-emcees", { method: 'POST' });
    }

    if (res.error) {
      const errorMsg = await extractEdgeFunctionError(res.error);
      console.error("get-emcees Edge Function Error:", errorMsg);
      throw new Error(`Edge Function Error: ${errorMsg}`);
    }

    return res.data || [];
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
      .slice(0, 5);
  },
  ["emcees-featured-v3"],
  { revalidate: 3600, tags: ["emcees"] }
);
