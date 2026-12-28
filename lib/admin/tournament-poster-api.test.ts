import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockRequireAdminUser = vi.fn();
const mockAnalyzeTournamentPosterBuffer = vi.fn();
const mockSaveBulkTournamentFromPoster = vi.fn();

vi.mock("@/lib/admin/auth", () => ({
  requireAdminUser: () => mockRequireAdminUser(),
}));

vi.mock("@/lib/admin/tournament-poster-service", async () => {
  const actual = await vi.importActual<
    typeof import("./tournament-poster-service")
  >("./tournament-poster-service");
  return {
    ...actual,
    analyzeTournamentPosterBuffer: (args: unknown) =>
      mockAnalyzeTournamentPosterBuffer(args),
    saveBulkTournamentFromPoster: (args: unknown) =>
      mockSaveBulkTournamentFromPoster(args),
  };
});

import { POST as analyzePost } from "@/app/api/admin/poster/tournament/analyze/route";
import { POST as savePost } from "@/app/api/admin/poster/tournament/save/route";
import { PosterServiceValidationError } from "./poster-parser-service";
import { GeminiServiceError } from "@/lib/ai/gemini-client";

function makeJsonRequest(url: string, body: unknown) {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("/api/admin/poster/tournament/* route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces 401/403 from requireAdminUser across analyze and save endpoints", async () => {
    mockRequireAdminUser.mockResolvedValue({
      ok: false,
      status: 403,
      error: "Forbidden",
    });

    const [analyzeRes, saveRes] = await Promise.all([
      analyzePost(
        makeJsonRequest("https://example.com/api/admin/poster/tournament/analyze", {})
      ),
      savePost(
        makeJsonRequest("https://example.com/api/admin/poster/tournament/save", {})
      ),
    ]);

    expect(analyzeRes.status).toBe(403);
    expect(saveRes.status).toBe(403);
    expect((await analyzeRes.json()).ok).toBe(false);
    expect((await saveRes.json()).ok).toBe(false);
  });

  describe("POST /api/admin/poster/tournament/analyze", () => {
    it("rejects unauthorized or traversal temp paths before touching storage", async () => {
      const download = vi.fn();
      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        supabase: {},
        adminClient: { storage: { from: () => ({ download }) } },
      });

      const res = await analyzePost(
        makeJsonRequest("https://example.com/api/admin/poster/tournament/analyze", {
          storagePath: "temp/poster-parser/other-user/sess/poster.webp",
          mimeType: "image/webp",
        })
      );

      expect(res.status).toBe(400);
      expect(download).not.toHaveBeenCalled();
    });

    it("downloads staged bracket poster and returns tournament analysis", async () => {
      const fakeBytes = new Uint8Array([1, 2, 3, 4]);
      const blob = new Blob([fakeBytes], { type: "image/webp" });
      const download = vi.fn().mockResolvedValue({ data: blob, error: null });

      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        supabase: { tag: "sb" },
        adminClient: { storage: { from: () => ({ download }) } },
      });
      mockAnalyzeTournamentPosterBuffer.mockResolvedValue({
        extraction: { tournament_name: "Isabuhay 2026" },
        resolvedMatchups: [],
      });

      const res = await analyzePost(
        makeJsonRequest("https://example.com/api/admin/poster/tournament/analyze", {
          storagePath: "temp/poster-parser/admin-1/sess-1/poster-isabuhay.webp",
          mimeType: "image/webp",
        })
      );

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.data.extraction.tournament_name).toBe("Isabuhay 2026");
      expect(mockAnalyzeTournamentPosterBuffer).toHaveBeenCalledOnce();
    });

    it("maps GeminiServiceError(503) to HTTP 503 with clean retryable message", async () => {
      const blob = new Blob([new Uint8Array([1, 2, 3])], { type: "image/webp" });
      const download = vi.fn().mockResolvedValue({ data: blob, error: null });

      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        supabase: {},
        adminClient: { storage: { from: () => ({ download }) } },
      });
      mockAnalyzeTournamentPosterBuffer.mockRejectedValue(
        new GeminiServiceError({
          message: "503 high demand",
          userMessage:
            "Gemini AI is temporarily overloaded (503) even after automatic retries and model fallback. Please wait a few seconds and click Analyze again.",
          status: 503,
          code: "overloaded",
          retryable: true,
          attempts: 6,
        })
      );

      const res = await analyzePost(
        makeJsonRequest("https://example.com/api/admin/poster/tournament/analyze", {
          storagePath: "temp/poster-parser/admin-1/sess-1/poster-isabuhay.webp",
          mimeType: "image/webp",
        })
      );

      expect(res.status).toBe(503);
      const json = await res.json();
      expect(json.ok).toBe(false);
      expect(json.retryable).toBe(true);
      expect(json.error).toContain("overloaded");
    });
  });

  describe("POST /api/admin/poster/tournament/save", () => {
    it("returns 400 when tournament or battles payload is missing", async () => {
      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        supabase: {},
        adminClient: {},
      });

      const res = await savePost(
        makeJsonRequest("https://example.com/api/admin/poster/tournament/save", {
          payload: { tournament: { name: "Isabuhay 2026" } },
        })
      );

      expect(res.status).toBe(400);
      expect(mockSaveBulkTournamentFromPoster).not.toHaveBeenCalled();
    });

    it("propagates PosterServiceValidationError HTTP status codes (e.g. 409 series+year conflict)", async () => {
      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        supabase: {},
        adminClient: {},
      });
      mockSaveBulkTournamentFromPoster.mockRejectedValue(
        new PosterServiceValidationError(
          "This tournament series already has an entry for that year.",
          409
        )
      );

      const res = await savePost(
        makeJsonRequest("https://example.com/api/admin/poster/tournament/save", {
          payload: {
            tournament: {
              name: "Isabuhay 2026",
              organization_id: "org-1",
              series_id: "series-1",
              year: 2026,
              status: "published",
            },
            battles: [],
          },
          uploadedFiles: {},
        })
      );

      expect(res.status).toBe(409);
      const json = await res.json();
      expect(json.ok).toBe(false);
      expect(json.error).toContain("already has an entry");
    });

    it("persists tournament and bracket payload cleanly on valid request", async () => {
      mockRequireAdminUser.mockResolvedValue({
        ok: true,
        user: { id: "admin-1" },
        supabase: { tag: "sb" },
        adminClient: { tag: "admin" },
      });
      mockSaveBulkTournamentFromPoster.mockResolvedValue({
        tournamentId: "tourney-1",
        tournamentSlug: "isabuhay-2026",
        tournamentAction: "created",
        totalBattles: 15,
        createdBattles: 8,
        linkedBattles: 7,
        skippedBattles: 0,
        wiredBracketEdges: 14,
        savedPlacementsCount: 2,
      });

      const res = await savePost(
        makeJsonRequest("https://example.com/api/admin/poster/tournament/save", {
          payload: {
            tournament: {
              name: "Isabuhay 2026",
              organization_id: "org-1",
              status: "published",
            },
            battles: [],
          },
          uploadedFiles: {},
        })
      );

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.data.tournamentId).toBe("tourney-1");
      expect(json.data.wiredBracketEdges).toBe(14);
    });
  });
});
