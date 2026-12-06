import type { createAdminClient } from "@/lib/supabase/admin";

export const POSTER_STORAGE_BUCKET = "images";
export const TEMP_POSTER_PREFIX = "temp/poster-parser";
export const MAX_POSTER_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

export interface UploadedTempFile {
  storagePath: string;
  contentType: string;
  sizeBytes: number;
  fileName: string;
}

export interface StagedUploadedFilesMap {
  poster?: UploadedTempFile | null;
  logo?: UploadedTempFile | null;
  battleCovers?: Record<string, UploadedTempFile>;
  battlePosters?: Record<string, UploadedTempFile>;
}

export interface SignedUploadFileRequest {
  key: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
}

const SAFE_IMAGE_EXTENSIONS = new Set(["webp", "png", "jpg", "jpeg", "gif", "avif"]);
const SAFE_TEMP_RELATIVE_PATH_RE = /^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/;

const MIME_TO_EXT: Record<string, string> = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/gif": "gif",
  "image/avif": "avif",
};

/**
 * Sanitizes a single path segment (never keeps slashes or traversal characters).
 */
export function sanitizeStorageSegment(value: string, fallback = "file"): string {
  const cleaned = String(value || "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}

/**
 * Resolves a safe lowercase image file extension from filename or MIME type.
 */
export function getSafeImageExtension(filename: string, contentType?: string): string {
  const rawExt = String(filename || "").split(".").pop()?.toLowerCase().trim() || "";
  if (SAFE_IMAGE_EXTENSIONS.has(rawExt)) {
    return rawExt;
  }
  const normalizedMime = String(contentType || "").toLowerCase().split(";")[0].trim();
  return MIME_TO_EXT[normalizedMime] || "webp";
}

/**
 * Builds a deterministic user-scoped temp Storage object path inside the `images` bucket.
 */
export function buildUserTempStoragePath(
  userId: string,
  sessionId: string,
  key: string,
  filename: string,
  contentType?: string
): string {
  const safeUserId = sanitizeStorageSegment(userId, "user");
  const safeSession = sanitizeStorageSegment(sessionId, "session");
  const safeKey = sanitizeStorageSegment(key, "asset");
  const rawStem = String(filename || "").replace(/\.[^/.]+$/, "");
  const safeStem = sanitizeStorageSegment(rawStem, "image").slice(0, 80);
  const ext = getSafeImageExtension(filename, contentType);
  return `${TEMP_POSTER_PREFIX}/${safeUserId}/${safeSession}/${safeKey}-${safeStem}.${ext}`;
}

/**
 * Validates that a Storage path belongs strictly to the requesting user's temp poster prefix.
 */
export function isValidUserTempPath(storagePath: string, userId: string): boolean {
  if (typeof storagePath !== "string" || typeof userId !== "string") {
    return false;
  }
  const safeUserId = sanitizeStorageSegment(userId, "");
  if (!safeUserId) return false;
  if (
    !storagePath ||
    storagePath.trim() !== storagePath ||
    storagePath.includes("..") ||
    storagePath.includes("\\") ||
    storagePath.includes("\0") ||
    storagePath.includes("//")
  ) {
    return false;
  }

  const requiredPrefix = `${TEMP_POSTER_PREFIX}/${safeUserId}/`;
  if (!storagePath.startsWith(requiredPrefix)) {
    return false;
  }

  const relative = storagePath.slice(requiredPrefix.length);
  return relative.length > 0 && SAFE_TEMP_RELATIVE_PATH_RE.test(relative);
}

/**
 * Validates a signed upload request item before issuing a Supabase Storage upload URL.
 */
export function validateSignedUploadRequestItem(
  item: Partial<SignedUploadFileRequest>
): { ok: true; item: SignedUploadFileRequest } | { ok: false; error: string } {
  const key = String(item.key || "").trim();
  const filename = String(item.filename || "").trim();
  const contentType = String(item.contentType || "").toLowerCase().split(";")[0].trim();
  const sizeBytes = Number(item.sizeBytes);

  if (!key) {
    return { ok: false, error: "Upload item key is required." };
  }
  if (!filename) {
    return { ok: false, error: `Filename is required for "${key}".` };
  }
  if (!contentType.startsWith("image/")) {
    return { ok: false, error: `Unsupported content type "${contentType || "unknown"}" for "${key}".` };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: `Invalid file size for "${key}".` };
  }
  if (sizeBytes > MAX_POSTER_UPLOAD_BYTES) {
    return {
      ok: false,
      error: `Image "${filename}" exceeds the ${Math.round(MAX_POSTER_UPLOAD_BYTES / (1024 * 1024))} MB upload limit.`,
    };
  }

  return {
    ok: true,
    item: { key, filename, contentType, sizeBytes },
  };
}

function isStorageAlreadyExistsError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("already exists") ||
    lower.includes("duplicate") ||
    lower.includes("409") ||
    lower.includes("resource_already_exists")
  );
}

