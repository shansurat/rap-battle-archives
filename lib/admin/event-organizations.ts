import type { createClient } from "@/lib/supabase/server";

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

export interface EventOrganizerInput {
  organization_id: string;
  is_primary: boolean;
  sort_order: number;
}

export interface EventOrganizationRelation {
  organization_id: string;
  is_primary: boolean;
  sort_order: number;
  organization?: {
    id: string;
    name: string | null;
    slug: string | null;
    logo_image?: {
      id?: string;
      public_url?: string | null;
      alt_text?: string | null;
    } | null;
  } | null;
}

/**
 * Normalizes organizer inputs:
 * - Trims IDs & removes empty values
 * - Deduplicates organization_id while preserving sort_order
 * - Enforces at most ONE is_primary = true (allows zero primaries for equal collaborations)
 */
export function normalizeEventOrganizers(
  items: Array<{ organization_id?: string | null; is_primary?: boolean; sort_order?: number }>
): EventOrganizerInput[] {
  const seen = new Set<string>();
  const normalized: EventOrganizerInput[] = [];
  let hasPrimary = false;

  const sorted = [...items].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  for (const item of sorted) {
    const orgId = String(item.organization_id || "").trim();
    if (!orgId || seen.has(orgId)) continue;
    seen.add(orgId);

    const isPrimary = Boolean(item.is_primary) && !hasPrimary;
    if (isPrimary) {
      hasPrimary = true;
    }

    normalized.push({
      organization_id: orgId,
      is_primary: isPrimary,
      sort_order: normalized.length,
    });
  }

  return normalized;
}

/**
 * Parses organizers from FormData supporting:
 * 1. `organizers` JSON array: [{ organization_id, is_primary?, sort_order? }]
 * 2. `organization_ids` JSON array / CSV + optional `primary_organization_id` (omit for equal collab)
 * 3. Legacy single `organization_id` string (treated as primary for single-organizer events)
 */
export function parseOrganizersFromFormData(formData: FormData): EventOrganizerInput[] {
  const rawOrganizers = formData.get("organizers");
  if (typeof rawOrganizers === "string" && rawOrganizers.trim()) {
    try {
      const parsed = JSON.parse(rawOrganizers);
      if (Array.isArray(parsed)) {
        return normalizeEventOrganizers(parsed);
      }
    } catch {
      // Fall through to alternative fields
    }
  }

  const rawOrgIds = formData.get("organization_ids");
  const primaryOrgId = String(formData.get("primary_organization_id") || "").trim() || null;

  if (typeof rawOrgIds === "string" && rawOrgIds.trim()) {
    let ids: string[] = [];
    try {
      const parsed = JSON.parse(rawOrgIds);
      if (Array.isArray(parsed)) {
        ids = parsed.map((id) => String(id || "").trim()).filter(Boolean);
      }
    } catch {
      ids = rawOrgIds
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);
    }

    return normalizeEventOrganizers(
      ids.map((id, idx) => ({
        organization_id: id,
        is_primary: primaryOrgId ? id === primaryOrgId : false,
        sort_order: idx,
      }))
    );
  }

  const legacyOrgId = String(formData.get("organization_id") || "").trim();
  if (legacyOrgId) {
    return [
      {
        organization_id: legacyOrgId,
        is_primary: true,
        sort_order: 0,
      },
    ];
  }

  return [];
}

/**
 * Returns the explicit primary organization ID if present, otherwise the first sorted collaborator.
 * Used to populate legacy `events.organization_id` safely even on equal collaborations.
 */
export function resolveFallbackOrganizationId(organizers: EventOrganizerInput[]): string | null {
  if (organizers.length === 0) return null;
  const primary = organizers.find((o) => o.is_primary);
  return primary ? primary.organization_id : organizers[0].organization_id;
}

/**
 * Fetches normalized organizers from a parent event so sub-events inherit organizers automatically.
 */
export async function fetchEventOrganizers(
  supabase: ServerSupabaseClient,
  eventId: string
): Promise<EventOrganizerInput[]> {
  const { data: junctionRows } = await supabase
    .from("event_organizations")
    .select("organization_id, is_primary, sort_order")
    .eq("event_id", eventId)
    .order("is_primary", { ascending: false })
    .order("sort_order", { ascending: true });

  if (Array.isArray(junctionRows) && junctionRows.length > 0) {
    return normalizeEventOrganizers(junctionRows);
  }

  const { data: ev } = await supabase
    .from("events")
    .select("organization_id")
    .eq("id", eventId)
    .maybeSingle();

  if (ev?.organization_id) {
    return [
      {
        organization_id: ev.organization_id,
        is_primary: true,
        sort_order: 0,
      },
    ];
  }

  return [];
}

/**
 * Synchronizes `event_organizations` rows for an event and ensures `events.organization_id` stays in sync.
 * Respects `idx_event_organizations_single_primary` by deleting stale rows and clearing `is_primary` before upserting.
 */
export async function syncEventOrganizations(
  supabase: ServerSupabaseClient,
  eventId: string,
  organizers: EventOrganizerInput[]
): Promise<{ ok: true; fallbackOrganizationId: string | null } | { ok: false; error: string }> {
  const normalized = normalizeEventOrganizers(organizers);
  const fallbackOrganizationId = resolveFallbackOrganizationId(normalized);

  if (normalized.length === 0) {
    const { error: deleteAllError } = await supabase
      .from("event_organizations")
      .delete()
      .eq("event_id", eventId);

    if (deleteAllError) {
      return { ok: false, error: deleteAllError.message };
    }

    return { ok: true, fallbackOrganizationId: null };
  }

  // 1. Fetch current organizers so we can cleanly delete removed ones
  const { data: existingRows, error: fetchError } = await supabase
    .from("event_organizations")
    .select("organization_id")
    .eq("event_id", eventId);

  if (fetchError) {
    return { ok: false, error: fetchError.message };
  }

  const desiredIds = new Set(normalized.map((o) => o.organization_id));
  const idsToRemove = (existingRows || [])
    .map((r: { organization_id: string }) => r.organization_id)
    .filter((id: string) => !desiredIds.has(id));

  if (idsToRemove.length > 0) {
    const { error: deleteError } = await supabase
      .from("event_organizations")
      .delete()
      .eq("event_id", eventId)
      .in("organization_id", idsToRemove);

    if (deleteError) {
      return { ok: false, error: deleteError.message };
    }
  }

  // 2. Clear existing is_primary flags before upsert to avoid partial unique index conflicts when primary changes
  const { error: resetPrimaryError } = await supabase
    .from("event_organizations")
    .update({ is_primary: false })
    .eq("event_id", eventId)
    .eq("is_primary", true);

  if (resetPrimaryError) {
    return { ok: false, error: resetPrimaryError.message };
  }

  // 3. Upsert target rows with updated sort_order and optional is_primary flag
  const payload = normalized.map((org) => ({
    event_id: eventId,
    organization_id: org.organization_id,
    is_primary: org.is_primary,
    sort_order: org.sort_order,
  }));

  const { error: upsertError } = await supabase
    .from("event_organizations")
    .upsert(payload, { onConflict: "event_id,organization_id" });

  if (upsertError) {
    return { ok: false, error: upsertError.message };
  }

  return { ok: true, fallbackOrganizationId };
}
