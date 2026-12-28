"use client";

import type { TransitionStartFunction } from "react";
import { ArchiveSearch } from "@/components/archive";

export function TournamentSearch({
  defaultValue,
  redirectPath,
  searchOnChange = true,
  size = "default",
  onStartTransition,
}: {
  defaultValue: string;
  redirectPath?: string;
  searchOnChange?: boolean;
  size?: "default" | "large";
  onStartTransition?: TransitionStartFunction;
}) {
  return (
    <ArchiveSearch
      defaultValue={defaultValue}
      placeholder={size === "large" ? "" : "Search tournaments..."}
      redirectPath={redirectPath}
      searchOnChange={searchOnChange}
      size={size}
      onStartTransition={onStartTransition}
    />
  );
}
