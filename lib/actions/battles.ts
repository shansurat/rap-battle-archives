"use server";

import { randomUUID } from "crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { battleSelectQuery, mapBattleRow } from "@/lib/admin/mappers";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUUID(value: string | null | undefined): boolean {
  return typeof value === "string" && UUID_REGEX.test(value);
}

type BattleActionResult =
  | { ok: true; id?: string; data?: any }
  | { ok: false; error: string };

function validateStatus(status: string) {
  return new Set(["published", "unlisted", "draft"]).has(status);
}

function sanitizeForStorageFileName(value: string) {
  return value
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function posterMetadataFromForm(formData: FormData) {
  return {
    alt_text: String(formData.get("poster_alt_text") || "").trim(),
    caption: String(formData.get("poster_caption") || "").trim(),
    credit: String(formData.get("poster_credit") || "").trim(),
    source_url: String(formData.get("poster_source_url") || "").trim(),
  };
}

function coverImageMetadataFromForm(formData: FormData) {
  return {
    alt_text: String(formData.get("cover_image_alt_text") || "").trim(),
    caption: String(formData.get("cover_image_caption") || "").trim(),
    credit: String(formData.get("cover_image_credit") || "").trim(),
    source_url: String(formData.get("cover_image_source_url") || "").trim(),
  };
}

interface FormPosterItem {
  id?: string;
  image_id?: string;
  file_key?: string;
  is_main: boolean;
  sort_order: number;
  alt_text: string;
  caption: string;
  credit: string;
  source_url: string;
  is_removed?: boolean;
}

function parsePosters(formData: FormData): FormPosterItem[] {
  try {
    const raw = JSON.parse(String(formData.get("posters_json") || "[]"));
    if (!Array.isArray(raw)) return [];
    return raw.map((p: any, idx: number) => ({
      id: p.id ? String(p.id) : undefined,
      image_id: p.image_id ? String(p.image_id) : undefined,
      file_key: p.file_key || `poster_file_${idx}`,
      is_main: Boolean(p.is_main),
      sort_order: typeof p.sort_order === "number" ? p.sort_order : idx,
      alt_text: String(p.alt_text || "").trim(),
      caption: String(p.caption || "").trim(),
      credit: String(p.credit || "").trim(),
      source_url: String(p.source_url || "").trim(),
      is_removed: Boolean(p.is_removed),
    }));
  } catch {
    return [];
  }
}

async function handleBattlePosters(
  supabase: any,
  battleId: string,
  battleSlug: string,
  battleName: string | null,
  formData: FormData
): Promise<{ mainPosterImageId: string | null; error?: string }> {
  let posters = parsePosters(formData);

  // Backward compatibility: If posters_json is empty, check legacy single poster upload
  const legacyPosterFile = formData.get("poster_image") as File | null;
  const legacyRemovePoster = formData.get("remove_poster") === "true";
  const legacyPosterMetadata = posterMetadataFromForm(formData);

  if (posters.length === 0) {
    if (legacyRemovePoster) {
      await supabase.from("battle_posters").delete().eq("battle_id", battleId);
      return { mainPosterImageId: null };
    } else if (legacyPosterFile && legacyPosterFile.size > 0) {
      posters = [{
        file_key: "poster_image",
        is_main: true,
        sort_order: 0,
        alt_text: legacyPosterMetadata.alt_text,
        caption: legacyPosterMetadata.caption,
        credit: legacyPosterMetadata.credit,
        source_url: legacyPosterMetadata.source_url,
      }];
    }
  }

  const activePosters = posters.filter(p => !p.is_removed);
  const removedPosters = posters.filter(p => p.is_removed && p.image_id);

  // Clean up removed posters from images table and storage
  if (removedPosters.length > 0) {
    for (const rem of removedPosters) {
      const { data: oldImg } = await supabase
        .from("images")
        .select("storage_path")
        .eq("id", rem.image_id!)
        .single();
      if (oldImg?.storage_path) {
        await supabase.storage.from("images").remove([oldImg.storage_path]);
      }
      await supabase.from("images").delete().eq("id", rem.image_id!);
    }
  }

  if (activePosters.length === 0) {
    await supabase.from("battle_posters").delete().eq("battle_id", battleId);
    return { mainPosterImageId: null };
  }

  // Ensure at least one poster is marked is_main
  if (!activePosters.some(p => p.is_main)) {
    activePosters[0].is_main = true;
  }

  const baseFileName = sanitizeForStorageFileName(battleName || battleSlug) || battleId;

  // Process all active posters
  const processedPosters: Array<{ image_id: string; is_main: boolean; sort_order: number }> = [];

  for (let idx = 0; idx < activePosters.length; idx++) {
    const poster = activePosters[idx];
    const file = (poster.file_key ? formData.get(poster.file_key) : null) as File | null;

    if (file && file.size > 0) {
      if (!poster.credit || !poster.source_url) {
        return { mainPosterImageId: null, error: `Poster credit and source URL are required for poster #${idx + 1}.` };
      }

      const fileExt = file.name.split(".").pop()?.toLowerCase() || "webp";
      const uniqueSuffix = Math.random().toString(36).substring(2, 8);
      const filePath = `battles/${battleId}/posters/${uniqueSuffix}-${baseFileName}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("images")
        .upload(filePath, file, {
          contentType: file.type || "image/webp",
          upsert: true,
        });

      if (uploadError) {
        return { mainPosterImageId: null, error: uploadError.message || "Unable to upload battle poster." };
      }

      const { data: publicUrlData } = supabase.storage.from("images").getPublicUrl(filePath);

      const { data: imageRecord, error: imgErr } = await supabase
        .from("images")
        .insert([{
          file_name: `${baseFileName}.${fileExt}`,
          storage_path: filePath,
          public_url: publicUrlData.publicUrl,
          file_size_bytes: file.size || null,
          alt_text: poster.alt_text || null,
          caption: poster.caption || null,
          credit: poster.credit || null,
          source_url: poster.source_url || null,
        }])
        .select("id")
        .single();

      if (imgErr || !imageRecord) {
        return { mainPosterImageId: null, error: imgErr?.message || "Unable to save poster metadata." };
      }

      processedPosters.push({
        image_id: imageRecord.id,
        is_main: poster.is_main,
        sort_order: poster.sort_order,
      });
    } else if (poster.image_id) {
      if (!poster.credit || !poster.source_url) {
        return { mainPosterImageId: null, error: `Poster credit and source URL are required for poster #${idx + 1}.` };
      }

      await supabase.from("images").update({
        alt_text: poster.alt_text || null,
        caption: poster.caption || null,
        credit: poster.credit || null,
        source_url: poster.source_url || null,
      }).eq("id", poster.image_id);

      processedPosters.push({
        image_id: poster.image_id,
        is_main: poster.is_main,
        sort_order: poster.sort_order,
      });
    }
  }

  // Update battle_posters junction records
  await supabase.from("battle_posters").delete().eq("battle_id", battleId);

  if (processedPosters.length > 0) {
    const bpPayload = processedPosters.map((p, i) => ({
      battle_id: battleId,
      image_id: p.image_id,
      is_main: p.is_main,
      sort_order: typeof p.sort_order === "number" ? p.sort_order : i,
    }));
    const { error: bpErr } = await supabase.from("battle_posters").insert(bpPayload);
    if (bpErr) {
      return { mainPosterImageId: null, error: bpErr.message || "Unable to save battle posters." };
    }
  }

  const mainPoster = processedPosters.find(p => p.is_main) || processedPosters[0];
  return { mainPosterImageId: mainPoster ? mainPoster.image_id : null };
}

