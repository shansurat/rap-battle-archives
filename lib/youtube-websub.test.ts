import { afterEach, describe, expect, it } from "vitest";
import { getWebSubCallbackUrl } from "./youtube-websub";

describe("getWebSubCallbackUrl", () => {
  const originalEnv = {
    WEBSUB_CALLBACK_BASE_URL: process.env.WEBSUB_CALLBACK_BASE_URL,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
  };

  afterEach(() => {
    for (const [key, val] of Object.entries(originalEnv)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
  });

  it("prefers WEBSUB_CALLBACK_BASE_URL over NEXT_PUBLIC_SITE_URL and strips trailing slashes", () => {
    process.env.WEBSUB_CALLBACK_BASE_URL = "https://rap-battle-archives.vercel.app///";
    process.env.NEXT_PUBLIC_SITE_URL = "https://bersus.rapbattlearchives.site";

    expect(getWebSubCallbackUrl()).toBe(
      "https://rap-battle-archives.vercel.app/api/videos/listener"
    );
  });

  it("prepends https:// when WEBSUB_CALLBACK_BASE_URL omits protocol", () => {
    process.env.WEBSUB_CALLBACK_BASE_URL = "cron.rapbattlearchives.site/";
    process.env.NEXT_PUBLIC_SITE_URL = "https://bersus.rapbattlearchives.site";

    expect(getWebSubCallbackUrl()).toBe(
      "https://cron.rapbattlearchives.site/api/videos/listener"
    );
  });

  it("ignores localhost values and falls back cleanly", () => {
    process.env.WEBSUB_CALLBACK_BASE_URL = "http://localhost:3000";
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;

    expect(getWebSubCallbackUrl()).toBe(
      "https://bersus.rapbattlearchives.site/api/videos/listener"
    );
  });
});