/**
 * Moves a Storage object to a canonical destination path, replacing an existing file at destination if needed.
 * Note: Supabase Storage `move()` has no `upsert` option, so destination collisions are removed then retried.
 */
export async function moveStorageObjectWithUpsert(
  adminClient: Pick<AdminSupabaseClient, "storage">,
  fromPath: string,
  toPath: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const bucket = adminClient.storage.from(POSTER_STORAGE_BUCKET);
  const { error: initialError } = await bucket.move(fromPath, toPath);

  if (!initialError) {
    return { ok: true };
  }

  const errMsg = initialError.message || "Failed to move storage object.";
  if (!isStorageAlreadyExistsError(errMsg)) {
    return { ok: false, error: errMsg };
  }

  const { error: removeErr } = await bucket.remove([toPath]);
  if (removeErr) {
    return {
      ok: false,
      error: removeErr.message || "Failed to replace existing storage object.",
    };
  }

  const { error: retryError } = await bucket.move(fromPath, toPath);
  if (retryError) {
    return {
      ok: false,
      error: retryError.message || "Failed to move storage object after replacement.",
    };
  }

  return { ok: true };
}

/**
 * Best-effort cleanup of temp objects scoped strictly to the requesting user's temp directory.
 */
export async function cleanupUserTempPaths(
  adminClient: Pick<AdminSupabaseClient, "storage">,
  paths: string[],
  userId: string
): Promise<{ removed: string[]; skipped: string[]; error?: string }> {
  const uniquePaths = Array.from(new Set(paths.filter((p) => typeof p === "string" && p.length > 0)));
  const valid: string[] = [];
  const skipped: string[] = [];

  for (const path of uniquePaths) {
    if (isValidUserTempPath(path, userId)) {
      valid.push(path);
    } else {
      skipped.push(path);
    }
  }

  if (valid.length === 0) {
    return { removed: [], skipped };
  }

  const { error } = await adminClient.storage.from(POSTER_STORAGE_BUCKET).remove(valid);
  if (error) {
    return { removed: [], skipped, error: error.message };
  }

  return { removed: valid, skipped };
}

/**
 * Collects all temp Storage paths referenced inside a StagedUploadedFilesMap.
 */
export function collectUploadedTempPaths(uploadedFiles?: StagedUploadedFilesMap | null): string[] {
  if (!uploadedFiles) return [];
  const paths: string[] = [];

  if (uploadedFiles.poster?.storagePath) {
    paths.push(uploadedFiles.poster.storagePath);
  }
  if (uploadedFiles.logo?.storagePath) {
    paths.push(uploadedFiles.logo.storagePath);
  }
  if (uploadedFiles.battleCovers) {
    for (const file of Object.values(uploadedFiles.battleCovers)) {
      if (file?.storagePath) paths.push(file.storagePath);
    }
  }
  if (uploadedFiles.battlePosters) {
    for (const file of Object.values(uploadedFiles.battlePosters)) {
      if (file?.storagePath) paths.push(file.storagePath);
    }
  }

  return Array.from(new Set(paths));
}
