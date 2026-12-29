export type EmceeBattleOutcome =
  | "win"
  | "loss"
  | "draw"
  | "promo"
  | "tryout"
  | "upcoming"
  | "unjudged"
  | "unofficial";

export interface EmceeAvatarData {
  url: string | null;
  alt: string;
  caption: string | null;
  credit: string | null;
  sourceUrl: string | null;
}

export interface EmceeCrewItem {
  id: string;
  name: string;
  slug: string | null;
  logoUrl: string | null;
  isActiveMember: boolean;
}

export interface EmceeLeagueAffiliation {
  organizationId: string;
  name: string;
  slug: string | null;
  logoUrl: string | null;
  divisionName: string | null;
  debutYear: number | null;
  isActive: boolean;
}

export interface EmceeLeagueFormItem {
  battleId: string;
  slug: string;
  outcome: "win" | "loss" | "draw";
  opponentLabel: string;
  eventName: string | null;
  year: number | null;
}

export interface EmceeLeagueBattleRef {
  slug: string;
  opponentLabel: string;
  eventName: string | null;
  year: number | null;
  viewCount: number;
  outcome: EmceeBattleOutcome;
}

export interface EmceeLeagueTitleRef {
  tournamentId: string;
  name: string;
  slug: string;
  year: number | null;
}

export interface EmceeLeagueSummary {
  organizationId: string;
  name: string;
  slug: string | null;
  logoUrl: string | null;
  divisionName: string | null;
  debutYear: number | null;
  firstYear: number | null;
  lastYear: number | null;
  isActive: boolean | null;
  battlesCount: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number | null;
  unanimousWins: number;
  totalViews: number;
  avgViews: number;
  sharePct: number | null;
  votesFor: number;
  votesAgainst: number;
  voteSharePct: number | null;
  recentForm: EmceeLeagueFormItem[];
  debutBattle: EmceeLeagueBattleRef | null;
  topBattle: EmceeLeagueBattleRef | null;
  championships: EmceeLeagueTitleRef[];
}

export interface EmceeSocialLink {
  platform: string;
  url: string;
}

export interface EmceeTagItem {
  id: string;
  name: string;
}

export interface EmceeProfileData {
  id: string;
  slug: string;
  stageName: string;
  realName: string | null;
  aliases: string[];
  hometown: string | null;
  birthdate: string | null;
  deathDate: string | null;
  genderIdentity: string | null;
  bioMarkdown: string | null;
  updatedAt: string | null;
  avatar: EmceeAvatarData;
  crews: EmceeCrewItem[];
  leagueAffiliations: EmceeLeagueAffiliation[];
  tags: EmceeTagItem[];
  socials: EmceeSocialLink[];
}

export interface EmceeBattleParticipantRef {
  id: string;
  emceeId: string | null;
  stageName: string;
  billedAs: string | null;
  slug: string | null;
  teamSide: string;
  avatarUrl: string | null;
  isUnofficial: boolean;
}

export interface EmceeOrganizerRef {
  id: string;
  name: string;
  slug: string | null;
  logoUrl: string | null;
}

export type EmceeBattleClass =
  | "tournament"
  | "promo_tryout"
  | "promo"
  | "tryout"
  | "standard";

export interface EmceeBattleTournamentRef {
  id: string;
  name: string;
  slug: string;
  year: number | null;
  stage: string | null;
  logoUrl: string | null;
  posterUrl: string | null;
  organizationName: string | null;
  organizationSlug: string | null;
  organizationLogoUrl: string | null;
}

