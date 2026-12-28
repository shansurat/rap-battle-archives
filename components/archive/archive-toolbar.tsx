"use client";

import { Fragment, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, Eye, SlidersHorizontal, X } from "@/components/ui/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export function handleArchiveLinkClick(
  e: MouseEvent<HTMLAnchorElement>,
  onSelect: () => void
) {
  if (
    e.defaultPrevented ||
    e.button !== 0 ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey
  ) {
    return;
  }
  e.preventDefault();
  onSelect();
}

export interface ArchiveToolbarShellProps {
  displayedCount: number;
  totalCount: number;
  entityLabel: string;
  isPending: boolean;
  search: ReactNode;
  viewSwitcher?: ReactNode;
  children: ReactNode;
}

export function ArchiveToolbarShell({
  displayedCount,
  totalCount,
  entityLabel,
  isPending,
  search,
  viewSwitcher,
  children,
}: ArchiveToolbarShellProps) {
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [isStuck, setIsStuck] = useState(false);
  const stickyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (stickyRef.current) {
            const headerOffset = window.innerWidth >= 640 ? 80 : 56;
            const rect = stickyRef.current.getBoundingClientRect();
            const stuck = rect.top <= headerOffset + 1;
            setIsStuck((prev) => (prev !== stuck ? stuck : prev));
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  return (
    <div
      ref={stickyRef}
      className={cn(
        "sticky top-[calc(3.5rem+env(safe-area-inset-top))] sm:top-[calc(5rem+env(safe-area-inset-top))] z-40 w-full mt-4 sm:mt-6 transition-colors duration-150",
        isStuck ? "bg-background/95 backdrop-blur-xl" : "bg-transparent backdrop-blur-none"
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div
          className={cn(
            "py-3 sm:py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-3 border-b transition-colors duration-150",
            isStuck ? "border-transparent" : "border-border"
          )}
        >
          {/* Top Row: Count + Mobile View Switcher & Filter Toggle */}
          <div className="flex items-center justify-between w-full sm:w-auto">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground flex items-center gap-2">
              {displayedCount.toLocaleString()} OF {totalCount.toLocaleString()} {entityLabel}
              {isPending && (
                <span
                  data-testid="toolbar-updating-indicator"
                  className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground/70 animate-pulse"
                >
                  · Updating...
                </span>
              )}
            </h2>

            <div className="flex items-center gap-2 sm:hidden">
              {viewSwitcher && (
                <>
                  {viewSwitcher}
                  <div className="h-3.5 w-px bg-border" aria-hidden="true" />
                </>
              )}
              <button
                type="button"
                className={cn(
                  "flex items-center justify-center transition-colors outline-none",
                  isMobileFiltersOpen
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
                onClick={() => setIsMobileFiltersOpen(!isMobileFiltersOpen)}
                aria-label="Toggle filters"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Desktop Controls Row AND Mobile Collapsible Filters */}
          <div
            className={cn(
              "flex-col sm:flex-row sm:items-center sm:gap-0 w-full sm:w-auto",
              isMobileFiltersOpen ? "flex mt-2" : "hidden sm:flex"
            )}
          >
            <div className="w-full sm:w-40 shrink-0 mb-3 sm:mb-0 sm:mx-4">{search}</div>

            {children}

            {viewSwitcher && (
              <div className="hidden sm:flex items-center ml-2 order-last">{viewSwitcher}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export interface ArchiveFilterOption {
  value: string;
  label: string;
  href?: string;
  onSelect: () => void;
}

export interface ArchiveFilterDropdownProps {
  label: string;
  mobileLabel?: string;
  value: string;
  displayValue?: string;
  options: ArchiveFilterOption[];
  onClear: () => void;
  widthClass?: string;
  emptyText?: string;
}

export function ArchiveFilterDropdown({
  label,
  mobileLabel,
  value,
  displayValue,
  options,
  onClear,
  widthClass = "sm:w-56",
  emptyText = "No options available",
}: ArchiveFilterDropdownProps) {
  const isActive = value !== "any";

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <div
          role="button"
          tabIndex={0}
          className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
        >
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground normal-case sm:hidden">
              {mobileLabel || label}
            </span>
            <span className={cn(isActive ? "text-foreground" : "sm:inline-block hidden")}>
              {isActive ? displayValue || value : label}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {isActive && (
              <div
                role="button"
                tabIndex={0}
                aria-label={`Clear ${label}`}
                className="text-muted-foreground hover:text-foreground opacity-50 hover:opacity-100 transition-opacity ml-0.5 relative z-50 p-1 rounded-none pointer-events-auto"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onClear();
                }}
              >
                <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
              </div>
            )}
            <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
          </div>
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={0}
        className={cn(
          "w-full max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-popover text-popover-foreground border border-border rounded-none p-0 z-50 shadow-md",
          widthClass
        )}
      >
        <div className="flex flex-col">
          {options.length > 0 ? (
            options.map((opt) =>
              opt.href ? (
                <DropdownMenuItem
                  key={opt.value}
                  asChild
                  className={cn(
                    "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs",
                    value === opt.value
                      ? "text-foreground font-bold bg-accent"
                      : "text-muted-foreground"
                  )}
                >
                  <Link
                    href={opt.href}
                    onClick={(e) => handleArchiveLinkClick(e, opt.onSelect)}
                    scroll={false}
                    className="w-full"
                  >
                    {opt.label}
                  </Link>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  key={opt.value}
                  onSelect={opt.onSelect}
                  className={cn(
                    "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs",
                    value === opt.value
                      ? "text-foreground font-bold bg-accent"
                      : "text-muted-foreground"
                  )}
                >
                  {opt.label}
                </DropdownMenuItem>
              )
            )
          ) : (
            <div className="px-3 py-3 text-xs text-muted-foreground">{emptyText}</div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export interface ArchiveSortOption {
  label: string;
  href?: string;
  active: boolean;
  onSelect: () => void;
}

export interface ArchiveSortSection {
  label: string;
  options: ArchiveSortOption[];
}

export interface ArchiveSortDropdownProps {
  activeLabel: string;
  sections: ArchiveSortSection[];
  maxHeightClass?: string;
}

export function ArchiveSortDropdown({
  activeLabel,
  sections,
  maxHeightClass = "max-h-[400px]",
}: ArchiveSortDropdownProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center w-full sm:w-auto">
      <span className="hidden sm:inline-block text-[11px] text-muted-foreground capitalize shrink-0 sm:mr-0.5">
        Sort By
      </span>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <div
            role="button"
            tabIndex={0}
            className="flex items-center justify-between sm:justify-start gap-1 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
          >
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground normal-case sm:hidden">
                Sort By
              </span>
              <span className="text-foreground sm:text-muted-foreground group-hover:text-foreground sm:data-[state=open]:text-foreground">
                {activeLabel}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
          </div>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          sideOffset={0}
          className={cn(
            "w-[var(--radix-dropdown-menu-trigger-width)] sm:w-auto min-w-[var(--radix-dropdown-menu-trigger-width)] whitespace-nowrap overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-popover text-popover-foreground border border-border rounded-none py-1 px-0 z-50 shadow-md",
            maxHeightClass
          )}
        >
          {sections.map((section, idx) => (
            <Fragment key={section.label}>
              {idx > 0 && <DropdownMenuSeparator className="bg-border my-1" />}
              <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                {section.label}
              </DropdownMenuLabel>
              {section.options.map((opt) =>
                opt.href ? (
                  <DropdownMenuItem
                    key={`${section.label}-${opt.label}`}
                    asChild
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      opt.active ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
                    )}
                  >
                    <Link
                      href={opt.href}
                      onClick={(e) => handleArchiveLinkClick(e, opt.onSelect)}
                      scroll={false}
                    >
                      {opt.label}
                    </Link>
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    key={`${section.label}-${opt.label}`}
                    onSelect={opt.onSelect}
                    className={cn(
                      "cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-none py-2 px-2 relative transition-colors text-xs",
                      opt.active ? "text-foreground font-bold bg-accent" : "text-muted-foreground"
                    )}
                  >
                    {opt.label}
                  </DropdownMenuItem>
                )
              )}
            </Fragment>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export interface ArchiveDisplaySwitch {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  hidden?: boolean;
}

export interface ArchiveContentFilter {
  id: string;
  label: string;
  href?: string;
  onSelect: () => void;
}

export interface ArchiveDisplayMenuProps {
  switches?: ArchiveDisplaySwitch[];
  contentFilters?: ArchiveContentFilter[];
  contentFiltersLabel?: string;
}

export function ArchiveDisplayMenu({
  switches = [],
  contentFilters = [],
  contentFiltersLabel = "Content Filters",
}: ArchiveDisplayMenuProps) {
  const visibleSwitches = switches.filter((sw) => !sw.hidden);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center w-full sm:w-auto">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <div
            role="button"
            tabIndex={0}
            className="flex items-center justify-between sm:justify-start gap-1 w-full sm:w-fit px-0 py-2 sm:px-2 sm:py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground transition-colors outline-none cursor-pointer border-b border-border sm:border-none bg-transparent"
          >
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground normal-case sm:hidden">
                Filters
              </span>
              <Eye className="w-4 h-4 transition-colors hidden sm:block" />
            </div>
            <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-50" />
          </div>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={0}
          className="w-full sm:w-64 max-h-[450px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-popover text-popover-foreground border border-border rounded-none p-0 z-50 shadow-md"
        >
          {visibleSwitches.map((sw) => (
            <div
              key={sw.id}
              className="flex items-center justify-between px-3 py-2.5 border-b border-border"
            >
              <span className="text-xs font-semibold text-foreground">{sw.label}</span>
              <Switch
                size="sm"
                aria-label={sw.label}
                checked={sw.checked}
                onCheckedChange={sw.onCheckedChange}
              />
            </div>
          ))}

          {contentFilters.length > 0 && (
            <div className="flex flex-col bg-muted/40 pb-1 pt-1">
              <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                {contentFiltersLabel}
              </DropdownMenuLabel>

              {contentFilters.map((filter) =>
                filter.href ? (
                  <DropdownMenuItem
                    key={filter.id}
                    asChild
                    className="cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-muted-foreground hover:text-foreground"
                  >
                    <Link
                      href={filter.href}
                      onClick={(e) => handleArchiveLinkClick(e, filter.onSelect)}
                      scroll={false}
                      className="w-full"
                    >
                      {filter.label}
                    </Link>
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    key={filter.id}
                    onSelect={filter.onSelect}
                    className="cursor-pointer focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground rounded-none outline-none focus:outline-none border-b border-border last:border-none py-2 px-3 flex items-center justify-start relative transition-colors text-xs text-muted-foreground hover:text-foreground"
                  >
                    {filter.label}
                  </DropdownMenuItem>
                )
              )}
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export interface ArchiveViewOption<T extends string> {
  value: T;
  title: string;
  ariaLabel: string;
  icon: ReactNode;
}

export interface ArchiveViewSwitcherProps<T extends string> {
  value: T;
  onChange: (mode: T) => void;
  options: ArchiveViewOption<T>[];
}

export function ArchiveViewSwitcher<T extends string>({
  value,
  onChange,
  options,
}: ArchiveViewSwitcherProps<T>) {
  return (
    <div className="flex items-center gap-1.5">
      {options.map((opt) => {
        const isActive = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            className={cn(
              "flex items-center justify-center py-1 transition-colors outline-none focus-visible:ring-1 focus-visible:ring-ring",
              isActive
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
            onClick={() => onChange(opt.value)}
            title={opt.title}
            aria-label={opt.ariaLabel}
            aria-pressed={isActive}
          >
            {opt.icon}
          </button>
        );
      })}
    </div>
  );
}
