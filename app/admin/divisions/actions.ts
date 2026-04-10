"use server";

import { createClient } from "@/lib/supabase/server";

type DivisionActionResult =
  | { ok: true }
  | { ok: false; error: string };

const VALID_STATUSES = new Set(["active", "inactive", "archived"]);

function stringOrNull(value: FormDataEntryValue | null): string | null {
  const normalized = String(value || "").trim();
  return normalized ? normalized : null;
}

function normalizeStatus(value: FormDataEntryValue | null): string {
  const status = String(value || "active").trim().toLowerCase();
  return VALID_STATUSES.has(status) ? status : "active";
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

export async function createDivisionAction(
  formData: FormData,
): Promise<DivisionActionResult> {
  const supabase = await createClient();

  const organization_id = stringOrNull(formData.get("organization_id"));
  const name = String(formData.get("name") || "").trim();
  const slug = stringOrNull(formData.get("slug"))?.toLowerCase() || null;
  const status = normalizeStatus(formData.get("status"));
  const description = stringOrNull(formData.get("description"));

  if (!name) {
    return { ok: false, error: "Division name is required." };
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

  const { error } = await supabase.from("divisions").insert([payload]);

  if (error) {
    return { ok: false, error: error.message || "Unable to create division." };
  }

  return { ok: true };
}

export async function updateDivisionAction(
  formData: FormData,
): Promise<DivisionActionResult> {
  const supabase = await createClient();

  const division_id = String(formData.get("division_id") || "").trim();
  if (!division_id) {
    return { ok: false, error: "Division ID is required." };
  }

  const organization_id = stringOrNull(formData.get("organization_id"));
  const name = String(formData.get("name") || "").trim();
  const slug = stringOrNull(formData.get("slug"))?.toLowerCase() || null;
  const status = normalizeStatus(formData.get("status"));
  const description = stringOrNull(formData.get("description"));

  if (!name) {
    return { ok: false, error: "Division name is required." };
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
    .from("divisions")
    .update(payload)
    .eq("id", division_id);

  if (error) {
    return { ok: false, error: error.message || "Unable to update division." };
  }

  return { ok: true };
}
