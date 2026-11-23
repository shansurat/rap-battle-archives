"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeStageName } from "@/lib/utils/stage-name";

type EmceeActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

function parseAliases(value: FormDataEntryValue | null): string[] | null {
  const aliasesStr = String(value || "").trim();
  return aliasesStr
    ? aliasesStr.split(",").map((a) => a.trim()).filter(Boolean)
    : null;
}

function parseSocials(value: FormDataEntryValue | null): Array<{ platform_name: string; url: string }> {
  try {
    const raw = JSON.parse(String(value || "[]"));
    if (!Array.isArray(raw)) {
      return [];
    }

    return raw
      .map((s: unknown) => {
        const social = (s || {}) as Record<string, unknown>;
        return {
          platform_name: String(social.platform_name || "").trim(),
          url: String(social.url || "").trim(),
        };
      })
      .filter((s) => s.platform_name && s.url);
  } catch {
    return [];
  }
}

function parseCrewLinks(
  value: FormDataEntryValue | null,
): Array<{ crew_id: string; is_active_member: boolean }> {
  try {
    const raw = JSON.parse(String(value || "[]"));
    if (!Array.isArray(raw)) {
      return [];
    }

    return raw
      .map((c: unknown) => {
        const crew = (c || {}) as Record<string, unknown>;
        return {
          crew_id: String(crew.crew_id || "").trim(),
          is_active_member: !!crew.is_active_member,
        };
      })
      .filter((c) => c.crew_id);
  } catch {
    return [];
  }
}

function metadataFromForm(formData: FormData) {
  return {
    alt_text: String(formData.get("alt_text") || "").trim(),
    caption: String(formData.get("caption") || "").trim(),
    credit: String(formData.get("credit") || "").trim(),
    source_url: String(formData.get("source_url") || "").trim(),
  };
}

function validateMetadata(metadata: ReturnType<typeof metadataFromForm>) {
  return !!metadata.credit && !!metadata.source_url;
}

function validateStatus(status: string) {
  return new Set(["published", "unlisted", "draft"]).has(status);
}