export interface EmceeBattleItem {
  id: string;
  slug: string;
  name: string | null;
  matchupLabel: string;
  opponentsLabel: string;
  teammatesLabel: string | null;
  myTeamSide: string;
  billedAs: string | null;
  isUnofficial: boolean;
  matchFormat: string | null;
  vocalFormat: string | null;
  primaryLanguage: string | null;
  battleClass: EmceeBattleClass;
  isPromo: boolean;
  isTryout: boolean;
  isJudged: boolean;
  winner: string[];
  outcome: EmceeBattleOutcome;
  scoreLabel: string | null;
  isUnanimous: boolean;
  isSplit: boolean;
  votesForMe: number;
  votesAgainstMe: number;
  judgmentsCount: number;
  viewCount: number;
  durationSeconds: number;
  isUploaded: boolean;
  eventDate: string | null;
  effectiveDate: string | null;
  effectiveDateMs: number;
  yearInt: number | null;
  youtubePublishedAt: string | null;
  primaryYoutubeId: string | null;
  customCoverUrl: string | null;
  coverUrl: string | null;
  coverFallbackUrl: string | null;
  posterUrl: string | null;
  eventId: string | null;
  eventName: string | null;
  eventSlug: string | null;
  eventLogoUrl: string | null;
  venueName: string | null;
  city: string | null;
  country: string | null;
  organizers: EmceeOrganizerRef[];
  primaryLeagueName: string | null;
  primaryLeagueSlug: string | null;
  primaryLeagueLogoUrl: string | null;
  tournament: EmceeBattleTournamentRef | null;
  participants: EmceeBattleParticipantRef[];
  opponents: EmceeBattleParticipantRef[];
  teammates: EmceeBattleParticipantRef[];
}

export interface EmceeTournamentPlacementInput {
  tournamentId: string;
  name: string;
  slug: string;
  year: number | null;
  logoUrl: string | null;
  posterUrl: string | null;
  organizationName: string | null;
  organizationSlug: string | null;
  organizationLogoUrl: string | null;
  placement: number;
}

export interface EmceeTournamentRun {
  tournamentId: string;
  name: string;
  slug: string;
  year: number | null;
  logoUrl: string | null;
  posterUrl: string | null;
  organizationName: string | null;
  organizationSlug: string | null;
  organizationLogoUrl: string | null;
  placement: number | null;
  furthestStage: string | null;
  isChampion: boolean;
  isRunnerUp: boolean;
  isOngoing: boolean;
  battles: EmceeBattleItem[];
}

export interface EmceeJudgedBattle {
  battleId: string;
  slug: string;
  matchupLabel: string;
  eventName: string | null;
  eventSlug: string | null;
  leagueName: string | null;
  leagueSlug: string | null;
  leagueLogoUrl: string | null;
  effectiveDate: string | null;
  effectiveDateMs: number;
  votedForTeam: string;
  votedForLabel: string;
  finalWinnerLabel: string | null;
  scoreLabel: string | null;
  alignment: "majority" | "dissent" | "tie" | "unjudged";
  viewCount: number;
}

export interface EmceeHostedBattle {
  battleId: string;
  slug: string;
  matchupLabel: string;
  eventName: string | null;
  eventSlug: string | null;
  leagueName: string | null;
  leagueSlug: string | null;
  leagueLogoUrl: string | null;
  effectiveDate: string | null;
  effectiveDateMs: number;
  matchFormat: string | null;
  viewCount: number;
}

export interface EmceeRecordSummary {
  wins: number;
  losses: number;
  draws: number;
  judgedCount: number;
  winRate: number | null;
  unanimousWins: number;
  splitWins: number;
}

export interface EmceeStreak {
  type: "win" | "loss";
  count: number;
}

export interface EmceePartnerChampionshipRef {
  tournamentId: string;
  name: string;
  slug: string;
  year: number | null;
}

export interface EmceeOpponentStat {
  emceeId: string | null;
  stageName: string;
  slug: string | null;
  avatarUrl: string | null;
  battlesCount: number;
  wins: number;
  losses: number;
  draws: number;
  unjudgedCount: number;
  hasUpcoming: boolean;
  solo1v1Count: number;
  solo1v1Wins: number;
  solo1v1Losses: number;
  solo1v1Draws: number;
  votesFor: number;
  votesAgainst: number;
  formats: string[];
  leagues: string[];
  totalViews: number;
  firstYear: number | null;
  lastYear: number | null;
  battles: EmceeBattleItem[];
}

