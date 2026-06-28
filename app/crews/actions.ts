"use server";

import { createClient } from "@/lib/supabase/server";

export async function fetchCrewsPage(page: number = 1, pageSize: number = 12) {
  const supabase = await createClient();
  const start = (page - 1) * pageSize;
  const end = start + pageSize - 1;

  const { data, error, count } = await supabase
    .from("crews")
    .select(`
      id,
      name,
      slug,
      region,
      country,
      description,
      logo_image:logo_id(public_url, alt_text),
      status
    `, { count: 'exact' })
    .eq("status", "published")
    .order("name", { ascending: true })
    .range(start, end);

  if (error) {
    throw new Error(error.message);
  }

  const crews = (data || []).map((row: any) => {
    const logo = Array.isArray(row.logo_image) ? row.logo_image[0] : row.logo_image;
    return {
      id: row.id,
      name: row.name || "Unnamed crew",
      slug: row.slug || null,
      region: row.region || null,
      country: row.country || null,
      description: row.description || null,
      logoUrl: logo?.public_url || null,
      logoAlt: logo?.alt_text || row.name || "Crew logo",
    };
  });

  return { crews, count };
}