export async function createEmceeAction(formData: FormData): Promise<EmceeActionResult> {
  const supabase = await createClient();

  const slug = String(formData.get("slug") || "").trim();
  const stage_name = String(formData.get("stage_name") || "").trim();
  const real_name = String(formData.get("full_name") || "").trim();
  const aliases = parseAliases(formData.get("aliases"));
  const hometown = String(formData.get("hometown") || "").trim();
  const bio = String(formData.get("bio") || "").trim();
  const birthdate = String(formData.get("birthdate") || "").trim();
  const death_date = String(formData.get("death_date") || "").trim();
  const gender_identity = String(formData.get("gender_identity") || "").trim() || "male";
  const status = String(formData.get("status") || "").trim().toLowerCase();

  if (!stage_name || !slug) {
    return { ok: false, error: "Stage name and slug are required." };
  }

  if (!validateStatus(status)) {
    return {
      ok: false,
      error: "Roster status must be one of: published, unlisted, or draft.",
    };
  }

  const emceePayload: Record<string, unknown> = {
    slug,
    stage_name,
    real_name: real_name || null,
    aliases,
    hometown: hometown || null,
    bio_markdown: bio || null,
    birthdate: birthdate || null,
    death_date: death_date || null,
    gender_identity: gender_identity || null,
    status,
    socials: parseSocials(formData.get("socials_json")).reduce((acc, curr) => {
      acc[curr.platform_name] = curr.url;
      return acc;
    }, {} as Record<string, string>),
  };

  const { data: createdEmcee, error: emceeInsertError } = await supabase
    .from("emcees")
    .insert([emceePayload])
    .select("id")
    .single();

  if (emceeInsertError || !createdEmcee) {
    return { ok: false, error: emceeInsertError?.message || "Unable to create emcee." };
  }

  const imageFile = formData.get("image") as File | null;
  if (imageFile && imageFile.size > 0) {
    const metadata = metadataFromForm(formData);
    if (!validateMetadata(metadata)) {
      return {
        ok: false,
        error: "Avatar credit and source URL are required when uploading an avatar.",
      };
    }

    const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `emcees/${createdEmcee.id}/avatar/${slug}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, imageFile, {
        contentType: imageFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload avatar." };
    }

    const { data: publicUrlData } = supabase.storage
      .from("images")
      .getPublicUrl(filePath);

    const { data: imageRecord, error: imageInsertError } = await supabase
      .from("images")
      .upsert(
        [
          {
            file_name: imageFile.name || `${slug}.${fileExt}`,
            storage_path: filePath,
            public_url: publicUrlData.publicUrl,
            file_size_bytes: imageFile.size || null,
            alt_text: metadata.alt_text,
            caption: metadata.caption,
            credit: metadata.credit,
            source_url: metadata.source_url,
          },
        ],
        { onConflict: "storage_path" },
      )
      .select("id")
      .single();

    if (imageInsertError || !imageRecord) {
      return { ok: false, error: imageInsertError?.message || "Unable to save image metadata." };
    }

    const { error: avatarUpdateError } = await supabase
      .from("emcees")
      .update({ avatar_id: imageRecord.id })
      .eq("id", createdEmcee.id);

    if (avatarUpdateError) {
      return { ok: false, error: avatarUpdateError.message || "Unable to link avatar." };
    }
  }

  const crewLinks = parseCrewLinks(formData.get("crews_json"));
  if (crewLinks.length > 0) {
    const { error: crewsInsertError } = await supabase
      .from("emcee_crews")
      .insert(crewLinks.map((crew) => ({ ...crew, emcee_id: createdEmcee.id })));

    if (crewsInsertError) {
      return { ok: false, error: crewsInsertError.message || "Unable to save crew memberships." };
    }
  }

  revalidateTag("emcees", {});
  revalidatePath("/admin/emcees");
  revalidatePath("/emcees");

  return { ok: true, id: createdEmcee.id };
}

export async function updateEmceeAction(formData: FormData): Promise<EmceeActionResult> {
  const supabase = await createClient();

  const emcee_id = String(formData.get("emcee_id") || "").trim();
  if (!emcee_id) {
    return { ok: false, error: "Emcee ID is required." };
  }

  const slug = String(formData.get("slug") || "").trim();
  const stage_name = String(formData.get("stage_name") || "").trim();
  const real_name = String(formData.get("full_name") || "").trim();
  const aliases = parseAliases(formData.get("aliases"));
  const hometown = String(formData.get("hometown") || "").trim();
  const bio = String(formData.get("bio") || "").trim();
  const birthdate = String(formData.get("birthdate") || "").trim();
  const death_date = String(formData.get("death_date") || "").trim();
  const gender_identity = String(formData.get("gender_identity") || "").trim() || "male";
  const status = String(formData.get("status") || "").trim().toLowerCase();

  if (!stage_name || !slug) {
    return { ok: false, error: "Stage name and slug are required." };
  }

  if (!validateStatus(status)) {
    return {
      ok: false,
      error: "Roster status must be one of: published, unlisted, or draft.",
    };
  }

  const { data: existingEmcee, error: existingEmceeError } = await supabase
    .from("emcees")
    .select("id, avatar_id")
    .eq("id", emcee_id)
    .single();

  if (existingEmceeError || !existingEmcee) {
    return { ok: false, error: existingEmceeError?.message || "Emcee not found." };
  }

  const imageFile = formData.get("image") as File | null;
  const removeAvatar = formData.get("remove_avatar") === "true";
  const metadata = metadataFromForm(formData);
  let avatarImageId: string | null = null;

  if (removeAvatar && existingEmcee.avatar_id) {
    const { data: oldImage } = await supabase
      .from("images")
      .select("storage_path")
      .eq("id", existingEmcee.avatar_id)
      .single();

    if (oldImage?.storage_path) {
      await supabase.storage.from("images").remove([oldImage.storage_path]);
    }

    await supabase.from("images").delete().eq("id", existingEmcee.avatar_id);
  }

  if (!removeAvatar && existingEmcee.avatar_id && (!imageFile || imageFile.size === 0)) {
    if (!validateMetadata(metadata)) {
      return { ok: false, error: "Avatar credit and source URL are required." };
    }

    const { error: metadataUpdateError } = await supabase
      .from("images")
      .update({
        alt_text: metadata.alt_text,
        caption: metadata.caption,
        credit: metadata.credit,
        source_url: metadata.source_url,
      })
      .eq("id", existingEmcee.avatar_id);

    if (metadataUpdateError) {
      return { ok: false, error: "Unable to update image metadata." };
    }
  }

  if (!removeAvatar && imageFile && imageFile.size > 0) {
    if (!validateMetadata(metadata)) {
      return {
        ok: false,
        error: "Avatar credit and source URL are required when uploading an avatar.",
      };
    }

    let oldStoragePath: string | null = null;
    if (existingEmcee.avatar_id) {
      const { data: oldImage } = await supabase
        .from("images")
        .select("storage_path")
        .eq("id", existingEmcee.avatar_id)
        .single();
      oldStoragePath = oldImage?.storage_path || null;
    }

    const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `emcees/${emcee_id}/avatar/${slug}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, imageFile, {
        contentType: imageFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload avatar." };
    }

    if (oldStoragePath && oldStoragePath !== filePath) {
      await supabase.storage.from("images").remove([oldStoragePath]);
    }

    const { data: publicUrlData } = supabase.storage
      .from("images")
      .getPublicUrl(filePath);

    if (existingEmcee.avatar_id) {
      const { data: imageRecord, error: imageUpdateError } = await supabase
        .from("images")
        .update({
          file_name: imageFile.name || `${slug}.${fileExt}`,
          storage_path: filePath,
          public_url: publicUrlData.publicUrl,
          file_size_bytes: imageFile.size || null,
          alt_text: metadata.alt_text || null,
          caption: metadata.caption || null,
          credit: metadata.credit || null,
          source_url: metadata.source_url || null,
        })
        .eq("id", existingEmcee.avatar_id)
        .select("id")
        .single();

      if (imageUpdateError || !imageRecord) {
        return { ok: false, error: imageUpdateError?.message || "Unable to save image metadata." };
      }

      avatarImageId = imageRecord.id;
    } else {
      const { data: imageRecord, error: imageInsertError } = await supabase
        .from("images")
        .upsert(
          [
            {
              file_name: imageFile.name || `${slug}.${fileExt}`,
              storage_path: filePath,
              public_url: publicUrlData.publicUrl,
              file_size_bytes: imageFile.size || null,
              alt_text: metadata.alt_text || null,
              caption: metadata.caption || null,
              credit: metadata.credit || null,
              source_url: metadata.source_url || null,
            },
          ],
          { onConflict: "storage_path" },
        )
        .select("id")
        .single();

      if (imageInsertError || !imageRecord) {
        return { ok: false, error: imageInsertError?.message || "Unable to save image metadata." };
      }

      avatarImageId = imageRecord.id;
    }
  }

  const emceePayload: Record<string, unknown> = {
    slug,
    stage_name,
    real_name: real_name || null,
    aliases,
    hometown: hometown || null,
    bio_markdown: bio || null,
    birthdate: birthdate || null,
    death_date: death_date || null,
    gender_identity: gender_identity || null,
    status,
    socials: parseSocials(formData.get("socials_json")).reduce((acc, curr) => {
      acc[curr.platform_name] = curr.url;
      return acc;
    }, {} as Record<string, string>),
  };

  if (removeAvatar && existingEmcee.avatar_id) {
    emceePayload.avatar_id = null;
  } else if (avatarImageId) {
    emceePayload.avatar_id = avatarImageId;
  }

  const { error: emceeUpdateError } = await supabase
    .from("emcees")
    .update(emceePayload)
    .eq("id", emcee_id)
    .single();

  if (emceeUpdateError) {
    return { ok: false, error: emceeUpdateError.message || "Unable to update emcee." };
  }

  const crewLinks = parseCrewLinks(formData.get("crews_json"));
  const { error: crewsDeleteError } = await supabase
    .from("emcee_crews")
    .delete()
    .eq("emcee_id", emcee_id);

  if (crewsDeleteError) {
    return { ok: false, error: crewsDeleteError.message || "Unable to update crew memberships." };
  }

  if (crewLinks.length > 0) {
    const { error: crewsInsertError } = await supabase
      .from("emcee_crews")
      .insert(crewLinks.map((crew) => ({ ...crew, emcee_id })));

    if (crewsInsertError) {
      return { ok: false, error: crewsInsertError.message || "Unable to update crew memberships." };
    }
  }

  revalidateTag("emcees", {});
  revalidatePath("/admin/emcees");
  revalidatePath("/emcees");

  return { ok: true, id: emcee_id };
}