export interface EmceePartnerStat {
  emceeId: string | null;
  stageName: string;
  slug: string | null;
  avatarUrl: string | null;
  battlesCount: number;
  wins: number;
  losses: number;
  draws: number;
  unjudgedCount: number;
  hasUpcoming: boolean;
  winRate: number | null;
  votesFor: number;
  votesAgainst: number;
  formats: string[];
  leagues: string[];
  totalViews: number;
  firstYear: number | null;
  lastYear: number | null;
  championshipsTogether: EmceePartnerChampionshipRef[];
  tournamentRunsCount: number;
  battles: EmceeBattleItem[];
}

export interface EmceeJudgingStats {
  totalJudged: number;
  decidedJudged: number;
  majorityCount: number;
  dissentCount: number;
  majorityRate: number | null;
  leaguesJudged: string[];
}

export interface EmceeYearActivity {
  year: number;
  count: number;
}

export interface EmceeJudgeVoteSummary {
  votesFor: number;
  votesAgainst: number;
  voteSharePct: number | null;
  scoredBattlesCount: number;
}

export interface EmceeSplitBucket {
  key: string;
  label: string;
  count: number;
  record: EmceeRecordSummary;
}

export interface EmceeFormatSplits {
  solo1v1: EmceeSplitBucket;
  multiFormat: EmceeSplitBucket;
  tournament: EmceeSplitBucket;
  standard: EmceeSplitBucket;
  vocalStyles: EmceeSplitBucket[];
}

export interface EmceeJudgingCoverage {
  eligibleJudgedCount: number;
  recordedCount: number;
  missingResultCount: number;
}

export interface EmceeStreakRecord {
  count: number;
  startDate: string | null;
  endDate: string | null;
  startYear: number | null;
  endYear: number | null;
  isActive: boolean;
}

export interface EmceeClutchRecord {
  wins: number;
  losses: number;
  count: number;
  winRate: number | null;
}

