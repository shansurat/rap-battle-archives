"use server";

import { createClient } from "@/lib/supabase/server";

type TournamentActionResult =
  | { ok: true }
  | { ok: false; error: string };

const VALID_STATUSES = new Set(["published", "unlisted", "draft"]);

function stringOrNull(value: FormDataEntryValue | null): string | null {
  const normalized = String(value || "").trim();
  return normalized ? normalized : null;
}

function intOrNull(value: FormDataEntryValue | null): number | null {
  const normalized = String(value || "").trim();
  if (!normalized) {
    return null;
  }

  const numeric = Number(normalized);
  if (!Number.isFinite(numeric)) {
    return null;
  }

  return Math.trunc(numeric);
}

function normalizeStatus(value: FormDataEntryValue | null): string {
  const status = String(value || "published").trim().toLowerCase();
  return VALID_STATUSES.has(status) ? status : "published";
}

function validateSlug(slug: string): string | null {
  if (!slug) {
    return "Slug is required.";
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return "Slug must contain only lowercase letters, numbers, and hyphens.";
  }

  return null;
}


function metadataFromForm(formData: FormData) {
  return {
    alt_text: String(formData.get("alt_text") || "").trim(),
    caption: String(formData.get("caption") || "").trim(),
    credit: String(formData.get("credit") || "").trim(),
    source_url: String(formData.get("source_url") || "").trim(),
  };
}

function posterMetadataFromForm(formData: FormData) {
  return {
    alt_text: String(formData.get("poster_alt_text") || "").trim(),
    caption: String(formData.get("poster_caption") || "").trim(),
    credit: String(formData.get("poster_credit") || "").trim(),
    source_url: String(formData.get("poster_source_url") || "").trim(),
  };
}

function validateMetadata(metadata: ReturnType<typeof metadataFromForm>) {
  return !!metadata.credit && !!metadata.source_url;
}

function sanitizeForStorageFileName(value: string) {
  const sanitized = value
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

  return sanitized;
}

async function hasTournamentConflict(
  supabase: any,
  seriesId: string | null,
  year: number | null,
  excludeTournamentId?: string,
) {
  if (!seriesId || !year) {
    return false;
  }

  let query = supabase
    .from("tournaments")
    .select("id")
    .eq("series_id", seriesId)
    .eq("year", year)
    .limit(1);

  if (excludeTournamentId) {
    query = query.neq("id", excludeTournamentId);
  }

  const { data, error } = await query;
  if (error) {
    return false;
  }

  return (data?.length || 0) > 0;
}

