import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockGetUser = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
  })),
}));

import { hasValidCronSecret, isAuthorizedCronOrUser } from "./cron-auth";

describe("hasValidCronSecret", () => {
  it("returns true for an exact Bearer token match", () => {
    const req = new Request("https://example.vercel.app/api/videos/sync", {
      method: "POST",
      headers: { Authorization: "Bearer super-secret-123" },
    });
    expect(hasValidCronSecret(req, "super-secret-123")).toBe(true);
  });

  it("returns false for missing secret, wrong scheme, length mismatch, or wrong token", () => {
    const req = new Request("https://example.vercel.app/api/videos/sync", {
      method: "POST",
      headers: { Authorization: "Bearer wrong" },
    });
    expect(hasValidCronSecret(req, undefined)).toBe(false);
    expect(hasValidCronSecret(req, "")).toBe(false);
    expect(hasValidCronSecret(req, "super-secret-123")).toBe(false);
    expect(hasValidCronSecret(req, "wronx")).toBe(false);

    const basicReq = new Request("https://example.vercel.app/api/videos/sync", {
      headers: { Authorization: "Basic super-secret-123" },
    });
    expect(hasValidCronSecret(basicReq, "super-secret-123")).toBe(false);
  });
});

describe("isAuthorizedCronOrUser", () => {
  const originalCronSecret = process.env.CRON_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = "cron-secret-value";
  });

  afterEach(() => {
    if (originalCronSecret === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = originalCronSecret;
    }
  });

  it("authorizes valid Bearer CRON_SECRET without calling Supabase Auth", async () => {
    const req = new Request("https://example.vercel.app/api/videos/sync", {
      method: "POST",
      headers: { Authorization: "Bearer cron-secret-value" },
    });

    await expect(isAuthorizedCronOrUser(req)).resolves.toBe(true);
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  it("falls back to Supabase session user when Bearer header is absent", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: { id: "user-1" } } });
    const req = new Request("https://example.vercel.app/api/videos/sync", {
      method: "POST",
    });

    await expect(isAuthorizedCronOrUser(req)).resolves.toBe(true);
    expect(mockGetUser).toHaveBeenCalledTimes(1);
  });

  it("rejects when neither Bearer CRON_SECRET nor user session is valid", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    const req = new Request("https://example.vercel.app/api/videos/sync", {
      method: "POST",
      headers: { Authorization: "Bearer wrong-token" },
    });

    await expect(isAuthorizedCronOrUser(req)).resolves.toBe(false);
    expect(mockGetUser).toHaveBeenCalledTimes(1);
  });
});
