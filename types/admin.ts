export interface BattlePosterItem {
  id?: string;
  image_id?: string;
  public_url: string;
  is_main: boolean;
  sort_order: number;
  alt_text?: string | null;
  caption?: string | null;
  credit?: string | null;
  source_url?: string | null;
}

export type BattleRow = {
  id: string;
  slug: string | null;
  score_tally?: string | null;
  tally_str?: string | null;
  winner_name?: string | null;
  event_date?: string | null;
  event_id: string | null;
  tournament_id: string | null;
  division_id: string | null;
  tournament_stage: string | null;
  match_format: string | null;
  vocal_format: string | null;
  primary_language: string | null;
  is_promo: boolean;
  is_tryout: boolean;
  name: string | null;
  status: string;
  created_at?: string;
  updated_at?: string;

  event?: {
    id: string;
    event_name: string | null;
    slug: string | null;
    organization?: {
      id: string;
      name: string | null;
      slug: string | null;
      logo?: {
        public_url: string;
      } | null;
    } | null;
    organizers?: Array<{
      id: string;
      name: string;
      slug: string | null;
      logoUrl: string | null;
      isPrimary: boolean;
      sortOrder: number;
    }>;
  } | null;
  /** Resolved league: prefers event.organization, falls back to linked YouTube channel's organization */
  organization?: {
    id: string;
    name: string | null;
    slug: string | null;
    logo?: {
      public_url: string;
    } | null;
  } | null;
  /** Primary linked YouTube channel (fallback when neither event nor channel has an organization) */
  source_channel?: {
    id: string;
    title: string;
    thumbnail_url: string | null;
  } | null;
  poster?: {
    public_url: string;
    alt_text?: string | null;
    caption?: string | null;
    credit?: string | null;
    source_url?: string | null;
  } | null;
  posters?: BattlePosterItem[];
  cover_image?: {
    public_url: string;
    alt_text?: string | null;
    caption?: string | null;
    credit?: string | null;
    source_url?: string | null;
  } | null;
  tournament?: { id: string; name: string | null; slug: string | null; year: number | null } | null;
  division?: { name: string | null } | null;
  host?: { stage_name: string | null } | null;
  participants: {
    id: string;
    emcee_id: string | null;
    guest_name?: string | null;
    team_side: string;
    billed_as: string | null;
    representing_organization_id: string | null;
    emcee_name: string;
    emcee_slug: string | null;
    is_unofficial: boolean;
  }[];
  visual_title: string;
  broadcast_date?: string | null;
  youtube_parts: {
    id: string;
    youtube_video_id: string;
    part_index: number;
    part_label: string | null;
    timestamp_start: string | null;
    timestamp_end: string | null;
    youtube_video: {
      id: string;
      youtube_id: string;
      youtube_title: string;
      duration_seconds?: number;
      published_at?: string | null;
    } | null;
  }[];
};

export type SortKey = keyof BattleRow | "event_name" | "tournament_name" | "league_name";
