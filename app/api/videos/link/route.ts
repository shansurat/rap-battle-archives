import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    // 1. Auth Check (Same as sync API)
    const supabaseServer = await createClient();
    const { data: { session } } = await supabaseServer.auth.getSession();
    
    if (!session) {
      const authHeader = request.headers.get("authorization");
      const cronSecret = process.env.CRON_SECRET;
      if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
        return new NextResponse("Unauthorized", { status: 401 });
      }
    }

    const body = await request.json().catch(() => ({}));
    const { videoId, battleId } = body;

    if (!videoId || !battleId) {
      return NextResponse.json({ error: "Missing videoId or battleId" }, { status: 400 });
    }

    const supabase = createAdminClient();

    // 2. Validate Battle Exists
    const { data: battle, error: battleError } = await supabase
      .from("battles")
      .select("id")
      .eq("id", battleId)
      .single();

    if (battleError || !battle) {
      return NextResponse.json({ error: "Battle not found" }, { status: 404 });
    }

    // 3. Check if battle already has videos linked
    const { data: existingParts, error: existingPartsError } = await supabase
      .from("battle_youtube_parts")
      .select("id")
      .eq("battle_id", battleId)
      .limit(1);

    if (existingPartsError) {
      return NextResponse.json({ error: existingPartsError.message }, { status: 500 });
    }

    if (existingParts && existingParts.length > 0) {
      return NextResponse.json(
        { error: "This battle already has a video linked to it." },
        { status: 409 } // Conflict
      );
    }

    // 4. Validate Video Exists
    const { data: video, error: videoError } = await supabase
      .from("youtube_videos")
      .select("id")
      .eq("id", videoId)
      .single();

    if (videoError || !video) {
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }

    // 5. Insert Link
    const payload = {
      battle_id: battleId,
      youtube_video_id: videoId,
      part_index: 1, // Strict requirement: linking only if no existing video
    };

    const { data: insertedPart, error: insertError } = await supabase
      .from("battle_youtube_parts")
      .insert([payload])
      .select()
      .single();

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    return NextResponse.json({
      message: "Video linked successfully",
      part: insertedPart
    });

  } catch (error: any) {
    console.error("Link API Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
