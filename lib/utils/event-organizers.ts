import { getStorageUrl } from "@/lib/utils";

export interface ResolvedEventOrganizer {
  id: string;
  name: string;
  slug: string | null;
  logoUrl: string | null;
  logoStoragePath: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

interface RawLogoShape {
  public_url?: string | null;
  storage_path?: string | null;
}

interface RawOrgShape {
  id?: string | null;
  name?: string | null;
  slug?: string | null;
  logo?: RawLogoShape | RawLogoShape[] | null;
  logo_image?: RawLogoShape | RawLogoShape[] | null;
}

interface RawEventOrganizationRow {
  organization_id?: string | null;
  is_primary?: boolean | null;
  sort_order?: number | null;
  organization?: RawOrgShape | RawOrgShape[] | null;
}

export interface EventWithOrganizationsShape {
  organization?: RawOrgShape | RawOrgShape[] | null;
  event_organizations?: RawEventOrganizationRow[] | null;
}

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] || null : value;
}

function resolveLogo(org: RawOrgShape): { logoUrl: string | null; logoStoragePath: string | null } {
  const logoObj = unwrapSingle(org.logo_image) || unwrapSingle(org.logo);
  const logoStoragePath = logoObj?.storage_path || null;
  const logoUrl = logoObj?.public_url || (logoStoragePath ? getStorageUrl(logoStoragePath) : null);
  return { logoUrl, logoStoragePath };
}

/**
 * Normalizes event organizers from `event_organizations` (ordered by `is_primary DESC, sort_order ASC`)
 * with automatic fallback to legacy single `event.organization`.
 */
export function resolveEventOrganizers(
  event: EventWithOrganizationsShape | null | undefined
): ResolvedEventOrganizer[] {
  if (!event) return [];

  const junctionRows = Array.isArray(event.event_organizations)
    ? [...event.event_organizations].sort((a, b) => {
        const primaryDiff = (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0);
        if (primaryDiff !== 0) return primaryDiff;
        return (a.sort_order ?? 0) - (b.sort_order ?? 0);
      })
    : [];

  const seen = new Set<string>();
  const resolved: ResolvedEventOrganizer[] = [];

  for (const row of junctionRows) {
    const org = unwrapSingle(row.organization);
    const id = org?.id || row.organization_id;
    if (!id || !org?.name || seen.has(id)) continue;
    seen.add(id);

    const { logoUrl, logoStoragePath } = resolveLogo(org);
    resolved.push({
      id,
      name: org.name,
      slug: org.slug || null,
      logoUrl,
      logoStoragePath,
      isPrimary: Boolean(row.is_primary),
      sortOrder: row.sort_order ?? resolved.length,
    });
  }

  if (resolved.length > 0) {
    return resolved;
  }

  const fallbackOrg = unwrapSingle(event.organization);
  if (fallbackOrg?.id && fallbackOrg.name) {
    const { logoUrl, logoStoragePath } = resolveLogo(fallbackOrg);
    return [
      {
        id: fallbackOrg.id,
        name: fallbackOrg.name,
        slug: fallbackOrg.slug || null,
        logoUrl,
        logoStoragePath,
        isPrimary: true,
        sortOrder: 0,
      },
    ];
  }

  return [];
}

export function formatOrganizersLabel(
  organizers: Array<{ name?: string | null }>
): string {
  return organizers
    .map((o) => o.name?.trim())
    .filter(Boolean)
    .join(" × ");
}
