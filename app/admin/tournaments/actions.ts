"use server";

import { createClient } from "@/lib/supabase/server";

type TournamentActionResult =
  | { ok: true }
  | { ok: false; error: string };

const VALID_STATUSES = new Set(["published", "unlisted", "draft"]);

function stringOrNull(value: FormDataEntryValue | null): string | null {
  const normalized = String(value || "").trim();
  return normalized ? normalized : null;
}

function intOrNull(value: FormDataEntryValue | null): number | null {
  const normalized = String(value || "").trim();
  if (!normalized) {
    return null;
  }

  const numeric = Number(normalized);
  if (!Number.isFinite(numeric)) {
    return null;
  }

  return Math.trunc(numeric);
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

function validateChampionPair(championId: string | null, runnerUpId: string | null): string | null {
  if (championId && runnerUpId && championId === runnerUpId) {
    return "Champion and runner-up must be different emcees.";
  }

  return null;
}

async function hasTournamentConflict(
  supabase: any,
  seriesId: string | null,
  year: number | null,
  excludeTournamentId?: string,
) {
  if (!seriesId || !year) {
    return false;
  }

  let query = supabase
    .from("tournaments")
    .select("id")
    .eq("series_id", seriesId)
    .eq("year", year)
    .limit(1);

  if (excludeTournamentId) {
    query = query.neq("id", excludeTournamentId);
  }

  const { data, error } = await query;
  if (error) {
    return false;
  }

  return (data?.length || 0) > 0;
}

export async function createTournamentAction(
  formData: FormData,
): Promise<TournamentActionResult> {
  const supabase = await createClient();

  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim().toLowerCase();
  const league_id = stringOrNull(formData.get("league_id"));
  const series_id = stringOrNull(formData.get("series_id"));
  const year = intOrNull(formData.get("year"));
  const champion_id = stringOrNull(formData.get("champion_id"));
  const runner_up_id = stringOrNull(formData.get("runner_up_id"));
  const poster_id = stringOrNull(formData.get("poster_id"));
  const status = normalizeStatus(formData.get("status"));

  if (!name) {
    return { ok: false, error: "Tournament name is required." };
  }

  const slugError = validateSlug(slug);
  if (slugError) {
    return { ok: false, error: slugError };
  }

  if (!league_id) {
    return { ok: false, error: "League is required." };
  }

  if (!year || !Number.isInteger(year) || year < 1) {
    return { ok: false, error: "Year must be a positive whole number." };
  }

  const championError = validateChampionPair(champion_id, runner_up_id);
  if (championError) {
    return { ok: false, error: championError };
  }

  if (await hasTournamentConflict(supabase, series_id, year)) {
    return { ok: false, error: "This tournament series already has an entry for that year." };
  }

  const payload = {
    name,
    slug,
    league_id,
    series_id,
    year,
    champion_id,
    runner_up_id,
    poster_id,
    status,
  };

  const { error } = await supabase.from("tournaments").insert([payload]);

  if (error) {
    return {
      ok: false,
      error: error.message || "Unable to create tournament.",
    };
  }

  return { ok: true };
}

export async function updateTournamentAction(
  formData: FormData,
): Promise<TournamentActionResult> {
  const supabase = await createClient();

  const tournament_id = String(formData.get("tournament_id") || "").trim();
  if (!tournament_id) {
    return { ok: false, error: "Tournament ID is required." };
  }

  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim().toLowerCase();
  const league_id = stringOrNull(formData.get("league_id"));
  const series_id = stringOrNull(formData.get("series_id"));
  const year = intOrNull(formData.get("year"));
  const champion_id = stringOrNull(formData.get("champion_id"));
  const runner_up_id = stringOrNull(formData.get("runner_up_id"));
  const poster_id = stringOrNull(formData.get("poster_id"));
  const status = normalizeStatus(formData.get("status"));

  if (!name) {
    return { ok: false, error: "Tournament name is required." };
  }

  const slugError = validateSlug(slug);
  if (slugError) {
    return { ok: false, error: slugError };
  }

  if (!league_id) {
    return { ok: false, error: "League is required." };
  }

  if (!year || !Number.isInteger(year) || year < 1) {
    return { ok: false, error: "Year must be a positive whole number." };
  }

  const championError = validateChampionPair(champion_id, runner_up_id);
  if (championError) {
    return { ok: false, error: championError };
  }

  if (await hasTournamentConflict(supabase, series_id, year, tournament_id)) {
    return { ok: false, error: "This tournament series already has an entry for that year." };
  }

  const payload = {
    name,
    slug,
    league_id,
    series_id,
    year,
    champion_id,
    runner_up_id,
    poster_id,
    status,
  };

  const { error } = await supabase
    .from("tournaments")
    .update(payload)
    .eq("id", tournament_id);

  if (error) {
    return {
      ok: false,
      error: error.message || "Unable to update tournament.",
    };
  }

  return { ok: true };
}