export async function createTournamentAction(
  formData: FormData,
): Promise<TournamentActionResult> {
  const supabase = await createClient();

  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim().toLowerCase();
  const organization_id = stringOrNull(formData.get("organization_id"));
  const series_id = stringOrNull(formData.get("series_id"));
  const year = intOrNull(formData.get("year"));
  const placementsRaw = stringOrNull(formData.get("placements"));
  let placements: any[] = [];
  try {
    if (placementsRaw) placements = JSON.parse(placementsRaw);
  } catch (e) {
    return { ok: false, error: "Invalid placements data." };
  }
  const imageFile = formData.get("image") as File | null;
  const metadata = metadataFromForm(formData);
  const posterFile = formData.get("poster_image") as File | null;
  const posterMetadata = posterMetadataFromForm(formData);
  const status = normalizeStatus(formData.get("status"));

  if (!name) {
    return { ok: false, error: "Tournament name is required." };
  }

  const slugError = validateSlug(slug);
  if (slugError) {
    return { ok: false, error: slugError };
  }

  if (!organization_id) {
    return { ok: false, error: "Organization is required." };
  }

  if (series_id && (!year || !Number.isInteger(year) || year < 1)) {
    return { ok: false, error: "Year is required for child tournaments." };
  }


  if (await hasTournamentConflict(supabase, series_id, year)) {
    return { ok: false, error: "This tournament series already has an entry for that year." };
  }

  if (imageFile && imageFile.size > 0 && !validateMetadata(metadata)) {
    return {
      ok: false,
      error: "Logo credit and source URL are required when uploading a logo.",
    };
  }

  if (posterFile && posterFile.size > 0 && !validateMetadata(posterMetadata)) {
    return {
      ok: false,
      error: "Poster credit and source URL are required when uploading a poster.",
    };
  }

  const payload = {
    name,
    slug,
    organization_id,
    series_id,
    year,
    status,
  };

  const { data: createdTournament, error } = await supabase
    .from("tournaments")
    .insert([payload])
    .select("id")
    .single();

  if (error || !createdTournament) {
    return {
      ok: false,
      error: error.message || "Unable to create tournament.",
    };
  }

  if (imageFile && imageFile.size > 0) {
    const resolvedTournamentId = createdTournament.id;
    const baseFileName = sanitizeForStorageFileName(name) || resolvedTournamentId;

    const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `tournaments/${resolvedTournamentId}/logo/${baseFileName}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, imageFile, {
        contentType: imageFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload tournament logo." };
    }

    const { data: publicUrlData } = supabase.storage
      .from("images")
      .getPublicUrl(filePath);

    const { data: imageRecord, error: imageInsertError } = await supabase
      .from("images")
      .upsert(
        [
          {
            file_name: `${baseFileName}.${fileExt}`,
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
      .from("tournaments")
      .update({ logo_id: imageRecord.id })
      .eq("id", resolvedTournamentId);

    if (logoUpdateError) {
      return { ok: false, error: logoUpdateError.message || "Unable to link tournament logo." };
    }
  }

  if (posterFile && posterFile.size > 0) {
    const resolvedTournamentId = createdTournament.id;
    const baseFileName = sanitizeForStorageFileName(name) || resolvedTournamentId;

    const fileExt = posterFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `tournaments/${resolvedTournamentId}/poster/${baseFileName}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, posterFile, {
        contentType: posterFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload tournament poster." };
    }

    const { data: publicUrlData } = supabase.storage
      .from("images")
      .getPublicUrl(filePath);

    const { data: imageRecord, error: imageInsertError } = await supabase
      .from("images")
      .upsert(
        [
          {
            file_name: `${baseFileName}.${fileExt}`,
            storage_path: filePath,
            public_url: publicUrlData.publicUrl,
            file_size_bytes: posterFile.size || null,
            alt_text: posterMetadata.alt_text || null,
            caption: posterMetadata.caption || null,
            credit: posterMetadata.credit || null,
            source_url: posterMetadata.source_url || null,
          },
        ],
        { onConflict: "storage_path" },
      )
      .select("id")
      .single();

    if (imageInsertError || !imageRecord) {
      return { ok: false, error: imageInsertError?.message || "Unable to save poster metadata." };
    }

    const { error: posterUpdateError } = await supabase
      .from("tournaments")
      .update({ poster_id: imageRecord.id })
      .eq("id", resolvedTournamentId);

    if (posterUpdateError) {
      return { ok: false, error: posterUpdateError.message || "Unable to link tournament poster." };
    }
  }

  if (placements && placements.length > 0) {
    const recordsToInsert = [];
    for (const p of placements) {
       const placementRank = p.placement;
       if (p.emcee_ids && Array.isArray(p.emcee_ids)) {
         for (const emceeId of p.emcee_ids) {
           if (emceeId) {
             recordsToInsert.push({ tournament_id: createdTournament.id, emcee_id: emceeId, placement: placementRank });
           }
         }
       }
    }
    if (recordsToInsert.length > 0) {
      await supabase.from("tournament_placements").insert(recordsToInsert);
    }
  }

  return { ok: true };
}

