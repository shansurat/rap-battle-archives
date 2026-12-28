"use server";

import { revalidatePath, revalidateTag } from "next/cache";

export async function revalidateBattlesCache() {
  revalidateTag("battles", "max");
  revalidatePath("/battles", "layout");
}

import { getCachedBattles } from "./data";

export async function loadMoreBattles({
  page = 1,
  searchQuery = "",
  sortBy = "date",
  sortOrder = "desc",
  year = "any",
  format = "any",
  type = "any",
  league = "any",
  promo = "show",
  judged = "show",
  tournament = "show",
  unreleased = "show",
  upcoming = "show",
}: {
  page?: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  year?: string;
  format?: string;
  type?: string;
  league?: string;
  promo?: string;
  judged?: string;
  tournament?: string;
  unreleased?: string;
  upcoming?: string;
}) {
  const PAGE_SIZE = 15;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedBattles: any[] = [];
  try {
    mappedBattles = await getCachedBattles();
  } catch (error: any) {
    throw new Error(error.message || "Failed to load battles.");
  }

  let filtered = [...mappedBattles];
  if (searchQuery) {
    const q = searchQuery.toLowerCase().trim();
    filtered = mappedBattles.filter(b => b.searchIndex?.includes(q));
  }

  if (year && year !== "any") {
    if (year === "upcoming") {
      const nowMs = Date.now();
      filtered = filtered.filter(b => b.dateMs && b.dateMs > nowMs);
    } else {
      const targetYear = parseInt(year);
      if (!isNaN(targetYear)) {
        filtered = filtered.filter(b => b.yearInt === targetYear);
      }
    }
  }

  if (format && format !== "any") {
    filtered = filtered.filter(b => b.battleFormat === format);
  }

  if (type && type !== "any") {
    filtered = filtered.filter(b => b.battleClass === type);
  }

  if (league && league !== "any") {
    filtered = filtered.filter((b: any) =>
      Array.isArray(b.organizationNames) && b.organizationNames.length > 0
        ? b.organizationNames.includes(league)
        : b.organizationName === league
    );
  }

  if (promo === "hide") {
    filtered = filtered.filter(b => !b.isPromo);
  }
  
  if (judged === "hide") {
    filtered = filtered.filter(b => !b.judgeCount || b.judgeCount === 0);
  }

  if (tournament === "hide") {
    filtered = filtered.filter(b => !b.tournamentName && !b.tournamentStage);
  }

  if (unreleased === "hide") {
    filtered = filtered.filter(b => !!b.youtubeId);
  }

  if (upcoming === "hide") {
    const nowMs = Date.now();
    filtered = filtered.filter(b => !(b.dateMs && b.dateMs > nowMs));
  }

  if (sortBy === "views" || sortBy === "published") {
    filtered = filtered.filter(b => !!b.youtubeId);
  }

  const dir = sortOrder === "asc" ? 1 : -1;
  if (sortBy === "views") {
    filtered.sort((a, b) => dir * ((a.viewCount || 0) - (b.viewCount || 0)));
  } else if (sortBy === "published") {
    filtered.sort((a, b) => {
      if (a.publishedMs === b.publishedMs) {
        return dir * (a.dateMs - b.dateMs);
      }
      return dir * (a.publishedMs - b.publishedMs);
    });
  } else {
    filtered.sort((a, b) => {
      if (!a.dateMs && b.dateMs) return 1;
      if (a.dateMs && !b.dateMs) return -1;
      if (!a.dateMs && !b.dateMs) return 0;

      if (a.dateMs === b.dateMs) {
        return dir * (a.publishedMs - b.publishedMs);
      }
      return dir * (a.dateMs - b.dateMs);
    });
  }

  const count = filtered.length;
  const battles = filtered.slice(from, to + 1);

  return { battles, count };
}
