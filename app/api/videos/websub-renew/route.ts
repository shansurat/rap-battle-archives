import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { renewAllActiveWebSubSubscriptions } from "@/lib/youtube-websub";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const supabaseServer = await createClient();
    const {
      data: { user },
    } = await supabaseServer.auth.getUser();

    if (!user) {
      const authHeader = request.headers.get("authorization");
      const cronSecret = process.env.CRON_SECRET;
      if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
        return new NextResponse("Unauthorized", { status: 401 });
      }
    }

    const summary = await renewAllActiveWebSubSubscriptions();

    console.log(
      `[WebSub Renew] Renewed ${summary.succeeded}/${summary.total} channels (callback: ${summary.callbackUrl})`
    );

    if (summary.total > 0 && summary.succeeded === 0) {
      return NextResponse.json(
        {
          message: "All WebSub subscription renewals failed",
          ...summary,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      message: "WebSub renewal completed",
      ...summary,
    });
  } catch (error: any) {
    console.error("[WebSub Renew] API Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to renew WebSub subscriptions." },
      { status: 500 }
    );
  }
}
