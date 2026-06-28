"use server";

import { createClient } from "@/lib/supabase/server";

export async function searchGlobal(query: string) {
  if (!query || query.length < 2) return { battles: [], emcees: [], events: [], crews: [] };

  const supabase = await createClient();
  const wildcardQuery = `%${query}%`;

  const [battlesRes, emceesRes, eventsRes, crewsRes] = await Promise.all([
    supabase
      .from("battles")
      .select("slug, name")
      .eq("status", "published")
      .ilike("name", wildcardQuery)
      .limit(5),
    supabase
      .from("emcees")
      .select("slug, stage_name")
      .eq("status", "published")
      .ilike("stage_name", wildcardQuery)
      .limit(5),
    supabase
      .from("events")
      .select("slug, event_name")
      .eq("status", "published")
      .ilike("event_name", wildcardQuery)
      .limit(5),
    supabase
      .from("crews")
      .select("slug, name")
      .eq("status", "published")
      .ilike("name", wildcardQuery)
      .limit(5),
  ]);

  return {
    battles: battlesRes.data || [],
    emcees: emceesRes.data || [],
    events: eventsRes.data || [],
    crews: crewsRes.data || [],
  };
}
