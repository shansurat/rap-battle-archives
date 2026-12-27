import { describe, expect, it, vi } from "vitest";
import {
  fetchAllById,
  formatBattleTitle,
  mapBattlesArchive,
  type BattlesArchiveDataset,
} from "@/supabase/functions/get-battles/mapper";

describe("formatBattleTitle", () => {
  it("formats slugs and keeps 'vs' lowercase", () => {
    expect(formatBattleTitle("loonie-vs-tipsy-d")).toBe("Loonie vs Tipsy D");
    expect(formatBattleTitle(null)).toBe("Untitled Battle");
  });
});

describe("fetchAllById", () => {
  it("paginates using cursor lastId until a partial page is returned", async () => {
    const pages: Record<string, Array<{ id: string }>> = {
      START: [{ id: "001" }, { id: "002" }],
      "002": [{ id: "003" }, { id: "004" }],
      "004": [{ id: "005" }],
    };

    const fetchPage = vi.fn(async (lastId: string | null) => ({
      data: pages[lastId ?? "START"] ?? [],
      error: null,
    }));

    const rows = await fetchAllById(fetchPage, 2);

    expect(rows.map((r) => r.id)).toEqual(["001", "002", "003", "004", "005"]);
    expect(fetchPage).toHaveBeenCalledTimes(3);
    expect(fetchPage).toHaveBeenNthCalledWith(1, null, 2);
    expect(fetchPage).toHaveBeenNthCalledWith(2, "002", 2);
    expect(fetchPage).toHaveBeenNthCalledWith(3, "004", 2);
  });

  it("throws immediately when a page returns an error", async () => {
    const boom = { code: "57014", message: "statement timeout" };
    await expect(
      fetchAllById(async () => ({ data: null, error: boom }), 2)
    ).rejects.toEqual(boom);
  });
});

