"use client";

import { useMemo, useState } from "react";
import { useDebounce } from "use-debounce";
import EmceeMultiSelect from "./emcee-multi-select";
import { useEmceeOptions, useSelectedEmcees } from "./emcee-dropdown";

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
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 250);

  // Pass the debounced search to useEmceeOptions so it fetches matching emcees dynamically from the server.
  const { data: optionsData, isLoading: optionsLoading } = useEmceeOptions(debouncedSearch, true);
  
  // We must fetch the selected emcees in case they are not in the top 5 default options.
  const { data: selectedEmceesData, isLoading: selectedLoading } = useSelectedEmcees(values, values.length > 0);

  const mergedOptions = useMemo(() => {
    const opts = optionsData?.emcees ? [...optionsData.emcees] : [];
    
    // Add any selected emcees that aren't already in the options list
    if (selectedEmceesData && selectedEmceesData.length > 0) {
      selectedEmceesData.forEach(selectedEmcee => {
        if (!opts.find(opt => opt.id === selectedEmcee.id)) {
          opts.push(selectedEmcee);
        }
      });
    }
    
    return opts;
  }, [optionsData, selectedEmceesData]);

  const loading = optionsLoading || selectedLoading;

  return (
    <EmceeMultiSelect
      id={id}
      values={values}
      onValueChange={onValueChange}
      placeholder={placeholder}
      disabled={disabled}
      triggerClassName={triggerClassName}
      options={mergedOptions}
      loading={loading}
      side={side}
      onSearchChange={setSearch}
    />
  );
}
