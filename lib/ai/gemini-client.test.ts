import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_GEMINI_VISION_MODELS,
  GeminiServiceError,
  buildVertexGenerateContentUrl,
  buildVertexRequestBody,
  classifyGeminiError,
  generateGeminiContentWithRetry,
  resolveGeminiModels,
} from "./gemini-client";

describe("resolveGeminiModels", () => {
  it("returns the default Flash -> Flash-Lite -> Pro chain when no env override is set", () => {
    expect(resolveGeminiModels("vision", "")).toEqual([
      ...DEFAULT_GEMINI_VISION_MODELS,
    ]);
  });

  it("parses and deduplicates comma-separated model overrides", () => {
    expect(
      resolveGeminiModels(
        "vision",
        " gemini-2.5-flash , gemini-2.5-flash-lite, gemini-2.5-flash "
      )
    ).toEqual(["gemini-2.5-flash", "gemini-2.5-flash-lite"]);
  });
});

describe("classifyGeminiError", () => {
  it("classifies 503 high demand, 429 rate limit, 404 model missing, and 401/403/400 accurately", () => {
    const err503 = classifyGeminiError(
      new Error(
        "[GoogleGenerativeAI Error]: Error fetching from https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent: [503 Service Unavailable] This model is currently experiencing high demand."
      )
    );
    expect(err503.status).toBe(503);
    expect(err503.code).toBe("overloaded");
    expect(err503.retryable).toBe(true);

    const err429 = classifyGeminiError(
      new Error("[429 Too Many Requests] RESOURCE_EXHAUSTED")
    );
    expect(err429.status).toBe(429);
    expect(err429.code).toBe("rate_limited");
    expect(err429.retryable).toBe(true);

    const err404 = classifyGeminiError(
      new Error("[404 Not Found] models/gemini-old is not found for API version v1beta")
    );
    expect(err404.status).toBe(404);
    expect(err404.code).toBe("model_not_found");
    expect(err404.shouldFallbackImmediately).toBe(true);

    const err403 = classifyGeminiError(
      new Error("[403 Forbidden] API key not valid")
    );
    expect(err403.status).toBe(403);
    expect(err403.code).toBe("invalid_key");
    expect(err403.retryable).toBe(false);

    const err400 = classifyGeminiError(
      new Error("[400 Bad Request] INVALID_ARGUMENT: Unsupported mime type")
    );
    expect(err400.status).toBe(400);
    expect(err400.code).toBe("bad_request");
    expect(err400.retryable).toBe(false);
  });
});

