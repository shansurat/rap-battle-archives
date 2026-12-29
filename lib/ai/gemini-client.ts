import {
  GoogleGenerativeAI,
  type GenerateContentRequest,
  type GenerationConfig,
  type Part,
} from "@google/generative-ai";

export type GeminiErrorCode =
  | "overloaded"
  | "rate_limited"
  | "model_not_found"
  | "invalid_key"
  | "bad_request"
  | "safety_blocked"
  | "invalid_json"
  | "unknown";

export class GeminiServiceError extends Error {
  status: number;
  code: GeminiErrorCode;
  retryable: boolean;
  userMessage: string;
  model?: string;
  attempts: number;

  constructor(options: {
    message: string;
    userMessage: string;
    status: number;
    code: GeminiErrorCode;
    retryable: boolean;
    model?: string;
    attempts?: number;
    cause?: unknown;
  }) {
    super(options.message);
    this.name = "GeminiServiceError";
    this.status = options.status;
    this.code = options.code;
    this.retryable = options.retryable;
    this.userMessage = options.userMessage;
    this.model = options.model;
    this.attempts = options.attempts ?? 1;
    if (options.cause !== undefined) {
      this.cause = options.cause;
    }
  }
}

export interface ClassifiedGeminiError {
  status: number;
  code: GeminiErrorCode;
  retryable: boolean;
  shouldFallbackImmediately: boolean;
  userMessage: string;
  rawMessage: string;
}

export const DEFAULT_GEMINI_VISION_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-pro",
] as const;

export const DEFAULT_GEMINI_TEXT_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-pro",
] as const;

export const DEFAULT_VERTEX_VISION_MODELS = [
  "gemini-3.5-flash",
  "gemini-3.8-flash",
] as const;

export const DEFAULT_VERTEX_TEXT_MODELS = [
  "gemini-3.5-flash",
  "gemini-3.8-flash",
] as const;

export interface VertexConfig {
  apiKey: string;
  projectId?: string;
  location: string;
}

export function resolveVertexConfig(
  override?: VertexConfig | null
): VertexConfig | null {
  if (override !== undefined) {
    return override && override.apiKey.trim()
      ? {
          apiKey: override.apiKey.trim(),
          projectId: override.projectId?.trim() || undefined,
          location: override.location?.trim() || "global",
        }
      : null;
  }

  const apiKey = (process.env.VERTEX_API_KEY || "").trim();
  if (!apiKey) return null;

  const projectId = (process.env.VERTEX_PROJECT_ID || "").trim() || undefined;
  const location = (process.env.VERTEX_LOCATION || "global").trim() || "global";

  return { apiKey, projectId, location };
}

export function resolveVertexModels(
  kind: "vision" | "text" = "vision",
  envOverride?: string | null
): string[] {
  const raw =
    envOverride !== undefined
      ? envOverride
      : kind === "vision"
        ? process.env.VERTEX_VISION_MODELS || process.env.VERTEX_MODELS
        : process.env.VERTEX_TEXT_MODELS || process.env.VERTEX_MODELS;

  if (typeof raw === "string" && raw.trim()) {
    const parsed = Array.from(
      new Set(
        raw
          .split(",")
          .map((m) => m.trim())
          .filter(Boolean)
      )
    );
    if (parsed.length > 0) {
      return parsed;
    }
  }

  return kind === "vision"
    ? [...DEFAULT_VERTEX_VISION_MODELS]
    : [...DEFAULT_VERTEX_TEXT_MODELS];
}

function isDailyQuotaMessage(rawMessage: string): boolean {
  return /requests per day|free_tier_requests|PerDay|retry in \d+h/i.test(
    rawMessage
  );
}

export function buildVertexGenerateContentUrl(
  modelName: string,
  config: VertexConfig
): string {
  const encodedKey = encodeURIComponent(config.apiKey);
  const encodedModel = encodeURIComponent(modelName);
  if (config.projectId) {
    const host =
      config.location === "global"
        ? "aiplatform.googleapis.com"
        : `${config.location}-aiplatform.googleapis.com`;
    return `https://${host}/v1/projects/${encodeURIComponent(config.projectId)}/locations/${encodeURIComponent(config.location)}/publishers/google/models/${encodedModel}:generateContent?key=${encodedKey}`;
  }
  return `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodedModel}:generateContent?key=${encodedKey}`;
}

