"use server";

import { createClient } from "@/lib/supabase/server";

type CrewActionResult =
  | { ok: true }
  | { ok: false; error: string };

function parseAliases(value: FormDataEntryValue | null): string[] | null {
  const aliasesStr = String(value || "").trim();
  return aliasesStr
    ? aliasesStr.split(",").map((a) => a.trim()).filter(Boolean)
    : null;
}

function parseSocials(value: FormDataEntryValue | null): Array<{ platform: string; url: string }> {
  try {
    const raw = JSON.parse(String(value || "[]"));
    if (!Array.isArray(raw)) {
      return [];
    }

    return raw
      .map((s: unknown) => {
        const social = (s || {}) as Record<string, unknown>;
        return {
          platform: String(social.platform || "").trim(),
          url: String(social.url || "").trim(),
        };
      })
      .filter((s) => s.platform && s.url);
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

export async function createCrewAction(formData: FormData): Promise<CrewActionResult> {
  const supabase = await createClient();

  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim();
  const aliases = parseAliases(formData.get("aliases"));
  const region = String(formData.get("region") || "").trim();
  const country = String(formData.get("country") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const foundedYearRaw = String(formData.get("founded_year") || "").trim();
  const founded_year = foundedYearRaw ? Number(foundedYearRaw) : null;
  const is_active = formData.get("is_active") === "true";
  const status = String(formData.get("status") || "published").trim();

  if (!name || !slug) {
    return { ok: false, error: "Crew name and slug are required." };
  }

  const imageFile = formData.get("image") as File | null;
  const metadata = metadataFromForm(formData);

  if (imageFile && imageFile.size > 0 && !validateMetadata(metadata)) {
    return { ok: false, error: "All logo metadata fields are required when uploading a logo." };
  }

  const crewPayload: Record<string, unknown> = {
    name,
    slug: slug || null,
    status,
    aliases,
    description: description || null,
    region: region || null,
    country: country || null,
    founded_year,
    is_active,
  };

  const { data: createdCrew, error: crewInsertError } = await supabase
    .from("crews")
    .insert([crewPayload])
    .select("id")
    .single();

  if (crewInsertError || !createdCrew) {
    return { ok: false, error: crewInsertError?.message || "Unable to create crew." };
  }

  const crew_id = createdCrew.id;

  if (imageFile && imageFile.size > 0) {
    const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `crews/${crew_id}/logo/${slug}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, imageFile, {
        contentType: imageFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload crew logo." };
    }

    const { data: publicUrlData } = supabase.storage
      .from("images")
      .getPublicUrl(filePath);
    const publicUrl = publicUrlData.publicUrl;

    const { data: imageRecord, error: imageInsertError } = await supabase
      .from("images")
      .upsert(
        [
          {
            file_name: imageFile.name || `${slug}.${fileExt}`,
            storage_path: filePath,
            public_url: publicUrl,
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

    const { error: logoUpdateError } = await supabase
      .from("crews")
      .update({ logo_id: imageRecord.id })
      .eq("id", crew_id);

    if (logoUpdateError) {
      return { ok: false, error: logoUpdateError.message || "Unable to link crew logo." };
    }
  }

  const socials = parseSocials(formData.get("socials_json"));
  if (socials.length > 0) {
    const { error: socialsInsertError } = await supabase
      .from("crew_socials")
      .insert(socials.map((social) => ({ ...social, crew_id })));

    if (socialsInsertError) {
      return { ok: false, error: socialsInsertError.message || "Unable to save social links." };
    }
  }

  return { ok: true };
}

export async function updateCrewAction(formData: FormData): Promise<CrewActionResult> {
  const supabase = await createClient();

  const crew_id = String(formData.get("crew_id") || "").trim();
  if (!crew_id) {
    return { ok: false, error: "Crew ID is required." };
  }

  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim();
  const aliases = parseAliases(formData.get("aliases"));
  const region = String(formData.get("region") || "").trim();
  const country = String(formData.get("country") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const foundedYearRaw = String(formData.get("founded_year") || "").trim();
  const founded_year = foundedYearRaw ? Number(foundedYearRaw) : null;
  const is_active = formData.get("is_active") === "true";
  const status = String(formData.get("status") || "published").trim();

  if (!name || !slug) {
    return { ok: false, error: "Crew name and slug are required." };
  }

  const { data: existingCrew, error: existingCrewError } = await supabase
    .from("crews")
    .select("id, logo_id")
    .eq("id", crew_id)
    .single();

  if (existingCrewError || !existingCrew) {
    return { ok: false, error: existingCrewError?.message || "Crew not found." };
  }

  const imageFile = formData.get("image") as File | null;
  const removeLogo = formData.get("remove_logo") === "true";
  const metadata = metadataFromForm(formData);
  let logoImageId: string | null = null;

  if (removeLogo && existingCrew.logo_id) {
    const { data: oldImage } = await supabase
      .from("images")
      .select("storage_path")
      .eq("id", existingCrew.logo_id)
      .single();

    if (oldImage?.storage_path) {
      await supabase.storage.from("images").remove([oldImage.storage_path]);
    }

    await supabase.from("images").delete().eq("id", existingCrew.logo_id);
  }

  if (!removeLogo && existingCrew.logo_id && (!imageFile || imageFile.size === 0)) {
    if (!validateMetadata(metadata)) {
      return { ok: false, error: "All logo metadata fields are required." };
    }

    const { error: metadataUpdateError } = await supabase
      .from("images")
      .update({
        alt_text: metadata.alt_text,
        caption: metadata.caption,
        credit: metadata.credit,
        source_url: metadata.source_url,
      })
      .eq("id", existingCrew.logo_id);

    if (metadataUpdateError) {
      return { ok: false, error: "Unable to update logo metadata." };
    }
  }

  if (!removeLogo && imageFile && imageFile.size > 0) {
    if (!validateMetadata(metadata)) {
      return { ok: false, error: "All logo metadata fields are required when uploading a logo." };
    }

    let oldStoragePath: string | null = null;
    if (existingCrew.logo_id) {
      const { data: oldImage } = await supabase
        .from("images")
        .select("storage_path")
        .eq("id", existingCrew.logo_id)
        .single();
      oldStoragePath = oldImage?.storage_path || null;
    }

    const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `crews/${crew_id}/logo/${slug}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, imageFile, {
        contentType: imageFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload crew logo." };
    }

    if (oldStoragePath && oldStoragePath !== filePath) {
      await supabase.storage.from("images").remove([oldStoragePath]);
    }

    const { data: publicUrlData } = supabase.storage
      .from("images")
      .getPublicUrl(filePath);
    const publicUrl = publicUrlData.publicUrl;

    if (existingCrew.logo_id) {
      const { data: imageRecord, error: imageUpdateError } = await supabase
        .from("images")
        .update({
          file_name: imageFile.name || `${slug}.${fileExt}`,
          storage_path: filePath,
          public_url: publicUrl,
          file_size_bytes: imageFile.size || null,
          alt_text: metadata.alt_text || null,
          caption: metadata.caption || null,
          credit: metadata.credit || null,
          source_url: metadata.source_url || null,
        })
        .eq("id", existingCrew.logo_id)
        .select("id")
        .single();

      if (imageUpdateError || !imageRecord) {
        return { ok: false, error: imageUpdateError?.message || "Unable to save image metadata." };
      }

      logoImageId = imageRecord.id;
    } else {
      const { data: imageRecord, error: imageInsertError } = await supabase
        .from("images")
        .upsert(
          [
            {
              file_name: imageFile.name || `${slug}.${fileExt}`,
              storage_path: filePath,
              public_url: publicUrl,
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

      logoImageId = imageRecord.id;
    }
  }

  const crewPayload: Record<string, unknown> = {
    name,
    slug: slug || null,
    status,
    aliases,
    region: region || null,
    country: country || null,
    description: description || null,
    founded_year,
    is_active,
  };

  if (removeLogo && existingCrew.logo_id) {
    crewPayload.logo_id = null;
  } else if (logoImageId) {
    crewPayload.logo_id = logoImageId;
  }

  const { error: crewUpdateError } = await supabase
    .from("crews")
    .update(crewPayload)
    .eq("id", crew_id)
    .single();

  if (crewUpdateError) {
    return { ok: false, error: crewUpdateError.message || "Unable to update crew." };
  }

  const socials = parseSocials(formData.get("socials_json"));
  const { error: socialsDeleteError } = await supabase
    .from("crew_socials")
    .delete()
    .eq("crew_id", crew_id);

  if (socialsDeleteError) {
    return { ok: false, error: socialsDeleteError.message || "Unable to update social links." };
  }

  if (socials.length > 0) {
    const { error: socialsInsertError } = await supabase
      .from("crew_socials")
      .insert(socials.map((social) => ({ ...social, crew_id })));

    if (socialsInsertError) {
      return { ok: false, error: socialsInsertError.message || "Unable to update social links." };
    }
  }

  return { ok: true };
}

export async function deleteCrewAction(crewId: string): Promise<CrewActionResult> {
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