export async function updateEmceeCrewsAction(formData: FormData): Promise<EmceeActionResult> {
  const supabase = await createClient();

  const emcee_id = String(formData.get("emcee_id") || "").trim();
  if (!emcee_id) {
    return { ok: false, error: "Emcee ID is required." };
  }

  const crewLinks = parseCrewLinks(formData.get("crews_json"));

  const { error: crewsDeleteError } = await supabase
    .from("emcee_crews")
    .delete()
    .eq("emcee_id", emcee_id);

  if (crewsDeleteError) {
    return {
      ok: false,
      error: crewsDeleteError.message || "Unable to update crew memberships.",
    };
  }

  if (crewLinks.length > 0) {
    const { error: crewsInsertError } = await supabase
      .from("emcee_crews")
      .insert(crewLinks.map((crew) => ({ ...crew, emcee_id })));

    if (crewsInsertError) {
      return {
        ok: false,
        error: crewsInsertError.message || "Unable to update crew memberships.",
      };
    }
  }

  return { ok: true, id: emcee_id };
}

type MergeEmceesResult =
  | { ok: true; mergedParticipants: number; mergedJudges: number }
  | { ok: false; error: string };

export async function mergeEmceesAction(formData: FormData): Promise<MergeEmceesResult> {
  const supabase = await createClient();

  const sourceId = String(formData.get("source_emcee_id") || "").trim();
  const targetId = String(formData.get("target_emcee_id") || "").trim();

  if (!sourceId || !targetId) {
    return { ok: false, error: "Both source and target emcee IDs are required." };
  }

  if (sourceId === targetId) {
    return { ok: false, error: "Source and target emcees must be different." };
  }

  // 1. Fetch the source emcee's stage_name to preserve it as billed_as
  const { data: sourceEmcee, error: sourceError } = await supabase
    .from("emcees")
    .select("id, stage_name, real_name")
    .eq("id", sourceId)
    .single();

  if (sourceError || !sourceEmcee) {
    return { ok: false, error: sourceError?.message || "Source emcee not found." };
  }

  const { data: targetEmcee, error: targetError } = await supabase
    .from("emcees")
    .select("id, stage_name")
    .eq("id", targetId)
    .single();

  if (targetError || !targetEmcee) {
    return { ok: false, error: targetError?.message || "Target emcee not found." };
  }

  const sourceName = sourceEmcee.stage_name || sourceEmcee.real_name || "Unknown";

  // 2. Update battle_participants: re-point emcee_id and preserve billed_as
  // First, get all participants referencing the source emcee
  const { data: participants, error: pFetchError } = await supabase
    .from("battle_participants")
    .select("id, billed_as")
    .eq("emcee_id", sourceId);

  if (pFetchError) {
    return { ok: false, error: pFetchError.message || "Unable to fetch battle participants." };
  }

  let mergedParticipants = 0;
  if (participants && participants.length > 0) {
    for (const participant of participants) {
      const updatePayload: Record<string, unknown> = {
        emcee_id: targetId,
      };
      // Only set billed_as if it's currently empty — preserve existing billed_as
      if (!participant.billed_as) {
        updatePayload.billed_as = sourceName;
      }

      const { error: pUpdateError } = await supabase
        .from("battle_participants")
        .update(updatePayload)
        .eq("id", participant.id);

      if (pUpdateError) {
        return {
          ok: false,
          error: `Unable to update participant ${participant.id}: ${pUpdateError.message}`,
        };
      }
      mergedParticipants++;
    }
  }

  // 3. Update judges: re-point emcee_id
  const { data: judges, error: jFetchError } = await supabase
    .from("judges")
    .select("id")
    .eq("emcee_id", sourceId);

  let mergedJudges = 0;
  if (!jFetchError && judges && judges.length > 0) {
    const { error: jUpdateError } = await supabase
      .from("judges")
      .update({ emcee_id: targetId })
      .eq("emcee_id", sourceId);

    if (jUpdateError) {
      return { ok: false, error: jUpdateError.message || "Unable to update judge records." };
    }
    mergedJudges = judges.length;
  }

  // 4. Update tournament placements
  await supabase
    .from("tournament_placements")
    .update({ emcee_id: targetId })
    .eq("emcee_id", sourceId);

  // 5. Merge crew memberships (transfer, skip duplicates)
  const { data: targetCrews } = await supabase
    .from("emcee_crews")
    .select("crew_id")
    .eq("emcee_id", targetId);

  const targetCrewIds = new Set((targetCrews || []).map((c) => c.crew_id));

  const { data: sourceCrews } = await supabase
    .from("emcee_crews")
    .select("crew_id, is_active_member")
    .eq("emcee_id", sourceId);

  if (sourceCrews && sourceCrews.length > 0) {
    const newCrews = sourceCrews.filter((c) => !targetCrewIds.has(c.crew_id));
    if (newCrews.length > 0) {
      await supabase
        .from("emcee_crews")
        .insert(newCrews.map((c) => ({ emcee_id: targetId, crew_id: c.crew_id, is_active_member: c.is_active_member })));
    }
    // Clean up source crew links
    await supabase.from("emcee_crews").delete().eq("emcee_id", sourceId);
  }

  // 6. Transfer socials
  const { data: sourceSocialsRow } = await supabase
    .from("emcees")
    .select("socials")
    .eq("id", sourceId)
    .single();

  const sourceSocialsObj = sourceSocialsRow?.socials as Record<string, string> | undefined;

  if (sourceSocialsObj && Object.keys(sourceSocialsObj).length > 0) {
    const { data: targetSocialsRow } = await supabase
      .from("emcees")
      .select("socials")
      .eq("id", targetId)
      .single();

    const targetSocialsObj = targetSocialsRow?.socials as Record<string, string> | undefined || {};

    const mergedSocials = { ...sourceSocialsObj, ...targetSocialsObj }; // target overrides source if conflict
    
    await supabase
      .from("emcees")
      .update({ socials: mergedSocials })
      .eq("id", targetId);
  }

  // 7. Soft-delete the source emcee (set to draft since check constraint only allows published/unlisted/draft)
  const { error: deleteError } = await supabase
    .from("emcees")
    .update({ status: "draft" })
    .eq("id", sourceId);

  if (deleteError) {
    return { ok: false, error: deleteError.message || "Unable to mark source emcee as merged." };
  }

  return { ok: true, mergedParticipants, mergedJudges };
}

