import { ArchiveBrowserSkeleton } from "@/components/archive";

export function BattlesArchiveSkeleton() {
  return (
    <ArchiveBrowserSkeleton
      variant="landscape"
      loadingLabel="Loading battles..."
      filterCount={4}
      viewToggleVariant="battles"
      testId="battles-archive-skeleton"
      cardTestId="battle-skeleton-card"
    />
  );
}
