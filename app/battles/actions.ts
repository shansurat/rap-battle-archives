"use server";

import { revalidatePath } from "next/cache";

export async function revalidateBattlesCache() {
  revalidatePath("/battles");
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
}: {
  page?: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  year?: string;
  format?: string;
  type?: string;
  league?: string;
}) {
  const PAGE_SIZE = 12;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let mappedBattles: any[] = [];
  try {
    mappedBattles = await getCachedBattles();
  } catch (error: any) {
    throw new Error(error.message || "Failed to load battles.");
  }

  // Filter based on search query
  let filtered = mappedBattles;
  if (searchQuery) {
    const q = searchQuery.toLowerCase().trim();
    filtered = mappedBattles.filter((b) => {
      const nameMatch = b.title?.toLowerCase().includes(q) || b.slug?.toLowerCase().includes(q);
      const eventMatch = b.eventName?.toLowerCase().includes(q);
      const tournamentMatch = b.tournamentName?.toLowerCase().includes(q);
      const hostMatch = b.hostName?.toLowerCase().includes(q);
      const guestHostMatch = b.guestHostName?.toLowerCase().includes(q);
      const organizationMatch = b.organizationName?.toLowerCase().includes(q);
      const participantMatch = b.participants?.some(
        (p: any) =>
          p.emceeName?.toLowerCase().includes(q) ||
          p.billedAs?.toLowerCase().includes(q) ||
          p.organizationName?.toLowerCase().includes(q)
      );
      return (
        nameMatch ||
        eventMatch ||
        tournamentMatch ||
        hostMatch ||
        guestHostMatch ||
        organizationMatch ||
        participantMatch
      );
    });
  }

  if (year && year !== "any") {
    if (year === "upcoming") {
      const now = new Date();
      filtered = filtered.filter((b) => {
        if (!b.eventDate) return false;
        return new Date(b.eventDate) > now;
      });
    } else {
      const targetYear = parseInt(year);
      if (!isNaN(targetYear)) {
        filtered = filtered.filter((b) => {
          const y = b.eventYear || (b.eventDate ? new Date(b.eventDate).getFullYear() : null);
          return y === targetYear;
        });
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
    filtered = filtered.filter(b => b.organizationName === league);
  }

  if (sortBy === "views" || sortBy === "published") {
    filtered = filtered.filter(b => !!b.youtubeId);
  }

  const dir = sortOrder === "asc" ? 1 : -1;
  if (sortBy === "views") {
    filtered.sort((a, b) => dir * ((a.viewCount || 0) - (b.viewCount || 0)));
  } else if (sortBy === "published") {
    filtered.sort((a, b) => {
      const pubA = a.youtubePublishedAt ? new Date(a.youtubePublishedAt).getTime() : 0;
      const pubB = b.youtubePublishedAt ? new Date(b.youtubePublishedAt).getTime() : 0;

      if (pubA === pubB) {
        const safeA = a.eventDate && typeof a.eventDate === "string" ? a.eventDate.replace(" ", "T") : a.eventDate;
        const safeB = b.eventDate && typeof b.eventDate === "string" ? b.eventDate.replace(" ", "T") : b.eventDate;
        const dateA = safeA ? new Date(safeA).getTime() : 0;
        const dateB = safeB ? new Date(safeB).getTime() : 0;
        return dir * (dateA - dateB);
      }

      return dir * (pubA - pubB);
    });
  } else {
    filtered.sort((a, b) => {
      if (!a.eventDate && b.eventDate) return 1;
      if (a.eventDate && !b.eventDate) return -1;
      if (!a.eventDate && !b.eventDate) return 0;

      const safeA = typeof a.eventDate === "string" ? a.eventDate.replace(" ", "T") : a.eventDate;
      const safeB = typeof b.eventDate === "string" ? b.eventDate.replace(" ", "T") : b.eventDate;
      const dateA = new Date(safeA).getTime();
      const dateB = new Date(safeB).getTime();

      if (dateA === dateB) {
        const pubA = a.youtubePublishedAt ? new Date(a.youtubePublishedAt).getTime() : 0;
        const pubB = b.youtubePublishedAt ? new Date(b.youtubePublishedAt).getTime() : 0;
        return dir * (pubA - pubB);
      }

      return dir * (dateA - dateB);
    });
  }

  const count = filtered.length;
  const battles = filtered.slice(from, to + 1);

  return { battles, count };
}
