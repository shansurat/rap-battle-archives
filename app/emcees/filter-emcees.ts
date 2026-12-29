export const EMCEE_BATTLE_RANGE_OPTIONS = [
  { label: "1 to 5", value: "0-5" },
  { label: "5 to 10", value: "5-10" },
  { label: "10 to 15", value: "10-15" },
  { label: "15 to 20", value: "15-20" },
  { label: "20+", value: "20-999" },
] as const;

export const WIN_LOSS_SORT_KEYS = [
  "win-loss",
  "wins",
  "losses",
  "win-rate",
] as const;

export function isWinLossSort(sortBy: string): boolean {
  return (WIN_LOSS_SORT_KEYS as readonly string[]).includes(sortBy);
}

export function resolveEmceeWinLossRecord(emcee: any, soloWinLoss: boolean) {
  const winsAll = emcee.winsAll ?? emcee.wins ?? 0;
  const lossesAll = emcee.lossesAll ?? emcee.losses ?? 0;
  const drawsAll = emcee.drawsAll ?? emcee.draws ?? 0;

  if (soloWinLoss) {
    return {
      ...emcee,
      winsAll,
      lossesAll,
      drawsAll,
      wins: emcee.wins1v1 ?? 0,
      losses: emcee.losses1v1 ?? 0,
      draws: emcee.draws1v1 ?? 0,
    };
  }

  return {
    ...emcee,
    winsAll,
    lossesAll,
    drawsAll,
    wins: winsAll,
    losses: lossesAll,
    draws: drawsAll,
  };
}

export interface FilterEmceesOptions {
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
  soloWinLoss?: boolean;
}

export function filterAndSortEmcees(
  allEmcees: any[],
  {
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
    soloWinLoss = false,
  }: FilterEmceesOptions = {}
): any[] {
  // Always work on a fresh shallow copy so cached arrays are never mutated in place.
  let filtered = allEmcees.map((e) => resolveEmceeWinLossRecord(e, soloWinLoss));

  if (searchQuery) {
    const q = searchQuery.toLowerCase().trim();
    filtered = filtered.filter((e) => e.searchIndex?.includes(q));
  }

  if (crew && crew !== "any") {
    filtered = filtered.filter((e) =>
      (e.crews || []).some((c: any) => c.name === crew || c.slug === crew)
    );
  }

  if (region && region !== "any") {
    filtered = filtered.filter((e) => e.hometown === region);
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
    filtered = filtered.filter((e) => Boolean(e.avatarUrl));
  }

  if (zeroBattles === "hide") {
    filtered = filtered.filter((e) => (e.battlesCount || 0) > 0);
  }

  if (nonTournament === "hide") {
    filtered = filtered.filter((e) => (e.tournamentsCount || 0) > 0);
  }

  if (nonWinners === "hide") {
    filtered = filtered.filter((e) => (e.tournamentsWon || 0) > 0);
  }

  if (isWinLossSort(sortBy)) {
    filtered = filtered.filter((e) => (e.wins || 0) > 0 || (e.losses || 0) > 0);
  }

  const dir = sortOrder === "asc" ? 1 : -1;
  const compareNameAsc = (a: any, b: any) =>
    (a.stageName || "").localeCompare(b.stageName || "");

  if (sortBy === "name") {
    const q = searchQuery.toLowerCase().trim();
    filtered.sort((a, b) => {
      if (q) {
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
      return dir * compareNameAsc(a, b);
    });
  } else if (sortBy === "battles") {
    filtered.sort((a, b) => {
      const diff = (a.battlesCount || 0) - (b.battlesCount || 0);
      if (diff !== 0) return dir * diff;
      const viewsDiff = (a.totalViews || 0) - (b.totalViews || 0);
      if (viewsDiff !== 0) return dir * viewsDiff;
      return compareNameAsc(a, b);
    });
  } else if (sortBy === "tournaments") {
    filtered.sort((a, b) => {
      const diff = (a.tournamentsCount || 0) - (b.tournamentsCount || 0);
      if (diff !== 0) return dir * diff;
      return compareNameAsc(a, b);
    });
  } else if (sortBy === "tournaments-won") {
    filtered.sort((a, b) => {
      const diff = (a.tournamentsWon || 0) - (b.tournamentsWon || 0);
      if (diff !== 0) return dir * diff;
      return compareNameAsc(a, b);
    });
  } else if (sortBy === "views") {
    filtered.sort((a, b) => {
      const diff = (a.totalViews || 0) - (b.totalViews || 0);
      if (diff !== 0) return dir * diff;
      return compareNameAsc(a, b);
    });
  } else if (sortBy === "published") {
    filtered.sort((a, b) => {
      const aTs = a.latestBattlePublishedMs ?? null;
      const bTs = b.latestBattlePublishedMs ?? null;

      if (aTs === null && bTs === null) return compareNameAsc(a, b);
      if (aTs === null) return 1;
      if (bTs === null) return -1;

      const diff = aTs - bTs;
      if (diff !== 0) return dir * diff;
      return compareNameAsc(a, b);
    });
  } else if (sortBy === "win-loss") {
    filtered.sort((a, b) => {
      const aDiff = (a.wins || 0) - (a.losses || 0);
      const bDiff = (b.wins || 0) - (b.losses || 0);
      if (aDiff !== bDiff) return dir * (aDiff - bDiff);
      const winsDiff = (a.wins || 0) - (b.wins || 0);
      if (winsDiff !== 0) return dir * winsDiff;
      return compareNameAsc(a, b);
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
      const winsDiff = aWins - bWins;
      if (winsDiff !== 0) return dir * winsDiff;
      return compareNameAsc(a, b);
    });
  } else if (sortBy === "wins") {
    filtered.sort((a, b) => {
      const aWins = a.wins || 0;
      const bWins = b.wins || 0;
      if (aWins !== bWins) return dir * (aWins - bWins);
      const lossesDiff = (a.losses || 0) - (b.losses || 0);
      if (lossesDiff !== 0) return -dir * lossesDiff;
      return compareNameAsc(a, b);
    });
  } else if (sortBy === "losses") {
    filtered.sort((a, b) => {
      const aLosses = a.losses || 0;
      const bLosses = b.losses || 0;
      if (aLosses !== bLosses) return dir * (aLosses - bLosses);
      const winsDiff = (a.wins || 0) - (b.wins || 0);
      if (winsDiff !== 0) return -dir * winsDiff;
      return compareNameAsc(a, b);
    });
  }

  return filtered;
}
