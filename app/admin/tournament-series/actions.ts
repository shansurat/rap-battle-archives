"use server";

import { createClient } from "@/lib/supabase/server";

type TournamentSeriesActionResult =
  | { ok: true }
  | { ok: false; error: string };

const VALID_STATUSES = new Set(["published", "unlisted", "draft"]);

function stringOrNull(value: FormDataEntryValue | null): string | null {
  const normalized = String(value || "").trim();
  return normalized ? normalized : null;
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

function validateMetadata(metadata: ReturnType<typeof metadataFromForm>) {
  return !!metadata.alt_text && !!metadata.caption && !!metadata.credit && !!metadata.source_url;
}

function sanitizeForStorageFileName(value: string) {
  return value
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "") || "logo";
}

async function deleteLogoRecord(supabase: Awaited<ReturnType<typeof createClient>>, logoId: string) {
  const { data: oldImage } = await supabase
    .from("images")
    .select("storage_path")
    .eq("id", logoId)
    .single();

  if (oldImage?.storage_path) {
    await supabase.storage.from("images").remove([oldImage.storage_path]);
  }

  await supabase.from("images").delete().eq("id", logoId);
}

async function uploadTournamentSeriesLogo(options: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  imageFile: File;
  slug: string;
  tournamentSeriesId: string;
  metadata: ReturnType<typeof metadataFromForm>;
}) {
  const { supabase, imageFile, slug, tournamentSeriesId, metadata } = options;
  const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
  const safeSlug = sanitizeForStorageFileName(slug || tournamentSeriesId);
  const filePath = `tournament-series/${tournamentSeriesId}/logo/${safeSlug}.${fileExt}`;

  const { error: uploadError } = await supabase.storage.from("images").upload(filePath, imageFile, {
    contentType: imageFile.type || "image/jpeg",
    upsert: true,
  });

  if (uploadError) {
    return { ok: false as const, error: uploadError.message || "Unable to upload tournament series logo." };
  }

  const { data: publicUrlData } = supabase.storage.from("images").getPublicUrl(filePath);

  const { data: imageRecord, error: imageInsertError } = await supabase
    .from("images")
    .upsert(
      [
        {
          file_name: imageFile.name || `${safeSlug}.${fileExt}`,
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
    return { ok: false as const, error: imageInsertError?.message || "Unable to save tournament series logo metadata." };
  }

  return { ok: true as const, imageId: imageRecord.id };
}

export async function createTournamentSeriesAction(
  formData: FormData,
): Promise<TournamentSeriesActionResult> {
  const supabase = await createClient();

  const organization_id = stringOrNull(formData.get("organization_id"));
  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim().toLowerCase();
  const status = normalizeStatus(formData.get("status"));
  const description = stringOrNull(formData.get("description"));
  const imageFile = formData.get("image") as File | null;
  const removeLogo = formData.get("remove_logo") === "true";
  const metadata = metadataFromForm(formData);

  if (!name) {
    return { ok: false, error: "Tournament series name is required." };
  }

  if (!organization_id) {
    return { ok: false, error: "Organization is required." };
  }

  const slugError = validateSlug(slug);
  if (slugError) {
    return { ok: false, error: slugError };
  }

  if (imageFile && imageFile.size > 0 && !validateMetadata(metadata)) {
    return {
      ok: false,
      error: "All logo metadata fields are required when uploading a logo.",
    };
  }

  const payload = {
    organization_id,
    name,
    slug,
    status,
    description,
  };

  const { error } = await supabase.from("tournament_series").insert([payload]);

  if (error) {
    return {
      ok: false,
      error: error.message || "Unable to create tournament series.",
    };
  }

  if (!removeLogo && imageFile && imageFile.size > 0) {
    const { data: createdTournamentSeries } = await supabase
      .from("tournament_series")
      .select("id")
      .eq("slug", slug)
      .single();

    if (!createdTournamentSeries?.id) {
      return { ok: false, error: "Unable to resolve created tournament series." };
    }

    const uploadResult = await uploadTournamentSeriesLogo({
      supabase,
      imageFile,
      slug,
      tournamentSeriesId: createdTournamentSeries.id,
      metadata,
    });

    if (!uploadResult.ok) {
      return { ok: false, error: uploadResult.error };
    }

    const { error: logoUpdateError } = await supabase
      .from("tournament_series")
      .update({ logo_id: uploadResult.imageId })
      .eq("id", createdTournamentSeries.id);

    if (logoUpdateError) {
      return { ok: false, error: logoUpdateError.message || "Unable to link tournament series logo." };
    }
  }

  return { ok: true };
}

export async function updateTournamentSeriesAction(
  formData: FormData,
): Promise<TournamentSeriesActionResult> {
  const supabase = await createClient();

  const tournament_series_id = String(formData.get("tournament_series_id") || "").trim();
  if (!tournament_series_id) {
    return { ok: false, error: "Tournament series ID is required." };
  }

  const organization_id = stringOrNull(formData.get("organization_id"));
  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim().toLowerCase();
  const status = normalizeStatus(formData.get("status"));
  const description = stringOrNull(formData.get("description"));
  const imageFile = formData.get("image") as File | null;
  const removeLogo = formData.get("remove_logo") === "true";
  const metadata = metadataFromForm(formData);

  if (!name) {
    return { ok: false, error: "Tournament series name is required." };
  }

  if (!organization_id) {
    return { ok: false, error: "Organization is required." };
  }

  const slugError = validateSlug(slug);
  if (slugError) {
    return { ok: false, error: slugError };
  }

  if (imageFile && imageFile.size > 0 && !validateMetadata(metadata)) {
    return {
      ok: false,
      error: "All logo metadata fields are required when uploading a logo.",
    };
  }

  const { data: existingTournamentSeries, error: existingTournamentSeriesError } = await supabase
    .from("tournament_series")
    .select("id, logo_id")
    .eq("id", tournament_series_id)
    .single();

  if (existingTournamentSeriesError || !existingTournamentSeries) {
    return {
      ok: false,
      error: existingTournamentSeriesError?.message || "Tournament series not found.",
    };
  }

  const payload = {
    organization_id,
    name,
    slug,
    status,
    description,
  };

  const { error } = await supabase
    .from("tournament_series")
    .update(payload)
    .eq("id", tournament_series_id);

  if (error) {
    return {
      ok: false,
      error: error.message || "Unable to update tournament series.",
    };
  }

  if (removeLogo && existingTournamentSeries.logo_id) {
    await deleteLogoRecord(supabase, existingTournamentSeries.logo_id);

    const { error: removeLogoUpdateError } = await supabase
      .from("tournament_series")
      .update({ logo_id: null })
      .eq("id", tournament_series_id);

    if (removeLogoUpdateError) {
      return {
        ok: false,
        error: removeLogoUpdateError.message || "Unable to remove tournament series logo.",
      };
    }

    return { ok: true };
  }

  if (!removeLogo && imageFile && imageFile.size > 0) {
    const uploadResult = await uploadTournamentSeriesLogo({
      supabase,
      imageFile,
      slug,
      tournamentSeriesId: tournament_series_id,
      metadata,
    });

    if (!uploadResult.ok) {
      return { ok: false, error: uploadResult.error };
    }

    const { error: logoUpdateError } = await supabase
      .from("tournament_series")
      .update({ logo_id: uploadResult.imageId })
      .eq("id", tournament_series_id);

    if (logoUpdateError) {
      return {
        ok: false,
        error: logoUpdateError.message || "Unable to link tournament series logo.",
      };
    }

    if (existingTournamentSeries.logo_id) {
      await deleteLogoRecord(supabase, existingTournamentSeries.logo_id);
    }

    return { ok: true };
  }

  if (!removeLogo && existingTournamentSeries.logo_id) {
    const { error: metadataUpdateError } = await supabase
      .from("images")
      .update({
        alt_text: metadata.alt_text,
        caption: metadata.caption,
        credit: metadata.credit,
        source_url: metadata.source_url,
      })
      .eq("id", existingTournamentSeries.logo_id);

    if (metadataUpdateError) {
      return { ok: false, error: "Unable to update tournament series logo metadata." };
    }
  }

  return { ok: true };
}
