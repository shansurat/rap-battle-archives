"use server";

import { createClient } from "@/lib/supabase/server";

export async function fetchEventsPage(page: number = 1, pageSize: number = 12) {
  const supabase = await createClient();
  const start = (page - 1) * pageSize;
  const end = start + pageSize - 1;

  const { data, error, count } = await supabase
    .from("events")
    .select(`
      id,
      event_name,
      slug,
      date,
      city,
      country,
      organization:organization_id(id, name, slug, logo:logo_id(public_url)),
      event_organizations(
        organization_id,
        is_primary,
        sort_order,
        organization:organization_id(id, name, slug, logo:logo_id(public_url))
      )
    `, { count: 'exact' })
    .order("date", { ascending: false })
    .order("event_name", { ascending: true })
    .range(start, end);

  if (error) {
    throw new Error(error.message);
  }

  return { events: data || [], count };
}
