import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateCandidateSlugs } from "@/lib/utils/battle-slug";

export async function POST(request: Request) {
  try {
    // 1. Verify Secret
    const authHeader = request.headers.get("Authorization");
    const expectedSecret = process.env.CRON_SECRET;
    
    // Accept either Bearer token matching CRON_SECRET or an explicit WEBHOOK_SECRET
    const webhookSecret = process.env.WEBHOOK_SECRET || expectedSecret;
    if (authHeader !== `Bearer ${webhookSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Parse Webhook Payload
    const body = await request.json();
    const record = body.record; // Supabase Webhook payload format

    if (!record || !record.id || !record.youtube_title) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const { id: videoDbId, youtube_title: title, youtube_id: videoId } = record;
    console.log(`[AutoLink] Processing new video insert: ${title} (${videoId})`);

    const supabase = createAdminClient();

    // 3. Generate candidate slugs for matching
    const { slugs, partIndex, partTitle } = generateCandidateSlugs(title);
    
    // 4. Query battles table for any of these slugs
    const { data: matchedBattles, error: battleError } = await supabase
      .from("battles")
      .select("id, slug, status")
      .in("slug", slugs)
      .limit(1);

    if (battleError) {
      console.error("[AutoLink] Database error finding battle:", battleError.message);
      return NextResponse.json({ error: "Database query failed" }, { status: 500 });
    }

    if (!matchedBattles || matchedBattles.length === 0) {
      console.log(`[AutoLink] No matching battle found for candidates: ${slugs.join(", ")}`);
      return NextResponse.json({ message: "No match found" }, { status: 200 });
    }

    const battle = matchedBattles[0];
    console.log(`[AutoLink] Found matching battle! Slug: ${battle.slug}`);

    // 5. Check if slot already exists to prevent duplicate/overwrite
    const { data: existingParts, error: partsError } = await supabase
      .from("battle_youtube_parts")
      .select("youtube_video_id")
      .eq("battle_id", battle.id)
      .eq("part_index", partIndex);

    if (partsError) {
      console.error("[AutoLink] Error checking existing parts:", partsError.message);
      return NextResponse.json({ error: "Parts check failed" }, { status: 500 });
    }

    if (existingParts && existingParts.length > 0) {
      console.log(`[AutoLink] Battle ${battle.slug} already has a video for part ${partIndex}. Skipping.`);
      return NextResponse.json({ message: "Slot occupied" }, { status: 200 });
    }

    // 6. Link the video to the battle
    const { error: insertError } = await supabase
      .from("battle_youtube_parts")
      .insert([
        {
          battle_id: battle.id,
          youtube_video_id: videoDbId,
          part_index: partIndex,
          part_label: partTitle,
        }
      ]);

    if (insertError) {
      console.error("[AutoLink] Error linking video:", insertError.message);
      return NextResponse.json({ error: "Failed to link video" }, { status: 500 });
    }

    console.log(`[AutoLink] Successfully linked video ${videoId} to battle ${battle.slug} (Part ${partIndex})`);

    // 7. Change Battle Status to Published
    if (battle.status !== "published") {
      const { error: updateError } = await supabase
        .from("battles")
        .update({ status: "published" })
        .eq("id", battle.id);

      if (updateError) {
        console.error(`[AutoLink] Failed to publish battle ${battle.slug}:`, updateError.message);
        // Continue, as the link was successful
      } else {
        console.log(`[AutoLink] Updated battle status to 'published'`);
      }
    }

    return NextResponse.json({ success: true, linkedTo: battle.slug }, { status: 200 });

  } catch (err: any) {
    console.error("[AutoLink] Fatal error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