function validateMetadata(metadata: ReturnType<typeof posterMetadataFromForm>) {
  return !!metadata.credit && !!metadata.source_url;
}

async function getOrCreateJudgesBatch(
  supabase: any,
  judgments: Array<{ judge_type: string; emcee_id?: string | null; guest_name?: string | null }>
): Promise<Map<string, string>> {
  const emceeIds = Array.from(new Set(judgments.filter(j => j.judge_type === "emcee" && j.emcee_id).map(j => j.emcee_id!)));
  const rawGuestNames = judgments.map(j => {
    if (j.judge_type === "guest") return j.guest_name?.trim();
    if (j.judge_type === "unknown") return "Unknown";
    if (j.judge_type === "crowd") return "Crowd";
    return null;
  }).filter((n): n is string => Boolean(n));
  const guestNames = Array.from(new Set(rawGuestNames));

  const [existingEmceeRes, existingGuestRes] = await Promise.all([
    emceeIds.length > 0 ? supabase.from("judges").select("id, emcee_id").in("emcee_id", emceeIds) : { data: [] },
    guestNames.length > 0 ? supabase.from("judges").select("id, guest_name").in("guest_name", guestNames) : { data: [] },
  ]);

  const judgeMap = new Map<string, string>(); // key: `emcee:${id}` or `guest:${name.toLowerCase()}`
  (existingEmceeRes.data || []).forEach((row: any) => {
    if (row.emcee_id) judgeMap.set(`emcee:${row.emcee_id}`, row.id);
  });
  (existingGuestRes.data || []).forEach((row: any) => {
    if (row.guest_name) judgeMap.set(`guest:${row.guest_name.toLowerCase().trim()}`, row.id);
  });

  const missingEmceeInserts = emceeIds.filter(id => !judgeMap.has(`emcee:${id}`)).map(emcee_id => ({ emcee_id }));
  const missingGuestInserts = guestNames.filter(name => !judgeMap.has(`guest:${name.toLowerCase().trim()}`)).map(guest_name => ({ guest_name }));

  const missingInserts = [...missingEmceeInserts, ...missingGuestInserts];
  if (missingInserts.length > 0) {
    const { data: newJudges, error: insErr } = await supabase
      .from("judges")
      .insert(missingInserts)
      .select("id, emcee_id, guest_name");
    if (insErr) throw new Error(insErr.message);
    (newJudges || []).forEach((row: any) => {
      if (row.emcee_id) judgeMap.set(`emcee:${row.emcee_id}`, row.id);
      if (row.guest_name) judgeMap.set(`guest:${row.guest_name.toLowerCase().trim()}`, row.id);
    });
  }

  return judgeMap;
}

