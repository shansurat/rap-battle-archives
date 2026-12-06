import { NextRequest, NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/admin/auth";
import { cleanupUserTempPaths } from "@/lib/admin/poster-storage";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminUser();
    if (!auth.ok) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
    }

    let body: { paths?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
    }

    const paths = Array.isArray(body?.paths)
      ? body.paths.filter((p): p is string => typeof p === "string")
      : [];

    const result = await cleanupUserTempPaths(auth.adminClient, paths, auth.user.id);
    return NextResponse.json({
      ok: true,
      removedCount: result.removed.length,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to clean up temp uploads.";
    console.error("POST /api/admin/poster/cleanup failed:", err);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
