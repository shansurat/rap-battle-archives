import {
  ArchiveBrowserSkeleton,
  type ArchiveBrowserSkeletonMode,
} from "@/components/archive";
import type { LeagueViewMode } from "./league-filter-toolbar";

const VIEW_MODE_TO_SKELETON: Record<LeagueViewMode, ArchiveBrowserSkeletonMode> =
  {
    compact: "league-compact",
    grid: "league-grid",
  };

export function LeaguesArchiveSkeleton({
  viewMode = "compact",
}: {
  viewMode?: LeagueViewMode;
}) {
  return (
    <ArchiveBrowserSkeleton
      mode={VIEW_MODE_TO_SKELETON[viewMode]}
      loadingLabel="Loading leagues..."
      testId="leagues-archive-skeleton"
      cardTestId="league-skeleton-card"
    />
  );
}