export async function updateTournamentAction(
  formData: FormData,
): Promise<TournamentActionResult> {
  const supabase = await createClient();

  const tournament_id = String(formData.get("tournament_id") || "").trim();
  if (!tournament_id) {
    return { ok: false, error: "Tournament ID is required." };
  }

  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim().toLowerCase();
  const organization_id = stringOrNull(formData.get("organization_id"));
  const series_id = stringOrNull(formData.get("series_id"));
  const year = intOrNull(formData.get("year"));
  const placementsRaw = stringOrNull(formData.get("placements"));
  let placements: any[] = [];
  try {
    if (placementsRaw) placements = JSON.parse(placementsRaw);
  } catch (e) {
    return { ok: false, error: "Invalid placements data." };
  }
  const imageFile = formData.get("image") as File | null;
  const removeLogo = formData.get("remove_logo") === "true";
  const metadata = metadataFromForm(formData);
  const posterFile = formData.get("poster_image") as File | null;
  const removePoster = formData.get("remove_poster") === "true";
  const posterMetadata = posterMetadataFromForm(formData);
  const status = normalizeStatus(formData.get("status"));

  if (!name) {
    return { ok: false, error: "Tournament name is required." };
  }

  const slugError = validateSlug(slug);
  if (slugError) {
    return { ok: false, error: slugError };
  }

  if (!organization_id) {
    return { ok: false, error: "Organization is required." };
  }

  if (series_id && (!year || !Number.isInteger(year) || year < 1)) {
    return { ok: false, error: "Year is required for child tournaments." };
  }


  if (await hasTournamentConflict(supabase, series_id, year, tournament_id)) {
    return { ok: false, error: "This tournament series already has an entry for that year." };
  }

  const { data: existingTournament, error: existingTournamentError } = await supabase
    .from("tournaments")
    .select("id, logo_id, poster_id")
    .eq("id", tournament_id)
    .single();

  if (existingTournamentError || !existingTournament) {
    return { ok: false, error: existingTournamentError?.message || "Tournament not found." };
  }

  let logoImageId: string | null = null;
  let posterImageId: string | null = null;

  if (removeLogo && existingTournament.logo_id) {
    const { data: oldImage } = await supabase
      .from("images")
      .select("storage_path")
      .eq("id", existingTournament.logo_id)
      .single();

    if (oldImage?.storage_path) {
      await supabase.storage.from("images").remove([oldImage.storage_path]);
    }

    await supabase.from("images").delete().eq("id", existingTournament.logo_id);
  }

  if (!removeLogo && existingTournament.logo_id && (!imageFile || imageFile.size === 0)) {
    if (!validateMetadata(metadata)) {
      return { ok: false, error: "Logo credit and source URL are required." };
    }

    const { error: metadataUpdateError } = await supabase
      .from("images")
      .update({
        alt_text: metadata.alt_text,
        caption: metadata.caption,
        credit: metadata.credit,
        source_url: metadata.source_url,
      })
      .eq("id", existingTournament.logo_id);

    if (metadataUpdateError) {
      return { ok: false, error: "Unable to update logo metadata." };
    }
  }

  if (!removeLogo && imageFile && imageFile.size > 0) {
    if (!validateMetadata(metadata)) {
      return {
        ok: false,
        error: "Logo credit and source URL are required when uploading a logo.",
      };
    }

    let oldStoragePath: string | null = null;
    if (existingTournament.logo_id) {
      const { data: oldImage } = await supabase
        .from("images")
        .select("storage_path")
        .eq("id", existingTournament.logo_id)
        .single();
      oldStoragePath = oldImage?.storage_path || null;
    }

    const baseFileName = sanitizeForStorageFileName(name) || tournament_id;
    const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `tournaments/${tournament_id}/logo/${baseFileName}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, imageFile, {
        contentType: imageFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload tournament logo." };
    }

    if (oldStoragePath && oldStoragePath !== filePath) {
      await supabase.storage.from("images").remove([oldStoragePath]);
    }

    const { data: publicUrlData } = supabase.storage
      .from("images")
      .getPublicUrl(filePath);

    if (existingTournament.logo_id) {
      const { data: imageRecord, error: imageUpdateError } = await supabase
        .from("images")
        .update({
          file_name: `${baseFileName}.${fileExt}`,
          storage_path: filePath,
          public_url: publicUrlData.publicUrl,
          file_size_bytes: imageFile.size || null,
          alt_text: metadata.alt_text || null,
          caption: metadata.caption || null,
          credit: metadata.credit || null,
          source_url: metadata.source_url || null,
        })
        .eq("id", existingTournament.logo_id)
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
              file_name: `${baseFileName}.${fileExt}`,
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

  if (removePoster && existingTournament.poster_id) {
    const { data: oldImage } = await supabase
      .from("images")
      .select("storage_path")
      .eq("id", existingTournament.poster_id)
      .single();

    if (oldImage?.storage_path) {
      await supabase.storage.from("images").remove([oldImage.storage_path]);
    }

    await supabase.from("images").delete().eq("id", existingTournament.poster_id);
  }

  if (!removePoster && existingTournament.poster_id && (!posterFile || posterFile.size === 0)) {
    if (!validateMetadata(posterMetadata)) {
      return { ok: false, error: "Poster credit and source URL are required." };
    }

    const { error: metadataUpdateError } = await supabase
      .from("images")
      .update({
        alt_text: posterMetadata.alt_text,
        caption: posterMetadata.caption,
        credit: posterMetadata.credit,
        source_url: posterMetadata.source_url,
      })
      .eq("id", existingTournament.poster_id);

    if (metadataUpdateError) {
      return { ok: false, error: "Unable to update poster metadata." };
    }
  }

  if (!removePoster && posterFile && posterFile.size > 0) {
    if (!validateMetadata(posterMetadata)) {
      return {
        ok: false,
        error: "Poster credit and source URL are required when uploading a poster.",
      };
    }

    let oldStoragePath: string | null = null;
    if (existingTournament.poster_id) {
      const { data: oldImage } = await supabase
        .from("images")
        .select("storage_path")
        .eq("id", existingTournament.poster_id)
        .single();
      oldStoragePath = oldImage?.storage_path || null;
    }

    const baseFileName = sanitizeForStorageFileName(name) || tournament_id;
    const fileExt = posterFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `tournaments/${tournament_id}/poster/${baseFileName}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, posterFile, {
        contentType: posterFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload tournament poster." };
    }

    if (oldStoragePath && oldStoragePath !== filePath) {
      await supabase.storage.from("images").remove([oldStoragePath]);
    }

    const { data: publicUrlData } = supabase.storage
      .from("images")
      .getPublicUrl(filePath);

    if (existingTournament.poster_id) {
      const { data: imageRecord, error: imageUpdateError } = await supabase
        .from("images")
        .update({
          file_name: `${baseFileName}.${fileExt}`,
          storage_path: filePath,
          public_url: publicUrlData.publicUrl,
          file_size_bytes: posterFile.size || null,
          alt_text: posterMetadata.alt_text || null,
          caption: posterMetadata.caption || null,
          credit: posterMetadata.credit || null,
          source_url: posterMetadata.source_url || null,
        })
        .eq("id", existingTournament.poster_id)
        .select("id")
        .single();

      if (imageUpdateError || !imageRecord) {
        return { ok: false, error: imageUpdateError?.message || "Unable to save poster metadata." };
      }

      posterImageId = imageRecord.id;
    } else {
      const { data: imageRecord, error: imageInsertError } = await supabase
        .from("images")
        .upsert(
          [
            {
              file_name: `${baseFileName}.${fileExt}`,
              storage_path: filePath,
              public_url: publicUrlData.publicUrl,
              file_size_bytes: posterFile.size || null,
              alt_text: posterMetadata.alt_text || null,
              caption: posterMetadata.caption || null,
              credit: posterMetadata.credit || null,
              source_url: posterMetadata.source_url || null,
            },
          ],
          { onConflict: "storage_path" },
        )
        .select("id")
        .single();

      if (imageInsertError || !imageRecord) {
        return { ok: false, error: imageInsertError?.message || "Unable to save poster metadata." };
      }

      posterImageId = imageRecord.id;
    }
  }

  const payload = {
    name,
    slug,
    organization_id,
    series_id,
    year,
    status,
    ...(removeLogo && existingTournament.logo_id ? { logo_id: null } : {}),
    ...(logoImageId ? { logo_id: logoImageId } : {}),
    ...(removePoster && existingTournament.poster_id ? { poster_id: null } : {}),
    ...(posterImageId ? { poster_id: posterImageId } : {}),
  };

  const { error } = await supabase
    .from("tournaments")
    .update(payload)
    .eq("id", tournament_id);

  if (error) {
    return {
      ok: false,
      error: error.message || "Unable to update tournament.",
    };
  }

  await supabase.from("tournament_placements").delete().eq("tournament_id", tournament_id);
  
  if (placements && placements.length > 0) {
    const recordsToInsert = [];
    for (const p of placements) {
       const placementRank = p.placement;
       if (p.emcee_ids && Array.isArray(p.emcee_ids)) {
         for (const emceeId of p.emcee_ids) {
           if (emceeId) {
             recordsToInsert.push({ tournament_id: tournament_id, emcee_id: emceeId, placement: placementRank });
           }
         }
       }
    }
    if (recordsToInsert.length > 0) {
      await supabase.from("tournament_placements").insert(recordsToInsert);
    }
  }

  return { ok: true };
}