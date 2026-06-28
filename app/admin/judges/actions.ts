"use server";

import { createClient } from "@/lib/supabase/server";
import { updateTag } from "next/cache";

type JudgeActionResult =
  | { ok: true }
  | { ok: false; error: string };

function stringOrNull(value: FormDataEntryValue | null): string | null {
  const normalized = String(value || "").trim();
  return normalized ? normalized : null;
}

export async function createJudgeAction(formData: FormData): Promise<JudgeActionResult> {
  const supabase = await createClient();

  const emcee_id = stringOrNull(formData.get("emcee_id"));
  const guest_name = stringOrNull(formData.get("guest_name"));

  if (!emcee_id && !guest_name) {
    return { ok: false, error: "Either Emcee ID or Guest Name is required." };
  }

  if (emcee_id && guest_name) {
    return { ok: false, error: "Provide either an Emcee ID or a Guest Name, not both." };
  }

  const { error } = await supabase
    .from("judges")
    .insert([
      {
        emcee_id: emcee_id || null,
        guest_name: guest_name || null,
      },
    ]);

  if (error) {
    return { ok: false, error: error.message || "Unable to create judge." };
  }

  updateTag("judges");

  return { ok: true };
}

export async function updateJudgeAction(formData: FormData): Promise<JudgeActionResult> {
  const supabase = await createClient();

  const id = stringOrNull(formData.get("id"));
  if (!id) {
    return { ok: false, error: "Judge ID is required." };
  }

  const emcee_id = stringOrNull(formData.get("emcee_id"));
  const guest_name = stringOrNull(formData.get("guest_name"));

  if (!emcee_id && !guest_name) {
    return { ok: false, error: "Either Emcee ID or Guest Name is required." };
  }

  if (emcee_id && guest_name) {
    return { ok: false, error: "Provide either an Emcee ID or a Guest Name, not both." };
  }

  const { error } = await supabase
    .from("judges")
    .update({
      emcee_id: emcee_id || null,
      guest_name: guest_name || null,
    })
    .eq("id", id);

  if (error) {
    return { ok: false, error: error.message || "Unable to update judge." };
  }

  updateTag("judges");

  return { ok: true };
}

export async function deleteJudgeAction(id: string): Promise<JudgeActionResult> {
  if (!id) {
    return { ok: false, error: "Judge ID is required." };
  }

  const supabase = await createClient();

  // Optionally check if the judge is used in battle_judgments before deleting
  const { data: judgments, error: judgmentsError } = await supabase
    .from("battle_judgments")
    .select("id")
    .eq("judge_id", id)
    .limit(1);

  if (judgmentsError) {
    return { ok: false, error: judgmentsError.message || "Error checking for associated judgments." };
  }

  if (judgments && judgments.length > 0) {
    return { ok: false, error: "Cannot delete this judge because they are assigned to one or more battle judgments." };
  }

  const { error } = await supabase
    .from("judges")
    .delete()
    .eq("id", id);

  if (error) {
    return { ok: false, error: error.message || "Unable to delete judge." };
  }

  updateTag("judges");

  return { ok: true };
}
