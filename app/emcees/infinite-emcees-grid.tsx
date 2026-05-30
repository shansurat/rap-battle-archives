"use client";

import { useState, useEffect, useRef, useCallback, useTransition } from "react";
import { EmceeCard } from "./emcee-card";
import { EmceeCardCompact } from "./emcee-card-compact";
import { loadMoreEmcees } from "./actions";
import { cn } from "@/lib/utils";
import { LayoutGrid, RectangleVertical, Check, ChevronDown, X, SlidersHorizontal, Activity, Users, MapPin } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmceeSearch } from "./emcee-search";

export function InfiniteEmceesGrid({
  initialEmcees,
  totalCount,
  searchQuery = "",
  sortBy = "name",
  sortOrder = "asc",
  crew = "any",
  region = "any",
  availableCrews = [],
  availableRegions = [],
}: {
  initialEmcees: any[];
  totalCount: number;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  crew?: string;
  region?: string;
  availableCrews?: string[];
  availableRegions?: string[];
}) {
  const router = useRouter();
  const [emcees, setEmcees] = useState<any[]>(initialEmcees);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialEmcees.length < totalCount);
  const [viewMode, setViewMode] = useState<"standard" | "compact">("standard");
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setEmcees(initialEmcees);
    setPage(1);
    setHasMore(initialEmcees.length < totalCount);
  }, [initialEmcees, totalCount, searchQuery, sortBy, sortOrder, crew, region]);

  const observerTarget = useRef<HTMLDivElement>(null);

  const fetchMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const nextPage = page + 1;
      const res = await loadMoreEmcees({ page: nextPage, searchQuery, sortBy, sortOrder, crew, region });
      if (res.emcees.length === 0) {
        setHasMore(false);
      } else {
        setEmcees((prev) => {
          const next = [...prev, ...res.emcees];
          setHasMore(next.length < totalCount);
          return next;
        });
        setPage(nextPage);
      }
    } catch (error) {
      console.error("Failed to load more emcees:", error);
    } finally {
      setLoading(false);
    }
  }, [page, loading, hasMore, searchQuery, sortBy, sortOrder, crew, region, totalCount]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          fetchMore();
        }
      },
      { threshold: 0.1 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [fetchMore]);

  const clearFilters = () => {
    router.push("/emcees/all");
  };

  const hasActiveFilters = searchQuery || crew !== "any" || region !== "any";

  const SortTrigger = ({ label, value }: { label: string, value: string }) => (
    <DropdownMenuItem
      className={cn(
        "flex items-center justify-between cursor-pointer focus:bg-zinc-800 text-xs font-bold uppercase tracking-widest py-2.5 px-3",
        sortBy === value ? "text-red-500" : "text-zinc-400"
      )}
      onClick={() => {
        const params = new URLSearchParams(window.location.search);
        params.set("sortBy", value);
        params.set("page", "1");
        router.push(`/emcees/all?${params.toString()}`, { scroll: false });
      }}
    >
      {label}
      {sortBy === value && <Check className="w-3.5 h-3.5" />}
    </DropdownMenuItem>
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Search and Filters Header */}
      <div className="sticky top-[57px] z-30 flex flex-col gap-4 bg-zinc-950/80 backdrop-blur-xl py-4 border-b border-zinc-900/50 -mx-6 px-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2 lg:w-1/3">
            <EmceeSearch defaultValue={searchQuery} />
            <button
              onClick={() => setIsMobileFiltersOpen(!isMobileFiltersOpen)}
              className="lg:hidden p-2 bg-zinc-900 border border-zinc-800 rounded-sm text-zinc-400 hover:text-white"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-6">
            <div className="flex items-center gap-1 bg-zinc-900/50 border border-zinc-800 p-0.5 rounded-sm">
              <button
                onClick={() => setViewMode("standard")}
                className={cn(
                  "p-1.5 rounded-sm transition-all",
                  viewMode === "standard" ? "bg-zinc-800 text-red-500 shadow-sm" : "text-zinc-500 hover:text-zinc-300"
                )}
                title="Standard View"
              >
                <RectangleVertical className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("compact")}
                className={cn(
                  "p-1.5 rounded-sm transition-all",
                  viewMode === "compact" ? "bg-zinc-800 text-red-500 shadow-sm" : "text-zinc-500 hover:text-zinc-300"
                )}
                title="Compact View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-sm text-[10px] font-black uppercase tracking-widest text-zinc-400 hover:text-white transition-colors outline-none">
                Sort: {sortBy}
                <ChevronDown className="w-3.5 h-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-zinc-900 border-zinc-800 p-1">
                <SortTrigger label="Name" value="name" />
                <SortTrigger label="Battles" value="battles" />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Active Filters Display */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600 mr-1">Active:</span>
            {searchQuery && (
              <FilterTag label={`"${searchQuery}"`} onClear={() => {
                const p = new URLSearchParams(window.location.search);
                p.delete("q");
                router.push(`/emcees/all?${p.toString()}`);
              }} />
            )}
            {crew !== "any" && (
              <FilterTag label={crew} icon={<Users className="w-3 h-3" />} onClear={() => {
                const p = new URLSearchParams(window.location.search);
                p.delete("crew");
                router.push(`/emcees/all?${p.toString()}`);
              }} />
            )}
            {region !== "any" && (
              <FilterTag label={region} icon={<MapPin className="w-3 h-3" />} onClear={() => {
                const p = new URLSearchParams(window.location.search);
                p.delete("region");
                router.push(`/emcees/all?${p.toString()}`);
              }} />
            )}
            <button
              onClick={clearFilters}
              className="text-[10px] font-bold uppercase tracking-widest text-red-500 hover:text-red-400 transition-colors ml-2"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      {/* Grid */}
      <div 
        className={cn(
          "grid gap-4 sm:gap-6",
          viewMode === "standard" 
            ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" 
            : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
        )}
      >
        {emcees.map((emcee) => (
          viewMode === "standard" ? (
            <EmceeCard key={emcee.id} emcee={emcee} />
          ) : (
            <EmceeCardCompact key={emcee.id} emcee={emcee} />
          )
        ))}
      </div>

      {/* States */}
      {emcees.length === 0 && !loading && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-full bg-zinc-900 flex items-center justify-center mb-4">
            <Activity className="w-8 h-8 text-zinc-700" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2 uppercase tracking-tight">No emcees found</h3>
          <p className="text-zinc-500 text-sm max-w-xs">
            Try adjusting your filters or search query to find who you're looking for.
          </p>
          <button
            onClick={clearFilters}
            className="mt-6 px-6 py-2 bg-red-600 text-white text-xs font-bold uppercase tracking-widest rounded-sm hover:bg-red-700 transition-colors"
          >
            Reset All Filters
          </button>
        </div>
      )}

      <div ref={observerTarget} className="h-20 flex items-center justify-center">
        {loading && (
          <div className="flex flex-col items-center gap-2">
            <div className="w-5 h-5 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Loading</span>
          </div>
        )}
      </div>
    </div>
  );
}

function FilterTag({ label, onClear, icon }: { label: string, onClear: () => void, icon?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 bg-zinc-900 border border-zinc-800 rounded text-[10px] font-medium text-zinc-300">
      {icon}
      {label}
      <button onClick={onClear} className="hover:text-red-500 transition-colors">
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}
