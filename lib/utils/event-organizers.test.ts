import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { resolveEventOrganizers, formatOrganizersLabel } from "./event-organizers";

describe("event-organizers utils", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("resolveEventOrganizers", () => {
    it("returns an empty array for null, undefined, or unorganized events", () => {
      expect(resolveEventOrganizers(null)).toEqual([]);
      expect(resolveEventOrganizers(undefined)).toEqual([]);
      expect(resolveEventOrganizers({})).toEqual([]);
    });

    it("preserves sort_order for equal collaborations when all rows have is_primary = false", () => {
      const result = resolveEventOrganizers({
        event_organizations: [
          {
            organization_id: "org-sunugan",
            is_primary: false,
            sort_order: 1,
            organization: {
              id: "org-sunugan",
              name: "Sunugan",
              slug: "sunugan",
              logo: { public_url: "https://cdn.example/sunugan.png" },
            },
          },
          {
            organization_id: "org-fliptop",
            is_primary: false,
            sort_order: 0,
            organization: {
              id: "org-fliptop",
              name: "FlipTop",
              slug: "fliptop",
              logo: { public_url: "https://cdn.example/fliptop.png" },
            },
          },
        ],
      });

      expect(result).toHaveLength(2);
      expect(result.map((o) => o.name)).toEqual(["FlipTop", "Sunugan"]);
      expect(result.every((o) => o.isPrimary === false)).toBe(true);
      expect(result.map((o) => o.sortOrder)).toEqual([0, 1]);
    });

    it("sorts primary organizer ahead of lower sort_order partners", () => {
      const result = resolveEventOrganizers({
        event_organizations: [
          {
            organization_id: "org-a",
            is_primary: false,
            sort_order: 0,
            organization: { id: "org-a", name: "Partner", slug: "partner" },
          },
          {
            organization_id: "org-b",
            is_primary: true,
            sort_order: 1,
            organization: { id: "org-b", name: "Lead Host", slug: "lead-host" },
          },
        ],
      });

      expect(result.map((o) => o.id)).toEqual(["org-b", "org-a"]);
      expect(result[0].isPrimary).toBe(true);
      expect(result[1].isPrimary).toBe(false);
    });

    it("deduplicates repeated organizations and unwraps array embeds + storage paths", () => {
      const result = resolveEventOrganizers({
        event_organizations: [
          {
            organization_id: "org-1",
            is_primary: true,
            sort_order: 0,
            organization: [
              {
                id: "org-1",
                name: "FlipTop",
                slug: "fliptop",
                logo_image: [{ storage_path: "organizations/fliptop/logo.webp" }],
              },
            ],
          },
          {
            organization_id: "org-1",
            is_primary: false,
            sort_order: 1,
            organization: { id: "org-1", name: "FlipTop Duplicate", slug: "fliptop" },
          },
          {
            organization_id: "org-invalid",
            is_primary: false,
            sort_order: 2,
            organization: null,
          },
        ],
      });

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        id: "org-1",
        name: "FlipTop",
        slug: "fliptop",
        logoUrl: "https://test.supabase.co/storage/v1/object/public/images/organizations/fliptop/logo.webp",
        logoStoragePath: "organizations/fliptop/logo.webp",
        isPrimary: true,
        sortOrder: 0,
      });
    });

    it("falls back to legacy single event.organization when event_organizations is empty", () => {
      const result = resolveEventOrganizers({
        event_organizations: [],
        organization: {
          id: "org-psp",
          name: "PSP",
          slug: "psp",
          logo: [{ public_url: "https://cdn.example/psp.png", storage_path: "psp/logo.png" }],
        },
      });

      expect(result).toEqual([
        {
          id: "org-psp",
          name: "PSP",
          slug: "psp",
          logoUrl: "https://cdn.example/psp.png",
          logoStoragePath: "psp/logo.png",
          isPrimary: true,
          sortOrder: 0,
        },
      ]);
    });
  });

  describe("formatOrganizersLabel", () => {
    it("formats single, multiple, and empty organizer lists cleanly", () => {
      expect(formatOrganizersLabel([])).toBe("");
      expect(formatOrganizersLabel([{ name: "FlipTop" }])).toBe("FlipTop");
      expect(
        formatOrganizersLabel([{ name: " FlipTop " }, { name: null }, { name: "" }, { name: "Sunugan" }])
      ).toBe("FlipTop × Sunugan");
      expect(
        formatOrganizersLabel([{ name: "FlipTop" }, { name: "Sunugan" }, { name: "Motus" }])
      ).toBe("FlipTop × Sunugan × Motus");
    });
  });
});
