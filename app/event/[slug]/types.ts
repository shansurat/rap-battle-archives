export interface EventImageRef {
  url: string | null;
  alt: string;
  caption: string | null;
  credit: string | null;
  sourceUrl: string | null;
}

export interface EventOrganizerRef {
  id: string;
  name: string;
  slug: string | null;
  logoUrl: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface EventDivisionRef {
  id: string;
  name: string;
  slug: string | null;
}

export interface EventParentRef {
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
  poster: EventImageRef | null;
  logo: EventImageRef | null;
  seriesId: string | null;
  seriesName: string | null;
  seriesSlug: string | null;
}

export interface EventDayRef {
  id: string;
  eventName: string;
  shortLabel: string;
  slug: string;
  date: string | null;
  year: number | null;
  battlesCount: number;
  poster: EventImageRef | null;
}

export interface EventBattleParticipantRef {
  id: string;
  emceeId: string | null;
  stageName: string;
  billedAs: string | null;
  slug: string | null;
  teamSide: string;
  avatarUrl: string | null;
  isUnofficial: boolean;
}

export interface EventBattleJudgeRef {
  judgeId: string;
  emceeId: string | null;
  name: string;
  slug: string | null;
  avatarUrl: string | null;
  votedForTeam: string | null;
}

export interface EventBattleHostRef {
  emceeId: string | null;
  name: string;
  slug: string | null;
  avatarUrl: string | null;
}

export interface EventBattleTournamentRef {
  id: string;
  name: string;
  slug: string;
  year: number | null;
  stage: string | null;
  logoUrl: string | null;
  posterUrl: string | null;
}

export type EventBattleClass = "standard" | "tournament" | "promo" | "tryout";

export type EventBattleDecisionKind =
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

export interface EventBattlePosterAsset {
  id: string;
  url: string;
  alt: string;
  caption: string | null;
  credit: string | null;
  sourceUrl: string | null;
  isMain: boolean;
}

export interface EventBattleItem {
  id: string;
  slug: string;
  name: string | null;
  matchupLabel: string;
  cardOrderIndex: number;
  eventId: string;
  eventName: string;
  eventSlug: string;
  eventDate: string | null;
  dayLabel: string | null;
  matchFormat: string | null;
  vocalFormat: string | null;
  primaryLanguage: string | null;
  battleClass: EventBattleClass;
  isPromo: boolean;
  isTryout: boolean;
  isJudged: boolean;
  isUploaded: boolean;
  isUpcoming: boolean;
  winner: string[];
  winnerTeamSides: string[];
  winnerLabel: string | null;
  isNoShow: boolean;
  isDraw: boolean;
  scoreLabel: string | null;
  winningVotes: number;
  losingVotes: number;
  totalVotes: number;
  voteMargin: number | null;
  decisionKind: EventBattleDecisionKind;
  viewCount: number;
  durationSeconds: number;
  effectiveDate: string | null;
  effectiveDateMs: number;
  yearInt: number | null;
  youtubePublishedAt: string | null;
  primaryYoutubeId: string | null;
  customCoverUrl: string | null;
  coverUrl: string | null;
  coverFallbackUrl: string | null;
  posterUrl: string | null;
  posters: EventBattlePosterAsset[];
  participants: EventBattleParticipantRef[];
  judges: EventBattleJudgeRef[];
  host: EventBattleHostRef | null;
  tournament: EventBattleTournamentRef | null;
  organizers: EventOrganizerRef[];
}

export interface EventDetailData {
  id: string;
  eventName: string;
  slug: string;
  description: string | null;
  date: string | null;
  endDate: string | null;
  eventDates: string[];
  formattedDate: string | null;
  year: number | null;
  venueName: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  googleMapsUrl: string | null;
  division: EventDivisionRef | null;
  organizers: EventOrganizerRef[];
  poster: EventImageRef | null;
  logo: EventImageRef | null;
  parentEvent: EventParentRef | null;
  childDays: EventDayRef[];
  siblingDays: EventDayRef[];
  seriesRootId: string | null;
  seriesName: string | null;
  seriesSlug: string | null;
  isMultiDayParent: boolean;
  isChildDay: boolean;
  isUpcoming: boolean;
  daysUntilEvent: number | null;
}

export interface EventSeriesEdition {
  id: string;
  eventName: string;
  slug: string;
  date: string | null;
  endDate: string | null;
  eventDates: string[];
  formattedDate: string | null;
  year: number | null;
  venueName: string | null;
  city: string | null;
  country: string | null;
  posterUrl: string | null;
  battlesCount: number;
  childDaysCount: number;
  editionNumber: number;
  isCurrent: boolean;
}

export interface EventTournamentSummary {
  id: string;
  name: string;
  slug: string;
  year: number | null;
  logoUrl: string | null;
  stages: string[];
  battlesCount: number;
  hasFinals: boolean;
}

export type EventRosterOutcome =
  | "win"
  | "loss"
  | "draw"
  | "unjudged"
  | "promo"
  | "tryout"
  | "upcoming"
  | "unofficial";

export interface EventRosterBattleRef {
  battleId: string;
  battleSlug: string;
  matchupLabel: string;
  outcome: EventRosterOutcome;
  scoreLabel: string | null;
  dayLabel: string | null;
}

export interface EventRosterMember {
  key: string;
  emceeId: string | null;
  stageName: string;
  slug: string | null;
  avatarUrl: string | null;
  billedAs: string | null;
  battles: EventRosterBattleRef[];
  winsCount: number;
  lossesCount: number;
  drawsCount: number;
}

export interface EventJudgeSummary {
  key: string;
  judgeId: string;
  emceeId: string | null;
  name: string;
  slug: string | null;
  avatarUrl: string | null;
  battlesJudgedCount: number;
  battleSlugs: string[];
}

export interface EventHostSummary {
  key: string;
  emceeId: string | null;
  name: string;
  slug: string | null;
  avatarUrl: string | null;
  battlesHostedCount: number;
}

export interface EventPosterGalleryItem {
  id: string;
  url: string;
  alt: string;
  caption: string | null;
  credit: string | null;
  sourceUrl: string | null;
  kind: "event" | "day" | "battle";
  badgeLabel: string;
  battleSlug?: string | null;
  daySlug?: string | null;
  isMain?: boolean;
}

export interface EventJudgingBreakdown {
  totalBattles: number;
  judgedCount: number;
  scoredCount: number;
  unanimousCount: number;
  clearSplitCount: number;
  closeOneVoteCount: number;
  drawCount: number;
  decidedUnscoredCount: number;
  otherCount: number;
  totalJudgeVotes: number;
  avgPanelSize: number | null;
  unanimousRate: number | null;
}

export interface EventSplitBucket {
  key: string;
  label: string;
  count: number;
  pct: number;
}

export interface EventCardHighlights {
  mostViewed: EventBattleItem | null;
  closestDecision: EventBattleItem | null;
  featuredTournamentMatch: EventBattleItem | null;
  longestBattle: EventBattleItem | null;
}

export interface EventCardStats {
  totalBattles: number;
  uploadedBattles: number;
  upcomingBattles: number;
  totalViews: number;
  avgViews: number;
  medianViews: number;
  peakViews: number;
  totalDurationSeconds: number;
  avgDurationSeconds: number;
  longestBattle: EventBattleItem | null;
  shortestBattle: EventBattleItem | null;
  uniqueEmceesCount: number;
  uniqueJudgesCount: number;
  uniqueHostsCount: number;
  tournaments: EventTournamentSummary[];
  roster: EventRosterMember[];
  judges: EventJudgeSummary[];
  hosts: EventHostSummary[];
  posters: EventPosterGalleryItem[];
  judgingBreakdown: EventJudgingBreakdown;
  formatSplits: EventSplitBucket[];
  vocalSplits: EventSplitBucket[];
  classSplits: EventSplitBucket[];
  viewsDistribution: EventBattleItem[];
  highlights: EventCardHighlights;
}

export interface EventPagePayload {
  event: EventDetailData;
  battles: EventBattleItem[];
  seriesEditions: EventSeriesEdition[];
  prevEdition: EventSeriesEdition | null;
  nextEdition: EventSeriesEdition | null;
  currentEditionNumber: number | null;
  stats: EventCardStats;
  heroBackdropUrl: string | null;
  heroBackdropFallbackUrl: string | null;
  heroBackdropIsPortrait: boolean;
}
