"use server";

import { createClient } from "@/lib/supabase/server";

type EventActionResult =
  | { ok: true }
  | { ok: false; error: string };

function stringOrNull(value: FormDataEntryValue | null): string | null {
  const parsed = String(value || "").trim();
  return parsed || null;
}

function intOrNull(value: FormDataEntryValue | null): number | null {
  const parsed = String(value || "").trim();
  if (!parsed) {
    return null;
  }

  const num = Number(parsed);
  return Number.isFinite(num) ? num : null;
}

function validateStatus(status: string) {
  return new Set(["published", "unlisted", "draft"]).has(status);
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
  return !!metadata.alt_text && !!metadata.caption && !!metadata.credit && !!metadata.source_url;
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

async function hasEditionConflict(
  supabase: any,
  seriesId: string | null,
  editionNumber: number | null,
  excludeEventId?: string,
) {
  if (!seriesId || !editionNumber) {
    return false;
  }

  let query = supabase
    .from("events")
    .select("id")
    .eq("series_id", seriesId)
    .eq("edition_number", editionNumber)
    .limit(1);

  if (excludeEventId) {
    query = query.neq("id", excludeEventId);
  }

  const { data, error } = await query;
  if (error) {
    return false;
  }

  return (data?.length || 0) > 0;
}

export async function createEventAction(formData: FormData): Promise<EventActionResult> {
  const supabase = await createClient();

  const event_name = String(formData.get("event_name") || "").trim();
  const slug = stringOrNull(formData.get("slug"));
  const league_id = stringOrNull(formData.get("league_id"));
  const series_id = stringOrNull(formData.get("series_id"));
  const division_id = stringOrNull(formData.get("division_id"));
  const parent_event_id = stringOrNull(formData.get("parent_event_id"));
  const venue_name = stringOrNull(formData.get("venue_name"));
  const address = stringOrNull(formData.get("address"));
  const google_maps_url = stringOrNull(formData.get("google_maps_url"));
  const city = stringOrNull(formData.get("city"));
  const country = stringOrNull(formData.get("country")) || "Philippines";
  const start_date = stringOrNull(formData.get("start_date"));
  const end_date = stringOrNull(formData.get("end_date"));
  const edition_number = intOrNull(formData.get("edition_number"));
  const status = String(formData.get("status") || "published").trim().toLowerCase();

  if (!event_name) {
    return { ok: false, error: "Event name is required." };
  }

  if (!validateStatus(status)) {
    return {
      ok: false,
      error: "Publishing status must be one of: published, unlisted, or draft.",
    };
  }

  if (start_date && end_date && end_date < start_date) {
    return { ok: false, error: "End date cannot be earlier than start date." };
  }

  if (edition_number !== null && (!Number.isInteger(edition_number) || edition_number < 1)) {
    return {
      ok: false,
      error: "Edition number must be a positive whole number.",
    };
  }

  if (await hasEditionConflict(supabase, series_id, edition_number)) {
    return {
      ok: false,
      error: "Edition number already exists for the selected event series.",
    };
  }

  const imageFile = formData.get("image") as File | null;
  const metadata = metadataFromForm(formData);
  const posterFile = formData.get("poster_image") as File | null;
  const posterMetadata = posterMetadataFromForm(formData);

  if (imageFile && imageFile.size > 0 && !validateMetadata(metadata)) {
    return {
      ok: false,
      error: "All logo metadata fields are required when uploading a logo.",
    };
  }

  if (posterFile && posterFile.size > 0 && !validateMetadata(posterMetadata)) {
    return {
      ok: false,
      error: "All poster metadata fields are required when uploading a poster.",
    };
  }

  const { data: createdEvent, error: createError } = await supabase
    .from("events")
    .insert([
      {
        event_name,
        slug,
        league_id,
        series_id,
        division_id,
        parent_event_id,
        venue_name,
        address,
        google_maps_url,
        city,
        country,
        start_date,
        end_date,
        edition_number,
        status,
      },
    ])
    .select("id")
    .single();

  if (createError || !createdEvent) {
    return { ok: false, error: createError?.message || "Unable to create event." };
  }

  if (imageFile && imageFile.size > 0) {
    const resolvedEventId = createdEvent.id;
    const baseFileName = sanitizeForStorageFileName(event_name) || resolvedEventId;

    const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `events/${resolvedEventId}/logo/${baseFileName}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, imageFile, {
        contentType: imageFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload event logo." };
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
      .from("events")
      .update({ logo_id: imageRecord.id })
      .eq("id", resolvedEventId);

    if (logoUpdateError) {
      return { ok: false, error: logoUpdateError.message || "Unable to link event logo." };
    }
  }

  if (posterFile && posterFile.size > 0) {
    const resolvedEventId = createdEvent.id;
    const baseFileName = sanitizeForStorageFileName(event_name) || resolvedEventId;

    const fileExt = posterFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `events/${resolvedEventId}/poster/${baseFileName}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, posterFile, {
        contentType: posterFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload event poster." };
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
      .from("events")
      .update({ poster_id: imageRecord.id })
      .eq("id", resolvedEventId);

    if (posterUpdateError) {
      return { ok: false, error: posterUpdateError.message || "Unable to link event poster." };
    }
  }

  return { ok: true };
}

export async function updateEventAction(formData: FormData): Promise<EventActionResult> {
  const supabase = await createClient();

  const event_id = String(formData.get("event_id") || "").trim();
  if (!event_id) {
    return { ok: false, error: "Event ID is required." };
  }

  const event_name = String(formData.get("event_name") || "").trim();
  const slug = stringOrNull(formData.get("slug"));
  const league_id = stringOrNull(formData.get("league_id"));
  const series_id = stringOrNull(formData.get("series_id"));
  const division_id = stringOrNull(formData.get("division_id"));
  const parent_event_id = stringOrNull(formData.get("parent_event_id"));
  const venue_name = stringOrNull(formData.get("venue_name"));
  const address = stringOrNull(formData.get("address"));
  const google_maps_url = stringOrNull(formData.get("google_maps_url"));
  const city = stringOrNull(formData.get("city"));
  const country = stringOrNull(formData.get("country")) || "Philippines";
  const start_date = stringOrNull(formData.get("start_date"));
  const end_date = stringOrNull(formData.get("end_date"));
  const edition_number = intOrNull(formData.get("edition_number"));
  const status = String(formData.get("status") || "published").trim().toLowerCase();

  if (!event_name) {
    return { ok: false, error: "Event name is required." };
  }

  if (!validateStatus(status)) {
    return {
      ok: false,
      error: "Publishing status must be one of: published, unlisted, or draft.",
    };
  }

  if (start_date && end_date && end_date < start_date) {
    return { ok: false, error: "End date cannot be earlier than start date." };
  }

  if (edition_number !== null && (!Number.isInteger(edition_number) || edition_number < 1)) {
    return {
      ok: false,
      error: "Edition number must be a positive whole number.",
    };
  }

  if (await hasEditionConflict(supabase, series_id, edition_number, event_id)) {
    return {
      ok: false,
      error: "Edition number already exists for the selected event series.",
    };
  }

  const { data: existingEvent, error: existingEventError } = await supabase
    .from("events")
    .select("id, logo_id, poster_id")
    .eq("id", event_id)
    .single();

  if (existingEventError || !existingEvent) {
    return { ok: false, error: existingEventError?.message || "Event not found." };
  }

  const imageFile = formData.get("image") as File | null;
  const removeLogo = formData.get("remove_logo") === "true";
  const metadata = metadataFromForm(formData);
  const posterFile = formData.get("poster_image") as File | null;
  const removePoster = formData.get("remove_poster") === "true";
  const posterMetadata = posterMetadataFromForm(formData);
  let logoImageId: string | null = null;
  let posterImageId: string | null = null;

  if (removeLogo && existingEvent.logo_id) {
    const { data: oldImage } = await supabase
      .from("images")
      .select("storage_path")
      .eq("id", existingEvent.logo_id)
      .single();

    if (oldImage?.storage_path) {
      await supabase.storage.from("images").remove([oldImage.storage_path]);
    }

    await supabase.from("images").delete().eq("id", existingEvent.logo_id);
  }

  if (!removeLogo && existingEvent.logo_id && (!imageFile || imageFile.size === 0)) {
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
      .eq("id", existingEvent.logo_id);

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
    if (existingEvent.logo_id) {
      const { data: oldImage } = await supabase
        .from("images")
        .select("storage_path")
        .eq("id", existingEvent.logo_id)
        .single();
      oldStoragePath = oldImage?.storage_path || null;
    }

    const baseFileName = sanitizeForStorageFileName(event_name) || event_id;
    const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `events/${event_id}/logo/${baseFileName}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, imageFile, {
        contentType: imageFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload event logo." };
    }

    if (oldStoragePath && oldStoragePath !== filePath) {
      await supabase.storage.from("images").remove([oldStoragePath]);
    }

    const { data: publicUrlData } = supabase.storage
      .from("images")
      .getPublicUrl(filePath);

    if (existingEvent.logo_id) {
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
        .eq("id", existingEvent.logo_id)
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

  if (removePoster && existingEvent.poster_id) {
    const { data: oldImage } = await supabase
      .from("images")
      .select("storage_path")
      .eq("id", existingEvent.poster_id)
      .single();

    if (oldImage?.storage_path) {
      await supabase.storage.from("images").remove([oldImage.storage_path]);
    }

    await supabase.from("images").delete().eq("id", existingEvent.poster_id);
  }

  if (!removePoster && existingEvent.poster_id && (!posterFile || posterFile.size === 0)) {
    if (!validateMetadata(posterMetadata)) {
      return { ok: false, error: "All poster metadata fields are required." };
    }

    const { error: metadataUpdateError } = await supabase
      .from("images")
      .update({
        alt_text: posterMetadata.alt_text,
        caption: posterMetadata.caption,
        credit: posterMetadata.credit,
        source_url: posterMetadata.source_url,
      })
      .eq("id", existingEvent.poster_id);

    if (metadataUpdateError) {
      return { ok: false, error: "Unable to update poster metadata." };
    }
  }

  if (!removePoster && posterFile && posterFile.size > 0) {
    if (!validateMetadata(posterMetadata)) {
      return {
        ok: false,
        error: "All poster metadata fields are required when uploading a poster.",
      };
    }

    let oldStoragePath: string | null = null;
    if (existingEvent.poster_id) {
      const { data: oldImage } = await supabase
        .from("images")
        .select("storage_path")
        .eq("id", existingEvent.poster_id)
        .single();
      oldStoragePath = oldImage?.storage_path || null;
    }

    const baseFileName = sanitizeForStorageFileName(event_name) || event_id;
    const fileExt = posterFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `events/${event_id}/poster/${baseFileName}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, posterFile, {
        contentType: posterFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message || "Unable to upload event poster." };
    }

    if (oldStoragePath && oldStoragePath !== filePath) {
      await supabase.storage.from("images").remove([oldStoragePath]);
    }

    const { data: publicUrlData } = supabase.storage
      .from("images")
      .getPublicUrl(filePath);

    if (existingEvent.poster_id) {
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
        .eq("id", existingEvent.poster_id)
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

  const { error } = await supabase
    .from("events")
    .update({
      event_name,
      slug,
      league_id,
      series_id,
      division_id,
      parent_event_id,
      venue_name,
      address,
      google_maps_url,
      city,
      country,
      start_date,
      end_date,
      edition_number,
      status,
      ...(removeLogo && existingEvent.logo_id ? { logo_id: null } : {}),
      ...(logoImageId ? { logo_id: logoImageId } : {}),
      ...(removePoster && existingEvent.poster_id ? { poster_id: null } : {}),
      ...(posterImageId ? { poster_id: posterImageId } : {}),
    })
    .eq("id", event_id)
    .single();

  if (error) {
    return { ok: false, error: error.message || "Unable to update event." };
  }

  return { ok: true };
}
