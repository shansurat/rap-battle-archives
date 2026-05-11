"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { useTransition, useState, useEffect } from "react";
import { useDebouncedCallback } from "use-debounce";

export function BattleSearch({ defaultValue }: { defaultValue: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [inputValue, setInputValue] = useState(defaultValue);

  const debouncedSearch = useDebouncedCallback((term: string) => {
    const params = new URLSearchParams(searchParams);
    if (term) {
      params.set("q", term);
    } else {
      params.delete("q");
    }
    params.set("page", "1");

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }, 300);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    debouncedSearch(value);
  };

  const handleClear = () => {
    setInputValue("");
    debouncedSearch("");
  };

  // Sync internal state with prop if it changes externally (e.g. navigation)
  useEffect(() => {
    setInputValue(defaultValue);
  }, [defaultValue]);

  return (
    <div className="relative w-full max-w-xl mx-auto">
      <div className="relative group">
        <div className={`absolute inset-y-0 left-4 flex items-center pointer-events-none transition-colors ${isPending ? 'text-red-500 animate-pulse' : 'text-zinc-500 group-focus-within:text-red-500'}`}>
          <Search className="h-5 w-5" />
        </div>
        <input
          type="text"
          value={inputValue}
          onChange={handleChange}
          placeholder="Search emcees, events, or battles..."
          className="w-full bg-zinc-900/50 border border-zinc-800 text-white pl-12 pr-12 py-4 rounded-2xl focus:outline-none focus:border-red-900 focus:ring-1 focus:ring-red-900 transition-all placeholder:text-zinc-600"
        />
        {inputValue && (
          <button
            onClick={handleClear}
            className="absolute inset-y-0 right-4 flex items-center text-zinc-500 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
    </div>
  );
}
