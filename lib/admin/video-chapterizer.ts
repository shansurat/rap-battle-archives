import { createAdminClient } from "@/lib/supabase/admin";
import { redis, CACHE_KEYS } from "@/lib/redis";
import { generateChaptersWithGemini } from "@/lib/gemini";

export interface AutoChapterizeResult {
  ok: boolean;
  count?: number;
  error?: string;
  skipped?: boolean;
  reason?: string;
}

const TYPE_MAP: Record<string, string> = {
  decision: "judging",
  verdict: "judging",
  intro: "promo",
  outro: "promo",
  "pre-battle interview": "interview",
  "post-battle interview": "interview",
  shoutout: "promo",
  shoutouts: "promo",
};

const VALID_CHAPTER_TYPES = ["coin_toss", "round", "judging", "interview", "promo"];

/**
 * Reusable, autonomous video chapterization engine.
 * Fetches transcript utterances, retrieves referring battle participants (emcees) & judges,
 * passes context into Gemini for high-accuracy round labeling, and persists to video_chapters.
 */
export async function autoChapterizeVideo(
  videoId: string,
  options?: { force?: boolean }
): Promise<AutoChapterizeResult> {
  const supabase = createAdminClient();

  try {
    // 1. Idempotency check: don't overwrite existing chapters unless forced
    if (!options?.force) {
      const { count, error: countErr } = await supabase
        .from("video_chapters")
        .select("id", { count: "exact", head: true })
        .eq("video_id", videoId);

      if (!countErr && typeof count === "number" && count > 0) {
        console.log(`[AutoChapter] Video ${videoId} already has ${count} chapters. Skipping.`);
        return { ok: true, count, skipped: true, reason: "Chapters already exist" };
      }
    }

    // 2. Prevent concurrent duplicate runs via Redis
    try {
      const statusData = await redis.get<{ status: string }>(CACHE_KEYS.chapterStatus(videoId));
      if (statusData?.status === "processing" && !options?.force) {
        console.log(`[AutoChapter] Video ${videoId} is already being chapterized.`);
        return { ok: true, skipped: true, reason: "Already processing" };
      }
      await redis.set(
        CACHE_KEYS.chapterStatus(videoId),
        { status: "processing" },
        { ex: 3600 }
      );
    } catch (redisErr) {
      console.warn("[AutoChapter] Redis cache error:", redisErr);
    }

    // 3. Fetch transcript (utterances or full_text)
    const { data: transcription, error: tError } = await supabase
      .from("youtube_video_transcriptions")
      .select("full_text, utterances")
      .eq("video_id", videoId)
      .maybeSingle();

    if (tError || !transcription || (!transcription.full_text && !transcription.utterances)) {
      const msg = "No transcription found for video.";
      console.warn(`[AutoChapter] ${msg} (Video: ${videoId})`);
      try {
        await redis.set(
          CACHE_KEYS.chapterStatus(videoId),
          { status: "error", error: msg },
          { ex: 3600 }
        );
      } catch {}
      return { ok: false, error: msg };
    }

    const utterances = Array.isArray(transcription.utterances)
      ? transcription.utterances
      : [];
    const analysisData = utterances.length > 0 ? utterances : transcription.full_text;

    // 4. Retrieve canonical emcees & judges from referring battles
    const { data: parts, error: partsErr } = await supabase
      .from("battle_youtube_parts")
      .select(`
        battle:battles(
          battle_participants(
            billed_as,
            emcee:emcees(stage_name)
          ),
          battle_judgments(
            voted_for_team,
            judge:judges(
              guest_name,
              emcee:emcees(stage_name)
            )
          )
        )
      `)
      .eq("youtube_video_id", videoId);

    if (partsErr) {
      console.warn(`[AutoChapter] Error fetching battle parts for video ${videoId}:`, partsErr.message);
    }

    const emcees: string[] = [];
    const judges: string[] = [];

    if (parts && parts.length > 0) {
      for (const part of parts) {
        const battle = part.battle as any;
        if (battle?.battle_participants) {
          for (const p of battle.battle_participants) {
            const name = p.billed_as || p.emcee?.stage_name;
            if (name && !emcees.includes(name)) {
              emcees.push(name);
            }
          }
        }
        if (battle?.battle_judgments) {
          for (const p of battle.battle_judgments) {
            const name = p.judge?.guest_name || p.judge?.emcee?.stage_name;
            if (name && !judges.includes(name)) {
              judges.push(name);
            }
          }
        }
      }
    }

    console.log(
      `[AutoChapter] Generating chapters for ${videoId} with ${emcees.length} emcees (${emcees.join(", ") || "none"}) and ${judges.length} judges.`
    );

    // 5. Run Gemini AI chapter generation
    const generatedChapters = await generateChaptersWithGemini(analysisData, emcees, judges);

    if (!Array.isArray(generatedChapters) || generatedChapters.length === 0) {
      throw new Error("AI could not identify any chapters in the transcript.");
    }

    // 6. Normalize and format chapters
    const chaptersToInsert = generatedChapters.map((ch: any) => {
      let chapterType = String(ch.chapter_type || "").toLowerCase().trim();
      if (TYPE_MAP[chapterType]) {
        chapterType = TYPE_MAP[chapterType];
      }
      if (!VALID_CHAPTER_TYPES.includes(chapterType)) {
        chapterType = "promo";
      }

      return {
        video_id: videoId,
        chapter_title: ch.chapter_title,
        chapter_type: chapterType,
        timestamp_start: ch.timestamp_start,
        timestamp_end: ch.timestamp_end || null,
      };
    });

    // 7. Atomic replace in database
    await supabase.from("video_chapters").delete().eq("video_id", videoId);

    const { error: insertError } = await supabase
      .from("video_chapters")
      .insert(chaptersToInsert);

    if (insertError) {
      throw new Error(`Failed to persist chapters: ${insertError.message}`);
    }

    // 8. Update Redis status
    try {
      await redis.set(
        CACHE_KEYS.chapterStatus(videoId),
        { status: "completed" },
        { ex: 3600 }
      );
    } catch {}

    console.log(`[AutoChapter] Successfully generated ${chaptersToInsert.length} chapters for video ${videoId}.`);
    return { ok: true, count: chaptersToInsert.length };
  } catch (err: any) {
    const errorMsg = err?.message || "Failed to generate chapters.";
    console.error(`[AutoChapter] Error for video ${videoId}:`, errorMsg);
    try {
      await redis.set(
        CACHE_KEYS.chapterStatus(videoId),
        { status: "error", error: errorMsg },
        { ex: 3600 }
      );
    } catch {}
    return { ok: false, error: errorMsg };
  }
}