describe("mapBattlesArchive", () => {
  const baseDataset: BattlesArchiveDataset = {
    images: [
      { id: "img-fliptop", public_url: "https://cdn.test/fliptop.png" },
      { id: "img-psp", public_url: "https://cdn.test/psp.png" },
      { id: "img-parent-poster", public_url: "https://cdn.test/parent-poster.jpg" },
      { id: "img-parent-logo", public_url: "https://cdn.test/parent-logo.png" },
      { id: "img-tourney-logo", public_url: "https://cdn.test/isabuhay.png" },
      { id: "img-emcee-a", public_url: "https://cdn.test/emcee-a.jpg" },
    ],
    organizations: [
      { id: "org-fliptop", name: "FlipTop", slug: "fliptop", logo_id: "img-fliptop" },
      { id: "org-psp", name: "PSP", slug: "psp", logo_id: "img-psp" },
    ],
    events: [
      {
        id: "evt-parent",
        event_name: "Ahon 15",
        slug: "ahon-15",
        city: "Manila",
        venue_name: "TIU Theater",
        date: "2024-12-14 00:00:00",
        year: 2024,
        poster_id: "img-parent-poster",
        logo_id: "img-parent-logo",
        parent_event_id: null,
        organization_id: "org-fliptop",
      },
      {
        id: "evt-day2",
        event_name: "Ahon 15 Day 2",
        slug: "ahon-15-day-2",
        city: "Manila",
        venue_name: "TIU Theater",
        date: "2024-12-15 00:00:00",
        year: 2024,
        poster_id: null,
        logo_id: null,
        parent_event_id: "evt-parent",
        organization_id: "org-fliptop",
      },
    ],
    eventOrganizations: [
      {
        id: "eo-2",
        event_id: "evt-day2",
        organization_id: "org-psp",
        is_primary: false,
        sort_order: 2,
      },
      {
        id: "eo-1",
        event_id: "evt-day2",
        organization_id: "org-fliptop",
        is_primary: true,
        sort_order: 1,
      },
    ],
    tournaments: [
      {
        id: "t-isabuhay",
        name: "Isabuhay 2024",
        slug: "isabuhay-2024",
        year: 2024,
        logo_id: "img-tourney-logo",
        organization_id: "org-fliptop",
      },
    ],
    emcees: [
      { id: "e-host", stage_name: "Anygma", slug: "anygma", avatar_id: null },
      { id: "e-a", stage_name: "GL", slug: "gl", avatar_id: "img-emcee-a" },
      { id: "e-b", stage_name: "Vitrum", slug: "vitrum", avatar_id: null },
    ],
    battles: [
      {
        id: "b-1",
        slug: "gl-vs-vitrum",
        name: null,
        match_format: "1v1",
        vocal_format: "acapella",
        primary_language: "Tagalog",
        is_promo: false,
        is_tryout: false,
        guest_host_name: null,
        event_id: "evt-day2",
        host_id: "e-host",
        poster_id: null,
        cover_image_id: null,
        winner: ["A"],
        status: "published",
      },
      {
        id: "b-2",
        slug: "promo-tryout-clash",
        name: "Promo Tryout Clash",
        match_format: null,
        vocal_format: null,
        primary_language: null,
        is_promo: true,
        is_tryout: true,
        guest_host_name: "Guest MC",
        event_id: "evt-day2",
        host_id: null,
        poster_id: null,
        cover_image_id: null,
        winner: ["Draw"],
        status: "published",
      },
    ],
    battleParticipants: [
      {
        id: "bp-1",
        battle_id: "b-1",
        team_side: "A",
        billed_as: "GL",
        guest_name: null,
        is_unofficial: false,
        emcee_id: "e-a",
        representing_organization_id: "org-fliptop",
      },
      {
        id: "bp-2",
        battle_id: "b-1",
        team_side: "B",
        billed_as: null,
        guest_name: null,
        is_unofficial: true,
        emcee_id: "e-b",
        representing_organization_id: null,
      },
      {
        id: "bp-3",
        battle_id: "b-2",
        team_side: "A",
        billed_as: null,
        guest_name: "Walk-In Emcee",
        is_unofficial: false,
        emcee_id: null,
        representing_organization_id: null,
      },
    ],
    battleYoutubeParts: [
      {
        id: "yp-2",
        battle_id: "b-1",
        part_index: 2,
        youtube_video: {
          youtube_id: "vidPart2",
          published_at: "2025-01-02 10:00:00",
          view_count: 50000,
        },
      },
      {
        id: "yp-1",
        battle_id: "b-1",
        part_index: 1,
        youtube_video: {
          youtube_id: "vidPart1",
          published_at: "2025-01-01 10:00:00",
          view_count: 150000,
        },
      },
    ],
    tournamentBattles: [
      {
        id: "tb-1",
        battle_id: "b-1",
        stage: "Finals",
        tournament_id: "t-isabuhay",
      },
    ],
    battleJudgments: [
      { id: "bj-1", battle_id: "b-1" },
      { id: "bj-2", battle_id: "b-1" },
      { id: "bj-3", battle_id: "b-1" },
    ],
  };

  it("maps tournament battles with multi-part video sorting, parent_event logo inheritance, organizers, judgments, and compacted keys", () => {
    const result = mapBattlesArchive(baseDataset);
    expect(result).toHaveLength(2);

    const b1 = result[0];
    expect(b1.title).toBe("Gl vs Vitrum");
    expect(b1.battleClass).toBe("tournament");
    expect(b1.tournamentName).toBe("Isabuhay 2024");
    expect(b1.tournamentSlug).toBe("isabuhay-2024");
    expect(b1.tournamentStage).toBe("Finals");
    expect(b1.tournamentLogo).toBe("https://cdn.test/isabuhay.png");
    expect(b1.eventSlug).toBe("ahon-15-day-2");
    expect(b1.organizationSlug).toBe("fliptop");

    // Multi-part video: part 1 provides primary youtubeId & published_at, views are summed
    expect(b1.youtubeId).toBe("vidPart1");
    expect(b1.viewCount).toBe(200000);
    expect(b1.youtubePublishedAt).toBe("2025-01-01T10:00:00");
    expect(b1.publishedMs).toBe(new Date("2025-01-01T10:00:00").getTime());
    expect(b1.thumbnailUrl).toBe("https://img.youtube.com/vi/vidPart1/hqdefault.jpg");

    // Inherited parent_event logo (previously broken when parent_event was an array)
    expect(b1.eventLogo).toBe("https://cdn.test/parent-logo.png");
    expect(b1.eventCity).toBe("Manila");
    expect(b1.eventVenue).toBe("TIU Theater");
    expect(b1.judgeCount).toBe(3);

    // Organizers sorted by isPrimary DESC, sortOrder ASC
    expect(b1.organizationName).toBe("FlipTop");
    expect(b1.organizationLogo).toBe("https://cdn.test/fliptop.png");
    expect(b1.organizationNames).toEqual(["FlipTop", "PSP"]);
    expect(b1.organizations).toEqual([
      {
        id: "org-fliptop",
        name: "FlipTop",
        slug: "fliptop",
        logo: "https://cdn.test/fliptop.png",
        isPrimary: true,
      },
      {
        id: "org-psp",
        name: "PSP",
        slug: "psp",
        logo: "https://cdn.test/psp.png",
        isPrimary: false,
      },
    ]);

    // Participants & compacted falsy keys
    expect(b1.participants).toEqual([
      {
        teamSide: "A",
        billedAs: "GL",
        isWinner: true,
        emceeName: "GL",
        emceeSlug: "gl",
        emceeAvatar: "https://cdn.test/emcee-a.jpg",
        organizationName: "FlipTop",
        representing_organization_id: "org-fliptop",
      },
      {
        teamSide: "B",
        emceeName: "Vitrum",
        emceeSlug: "vitrum",
        is_unofficial: true,
      },
    ]);

    // Compacted null/false/0 fields omitted
    expect("isPromo" in b1).toBe(false);
    expect("isPoster" in b1).toBe(false);
    expect("posterUrl" in b1).toBe(false);

    // Search index includes host, event, tournament, organizers, and participants
    expect(b1.searchIndex).toContain("anygma");
    expect(b1.searchIndex).toContain("isabuhay 2024");
    expect(b1.searchIndex).toContain("vitrum");
    expect(b1.searchIndex).toContain("psp");
  });

  it("handles promo_tryout class, poster fallback from parent_event, guest participants, and draw flags", () => {
    const [, b2] = mapBattlesArchive(baseDataset);

    expect(b2.battleClass).toBe("promo_tryout");
    expect(b2.battleFormat).toBe("1v1");
    expect(b2.isPromo).toBe(true);
    expect(b2.isPoster).toBe(true);
    expect(b2.thumbnailUrl).toBe("https://cdn.test/parent-poster.jpg");
    expect("judgeCount" in b2).toBe(false);
    expect("publishedMs" in b2).toBe(false);
    expect(b2.participants).toEqual([
      {
        teamSide: "A",
        isDraw: true,
        emceeName: "Walk-In Emcee",
        isGuest: true,
      },
    ]);
    expect(b2.searchIndex).toContain("guest mc");
    expect(b2.searchIndex).toContain("walk-in emcee");
  });
});
