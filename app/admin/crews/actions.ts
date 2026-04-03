"use server";

import { createClient } from "@/lib/supabase/server";

type DeleteCrewResult =
  | { ok: true }
  | { ok: false; error: string };

export async function deleteCrewAction(crewId: string): Promise<DeleteCrewResult> {
  const id = String(crewId || "").trim();
  if (!id) {
    return { ok: false, error: "Crew ID is required." };
  }

  const supabase = await createClient();

  const { data: crew, error: crewLoadError } = await supabase
    .from("crews")
    .select("id, logo_id")
    .eq("id", id)
    .single();

  if (crewLoadError || !crew) {
    return { ok: false, error: crewLoadError?.message || "Crew not found." };
  }

  const { error: emceeCrewsDeleteError } = await supabase
    .from("emcee_crews")
    .delete()
    .eq("crew_id", id);

  if (emceeCrewsDeleteError) {
    return { ok: false, error: emceeCrewsDeleteError.message || "Unable to delete crew member connections." };
  }

  const { error: socialsDeleteError } = await supabase
    .from("crew_socials")
    .delete()
    .eq("crew_id", id);

  if (socialsDeleteError) {
    return { ok: false, error: socialsDeleteError.message || "Unable to delete crew social links." };
  }

  if (crew.logo_id) {
    const { data: logoImage, error: logoImageError } = await supabase
      .from("images")
      .select("storage_path")
      .eq("id", crew.logo_id)
      .single();

    if (logoImageError) {
      return { ok: false, error: logoImageError.message || "Unable to load crew logo for deletion." };
    }

    const logoPath = String(logoImage?.storage_path || "").trim();
    if (logoPath) {
      const { error: storageDeleteError } = await supabase.storage
        .from("images")
        .remove([logoPath]);

      if (storageDeleteError) {
        return { ok: false, error: storageDeleteError.message || "Unable to delete crew logo file." };
      }
    }

    const { error: imageRowDeleteError } = await supabase
      .from("images")
      .delete()
      .eq("id", crew.logo_id);

    if (imageRowDeleteError) {
      return { ok: false, error: imageRowDeleteError.message || "Unable to delete crew logo record." };
    }
  }

  const { error: crewDeleteError } = await supabase
    .from("crews")
    .delete()
    .eq("id", id);

  if (crewDeleteError) {
    return { ok: false, error: crewDeleteError.message || "Unable to delete crew." };
  }

  return { ok: true };
}