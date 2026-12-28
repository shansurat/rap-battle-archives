import {
  ArchiveBrowserSkeleton,
  type ArchiveBrowserSkeletonMode,
} from "@/components/archive";
import type { TournamentViewMode } from "./tournament-filter-toolbar";

const VIEW_MODE_TO_SKELETON: Record<
  TournamentViewMode,
  ArchiveBrowserSkeletonMode
> = {
  compact: "tournament-compact",
  grid: "tournament-grid",
};

export function TournamentsArchiveSkeleton({
  viewMode = "compact",
}: {
  viewMode?: TournamentViewMode;
}) {
  return (
    <ArchiveBrowserSkeleton
      mode={VIEW_MODE_TO_SKELETON[viewMode]}
      loadingLabel="Loading tournaments..."
      testId="tournaments-archive-skeleton"
      cardTestId="tournament-skeleton-card"
    />
  );
}
