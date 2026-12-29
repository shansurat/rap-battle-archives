import { unstable_cache } from "next/cache";
import {
  FunctionRegion,
  createClient as createSupabaseClient,
} from "@supabase/supabase-js";
import { extractEdgeFunctionError } from "@/app/battles/data";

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

let inFlightEmceesFetch: Promise<any[]> | null = null;

async function fetchEmceesUncached(): Promise<any[]> {
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );

  const invokeOptions = {
    method: "POST" as const,
    region: FunctionRegion.ApSoutheast1,
  };

  let res = await supabase.functions.invoke("get-emcees", invokeOptions);

  if (res.error) {
    const firstErrorMsg = await extractEdgeFunctionError(res.error);
    console.warn(
      "get-emcees first invocation failed, retrying in 1s...",
      firstErrorMsg
    );
    await new Promise((r) => setTimeout(r, 1000));
    res = await supabase.functions.invoke("get-emcees", invokeOptions);
  }

  if (res.error) {
    const errorMsg = await extractEdgeFunctionError(res.error);
    console.error("get-emcees Edge Function Error:", errorMsg);
    throw new Error(`Edge Function Error: ${errorMsg}`);
  }

  return res.data || [];
}

function fetchEmceesSingleFlight(): Promise<any[]> {
  if (!inFlightEmceesFetch) {
    inFlightEmceesFetch = fetchEmceesUncached().finally(() => {
      inFlightEmceesFetch = null;
    });
  }
  return inFlightEmceesFetch;
}

export const getCachedEmcees = unstable_cache(
  async () => fetchEmceesSingleFlight(),
  ["emcees-archive-list-v6"],
  { revalidate: 3600, tags: ["emcees"] }
);

export const getEmceesMetadata = unstable_cache(
  async () => {
    const mappedEmcees = await getCachedEmcees();

    const availableCrews = Array.from(
      new Set(
        mappedEmcees.flatMap((e: any) =>
          (e.crews || []).map((c: any) => c.name)
        )
      )
    )
      .filter(Boolean)
      .sort() as string[];

    return {
      availableCrews,
    };
  },
  ["emcees-metadata-v1"],
  { revalidate: 3600, tags: ["emcees"] }
);

export const getFeaturedEmcees = unstable_cache(
  async () => {
    const mappedEmcees = await getCachedEmcees();

    return [...mappedEmcees]
      .sort(
        (a, b) =>
          (b.latestBattlePublishedMs || 0) - (a.latestBattlePublishedMs || 0)
      )
      .slice(0, 5);
  },
  ["emcees-featured-v4"],
  { revalidate: 3600, tags: ["emcees"] }
);
