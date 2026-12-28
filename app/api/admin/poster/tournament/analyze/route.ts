import { NextRequest, NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/admin/auth";
import { GeminiServiceError } from "@/lib/ai/gemini-client";
import { analyzeTournamentPosterBuffer } from "@/lib/admin/tournament-poster-service";
import {
  MAX_POSTER_UPLOAD_BYTES,
  POSTER_STORAGE_BUCKET,
  isValidUserTempPath,
} from "@/lib/admin/poster-storage";

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminUser();
    if (!auth.ok) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
    }

    let body: { storagePath?: string; mimeType?: string };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
    }

    const storagePath = String(body?.storagePath || "").trim();
    if (!isValidUserTempPath(storagePath, auth.user.id)) {
      return NextResponse.json(
        { ok: false, error: "Invalid or unauthorized poster storage path." },
        { status: 400 }
      );
    }

    const { data: downloadedBlob, error: downloadError } = await auth.adminClient.storage
      .from(POSTER_STORAGE_BUCKET)
      .download(storagePath);

    if (downloadError || !downloadedBlob) {
      return NextResponse.json(
        {
          ok: false,
          error:
            downloadError?.message || "Staged tournament poster image could not be found in storage.",
        },
        { status: 404 }
      );
    }

    const buffer = Buffer.from(await downloadedBlob.arrayBuffer());
    if (buffer.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Uploaded tournament poster image file is empty." },
        { status: 400 }
      );
    }
    if (buffer.length > MAX_POSTER_UPLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Uploaded tournament poster image exceeds size limit." },
        { status: 400 }
      );
    }

    const rawMimeType = String(body?.mimeType || downloadedBlob.type || "image/webp").trim();
    const mimeType = rawMimeType.startsWith("image/") ? rawMimeType : "image/webp";

    const data = await analyzeTournamentPosterBuffer({
      supabase: auth.supabase,
      buffer,
      mimeType,
    });

    return NextResponse.json({ ok: true, data });
  } catch (err: unknown) {
    if (err instanceof GeminiServiceError) {
      console.error(
        `POST /api/admin/poster/tournament/analyze Gemini error (${err.status} ${err.code}, attempts=${err.attempts}):`,
        err.message
      );
      return NextResponse.json(
        { ok: false, error: err.userMessage, retryable: err.retryable },
        { status: err.status }
      );
    }
    const message =
      err instanceof Error ? err.message : "Failed to analyze tournament poster.";
    console.error("POST /api/admin/poster/tournament/analyze failed:", err);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
