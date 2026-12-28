"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { getCachedTournaments, type MappedTournament } from "./data";
import { filterAndSortTournaments } from "./filter-tournaments";

export async function revalidateTournamentsCache() {
  revalidateTag("tournaments", "max");
  revalidatePath("/tournaments", "layout");
}

export async function loadMoreTournaments({
  page = 1,
  searchQuery = "",
  sortBy = "year",
  sortOrder = "desc",
  year = "any",
  league = "any",
  series = "any",
  ongoing = "show",
  completed = "show",
  empty = "show",
  posterless = "show",
}: {
  page?: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  year?: string;
  league?: string;
  series?: string;
  ongoing?: string;
  completed?: string;
  empty?: string;
  posterless?: string;
}): Promise<{
  tournaments: MappedTournament[];
  totalCount: number;
  hasNextPage: boolean;
}> {
  const PAGE_SIZE = 15;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedTournaments: MappedTournament[] = [];
  try {
    mappedTournaments = await getCachedTournaments();
  } catch (error: unknown) {
    throw new Error(
      error instanceof Error ? error.message : "Failed to load tournaments."
    );
  }

  const filtered = filterAndSortTournaments(mappedTournaments, {
    searchQuery,
    sortBy,
    sortOrder,
    year,
    league,
    series,
    ongoing,
    completed,
    empty,
    posterless,
  });

  const totalCount = filtered.length;
  const tournaments = filtered.slice(from, to + 1);

  return {
    tournaments,
    totalCount,
    hasNextPage: to + 1 < totalCount,
  };
}
