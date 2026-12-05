import type { MissingTranscriptionCandidate } from "@/app/admin/youtube-videos/actions";
import type { BatchTask, TranscribeLeagueOption, TranscribeSortOption } from "./types";

/**
 * Formats video duration in seconds as `m:ss` or `h:mm:ss` for batch cards.
 */
export function formatDurationShort(seconds: number | null | undefined): string | null {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

/**
 * Converts a MissingTranscriptionCandidate DTO into a BatchTask.
 * Prefers YouTube video title (preserving Part 1 / Part 2 distinctions),
 * falling back to linked battle name, then youtube_id.
 */
export function mapMissingTranscriptionToTask(v: MissingTranscriptionCandidate): BatchTask {
  const youtubeTitle =
    typeof v.youtube_title === "string" && v.youtube_title.trim()
      ? v.youtube_title.trim()
      : null;
  const serverTitle =
    typeof v.title === "string" && v.title.trim()
      ? v.title.trim()
      : null;
  const battleName =
    typeof v.battleName === "string" && v.battleName.trim()
      ? v.battleName.trim()
      : null;

  const resolvedTitle =
    youtubeTitle ||
    (serverTitle && serverTitle !== v.youtube_id ? serverTitle : null) ||
    battleName ||
    serverTitle ||
    v.youtube_id;

  const leagueIds =
    Array.isArray(v.leagueIds) && v.leagueIds.length > 0
      ? v.leagueIds
      : v.leagueId
        ? [v.leagueId]
        : [];
  const leagueNames =
    Array.isArray(v.leagueNames) && v.leagueNames.length > 0
      ? v.leagueNames
      : v.leagueName
        ? [v.leagueName]
        : [];

  return {
    id: v.id,
    youtube_id: v.youtube_id,
    youtube_title: youtubeTitle,
    title: resolvedTitle,
    status: "pending",
    battleId: v.battleId || null,
    battleName,
    published_at: v.published_at || null,
    view_count: Number(v.view_count) || 0,
    duration_seconds: typeof v.duration_seconds === "number" ? v.duration_seconds : null,
    leagueId: v.leagueId || leagueIds[0] || null,
    leagueName: v.leagueName || (leagueNames.length > 0 ? leagueNames.join(" × ") : null),
    leagueIds,
    leagueNames,
    channelTitle: v.channelTitle || null,
  };
}

/**
 * Aggregates league filter options across transcribe tasks (including multi-organizer collaborations).
 */
export function buildTranscribeLeagueOptions(tasks: BatchTask[]): TranscribeLeagueOption[] {
  const map = new Map<string, TranscribeLeagueOption>();
  let unassignedCount = 0;

  for (const task of tasks) {
    const ids =
      Array.isArray(task.leagueIds) && task.leagueIds.length > 0
        ? task.leagueIds
        : task.leagueId
          ? [task.leagueId]
          : [];
    const names =
      Array.isArray(task.leagueNames) && task.leagueNames.length > 0
        ? task.leagueNames
        : task.leagueName
          ? [task.leagueName]
          : [];

    if (ids.length === 0) {
      unassignedCount += 1;
      continue;
    }

    const seenForTask = new Set<string>();
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const name = names[i] || task.leagueName || id;
      if (!id || !name || seenForTask.has(id)) continue;
      seenForTask.add(id);

      const existing = map.get(id);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(id, { id, name, count: 1 });
      }
    }
  }

  const list = Array.from(map.values()).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name)
  );
  if (unassignedCount > 0) {
    list.push({ id: "unassigned", name: "Unassigned / Other", count: unassignedCount });
  }
  return list;
}

/**
 * Filters and sorts transcribe backlog tasks by league, text search, and selected sort order.
 */
export function filterAndSortTranscribeTasks(
  tasks: BatchTask[],
  options: {
    league: string;
    search: string;
    sortBy: TranscribeSortOption;
  }
): BatchTask[] {
  const { league, search, sortBy } = options;
  let list = tasks;

  if (league !== "all") {
    if (league === "unassigned") {
      list = list.filter(
        (t) => (!t.leagueIds || t.leagueIds.length === 0) && !t.leagueId
      );
    } else {
      list = list.filter(
        (t) => (t.leagueIds && t.leagueIds.includes(league)) || t.leagueId === league
      );
    }
  }

  const query = search.trim().toLowerCase();
  if (query) {
    list = list.filter((t) =>
      [
        t.title,
        t.youtube_title,
        t.battleName,
        t.leagueName,
        t.channelTitle,
        t.youtube_id,
      ].some((field) => field && field.toLowerCase().includes(query))
    );
  }

  return [...list].sort((a, b) => {
    if (sortBy === "views_desc") {
      return (Number(b.view_count) || 0) - (Number(a.view_count) || 0);
    }
    if (sortBy === "views_asc") {
      return (Number(a.view_count) || 0) - (Number(b.view_count) || 0);
    }
    if (sortBy === "date_desc") {
      return new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime();
    }
    if (sortBy === "date_asc") {
      return new Date(a.published_at || 0).getTime() - new Date(b.published_at || 0).getTime();
    }
    if (sortBy === "duration_desc") {
      return (Number(b.duration_seconds) || 0) - (Number(a.duration_seconds) || 0);
    }
    if (sortBy === "duration_asc") {
      return (Number(a.duration_seconds) || 0) - (Number(b.duration_seconds) || 0);
    }
    return 0;
  });
}