export async function deleteEmceeAction(emceeId: string): Promise<EmceeActionResult> {
  const supabase = await createClient();

  if (!emceeId) {
    return { ok: false, error: "Emcee ID is required." };
  }

  // Safety check: ensure emcee has no battle participants
  const { count: battleCount } = await supabase
    .from("battle_participants")
    .select("id", { count: "exact", head: true })
    .eq("emcee_id", emceeId);

  if (battleCount && battleCount > 0) {
    return { ok: false, error: "Cannot delete an emcee that has battle records." };
  }

  // Safety check: ensure emcee is not a judge
  const { count: judgeCount } = await supabase
    .from("judges")
    .select("id", { count: "exact", head: true })
    .eq("emcee_id", emceeId);

  if (judgeCount && judgeCount > 0) {
    return { ok: false, error: "Cannot delete an emcee that has judge records." };
  }

  // Safety check: ensure not referenced in tournaments
  const { count: tournamentCount } = await supabase
    .from("tournament_placements")
    .select("tournament_id", { count: "exact", head: true })
    .eq("emcee_id", emceeId);

  if (tournamentCount && tournamentCount > 0) {
    return { ok: false, error: "Cannot delete an emcee referenced in tournaments." };
  }

  // Safety check: ensure not a battle host
  const { count: hostCount } = await supabase
    .from("battles")
    .select("id", { count: "exact", head: true })
    .eq("host_id", emceeId);

  if (hostCount && hostCount > 0) {
    return { ok: false, error: "Cannot delete an emcee that is a battle host." };
  }

  await supabase.from("emcee_crews").delete().eq("emcee_id", emceeId);
  await supabase.from("emcee_tags").delete().eq("emcee_id", emceeId);
  await supabase.from("transcriptions").delete().eq("emcee_id", emceeId);

  // Delete avatar image if exists
  const { data: emcee } = await supabase
    .from("emcees")
    .select("avatar_id")
    .eq("id", emceeId)
    .single();

  if (emcee?.avatar_id) {
    const { data: image } = await supabase
      .from("images")
      .select("storage_path")
      .eq("id", emcee.avatar_id)
      .single();

    // Unlink avatar first
    await supabase.from("emcees").update({ avatar_id: null }).eq("id", emceeId);

    if (image?.storage_path) {
      await supabase.storage.from("images").remove([image.storage_path]);
    }
    await supabase.from("images").delete().eq("id", emcee.avatar_id);
  }

  // Delete the emcee
  const { error: deleteError } = await supabase
    .from("emcees")
    .delete()
    .eq("id", emceeId);

  if (deleteError) {
    return { ok: false, error: deleteError.message || "Unable to delete emcee." };
  }

  return { ok: true, id: emceeId };
}