function parseJudgments(
  value: FormDataEntryValue | null,
): Array<{
  id?: string;
  judge_type: "emcee" | "guest" | "unknown" | "crowd";
  emcee_id?: string | null;
  guest_name?: string | null;
  voted_for_team: string;
}> {
  try {
    const raw = JSON.parse(String(value || "[]"));
    if (!Array.isArray(raw)) {
      return [];
    }

    return raw
      .map((j: unknown) => {
        const judgment = (j || {}) as Record<string, unknown>;
        return {
          id: judgment.id ? String(judgment.id) : undefined,
          judge_type: (["emcee", "guest", "unknown", "crowd"].includes(judgment.judge_type as string) ? judgment.judge_type : "guest") as "emcee" | "guest" | "unknown" | "crowd",
          emcee_id: judgment.emcee_id ? String(judgment.emcee_id).trim() : null,
          guest_name: judgment.guest_name ? String(judgment.guest_name).trim() : null,
          voted_for_team: String(judgment.voted_for_team || "a").trim().toLowerCase(),
        };
      })
      .filter((j) => j.voted_for_team && (j.emcee_id || j.guest_name || j.judge_type === "unknown" || j.judge_type === "crowd"));
  } catch {
    return [];
  }
}


function parseParticipants(
  value: FormDataEntryValue | null,
): Array<{
  id?: string;
  emcee_id: string | null;
  guest_name: string | null;
  team_side: string;
  billed_as?: string | null;
  representing_organization_id?: string | null;
  is_unofficial?: boolean;
}> {
  try {
    const raw = JSON.parse(String(value || "[]"));
    if (!Array.isArray(raw)) {
      return [];
    }

    return raw
      .map((p: unknown) => {
        const participant = (p || {}) as Record<string, unknown>;
        const emceeId = String(participant.emcee_id || "").trim() || null;
        const guestName = emceeId
          ? null
          : String(participant.guest_name || "").trim() || null;
        return {
          id: participant.id ? String(participant.id) : undefined,
          emcee_id: emceeId,
          guest_name: guestName,
          team_side: String(participant.team_side || "").trim(),
          billed_as: participant.billed_as ? String(participant.billed_as).trim() : null,
          representing_organization_id: participant.representing_organization_id ? String(participant.representing_organization_id).trim() : null,
          is_unofficial: participant.is_unofficial === true || participant.is_unofficial === "true",
        };
      })
      .filter((p) => (p.emcee_id || p.guest_name) && p.team_side);
  } catch {
    return [];
  }
}

