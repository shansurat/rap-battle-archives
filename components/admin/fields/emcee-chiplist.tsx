"use client";

import { useMemo, useState } from "react";
import { useDebounce } from "use-debounce";
import EmceeMultiSelect from "./emcee-multi-select";
import { useEmceeOptions, useSelectedEmcees } from "./emcee-dropdown";

const DEFAULT_CHIPLIST_LIMIT = 30;
const CHIPLIST_PAGE_STEP = 30;
const MAX_CHIPLIST_LIMIT = 180;

type EmceeChiplistProps = {
  id?: string;
  values: string[];
  onValueChange: (emceeIds: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  triggerClassName?: string;
  side?: string;
};

export default function EmceeChiplist({
  id = "emcee_ids",
  values = [],
  onValueChange,
  placeholder = "Select emcees...",
  disabled = false,
  triggerClassName,
  side = "A",
}: EmceeChiplistProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 250);
  const [displayLimit, setDisplayLimit] = useState(DEFAULT_CHIPLIST_LIMIT);

  const {
    data: optionsData,
    isLoading: optionsLoading,
    isValidating: optionsValidating,
  } = useEmceeOptions(debouncedSearch, open, { limit: displayLimit });

  const { data: selectedEmceesData, isLoading: selectedLoading } = useSelectedEmcees(
    values,
    values.length > 0,
  );

  const mergedOptions = useMemo(() => {
    const opts = optionsData?.emcees ? [...optionsData.emcees] : [];

    if (selectedEmceesData && selectedEmceesData.length > 0) {
      selectedEmceesData.forEach((selectedEmcee) => {
        if (!opts.find((opt) => opt.id === selectedEmcee.id)) {
          opts.push(selectedEmcee);
        }
      });
    }

    return opts;
  }, [optionsData, selectedEmceesData]);

  const isTyping = search.trim() !== debouncedSearch.trim();
  const isSearching = isTyping || optionsLoading || optionsValidating;
  const totalCount = optionsData?.totalCount ?? mergedOptions.length;
  const fetchedCount = optionsData?.emcees.length ?? 0;
  const hasMore =
    !isSearching &&
    fetchedCount >= displayLimit &&
    fetchedCount < totalCount &&
    displayLimit < MAX_CHIPLIST_LIMIT;

  return (
    <EmceeMultiSelect
      id={id}
      values={values}
      onValueChange={onValueChange}
      placeholder={placeholder}
      disabled={disabled}
      triggerClassName={triggerClassName}
      options={mergedOptions}
      loading={selectedLoading}
      isSearching={isSearching}
      totalCount={totalCount}
      hasMore={hasMore}
      onLoadMore={() =>
        setDisplayLimit((prev) => Math.min(prev + CHIPLIST_PAGE_STEP, MAX_CHIPLIST_LIMIT))
      }
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          setDisplayLimit(DEFAULT_CHIPLIST_LIMIT);
        }
      }}
      side={side}
      onSearchChange={(val) => {
        setSearch(val);
        setDisplayLimit(DEFAULT_CHIPLIST_LIMIT);
      }}
    />
  );
}
