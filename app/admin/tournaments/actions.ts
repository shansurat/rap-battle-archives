"use server";

import { updateTag } from "next/cache";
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

  updateTag("battles");
  updateTag("tournaments");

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

  updateTag("battles");
  updateTag("tournaments");

  return { ok: true };
}

// ---------------------------------------------------------------------------
// Generate Bracket – auto-assign stage + match_number to tournament_battles
// ---------------------------------------------------------------------------

type GenerateBracketResult =
  | { ok: true; assigned: number; skipped: number }
  | { ok: false; error: string };

/**
 * Maps a round size (number of matches in that round) to the standard
 * tournament round name.
 *
 *   1 → Finals
 *   2 → Semifinals
 *   4 → Quarterfinals
 *   8 → Round of 16   (each match eliminates one, so 8 matches = 16 entrants)
 *  16 → Round of 32
 *  32 → Round of 64
 *  ...and so on
 */
function roundNameForSize(size: number): string {
  if (size === 1) return "Finals";
  if (size === 2) return "Semifinals";
  if (size === 4) return "Quarterfinals";
  // For larger rounds the convention is "Round of <entrants>" where entrants = 2 × matches
  return `Round of ${size * 2}`;
}

/**
 * Decompose a total number of matches into a bracket of descending round sizes.
 *
 * The largest power-of-two that fits becomes the first round, the remainder
 * is recursively decomposed.
 *
 * Examples:
 *   15 → [8, 4, 2, 1]
 *    7 → [4, 2, 1]
 *    4 → [4]  — but that's just 4 QF matches with no subsequent rounds, which
 *              doesn't make sense.  We actually want [2, 1, 1] or similar.
 *
 * Actually, for a single-elim bracket the round sizes are always powers of 2
 * halving down to 1.  We pick the smallest bracket that can contain all
 * eligible battles.
 *
 * A bracket of depth D has  2^0 + 2^1 + ... + 2^(D-1) = 2^D - 1  total matches.
 * So we find the smallest D such that 2^D - 1 >= totalBattles, then distribute
 * from the largest round downward until we've placed all battles.
 */
function decomposeIntoRounds(total: number): number[] {
  if (total <= 0) return [];
  if (total === 1) return [1];

  // Find the smallest bracket depth where sum of rounds >= total
  let depth = 1;
  while ((1 << depth) - 1 < total) {
    depth += 1;
    if (depth > 10) break; // safety: max 1023 battles
  }

  // Build rounds from largest to smallest: [2^(D-1), 2^(D-2), ..., 2, 1]
  const rounds: number[] = [];
  let remaining = total;

  for (let r = depth - 1; r >= 0 && remaining > 0; r -= 1) {
    const idealSize = 1 << r; // 2^r
    const toPlace = Math.min(idealSize, remaining);
    rounds.push(toPlace);
    remaining -= toPlace;
  }

  return rounds;
}

