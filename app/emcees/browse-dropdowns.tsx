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

export function BrowseDropdowns({
  availableCrews,
}: {
  availableCrews: string[];
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
      <span className="hidden sm:inline-block text-[11px] font-bold uppercase tracking-widest text-muted-foreground shrink-0">Browse by</span>

      <div className="grid grid-cols-2 sm:flex sm:items-center w-full sm:w-auto gap-px bg-neutral-800 border border-neutral-700/50 rounded-none sm:overflow-hidden">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center justify-between sm:justify-center gap-1 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2 text-[11px] font-bold uppercase tracking-widest text-neutral-300 bg-neutral-900/80 hover:bg-neutral-800 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors shrink-0 outline-none cursor-pointer border-none">
            Crew
            <ChevronDown className="w-3.5 h-3.5 opacity-50 shrink-0" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" sideOffset={4} className="w-56 max-h-[400px] overflow-y-auto bg-card border-border p-1 z-30">
            {availableCrews.length > 0 ? (
              availableCrews.map((c) => (
                <DropdownMenuItem key={c} asChild className="cursor-pointer focus:bg-muted focus:text-foreground text-muted-foreground transition-colors text-sm py-2.5">
                  <Link href={`/emcees/all?crew=${encodeURIComponent(c)}`} scroll={false}>
                    {c}
                  </Link>
                </DropdownMenuItem>
              ))
            ) : (
              <div className="p-4 text-xs text-muted-foreground text-center font-bold uppercase tracking-widest">No crews found</div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center justify-between sm:justify-center gap-1 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2 text-[11px] font-bold uppercase tracking-widest text-neutral-300 bg-neutral-900/80 hover:bg-neutral-800 hover:text-white data-[state=open]:bg-neutral-800 data-[state=open]:text-white transition-colors shrink-0 outline-none cursor-pointer border-none">
            Battles
            <ChevronDown className="w-3.5 h-3.5 opacity-50 shrink-0" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" sideOffset={4} className="w-56 bg-card border-border p-1 z-30">
            <DropdownMenuItem asChild className="cursor-pointer focus:bg-muted focus:text-foreground text-muted-foreground transition-colors text-sm py-2.5">
              <Link href="/emcees/all?battleRange=0-10" scroll={false}>
                0-10
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="cursor-pointer focus:bg-muted focus:text-foreground text-muted-foreground transition-colors text-sm py-2.5">
              <Link href="/emcees/all?battleRange=10-20" scroll={false}>
                10-20
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="cursor-pointer focus:bg-muted focus:text-foreground text-muted-foreground transition-colors text-sm py-2.5">
              <Link href="/emcees/all?battleRange=20-30" scroll={false}>
                20-30
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="cursor-pointer focus:bg-muted focus:text-foreground text-muted-foreground transition-colors text-sm py-2.5">
              <Link href="/emcees/all?battleRange=30-40" scroll={false}>
                30-40
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
