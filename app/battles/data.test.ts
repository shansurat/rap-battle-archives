import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FunctionRegion } from "@supabase/supabase-js";

const mockInvoke = vi.fn();
const mockFrom = vi.fn();

vi.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
}));

vi.mock("@supabase/supabase-js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@supabase/supabase-js")>();
  return {
    ...actual,
    createClient: vi.fn(() => ({
      functions: { invoke: mockInvoke },
      from: mockFrom,
    })),
  };
});

import {
  extractEdgeFunctionError,
  fetchBattlesSingleFlight,
} from "./data";
import { shouldRevalidateBattleEvent } from "./realtime-battles";

describe("extractEdgeFunctionError", () => {
  it("extracts HTTP status, sb-error-code header, and JSON error body", async () => {
    const response = new Response(
      JSON.stringify({ error: "canceling statement due to statement timeout", code: "57014" }),
      {
        status: 504,
        headers: {
          "content-type": "application/json",
          "sb-error-code": "WORKER_TIMEOUT",
        },
      }
    );

    const formatted = await extractEdgeFunctionError({
      message: "Edge Function returned a non-2xx status code",
      context: response,
    });

    expect(formatted).toContain("status=504");
    expect(formatted).toContain("sb-error-code=WORKER_TIMEOUT");
    expect(formatted).toContain("canceling statement due to statement timeout");
    expect(formatted).toContain("code=57014");
  });
});

describe("fetchBattlesSingleFlight", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("deduplicates concurrent invocations and pins region to ap-southeast-1", async () => {
    let resolveInvoke!: (val: unknown) => void;
    mockInvoke.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveInvoke = resolve;
        })
    );

    const p1 = fetchBattlesSingleFlight();
    const p2 = fetchBattlesSingleFlight();

    expect(mockInvoke).toHaveBeenCalledTimes(1);
    expect(mockInvoke).toHaveBeenCalledWith("get-battles", {
      method: "POST",
      region: FunctionRegion.ApSoutheast1,
    });

    resolveInvoke({ data: [{ id: "b-1", title: "Test" }], error: null });
    const [r1, r2] = await Promise.all([p1, p2]);

    expect(r1).toEqual([{ id: "b-1", title: "Test" }]);
    expect(r2).toEqual(r1);

    // Subsequent call after completion triggers a fresh invocation
    mockInvoke.mockResolvedValueOnce({ data: [{ id: "b-2" }], error: null });
    const r3 = await fetchBattlesSingleFlight();
    expect(mockInvoke).toHaveBeenCalledTimes(2);
    expect(r3).toEqual([{ id: "b-2" }]);
  });

  it("logs full diagnostics on first failure and retries once", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const failResponse = new Response(
      JSON.stringify({ error: "statement timeout", code: "57014" }),
      { status: 504 }
    );

    mockInvoke
      .mockResolvedValueOnce({
        data: null,
        error: {
          message: "Edge Function returned a non-2xx status code",
          context: failResponse,
        },
      })
      .mockResolvedValueOnce({
        data: [{ id: "b-recovered" }],
        error: null,
      });

    const promise = fetchBattlesSingleFlight();
    await vi.advanceTimersByTimeAsync(1000);
    const result = await promise;

    expect(result).toEqual([{ id: "b-recovered" }]);
    expect(mockInvoke).toHaveBeenCalledTimes(2);
    expect(warnSpy).toHaveBeenCalledWith(
      "get-battles first invocation failed, retrying in 1s...",
      expect.stringContaining("status=504")
    );
    expect(warnSpy).toHaveBeenCalledWith(
      "get-battles first invocation failed, retrying in 1s...",
      expect.stringContaining("statement timeout")
    );

    warnSpy.mockRestore();
  });

  it("falls back to direct flat queries with full battle field parity when both attempts fail", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const err = {
      message: "Edge Function returned a non-2xx status code",
      context: new Response(JSON.stringify({ error: "boom" }), { status: 500 }),
    };
    mockInvoke.mockResolvedValue({ data: null, error: err });

    const tableRows: Record<string, unknown[]> = {
      battles: [
        {
          id: "b-1",
          slug: "loonie-vs-abra",
          name: null,
          match_format: "1v1",
          vocal_format: null,
          primary_language: null,
          is_promo: false,
          is_tryout: false,
          guest_host_name: null,
          event_id: "evt-1",
          host_id: null,
          poster_id: null,
          cover_image_id: null,
          winner: ["A"],
          status: "published",
        },
      ],
      battle_participants: [
        {
          id: "bp-1",
          battle_id: "b-1",
          team_side: "A",
          billed_as: null,
          guest_name: null,
          is_unofficial: false,
          emcee_id: "e-1",
          representing_organization_id: null,
        },
      ],
      battle_youtube_parts: [
        {
          id: "yp-1",
          battle_id: "b-1",
          part_index: 1,
          youtube_video: {
            youtube_id: "yt123",
            published_at: "2025-02-01 12:00:00",
            view_count: 999,
          },
        },
      ],
      tournament_battles: [],
      battle_judgments: [{ id: "bj-1", battle_id: "b-1" }],
      events: [
        {
          id: "evt-1",
          event_name: "Ahon 16",
          slug: "ahon-16",
          city: "Manila",
          venue_name: "Metrotent",
          date: "2025-01-20 00:00:00",
          year: 2025,
          poster_id: null,
          logo_id: "img-evt",
          parent_event_id: null,
          organization_id: null,
        },
      ],
      event_organizations: [],
      tournaments: [],
      organizations: [],
      emcees: [{ id: "e-1", stage_name: "Loonie", slug: "loonie", avatar_id: null }],
      images: [{ id: "img-evt", public_url: "https://cdn.test/ahon16.png" }],
    };

    mockFrom.mockImplementation((table: string) => {
      const builder = {
        select: () => builder,
        eq: () => builder,
        order: () => builder,
        gt: () => builder,
        limit: () => Promise.resolve({ data: tableRows[table] ?? [], error: null }),
      };
      return builder;
    });

    const promise = fetchBattlesSingleFlight();
    await vi.advanceTimersByTimeAsync(1000);
    const result = await promise;

    expect(result).toHaveLength(1);
    expect(result[0].publishedMs).toBe(new Date("2025-02-01T12:00:00").getTime());
    expect(result[0].judgeCount).toBe(1);
    expect(result[0].eventCity).toBe("Manila");
    expect(result[0].eventVenue).toBe("Metrotent");
    expect(result[0].eventLogo).toBe("https://cdn.test/ahon16.png");
    expect(result[0].searchIndex).toContain("loonie");

    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });
});

describe("shouldRevalidateBattleEvent", () => {
  it("skips non-published inserts and draft-only updates", () => {
    expect(
      shouldRevalidateBattleEvent({ eventType: "INSERT", new: { status: "draft" } })
    ).toBe(false);
    expect(
      shouldRevalidateBattleEvent({
        eventType: "UPDATE",
        old: { status: "draft" },
        new: { status: "draft" },
      })
    ).toBe(false);
  });

  it("allows published inserts/updates, unpublishes, and deletes", () => {
    expect(
      shouldRevalidateBattleEvent({ eventType: "INSERT", new: { status: "published" } })
    ).toBe(true);
    expect(
      shouldRevalidateBattleEvent({
        eventType: "UPDATE",
        old: { status: "published" },
        new: { status: "draft" },
      })
    ).toBe(true);
    expect(
      shouldRevalidateBattleEvent({ eventType: "DELETE", old: { status: null } })
    ).toBe(true);
  });
});
