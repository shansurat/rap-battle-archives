import type { ScannedMissingVideo } from "@/app/admin/youtube-channels/actions";

export type { ScannedMissingVideo };

export type RowImportOutcome =
  | "idle"
  | "importing"
  | "imported"
  | "linked"
  | "created_draft"
  | "needs_review"
  | "skipped"
  | "failed";

export interface RowImportState {
  status: RowImportOutcome;
  videoId?: string | null;
  battleId?: string | null;
  reason?: string;
  unmatchedNames?: string[];
  error?: string;
}

export interface ScanProgress {
  pagesScanned: number;
  uploadsChecked: number;
  validBattlesFound: number;
  skippedShorts: number;
  backfilledLinks: number;
  isScanning: boolean;
  isComplete: boolean;
  nextPageToken: string | null;
}

export interface ImportStats {
  totalQueued: number;
  processed: number;
  importedOnly: number;
  linked: number;
  createdDraft: number;
  needsReview: number;
  skipped: number;
  failed: number;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatCompactViews(views: number | null | undefined): string {
  if (!views || views <= 0) return "0 views";
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1).replace(/\.0$/, "")}M views`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1).replace(/\.0$/, "")}K views`;
  return `${views} views`;
}
