
export interface BattlePosterItem {
  id?: string;
  image_id?: string;
  public_url: string;
  storage_path?: string | null;
  is_main: boolean;
  sort_order: number;
  alt_text?: string | null;
  caption?: string | null;
  credit?: string | null;
  source_url?: string | null;
}

export interface BattleData {
  id: string;
  name: string;
  slug: string;
  is_promo?: boolean;
  is_tryout?: boolean;
  tournament?: {
    id: string;
    name: string;
    slug: string;
    year: number;
    logo_id?: string;
    logo?: any;
    series?: any;
  };
  event?: {
    id: string;
    event_name: string;
    slug: string;
    city: string;
    country: string;
    date: string;
    venue_name?: string;
    poster_id?: string;
    poster?: any;
    logo_id?: string;
    logo?: any;
    parent_event?: any;
    organization?: {
      id: string;
      name: string;
      slug: string;
      logo_id?: string;
      logo?: any;
      description?: string;
      year_established?: number;
      founder?: string;
    };
    event_organizations?: Array<{
      organization_id?: string | null;
      is_primary?: boolean | null;
      sort_order?: number | null;
      organization?: {
        id: string;
        name: string;
        slug: string;
        logo_id?: string;
        logo?: any;
        description?: string;
        year_established?: number;
        founder?: string;
      } | null;
    }>;
  };
  division?: any;
  host?: any;
  guest_host_name?: string;
  battle_participants: any[];
  battle_youtube_parts: any[];
  battle_judgments: any[];
  transcriptions: any[];
  effective_date?: string;
  poster_id?: string;
  poster?: any;
  posters?: BattlePosterItem[];
  youtube_published_at?: string | null;
  view_count?: number;
  vocal_format?: string;
  match_format?: string;
  winner?: string[] | null;
  primary_language?: string;
  tournament_stage?: string;
  updated_at?: string;
}

export interface PlayerState {
  paused: boolean;
  currentTime: number;
  duration: number;
  muted: boolean;
  volume: number;
  isBuffering: boolean;
}

export interface OrgStats {
  battles: number;
  events: number;
  tournaments: number;
  tournamentBattles?: number;
  tournamentEmcees?: number;
  eventBattles?: number;
}
