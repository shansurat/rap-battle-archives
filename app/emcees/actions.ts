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
}: {
  page?: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  crew?: string;
  region?: string;
  battleRange?: string;
}) {
  const PAGE_SIZE = 12;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedEmcees: any[] = [];
  try {
    mappedEmcees = await getCachedEmcees();
  } catch (error: any) {
    throw new Error(error.message || "Failed to load emcees.");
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

  const dir = sortOrder === "asc" ? 1 : -1;
  if (sortBy === "name") {
    filtered.sort((a, b) => dir * a.stageName.localeCompare(b.stageName));
  } else if (sortBy === "battles") {
    filtered.sort((a, b) => dir * ((a.battlesCount || 0) - (b.battlesCount || 0)));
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
  }

  const count = filtered.length;
  const emcees = filtered.slice(from, to + 1);

  return {
    emcees,
    totalCount: count,
    hasNextPage: to + 1 < count,
  };
}
