"use server";

import { createClient } from "@/lib/supabase/server";
import { fetchExistingTournamentDetails } from "@/lib/admin/tournament-poster-service";
import type { ExistingTournamentCandidate } from "@/components/admin/modals/tournament-poster-generator/types";

/**
 * Fetches an existing tournament's metadata + linked battles + placements when manually selected for linking.
 */
export async function getExistingTournamentDetailsAction(
  tournamentId: string
): Promise<
  { ok: true; data: ExistingTournamentCandidate } | { ok: false; error: string }
> {
  try {
    const supabase = await createClient();
    return await fetchExistingTournamentDetails(supabase, tournamentId);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch tournament details.";
    console.error("getExistingTournamentDetailsAction failed:", err);
    return { ok: false, error: message };
  }
}
