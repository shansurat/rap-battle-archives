"use server";

import { createClient } from "@/lib/supabase/server";

type LeagueActionResult =
  | { ok: true }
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
          platform_name: String(social.platform || "").trim(),
          url: String(social.url || "").trim(),
        };
      })
      .filter((s) => s.platform_name && s.url);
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

function validateType(type: string) {
  return new Set([
    "league",
    "media_production",
    "promoter",
    "community",
    "platform",
  ]).has(type);
}

function validateOperatingStatus(status: string) {
  return new Set(["active", "hiatus", "defunct", "unknown"]).has(status);
}

export async function createLeagueAction(formData: FormData): Promise<LeagueActionResult> {
  const supabase = await createClient();

  const name = String(formData.get("name") || "").trim();
  const aliases = parseAliases(formData.get("aliases"));
  const slug = String(formData.get("slug") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const status = String(formData.get("status") || "published").trim();
  const founder = String(formData.get("founder") || "").trim();
  const country = String(formData.get("country") || "").trim();
  const yearRaw = String(formData.get("year_established") || "").trim();
  const year_established = yearRaw ? Number(yearRaw) : null;
  const organization_type = String(formData.get("organization_type") || "league").trim();
  const operating_status = String(formData.get("operating_status") || "unknown").trim();

  if (!name || !slug) {
    return { ok: false, error: "Organization name and slug are required." };
  }

  if (!validateStatus(status)) {
    return {
      ok: false,
      error: "Publishing status must be one of: published, unlisted, or draft.",
    };
  }

  if (!validateType(organization_type)) {
    return {
      ok: false,
      error: "Invalid organization type.",
    };
  }

  if (!validateOperatingStatus(operating_status)) {
    return {
      ok: false,
      error: "Invalid operating status.",
    };
  }

  const imageFile = formData.get("image") as File | null;
  const metadata = metadataFromForm(formData);
  if (imageFile && imageFile.size > 0 && !validateMetadata(metadata)) {
    return {
      ok: false,
      error: "All logo metadata fields are required when uploading a logo.",
    };
  }

  const { data: createdLeague, error: leagueInsertError } = await supabase
    .from("organizations")
    .insert([
      {
        name,
        aliases,
        slug,
        description: description || null,
        status,
        founder: founder || null,
        country: country || null,
        year_established,
        organization_type,
        operating_status,
      },
    ])
    .select("id")
    .single();

  if (leagueInsertError || !createdLeague) {
    return { ok: false, error: leagueInsertError?.message || "Unable to create organization." };
  }

  if (imageFile && imageFile.size > 0) {
    const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `organizations/${createdLeague.id}/logo/${slug}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, imageFile, {
        contentType: imageFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload organization logo." };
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
      return { ok: false, error: imageInsertError?.message || "Unable to save logo metadata." };
    }

    const { error: logoUpdateError } = await supabase
      .from("organizations")
      .update({ logo_id: imageRecord.id })
      .eq("id", createdLeague.id);

    if (logoUpdateError) {
      return { ok: false, error: logoUpdateError.message || "Unable to link organization logo." };
    }
  }

  const socials = parseSocials(formData.get("socials_json"));
  if (socials.length > 0) {
    const { error: socialsInsertError } = await supabase
      .from("organization_socials")
      .insert(socials.map((social) => ({ ...social, organization_id: createdLeague.id })));

    if (socialsInsertError) {
      return { ok: false, error: socialsInsertError.message || "Unable to save social links." };
    }
  }

  return { ok: true };
}

export async function updateLeagueAction(formData: FormData): Promise<LeagueActionResult> {
  const supabase = await createClient();

  const organization_id = String(formData.get("organization_id") || "").trim();
  if (!organization_id) {
    return { ok: false, error: "Organization ID is required." };
  }

  const name = String(formData.get("name") || "").trim();
  const aliases = parseAliases(formData.get("aliases"));
  const slug = String(formData.get("slug") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const status = String(formData.get("status") || "published").trim();
  const founder = String(formData.get("founder") || "").trim();
  const country = String(formData.get("country") || "").trim();
  const yearRaw = String(formData.get("year_established") || "").trim();
  const year_established = yearRaw ? Number(yearRaw) : null;
  const organization_type = String(formData.get("organization_type") || "league").trim();
  const operating_status = String(formData.get("operating_status") || "unknown").trim();

  if (!name || !slug) {
    return { ok: false, error: "Organization name and slug are required." };
  }

  if (!validateStatus(status)) {
    return {
      ok: false,
      error: "Publishing status must be one of: published, unlisted, or draft.",
    };
  }

  if (!validateType(organization_type)) {
    return {
      ok: false,
      error: "Invalid organization type.",
    };
  }

  if (!validateOperatingStatus(operating_status)) {
    return {
      ok: false,
      error: "Invalid operating status.",
    };
  }

  const { data: existingLeague, error: existingLeagueError } = await supabase
    .from("organizations")
    .select("id, logo_id")
    .eq("id", organization_id)
    .single();

  if (existingLeagueError || !existingLeague) {
    return { ok: false, error: existingLeagueError?.message || "Organization not found." };
  }

  const imageFile = formData.get("image") as File | null;
  const removeLogo = formData.get("remove_logo") === "true";
  const metadata = metadataFromForm(formData);
  let logoImageId: string | null = null;

  if (removeLogo && existingLeague.logo_id) {
    const { data: oldImage } = await supabase
      .from("images")
      .select("storage_path")
      .eq("id", existingLeague.logo_id)
      .single();

    if (oldImage?.storage_path) {
      await supabase.storage.from("images").remove([oldImage.storage_path]);
    }

    await supabase.from("images").delete().eq("id", existingLeague.logo_id);
  }

  if (!removeLogo && existingLeague.logo_id && (!imageFile || imageFile.size === 0)) {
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
      .eq("id", existingLeague.logo_id);

    if (metadataUpdateError) {
      return { ok: false, error: "Unable to update logo metadata." };
    }
  }

  if (!removeLogo && imageFile && imageFile.size > 0) {
    if (!validateMetadata(metadata)) {
      return {
        ok: false,
        error: "All logo metadata fields are required when uploading a logo.",
      };
    }

    let oldStoragePath: string | null = null;
    if (existingLeague.logo_id) {
      const { data: oldImage } = await supabase
        .from("images")
        .select("storage_path")
        .eq("id", existingLeague.logo_id)
        .single();
      oldStoragePath = oldImage?.storage_path || null;
    }

    const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `organizations/${organization_id}/logo/${slug}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, imageFile, {
        contentType: imageFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload organization logo." };
    }

    if (oldStoragePath && oldStoragePath !== filePath) {
      await supabase.storage.from("images").remove([oldStoragePath]);
    }

    const { data: publicUrlData } = supabase.storage
      .from("images")
      .getPublicUrl(filePath);

    if (existingLeague.logo_id) {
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
        .eq("id", existingLeague.logo_id)
        .select("id")
        .single();

      if (imageUpdateError || !imageRecord) {
        return { ok: false, error: imageUpdateError?.message || "Unable to save logo metadata." };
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
        return { ok: false, error: imageInsertError?.message || "Unable to save logo metadata." };
      }

      logoImageId = imageRecord.id;
    }
  }

  const leaguePayload: Record<string, unknown> = {
    name,
    aliases,
    slug,
    description: description || null,
    status,
    founder: founder || null,
    country: country || null,
    year_established,
    organization_type,
    operating_status,
  };

  if (removeLogo && existingLeague.logo_id) {
    leaguePayload.logo_id = null;
  } else if (logoImageId) {
    leaguePayload.logo_id = logoImageId;
  }

  const { error: leagueUpdateError } = await supabase
    .from("organizations")
    .update(leaguePayload)
    .eq("id", organization_id)
    .single();

  if (leagueUpdateError) {
    return { ok: false, error: leagueUpdateError.message || "Unable to update organization." };
  }

  const socials = parseSocials(formData.get("socials_json"));
  const { error: socialsDeleteError } = await supabase
    .from("organization_socials")
    .delete()
    .eq("organization_id", organization_id);

  if (socialsDeleteError) {
    return { ok: false, error: socialsDeleteError.message || "Unable to update social links." };
  }

  if (socials.length > 0) {
    const { error: socialsInsertError } = await supabase
      .from("organization_socials")
      .insert(socials.map((social) => ({ ...social, organization_id })));

    if (socialsInsertError) {
      return { ok: false, error: socialsInsertError.message || "Unable to update social links." };
    }
  }

  return { ok: true };
}