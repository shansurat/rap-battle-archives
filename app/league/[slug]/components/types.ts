export interface LeagueDivision {
  id: string;
  name: string;
  slug: string | null;
  status?: string;
  description?: string | null;
}

export interface YouTubeChannelData {
  id: string;
  channel_id: string;
  channel_title: string;
  channel_handle?: string | null;
  view_count?: number | null;
  subscriber_count?: number | null;
  video_count?: number | null;
  thumbnail_url?: string | null;
}

export interface LeagueBattleParticipant {
  id: string;
  team_side: string;
  billed_as?: string | null;
  is_unofficial?: boolean;
  emcee?: {
    id: string;
    stage_name: string;
    slug: string;
    avatarUrl?: string | null;
  } | null;
}

export interface LeagueBattle {
  id: string;
  slug: string;
  name?: string | null;
  match_format?: string | null;
  vocal_format?: string | null;
  primary_language?: string | null;
  view_count: number;
  is_promo?: boolean;
  is_tryout?: boolean;
  status: string;
  created_at?: string;
  winner?: string[] | string | null;
  event?: {
    id: string;
    event_name: string;
    slug: string;
    date?: string | null;
  } | null;
  posterUrl?: string | null;
  coverUrl?: string | null;
  participants: LeagueBattleParticipant[];
  duration_seconds?: number;
}

export interface LeagueEvent {
  id: string;
  event_name: string;
  slug: string;
  date?: string | null;
  year?: number | null;
  venue_name?: string | null;
  city?: string | null;
  country?: string | null;
  status: string;
  posterUrl?: string | null;
  logoUrl?: string | null;
  battlesCount: number;
  coOrganizers?: Array<{
    id: string;
    name: string;
    slug: string | null;
  }>;
}

export interface LeagueTournament {
  id: string;
  name: string;
  slug: string;
  year?: number | null;
  status: string;
  logoUrl?: string | null;
  posterUrl?: string | null;
}

export interface LeagueEmcee {
  id: string;
  stage_name: string;
  slug: string;
  avatarUrl?: string | null;
  isActive: boolean;
  debutYear?: number | null;
  divisionName?: string | null;
  battlesCount: number;
}

export interface LeagueStats {
  totalBattles: number;
  totalViews: number;
  totalEvents: number;
  totalTournaments: number;
  totalEmcees: number;
}

export interface LeagueData {
  id: string;
  name: string;
  slug: string;
  aliases?: string[] | null;
  description?: string | null;
  status: string;
  founder?: string | null;
  country?: string | null;
  year_established?: number | null;
  organization_type?: string | null;
  operating_status?: string | null;
  socials?: Record<string, string> | null;
  logoUrl?: string | null;
  logoAlt?: string | null;
  coverUrl?: string | null;
  divisions: LeagueDivision[];
  youtubeChannel?: YouTubeChannelData | null;
}
