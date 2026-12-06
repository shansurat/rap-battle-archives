import { NextRequest, NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/admin/auth";
import {
  POSTER_STORAGE_BUCKET,
  SignedUploadFileRequest,
  buildUserTempStoragePath,
  sanitizeStorageSegment,
  validateSignedUploadRequestItem,
} from "@/lib/admin/poster-storage";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminUser();
    if (!auth.ok) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
    }

    let body: { files?: Array<Partial<SignedUploadFileRequest>>; sessionId?: string };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
    }

    const rawFiles = Array.isArray(body?.files) ? body.files : [];
    if (rawFiles.length === 0) {
      return NextResponse.json(
        { ok: false, error: "At least one file descriptor is required." },
        { status: 400 }
      );
    }
    if (rawFiles.length > 100) {
      return NextResponse.json(
        { ok: false, error: "Too many files requested in a single upload batch." },
        { status: 400 }
      );
    }

    const validatedFiles: SignedUploadFileRequest[] = [];
    for (const rawItem of rawFiles) {
      const checked = validateSignedUploadRequestItem(rawItem || {});
      if (!checked.ok) {
        return NextResponse.json({ ok: false, error: checked.error }, { status: 400 });
      }
      validatedFiles.push(checked.item);
    }

    const sessionId = sanitizeStorageSegment(
      body.sessionId || crypto.randomUUID(),
      crypto.randomUUID()
    );

    const bucket = auth.adminClient.storage.from(POSTER_STORAGE_BUCKET);
    const uploads = await Promise.all(
      validatedFiles.map(async (item) => {
        const tempPath = buildUserTempStoragePath(
          auth.user.id,
          sessionId,
          item.key,
          item.filename,
          item.contentType
        );
        const { data, error } = await bucket.createSignedUploadUrl(tempPath, {
          upsert: true,
        });
        if (error || !data) {
          throw new Error(
            error?.message || `Failed to create signed upload URL for "${item.key}".`
          );
        }
        return {
          key: item.key,
          path: data.path,
          token: data.token,
          signedUrl: data.signedUrl,
        };
      })
    );

    return NextResponse.json({
      ok: true,
      sessionId,
      uploads,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate upload URLs.";
    console.error("POST /api/admin/poster/upload-url failed:", err);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
