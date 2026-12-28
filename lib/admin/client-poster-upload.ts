"use client";

import { createClient } from "@/lib/supabase/client";
import {
  POSTER_STORAGE_BUCKET,
  type StagedUploadedFilesMap,
  type UploadedTempFile,
} from "@/lib/admin/poster-storage";
import type {
  AnalyzePosterResult,
  BulkCreateEventPosterPayload,
  BulkCreateEventPosterResult,
} from "@/lib/admin/poster-parser-service";
import type {
  AnalyzeTournamentPosterResult,
  BulkCreateTournamentPosterPayload,
  BulkCreateTournamentPosterResult,
} from "@/lib/admin/tournament-poster-service";

interface SignedUploadUrlItem {
  key: string;
  path: string;
  token: string;
  signedUrl: string;
}

interface UploadUrlApiResponse {
  sessionId: string;
  uploads: SignedUploadUrlItem[];
}

async function parseApiResponse<T>(
  res: Response
): Promise<{ ok: true; body: T } | { ok: false; error: string }> {
  const rawText = await res.text();
  let parsed: any = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    return {
      ok: false,
      error:
        (parsed && typeof parsed.error === "string" && parsed.error) ||
        `Request failed with status ${res.status}`,
    };
  }

  if (!parsed || parsed.ok === false) {
    return {
      ok: false,
      error:
        (parsed && typeof parsed.error === "string" && parsed.error) ||
        "Unexpected server response.",
    };
  }

  return { ok: true, body: parsed as T };
}

/**
 * Fires best-effort cleanup of temp objects uploaded in the current browser session.
 */
export async function cleanupStagedTempPaths(
  paths: string[],
  options?: { keepalive?: boolean }
): Promise<void> {
  const uniquePaths = Array.from(new Set(paths.filter((p) => typeof p === "string" && p.length > 0)));
  if (uniquePaths.length === 0) return;

  try {
    await fetch("/api/admin/poster/cleanup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paths: uniquePaths }),
      keepalive: Boolean(options?.keepalive),
    });
  } catch {
    // Non-fatal cleanup failure; temp files remain isolated under temp/poster-parser/
  }
}

/**
 * Requests signed upload URLs from the server and uploads files directly from browser to Supabase Storage.
 * Bypasses Next.js Server Actions and Vercel/Cloudflare payload limits.
 */
export async function uploadStagedImagesToTemp(
  items: Array<{ key: string; file: File }>,
  options?: { sessionId?: string; concurrency?: number }
): Promise<Record<string, UploadedTempFile>> {
  if (items.length === 0) return {};

  const signRes = await fetch("/api/admin/poster/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: options?.sessionId,
      files: items.map(({ key, file }) => ({
        key,
        filename: file.name || `${key}.webp`,
        contentType: file.type || "image/webp",
        sizeBytes: file.size,
      })),
    }),
  });

  const parsedSign = await parseApiResponse<UploadUrlApiResponse & { ok: true }>(signRes);
  if (!parsedSign.ok) {
    throw new Error(parsedSign.error);
  }

  const uploadsByKey = new Map<string, SignedUploadUrlItem>();
  for (const u of parsedSign.body.uploads) {
    uploadsByKey.set(u.key, u);
  }

  const supabase = createClient();
  const bucket = supabase.storage.from(POSTER_STORAGE_BUCKET);
  const concurrency = Math.max(1, options?.concurrency ?? 4);
  const results: Record<string, UploadedTempFile> = {};
  const uploadedPaths: string[] = [];

  try {
    for (let i = 0; i < items.length; i += concurrency) {
      const batch = items.slice(i, i + concurrency);
      await Promise.all(
        batch.map(async ({ key, file }) => {
          const target = uploadsByKey.get(key);
          if (!target) {
            throw new Error(`Missing signed upload URL for "${key}".`);
          }

          const contentType = file.type || "image/webp";
          const { error: uploadErr } = await bucket.uploadToSignedUrl(
            target.path,
            target.token,
            file,
            {
              contentType,
              cacheControl: "3600",
            }
          );

          if (uploadErr) {
            throw new Error(uploadErr.message || `Failed to upload "${file.name || key}".`);
          }

          uploadedPaths.push(target.path);
          results[key] = {
            storagePath: target.path,
            contentType,
            sizeBytes: file.size,
            fileName: file.name || `${key}.webp`,
          };
        })
      );
    }
    return results;
  } catch (err) {
    if (uploadedPaths.length > 0) {
      void cleanupStagedTempPaths(uploadedPaths);
    }
    throw err;
  }
}

export async function analyzeUploadedPoster(params: {
  storagePath: string;
  mimeType: string;
}): Promise<AnalyzePosterResult> {
  const res = await fetch("/api/admin/poster/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const parsed = await parseApiResponse<{ ok: true; data: AnalyzePosterResult }>(res);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.body.data;
}

export async function saveBulkPosterPayload(params: {
  payload: BulkCreateEventPosterPayload;
  uploadedFiles: StagedUploadedFilesMap;
}): Promise<BulkCreateEventPosterResult> {
  const res = await fetch("/api/admin/poster/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const parsed = await parseApiResponse<{ ok: true; data: BulkCreateEventPosterResult }>(res);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.body.data;
}

export async function analyzeUploadedTournamentPoster(params: {
  storagePath: string;
  mimeType: string;
}): Promise<AnalyzeTournamentPosterResult> {
  const res = await fetch("/api/admin/poster/tournament/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const parsed = await parseApiResponse<{
    ok: true;
    data: AnalyzeTournamentPosterResult;
  }>(res);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.body.data;
}

export async function saveBulkTournamentPosterPayload(params: {
  payload: BulkCreateTournamentPosterPayload;
  uploadedFiles: StagedUploadedFilesMap;
}): Promise<BulkCreateTournamentPosterResult> {
  const res = await fetch("/api/admin/poster/tournament/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const parsed = await parseApiResponse<{
    ok: true;
    data: BulkCreateTournamentPosterResult;
  }>(res);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.body.data;
}
