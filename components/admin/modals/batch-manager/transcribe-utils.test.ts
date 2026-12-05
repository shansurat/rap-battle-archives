import { describe, it, expect } from "vitest";
import type { MissingTranscriptionCandidate } from "@/app/admin/youtube-videos/actions";
import {
  buildTranscribeLeagueOptions,
  filterAndSortTranscribeTasks,
  formatDurationShort,
  mapMissingTranscriptionToTask,
} from "./transcribe-utils";

const baseCandidate: MissingTranscriptionCandidate = {
  id: "vid-1",
  youtube_id: "dQw4w9WgXcQ",
  youtube_title: "FlipTop - Loonie vs Abra Part 1",
  title: "FlipTop - Loonie vs Abra Part 1",
  battleId: "battle-1",
  battleName: "Loonie vs Abra",
  published_at: "2024-06-01T00:00:00Z",
  view_count: 1500000,
  duration_seconds: 1245,
  leagueId: "org-ft",
  leagueName: "FlipTop",
  leagueIds: ["org-ft"],
  leagueNames: ["FlipTop"],
  channelTitle: "fliptopbattles",
};

describe("transcribe-utils", () => {
  describe("mapMissingTranscriptionToTask", () => {
    it("prefers youtube_title as primary card title while keeping battleName metadata", () => {
      const task = mapMissingTranscriptionToTask(baseCandidate);
      expect(task.title).toBe("FlipTop - Loonie vs Abra Part 1");
      expect(task.battleName).toBe("Loonie vs Abra");
      expect(task.battleId).toBe("battle-1");
      expect(task.status).toBe("pending");
    });

    it("never regresses to youtube_id when server sends non-ID title without youtube_title", () => {
      const task = mapMissingTranscriptionToTask({
        ...baseCandidate,
        youtube_title: null,
        title: "Legacy Normalized Title",
        battleName: null,
      });
      expect(task.title).toBe("Legacy Normalized Title");
    });

    it("falls back to battleName before youtube_id when youtube_title is blank", () => {
      const task = mapMissingTranscriptionToTask({
        ...baseCandidate,
        youtube_title: "   ",
        title: "dQw4w9WgXcQ",
        battleName: "Loonie vs Abra",
      });
      expect(task.title).toBe("Loonie vs Abra");
    });

    it("falls back to youtube_id only when both youtube_title and battleName are missing", () => {
      const task = mapMissingTranscriptionToTask({
        ...baseCandidate,
        youtube_title: null,
        title: "",
        battleName: null,
      });
      expect(task.title).toBe("dQw4w9WgXcQ");
    });
  });

  describe("buildTranscribeLeagueOptions & filterAndSortTranscribeTasks", () => {
    const collabTask = mapMissingTranscriptionToTask({
      ...baseCandidate,
      id: "vid-2",
      youtube_id: "collab999",
      youtube_title: "FlipTop x Sunugan - Lanzeta vs Invictus",
      battleId: "battle-2",
      battleName: "Lanzeta vs Invictus",
      view_count: 2500000,
      duration_seconds: 900,
      published_at: "2023-01-15T00:00:00Z",
      leagueId: "org-ft",
      leagueName: "FlipTop × Sunugan",
      leagueIds: ["org-ft", "org-su", "org-ft"],
      leagueNames: ["FlipTop", "Sunugan", "FlipTop"],
    });

    const unassignedTask = mapMissingTranscriptionToTask({
      ...baseCandidate,
      id: "vid-3",
      youtube_id: "indie123",
      youtube_title: "Street Cypher 2022",
      battleId: null,
      battleName: null,
      view_count: 50000,
      duration_seconds: 300,
      published_at: "2022-05-01T00:00:00Z",
      leagueId: null,
      leagueName: null,
      leagueIds: [],
      leagueNames: [],
      channelTitle: "IndieChannel",
    });

    const primaryTask = mapMissingTranscriptionToTask(baseCandidate);
    const tasks = [primaryTask, collabTask, unassignedTask];

    it("counts crossover tasks under every participating league without double-counting duplicates", () => {
      const options = buildTranscribeLeagueOptions(tasks);
      expect(options).toEqual([
        { id: "org-ft", name: "FlipTop", count: 2 },
        { id: "org-su", name: "Sunugan", count: 1 },
        { id: "unassigned", name: "Unassigned / Other", count: 1 },
      ]);
    });

    it("filters crossover videos by either partner league and handles unassigned", () => {
      expect(
        filterAndSortTranscribeTasks(tasks, {
          league: "org-su",
          search: "",
          sortBy: "views_desc",
        }).map((t) => t.id)
      ).toEqual(["vid-2"]);

      expect(
        filterAndSortTranscribeTasks(tasks, {
          league: "unassigned",
          search: "",
          sortBy: "views_desc",
        }).map((t) => t.id)
      ).toEqual(["vid-3"]);
    });

    it("searches across title, battleName, channelTitle, leagueName, and youtube_id", () => {
      expect(
        filterAndSortTranscribeTasks(tasks, {
          league: "all",
          search: "INVICTUS",
          sortBy: "views_desc",
        }).map((t) => t.id)
      ).toEqual(["vid-2"]);

      expect(
        filterAndSortTranscribeTasks(tasks, {
          league: "all",
          search: "indie123",
          sortBy: "views_desc",
        }).map((t) => t.id)
      ).toEqual(["vid-3"]);
    });

    it("sorts by views, date, and duration accurately", () => {
      expect(
        filterAndSortTranscribeTasks(tasks, {
          league: "all",
          search: "",
          sortBy: "views_desc",
        }).map((t) => t.id)
      ).toEqual(["vid-2", "vid-1", "vid-3"]);

      expect(
        filterAndSortTranscribeTasks(tasks, {
          league: "all",
          search: "",
          sortBy: "duration_asc",
        }).map((t) => t.id)
      ).toEqual(["vid-3", "vid-2", "vid-1"]);

      expect(
        filterAndSortTranscribeTasks(tasks, {
          league: "all",
          search: "",
          sortBy: "date_desc",
        }).map((t) => t.id)
      ).toEqual(["vid-1", "vid-2", "vid-3"]);
    });
  });

  describe("formatDurationShort", () => {
    it("formats seconds cleanly into m:ss and h:mm:ss", () => {
      expect(formatDurationShort(null)).toBeNull();
      expect(formatDurationShort(0)).toBeNull();
      expect(formatDurationShort(-12)).toBeNull();
      expect(formatDurationShort(65)).toBe("1:05");
      expect(formatDurationShort(1245)).toBe("20:45");
      expect(formatDurationShort(3665)).toBe("1:01:05");
    });
  });
});
