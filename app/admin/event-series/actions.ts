"use server";

import { createClient } from "@/lib/supabase/server";

type EventSeriesActionResult =
  | { ok: true }
  | { ok: false; error: string };

const VALID_STATUSES = new Set(["published", "unlisted", "draft"]);

function stringOrNull(value: FormDataEntryValue | null): string | null {
  const normalized = String(value || "").trim();
  return normalized ? normalized : null;
}

function normalizeStatus(value: FormDataEntryValue | null): string {
  const status = String(value || "published").trim().toLowerCase();
  return VALID_STATUSES.has(status) ? status : "published";
}

function validateSlug(slug: string | null): string | null {
  if (!slug) {
    return null;
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return "Slug must contain only lowercase letters, numbers, and hyphens.";
  }

  return null;
}

export async function createEventSeriesAction(
  formData: FormData,
): Promise<EventSeriesActionResult> {
  const supabase = await createClient();

  const organization_id = stringOrNull(formData.get("organization_id"));
  const name = String(formData.get("name") || "").trim();
  const slug = stringOrNull(formData.get("slug"))?.toLowerCase() || null;
  const status = normalizeStatus(formData.get("status"));
  const description = stringOrNull(formData.get("description"));

  if (!name) {
    return { ok: false, error: "Event series name is required." };
  }

  if (!organization_id) {
    return { ok: false, error: "Organization is required." };
  }

  const slugError = validateSlug(slug);
  if (slugError) {
    return { ok: false, error: slugError };
  }

  const payload = {
    organization_id,
    name,
    slug,
    status,
    description,
  };

  const { error } = await supabase.from("event_series").insert([payload]);

  if (error) {
    return {
      ok: false,
      error: error.message || "Unable to create event series.",
    };
  }

  return { ok: true };
}

export async function updateEventSeriesAction(
  formData: FormData,
): Promise<EventSeriesActionResult> {
  const supabase = await createClient();

  const event_series_id = String(formData.get("event_series_id") || "").trim();
  if (!event_series_id) {
    return { ok: false, error: "Event series ID is required." };
  }

  const organization_id = stringOrNull(formData.get("organization_id"));
  const name = String(formData.get("name") || "").trim();
  const slug = stringOrNull(formData.get("slug"))?.toLowerCase() || null;
  const status = normalizeStatus(formData.get("status"));
  const description = stringOrNull(formData.get("description"));

  if (!name) {
    return { ok: false, error: "Event series name is required." };
  }

  if (!organization_id) {
    return { ok: false, error: "Organization is required." };
  }

  const slugError = validateSlug(slug);
  if (slugError) {
    return { ok: false, error: slugError };
  }

  const payload = {
    organization_id,
    name,
    slug,
    status,
    description,
  };

  const { error } = await supabase
    .from("event_series")
    .update(payload)
    .eq("id", event_series_id);

  if (error) {
    return {
      ok: false,
      error: error.message || "Unable to update event series.",
    };
  }

  return { ok: true };
}

export async function deleteEventSeriesAction(id: string): Promise<EventSeriesActionResult> {
  const supabase = await createClient();

  if (!id) {
    return { ok: false, error: "Event series ID is required." };
  }

  const { error } = await supabase
    .from("event_series")
    .delete()
    .eq("id", id);

  if (error) {
    return { ok: false, error: error.message || "Failed to delete event series." };
  }

  return { ok: true };
}