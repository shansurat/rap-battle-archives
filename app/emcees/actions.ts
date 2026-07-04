"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { getCachedEmcees } from "./data";

export async function revalidateEmceesCache() {
  revalidateTag("emcees", {});
  revalidatePath("/emcees", "layout");
}

export async function loadMoreEmcees({
  page = 1,
  searchQuery = "",
  sortBy = "name",
  sortOrder = "asc",
  crew = "any",
  region = "any",
  battleRange = "any",
  avatarless = "show",
  zeroBattles = "show",
  nonTournament = "show",
  nonWinners = "show",
  soloWinLoss = "false",
}: {
  page?: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  crew?: string;
  region?: string;
  battleRange?: string;
  avatarless?: string;
  zeroBattles?: string;
  nonTournament?: string;
  nonWinners?: string;
  soloWinLoss?: string;
}) {
  const PAGE_SIZE = 15;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedEmcees: any[] = [];
  try {
    mappedEmcees = await getCachedEmcees();
  } catch (error: any) {
    throw new Error(error.message || "Failed to load emcees.");
  }

  if (soloWinLoss === "true") {
    mappedEmcees = mappedEmcees.map(e => ({
      ...e,
      wins: e.wins1v1 || 0,
      losses: e.losses1v1 || 0,
      draws: e.draws1v1 || 0
    }));
  }

  let filtered = mappedEmcees;
  if (searchQuery) {
    const q = searchQuery.toLowerCase().trim();
    filtered = mappedEmcees.filter(e => e.searchIndex?.includes(q));
  }

  if (crew && crew !== "any") {
    filtered = filtered.filter(e => e.crews.some((c: any) => c.name === crew || c.slug === crew));
  }

  if (region && region !== "any") {
    filtered = filtered.filter(e => e.hometown === region);
  }

  if (battleRange && battleRange !== "any") {
    const [minStr, maxStr] = String(battleRange).split("-");
    const min = Number.parseInt(minStr, 10);
    const max = Number.parseInt(maxStr, 10);

    if (!Number.isNaN(min) && !Number.isNaN(max)) {
      filtered = filtered.filter((e) => {
        const count = e.battlesCount || 0;
        const lowerBound = min === 0 ? count >= min : count > min;
        return lowerBound && count <= max;
      });
    }
  }

  if (avatarless === "hide") {
    filtered = filtered.filter(e => e.avatarUrl);
  }

  if (zeroBattles === "hide") {
    filtered = filtered.filter(e => (e.battlesCount || 0) > 0);
  }

  if (nonTournament === "hide") {
    filtered = filtered.filter(e => (e.tournamentsCount || 0) > 0);
  }

  if (nonWinners === "hide") {
    filtered = filtered.filter(e => (e.tournamentsWon || 0) > 0);
  }

  if (["win-loss", "wins", "losses", "win-rate"].includes(sortBy)) {
    filtered = filtered.filter((e) => (e.wins || 0) > 0 || (e.losses || 0) > 0);
  }

  const dir = sortOrder === "asc" ? 1 : -1;
  if (sortBy === "name") {
    filtered.sort((a, b) => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase().trim();
        const aName = (a.stageName || "").toLowerCase();
        const bName = (b.stageName || "").toLowerCase();
        
        const aExact = aName === q;
        const bExact = bName === q;
        if (aExact && !bExact) return -1 * dir;
        if (!aExact && bExact) return 1 * dir;
        
        const aStarts = aName.startsWith(q);
        const bStarts = bName.startsWith(q);
        if (aStarts && !bStarts) return -1 * dir;
        if (!aStarts && bStarts) return 1 * dir;
        
        const aWordStarts = aName.includes(` ${q}`);
        const bWordStarts = bName.includes(` ${q}`);
        if (aWordStarts && !bWordStarts) return -1 * dir;
        if (!aWordStarts && bWordStarts) return 1 * dir;
      }
      return dir * a.stageName.localeCompare(b.stageName);
    });
  } else if (sortBy === "battles") {
    filtered.sort((a, b) => dir * ((a.battlesCount || 0) - (b.battlesCount || 0)));
  } else if (sortBy === "tournaments") {
    filtered.sort((a, b) => dir * ((a.tournamentsCount || 0) - (b.tournamentsCount || 0)));
  } else if (sortBy === "tournaments-won") {
    filtered.sort((a, b) => dir * ((a.tournamentsWon || 0) - (b.tournamentsWon || 0)));
  } else if (sortBy === "views") {
    filtered.sort((a, b) => dir * ((a.totalViews || 0) - (b.totalViews || 0)));
  } else if (sortBy === "published") {
    filtered.sort((a, b) => {
      const aTs = a.latestBattlePublishedMs ?? null;
      const bTs = b.latestBattlePublishedMs ?? null;

      if (aTs === null && bTs === null) return 0;
      if (aTs === null) return 1;
      if (bTs === null) return -1;

      return dir * (aTs - bTs);
    });
  } else if (sortBy === "win-loss") {
    filtered.sort((a, b) => {
      const aDiff = (a.wins || 0) - (a.losses || 0);
      const bDiff = (b.wins || 0) - (b.losses || 0);
      if (aDiff !== bDiff) return dir * (aDiff - bDiff);
      return dir * ((a.wins || 0) - (b.wins || 0));
    });
  } else if (sortBy === "win-rate") {
    filtered.sort((a, b) => {
      const aWins = a.wins || 0;
      const aLosses = a.losses || 0;
      const aTotal = aWins + aLosses;
      const aRate = aTotal > 0 ? aWins / aTotal : 0;

      const bWins = b.wins || 0;
      const bLosses = b.losses || 0;
      const bTotal = bWins + bLosses;
      const bRate = bTotal > 0 ? bWins / bTotal : 0;

      if (aRate !== bRate) return dir * (aRate - bRate);
      return dir * (aWins - bWins);
    });
  } else if (sortBy === "wins") {
    filtered.sort((a, b) => {
      const aWins = a.wins || 0;
      const bWins = b.wins || 0;
      if (aWins !== bWins) return dir * (aWins - bWins);
      return -dir * ((a.losses || 0) - (b.losses || 0));
    });
  } else if (sortBy === "losses") {
    filtered.sort((a, b) => {
      const aLosses = a.losses || 0;
      const bLosses = b.losses || 0;
      if (aLosses !== bLosses) return dir * (aLosses - bLosses);
      return -dir * ((a.wins || 0) - (b.wins || 0));
    });
  }

  const count = filtered.length;
  const emcees = filtered.slice(from, to + 1);

  return {
    emcees,
    totalCount: count,
    hasNextPage: to + 1 < count,
  };
}

export async function getEmceeById(id: string) {
  try {
    const mappedEmcees = await getCachedEmcees();
    return mappedEmcees.find((e: any) => e.id === id) || null;
  } catch (error) {
    console.error("Failed to fetch emcee by ID", error);
    return null;
  }
}
