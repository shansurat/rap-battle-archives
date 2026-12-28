"use client";

import type { TransitionStartFunction } from "react";
import { ArchiveSearch } from "@/components/archive";

export function BattleSearch({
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
      placeholder={size === "large" ? "" : "Search battles..."}
      redirectPath={redirectPath}
      searchOnChange={searchOnChange}
      size={size}
      onStartTransition={onStartTransition}
    />
  );
}
