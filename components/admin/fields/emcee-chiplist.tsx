"use client";

import { useMemo } from "react";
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
  // We'll pass an empty string to useEmceeOptions so it fetches the initial top list of emcees.
  // The MultiSelect handles filtering the options on the client side based on its own search input.
  const { data: optionsData, isLoading: optionsLoading } = useEmceeOptions("", true);
  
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
    />
  );
}