export type CreateDraftEmceeResult =
  | { ok: true; data: { id: string; stage_name: string; slug: string } }
  | { ok: false; error: string };

export async function createDraftEmceeAction(stageName: string): Promise<CreateDraftEmceeResult> {
  const cleanName = normalizeStageName(stageName);
  if (!cleanName) {
    return { ok: false, error: "Stage name is required." };
  }

  const supabase = createAdminClient();

  try {
    // 1. Check if an emcee with this stage name already exists (case-insensitive)
    const { data: existing } = await supabase
      .from("emcees")
      .select("id, stage_name, slug")
      .ilike("stage_name", cleanName)
      .maybeSingle();

    if (existing) {
      return {
        ok: true,
        data: {
          id: existing.id,
          stage_name: existing.stage_name || cleanName,
          slug: existing.slug,
        },
      };
    }

    // 2. Generate slug
    let emceeSlug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    if (!emceeSlug) {
      emceeSlug = `emcee-${Math.random().toString(36).substring(2, 7)}`;
    }

    // 3. Collision check on slug
    const { data: duplicateSlug } = await supabase
      .from("emcees")
      .select("id")
      .eq("slug", emceeSlug)
      .maybeSingle();

    if (duplicateSlug) {
      emceeSlug = `${emceeSlug}-${Math.random().toString(36).substring(2, 6)}`;
    }

    // 4. Insert draft emcee
    const { data: newEmcee, error: insertError } = await supabase
      .from("emcees")
      .insert([
        {
          stage_name: cleanName,
          slug: emceeSlug,
          status: "draft",
        },
      ])
      .select("id, stage_name, slug")
      .single();

    if (insertError || !newEmcee) {
      return { ok: false, error: insertError?.message || "Failed to create draft emcee." };
    }

    revalidateTag("emcees", {});
    revalidatePath("/admin/emcees");
    revalidatePath("/emcees");

    return {
      ok: true,
      data: {
        id: newEmcee.id,
        stage_name: newEmcee.stage_name || cleanName,
        slug: newEmcee.slug,
      },
    };
  } catch (err: unknown) {
    console.error("Error creating draft emcee:", err);
    const message = err instanceof Error ? err.message : "Failed to create draft emcee.";
    return { ok: false, error: message };
  }
}

