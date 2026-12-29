"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { getCachedEmcees } from "./data";
import { filterAndSortEmcees } from "./filter-emcees";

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
  const PAGE_SIZE = 30;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedEmcees: any[] = [];
  try {
    mappedEmcees = await getCachedEmcees();
  } catch (error: any) {
    throw new Error(error.message || "Failed to load emcees.");
  }

  const filtered = filterAndSortEmcees(mappedEmcees, {
    searchQuery,
    sortBy,
    sortOrder,
    crew,
    region,
    battleRange,
    avatarless,
    zeroBattles,
    nonTournament,
    nonWinners,
    soloWinLoss: soloWinLoss === "true",
  });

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
