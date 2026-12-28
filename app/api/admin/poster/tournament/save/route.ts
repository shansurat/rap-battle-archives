import { NextRequest, NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/admin/auth";
import { PosterServiceValidationError } from "@/lib/admin/poster-parser-service";
import {
  saveBulkTournamentFromPoster,
  type BulkCreateTournamentPosterPayload,
} from "@/lib/admin/tournament-poster-service";
import type { StagedUploadedFilesMap } from "@/lib/admin/poster-storage";

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminUser();
    if (!auth.ok) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
    }

    let body: {
      payload?: BulkCreateTournamentPosterPayload;
      uploadedFiles?: StagedUploadedFilesMap;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
    }

    const payload = body?.payload;
    if (!payload || !payload.tournament || !Array.isArray(payload.battles)) {
      return NextResponse.json({ ok: false, error: "Missing payload data." }, { status: 400 });
    }

    const data = await saveBulkTournamentFromPoster({
      supabase: auth.supabase,
      adminClient: auth.adminClient,
      userId: auth.user.id,
      payload,
      uploadedFiles: body.uploadedFiles,
    });

    return NextResponse.json({ ok: true, data });
  } catch (err: unknown) {
    if (err instanceof PosterServiceValidationError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: err.status });
    }
    const message =
      err instanceof Error ? err.message : "Failed to persist tournament and bracket.";
    console.error("POST /api/admin/poster/tournament/save failed:", err);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
