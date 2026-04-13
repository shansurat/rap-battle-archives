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
        };
      })
      .filter((p) => p.emcee_id && p.team_side);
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
  const battle_format = String(formData.get("battle_format") || "1v1").trim();
  const vocal_format = String(formData.get("vocal_format") || "a_cappella").trim();
  const primary_language = String(formData.get("primary_language") || "Tagalog").trim();
  const is_promo = formData.get("is_promo") === "true";
  const host_id = String(formData.get("host_id") || "").trim() || null;
  const guest_host_name = String(formData.get("guest_host_name") || "").trim() || null;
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
    battle_format,
    vocal_format,
    primary_language,
    is_promo,
    host_id,
    guest_host_name,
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
    }));
    
    const { error: pError } = await supabase.from("battle_participants").insert(pPayload);
    
    if (pError) {
      return { ok: false, error: pError.message || "Unable to save participants." };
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
  const battle_format = String(formData.get("battle_format") || "1v1").trim();
  const vocal_format = String(formData.get("vocal_format") || "a_cappella").trim();
  const primary_language = String(formData.get("primary_language") || "Tagalog").trim();
  const is_promo = formData.get("is_promo") === "true";
  const host_id = String(formData.get("host_id") || "").trim() || null;
  const guest_host_name = String(formData.get("guest_host_name") || "").trim() || null;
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
    battle_format,
    vocal_format,
    primary_language,
    is_promo,
    host_id,
    guest_host_name,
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
