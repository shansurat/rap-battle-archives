"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown } from "@/components/ui/icons";
import Link from "next/link";
import { cn } from "@/lib/utils";

const formatLabel = (value: string) => {
  if (!value) return "—";
  if (/^\d+v\d+$/i.test(value)) return value.toLowerCase();
  if (value === "non_tournament_judged") return "Judged";
  return value.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(" ");
};

export function BrowseDropdowns({
  availableYears,
  availableFormats,
  availableTypes,
  availableLeagues
}: {
  availableYears: string[];
  availableFormats: string[];
  availableTypes: string[];
  availableLeagues: string[];
}) {
  const currentYear = String(new Date().getFullYear());
  const remainingYears = availableYears.filter(y => y !== currentYear);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
      <span className="hidden sm:inline-block text-[11px] font-bold uppercase tracking-widest text-neutral-400 shrink-0">Browse by</span>

      <div className="grid grid-cols-2 sm:flex sm:items-center w-full sm:w-auto gap-px bg-neutral-800 border border-neutral-700/50 rounded-none overflow-hidden">
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-center gap-1 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2 text-[11px] font-bold uppercase tracking-widest text-neutral-300 bg-neutral-900/80 hover:bg-neutral-800 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors shrink-0 outline-none cursor-pointer">
              Year
              <ChevronDown className="w-3.5 h-3.5 opacity-50 shrink-0" />
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" sideOffset={4} className="w-64 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-neutral-800 border-none rounded-none rounded-none-b-sm rounded-none-tr-sm p-0 z-50">
            <div className="grid grid-cols-2 gap-px bg-neutral-700/50 border-b border-neutral-700/50">
              <DropdownMenuItem asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white text-neutral-300 bg-neutral-800 rounded-none outline-none border-none py-3 px-4 flex items-center justify-center relative transition-colors text-sm">
                <Link href={`/battles/all?year=upcoming`} scroll={false}>
                  Upcoming
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white text-neutral-300 bg-neutral-800 rounded-none outline-none border-none py-3 px-4 flex items-center justify-center relative transition-colors text-sm">
                <Link href={`/battles/all?year=${currentYear}`} scroll={false}>
                  {currentYear}
                </Link>
              </DropdownMenuItem>
            </div>
            <div className="grid grid-cols-4 gap-px bg-neutral-700/50">
              {remainingYears.map((y) => (
                <DropdownMenuItem key={y} asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white text-neutral-300 bg-neutral-800 rounded-none outline-none border-none py-3 flex items-center justify-center relative transition-colors text-sm">
                  <Link href={`/battles/all?year=${y}`} scroll={false}>
                    {y}
                  </Link>
                </DropdownMenuItem>
              ))}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-center gap-1 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2 text-[11px] font-bold uppercase tracking-widest text-neutral-300 bg-neutral-900/80 hover:bg-neutral-800 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors shrink-0 outline-none cursor-pointer">
              League
              <ChevronDown className="w-3.5 h-3.5 opacity-50 shrink-0" />
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" sideOffset={4} className="w-56 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-neutral-800 border-none rounded-none rounded-none-b-sm rounded-none-tr-sm p-0 z-50">
            <div className="flex flex-col bg-neutral-700/50">
              {availableLeagues.map((l) => (
                <DropdownMenuItem key={l} asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white text-neutral-300 bg-neutral-800 rounded-none outline-none border-b border-neutral-700/50 last:border-none py-3 px-4 flex items-center justify-start relative transition-colors text-sm">
                  <Link href={`/battles/all?q=${encodeURIComponent(l)}`} scroll={false}>
                    {l}
                  </Link>
                </DropdownMenuItem>
              ))}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-center gap-1 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2 text-[11px] font-bold uppercase tracking-widest text-neutral-300 bg-neutral-900/80 hover:bg-neutral-800 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors shrink-0 outline-none cursor-pointer">
              Format
              <ChevronDown className="w-3.5 h-3.5 opacity-50 shrink-0" />
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" sideOffset={4} className="w-56 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-neutral-800 border-none rounded-none rounded-none-b-sm rounded-none-tr-sm p-0 z-50">
            <div className="flex flex-col bg-neutral-700/50">
              {availableFormats.map((f) => (
                <DropdownMenuItem key={f} asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white text-neutral-300 bg-neutral-800 rounded-none outline-none border-b border-neutral-700/50 last:border-none py-3 px-4 flex items-center justify-start relative transition-colors text-sm">
                  <Link href={`/battles/all?format=${encodeURIComponent(f)}`} scroll={false}>
                    {formatLabel(f)}
                  </Link>
                </DropdownMenuItem>
              ))}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <div role="button" tabIndex={0} className="flex items-center justify-between sm:justify-center gap-1 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2 text-[11px] font-bold uppercase tracking-widest text-neutral-300 bg-neutral-900/80 hover:bg-neutral-800 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors shrink-0 outline-none cursor-pointer">
              Type
              <ChevronDown className="w-3.5 h-3.5 opacity-50 shrink-0" />
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" sideOffset={4} className="w-56 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-neutral-800 border-none rounded-none rounded-none-b-sm rounded-none-tr-sm p-0 z-50">
            <div className="flex flex-col bg-neutral-700/50">
              {availableTypes.map((t) => (
                <DropdownMenuItem key={t} asChild className="cursor-pointer focus:bg-neutral-700 focus:text-white text-neutral-300 bg-neutral-800 rounded-none outline-none border-b border-neutral-700/50 last:border-none py-3 px-4 flex items-center justify-start relative transition-colors text-sm">
                  <Link href={`/battles/all?type=${encodeURIComponent(t)}`} scroll={false}>
                    {formatLabel(t)}
                  </Link>
                </DropdownMenuItem>
              ))}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
