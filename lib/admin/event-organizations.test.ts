import { describe, it, expect, vi } from "vitest";
import {
  normalizeEventOrganizers,
  parseOrganizersFromFormData,
  resolveFallbackOrganizationId,
  syncEventOrganizations,
} from "./event-organizations";

describe("event-organizations helpers", () => {
  describe("normalizeEventOrganizers", () => {
    it("deduplicates, trims, re-indexes, and allows zero primaries (equal collab)", () => {
      const result = normalizeEventOrganizers([
        { organization_id: " org-b ", is_primary: false, sort_order: 5 },
        { organization_id: "org-a", is_primary: false, sort_order: 1 },
        { organization_id: "org-a", is_primary: false, sort_order: 2 },
        { organization_id: "   ", is_primary: true, sort_order: 0 },
      ]);

      expect(result).toEqual([
        { organization_id: "org-a", is_primary: false, sort_order: 0 },
        { organization_id: "org-b", is_primary: false, sort_order: 1 },
      ]);
    });

    it("enforces at most one is_primary = true while preserving sort order", () => {
      const result = normalizeEventOrganizers([
        { organization_id: "org-1", is_primary: true, sort_order: 0 },
        { organization_id: "org-2", is_primary: true, sort_order: 1 },
        { organization_id: "org-3", is_primary: false, sort_order: 2 },
      ]);

      expect(result).toEqual([
        { organization_id: "org-1", is_primary: true, sort_order: 0 },
        { organization_id: "org-2", is_primary: false, sort_order: 1 },
        { organization_id: "org-3", is_primary: false, sort_order: 2 },
      ]);
    });
  });

  describe("parseOrganizersFromFormData", () => {
    it("parses structured organizers JSON when present", () => {
      const fd = new FormData();
      fd.set(
        "organizers",
        JSON.stringify([
          { organization_id: "org-2", is_primary: false, sort_order: 1 },
          { organization_id: "org-1", is_primary: false, sort_order: 0 },
        ])
      );

      expect(parseOrganizersFromFormData(fd)).toEqual([
        { organization_id: "org-1", is_primary: false, sort_order: 0 },
        { organization_id: "org-2", is_primary: false, sort_order: 1 },
      ]);
    });

    it("parses organization_ids JSON with optional primary_organization_id", () => {
      const equalFd = new FormData();
      equalFd.set("organization_ids", JSON.stringify(["org-1", "org-2"]));
      expect(parseOrganizersFromFormData(equalFd)).toEqual([
        { organization_id: "org-1", is_primary: false, sort_order: 0 },
        { organization_id: "org-2", is_primary: false, sort_order: 1 },
      ]);

      const primaryFd = new FormData();
      primaryFd.set("organization_ids", "org-1, org-2");
      primaryFd.set("primary_organization_id", "org-2");
      expect(parseOrganizersFromFormData(primaryFd)).toEqual([
        { organization_id: "org-1", is_primary: false, sort_order: 0 },
        { organization_id: "org-2", is_primary: true, sort_order: 1 },
      ]);
    });

    it("falls back to legacy single organization_id", () => {
      const fd = new FormData();
      fd.set("organizers", "not-valid-json");
      fd.set("organization_id", "org-legacy");

      expect(parseOrganizersFromFormData(fd)).toEqual([
        { organization_id: "org-legacy", is_primary: true, sort_order: 0 },
      ]);
    });

    it("returns empty array when FormData has no organizers", () => {
      expect(parseOrganizersFromFormData(new FormData())).toEqual([]);
    });
  });

  describe("resolveFallbackOrganizationId", () => {
    it("prefers explicit primary, otherwise falls back to first sorted collaborator, or null", () => {
      expect(resolveFallbackOrganizationId([])).toBeNull();
      expect(
        resolveFallbackOrganizationId([
          { organization_id: "org-1", is_primary: false, sort_order: 0 },
          { organization_id: "org-2", is_primary: true, sort_order: 1 },
        ])
      ).toBe("org-2");
      expect(
        resolveFallbackOrganizationId([
          { organization_id: "org-1", is_primary: false, sort_order: 0 },
          { organization_id: "org-2", is_primary: false, sort_order: 1 },
        ])
      ).toBe("org-1");
    });
  });

  describe("syncEventOrganizations", () => {
    it("deletes all junction rows when normalized organizers array is empty", async () => {
      const eqMock = vi.fn().mockResolvedValue({ error: null });
      const deleteMock = vi.fn().mockReturnValue({ eq: eqMock });
      const supabaseMock = {
        from: vi.fn().mockReturnValue({ delete: deleteMock }),
      } as any;

      const res = await syncEventOrganizations(supabaseMock, "ev-1", []);

      expect(res).toEqual({ ok: true, fallbackOrganizationId: null });
      expect(supabaseMock.from).toHaveBeenCalledWith("event_organizations");
      expect(eqMock).toHaveBeenCalledWith("event_id", "ev-1");
    });

    it("removes stale rows, clears primary flags before upserting, and returns fallback org", async () => {
      const ops: string[] = [];

      const selectEqMock = vi.fn().mockImplementation(() => {
        ops.push("select");
        return Promise.resolve({
          data: [{ organization_id: "org-old" }, { organization_id: "org-1" }],
          error: null,
        });
      });

      const deleteInMock = vi.fn().mockImplementation((_col, ids) => {
        ops.push(`delete:${ids.join(",")}`);
        return Promise.resolve({ error: null });
      });
      const deleteEqMock = vi.fn().mockReturnValue({ in: deleteInMock });

      const updatePrimaryEqMock = vi.fn().mockImplementation(() => {
        ops.push("clear_primary");
        return Promise.resolve({ error: null });
      });
      const updateEventEqMock = vi.fn().mockReturnValue({ eq: updatePrimaryEqMock });

      const upsertMock = vi.fn().mockImplementation((payload, opts) => {
        ops.push(`upsert:${payload.map((p: any) => `${p.organization_id}:${p.is_primary}`).join(",")}:${opts.onConflict}`);
        return Promise.resolve({ error: null });
      });

      const supabaseMock = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({ eq: selectEqMock }),
          delete: vi.fn().mockReturnValue({ eq: deleteEqMock }),
          update: vi.fn().mockReturnValue({ eq: updateEventEqMock }),
          upsert: upsertMock,
        }),
      } as any;

      const res = await syncEventOrganizations(supabaseMock, "ev-1", [
        { organization_id: "org-1", is_primary: false, sort_order: 0 },
        { organization_id: "org-2", is_primary: false, sort_order: 1 },
      ]);

      expect(res).toEqual({ ok: true, fallbackOrganizationId: "org-1" });
      expect(ops).toEqual([
        "select",
        "delete:org-old",
        "clear_primary",
        "upsert:org-1:false,org-2:false:event_id,organization_id",
      ]);
    });

    it("returns error cleanly if clearing primary fails", async () => {
      const supabaseMock = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ data: [], error: null }),
          }),
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ error: { message: "RLS denied" } }),
            }),
          }),
        }),
      } as any;

      const res = await syncEventOrganizations(supabaseMock, "ev-1", [
        { organization_id: "org-1", is_primary: true, sort_order: 0 },
      ]);

      expect(res).toEqual({ ok: false, error: "RLS denied" });
    });
  });
});
