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
    lower.includes("permission_denied")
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
}

export interface GenerateGeminiWithRetryResult {
  text: string;
  modelUsed: string;
  attempts: number;
  fellBack: boolean;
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

export async function generateGeminiContentWithRetry({
  contents,
  generationConfig,
  kind = "vision",
  models,
  primaryMaxAttempts = 3,
  fallbackMaxAttempts = 2,
  lastFallbackMaxAttempts = 1,
  baseDelayMs = 1000,
  sleep = defaultSleep,
  invokeModel = defaultInvokeModel,
}: GenerateGeminiWithRetryOptions): Promise<GenerateGeminiWithRetryResult> {
  const modelChain =
    Array.isArray(models) && models.length > 0
      ? models
      : resolveGeminiModels(kind);

  let totalAttempts = 0;
  let lastClassified: ClassifiedGeminiError | null = null;
  let lastModelTried = modelChain[0];
  let lastRawError: unknown = null;

  for (let modelIdx = 0; modelIdx < modelChain.length; modelIdx++) {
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