export function buildVertexRequestBody(
  contents: string | Array<string | Part> | GenerateContentRequest,
  generationConfig?: GenerationConfig
): Record<string, unknown> {
  const normalizeParts = (items: Array<string | Part>): Part[] =>
    items.map((item) => (typeof item === "string" ? { text: item } : item));

  if (typeof contents === "string") {
    return {
      contents: [{ role: "user", parts: [{ text: contents }] }],
      ...(generationConfig ? { generationConfig } : {}),
    };
  }

  if (Array.isArray(contents)) {
    return {
      contents: [{ role: "user", parts: normalizeParts(contents) }],
      ...(generationConfig ? { generationConfig } : {}),
    };
  }

  const normalizedContents = contents.contents.map((c) => ({
    ...c,
    role: c.role || "user",
  }));
  const mergedConfig =
    contents.generationConfig || generationConfig
      ? {
          ...(contents.generationConfig || {}),
          ...(generationConfig || {}),
        }
      : undefined;

  return {
    contents: normalizedContents,
    ...(contents.systemInstruction
      ? {
          systemInstruction:
            typeof contents.systemInstruction === "string"
              ? { parts: [{ text: contents.systemInstruction }] }
              : contents.systemInstruction,
        }
      : {}),
    ...(mergedConfig ? { generationConfig: mergedConfig } : {}),
  };
}

export function resolveGeminiModels(
  kind: "vision" | "text" = "vision",
  envOverride?: string | null
): string[] {
  const raw =
    envOverride !== undefined
      ? envOverride
      : kind === "vision"
        ? process.env.GEMINI_VISION_MODELS || process.env.GEMINI_MODELS
        : process.env.GEMINI_TEXT_MODELS || process.env.GEMINI_MODELS;

  if (typeof raw === "string" && raw.trim()) {
    const parsed = Array.from(
      new Set(
        raw
          .split(",")
          .map((m) => m.trim())
          .filter(Boolean)
      )
    );
    if (parsed.length > 0) {
      return parsed;
    }
  }

  return kind === "vision"
    ? [...DEFAULT_GEMINI_VISION_MODELS]
    : [...DEFAULT_GEMINI_TEXT_MODELS];
}

function extractHttpStatus(err: unknown): number | null {
  if (err && typeof err === "object") {
    const rec = err as Record<string, unknown>;
    if (typeof rec.status === "number" && Number.isFinite(rec.status)) {
      return rec.status;
    }
    if (
      rec.response &&
      typeof rec.response === "object" &&
      typeof (rec.response as Record<string, unknown>).status === "number"
    ) {
      return (rec.response as Record<string, unknown>).status as number;
    }
  }
  const msg = err instanceof Error ? err.message : String(err ?? "");
  const bracketMatch = msg.match(/\[(\d{3})\s+[^\]]+\]/);
  if (bracketMatch) {
    return parseInt(bracketMatch[1], 10);
  }
  const statusMatch = msg.match(/\bstatus(?:\s+code)?[:\s]+(\d{3})\b/i);
  if (statusMatch) {
    return parseInt(statusMatch[1], 10);
  }
  return null;
}