function parseYoutubeParts(
  value: FormDataEntryValue | null,
): Array<{
  id?: string;
  youtube_video_id: string;
  part_index: number;
  part_label?: string | null;
  timestamp_start?: string | null;
  timestamp_end?: string | null;
}> {
  try {
    const raw = JSON.parse(String(value || "[]"));
    if (!Array.isArray(raw)) {
      return [];
    }

    return raw
      .map((p: unknown) => {
        const part = (p || {}) as Record<string, unknown>;
        return {
          id: part.id ? String(part.id) : undefined,
          youtube_video_id: String(part.youtube_video_id || "").trim(),
          part_index: Number(part.part_index) || 0,
          part_label: part.part_label ? String(part.part_label).trim() : null,
          timestamp_start: part.timestamp_start ? String(part.timestamp_start).trim() : null,
          timestamp_end: part.timestamp_end ? String(part.timestamp_end).trim() : null,
        };
      })
      .filter((p) => p.youtube_video_id);
  } catch {
    return [];
  }
}

/**
 * Auto-promotes any participant emcees currently in 'draft' status to 'published'
 * when a battle is published or updated to published.
 */
async function autoPublishDraftEmcees(supabase: any, emceeIds: (string | null | undefined)[]) {
  const cleanIds = Array.from(new Set(emceeIds.filter((id): id is string => Boolean(id))));
  if (cleanIds.length === 0) return;
  try {
    const { data: updated } = await supabase
      .from("emcees")
      .update({ status: "published", updated_at: new Date().toISOString() })
      .in("id", cleanIds)
      .eq("status", "draft")
      .select("id");

    if (updated && updated.length > 0) {
      try {
        revalidateTag("emcees", "max");
        revalidatePath("/admin/emcees");
        revalidatePath("/emcees");
        revalidatePath("/emcees/all");
      } catch {}
    }
  } catch (err) {
    console.warn("Failed to auto-publish draft emcees:", err);
  }
}

