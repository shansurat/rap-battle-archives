"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "@/components/ui/icons";
import { useTransition, useState, useEffect, type TransitionStartFunction } from "react";
import { useDebouncedCallback } from "use-debounce";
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
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [inputValue, setInputValue] = useState(defaultValue);

  const doSearch = (term: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (term) {
      params.set("q", term);
    } else {
      params.delete("q");
    }
    params.set("page", "1");

    const runTransition = onStartTransition ?? startTransition;
    runTransition(() => {
      const path = redirectPath || pathname;
      router.push(`${path}?${params.toString()}`, redirectPath ? undefined : { scroll: false });
    });
  };

  const handleSearchDebounced = useDebouncedCallback(doSearch, 300);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    if (searchOnChange) {
      handleSearchDebounced(value);
    }
  };

  const handleClear = () => {
    setInputValue("");
    doSearch("");
  };

  // Sync internal state with prop if it changes externally (e.g. navigation)
  useEffect(() => {
    setInputValue(defaultValue);
  }, [defaultValue]);

  const inputSizeClass = size === "large" ? "pl-3 pr-8 py-[9px] text-xs rounded-none" : "pl-8 pr-8 py-1.5 text-[11px] rounded-none";
  const bgClass = size === "large" ? "bg-neutral-800/50 border-transparent hover:bg-neutral-800/70 text-neutral-200" : "bg-neutral-900/80 border-neutral-800 text-neutral-200";
  const iconSizeClass = size === "large" ? "h-4 w-4" : "h-3.5 w-3.5";
  const iconRightPos = size === "large" ? "right-3" : "right-2";

  return (
    <div className="relative w-full">
      <div className="relative group flex items-center">
        {size !== "large" && (
          <div className={`absolute inset-y-0 left-2.5 flex items-center pointer-events-none transition-colors ${isPending ? 'text-neutral-300 animate-pulse' : 'text-neutral-500 group-focus-within:text-neutral-300'}`}>
            <Search className={iconSizeClass} />
          </div>
        )}
        <input
          type="text"
          value={inputValue}
          onChange={handleChange}
          onKeyDown={(e) => {
            if (!searchOnChange && e.key === "Enter") {
              e.preventDefault();
              doSearch(e.currentTarget.value);
            }
          }}
          placeholder={size === "large" ? "" : "Search battles..."}
          className={`w-full border focus:outline-none focus:border-neutral-800   transition-all placeholder:text-neutral-600 ${inputSizeClass} ${bgClass}`}
        />
        {inputValue && (
          <button
            type="button"
            onClick={handleClear}
            className={`absolute inset-y-0 ${iconRightPos} flex items-center text-neutral-500 hover:text-neutral-400 transition-colors`}
          >
            <X className={iconSizeClass} />
          </button>
        )}
      </div>
    </div>
  );
}
