export type BatchMode = "battles" | "review" | "transcribe" | "chapters" | "cleanup" | "sync";

export type TaskStatus = "pending" | "processing" | "transcribing" | "completed" | "error";

export type BattleTaskOutcome = "linked" | "created_draft" | "needs_review" | "skipped" | "failed";

export type BatchSortOption = "date_desc" | "date_asc" | "views_desc" | "views_asc";

export type TranscribeSortOption =
  | "views_desc"
  | "views_asc"
  | "date_desc"
  | "date_asc"
  | "duration_desc"
  | "duration_asc";

export interface TranscribeLeagueOption {
  id: string;
  name: string;
  count: number;
}

export interface BatchTask {
  id: string;
  youtube_id: string;
  youtube_title?: string | null;
  title: string;
  status: TaskStatus;
  subStatus?: string;
  error?: string;
  // Transcribe mode fields
  assemblyId?: string;
  source?: "supabase" | "rapidapi";
  leagueId?: string | null;
  leagueName?: string | null;
  leagueIds?: string[];
  leagueNames?: string[];
  battleName?: string | null;
  duration_seconds?: number | null;
  channelTitle?: string | null;
  // Chapters mode fields
  hasTranscription?: boolean;
  // Battles mode fields
  isLikelyBattle?: boolean;
  battleOutcome?: BattleTaskOutcome;
  battleId?: string | null;
  // Shared metadata for sorting/display
  published_at?: string | null;
  view_count?: number;
  // Battles mode fields
  autoBattleStatus?: string | null;
  forceIngest?: boolean;
}

export interface BatchStats {
  total: number;
  completed: number;
  failed: number;
  pending: number;
  active: number;
  pct: number;
  // Battles breakdown
  linked: number;
  drafts: number;
  needsReview: number;
  skipped: number;
}

export type UpdateTaskFn = (id: string, updates: Partial<BatchTask>) => void;
