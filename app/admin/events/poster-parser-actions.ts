"use server";

import { createClient } from "@/lib/supabase/server";
import {
  fetchExistingEventDetails,
  matchExistingBattlesInDb,
} from "@/lib/admin/poster-parser-service";
import type {
  ExistingBattleCandidate,
  ExistingEventCandidate,
} from "@/components/admin/modals/poster-generator/types";

export type {
  AnalyzePosterResult,
  BulkCreateEventPosterPayload,
  BulkCreateEventPosterResult,
  BulkPosterBattlePayload,
  ResolvedMatchupItem,
  ResolvedMatchupSide,
} from "@/lib/admin/poster-parser-service";

/**
 * Dynamic re-check action: Checks if a manually edited or newly resolved battle lineup already exists in the DB.
 */
export async function findMatchingBattlesAction(params: {
  sideEmceeIds: string[][];
  allParticipantsResolved: boolean;
  candidateSlug: string;
  matchedEventIds?: string[];
  posterYear?: number | null;
  matchedLeagueId?: string | null;
  matchedLeagueIds?: string[];
}): Promise<{ ok: true; candidates: ExistingBattleCandidate[] } | { ok: false; error: string }> {
  try {
    const supabase = await createClient();
    const map = await matchExistingBattlesInDb(
      supabase,
      [
        {
          key: "single",
          sideEmceeIds: params.sideEmceeIds,
          allParticipantsResolved: params.allParticipantsResolved,
          candidateSlug: params.candidateSlug,
        },
      ],
      {
        matchedEventIds: new Set(params.matchedEventIds || []),
        posterYear: params.posterYear ?? null,
        matchedLeagueId: params.matchedLeagueId ?? null,
        matchedLeagueIds: params.matchedLeagueIds ?? [],
      }
    );
    return { ok: true, candidates: map.get("single") || [] };
  } catch (err: any) {
    console.error("findMatchingBattlesAction failed:", err);
    return { ok: false, error: err.message || "Failed to search existing battles." };
  }
}

/**
 * Fetches an existing event's metadata + child day events when manually selected for linking.
 */
export async function getExistingEventDetailsAction(
  eventId: string
): Promise<{ ok: true; data: ExistingEventCandidate } | { ok: false; error: string }> {
  try {
    const supabase = await createClient();
    return await fetchExistingEventDetails(supabase, eventId);
  } catch (err: any) {
    console.error("getExistingEventDetailsAction failed:", err);
    return { ok: false, error: err.message || "Failed to fetch event details." };
  }
}
