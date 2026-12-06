import { describe, it, expect, vi } from "vitest";
import {
  buildUserTempStoragePath,
  cleanupUserTempPaths,
  collectUploadedTempPaths,
  getSafeImageExtension,
  isValidUserTempPath,
  MAX_POSTER_UPLOAD_BYTES,
  moveStorageObjectWithUpsert,
  sanitizeStorageSegment,
  validateSignedUploadRequestItem,
} from "./poster-storage";

describe("poster-storage helpers", () => {
  describe("sanitizeStorageSegment & getSafeImageExtension", () => {
    it("sanitizes unsafe characters and preserves clean stems", () => {
      expect(sanitizeStorageSegment("Ahon 15! (Day 1)")).toBe("Ahon-15-Day-1");
      expect(sanitizeStorageSegment("///...", "fallback")).toBe("fallback");
    });

    it("resolves safe extensions from filename or MIME fallback", () => {
      expect(getSafeImageExtension("poster.PNG", "image/webp")).toBe("png");
      expect(getSafeImageExtension("poster.exe", "image/jpeg")).toBe("jpg");
      expect(getSafeImageExtension("noext", "image/unknown")).toBe("webp");
    });
  });

  describe("buildUserTempStoragePath & isValidUserTempPath", () => {
    it("builds and validates a user-scoped temp storage path", () => {
      const userId = "user-123";
      const path = buildUserTempStoragePath(
        userId,
        "sess-abc",
        "battle_0_poster_1",
        "Ahon 15 Final.webp",
        "image/webp"
      );

      expect(path).toBe("temp/poster-parser/user-123/sess-abc/battle_0_poster_1-Ahon-15-Final.webp");
      expect(isValidUserTempPath(path, userId)).toBe(true);
    });

    it("rejects cross-user, traversal, and arbitrary bucket paths", () => {
      expect(
        isValidUserTempPath("temp/poster-parser/other-user/sess/poster.webp", "user-123")
      ).toBe(false);
      expect(
        isValidUserTempPath("temp/poster-parser/user-123/../other-user/poster.webp", "user-123")
      ).toBe(false);
      expect(
        isValidUserTempPath("events/ev-1/poster/ahon.webp", "user-123")
      ).toBe(false);
      expect(
        isValidUserTempPath("temp/poster-parser/user-123//poster.webp", "user-123")
      ).toBe(false);
      expect(
        isValidUserTempPath("temp/poster-parser/user-123/a\\b.webp", "user-123")
      ).toBe(false);
    });
  });

  describe("validateSignedUploadRequestItem", () => {
    it("accepts valid image upload requests and rejects invalid size/MIME", () => {
      expect(
        validateSignedUploadRequestItem({
          key: "poster",
          filename: "poster.webp",
          contentType: "image/webp",
          sizeBytes: 1024,
        })
      ).toEqual({
        ok: true,
        item: {
          key: "poster",
          filename: "poster.webp",
          contentType: "image/webp",
          sizeBytes: 1024,
        },
      });

      expect(
        validateSignedUploadRequestItem({
          key: "poster",
          filename: "payload.html",
          contentType: "text/html",
          sizeBytes: 500,
        }).ok
      ).toBe(false);

      expect(
        validateSignedUploadRequestItem({
          key: "poster",
          filename: "huge.png",
          contentType: "image/png",
          sizeBytes: MAX_POSTER_UPLOAD_BYTES + 1,
        }).ok
      ).toBe(false);
    });
  });

  describe("moveStorageObjectWithUpsert", () => {
    it("moves cleanly when destination does not exist", async () => {
      const move = vi.fn().mockResolvedValue({ data: { message: "Moved" }, error: null });
      const remove = vi.fn();
      const adminClient = { storage: { from: () => ({ move, remove }) } } as any;

      const res = await moveStorageObjectWithUpsert(
        adminClient,
        "temp/poster-parser/u1/s1/p.webp",
        "events/e1/poster/ahon.webp"
      );

      expect(res).toEqual({ ok: true });
      expect(move).toHaveBeenCalledTimes(1);
      expect(remove).not.toHaveBeenCalled();
    });

    it("removes existing destination object and retries when move hits already-exists error", async () => {
      const move = vi
        .fn()
        .mockResolvedValueOnce({ data: null, error: { message: "The resource already exists" } })
        .mockResolvedValueOnce({ data: { message: "Moved" }, error: null });
      const remove = vi.fn().mockResolvedValue({ data: [], error: null });
      const adminClient = { storage: { from: () => ({ move, remove }) } } as any;

      const res = await moveStorageObjectWithUpsert(
        adminClient,
        "temp/poster-parser/u1/s1/p.webp",
        "events/e1/poster/ahon.webp"
      );

      expect(res).toEqual({ ok: true });
      expect(remove).toHaveBeenCalledWith(["events/e1/poster/ahon.webp"]);
      expect(move).toHaveBeenCalledTimes(2);
    });

    it("returns error without removing destination on non-collision move errors", async () => {
      const move = vi.fn().mockResolvedValue({ data: null, error: { message: "Object not found" } });
      const remove = vi.fn();
      const adminClient = { storage: { from: () => ({ move, remove }) } } as any;

      const res = await moveStorageObjectWithUpsert(
        adminClient,
        "temp/poster-parser/u1/s1/missing.webp",
        "events/e1/poster/ahon.webp"
      );

      expect(res).toEqual({ ok: false, error: "Object not found" });
      expect(remove).not.toHaveBeenCalled();
    });
  });

  describe("cleanupUserTempPaths & collectUploadedTempPaths", () => {
    it("removes only valid paths owned by the requesting user", async () => {
      const remove = vi.fn().mockResolvedValue({ data: [], error: null });
      const adminClient = { storage: { from: () => ({ remove }) } } as any;

      const res = await cleanupUserTempPaths(
        adminClient,
        [
          "temp/poster-parser/u1/s1/a.webp",
          "temp/poster-parser/u1/s1/a.webp",
          "temp/poster-parser/u2/s1/b.webp",
          "events/e1/poster/c.webp",
        ],
        "u1"
      );

      expect(res).toEqual({
        removed: ["temp/poster-parser/u1/s1/a.webp"],
        skipped: ["temp/poster-parser/u2/s1/b.webp", "events/e1/poster/c.webp"],
      });
      expect(remove).toHaveBeenCalledWith(["temp/poster-parser/u1/s1/a.webp"]);
    });

    it("collects all distinct temp paths from StagedUploadedFilesMap", () => {
      const paths = collectUploadedTempPaths({
        poster: { storagePath: "temp/p1", contentType: "image/webp", sizeBytes: 10, fileName: "p1.webp" },
        logo: { storagePath: "temp/l1", contentType: "image/webp", sizeBytes: 10, fileName: "l1.webp" },
        battleCovers: {
          "0": { storagePath: "temp/c0", contentType: "image/webp", sizeBytes: 10, fileName: "c0.webp" },
        },
        battlePosters: {
          battle_0_poster_0: {
            storagePath: "temp/bp0",
            contentType: "image/webp",
            sizeBytes: 10,
            fileName: "bp0.webp",
          },
          dup: {
            storagePath: "temp/p1",
            contentType: "image/webp",
            sizeBytes: 10,
            fileName: "p1.webp",
          },
        },
      });

      expect(paths).toEqual(["temp/p1", "temp/l1", "temp/c0", "temp/bp0"]);
    });
  });
});
