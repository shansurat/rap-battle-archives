"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import Fuse from "fuse.js";
import { extractEventFromPosterImage, PosterExtractionResult } from "@/lib/admin/poster-extractor";
import {
  createEmceeMatcher,
  matchEmcee,
  matchLeague,
  ResolvedEmceeMatch,
  ResolvedLeagueMatch,
  EmceeDictionaryItem,
  LeagueDictionaryItem,
} from "@/lib/admin/entity-matcher";
import { battleSlugFromTitle } from "@/lib/utils/battle-slug";

export interface ResolvedMatchupSide {
  team_side: string; // "a", "b", "c", "d", "e", "f", ...
  label?: string | null;
  participants: ResolvedEmceeMatch[];
}

export interface ResolvedMatchupItem {
  temp_id: string;
  sides: ResolvedMatchupSide[];
  match_format: string;
  vocal_format: string;
  day_label?: string | null;
  tournament_id?: string | null;
  tournament_name?: string | null;
  tournament_stage?: string | null;
  is_promo?: boolean;
  is_tryout?: boolean;
  name: string;
  candidate_slug: string;
}

export interface AnalyzePosterResult {
  extraction: PosterExtractionResult;
  matchedLeague: ResolvedLeagueMatch | null;
  resolvedMatchups: ResolvedMatchupItem[];
  stats: {
    totalBattles: number;
    totalParticipants: number;
    matchedParticipants: number;
    unmatchedParticipants: number;
  };
}

export interface BulkPosterBattlePayload {
  name: string;
  slug: string;
  match_format: string;
  vocal_format: string;
  primary_language?: string | null;
  day_label?: string | null;
  division_id?: string | null;
  tournament_id?: string | null;
  tournament_stage?: string | null;
  is_promo?: boolean;
  is_tryout?: boolean;
  host_id?: string | null;
  guest_host_name?: string | null;
  winner?: string[] | null;
  status: "published" | "draft" | "unlisted";
  cover_image_alt?: string | null;
  cover_image_caption?: string | null;
  cover_image_credit?: string | null;
  cover_image_source_url?: string | null;
  participants: Array<{
    emcee_id: string;
    team_side: string;
    billed_as?: string | null;
    representing_organization_id?: string | null;
    is_unofficial?: boolean;
  }>;
}

