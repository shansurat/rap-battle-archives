"use client";

import type { TransitionStartFunction } from "react";
import { ArchiveSearch } from "@/components/archive";

export function EmceeSearch({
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
      placeholder={size === "large" ? "" : "Search emcees..."}
      redirectPath={redirectPath}
      searchOnChange={searchOnChange}
      size={size}
      onStartTransition={onStartTransition}
    />
  );
}
