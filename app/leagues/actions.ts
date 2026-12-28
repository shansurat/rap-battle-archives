"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { getCachedLeagues, type MappedLeague } from "./data";
import { filterAndSortLeagues } from "./filter-leagues";

export async function revalidateLeaguesCache() {
  revalidateTag("leagues", "max");
  revalidatePath("/leagues", "layout");
}

export async function loadMoreLeagues({
  page = 1,
  searchQuery = "",
  sortBy = "battles",
  sortOrder = "desc",
  country = "any",
  status = "any",
  type = "any",
  era = "any",
  inactive = "show",
  nonLeague = "show",
  empty = "show",
  logoless = "show",
}: {
  page?: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  country?: string;
  status?: string;
  type?: string;
  era?: string;
  inactive?: string;
  nonLeague?: string;
  empty?: string;
  logoless?: string;
}): Promise<{
  leagues: MappedLeague[];
  totalCount: number;
  hasNextPage: boolean;
}> {
  const PAGE_SIZE = 24;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedLeagues: MappedLeague[] = [];
  try {
    mappedLeagues = await getCachedLeagues();
  } catch (error: unknown) {
    throw new Error(
      error instanceof Error ? error.message : "Failed to load leagues."
    );
  }

  const filtered = filterAndSortLeagues(mappedLeagues, {
    searchQuery,
    sortBy,
    sortOrder,
    country,
    status,
    type,
    era,
    inactive,
    nonLeague,
    empty,
    logoless,
  });

  const totalCount = filtered.length;
  const leagues = filtered.slice(from, to + 1);

  return {
    leagues,
    totalCount,
    hasNextPage: to + 1 < totalCount,
  };
}
