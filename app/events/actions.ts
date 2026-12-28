"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { getCachedEvents, type MappedEvent } from "./data";
import { filterAndSortEvents } from "./filter-events";

export async function revalidateEventsCache() {
  revalidateTag("events", "max");
  revalidatePath("/events", "layout");
}

export async function loadMoreEvents({
  page = 1,
  searchQuery = "",
  sortBy = "date",
  sortOrder = "desc",
  year = "any",
  league = "any",
  city = "any",
  series = "any",
  upcoming = "show",
  empty = "show",
  posterless = "show",
  subEvents = "show",
}: {
  page?: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  year?: string;
  league?: string;
  city?: string;
  series?: string;
  upcoming?: string;
  empty?: string;
  posterless?: string;
  subEvents?: string;
}): Promise<{
  events: MappedEvent[];
  totalCount: number;
  hasNextPage: boolean;
}> {
  const PAGE_SIZE = 15;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedEvents: MappedEvent[] = [];
  try {
    mappedEvents = await getCachedEvents();
  } catch (error: unknown) {
    throw new Error(
      error instanceof Error ? error.message : "Failed to load events."
    );
  }

  const filtered = filterAndSortEvents(mappedEvents, {
    searchQuery,
    sortBy,
    sortOrder,
    year,
    league,
    city,
    series,
    upcoming,
    empty,
    posterless,
    subEvents,
  });

  const totalCount = filtered.length;
  const events = filtered.slice(from, to + 1);

  return {
    events,
    totalCount,
    hasNextPage: to + 1 < totalCount,
  };
}
