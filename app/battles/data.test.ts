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
  decodeBattlesCache,
  encodeBattlesCache,
  extractEdgeFunctionError,
  fetchBattlesSingleFlight,
  getCachedBattles,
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

describe("battles gzipped cache helpers & getCachedBattles", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("round-trips battles accurately and compresses a 2,000-battle archive far below 2MB", () => {
    const sample = Array.from({ length: 2000 }, (_, i) => ({
      id: `battle-${i}`,
      slug: `emcee-a-${i}-vs-emcee-b-${i}`,
      title: `Emcee A ${i} vs Emcee B ${i}`,
      battleFormat: "1v1",
      battleClass: "tournament",
      eventName: "Ahon 15",
      eventSlug: "ahon-15",
      organizationName: "FlipTop",
      organizationSlug: "fliptop",
      organizationLogo:
        "https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/fliptop-logo.png",
      organizationNames: ["FlipTop"],
      organizations: [
        {
          id: "org-fliptop",
          name: "FlipTop",
          slug: "fliptop",
          logo: "https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/fliptop-logo.png",
          isPrimary: true,
        },
      ],
      youtubeId: `vid${String(i).padStart(8, "0")}`,
      thumbnailUrl: `https://img.youtube.com/vi/vid${String(i).padStart(8, "0")}/hqdefault.jpg`,
      participants: [
        { teamSide: "A", emceeName: `Emcee A ${i}`, emceeSlug: `emcee-a-${i}` },
        { teamSide: "B", emceeName: `Emcee B ${i}`, emceeSlug: `emcee-b-${i}` },
      ],
      searchIndex: `emcee a ${i} vs emcee b ${i} ahon 15 fliptop`,
      dateMs: 1734134400000,
      publishedMs: 1735689600000,
      yearInt: 2024,
    }));

    const rawBytes = Buffer.byteLength(JSON.stringify(sample), "utf8");
    const encoded = encodeBattlesCache(sample);
    const decoded = decodeBattlesCache(encoded);

    expect(encoded.length).toBeLessThan(rawBytes / 4);
    expect(encoded.length).toBeLessThan(2 * 1024 * 1024);
    expect(decoded).toHaveLength(2000);
    expect(decoded[0]).toEqual(sample[0]);
    expect(decoded[1999]).toEqual(sample[1999]);
  });

  it("returns a shallow copy from getCachedBattles so caller .sort() cannot mutate the memoized array", async () => {
    mockInvoke.mockResolvedValue({
      data: [
        { id: "b-1", title: "First", organizations: [], organizationNames: [], participants: [] },
        { id: "b-2", title: "Second", organizations: [], organizationNames: [], participants: [] },
      ],
      error: null,
    });

    const firstCall = await getCachedBattles();
    firstCall.reverse(); // simulate in-place sort mutation by caller

    const secondCall = await getCachedBattles();
    expect(secondCall.map((b) => b.id)).toEqual(["b-1", "b-2"]);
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
