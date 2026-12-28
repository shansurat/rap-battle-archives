import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockRequireAdminUser = vi.fn();
const mockAnalyzePosterBuffer = vi.fn();
const mockSaveBulkEventFromPoster = vi.fn();

vi.mock("@/lib/admin/auth", () => ({
  requireAdminUser: () => mockRequireAdminUser(),
}));

vi.mock("@/lib/admin/poster-parser-service", async () => {
  const actual = await vi.importActual<typeof import("./poster-parser-service")>(
    "./poster-parser-service"
  );
  return {
    ...actual,
    analyzePosterBuffer: (args: unknown) => mockAnalyzePosterBuffer(args),
    saveBulkEventFromPoster: (args: unknown) => mockSaveBulkEventFromPoster(args),
  };
});

import { POST as uploadUrlPost } from "@/app/api/admin/poster/upload-url/route";
import { POST as analyzePost } from "@/app/api/admin/poster/analyze/route";
import { POST as savePost } from "@/app/api/admin/poster/save/route";
import { POST as cleanupPost } from "@/app/api/admin/poster/cleanup/route";
import { PosterServiceValidationError } from "./poster-parser-service";
import { GeminiServiceError } from "@/lib/ai/gemini-client";

function makeJsonRequest(url: string, body: unknown) {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("/api/admin/poster/* route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces 401/403 from requireAdminUser across all endpoints", async () => {
    mockRequireAdminUser.mockResolvedValue({ ok: false, status: 403, error: "Forbidden" });

    const responses = await Promise.all([
      uploadUrlPost(makeJsonRequest("https://example.com/api/admin/poster/upload-url", {})),
      analyzePost(makeJsonRequest("https://example.com/api/admin/poster/analyze", {})),
      savePost(makeJsonRequest("https://example.com/api/admin/poster/save", {})),
      cleanupPost(makeJsonRequest("https://example.com/api/admin/poster/cleanup", {})),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.ok).toBe(false);
    }
  });

  describe("POST /api/admin/poster/upload-url", () => {
    it("issues user-scoped signed upload URLs with upsert enabled", async () => {
      const createSignedUploadUrl = vi.fn().mockResolvedValue({
        data: {
          path: "temp/poster-parser/admin-1/sess-1/poster-ahon.webp",
          token: "tok-123",
          signedUrl: "https://example.supabase.co/storage/v1/object/upload/sign/...",
        },
        error: null,
      });

      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        role: "admin",
        supabase: {},
        adminClient: { storage: { from: () => ({ createSignedUploadUrl }) } },
      });

      const res = await uploadUrlPost(
        makeJsonRequest("https://example.com/api/admin/poster/upload-url", {
          sessionId: "sess-1",
          files: [
            {
              key: "poster",
              filename: "ahon.webp",
              contentType: "image/webp",
              sizeBytes: 2048,
            },
          ],
        })
      );

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.uploads).toHaveLength(1);
      expect(createSignedUploadUrl).toHaveBeenCalledWith(
        "temp/poster-parser/admin-1/sess-1/poster-ahon.webp",
        { upsert: true }
      );
    });

    it("rejects non-image uploads with 400", async () => {
      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        role: "admin",
        supabase: {},
        adminClient: { storage: { from: () => ({}) } },
      });

      const res = await uploadUrlPost(
        makeJsonRequest("https://example.com/api/admin/poster/upload-url", {
          files: [
            {
              key: "poster",
              filename: "script.js",
              contentType: "application/javascript",
              sizeBytes: 512,
            },
          ],
        })
      );

      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/admin/poster/analyze", () => {
    it("rejects unauthorized temp path belonging to another user", async () => {
      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        role: "admin",
        supabase: {},
        adminClient: { storage: { from: () => ({}) } },
      });

      const res = await analyzePost(
        makeJsonRequest("https://example.com/api/admin/poster/analyze", {
          storagePath: "temp/poster-parser/other-user/sess-1/poster.webp",
          mimeType: "image/webp",
        })
      );

      expect(res.status).toBe(400);
      expect(mockAnalyzePosterBuffer).not.toHaveBeenCalled();
    });

    it("downloads staged poster bytes and returns analyzePosterBuffer output", async () => {
      const bytes = new Uint8Array([1, 2, 3, 4]);
      const fakeBlob = {
        type: "image/webp",
        arrayBuffer: async () => bytes.buffer,
      };
      const download = vi.fn().mockResolvedValue({ data: fakeBlob, error: null });
      const supabase = { tag: "user-client" };

      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        role: "admin",
        supabase,
        adminClient: { storage: { from: () => ({ download }) } },
      });
      mockAnalyzePosterBuffer.mockResolvedValue({
        extraction: { event_name: "Ahon 15" },
        resolvedMatchups: [],
      });

      const res = await analyzePost(
        makeJsonRequest("https://example.com/api/admin/poster/analyze", {
          storagePath: "temp/poster-parser/admin-1/sess-1/poster-ahon.webp",
          mimeType: "image/webp",
        })
      );

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.data.extraction.event_name).toBe("Ahon 15");
      expect(download).toHaveBeenCalledWith("temp/poster-parser/admin-1/sess-1/poster-ahon.webp");
      expect(mockAnalyzePosterBuffer).toHaveBeenCalledWith({
        supabase,
        buffer: expect.any(Buffer),
        mimeType: "image/webp",
      });
    });

    it("maps GeminiServiceError(429/503) to matching HTTP status with retryable flag", async () => {
      const blob = new Blob([new Uint8Array([1, 2, 3])], { type: "image/webp" });
      const download = vi.fn().mockResolvedValue({ data: blob, error: null });

      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        role: "admin",
        supabase: {},
        adminClient: { storage: { from: () => ({ download }) } },
      });
      mockAnalyzePosterBuffer.mockRejectedValue(
        new GeminiServiceError({
          message: "429 quota",
          userMessage: "Gemini AI rate limit reached (429).",
          status: 429,
          code: "rate_limited",
          retryable: true,
          attempts: 4,
        })
      );

      const res = await analyzePost(
        makeJsonRequest("https://example.com/api/admin/poster/analyze", {
          storagePath: "temp/poster-parser/admin-1/sess-1/poster-ahon.webp",
          mimeType: "image/webp",
        })
      );

      expect(res.status).toBe(429);
      const json = await res.json();
      expect(json).toEqual({
        ok: false,
        error: "Gemini AI rate limit reached (429).",
        retryable: true,
      });
    });
  });

  describe("POST /api/admin/poster/save", () => {
    it("propagates PosterServiceValidationError status codes (e.g. 409 slug conflict)", async () => {
      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        role: "superadmin",
        supabase: {},
        adminClient: {},
      });
      mockSaveBulkEventFromPoster.mockRejectedValue(
        new PosterServiceValidationError("Slug already exists", 409)
      );

      const res = await savePost(
        makeJsonRequest("https://example.com/api/admin/poster/save", {
          payload: {
            event: { name: "Ahon 15", status: "published" },
            split_config: { is_split: false, days: [] },
            battles: [],
          },
        })
      );

      expect(res.status).toBe(409);
      const json = await res.json();
      expect(json).toEqual({ ok: false, error: "Slug already exists" });
    });

    it("saves valid JSON payload + staged uploadedFiles", async () => {
      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        role: "admin",
        supabase: { tag: "user" },
        adminClient: { tag: "admin" },
      });
      mockSaveBulkEventFromPoster.mockResolvedValue({
        parentEventId: "ev-1",
        eventAction: "created",
        totalBattles: 2,
        createdBattles: 2,
        linkedBattles: 0,
        skippedBattles: 0,
        isSplit: false,
      });

      const res = await savePost(
        makeJsonRequest("https://example.com/api/admin/poster/save", {
          payload: {
            event: { name: "Ahon 15", status: "published" },
            split_config: { is_split: false, days: [] },
            battles: [],
          },
          uploadedFiles: {
            poster: {
              storagePath: "temp/poster-parser/admin-1/sess-1/poster-ahon.webp",
              contentType: "image/webp",
              sizeBytes: 1234,
              fileName: "ahon.webp",
            },
          },
        })
      );

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.data.parentEventId).toBe("ev-1");
    });
  });

  describe("POST /api/admin/poster/cleanup", () => {
    it("removes only user-owned temp storage paths", async () => {
      const remove = vi.fn().mockResolvedValue({ data: [], error: null });
      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        role: "admin",
        supabase: {},
        adminClient: { storage: { from: () => ({ remove }) } },
      });

      const res = await cleanupPost(
        makeJsonRequest("https://example.com/api/admin/poster/cleanup", {
          paths: [
            "temp/poster-parser/admin-1/sess-1/poster-ahon.webp",
            "temp/poster-parser/admin-2/sess-1/stolen.webp",
          ],
        })
      );

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json).toEqual({ ok: true, removedCount: 1 });
      expect(remove).toHaveBeenCalledWith(["temp/poster-parser/admin-1/sess-1/poster-ahon.webp"]);
    });
  });
});