export async function generateBracketAction(
  tournamentId: string,
): Promise<GenerateBracketResult> {
  const supabase = await createClient();

  if (!tournamentId) {
    return { ok: false, error: "Tournament ID is required." };
  }

  // 1. Fetch all tournament_battles with winner + participant data
  const { data: rawBattles, error: fetchError } = await supabase
    .from("tournament_battles")
    .select(`
      id,
      battle_id,
      stage,
      match_number,
      battle:battle_id(
        id,
        winner,
        battle_participants(
          team_side,
          emcee_id
        )
      )
    `)
    .eq("tournament_id", tournamentId);

  if (fetchError) {
    return { ok: false, error: fetchError.message || "Failed to fetch tournament battles." };
  }

  if (!rawBattles || rawBattles.length === 0) {
    return { ok: false, error: "No battles linked to this tournament." };
  }



  // 2. Separate eligible (has winner) from skipped (no winner)
  type BattleNode = {
    tbId: string;
    battleId: string;
    winners: string[];  // winning team_side values e.g. ["a"]
    winningEmceeIds: string[];
    losingEmceeIds: string[];
    allParticipantEmceeIds: string[];
    participantsByTeam: Map<string, string[]>; // team_side → emcee_ids
  };

  const eligible: BattleNode[] = [];
  const skipped: string[] = [];
  const emptySlotsToDelete: string[] = [];

  for (const tb of rawBattles) {
    const battle = Array.isArray(tb.battle) ? tb.battle[0] : tb.battle;
    if (!battle) {
      emptySlotsToDelete.push(tb.id);
      continue;
    }

    const winnerArr: string[] = Array.isArray(battle.winner) ? battle.winner : [];
    const participants = battle.battle_participants || [];

    if (participants.length === 0) {
      // If there are no participants, it's a completely empty match (or TBD vs TBD).
      // We can skip this as we cannot topologically sort it without participants.
      skipped.push(tb.id);
      continue;
    }

    const participantsByTeam = new Map<string, string[]>();
    const allEmceeIds: string[] = [];

    for (const p of participants) {
      const side = (p.team_side || "").toLowerCase();
      if (!participantsByTeam.has(side)) participantsByTeam.set(side, []);
      if (p.emcee_id) {
        participantsByTeam.get(side)!.push(p.emcee_id);
        allEmceeIds.push(p.emcee_id);
      }
    }

    const normalizedWinners = winnerArr.map((w: string) => w.toLowerCase());
    
    // Determine the winning and losing emcee IDs
    const winningEmceeIds: string[] = [];
    const losingEmceeIds: string[] = [];
    
    for (const [side, emcees] of participantsByTeam.entries()) {
      if (normalizedWinners.includes(side)) {
        winningEmceeIds.push(...emcees);
      } else {
        losingEmceeIds.push(...emcees);
      }
    }

    eligible.push({
      tbId: tb.id,
      battleId: battle.id,
      winners: normalizedWinners,
      winningEmceeIds,
      losingEmceeIds,
      allParticipantEmceeIds: allEmceeIds,
      participantsByTeam,
    });
  }

  if (eligible.length === 0) {
    return { ok: false, error: "No battles with participants found. Cannot generate bracket." };
  }

  // 3. Map emcees to their matches
  const matchesByEmcee = new Map<string, BattleNode[]>();
  const winsByEmcee = new Map<string, BattleNode[]>();

  for (const node of eligible) {
    for (const emceeId of node.allParticipantEmceeIds) {
      if (!matchesByEmcee.has(emceeId)) matchesByEmcee.set(emceeId, []);
      matchesByEmcee.get(emceeId)!.push(node);
    }
    for (const emceeId of node.winningEmceeIds) {
      if (!winsByEmcee.has(emceeId)) winsByEmcee.set(emceeId, []);
      winsByEmcee.get(emceeId)!.push(node);
    }
  }

  // 4. Compute RoundScore for every match to chronologically sort them
  const roundScore = new Map<string, number>();
  const byBattleId = new Map<string, BattleNode>();
  for (const node of eligible) byBattleId.set(node.battleId, node);

  function getRoundScore(battleId: string, visited = new Set<string>()): number {
    if (roundScore.has(battleId)) return roundScore.get(battleId)!;
    if (visited.has(battleId)) return 1; // Cycle detected, fallback
    visited.add(battleId);

    const node = byBattleId.get(battleId)!;
    let maxPreviousScore = 0;

    // If a match has winners, we trace back through the losers to avoid cyclic dependencies.
    // If a match has NO winners (future match), we trace back through ALL participants.
    const emceesToCheck = node.winners.length > 0 ? node.losingEmceeIds : node.allParticipantEmceeIds;

    for (const emceeId of emceesToCheck) {
      const emceeWins = winsByEmcee.get(emceeId) || [];
      for (const winNode of emceeWins) {
        const score = getRoundScore(winNode.battleId, visited);
        if (score > maxPreviousScore) {
          maxPreviousScore = score;
        }
      }
    }

    const score = maxPreviousScore + 1;
    roundScore.set(battleId, score);
    visited.delete(battleId);
    return score;
  }

  for (const node of eligible) {
    getRoundScore(node.battleId);
  }

  // 5. Sort matches chronologically for each emcee and link them
  // nextMatchId maps tbId -> tbId (the match the winner advanced to)
  const nextMatchMap = new Map<string, string | null>();
  
  // Initialize all to null
  for (const node of eligible) {
    nextMatchMap.set(node.tbId, null);
  }

  for (const [emceeId, matches] of matchesByEmcee.entries()) {
    // Sort matches chronologically by RoundScore
    matches.sort((a, b) => roundScore.get(a.battleId)! - roundScore.get(b.battleId)!);

    // For every match EXCEPT the last one, it points to the NEXT match.
    // However, we ONLY set next_match_id if the emcee WON the current match.
    // (If they lost, they are eliminated, and they don't advance to their next match. 
    // Wait, if they lost, they shouldn't HAVE a next match in a single-elim tournament!
    // But if they do due to anomalies, we still only link their win to their next appearance).
    for (let i = 0; i < matches.length - 1; i++) {
      const current = matches[i];
      const next = matches[i + 1];

      if (current.winningEmceeIds.includes(emceeId)) {
        nextMatchMap.set(current.tbId, next.tbId);
      }
    }
  }

  // 6. Determine stage names
  // We determine the true "depth from Finals" by calculating the theoretical size of the tournament
  // based on its widest round (e.g., 8 matches in Round 1 means it's a 16-person, 4-round tournament).
  const scoreCounts = new Map<number, number>();
  for (const score of roundScore.values()) {
    scoreCounts.set(score, (scoreCounts.get(score) || 0) + 1);
  }
  const maxWidth = Math.max(0, ...Array.from(scoreCounts.values()));
  const expectedMaxScore = maxWidth > 0 ? Math.ceil(Math.log2(maxWidth)) + 1 : 1;
  
  const updates: { tbId: string; stage: string; next_match_id: string | null }[] = [];

  for (const node of eligible) {
    const score = roundScore.get(node.battleId)!;
    // Calculate distance from the theoretical Finals (not just the deepest match currently played)
    const distanceToFinal = expectedMaxScore - score; 
    
    let stageName = "Round of " + Math.pow(2, distanceToFinal + 1);
    if (distanceToFinal <= 0) stageName = "Finals";
    if (distanceToFinal === 1) stageName = "Semifinals";
    if (distanceToFinal === 2) stageName = "Quarterfinals";

    updates.push({
      tbId: node.tbId,
      stage: stageName,
      next_match_id: nextMatchMap.get(node.tbId) || null,
    });
  }

  // Add skipped matches with no changes just so we don't crash
  for (const tbId of skipped) {
    updates.push({
      tbId,
      stage: "Unlinked",
      next_match_id: null,
    });
  }

  // 7. Batch update tournament_battles
  const updateErrors: string[] = [];

  for (const update of updates) {
    const { error: updateError } = await supabase
      .from("tournament_battles")
      .update({
        stage: update.stage,
        next_match_id: update.next_match_id,
        match_number: null, // Clear out the legacy positional math
      })
      .eq("id", update.tbId);

    if (updateError) {
      updateErrors.push(`${update.tbId}: ${updateError.message}`);
    }
  }

  if (updateErrors.length > 0) {
    return {
      ok: false,
      error: `Updated ${updates.length - updateErrors.length} battles but ${updateErrors.length} failed: ${updateErrors.slice(0, 3).join("; ")}`,
    };
  }

  // 8. Delete empty placeholder slots
  if (emptySlotsToDelete.length > 0) {
    const { error: deleteError } = await supabase
      .from("tournament_battles")
      .delete()
      .in("id", emptySlotsToDelete);
      
    if (deleteError) {
      console.error("Failed to delete empty slots:", deleteError);
    }
  }

  // 9. Auto-assign Tournament Placements based on Finals
  // First, always clear existing Rank 1 and 2 placements to maintain consistency
  const { error: clearPlacementsError } = await supabase
    .from("tournament_placements")
    .delete()
    .eq("tournament_id", tournamentId)
    .in("placement", [1, 2]);

  if (clearPlacementsError) {
    console.error("Failed to clear old placements:", clearPlacementsError);
  }

  // Find the Finals match
  const finalsUpdate = updates.find((u) => u.stage === "Finals");
  if (finalsUpdate) {
    const finalsNode = eligible.find((n) => n.tbId === finalsUpdate.tbId);
    if (finalsNode && finalsNode.winningEmceeIds.length > 0) {
      const newPlacements = [
        ...finalsNode.winningEmceeIds.map((id) => ({
          tournament_id: tournamentId,
          emcee_id: id,
          placement: 1,
        })),
        ...finalsNode.losingEmceeIds.map((id) => ({
          tournament_id: tournamentId,
          emcee_id: id,
          placement: 2,
        })),
      ];

      if (newPlacements.length > 0) {
        const { error: insertPlacementsError } = await supabase
          .from("tournament_placements")
          .insert(newPlacements);

        if (insertPlacementsError) {
          console.error("Failed to insert new placements:", insertPlacementsError);
        }
      }
    }
  }

  updateTag("battles");
  updateTag("tournaments");

  return {
    ok: true,
    assigned: eligible.length,
    skipped: skipped.length,
  };
}