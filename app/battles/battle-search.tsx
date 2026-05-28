"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { useTransition, useState, useEffect } from "react";
import { useDebouncedCallback } from "use-debounce";
export function BattleSearch({ defaultValue, redirectPath, searchOnChange = true }: { defaultValue: string, redirectPath?: string, searchOnChange?: boolean }) {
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

    startTransition(() => {
      const path = redirectPath || pathname;
      router.push(`${path}?${params.toString()}`);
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

  return (
    <div className="relative w-full">
      <div className="relative group">
        <div className={`absolute inset-y-0 left-2.5 flex items-center pointer-events-none transition-colors ${isPending ? 'text-red-500 animate-pulse' : 'text-zinc-500 group-focus-within:text-red-500'}`}>
          <Search className="h-3.5 w-3.5" />
        </div>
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
          placeholder="Search battles..."
          className="w-full bg-zinc-900/80 border border-zinc-800 text-zinc-200 pl-8 pr-8 py-1.5 text-[11px] rounded-sm focus:outline-none focus:border-red-900/50 focus:ring-1 focus:ring-red-900/50 transition-all placeholder:text-zinc-600"
        />
        {inputValue && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute inset-y-0 right-2 flex items-center text-zinc-500 hover:text-red-400 transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
