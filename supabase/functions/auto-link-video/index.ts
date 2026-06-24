import { createClient } from 'npm:@supabase/supabase-js@2';
import { generateCandidateSlugs } from './battle-slug.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const supabase = createClient(supabaseUrl, supabaseServiceKey);

Deno.serve(async (req) => {
  try {
    const payload = await req.json();
    const { type, table, record } = payload;
    
    if (table !== 'youtube_videos' || type !== 'INSERT') {
      return new Response(JSON.stringify({ message: "Ignored" }), {
        headers: { "Content-Type": "application/json" },
        status: 200,
      });
    }

    const { id: videoDbId, youtube_title: title, youtube_id: videoId } = record;
    console.log(`[AutoLink] Processing new video insert: ${title} (${videoId})`);

    // Generate candidate slugs for matching
    const { slugs, partIndex, partTitle } = generateCandidateSlugs(title);
    
    // Query battles table for any of these slugs
    const { data: matchedBattles, error: battleError } = await supabase
      .from("battles")
      .select("id, slug, status")
      .in("slug", slugs)
      .limit(1);

    if (battleError) {
      console.error("[AutoLink] Database error finding battle:", battleError.message);
      return new Response(JSON.stringify({ error: "Database query failed" }), { status: 500 });
    }

    if (!matchedBattles || matchedBattles.length === 0) {
      console.log(`[AutoLink] No matching battle found for candidates: ${slugs.join(", ")}`);
      return new Response(JSON.stringify({ message: "No match found" }), { status: 200 });
    }

    const battle = matchedBattles[0];
    console.log(`[AutoLink] Found matching battle! Slug: ${battle.slug}`);

    // Check if slot already exists to prevent duplicate/overwrite
    const { data: existingParts, error: partsError } = await supabase
      .from("battle_youtube_parts")
      .select("youtube_video_id")
      .eq("battle_id", battle.id)
      .eq("part_index", partIndex);

    if (partsError) {
      console.error("[AutoLink] Error checking existing parts:", partsError.message);
      return new Response(JSON.stringify({ error: "Parts check failed" }), { status: 500 });
    }

    if (existingParts && existingParts.length > 0) {
      console.log(`[AutoLink] Battle ${battle.slug} already has a video for part ${partIndex}. Skipping.`);
      return new Response(JSON.stringify({ message: "Slot occupied" }), { status: 200 });
    }

    // Link the video to the battle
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
      return new Response(JSON.stringify({ error: "Failed to link video" }), { status: 500 });
    }

    console.log(`[AutoLink] Successfully linked video ${videoId} to battle ${battle.slug} (Part ${partIndex})`);

    // Change Battle Status to Published
    if (battle.status !== "published") {
      const { error: updateError } = await supabase
        .from("battles")
        .update({ status: "published" })
        .eq("id", battle.id);

      if (updateError) {
        console.error(`[AutoLink] Failed to publish battle ${battle.slug}:`, updateError.message);
      } else {
        console.log(`[AutoLink] Updated battle status to 'published'`);
      }
    }

    return new Response(JSON.stringify({ success: true, linkedTo: battle.slug }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });

  } catch (err) {
    console.error("[AutoLink] Fatal error:", err);
    return new Response(JSON.stringify({ error: err.message }), {
      headers: { "Content-Type": "application/json" },
      status: 500,
    });
  }
});