export function classifyGeminiError(err: unknown): ClassifiedGeminiError {
  if (err instanceof GeminiServiceError) {
    return {
      status: err.status,
      code: err.code,
      retryable: err.retryable,
      shouldFallbackImmediately: err.code === "model_not_found",
      userMessage: err.userMessage,
      rawMessage: err.message,
    };
  }

  const rawMessage = err instanceof Error ? err.message : String(err ?? "Unknown Gemini error");
  const lower = rawMessage.toLowerCase();
  const status = extractHttpStatus(err);

  if (
    status === 401 ||
    status === 403 ||
    lower.includes("api key not valid") ||
    lower.includes("api_key_invalid") ||
    lower.includes("permission_denied") ||
    lower.includes("gemini_api_key is not configured")
  ) {
    return {
      status: status === 401 ? 401 : 403,
      code: "invalid_key",
      retryable: false,
      shouldFallbackImmediately: false,
      userMessage: "Gemini API authentication failed. Please verify GEMINI_API_KEY configuration.",
      rawMessage,
    };
  }

  if (
    status === 404 ||
    lower.includes("not found for api version") ||
    lower.includes("is not found") ||
    lower.includes("model not found")
  ) {
    return {
      status: 404,
      code: "model_not_found",
      retryable: false,
      shouldFallbackImmediately: true,
      userMessage: "Configured Gemini model is unavailable.",
      rawMessage,
    };
  }

  if (
    lower.includes("safety") ||
    lower.includes("blocked due to") ||
    lower.includes("recitation")
  ) {
    return {
      status: 422,
      code: "safety_blocked",
      retryable: false,
      shouldFallbackImmediately: false,
      userMessage: "AI could not process this content due to safety filters.",
      rawMessage,
    };
  }

  if (
    status === 400 ||
    lower.includes("invalid_argument") ||
    lower.includes("bad request")
  ) {
    return {
      status: 400,
      code: "bad_request",
      retryable: false,
      shouldFallbackImmediately: false,
      userMessage: "Invalid request sent to Gemini AI. Please verify the uploaded image format.",
      rawMessage,
    };
  }

  if (
    status === 429 ||
    lower.includes("too many requests") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit")
  ) {
    return {
      status: 429,
      code: "rate_limited",
      retryable: true,
      shouldFallbackImmediately: false,
      userMessage:
        "Gemini AI rate limit reached (429). Please wait a few seconds and click Analyze again.",
      rawMessage,
    };
  }

  if (
    status === 503 ||
    status === 502 ||
    status === 504 ||
    status === 500 ||
    lower.includes("service unavailable") ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("temporarily unavailable") ||
    lower.includes("fetch failed") ||
    lower.includes("econnreset") ||
    lower.includes("etimedout") ||
    lower.includes("socket hang up")
  ) {
    return {
      status: 503,
      code: "overloaded",
      retryable: true,
      shouldFallbackImmediately: false,
      userMessage:
        "Gemini AI is temporarily overloaded (503) even after automatic retries and model fallback. Please wait a few seconds and click Analyze again.",
      rawMessage,
    };
  }

  return {
    status: status ?? 500,
    code: "unknown",
    retryable: false,
    shouldFallbackImmediately: false,
    userMessage: "Gemini AI failed to process the request. Please try again.",
    rawMessage,
  };
}

export interface GenerateGeminiWithRetryOptions {
  contents: string | Array<string | Part> | GenerateContentRequest;
  generationConfig?: GenerationConfig;
  kind?: "vision" | "text";
  models?: string[];
  vertexModels?: string[];
  vertexConfig?: VertexConfig | null;
  primaryMaxAttempts?: number;
  fallbackMaxAttempts?: number;
  lastFallbackMaxAttempts?: number;
  baseDelayMs?: number;
  /** Optional dependency injection hooks for deterministic unit testing */
  sleep?: (ms: number) => Promise<void>;
  invokeModel?: (
    modelName: string,
    contents: string | Array<string | Part> | GenerateContentRequest,
    generationConfig?: GenerationConfig
  ) => Promise<string>;
  invokeVertexModel?: (
    modelName: string,
    contents: string | Array<string | Part> | GenerateContentRequest,
    generationConfig: GenerationConfig | undefined,
    vertexConfig: VertexConfig
  ) => Promise<string>;
}

export interface GenerateGeminiWithRetryResult {
  text: string;
  modelUsed: string;
  attempts: number;
  fellBack: boolean;
  provider?: "gemini" | "vertex";
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

function computeBackoffDelay(baseDelayMs: number, attemptIndex: number): number {
  const raw = baseDelayMs * Math.pow(2.2, attemptIndex);
  const jitter = 0.8 + Math.random() * 0.4; // +/- 20% jitter
  return Math.round(raw * jitter);
}

let cachedGenAI: GoogleGenerativeAI | null = null;
let cachedApiKey: string | null = null;

function getGenAIClient(): GoogleGenerativeAI {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new GeminiServiceError({
      message: "GEMINI_API_KEY is not configured.",
      userMessage: "Gemini API key is missing on the server.",
      status: 500,
      code: "invalid_key",
      retryable: false,
    });
  }
  if (!cachedGenAI || cachedApiKey !== apiKey) {
    cachedGenAI = new GoogleGenerativeAI(apiKey);
    cachedApiKey = apiKey;
  }
  return cachedGenAI;
}

