export const SUPABASE_PAGE_SIZE = 1000;

export function formatBattleTitle(slug: string | null): string {
  if (!slug) return "Untitled Battle";
  try {
    return String(slug)
      .split("-")
      .map((word) => {
        if (!word) return "";
        if (word.toLowerCase() === "vs") return "vs";
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(" ");
  } catch {
    return "Untitled Battle";
  }
}

export interface BattleRow {
  id: string;
  slug: string | null;
  name: string | null;
  match_format: string | null;
  vocal_format: string | null;
  primary_language: string | null;
  is_promo: boolean | null;
  is_tryout: boolean | null;
  guest_host_name: string | null;
  event_id: string | null;
  host_id: string | null;
  poster_id: string | null;
  cover_image_id: string | null;
  winner: string[] | null;
  status: string | null;
}

export interface BattleParticipantRow {
  id: string;
  battle_id: string;
  team_side: string | null;
  billed_as: string | null;
  guest_name: string | null;
  is_unofficial: boolean | null;
  emcee_id: string | null;
  representing_organization_id: string | null;
}

export interface BattleYoutubeVideoRef {
  youtube_id: string | null;
  published_at: string | null;
  view_count: number | string | null;
}

export interface BattleYoutubePartRow {
  id: string;
  battle_id: string;
  part_index: number | null;
  youtube_video: BattleYoutubeVideoRef | BattleYoutubeVideoRef[] | null;
}

export interface TournamentBattleRow {
  id: string;
  battle_id: string;
  stage: string | null;
  tournament_id: string | null;
}

export interface BattleJudgmentRow {
  id: string;
  battle_id: string;
}

export interface EventRow {
  id: string;
  event_name: string | null;
  slug: string | null;
  city: string | null;
  venue_name: string | null;
  date: string | null;
  year: number | null;
  poster_id: string | null;
  logo_id: string | null;
  parent_event_id: string | null;
  organization_id: string | null;
}

export interface EventOrganizationRow {
  id: string;
  event_id: string;
  organization_id: string;
  is_primary: boolean | null;
  sort_order: number | null;
}

export interface TournamentRow {
  id: string;
  name: string | null;
  slug: string | null;
  year: number | null;
  logo_id: string | null;
  organization_id: string | null;
}

export interface OrganizationRow {
  id: string;
  name: string | null;
  slug: string | null;
  logo_id: string | null;
}

export interface EmceeRow {
  id: string;
  stage_name: string | null;
  slug: string | null;
  avatar_id: string | null;
}

export interface ImageRow {
  id: string;
  public_url: string | null;
}

export interface BattlesArchiveDataset {
  battles: BattleRow[];
  battleParticipants: BattleParticipantRow[];
  battleYoutubeParts: BattleYoutubePartRow[];
  tournamentBattles: TournamentBattleRow[];
  battleJudgments: BattleJudgmentRow[];
  events: EventRow[];
  eventOrganizations: EventOrganizationRow[];
  tournaments: TournamentRow[];
  organizations: OrganizationRow[];
  emcees: EmceeRow[];
  images: ImageRow[];
}

export interface MappedBattleOrganizer {
  id: string;
  name: string | null;
  slug: string | null;
  logo: string | null;
  isPrimary: boolean;
}

export interface MappedBattleParticipant {
  teamSide?: string;
  billedAs?: string;
  isWinner?: boolean;
  isDraw?: boolean;
  emceeName?: string;
  emceeSlug?: string;
  emceeAvatar?: string;
  isGuest?: boolean;
  organizationName?: string;
  representing_organization_id?: string;
  is_unofficial?: boolean;
}

export interface MappedBattle {
  id: string;
  slug?: string;
  battleFormat?: string;
  tournamentStage?: string;
  viewCount?: number;
  battleClass?: string;
  eventName?: string;
  eventSlug?: string;
  eventCity?: string;
  eventVenue?: string;
  eventDate?: string;
  tournamentName?: string;
  tournamentSlug?: string;
  organizationName?: string;
  organizationSlug?: string;
  organizationLogo?: string;
  organizationNames: string[];
  organizations: MappedBattleOrganizer[];
  eventLogo?: string;
  tournamentLogo?: string;
  title?: string;
  youtubeId?: string;
  thumbnailUrl?: string;
  isPoster?: boolean;
  posterUrl?: string;
  coverImageUrl?: string;
  isPromo?: boolean;
  youtubePublishedAt?: string;
  participants: MappedBattleParticipant[];
  judgeCount?: number;
  searchIndex?: string;
  dateMs?: number;
  publishedMs?: number;
  yearInt?: number;
}

export async function fetchAllById<T extends { id: string }>(
  fetchPage: (
    lastId: string | null,
    pageSize: number
  ) => PromiseLike<{ data: T[] | null; error: unknown }>,
  pageSize = SUPABASE_PAGE_SIZE
): Promise<T[]> {
  const all: T[] = [];
  let lastId: string | null = null;

  while (true) {
    const { data, error } = await fetchPage(lastId, pageSize);
    if (error) throw error;
    if (!data || data.length === 0) break;

    all.push(...data);
    if (data.length < pageSize) break;

    const nextLastId = data[data.length - 1]?.id;
    if (!nextLastId || nextLastId === lastId) break;
    lastId = nextLastId;
  }

  return all;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchBattlesArchiveData(supabase: any): Promise<BattlesArchiveDataset> {
  const [
    battles,
    battleParticipants,
    battleYoutubeParts,
    tournamentBattles,
    battleJudgments,
    events,
    eventOrganizations,
    tournaments,
    organizations,
    emcees,
    images,
  ] = await Promise.all([
    fetchAllById<BattleRow>((lastId, pageSize) => {
      let query = supabase
        .from("battles")
        .select(
          "id, slug, name, match_format, vocal_format, primary_language, is_promo, is_tryout, guest_host_name, event_id, host_id, poster_id, cover_image_id, winner, status"
        )
        .eq("status", "published")
        .order("id", { ascending: true })
        .limit(pageSize);
      if (lastId) query = query.gt("id", lastId);
      return query;
    }),
    fetchAllById<BattleParticipantRow>((lastId, pageSize) => {
      let query = supabase
        .from("battle_participants")
        .select(
          "id, battle_id, team_side, billed_as, guest_name, is_unofficial, emcee_id, representing_organization_id"
        )
        .order("id", { ascending: true })
        .limit(pageSize);
      if (lastId) query = query.gt("id", lastId);
      return query;
    }),
    fetchAllById<BattleYoutubePartRow>((lastId, pageSize) => {
      let query = supabase
        .from("battle_youtube_parts")
        .select(
          "id, battle_id, part_index, youtube_video:youtube_video_id(youtube_id, published_at, view_count)"
        )
        .order("id", { ascending: true })
        .limit(pageSize);
      if (lastId) query = query.gt("id", lastId);
      return query;
    }),
    fetchAllById<TournamentBattleRow>((lastId, pageSize) => {
      let query = supabase
        .from("tournament_battles")
        .select("id, battle_id, stage, tournament_id")
        .order("id", { ascending: true })
        .limit(pageSize);
      if (lastId) query = query.gt("id", lastId);
      return query;
    }),
    fetchAllById<BattleJudgmentRow>((lastId, pageSize) => {
      let query = supabase
        .from("battle_judgments")
        .select("id, battle_id")
        .order("id", { ascending: true })
        .limit(pageSize);
      if (lastId) query = query.gt("id", lastId);
      return query;
    }),
    fetchAllById<EventRow>((lastId, pageSize) => {
      let query = supabase
        .from("events")
        .select(
          "id, event_name, slug, city, venue_name, date, year, poster_id, logo_id, parent_event_id, organization_id"
        )
        .order("id", { ascending: true })
        .limit(pageSize);
      if (lastId) query = query.gt("id", lastId);
      return query;
    }),
    fetchAllById<EventOrganizationRow>((lastId, pageSize) => {
      let query = supabase
        .from("event_organizations")
        .select("id, event_id, organization_id, is_primary, sort_order")
        .order("id", { ascending: true })
        .limit(pageSize);
      if (lastId) query = query.gt("id", lastId);
      return query;
    }),
    fetchAllById<TournamentRow>((lastId, pageSize) => {
      let query = supabase
        .from("tournaments")
        .select("id, name, slug, year, logo_id, organization_id")
        .order("id", { ascending: true })
        .limit(pageSize);
      if (lastId) query = query.gt("id", lastId);
      return query;
    }),
    fetchAllById<OrganizationRow>((lastId, pageSize) => {
      let query = supabase
        .from("organizations")
        .select("id, name, slug, logo_id")
        .order("id", { ascending: true })
        .limit(pageSize);
      if (lastId) query = query.gt("id", lastId);
      return query;
    }),
    fetchAllById<EmceeRow>((lastId, pageSize) => {
      let query = supabase
        .from("emcees")
        .select("id, stage_name, slug, avatar_id")
        .order("id", { ascending: true })
        .limit(pageSize);
      if (lastId) query = query.gt("id", lastId);
      return query;
    }),
    fetchAllById<ImageRow>((lastId, pageSize) => {
      let query = supabase
        .from("images")
        .select("id, public_url")
        .order("id", { ascending: true })
        .limit(pageSize);
      if (lastId) query = query.gt("id", lastId);
      return query;
    }),
  ]);

  return {
    battles,
    battleParticipants,
    battleYoutubeParts,
    tournamentBattles,
    battleJudgments,
    events,
    eventOrganizations,
    tournaments,
    organizations,
    emcees,
    images,
  };
}

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export function mapBattlesArchive(dataset: BattlesArchiveDataset): MappedBattle[] {
  if (!dataset.battles.length) return [];

  const imageMap = new Map<string, string>();
  for (const img of dataset.images) {
    if (img.id && img.public_url) {
      imageMap.set(img.id, img.public_url);
    }
  }

  const getImageUrl = (id: string | null | undefined): string | null =>
    id ? (imageMap.get(id) ?? null) : null;

  const orgMap = new Map<string, OrganizationRow>(
    dataset.organizations.map((o) => [o.id, o])
  );
  const eventMap = new Map<string, EventRow>(
    dataset.events.map((e) => [e.id, e])
  );
  const tournamentMap = new Map<string, TournamentRow>(
    dataset.tournaments.map((t) => [t.id, t])
  );
  const emceeMap = new Map<string, EmceeRow>(
    dataset.emcees.map((e) => [e.id, e])
  );

  // Sort event_organizations by primary/sort_order before deduplicating per event
  const sortedEventOrgs = [...dataset.eventOrganizations].sort((a, b) => {
    const primaryDiff = (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0);
    if (primaryDiff !== 0) return primaryDiff;
    return (a.sort_order ?? 0) - (b.sort_order ?? 0);
  });

  const eventOrgsMap = new Map<
    string,
    Array<MappedBattleOrganizer & { sortOrder: number }>
  >();
  for (const eo of sortedEventOrgs) {
    const orgRow = eo.organization_id ? orgMap.get(eo.organization_id) : null;
    if (!eo.event_id || !orgRow?.id) continue;

    const list = eventOrgsMap.get(eo.event_id) || [];
    if (!list.some((item) => item.id === orgRow.id)) {
      list.push({
        id: orgRow.id,
        name: orgRow.name,
        slug: orgRow.slug,
        logo: getImageUrl(orgRow.logo_id),
        isPrimary: Boolean(eo.is_primary),
        sortOrder: eo.sort_order ?? 0,
      });
    }
    eventOrgsMap.set(eo.event_id, list);
  }

  const participantsByBattle = new Map<string, BattleParticipantRow[]>();
  for (const bp of dataset.battleParticipants) {
    if (!bp.battle_id) continue;
    const list = participantsByBattle.get(bp.battle_id);
    if (list) list.push(bp);
    else participantsByBattle.set(bp.battle_id, [bp]);
  }

  const videoPartsByBattle = new Map<string, BattleYoutubePartRow[]>();
  for (const part of dataset.battleYoutubeParts) {
    if (!part.battle_id) continue;
    const list = videoPartsByBattle.get(part.battle_id);
    if (list) list.push(part);
    else videoPartsByBattle.set(part.battle_id, [part]);
  }

  const tournamentBattleByBattle = new Map<string, TournamentBattleRow>();
  for (const tb of dataset.tournamentBattles) {
    if (tb.battle_id && !tournamentBattleByBattle.has(tb.battle_id)) {
      tournamentBattleByBattle.set(tb.battle_id, tb);
    }
  }

  const judgmentCountByBattle = new Map<string, number>();
  for (const j of dataset.battleJudgments) {
    if (!j.battle_id) continue;
    judgmentCountByBattle.set(
      j.battle_id,
      (judgmentCountByBattle.get(j.battle_id) || 0) + 1
    );
  }

  return dataset.battles.map((row) => {
    const host = row.host_id ? (emceeMap.get(row.host_id) ?? null) : null;
    const event = row.event_id ? (eventMap.get(row.event_id) ?? null) : null;
    const parentEvent = event?.parent_event_id
      ? (eventMap.get(event.parent_event_id) ?? null)
      : null;
    const eventOrg = event?.organization_id
      ? (orgMap.get(event.organization_id) ?? null)
      : null;

    const tournamentBattlesRow = tournamentBattleByBattle.get(row.id) ?? null;
    const tournament = tournamentBattlesRow?.tournament_id
      ? (tournamentMap.get(tournamentBattlesRow.tournament_id) ?? null)
      : null;
    const tournamentOrg = tournament?.organization_id
      ? (orgMap.get(tournament.organization_id) ?? null)
      : null;
    const tournamentStage = tournamentBattlesRow?.stage || null;

    const mappedEventOrgs =
      (row.event_id ? eventOrgsMap.get(row.event_id) : null) || [];
    const fallbackOrgObj = eventOrg || tournamentOrg || null;
    const fallbackOrgLogo = getImageUrl(fallbackOrgObj?.logo_id);

    const organizers: MappedBattleOrganizer[] =
      mappedEventOrgs.length > 0
        ? mappedEventOrgs.map(({ id, name, slug, logo, isPrimary }) => ({
            id,
            name,
            slug,
            logo,
            isPrimary,
          }))
        : fallbackOrgObj?.id
          ? [
              {
                id: fallbackOrgObj.id,
                name: fallbackOrgObj.name,
                slug: fallbackOrgObj.slug || null,
                logo: fallbackOrgLogo,
                isPrimary: true,
              },
            ]
          : [];

    const primaryOrg = organizers[0] || null;
    const organizationName = primaryOrg?.name ?? fallbackOrgObj?.name ?? null;
    const orgLogoUrl = primaryOrg ? (primaryOrg.logo || null) : fallbackOrgLogo;

    const participants = participantsByBattle.get(row.id) || [];
    const battleTitle =
      row.name || (row.slug ? formatBattleTitle(row.slug) : "Untitled Battle");

    const videoParts = [...(videoPartsByBattle.get(row.id) || [])].sort(
      (a, b) => (a.part_index || 0) - (b.part_index || 0)
    );

    const primaryPart = videoParts[0] || null;
    const primaryVideo = unwrapSingle(primaryPart?.youtube_video);
    const youtubeId = primaryVideo?.youtube_id || null;

    let totalViews = 0;
    for (const part of videoParts) {
      const vid = unwrapSingle(part.youtube_video);
      if (vid?.view_count) totalViews += Number(vid.view_count) || 0;
    }

    const posterUrl = getImageUrl(row.poster_id);
    const eventPosterUrl = getImageUrl(event?.poster_id);
    const parentEventPosterUrl = getImageUrl(parentEvent?.poster_id);
    const fallbackPosterUrl =
      posterUrl || eventPosterUrl || parentEventPosterUrl || null;
    const coverImageUrl = getImageUrl(row.cover_image_id);
    const isPoster = !youtubeId && !coverImageUrl && !!fallbackPosterUrl;
    const thumbnailUrl = youtubeId
      ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
      : coverImageUrl || fallbackPosterUrl;

    const youtubePublishedAt = primaryVideo?.published_at || null;
    const safeEventDate = event?.date
      ? typeof event.date === "string"
        ? event.date.replace(" ", "T")
        : event.date
      : null;
    const safeYoutubeDate = youtubePublishedAt
      ? typeof youtubePublishedAt === "string"
        ? youtubePublishedAt.replace(" ", "T")
        : youtubePublishedAt
      : null;

    const mappedParticipants: MappedBattleParticipant[] = participants.map(
      (participant) => {
        const emcee = participant.emcee_id
          ? (emceeMap.get(participant.emcee_id) ?? null)
          : null;
        const participantOrg = participant.representing_organization_id
          ? (orgMap.get(participant.representing_organization_id) ?? null)
          : null;

        const pObj: Record<string, unknown> = {
          teamSide: participant.team_side || null,
          billedAs: participant.billed_as || null,
          isWinner: Array.isArray(row.winner)
            ? row.winner.includes(participant.team_side ?? "")
            : false,
          isDraw: Array.isArray(row.winner)
            ? row.winner.includes("Draw")
            : false,
          emceeName: emcee?.stage_name || participant.guest_name || null,
          emceeSlug: emcee?.slug || null,
          emceeAvatar: getImageUrl(emcee?.avatar_id),
          isGuest: !participant.emcee_id,
          organizationName: participantOrg?.name || null,
          representing_organization_id:
            participant.representing_organization_id || null,
          is_unofficial: Boolean(participant.is_unofficial),
        };

        for (const key of Object.keys(pObj)) {
          if (pObj[key] === null || pObj[key] === false) {
            delete pObj[key];
          }
        }

        return pObj as MappedBattleParticipant;
      }
    );

    const eventLogoUrl =
      getImageUrl(event?.logo_id) || getImageUrl(parentEvent?.logo_id) || null;
    const tournamentLogoUrl = getImageUrl(tournament?.logo_id);

    const searchIndex = [
      battleTitle,
      row.slug,
      event?.event_name,
      tournament?.name,
      host?.stage_name,
      row.guest_host_name,
      ...organizers.map((o) => o.name),
      ...mappedParticipants.map((p) => p.emceeName),
      ...mappedParticipants.map((p) => p.billedAs),
      ...mappedParticipants.map((p) => p.organizationName),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const battleObj: Record<string, unknown> = {
      id: row.id,
      slug: row.slug || null,
      battleFormat: row.match_format || "1v1",
      tournamentStage: tournamentStage || null,
      viewCount: totalViews,
      battleClass:
        row.is_promo && row.is_tryout
          ? "promo_tryout"
          : row.is_promo
            ? "promo"
            : row.is_tryout
              ? "tryout"
              : tournament
                ? "tournament"
                : "judged",
      eventName: event?.event_name || null,
      eventSlug: event?.slug || null,
      eventCity: event?.city || null,
      eventVenue: event?.venue_name || null,
      eventDate: safeEventDate,
      tournamentName: tournament?.name || null,
      tournamentSlug: tournament?.slug || null,
      organizationName,
      organizationSlug: primaryOrg?.slug ?? fallbackOrgObj?.slug ?? null,
      organizationLogo: orgLogoUrl,
      organizationNames: organizers
        .map((o) => o.name)
        .filter((name): name is string => Boolean(name)),
      organizations: organizers,
      eventLogo: eventLogoUrl,
      tournamentLogo: tournamentLogoUrl,
      title: battleTitle,
      youtubeId,
      thumbnailUrl,
      isPoster,
      posterUrl,
      coverImageUrl,
      isPromo: Boolean(row.is_promo),
      youtubePublishedAt: safeYoutubeDate,
      participants: mappedParticipants,
      judgeCount: judgmentCountByBattle.get(row.id) || 0,
      searchIndex,
      dateMs: safeEventDate ? new Date(safeEventDate).getTime() : 0,
      publishedMs: safeYoutubeDate ? new Date(safeYoutubeDate).getTime() : 0,
      yearInt:
        event?.year ||
        (safeEventDate ? new Date(safeEventDate).getFullYear() : null),
    };

    for (const key of Object.keys(battleObj)) {
      if (
        battleObj[key] === null ||
        battleObj[key] === 0 ||
        battleObj[key] === false
      ) {
        delete battleObj[key];
      }
    }

    return battleObj as unknown as MappedBattle;
  });
}