export interface PublishEmceesCheckResult {
  ok: boolean;
  count: number;
  promotedEmcees: { id: string; stage_name: string }[];
  error?: string;
}

/**
 * Scans for all draft emcees who have at least one published battle,
 * and promotes their status to 'published'.
 */
export async function publishEmceesWithPublishedBattlesAction(): Promise<PublishEmceesCheckResult> {
  try {
    const supabase = await createClient();

    // 1. Find all draft emcees who have at least one published battle
    const { data: draftEmcees, error: selectErr } = await supabase
      .from("emcees")
      .select("id, stage_name, battle_participants!inner(battle:battles!inner(status))")
      .eq("status", "draft")
      .eq("battle_participants.battle.status", "published");

    if (selectErr) {
      return { ok: false, count: 0, promotedEmcees: [], error: selectErr.message };
    }

    if (!draftEmcees || draftEmcees.length === 0) {
      return { ok: true, count: 0, promotedEmcees: [] };
    }

    // De-duplicate emcee IDs
    const uniqueEmcees = Array.from(
      new Map(draftEmcees.map((e: any) => [e.id, { id: e.id, stage_name: e.stage_name }])).values()
    );
    const ids = uniqueEmcees.map((e) => e.id);

    // 2. Promote to published
    const { error: updateErr } = await supabase
      .from("emcees")
      .update({ status: "published", updated_at: new Date().toISOString() })
      .in("id", ids)
      .eq("status", "draft");

    if (updateErr) {
      return { ok: false, count: 0, promotedEmcees: [], error: updateErr.message };
    }

    try {
      revalidateTag("emcees", {});
      revalidatePath("/admin/emcees");
      revalidatePath("/emcees");
      revalidatePath("/emcees/all");
    } catch {
      // Safe outside Next.js request context
    }

    return {
      ok: true,
      count: uniqueEmcees.length,
      promotedEmcees: uniqueEmcees,
    };
  } catch (err: unknown) {
    console.error("Error in publishEmceesWithPublishedBattlesAction:", err);
    const message = err instanceof Error ? err.message : "Failed to reconcile and publish emcees.";
    return { ok: false, count: 0, promotedEmcees: [], error: message };
  }
}