describe("generateGeminiContentWithRetry", () => {
  it("retries transient 503 errors on the primary model with backoff and succeeds on recovery", async () => {
    const sleep = vi.fn(async () => {});
    const invokeModel = vi
      .fn()
      .mockRejectedValueOnce(new Error("[503 Service Unavailable] high demand"))
      .mockResolvedValueOnce('{"ok":true}');

    const res = await generateGeminiContentWithRetry({
      contents: "test prompt",
      models: ["gemini-2.5-flash", "gemini-2.5-flash-lite"],
      sleep,
      invokeModel,
    });

    expect(res).toEqual({
      text: '{"ok":true}',
      modelUsed: "gemini-2.5-flash",
      attempts: 2,
      fellBack: false,
    });
    expect(invokeModel).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledTimes(1);
  });

  it("falls back to secondary model after primary model exhausts 503 retries", async () => {
    const sleep = vi.fn(async () => {});
    const invokeModel = vi.fn(async (modelName: string) => {
      if (modelName === "gemini-2.5-flash") {
        throw new Error("[503 Service Unavailable] high demand");
      }
      return '{"fallback":true}';
    });

    const res = await generateGeminiContentWithRetry({
      contents: "test prompt",
      models: ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-pro"],
      primaryMaxAttempts: 3,
      fallbackMaxAttempts: 2,
      sleep,
      invokeModel,
    });

    expect(res).toEqual({
      text: '{"fallback":true}',
      modelUsed: "gemini-2.5-flash-lite",
      attempts: 4,
      fellBack: true,
    });
    expect(invokeModel).toHaveBeenNthCalledWith(
      1,
      "gemini-2.5-flash",
      "test prompt",
      undefined
    );
    expect(invokeModel).toHaveBeenNthCalledWith(
      4,
      "gemini-2.5-flash-lite",
      "test prompt",
      undefined
    );
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it("falls back immediately on 404 model-not-found without wasting retries or sleep", async () => {
    const sleep = vi.fn(async () => {});
    const invokeModel = vi
      .fn()
      .mockRejectedValueOnce(new Error("[404 Not Found] model not found"))
      .mockResolvedValueOnce('{"ok":true}');

    const res = await generateGeminiContentWithRetry({
      contents: "test prompt",
      models: ["gemini-retired", "gemini-2.5-flash-lite"],
      sleep,
      invokeModel,
    });

    expect(res.modelUsed).toBe("gemini-2.5-flash-lite");
    expect(res.attempts).toBe(2);
    expect(res.fellBack).toBe(true);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("fails fast on non-retryable 400 / 403 errors without retrying or falling back", async () => {
    const sleep = vi.fn(async () => {});
    const invokeModel = vi
      .fn()
      .mockRejectedValue(new Error("[403 Forbidden] API key not valid"));

    await expect(
      generateGeminiContentWithRetry({
        contents: "test prompt",
        models: ["gemini-2.5-flash", "gemini-2.5-flash-lite"],
        sleep,
        invokeModel,
      })
    ).rejects.toMatchObject({
      name: "GeminiServiceError",
      status: 403,
      code: "invalid_key",
      retryable: false,
      attempts: 1,
    });

    expect(invokeModel).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("throws typed retryable GeminiServiceError(503) when every model in the chain is overloaded", async () => {
    const sleep = vi.fn(async () => {});
    const invokeModel = vi
      .fn()
      .mockRejectedValue(new Error("[503 Service Unavailable] overloaded"));

    try {
      await generateGeminiContentWithRetry({
        contents: "test prompt",
        models: ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-pro"],
        primaryMaxAttempts: 3,
        fallbackMaxAttempts: 2,
        lastFallbackMaxAttempts: 1,
        sleep,
        invokeModel,
      });
      expect.unreachable("Expected GeminiServiceError");
    } catch (err) {
      expect(err).toBeInstanceOf(GeminiServiceError);
      const gErr = err as GeminiServiceError;
      expect(gErr.status).toBe(503);
      expect(gErr.code).toBe("overloaded");
      expect(gErr.retryable).toBe(true);
      expect(gErr.attempts).toBe(6);
      expect(invokeModel).toHaveBeenCalledTimes(6);
    }
  });

  it("falls back to Vertex AI backup immediately on daily quota 429 or missing/invalid GEMINI_API_KEY", async () => {
    const sleep = vi.fn(async () => {});
    const invokeModel = vi
      .fn()
      .mockRejectedValue(
        new Error(
          "[429 Too Many Requests] Quota exceeded for metric: generate_content_free_tier_requests, requests per day"
        )
      );
    const invokeVertexModel = vi.fn().mockResolvedValue('{"from":"vertex"}');

    const res = await generateGeminiContentWithRetry({
      contents: ["analyze poster", { inlineData: { mimeType: "image/jpeg", data: "abc" } }],
      models: ["gemini-2.5-flash", "gemini-2.5-flash-lite"],
      vertexModels: ["gemini-3.5-flash", "gemini-3.8-flash"],
      vertexConfig: { apiKey: "AQ.test-key", projectId: "12345", location: "global" },
      sleep,
      invokeModel,
      invokeVertexModel,
    });

    expect(res).toEqual({
      text: '{"from":"vertex"}',
      modelUsed: "gemini-3.5-flash",
      attempts: 2,
      fellBack: true,
      provider: "vertex",
    });
    expect(invokeModel).toHaveBeenCalledTimes(1);
    expect(invokeVertexModel).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();

    // Missing/invalid GEMINI_API_KEY also jumps immediately to Vertex backup
    invokeModel.mockClear();
    invokeModel.mockRejectedValue(new Error("GEMINI_API_KEY is not configured."));
    const resNoKey = await generateGeminiContentWithRetry({
      contents: "hello",
      models: ["gemini-2.5-flash"],
      vertexModels: ["gemini-3.5-flash"],
      vertexConfig: { apiKey: "AQ.test-key", location: "global" },
      sleep,
      invokeModel,
      invokeVertexModel,
    });
    expect(resNoKey.provider).toBe("vertex");
    expect(invokeModel).toHaveBeenCalledTimes(1);
  });

  it("falls back to Vertex AI after primary Gemini chain exhausts 503 retries, and formats Vertex URL/payload cleanly", async () => {
    const sleep = vi.fn(async () => {});
    const invokeModel = vi
      .fn()
      .mockRejectedValue(new Error("[503 Service Unavailable] overloaded"));
    const invokeVertexModel = vi
      .fn()
      .mockRejectedValueOnce(new Error("[404 Not Found] model unavailable"))
      .mockResolvedValueOnce('{"ok":true}');

    const res = await generateGeminiContentWithRetry({
      contents: "chapter prompt",
      models: ["gemini-2.5-flash"],
      primaryMaxAttempts: 2,
      vertexModels: ["gemini-3.5-flash", "gemini-3.8-flash"],
      vertexConfig: { apiKey: "AQ.test-key", projectId: "999", location: "global" },
      sleep,
      invokeModel,
      invokeVertexModel,
    });

    expect(res).toEqual({
      text: '{"ok":true}',
      modelUsed: "gemini-3.8-flash",
      attempts: 4,
      fellBack: true,
      provider: "vertex",
    });

    expect(
      buildVertexGenerateContentUrl("gemini-3.5-flash", {
        apiKey: "AQ.secret",
        projectId: "999",
        location: "global",
      })
    ).toBe(
      "https://aiplatform.googleapis.com/v1/projects/999/locations/global/publishers/google/models/gemini-3.5-flash:generateContent?key=AQ.secret"
    );

    expect(
      buildVertexRequestBody(["hi", { text: "there" }], { temperature: 0 })
    ).toEqual({
      contents: [{ role: "user", parts: [{ text: "hi" }, { text: "there" }] }],
      generationConfig: { temperature: 0 },
    });
  });

  it("does not fall back to Vertex AI on non-retryable 400 bad_request errors", async () => {
    const sleep = vi.fn(async () => {});
    const invokeModel = vi
      .fn()
      .mockRejectedValue(new Error("[400 Bad Request] INVALID_ARGUMENT"));
    const invokeVertexModel = vi.fn().mockResolvedValue('{"should":"not run"}');

    await expect(
      generateGeminiContentWithRetry({
        contents: "bad",
        models: ["gemini-2.5-flash"],
        vertexConfig: { apiKey: "AQ.test-key", location: "global" },
        sleep,
        invokeModel,
        invokeVertexModel,
      })
    ).rejects.toMatchObject({
      code: "bad_request",
      status: 400,
    });

    expect(invokeVertexModel).not.toHaveBeenCalled();
  });
});
