export interface BattleImageAsset {
  url: string | null;
  alt: string;
  caption: string | null;
  credit: string | null;
  sourceUrl: string | null;
}

export interface BattlePosterAsset {
  id: string;
  imageId: string | null;
  url: string;
  storagePath: string | null;
  alt: string;
  caption: string | null;
  credit: string | null;
  sourceUrl: string | null;
  isMain: boolean;
  sortOrder: number;
}

export interface BattleOrganizerRef {
  id: string;
  name: string;
  slug: string | null;
  logoUrl: string | null;
  logoStoragePath: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface BattleCrewRef {
  id: string;
  name: string;
  slug: string | null;
}

export interface BattleEventRef {
  id: string;
  eventName: string;
  slug: string;
  date: string | null;
  year: number | null;
  venueName: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  googleMapsUrl: string | null;
  logoUrl: string | null;
  poster: BattleImageAsset | null;
  parentEvent: {
    id: string;
    eventName: string;
    slug: string;
    date: string | null;
    year: number | null;
    venueName: string | null;
    address: string | null;
    city: string | null;
    country: string | null;
    googleMapsUrl: string | null;
    logoUrl: string | null;
    poster: BattleImageAsset | null;
  } | null;
}

export interface BattleTournamentRef {
  id: string;
  name: string;
  slug: string;
  year: number | null;
  stage: string | null;
  matchNumber: number | null;
  tournamentBattleId: string | null;
  nextMatchId: string | null;
  logoUrl: string | null;
  posterUrl: string | null;
}

export interface BattleDivisionRef {
  id: string;
  name: string;
  slug: string | null;
}

export interface BattleHostRef {
  emceeId: string | null;
  name: string;
  slug: string | null;
  avatarUrl: string | null;
}

export interface BattlePriorFormItem {
  battleId: string;
  slug: string;
  outcome: "win" | "loss" | "draw";
  opponentLabel: string;
  eventName: string | null;
  year: number | null;
}

export interface BattlePriorBattleRef {
  battleId: string;
  slug: string;
  outcome: "win" | "loss" | "draw" | "promo" | "unjudged";
  opponentLabel: string;
  eventName: string | null;
  year: number | null;
}

export interface BattleEmceeTitleRef {
  tournamentId: string;
  name: string;
  slug: string | null;
  year: number | null;
}

export interface BattleEmceeSnapshot {
  priorWins: number;
  priorLosses: number;
  priorDraws: number;
  priorDecidedCount: number;
  priorWinRate: number | null;
  enteringStreak: { type: "win" | "loss"; count: number } | null;
  recentPriorForm: BattlePriorFormItem[];
  lastPriorBattle: BattlePriorBattleRef | null;
  leagueBattleOrdinal: number | null;
  overallBattleOrdinal: number | null;
  careerBattlesCount: number;
  careerWins: number;
  careerLosses: number;
  careerDraws: number;
  careerWinRate: number | null;
  debutYear: number | null;
  championshipsCount: number;
  championships: BattleEmceeTitleRef[];
}

export interface BattleParticipantItem {
  id: string;
  emceeId: string | null;
  stageName: string;
  billedAs: string | null;
  guestName: string | null;
  displayName: string;
  slug: string | null;
  hometown: string | null;
  teamSide: string;
  avatarUrl: string | null;
  isUnofficial: boolean;
  isGuest: boolean;
  crews: BattleCrewRef[];
  representingOrg: {
    id: string;
    name: string;
    slug: string | null;
    logoUrl: string | null;
  } | null;
  snapshot: BattleEmceeSnapshot;
}

export interface BattleJudgeVoteItem {
  id: string;
  judgeId: string;
  emceeId: string | null;
  name: string;
  slug: string | null;
  avatarUrl: string | null;
  votedForTeam: string | null;
  sortOrder: number;
  isEmcee: boolean;
  isAnonymous: boolean;
  foughtCount: number;
  judgedCount: number;
  judgedOrdinal: number | null;
  decidedJudgedCount: number;
  majorityRate: number | null;
  foughtCompetitors: string[];
}

export interface BattleChapterItem {
  id: string;
  title: string;
  type: string | null;
  timestampStart: string;
  startSeconds: number;
}

export interface BattleVideoPartItem {
  id: string;
  partIndex: number;
  partLabel: string | null;
  youtubeId: string;
  youtubeTitle: string | null;
  viewCount: number;
  durationSeconds: number;
  publishedAt: string | null;
  updatedAt: string | null;
  chapters: BattleChapterItem[];
}

export type BattleVerdictKind =
  | "unanimous"
  | "clear-split"
  | "close-1-vote"
  | "decided-unscored"
  | "draw"
  | "no-show"
  | "promo"
  | "tryout"
  | "upcoming"
  | "unjudged";

export interface BattleTeamVoteBreakdown {
  teamSide: string;
  teamLabel: string;
  votes: number;
  pct: number;
  isWinningSide: boolean;
  judges: BattleJudgeVoteItem[];
}

export interface BattleDecisionSummary {
  kind: BattleVerdictKind;
  badgeLabel: string;
  headlineLabel: string;
  winnerTeamSides: string[];
  winnerLabel: string | null;
  isDecided: boolean;
  isJudged: boolean;
  isDraw: boolean;
  isNoShow: boolean;
  scoreLabel: string | null;
  winningVotes: number;
  losingVotes: number;
  totalVotes: number;
  voteMargin: number | null;
  teamBreakdowns: BattleTeamVoteBreakdown[];
  drawJudges: BattleJudgeVoteItem[];
  unjudgedJudges: BattleJudgeVoteItem[];
}

export interface BattleRematchItem {
  id: string;
  slug: string;
  matchupLabel: string;
  eventName: string | null;
  date: string | null;
  year: number | null;
  winnerLabel: string | null;
  isDraw: boolean;
  isCurrent: boolean;
  meetingNumber: number;
}

export interface BattleBracketMatchRef {
  battleId: string;
  slug: string;
  matchupLabel: string;
  stage: string | null;
  winnerLabel: string | null;
}

export interface BattleBracketContext {
  tournamentId: string;
  tournamentName: string;
  tournamentSlug: string;
  stage: string | null;
  isFinals: boolean;
  logoUrl: string | null;
  totalTournamentBattles: number;
  feederMatches: BattleBracketMatchRef[];
  nextMatch: BattleBracketMatchRef | null;
}

export interface BattleSiblingItem {
  id: string;
  slug: string;
  matchupLabel: string;
  matchFormat: string | null;
  tournamentStage: string | null;
  tournamentName: string | null;
  isFinals: boolean;
  winnerLabel: string | null;
  isDraw: boolean;
  isPromo: boolean;
  isTryout: boolean;
  isUpcoming: boolean;
  viewCount: number;
}

export interface BattleOrgStatEntry {
  battles: number;
  events: number;
  tournaments: number;
}

export interface BattleOrgStatsMap {
  battles: number;
  events: number;
  tournaments: number;
  byId: Record<string, BattleOrgStatEntry>;
  eventBattles: number;
  tournamentBattles: number;
}

export interface BattleDetailModel {
  id: string;
  slug: string;
  name: string | null;
  matchupLabel: string;
  matchFormat: string | null;
  vocalFormat: string | null;
  primaryLanguage: string | null;
  isPromo: boolean;
  isTryout: boolean;
  isUploaded: boolean;
  isUpcoming: boolean;
  daysUntilBattle: number | null;
  winner: string[];
  heldDate: string | null;
  heldDateDisplay: string | null;
  year: number | null;
  youtubePublishedAt: string | null;
  viewCount: number;
  viewsUpdatedAt: string | null;
  totalDurationSeconds: number;
  organizers: BattleOrganizerRef[];
  event: BattleEventRef | null;
  tournament: BattleTournamentRef | null;
  division: BattleDivisionRef | null;
  host: BattleHostRef | null;
  teams: BattleParticipantItem[][];
  participants: BattleParticipantItem[];
  judges: BattleJudgeVoteItem[];
  videoParts: BattleVideoPartItem[];
  primaryChapters: BattleChapterItem[];
  posters: BattlePosterAsset[];
  mainPoster: BattlePosterAsset | null;
  fallbackPoster: BattleImageAsset | null;
  coverImageUrl: string | null;
  heroThumbnail: string | null;
  heroThumbnailFallback: string | null;
  decision: BattleDecisionSummary;
  rematches: BattleRematchItem[];
  bracketContext: BattleBracketContext | null;
  siblingBattles: BattleSiblingItem[];
  orgStats: BattleOrgStatsMap;
}

export interface WatchVideoPartRaw {
  part_index?: number | null;
  part_label?: string | null;
  youtube_video?: {
    id?: string | null;
    youtube_id?: string | null;
    youtube_title?: string | null;
    view_count?: number | null;
    duration_seconds?: number | null;
    published_at?: string | null;
    updated_at?: string | null;
    youtube_video_transcriptions?:
      | { full_text?: string | null; utterances?: unknown; words?: unknown[] }
      | Array<{ full_text?: string | null; utterances?: unknown; words?: unknown[] }>
      | null;
    video_chapters?: Array<{
      id?: string | null;
      chapter_title?: string | null;
      chapter_type?: string | null;
      timestamp_start?: string | null;
    }> | null;
  } | null;
}

export interface BattlePagePayload {
  battle: BattleDetailModel;
  /** Raw video parts + pre-processed transcript lines for WatchTab playback & synced lyrics */
  watchVideoParts: WatchVideoPartRaw[];
  processedLines: unknown[];
}
