import {
  ArchiveBrowserSkeleton,
  type ArchiveBrowserSkeletonMode,
} from "@/components/archive";
import type { BattleViewMode } from "./battle-filter-toolbar";

const VIEW_TO_SKELETON_MODE: Record<BattleViewMode, ArchiveBrowserSkeletonMode> = {
  compact: "battle-compact",
  grid: "battle-grid",
  poster: "battle-poster",
  "poster-grid": "battle-poster-grid",
};

export function BattlesArchiveSkeleton({
  viewMode = "compact",
}: {
  viewMode?: BattleViewMode;
}) {
  return (
    <ArchiveBrowserSkeleton
      mode={VIEW_TO_SKELETON_MODE[viewMode]}
      loadingLabel="Loading battles..."
      testId="battles-archive-skeleton"
      cardTestId="battle-skeleton-card"
    />
  );
}