export async function createBattleAction(formData: FormData): Promise<BattleActionResult> {
  const supabase = await createClient();

  const slug = String(formData.get("slug") || "").trim();
  const event_id = String(formData.get("event_id") || "").trim() || null;
  const tournament_id = String(formData.get("tournament_id") || "").trim() || null;
  const division_id = String(formData.get("division_id") || "").trim() || null;
  const tournament_stage = String(formData.get("tournament_stage") || "").trim() || null;
  const match_format = String(formData.get("match_format") || "1v1").trim();
  const vocal_format = String(formData.get("vocal_format") || "a_cappella").trim();
  const primary_language = String(formData.get("primary_language") || "Tagalog").trim();
  const is_promo = formData.get("is_promo") === "true";
  const is_tryout = formData.get("is_tryout") === "true";
  const host_id = String(formData.get("host_id") || "").trim() || null;
  const guest_host_name = String(formData.get("guest_host_name") || "").trim() || null;
  const name = String(formData.get("name") || "").trim() || null;
  const status = String(formData.get("status") || "draft").trim().toLowerCase();
  const winnerJson = formData.get("winner_json");
  const winner = winnerJson ? JSON.parse(String(winnerJson)) : null;

  if (!slug) {
    return { ok: false, error: "Slug is required." };
  }

  if (!validateStatus(status)) {
    return { ok: false, error: "Status must be one of: published, unlisted, or draft." };
  }

  const posterFile = formData.get("poster_image") as File | null;
  const posterMetadata = posterMetadataFromForm(formData);

  if (posterFile && posterFile.size > 0 && !validateMetadata(posterMetadata)) {
    return {
      ok: false,
      error: "Poster credit and source URL are required when uploading a poster.",
    };
  }

  const coverImageFile = formData.get("cover_image_image") as File | null;
  const coverImageMetadata = coverImageMetadataFromForm(formData);

  if (coverImageFile && coverImageFile.size > 0 && !validateMetadata(coverImageMetadata)) {
    return {
      ok: false,
      error: "Cover image credit and source URL are required when uploading a cover image.",
    };
  }

  const payload: Record<string, unknown> = {
    slug,
    event_id,
    division_id,
    match_format,
    vocal_format,
    primary_language,
    is_promo,
    is_tryout,
    host_id,
    guest_host_name,
    name,
    status,
    winner,
  };

  const { data: createdBattle, error: insertError } = await supabase
    .from("battles")
    .insert([payload])
    .select("id")
    .single();

  if (insertError || !createdBattle) {
    return { ok: false, error: insertError?.message || "Unable to create battle." };
  }

  const participants = parseParticipants(formData.get("participants_json"));
  const youtubeParts = parseYoutubeParts(formData.get("youtube_parts_json"));
  const judgments = parseJudgments(formData.get("battle_judgments_json"));

  const childInserts = [];

  if (tournament_id) {
    childInserts.push(
      supabase.from("tournament_battles").insert({
        tournament_id,
        battle_id: createdBattle.id,
        stage: tournament_stage,
      }).then(({ error }: any) => {
        if (error) throw new Error(error.message || "Unable to link to tournament.");
      })
    );
  }

  if (participants.length > 0) {
    const pPayload = participants.map((p) => ({
      id: isValidUUID(p.id) ? p.id! : randomUUID(),
      battle_id: createdBattle.id,
      emcee_id: p.emcee_id,
      guest_name: p.guest_name,
      team_side: p.team_side,
      billed_as: p.billed_as,
      representing_organization_id: p.representing_organization_id,
      is_unofficial: p.is_unofficial ?? false,
    }));
    childInserts.push(
      supabase.from("battle_participants").insert(pPayload).then(({ error }: any) => {
        if (error) throw new Error(error.message || "Unable to save participants.");
      })
    );
  }

  if (youtubeParts.length > 0) {
    const ypPayload = youtubeParts.map(p => ({
      battle_id: createdBattle.id,
      youtube_video_id: p.youtube_video_id,
      part_index: p.part_index,
      part_label: p.part_label,
      timestamp_start: p.timestamp_start,
      timestamp_end: p.timestamp_end,
    }));
    childInserts.push(
      supabase.from("battle_youtube_parts").insert(ypPayload).then(({ error }: any) => {
        if (error) throw new Error(error.message || "Unable to save video parts.");
      })
    );
  }

  if (judgments.length > 0) {
    childInserts.push(
      (async () => {
        const judgeMap = await getOrCreateJudgesBatch(supabase, judgments);
        const jPayload = [];
        for (let idx = 0; idx < judgments.length; idx++) {
          const j = judgments[idx];
          const judgeKey = j.judge_type === "emcee" ? `emcee:${j.emcee_id}` :
                           `guest:${(j.judge_type === "unknown" ? "Unknown" : j.judge_type === "crowd" ? "Crowd" : (j.guest_name || "")).toLowerCase().trim()}`;
          const judgeId = judgeMap.get(judgeKey);
          if (judgeId) {
            jPayload.push({
              battle_id: createdBattle.id,
              judge_id: judgeId,
              voted_for_team: j.voted_for_team,
              sort_order: idx,
            });
          }
        }
        if (jPayload.length > 0) {
          const { error: jError } = await supabase.from("battle_judgments").insert(jPayload);
          if (jError) throw new Error(jError.message || "Unable to save judgments.");
        }
      })()
    );
  }

  if (childInserts.length > 0) {
    try {
      await Promise.all(childInserts);
    } catch (err: any) {
      return { ok: false, error: err.message || "Unable to save battle records." };
    }
  }

  const posterResult = await handleBattlePosters(supabase, createdBattle.id, slug, name, formData);
  if (posterResult.error) {
    return { ok: false, error: posterResult.error };
  }
  if (posterResult.mainPosterImageId) {
    await supabase.from("battles").update({ poster_id: posterResult.mainPosterImageId }).eq("id", createdBattle.id);
  }

  if (coverImageFile && coverImageFile.size > 0) {
    const resolvedBattleId = createdBattle.id;
    const baseFileName = sanitizeForStorageFileName(name || slug) || resolvedBattleId;
    const fileExt = coverImageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `battles/${resolvedBattleId}/cover/${baseFileName}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, coverImageFile, {
        contentType: coverImageFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload battle cover image." };
    }

    const { data: publicUrlData } = supabase.storage.from("images").getPublicUrl(filePath);

    const { data: imageRecord, error: imageInsertError } = await supabase
      .from("images")
      .upsert(
        [
          {
            file_name: `${baseFileName}.${fileExt}`,
            storage_path: filePath,
            public_url: publicUrlData.publicUrl,
            file_size_bytes: coverImageFile.size || null,
            alt_text: coverImageMetadata.alt_text || null,
            caption: coverImageMetadata.caption || null,
            credit: coverImageMetadata.credit || null,
            source_url: coverImageMetadata.source_url || null,
          },
        ],
        { onConflict: "storage_path" },
      )
      .select("id")
      .single();

    if (imageInsertError || !imageRecord) {
      return { ok: false, error: imageInsertError?.message || "Unable to save cover image metadata." };
    }

    const { error: coverUpdateError } = await supabase
      .from("battles")
      .update({ cover_image_id: imageRecord.id })
      .eq("id", resolvedBattleId);

    if (coverUpdateError) {
      return { ok: false, error: coverUpdateError.message || "Unable to link battle cover image." };
    }
  }

  if (status === "published" && participants.length > 0) {
    await autoPublishDraftEmcees(supabase, participants.map((p) => p.emcee_id));
  }

  return { ok: true, id: createdBattle.id };
}

export async function updateBattleAction(formData: FormData): Promise<BattleActionResult> {
  const supabase = await createClient();

  const battle_id = String(formData.get("battle_id") || "").trim();
  if (!battle_id) {
    return { ok: false, error: "Battle ID is required." };
  }

  const slug = String(formData.get("slug") || "").trim();
  const event_id = String(formData.get("event_id") || "").trim() || null;
  const tournament_id = String(formData.get("tournament_id") || "").trim() || null;
  const division_id = String(formData.get("division_id") || "").trim() || null;
  const tournament_stage = String(formData.get("tournament_stage") || "").trim() || null;
  const match_format = String(formData.get("match_format") || "1v1").trim();
  const vocal_format = String(formData.get("vocal_format") || "a_cappella").trim();
  const primary_language = String(formData.get("primary_language") || "Tagalog").trim();
  const is_promo = formData.get("is_promo") === "true";
  const is_tryout = formData.get("is_tryout") === "true";
  const host_id = String(formData.get("host_id") || "").trim() || null;
  const guest_host_name = String(formData.get("guest_host_name") || "").trim() || null;
  const name = String(formData.get("name") || "").trim() || null;
  const status = String(formData.get("status") || "draft").trim().toLowerCase();
  const winnerJson = formData.get("winner_json");
  const winner = winnerJson ? JSON.parse(String(winnerJson)) : null;

  if (!slug) {
    return { ok: false, error: "Slug is required." };
  }

  if (!validateStatus(status)) {
    return { ok: false, error: "Status must be one of: published, unlisted, or draft." };
  }

  const { data: existingBattle, error: existingBattleError } = await supabase
    .from("battles")
    .select("id, poster_id, cover_image_id")
    .eq("id", battle_id)
    .single();

  if (existingBattleError || !existingBattle) {
    return { ok: false, error: existingBattleError?.message || "Battle not found." };
  }

  const posterResult = await handleBattlePosters(supabase, battle_id, slug, name, formData);
  if (posterResult.error) {
    return { ok: false, error: posterResult.error };
  }

  const coverImageFile = formData.get("cover_image_image") as File | null;
  const removeCoverImage = formData.get("remove_cover_image") === "true";
  const coverImageMetadata = coverImageMetadataFromForm(formData);
  let coverImageId: string | null = null;

  if (removeCoverImage && existingBattle.cover_image_id) {
    const { data: oldImage } = await supabase
      .from("images")
      .select("storage_path")
      .eq("id", existingBattle.cover_image_id)
      .single();

    if (oldImage?.storage_path) {
      await supabase.storage.from("images").remove([oldImage.storage_path]);
    }

    await supabase.from("images").delete().eq("id", existingBattle.cover_image_id);
  }

  if (!removeCoverImage && existingBattle.cover_image_id && (!coverImageFile || coverImageFile.size === 0)) {
    if (!validateMetadata(coverImageMetadata)) {
      return { ok: false, error: "Cover image credit and source URL are required." };
    }

    const { error: metadataUpdateError } = await supabase
      .from("images")
      .update({
        alt_text: coverImageMetadata.alt_text,
        caption: coverImageMetadata.caption,
        credit: coverImageMetadata.credit,
        source_url: coverImageMetadata.source_url,
      })
      .eq("id", existingBattle.cover_image_id);

    if (metadataUpdateError) {
      return { ok: false, error: "Unable to update cover image metadata." };
    }
  }

  if (!removeCoverImage && coverImageFile && coverImageFile.size > 0) {
    if (!validateMetadata(coverImageMetadata)) {
      return {
        ok: false,
        error: "Cover image credit and source URL are required when uploading a cover image.",
      };
    }

    let oldStoragePath: string | null = null;
    if (existingBattle.cover_image_id) {
      const { data: oldImage } = await supabase
        .from("images")
        .select("storage_path")
        .eq("id", existingBattle.cover_image_id)
        .single();
      oldStoragePath = oldImage?.storage_path || null;
    }

    const baseFileName = sanitizeForStorageFileName(name || slug) || battle_id;
    const fileExt = coverImageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `battles/${battle_id}/cover/${baseFileName}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, coverImageFile, {
        contentType: coverImageFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload battle cover image." };
    }

    if (oldStoragePath && oldStoragePath !== filePath) {
      await supabase.storage.from("images").remove([oldStoragePath]);
    }

    const { data: publicUrlData } = supabase.storage.from("images").getPublicUrl(filePath);

    if (existingBattle.cover_image_id) {
      const { data: imageRecord, error: imageUpdateError } = await supabase
        .from("images")
        .update({
          file_name: `${baseFileName}.${fileExt}`,
          storage_path: filePath,
          public_url: publicUrlData.publicUrl,
          file_size_bytes: coverImageFile.size || null,
          alt_text: coverImageMetadata.alt_text || null,
          caption: coverImageMetadata.caption || null,
          credit: coverImageMetadata.credit || null,
          source_url: coverImageMetadata.source_url || null,
        })
        .eq("id", existingBattle.cover_image_id)
        .select("id")
        .single();

      if (imageUpdateError || !imageRecord) {
        return { ok: false, error: imageUpdateError?.message || "Unable to save cover image metadata." };
      }
      coverImageId = imageRecord.id;
    } else {
      const { data: imageRecord, error: imageInsertError } = await supabase
        .from("images")
        .upsert(
          [
            {
              file_name: `${baseFileName}.${fileExt}`,
              storage_path: filePath,
              public_url: publicUrlData.publicUrl,
              file_size_bytes: coverImageFile.size || null,
              alt_text: coverImageMetadata.alt_text || null,
              caption: coverImageMetadata.caption || null,
              credit: coverImageMetadata.credit || null,
              source_url: coverImageMetadata.source_url || null,
            },
          ],
          { onConflict: "storage_path" },
        )
        .select("id")
        .single();

      if (imageInsertError || !imageRecord) {
        return { ok: false, error: imageInsertError?.message || "Unable to save cover image metadata." };
      }
      coverImageId = imageRecord.id;
    }
  }

  const payload: Record<string, unknown> = {
    slug,
    event_id,
    division_id,
    match_format,
    vocal_format,
    primary_language,
    is_promo,
    is_tryout,
    host_id,
    guest_host_name,
    name,
    status,
    winner,
    poster_id: posterResult.mainPosterImageId,
    ...(removeCoverImage && existingBattle.cover_image_id ? { cover_image_id: null } : {}),
    ...(coverImageId ? { cover_image_id: coverImageId } : {}),
  };

  const { error: updateError } = await supabase
    .from("battles")
    .update(payload)
    .eq("id", battle_id);

  if (updateError) {
    return { ok: false, error: updateError.message || "Unable to update battle." };
  }

  const participants = parseParticipants(formData.get("participants_json"));
  const youtubeParts = parseYoutubeParts(formData.get("youtube_parts_json"));
  const judgments = parseJudgments(formData.get("battle_judgments_json"));

  const childUpdates = [
    // 1. Tournament battles
    (async () => {
      await supabase.from("tournament_battles").delete().eq("battle_id", battle_id);
      if (tournament_id) {
        const { error: tbError } = await supabase.from("tournament_battles").insert({
          tournament_id,
          battle_id,
          stage: tournament_stage,
        });
        if (tbError) throw new Error(tbError.message || "Unable to link to tournament.");
      }
    })(),

    // 2. Battle participants
    (async () => {
      const { error: deleteError } = await supabase
        .from("battle_participants")
        .delete()
        .eq("battle_id", battle_id);

      if (deleteError) throw new Error(deleteError.message || "Unable to clear old participants.");

      if (participants.length > 0) {
        const pPayload = participants.map((p) => ({
          id: isValidUUID(p.id) ? p.id! : randomUUID(),
          battle_id,
          emcee_id: p.emcee_id,
          guest_name: p.guest_name,
          team_side: p.team_side,
          billed_as: p.billed_as,
          representing_organization_id: p.representing_organization_id,
          is_unofficial: p.is_unofficial ?? false,
        }));

        const { error: pInsertError } = await supabase.from("battle_participants").insert(pPayload);
        if (pInsertError) throw new Error(pInsertError.message || "Unable to save participants.");
      }
    })(),

    // 3. YouTube parts
    (async () => {
      const { error: ypDeleteError } = await supabase.from("battle_youtube_parts").delete().eq("battle_id", battle_id);
      if (ypDeleteError) throw new Error(ypDeleteError.message || "Unable to clear old video parts.");

      if (youtubeParts.length > 0) {
        const ypPayload = youtubeParts.map(p => ({
          battle_id,
          youtube_video_id: p.youtube_video_id,
          part_index: p.part_index,
          part_label: p.part_label,
          timestamp_start: p.timestamp_start,
          timestamp_end: p.timestamp_end,
        }));
        const { error: ypInsertError } = await supabase.from("battle_youtube_parts").insert(ypPayload);
        if (ypInsertError) throw new Error(ypInsertError.message || "Unable to save video parts.");
      }
    })(),

    // 4. Judgments
    (async () => {
      const { error: jDeleteError } = await supabase.from("battle_judgments").delete().eq("battle_id", battle_id);
      if (jDeleteError) throw new Error(jDeleteError.message || "Unable to clear old judgments.");

      if (judgments.length > 0) {
        const judgeMap = await getOrCreateJudgesBatch(supabase, judgments);
        const jPayload = [];
        for (let idx = 0; idx < judgments.length; idx++) {
          const j = judgments[idx];
          const judgeKey = j.judge_type === "emcee" ? `emcee:${j.emcee_id}` :
                           `guest:${(j.judge_type === "unknown" ? "Unknown" : j.judge_type === "crowd" ? "Crowd" : (j.guest_name || "")).toLowerCase().trim()}`;
          const judgeId = judgeMap.get(judgeKey);
          if (judgeId) {
            jPayload.push({
              battle_id,
              judge_id: judgeId,
              voted_for_team: j.voted_for_team,
              sort_order: idx,
            });
          }
        }
        if (jPayload.length > 0) {
          const { error: jInsertError } = await supabase.from("battle_judgments").insert(jPayload);
          if (jInsertError) throw new Error(jInsertError.message || "Unable to save judgments.");
        }
      }
    })(),
  ];

  try {
    await Promise.all(childUpdates);
  } catch (err: any) {
    return { ok: false, error: err.message || "Failed to update battle child records." };
  }

  if (status === "published" && participants.length > 0) {
    await autoPublishDraftEmcees(supabase, participants.map((p) => p.emcee_id));
  }

  // Fetch updated single battle to return directly to caller
  const { data: updatedRow } = await supabase
    .from("battles")
    .select(battleSelectQuery)
    .eq("id", battle_id)
    .single();

  return {
    ok: true,
    id: battle_id,
    data: updatedRow ? mapBattleRow(updatedRow) : null,
  };
}

export async function deleteBattleAction(id: string): Promise<BattleActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("battles").delete().eq("id", id);
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, id };
}

export async function updateBattleStatusAction(
  battleId: string,
  status: "published" | "draft" | "unlisted"
): Promise<BattleActionResult> {
  if (!battleId) {
    return { ok: false, error: "Battle ID is required." };
  }
  if (!validateStatus(status)) {
    return { ok: false, error: `Invalid battle status "${status}".` };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("battles")
    .update({ status })
    .eq("id", battleId);

  if (error) {
    return { ok: false, error: error.message };
  }

  if (status === "published") {
    const { data: participants } = await supabase
      .from("battle_participants")
      .select("emcee_id")
      .eq("battle_id", battleId)
      .not("emcee_id", "is", null);

    const emceeIds = (participants || []).map((p: any) => p.emcee_id);
    await autoPublishDraftEmcees(supabase, emceeIds);
  }

  try {
    revalidateTag("battles", "max");
  } catch {
    // Safe outside request context
  }

  return { ok: true, id: battleId, data: { status } };
}