async function defaultInvokeModel(
  modelName: string,
  contents: string | Array<string | Part> | GenerateContentRequest,
  generationConfig?: GenerationConfig
): Promise<string> {
  const genAI = getGenAIClient();
  const model = genAI.getGenerativeModel({
    model: modelName,
    ...(generationConfig ? { generationConfig } : {}),
  });
  const result = await model.generateContent(contents);
  const response = await result.response;
  return response.text();
}

async function defaultInvokeVertexModel(
  modelName: string,
  contents: string | Array<string | Part> | GenerateContentRequest,
  generationConfig: GenerationConfig | undefined,
  vertexConfig: VertexConfig
): Promise<string> {
  const url = buildVertexGenerateContentUrl(modelName, vertexConfig);
  const body = buildVertexRequestBody(contents, generationConfig);
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const json = (await res.json().catch(() => ({}))) as {
    error?: { code?: number; message?: string; status?: string };
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      finishReason?: string;
    }>;
  };

  if (!res.ok) {
    const errMsg = json.error?.message || `HTTP ${res.status}`;
    throw new Error(`[${res.status} ${res.statusText || "Error"}] ${errMsg}`);
  }

  const candidate = json.candidates?.[0];
  const parts = candidate?.content?.parts || [];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text)
    .join("");

  if (!text) {
    const finishReason = candidate?.finishReason || "unknown";
    if (finishReason === "SAFETY" || finishReason === "RECITATION") {
      throw new Error(`Response blocked due to ${finishReason.toLowerCase()}.`);
    }
    throw new Error(`Vertex AI returned empty text (finishReason=${finishReason}).`);
  }

  return text;
}

function shouldFallbackToVertex(code: GeminiErrorCode): boolean {
  return (
    code === "overloaded" ||
    code === "rate_limited" ||
    code === "model_not_found" ||
    code === "invalid_key"
  );
}

