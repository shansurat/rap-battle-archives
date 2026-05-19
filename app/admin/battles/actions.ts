"use server";

import { createClient } from "@/lib/supabase/server";

type BattleActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

function validateStatus(status: string) {
  return new Set(["published", "unlisted", "draft"]).has(status);
}

function parseParticipants(
  value: FormDataEntryValue | null,
): Array<{
  id?: string;
  emcee_id: string;
  team_side: string;
  is_winner: boolean;
  billed_as?: string | null;
  representing_organization_id?: string | null;
}> {
  try {
    const raw = JSON.parse(String(value || "[]"));
    if (!Array.isArray(raw)) {
      return [];
    }

    return raw
      .map((p: unknown) => {
        const participant = (p || {}) as Record<string, unknown>;
        return {
          id: participant.id ? String(participant.id) : undefined,
          emcee_id: String(participant.emcee_id || "").trim(),
          team_side: String(participant.team_side || "").trim(),
          is_winner: !!participant.is_winner,
          billed_as: participant.billed_as ? String(participant.billed_as).trim() : null,
          representing_organization_id: participant.representing_organization_id ? String(participant.representing_organization_id).trim() : null,
        };
      })
      .filter((p) => p.emcee_id && p.team_side);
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

export async function createBattleAction(formData: FormData): Promise<BattleActionResult> {
  const supabase = await createClient();

  const slug = String(formData.get("slug") || "").trim();
  const event_id = String(formData.get("event_id") || "").trim() || null;
  const tournament_id = String(formData.get("tournament_id") || "").trim() || null;
  const division_id = String(formData.get("division_id") || "").trim() || null;
  const tournament_stage = String(formData.get("tournament_stage") || "").trim() || null;
  const matchup_setup = String(formData.get("matchup_setup") || "1v1").trim();
  const vocal_format = String(formData.get("vocal_format") || "a_cappella").trim();
  const primary_language = String(formData.get("primary_language") || "Tagalog").trim();
  const match_type = String(formData.get("match_type") || formData.get("battle_class") || "non_tournament_judged").trim();
  const is_promo = match_type === "promo";
  const host_id = String(formData.get("host_id") || "").trim() || null;
  const guest_host_name = String(formData.get("guest_host_name") || "").trim() || null;
  const name = String(formData.get("name") || "").trim() || null;
  const status = String(formData.get("status") || "draft").trim().toLowerCase();

  if (!slug) {
    return { ok: false, error: "Slug is required." };
  }

  if (!validateStatus(status)) {
    return { ok: false, error: "Status must be one of: published, unlisted, or draft." };
  }

  const payload: Record<string, unknown> = {
    slug,
    event_id,
    tournament_id,
    division_id,
    tournament_stage,
    matchup_setup,
    vocal_format,
    primary_language,
    match_type,
    is_promo,
    host_id,
    guest_host_name,
    name,
    status,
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
  if (participants.length > 0) {
    const pPayload = participants.map((p) => ({
      battle_id: createdBattle.id,
      emcee_id: p.emcee_id,
      team_side: p.team_side,
      is_winner: p.is_winner,
      billed_as: p.billed_as,
      representing_organization_id: p.representing_organization_id,
    }));
    
    const { error: pError } = await supabase.from("battle_participants").insert(pPayload);
    
    if (pError) {
      return { ok: false, error: pError.message || "Unable to save participants." };
    }
  }

  // Save YouTube Parts
  const youtubeParts = parseYoutubeParts(formData.get("youtube_parts_json"));
  if (youtubeParts.length > 0) {
    const ypPayload = youtubeParts.map(p => ({
      battle_id: createdBattle.id,
      youtube_video_id: p.youtube_video_id,
      part_index: p.part_index,
      part_label: p.part_label,
      timestamp_start: p.timestamp_start,
      timestamp_end: p.timestamp_end,
    }));
    const { error: ypError } = await supabase.from("battle_youtube_parts").insert(ypPayload);
    if (ypError) {
      return { ok: false, error: ypError.message || "Unable to save video parts." };
    }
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
  const matchup_setup = String(formData.get("matchup_setup") || "1v1").trim();
  const vocal_format = String(formData.get("vocal_format") || "a_cappella").trim();
  const primary_language = String(formData.get("primary_language") || "Tagalog").trim();
  const match_type = String(formData.get("match_type") || formData.get("battle_class") || "non_tournament_judged").trim();
  const is_promo = match_type === "promo";
  const host_id = String(formData.get("host_id") || "").trim() || null;
  const guest_host_name = String(formData.get("guest_host_name") || "").trim() || null;
  const name = String(formData.get("name") || "").trim() || null;
  const status = String(formData.get("status") || "draft").trim().toLowerCase();

  if (!slug) {
    return { ok: false, error: "Slug is required." };
  }

  if (!validateStatus(status)) {
    return { ok: false, error: "Status must be one of: published, unlisted, or draft." };
  }

  const payload: Record<string, unknown> = {
    slug,
    event_id,
    tournament_id,
    division_id,
    tournament_stage,
    matchup_setup,
    vocal_format,
    primary_language,
    match_type,
    is_promo,
    host_id,
    guest_host_name,
    name,
    status,
  };

  const { error: updateError } = await supabase
    .from("battles")
    .update(payload)
    .eq("id", battle_id);

  if (updateError) {
    return { ok: false, error: updateError.message || "Unable to update battle." };
  }

  const participants = parseParticipants(formData.get("participants_json"));
  
  // Update participants - delete all and reinsert
  const { error: deleteError } = await supabase
    .from("battle_participants")
    .delete()
    .eq("battle_id", battle_id);

  if (deleteError) {
    return { ok: false, error: deleteError.message || "Unable to clear old participants." };
  }

  if (participants.length > 0) {
    const pPayload = participants.map((p) => {
      const rec: any = {
        battle_id,
        emcee_id: p.emcee_id,
        team_side: p.team_side,
        is_winner: p.is_winner,
        billed_as: p.billed_as,
        representing_organization_id: p.representing_organization_id,
      };
      if (p.id && !p.id.startsWith("new_")) {
         rec.id = p.id;
      }
      return rec;
    });

    const { error: pInsertError } = await supabase.from("battle_participants").insert(pPayload);

    if (pInsertError) {
      return { ok: false, error: pInsertError.message || "Unable to save participants." };
    }
  }

  // Update YouTube Parts - delete and reinsert
  const youtubeParts = parseYoutubeParts(formData.get("youtube_parts_json"));
  const { error: ypDeleteError } = await supabase.from("battle_youtube_parts").delete().eq("battle_id", battle_id);
  if (ypDeleteError) {
    return { ok: false, error: ypDeleteError.message || "Unable to clear old video parts." };
  }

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
    if (ypInsertError) {
      return { ok: false, error: ypInsertError.message || "Unable to save video parts." };
    }
  }

  return { ok: true, id: battle_id };
}

export async function updateBattleParticipantsAction(formData: FormData): Promise<BattleActionResult> {
  const supabase = await createClient();

  const battle_id = String(formData.get("battle_id") || "").trim();
  if (!battle_id) {
    return { ok: false, error: "Battle ID is required." };
  }

  const participants = parseParticipants(formData.get("participants_json"));

  const { error: deleteError } = await supabase
    .from("battle_participants")
    .delete()
    .eq("battle_id", battle_id);

  if (deleteError) {
    return { ok: false, error: deleteError.message || "Unable to clear old participants." };
  }

  if (participants.length > 0) {
    const pPayload = participants.map((p) => {
      const rec: any = {
        battle_id,
        emcee_id: p.emcee_id,
        team_side: p.team_side,
        is_winner: p.is_winner,
        billed_as: p.billed_as,
        representing_organization_id: p.representing_organization_id,
      };
      if (p.id && !p.id.startsWith("new_")) {
         rec.id = p.id;
      }
      return rec;
    });
    const { error: pInsertError } = await supabase.from("battle_participants").insert(pPayload);

    if (pInsertError) {
      return { ok: false, error: pInsertError.message || "Unable to update participants." };
    }
  }

  return { ok: true, id: battle_id };
}