export interface BulkCreateEventPosterPayload {
  event: {
    name: string;
    slug?: string | null;
    organization_id?: string | null;
    series_id?: string | null;
    parent_event_id?: string | null;
    year?: number | null;
    venue_name?: string | null;
    address?: string | null;
    google_maps_url?: string | null;
    city?: string | null;
    country?: string | null;
    description?: string | null;
    status: "published" | "draft" | "unlisted";
  };
  split_config: {
    is_split: boolean;
    days: Array<{
      day_label: string;
      custom_name?: string;
      slug?: string;
      date: string;
      year?: number | null;
      venue_name?: string | null;
      address?: string | null;
      google_maps_url?: string | null;
      city?: string | null;
      country?: string | null;
      description?: string | null;
      status?: "published" | "draft" | "unlisted";
    }>;
    single_date?: string | null;
  };
  battles: BulkPosterBattlePayload[];
  poster_metadata?: {
    credit?: string;
    source_url?: string;
    alt_text?: string;
    caption?: string;
  };
  logo_metadata?: {
    credit?: string;
    source_url?: string;
    alt_text?: string;
    caption?: string;
  };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function sanitizeForStorageFileName(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Step 1 Server Action: Ingests poster image, runs Gemini Vision OCR, and fuzzy matches against Supabase.
 */
export async function analyzeEventPosterAction(
  formData: FormData
): Promise<{ ok: true; data: AnalyzePosterResult } | { ok: false; error: string }> {
  try {
    const file = formData.get("poster_image") as File | null;
    if (!file || file.size === 0) {
      return { ok: false, error: "No poster image file provided." };
    }

    // Convert file buffer to base64
    const buffer = Buffer.from(await file.arrayBuffer());
    const base64 = buffer.toString("base64");
    const mimeType = file.type || "image/jpeg";

    // Call Gemini 2.5 Flash Vision & load lookup dictionaries in parallel
    const supabase = await createClient();

    const [extraction, emceesRes, leaguesRes, tournamentsRes] = await Promise.all([
      extractEventFromPosterImage(base64, mimeType),
      supabase
        .from("emcees")
        .select("id, stage_name, slug, aliases, real_name"),
      supabase
        .from("organizations")
        .select("id, name, slug, aliases"),
      supabase
        .from("tournaments")
        .select("id, name, slug, year"),
    ]);

    if (emceesRes.error) {
      console.error("Failed to fetch emcees for matching:", emceesRes.error);
    }
    if (leaguesRes.error) {
      console.error("Failed to fetch organizations for matching:", leaguesRes.error);
    }
    if (tournamentsRes.error) {
      console.error("Failed to fetch tournaments for matching:", tournamentsRes.error);
    }

    const emcees: EmceeDictionaryItem[] = (emceesRes.data || []).map((e: any) => ({
      id: e.id,
      stage_name: e.stage_name,
      slug: e.slug,
      aliases: e.aliases || [],
      real_name: e.real_name || null,
    }));

    const leagues: LeagueDictionaryItem[] = (leaguesRes.data || []).map((l: any) => ({
      id: l.id,
      name: l.name,
      slug: l.slug,
      aliases: l.aliases || [],
    }));

    const tournaments = (tournamentsRes.data || []).map((t: any) => ({
      id: t.id,
      name: t.name || "",
      slug: t.slug || "",
      year: t.year || null,
    }));

    // Create Matchers
    const emceeMatcher = createEmceeMatcher(emcees);
    const matchedLeague = matchLeague(extraction.league_name, leagues);
    const tournamentMatcher = new Fuse(tournaments, {
      keys: [{ name: "name", weight: 0.8 }, { name: "slug", weight: 0.2 }],
      threshold: 0.45,
    });

    // Resolve each matchup's participants across all sides (1v1, 2v2, 2v1 handicap, 3-way, royal rumble, etc.)
    let totalParticipants = 0;
    let matchedParticipants = 0;

    const resolvedMatchups: ResolvedMatchupItem[] = extraction.matchups.map((m, idx) => {
      const resolvedSides: ResolvedMatchupSide[] = m.sides.map((s) => {
        const participants = s.emcees.map((rawName) => {
          totalParticipants++;
          const match = matchEmcee(rawName, emceeMatcher);
          if (match.confidence !== "unmatched") matchedParticipants++;
          return match;
        });

        return {
          team_side: s.team_side,
          label: s.label || `Side ${s.team_side.toUpperCase()}`,
          participants,
        };
      });

      // Match tournament if extracted
      let matchedTournamentId: string | null = null;
      let matchedTournamentName: string | null = m.tournament_name || null;
      if (m.tournament_name) {
        const tResults = tournamentMatcher.search(m.tournament_name);
        if (tResults.length > 0) {
          matchedTournamentId = tResults[0].item.id;
          matchedTournamentName = tResults[0].item.name;
        }
      }

      // Compose adaptive battle name based on sides
      let battleName = "";
      if (m.name && m.name.trim()) {
        battleName = m.name.trim();
      } else if (resolvedSides.length === 2) {
        const sideAName = resolvedSides[0].participants
          .map((p) => p.matched_stage_name || p.raw_name)
          .join(" & ");
        const sideBName = resolvedSides[1].participants
          .map((p) => p.matched_stage_name || p.raw_name)
          .join(" & ");
        battleName = `${sideAName || "Side A"} vs ${sideBName || "Side B"}`;
        if (m.match_format === "handicap") {
          battleName += " (Handicap)";
        }
      } else if (resolvedSides.length === 3) {
        const names = resolvedSides
          .map((s) => s.participants.map((p) => p.matched_stage_name || p.raw_name).join(" & ") || s.label)
          .filter(Boolean);
        battleName = names.join(" vs ");
      } else if (resolvedSides.length >= 4) {
        const names = resolvedSides
          .map((s) => s.participants.map((p) => p.matched_stage_name || p.raw_name).join(" & ") || s.label)
          .filter(Boolean);
        battleName = `Royal Rumble: ${names.join(" vs ")}`;
      } else {
        battleName = m.raw_text || `Battle ${idx + 1}`;
      }

      const candidate_slug = battleSlugFromTitle(battleName);

      return {
        temp_id: `matchup-${idx}-${Date.now()}`,
        sides: resolvedSides,
        match_format: m.match_format,
        vocal_format: m.vocal_format,
        day_label: m.day_label || null,
        tournament_id: matchedTournamentId,
        tournament_name: matchedTournamentName,
        tournament_stage: m.tournament_stage || null,
        is_promo: m.is_promo,
        is_tryout: m.is_tryout,
        name: battleName,
        candidate_slug,
      };
    });

    return {
      ok: true,
      data: {
        extraction,
        matchedLeague,
        resolvedMatchups,
        stats: {
          totalBattles: resolvedMatchups.length,
          totalParticipants,
          matchedParticipants,
          unmatchedParticipants: totalParticipants - matchedParticipants,
        },
      },
    };
  } catch (err: any) {
    console.error("analyzeEventPosterAction failed:", err);
    return { ok: false, error: err.message || "Failed to analyze event poster." };
  }
}

/**
 * Step 2 Server Action: Atomically saves Event (+ Child Day Events if split) + Battles + Participants + Tournament Link + Poster.
 */
export async function bulkCreateEventFromPosterAction(
  formData: FormData
): Promise<{ ok: true; data: { parentEventId: string; totalBattles: number; isSplit: boolean } } | { ok: false; error: string }> {
  try {
    const rawPayload = formData.get("payload_json");
    if (!rawPayload) {
      return { ok: false, error: "Missing payload data." };
    }

    const payload: BulkCreateEventPosterPayload = JSON.parse(String(rawPayload));
    const posterFile = formData.get("poster_image") as File | null;
    const logoFile = formData.get("logo_image") as File | null;
    const supabase = await createClient();

    const { event, split_config, battles, poster_metadata, logo_metadata } = payload;
    if (!event.name?.trim()) {
      return { ok: false, error: "Event name is required." };
    }

    // 1. Determine base slug
    const baseSlug = event.slug?.trim() ? slugify(event.slug) : slugify(event.name);

    // 2. Create Parent Event first
    const parentEventPayload = {
      event_name: event.name.trim(),
      slug: baseSlug,
      organization_id: event.organization_id || null,
      series_id: event.series_id || null,
      venue_name: event.venue_name || null,
      city: event.city || null,
      address: event.address || null,
      country: event.country || "Philippines",
      google_maps_url: event.google_maps_url || null,
      description: event.description || null,
      year: event.year || (split_config.single_date ? new Date(split_config.single_date).getFullYear() : null),
      date: split_config.is_split ? (split_config.days[0]?.date || null) : (split_config.single_date || null),
      status: event.status || "published",
      parent_event_id: event.parent_event_id || null,
    };

    const { data: parentEvent, error: parentErr } = await supabase
      .from("events")
      .insert([parentEventPayload])
      .select("id, event_name, slug")
      .single();

    if (parentErr || !parentEvent) {
      console.error("Failed to create parent event:", parentErr);
      return { ok: false, error: parentErr?.message || "Failed to create parent event." };
    }

    const parentEventId = parentEvent.id;

    // 3. Handle Poster File Upload if provided
    let posterImageId: string | null = null;
    if (posterFile && posterFile.size > 0) {
      const sanitizedName = sanitizeForStorageFileName(event.name) || parentEventId;
      const fileExt = posterFile.name.split(".").pop()?.toLowerCase() || "jpg";
      const storagePath = `events/${parentEventId}/poster/${sanitizedName}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("images")
        .upload(storagePath, posterFile, {
          contentType: posterFile.type || "image/jpeg",
          upsert: true,
        });

      if (!uploadError) {
        const { data: publicUrlData } = supabase.storage.from("images").getPublicUrl(storagePath);
        const { data: imgRecord, error: imgErr } = await supabase
          .from("images")
          .upsert(
            [
              {
                file_name: `${sanitizedName}.${fileExt}`,
                storage_path: storagePath,
                public_url: `${publicUrlData.publicUrl}?v=${Date.now()}`,
                file_size_bytes: posterFile.size,
                alt_text: poster_metadata?.alt_text || `${event.name} Official Event Poster`,
                caption: poster_metadata?.caption || null,
                credit: poster_metadata?.credit || "Official League Promotion",
                source_url: poster_metadata?.source_url || "https://facebook.com",
              },
            ],
            { onConflict: "storage_path" }
          )
          .select("id")
          .single();

        if (!imgErr && imgRecord) {
          posterImageId = imgRecord.id;
          // Link poster to parent event
          await supabase.from("events").update({ poster_id: posterImageId }).eq("id", parentEventId);
        }
      } else {
        console.warn("Poster upload failed (continuing event creation):", uploadError);
      }
    }

    // 3b. Handle Logo File Upload if provided
    let logoImageId: string | null = null;
    if (logoFile && logoFile.size > 0) {
      const sanitizedLogoName = sanitizeForStorageFileName(`${event.name}-logo`) || `${parentEventId}-logo`;
      const logoExt = logoFile.name.split(".").pop()?.toLowerCase() || "webp";
      const logoStoragePath = `events/${parentEventId}/logo/${sanitizedLogoName}.${logoExt}`;

      const { error: logoUploadErr } = await supabase.storage
        .from("images")
        .upload(logoStoragePath, logoFile, {
          contentType: logoFile.type || "image/webp",
          upsert: true,
        });

      if (!logoUploadErr) {
        const { data: publicUrlData } = supabase.storage.from("images").getPublicUrl(logoStoragePath);
        const { data: logoRecord, error: logoErr } = await supabase
          .from("images")
          .upsert(
            [
              {
                file_name: `${sanitizedLogoName}.${logoExt}`,
                storage_path: logoStoragePath,
                public_url: `${publicUrlData.publicUrl}?v=${Date.now()}`,
                file_size_bytes: logoFile.size,
                alt_text: logo_metadata?.alt_text || `${event.name} Official Logo`,
                caption: logo_metadata?.caption || null,
                credit: logo_metadata?.credit || "Official League Promotion",
                source_url: logo_metadata?.source_url || "https://facebook.com",
              },
            ],
            { onConflict: "storage_path" }
          )
          .select("id")
          .single();

        if (!logoErr && logoRecord) {
          logoImageId = logoRecord.id;
          await supabase.from("events").update({ logo_id: logoImageId }).eq("id", parentEventId);
        }
      } else {
        console.warn("Logo upload failed (continuing event creation):", logoUploadErr);
      }
    }

    // 4. If split_config.is_split is true, create child day events
    const dayEventIdMap: Record<string, string> = {}; // key: day_label -> child event id

    if (split_config.is_split && split_config.days.length > 0) {
      for (const day of split_config.days) {
        const childName =
          day.custom_name?.trim() || `${event.name.trim()} (${day.day_label})`;
        const childSlug =
          day.slug?.trim() || `${baseSlug}-${slugify(day.day_label)}`;

        const { data: childEvent, error: childErr } = await supabase
          .from("events")
          .insert([
            {
              event_name: childName,
              slug: childSlug,
              organization_id: event.organization_id || null,
              venue_name: day.venue_name?.trim() || null,
              city: day.city?.trim() || null,
              address: day.address?.trim() || null,
              country: day.country?.trim() || "Philippines",
              google_maps_url: day.google_maps_url?.trim() || null,
              description: day.description?.trim() || null,
              date: day.date || null,
              year:
                day.year ||
                (day.date ? new Date(day.date).getFullYear() : event.year) ||
                null,
              status: day.status || event.status || "published",
              parent_event_id: parentEventId,
              series_id: event.series_id || null,
              poster_id: null,
              logo_id: null,
            },
          ])
          .select("id")
          .single();

        if (childErr) {
          console.error(`Failed to create child event for ${day.day_label}:`, childErr);
        } else if (childEvent) {
          dayEventIdMap[day.day_label.toLowerCase().trim()] = childEvent.id;
        }
      }
    }

    // 5. Batch Insert Battles
    let totalBattlesCreated = 0;

    for (let i = 0; i < battles.length; i++) {
      const b = battles[i];
      // Resolve which event_id this battle belongs to
      let assignedEventId = parentEventId;
      if (split_config.is_split && b.day_label) {
        const cleanDay = b.day_label.toLowerCase().trim();
        if (dayEventIdMap[cleanDay]) {
          assignedEventId = dayEventIdMap[cleanDay];
        }
      }

      // Generate battle slug with collision prevention
      let candidateSlug = b.slug ? slugify(b.slug) : slugify(b.name);
      if (!candidateSlug) candidateSlug = `battle-${i + 1}`;

      // Check if slug exists in DB
      const { data: existingBattle } = await supabase
        .from("battles")
        .select("id")
        .eq("slug", candidateSlug)
        .maybeSingle();

      if (existingBattle) {
        candidateSlug = `${candidateSlug}-${Date.now().toString().slice(-4)}`;
      }

      const battlePayload = {
        name: b.name.trim() || null,
        slug: candidateSlug,
        event_id: assignedEventId,
        match_format: b.match_format || "1v1",
        vocal_format: b.vocal_format || "a_cappella",
        primary_language: b.primary_language || "Tagalog",
        is_promo: Boolean(b.is_promo),
        is_tryout: Boolean(b.is_tryout),
        division_id: b.division_id || null,
        host_id: b.host_id || null,
        guest_host_name: b.guest_host_name || null,
        winner: b.winner || null,
        status: b.status || "published",
      };

      const { data: createdBattle, error: battleErr } = await supabase
        .from("battles")
        .insert([battlePayload])
        .select("id")
        .single();

      if (battleErr || !createdBattle) {
        console.error(`Failed to insert battle "${b.name}":`, battleErr);
        continue;
      }

      totalBattlesCreated++;

      // Handle battle cover image if uploaded
      const coverFile = formData.get(`battle_cover_${i}`) as File | null;
      if (coverFile && coverFile.size > 0) {
        const coverFileName = slugify(b.name || `battle-${i + 1}`);
        const coverExt = coverFile.name.split(".").pop()?.toLowerCase() || "webp";
        const coverPath = `battles/${createdBattle.id}/cover/${Date.now()}-${coverFileName}.${coverExt}`;

        const { error: coverUploadErr } = await supabase.storage
          .from("images")
          .upload(coverPath, coverFile, {
            contentType: coverFile.type || "image/webp",
            upsert: true,
          });

        if (!coverUploadErr) {
          const { data: coverUrlData } = supabase.storage.from("images").getPublicUrl(coverPath);
          const { data: coverImgRecord } = await supabase
            .from("images")
            .insert([
              {
                file_name: `${coverFileName}.${coverExt}`,
                storage_path: coverPath,
                public_url: coverUrlData.publicUrl,
                file_size_bytes: coverFile.size || null,
                alt_text: b.cover_image_alt || `${b.name || "Battle"} cover image`,
                caption: b.cover_image_caption || null,
                credit: b.cover_image_credit || "Official League Promotion",
                source_url: b.cover_image_source_url || "https://facebook.com",
              },
            ])
            .select("id")
            .single();

          if (coverImgRecord) {
            await supabase
              .from("battles")
              .update({ cover_image_id: coverImgRecord.id })
              .eq("id", createdBattle.id);
          }
        }
      }

      // Link tournament if tournament_id is present
      if (b.tournament_id) {
        const { error: tourneyLinkErr } = await supabase
          .from("tournament_battles")
          .insert({
            tournament_id: b.tournament_id,
            battle_id: createdBattle.id,
            stage: b.tournament_stage || null,
          });

        if (tourneyLinkErr) {
          console.error(`Failed to link battle "${b.name}" to tournament:`, tourneyLinkErr);
        }
      }

      // Insert participants with their respective team_side ("a", "b", "c", "d", etc.)
      if (Array.isArray(b.participants) && b.participants.length > 0) {
        const participantRows = b.participants
          .filter((p) => p.emcee_id)
          .map((p) => ({
            battle_id: createdBattle.id,
            emcee_id: p.emcee_id,
            team_side: p.team_side || "a",
            billed_as: p.billed_as || null,
            representing_organization_id: p.representing_organization_id || null,
            is_unofficial: Boolean(p.is_unofficial),
          }));

        if (participantRows.length > 0) {
          const { error: partErr } = await supabase
            .from("battle_participants")
            .insert(participantRows);
          if (partErr) {
            console.error(`Failed to insert participants for battle "${b.name}":`, partErr);
          }
        }
      }

      // Link poster to battle in battle_posters junction
      if (posterImageId) {
        await supabase.from("battle_posters").insert([
          {
            battle_id: createdBattle.id,
            image_id: posterImageId,
            is_main: true,
            sort_order: 0,
          },
        ]);
      }
    }

    // Revalidate paths
    revalidatePath("/admin/events");
    revalidatePath("/admin/battles");

    return {
      ok: true,
      data: {
        parentEventId,
        totalBattles: totalBattlesCreated,
        isSplit: split_config.is_split,
      },
    };
  } catch (err: any) {
    console.error("bulkCreateEventFromPosterAction error:", err);
    return { ok: false, error: err.message || "Failed to persist event and battles." };
  }
}
