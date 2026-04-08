"use server";

import { createClient } from "@/lib/supabase/server";

type TournamentSeriesActionResult =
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

function validateSlug(slug: string): string | null {
  if (!slug) {
    return "Slug is required.";
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return "Slug must contain only lowercase letters, numbers, and hyphens.";
  }

  return null;
}

export async function createTournamentSeriesAction(
  formData: FormData,
): Promise<TournamentSeriesActionResult> {
  const supabase = await createClient();

  const league_id = stringOrNull(formData.get("league_id"));
  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim().toLowerCase();
  const logo_id = stringOrNull(formData.get("logo_id"));
  const status = normalizeStatus(formData.get("status"));
  const description = stringOrNull(formData.get("description"));

  if (!name) {
    return { ok: false, error: "Tournament series name is required." };
  }

  if (!league_id) {
    return { ok: false, error: "League is required." };
  }

  const slugError = validateSlug(slug);
  if (slugError) {
    return { ok: false, error: slugError };
  }

  const payload = {
    league_id,
    name,
    slug,
    logo_id,
    status,
    description,
  };

  const { error } = await supabase.from("tournament_series").insert([payload]);

  if (error) {
    return {
      ok: false,
      error: error.message || "Unable to create tournament series.",
    };
  }

  return { ok: true };
}

export async function updateTournamentSeriesAction(
  formData: FormData,
): Promise<TournamentSeriesActionResult> {
  const supabase = await createClient();

  const tournament_series_id = String(formData.get("tournament_series_id") || "").trim();
  if (!tournament_series_id) {
    return { ok: false, error: "Tournament series ID is required." };
  }

  const league_id = stringOrNull(formData.get("league_id"));
  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim().toLowerCase();
  const logo_id = stringOrNull(formData.get("logo_id"));
  const status = normalizeStatus(formData.get("status"));
  const description = stringOrNull(formData.get("description"));

  if (!name) {
    return { ok: false, error: "Tournament series name is required." };
  }

  if (!league_id) {
    return { ok: false, error: "League is required." };
  }

  const slugError = validateSlug(slug);
  if (slugError) {
    return { ok: false, error: slugError };
  }

  const payload = {
    league_id,
    name,
    slug,
    logo_id,
    status,
    description,
  };

  const { error } = await supabase
    .from("tournament_series")
    .update(payload)
    .eq("id", tournament_series_id);

  if (error) {
    return {
      ok: false,
      error: error.message || "Unable to update tournament series.",
    };
  }

  return { ok: true };
}