export interface EmceeBusiestYear {
  year: number;
  count: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface EmceeLayoffRecord {
  gapDays: number;
  fromYear: number | null;
  toYear: number | null;
  fromBattleSlug: string;
  toBattleSlug: string;
  toOpponentsLabel: string;
}

export interface EmceeViewTiers {
  uploadedCount: number;
  over1MCount: number;
  over5MCount: number;
  over10MCount: number;
  over1MPct: number | null;
}

export interface EmceeCareerExtremes {
  longestWinStreak: EmceeStreakRecord | null;
  longestUnbeatenStreak: EmceeStreakRecord | null;
  clutchRecord: EmceeClutchRecord;
  busiestYear: EmceeBusiestYear | null;
  longestLayoff: EmceeLayoffRecord | null;
  viewTiers: EmceeViewTiers;
}

export type EmceeDecisionMarginBucketKey =
  | "unanimous_win"
  | "clear_split_win"
  | "close_win"
  | "draw"
  | "close_loss"
  | "clear_split_loss"
  | "unanimous_loss";

export interface EmceeDecisionMarginBucket {
  key: EmceeDecisionMarginBucketKey;
  label: string;
  tone: "win" | "draw" | "loss";
  intensity: "high" | "medium" | "low";
  count: number;
  pct: number;
  scorelines: Array<{ label: string; count: number }>;
  battles: EmceeBattleItem[];
}

export interface EmceeDecisionMarginSummary {
  scoredCount: number;
  unscoredDecidedCount: number;
  buckets: EmceeDecisionMarginBucket[];
}

export interface EmceeTournamentStageBucket {
  key: string;
  label: string;
  rank: number;
  count: number;
  upcomingCount: number;
  record: EmceeRecordSummary;
  battles: EmceeBattleItem[];
}

export interface EmceeTournamentStageBreakdown {
  totalStagedBattles: number;
  unstagedBattlesCount: number;
  runsCount: number;
  finalsCount: number;
  championshipsCount: number;
  overallRecord: EmceeRecordSummary;
  stages: EmceeTournamentStageBucket[];
}

export type EmceeCareerFirstKind =
  | "first_battle"
  | "first_official"
  | "first_win"
  | "first_unanimous_win"
  | "first_loss"
  | "first_multi_format"
  | "first_vocal_style"
  | "first_language"
  | "first_international"
  | "first_tournament"
  | "first_finals"
  | "first_championship"
  | "first_rematch"
  | "first_judged"
  | "first_hosted";

export interface EmceeCareerFirst {
  kind: EmceeCareerFirstKind;
  label: string;
  targetType: "battle" | "tournament" | "judged" | "hosted";
  targetId: string;
  href: string;
  title: string;
  opponentsLabel?: string | null;
  teammatesLabel?: string | null;
  billedAs?: string | null;
  contextLabel: string | null;
  effectiveDate: string | null;
  effectiveDateMs: number;
  yearInt: number | null;
  careerBattleNumber: number | null;
  outcome?: EmceeBattleOutcome | null;
  scoreLabel?: string | null;
  detailNote?: string | null;
}

export interface EmceeCareerFirstGroup {
  key: string;
  targetType: EmceeCareerFirst["targetType"];
  targetId: string;
  href: string;
  kinds: EmceeCareerFirstKind[];
  labels: string[];
  title: string;
  opponentsLabel?: string | null;
  teammatesLabel?: string | null;
  billedAs?: string | null;
  contextLabel: string | null;
  effectiveDate: string | null;
  effectiveDateMs: number;
  yearInt: number | null;
  careerBattleNumber: number | null;
  outcome?: EmceeBattleOutcome | null;
  scoreLabel?: string | null;
  detailNotes: string[];
}

export interface EmceeCareerStats {
  totalBattles: number;
  twoVsTwoCount: number;
  totalViews: number;
  avgViews: number;
  medianViews: number;
  totalDurationSeconds: number;
  overallRecord: EmceeRecordSummary;
  solo1v1Record: EmceeRecordSummary;
  streak: EmceeStreak | null;
  recentForm: EmceeBattleItem[];
  judgeVotes: EmceeJudgeVoteSummary;
  formatSplits: EmceeFormatSplits;
  viewsTrend: EmceeBattleItem[];
  judgingCoverage: EmceeJudgingCoverage;
  decisionMargins: EmceeDecisionMarginSummary;
  tournamentStageBreakdown: EmceeTournamentStageBreakdown;
  careerExtremes: EmceeCareerExtremes;
  activeYearStart: number | null;
  activeYearEnd: number | null;
  activityByYear: EmceeYearActivity[];
  debutBattle: EmceeBattleItem | null;
  latestBattle: EmceeBattleItem | null;
  topBattle: EmceeBattleItem | null;
  upcomingBattle: EmceeBattleItem | null;
  careerFirsts: EmceeCareerFirst[];
  championships: EmceeTournamentRun[];
  tournamentRuns: EmceeTournamentRun[];
  leagueBreakdown: EmceeLeagueSummary[];
  frequentOpponents: EmceeOpponentStat[];
  tagTeamPartners: EmceePartnerStat[];
  judgingStats: EmceeJudgingStats;
  hostedCount: number;
}

export interface EmceePagePayload {
  profile: EmceeProfileData;
  battles: EmceeBattleItem[];
  judgedBattles: EmceeJudgedBattle[];
  hostedBattles: EmceeHostedBattle[];
  stats: EmceeCareerStats;
  heroBackdropUrl: string | null;
  heroBackdropFallbackUrl: string | null;
  heroBackdropIsPortrait: boolean;
}
