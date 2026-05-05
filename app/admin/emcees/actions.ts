"use server";

import { createClient } from "@/lib/supabase/server";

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
  return !!metadata.alt_text && !!metadata.caption && !!metadata.credit && !!metadata.source_url;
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
  const debutYearRaw = String(formData.get("debut_year") || "").trim();
  const debut_year = debutYearRaw ? Number(debutYearRaw) : null;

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
    debut_year,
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
        error: "All avatar metadata fields are required when uploading an avatar.",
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

  const socials = parseSocials(formData.get("socials_json"));
  if (socials.length > 0) {
    const { error: socialsInsertError } = await supabase
      .from("emcee_socials")
      .insert(socials.map((social) => ({ ...social, emcee_id: createdEmcee.id })));

    if (socialsInsertError) {
      return { ok: false, error: socialsInsertError.message || "Unable to save social links." };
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
  const debutYearRaw = String(formData.get("debut_year") || "").trim();
  const debut_year = debutYearRaw ? Number(debutYearRaw) : null;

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
      return { ok: false, error: "All avatar metadata fields are required." };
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
        error: "All avatar metadata fields are required when uploading an avatar.",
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
    debut_year,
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

  const socials = parseSocials(formData.get("socials_json"));
  const { error: socialsDeleteError } = await supabase
    .from("emcee_socials")
    .delete()
    .eq("emcee_id", emcee_id);

  if (socialsDeleteError) {
    return { ok: false, error: socialsDeleteError.message || "Unable to update social links." };
  }

  if (socials.length > 0) {
    const { error: socialsInsertError } = await supabase
      .from("emcee_socials")
      .insert(socials.map((social) => ({ ...social, emcee_id })));

    if (socialsInsertError) {
      return { ok: false, error: socialsInsertError.message || "Unable to update social links." };
    }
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