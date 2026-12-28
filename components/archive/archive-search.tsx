"use client";

import { useEffect, useState, useTransition, type TransitionStartFunction } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDebouncedCallback } from "use-debounce";
import { Search, X } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export interface ArchiveSearchProps {
  defaultValue: string;
  placeholder?: string;
  redirectPath?: string;
  searchOnChange?: boolean;
  size?: "default" | "large";
  onStartTransition?: TransitionStartFunction;
}

export function ArchiveSearch({
  defaultValue,
  placeholder = "Search...",
  redirectPath,
  searchOnChange = true,
  size = "default",
  onStartTransition,
}: ArchiveSearchProps) {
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
      const qs = params.toString();
      router.push(
        qs ? `${path}?${qs}` : path,
        redirectPath ? undefined : { scroll: false }
      );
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

  useEffect(() => {
    setInputValue(defaultValue);
  }, [defaultValue]);

  const inputSizeClass =
    size === "large"
      ? "pl-3 pr-8 py-[9px] text-xs rounded-none"
      : "pl-8 pr-8 py-1.5 text-[11px] rounded-none";
  const bgClass =
    size === "large"
      ? "bg-muted/50 border-transparent hover:bg-muted/70 text-foreground"
      : "bg-muted/80 border-border text-foreground";
  const iconSizeClass = size === "large" ? "h-4 w-4" : "h-3.5 w-3.5";
  const iconRightPos = size === "large" ? "right-3" : "right-2";

  return (
    <div className="relative w-full">
      <div className="relative group flex items-center">
        {size !== "large" && (
          <div
            className={cn(
              "absolute inset-y-0 left-2.5 flex items-center pointer-events-none transition-colors",
              isPending
                ? "text-muted-foreground animate-pulse"
                : "text-muted-foreground/50 group-focus-within:text-foreground"
            )}
          >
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
          placeholder={placeholder}
          className={cn(
            "w-full border focus:outline-none focus:border-border transition-all placeholder:text-muted-foreground",
            inputSizeClass,
            bgClass
          )}
        />
        {inputValue && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className={cn(
              "absolute inset-y-0 flex items-center text-muted-foreground/50 hover:text-foreground transition-colors",
              iconRightPos
            )}
          >
            <X className={iconSizeClass} />
          </button>
        )}
      </div>
    </div>
  );
}
