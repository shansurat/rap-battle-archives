import {
  ArchiveBrowserSkeleton,
  type ArchiveBrowserSkeletonMode,
} from "@/components/archive";
import type { EventViewMode } from "./event-filter-toolbar";

const VIEW_MODE_TO_SKELETON: Record<EventViewMode, ArchiveBrowserSkeletonMode> = {
  compact: "event-compact",
  grid: "event-grid",
  poster: "event-poster",
  "poster-grid": "event-poster-grid",
};

export function EventsArchiveSkeleton({
  viewMode = "compact",
}: {
  viewMode?: EventViewMode;
}) {
  return (
    <ArchiveBrowserSkeleton
      mode={VIEW_MODE_TO_SKELETON[viewMode]}
      loadingLabel="Loading events..."
      testId="events-archive-skeleton"
      cardTestId="event-skeleton-card"
    />
  );
}