export async function generateGeminiContentWithRetry({
  contents,
  generationConfig,
  kind = "vision",
  models,
  vertexModels,
  vertexConfig: vertexConfigOverride,
  primaryMaxAttempts = 3,
  fallbackMaxAttempts = 2,
  lastFallbackMaxAttempts = 1,
  baseDelayMs = 1000,
  sleep = defaultSleep,
  invokeModel = defaultInvokeModel,
  invokeVertexModel = defaultInvokeVertexModel,
}: GenerateGeminiWithRetryOptions): Promise<GenerateGeminiWithRetryResult> {
  const modelChain =
    Array.isArray(models) && models.length > 0
      ? models
      : resolveGeminiModels(kind);
  const vertexConfig = resolveVertexConfig(vertexConfigOverride);

  let totalAttempts = 0;
  let lastClassified: ClassifiedGeminiError | null = null;
  let lastModelTried = modelChain[0];
  let lastRawError: unknown = null;
  let abortPrimaryChain = false;

  for (let modelIdx = 0; modelIdx < modelChain.length && !abortPrimaryChain; modelIdx++) {
    const modelName = modelChain[modelIdx];
    const isLastModel = modelIdx === modelChain.length - 1;
    const maxAttempts =
      modelIdx === 0
        ? Math.max(1, primaryMaxAttempts)
        : isLastModel && modelChain.length >= 3
          ? Math.max(1, lastFallbackMaxAttempts)
          : Math.max(1, fallbackMaxAttempts);

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      totalAttempts++;
      lastModelTried = modelName;

      try {
        const text = await invokeModel(modelName, contents, generationConfig);
        if (modelIdx > 0 || attempt > 1) {
          console.info(
            `[Gemini] Succeeded using ${modelName} on attempt ${attempt}/${maxAttempts} (total attempts: ${totalAttempts}).`
          );
        }
        return {
          text,
          modelUsed: modelName,
          attempts: totalAttempts,
          fellBack: modelIdx > 0,
        };
      } catch (err: unknown) {
        lastRawError = err;
        const classified = classifyGeminiError(err);
        lastClassified = classified;

        // If Vertex backup is configured and primary hit a daily quota or invalid/missing key, jump straight to Vertex
        if (
          vertexConfig &&
          (classified.code === "invalid_key" ||
            (classified.code === "rate_limited" &&
              isDailyQuotaMessage(classified.rawMessage)))
        ) {
          console.warn(
            `[Gemini] ${modelName} returned ${classified.status} (${classified.code}); switching immediately to Vertex AI backup.`
          );
          abortPrimaryChain = true;
          break;
        }

        // Fail fast on non-retryable client/auth/safety errors
        if (!classified.retryable && !classified.shouldFallbackImmediately) {
          throw new GeminiServiceError({
            message: classified.rawMessage,
            userMessage: classified.userMessage,
            status: classified.status,
            code: classified.code,
            retryable: false,
            model: modelName,
            attempts: totalAttempts,
            cause: err,
          });
        }

        // Skip remaining retries on this model if it's 404 / not found
        if (classified.shouldFallbackImmediately) {
          if (!isLastModel) {
            console.warn(
              `[Gemini] Model ${modelName} returned ${classified.status} (${classified.code}); falling back to ${modelChain[modelIdx + 1]}.`
            );
          }
          break;
        }

        // Retry with exponential backoff + jitter if attempts remain on current model
        if (attempt < maxAttempts) {
          const delayMs = computeBackoffDelay(baseDelayMs, attempt - 1);
          console.warn(
            `[Gemini] ${modelName} returned ${classified.status} (${classified.code}, attempt ${attempt}/${maxAttempts}); retrying in ${delayMs}ms...`
          );
          await sleep(delayMs);
          continue;
        }

        // Exhausted retries on current model -> move to next fallback model if available
        if (!isLastModel) {
          console.warn(
            `[Gemini] ${modelName} exhausted ${maxAttempts} attempts (${classified.status} ${classified.code}); switching to fallback model ${modelChain[modelIdx + 1]}.`
          );
        }
      }
    }
  }

  // Backup provider: Vertex AI Express (only when VERTEX_API_KEY is configured and error is eligible)
  if (
    vertexConfig &&
    lastClassified &&
    shouldFallbackToVertex(lastClassified.code)
  ) {
    const vertexChain =
      Array.isArray(vertexModels) && vertexModels.length > 0
        ? vertexModels
        : resolveVertexModels(kind);

    console.warn(
      `[Gemini] Primary Gemini chain failed (${lastClassified.status} ${lastClassified.code}); falling back to Vertex AI backup (${vertexChain.join(" -> ")}).`
    );

    for (let vIdx = 0; vIdx < vertexChain.length; vIdx++) {
      const modelName = vertexChain[vIdx];
      const isLastVertexModel = vIdx === vertexChain.length - 1;
      const maxAttempts = vIdx === 0 ? 2 : 1;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        totalAttempts++;
        lastModelTried = modelName;

        try {
          const text = await invokeVertexModel(
            modelName,
            contents,
            generationConfig,
            vertexConfig
          );
          console.info(
            `[Vertex Backup] Succeeded using ${modelName} on attempt ${attempt}/${maxAttempts} (total attempts: ${totalAttempts}).`
          );
          return {
            text,
            modelUsed: modelName,
            attempts: totalAttempts,
            fellBack: true,
            provider: "vertex",
          };
        } catch (err: unknown) {
          lastRawError = err;
          const classified = classifyGeminiError(err);
          lastClassified = classified;

          if (!classified.retryable && !classified.shouldFallbackImmediately) {
            throw new GeminiServiceError({
              message: classified.rawMessage,
              userMessage: classified.userMessage,
              status: classified.status,
              code: classified.code,
              retryable: false,
              model: modelName,
              attempts: totalAttempts,
              cause: err,
            });
          }

          if (classified.shouldFallbackImmediately) {
            break;
          }

          if (attempt < maxAttempts) {
            const delayMs = computeBackoffDelay(baseDelayMs, attempt - 1);
            await sleep(delayMs);
            continue;
          }

          if (!isLastVertexModel) {
            console.warn(
              `[Vertex Backup] ${modelName} exhausted attempts (${classified.status} ${classified.code}); trying ${vertexChain[vIdx + 1]}.`
            );
          }
        }
      }
    }
  }

  throw new GeminiServiceError({
    message: lastClassified?.rawMessage || "All Gemini models failed.",
    userMessage:
      lastClassified?.userMessage ||
      "Gemini AI is temporarily unavailable. Please try again in a few seconds.",
    status: lastClassified?.status ?? 503,
    code: lastClassified?.code ?? "overloaded",
    retryable: Boolean(lastClassified?.retryable ?? true),
    model: lastModelTried,
    attempts: totalAttempts,
    cause: lastRawError,
  });
}
