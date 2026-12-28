"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export interface ArchiveBrowseBarProps {
  children: ReactNode;
  searchLabel: string;
  search: ReactNode;
}

export function ArchiveBrowseBar({
  children,
  searchLabel,
  search,
}: ArchiveBrowseBarProps) {
  return (
    <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mt-2">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
        <span className="hidden sm:inline-block text-[11px] font-bold uppercase tracking-widest text-muted-foreground shrink-0">
          Browse by
        </span>
        <div className="grid grid-cols-2 sm:flex sm:items-center w-full sm:w-auto gap-px bg-border border border-border rounded-none overflow-hidden">
          {children}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4 w-full lg:w-auto mt-2 lg:mt-0">
        <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground whitespace-nowrap px-1">
          {searchLabel}
        </span>
        <div className="w-full sm:w-80 shrink-0">{search}</div>
      </div>
    </div>
  );
}

export interface ArchiveBrowseDropdownItem {
  label: string;
  href: string;
}

export interface ArchiveBrowseDropdownProps {
  label: string;
  items?: ArchiveBrowseDropdownItem[];
  emptyText?: string;
  widthClass?: string;
  children?: ReactNode;
}

export function ArchiveBrowseDropdown({
  label,
  items,
  emptyText = "No items found",
  widthClass = "w-56",
  children,
}: ArchiveBrowseDropdownProps) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <div
          role="button"
          tabIndex={0}
          className="flex items-center justify-between sm:justify-center gap-1 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground bg-card hover:bg-accent hover:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors shrink-0 outline-none cursor-pointer"
        >
          {label}
          <ChevronDown className="w-3.5 h-3.5 opacity-50 shrink-0" />
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={4}
        className={cn(
          "max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-popover text-popover-foreground border border-border rounded-none shadow-xl p-0 z-50",
          widthClass
        )}
      >
        {children ?? (
          <div className="flex flex-col bg-border">
            {items && items.length > 0 ? (
              items.map((item) => (
                <DropdownMenuItem
                  key={`${item.href}-${item.label}`}
                  asChild
                  className="cursor-pointer focus:bg-accent focus:text-accent-foreground text-foreground bg-popover rounded-none outline-none border-b border-border last:border-none py-3 px-4 flex items-center justify-start relative transition-colors text-sm"
                >
                  <Link href={item.href} scroll={false}>
                    {item.label}
                  </Link>
                </DropdownMenuItem>
              ))
            ) : (
              <div className="p-4 text-xs text-muted-foreground bg-popover text-center font-bold uppercase tracking-widest">
                {emptyText}
              </div>
            )}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export interface ArchiveFeaturedSectionProps {
  title: string;
  actionHref: string;
  actionLabel: string;
  children: ReactNode;
}

export function ArchiveFeaturedSection({
  title,
  actionHref,
  actionLabel,
  children,
}: ArchiveFeaturedSectionProps) {
  return (
    <section>
      <div className="flex items-end justify-between border-b border-border pb-2 mb-4">
        <h2 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          {title}
        </h2>
        <Link
          href={actionHref}
          className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
        >
          {actionLabel}
        </Link>
      </div>
      <div className="w-full">{children}</div>
    </section>
  );
}
