"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "@/components/ui/icons";

type AdminTableFooterProps = {
  page: number;
  totalPages: number;
  pageSize: number;
  pageSizeOptions: number[];
  totalItems: number;
  itemName?: string;
  customDetails?: React.ReactNode;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextPageSize: number) => void;
};

export default function AdminTableFooter({
  page,
  totalPages,
  pageSize,
  pageSizeOptions,
  totalItems,
  itemName,
  customDetails,
  onPageChange,
  onPageSizeChange,
}: AdminTableFooterProps) {
  const [rowsDropdownOpen, setRowsDropdownOpen] = useState(false);
  const rowsDropdownRef = useRef<HTMLDivElement | null>(null);

  const safeTotalPages = Math.max(totalPages, 1);
  const safePage = Math.min(Math.max(page, 1), safeTotalPages);

  useEffect(() => {
    if (!rowsDropdownOpen) {
      return;
    }

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        rowsDropdownRef.current &&
        !rowsDropdownRef.current.contains(event.target as Node)
      ) {
        setRowsDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [rowsDropdownOpen]);

  const handlePageInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    let value = parseInt(event.target.value, 10);

    if (Number.isNaN(value) || value < 1) {
      value = 1;
    }

    if (value > safeTotalPages) {
      value = safeTotalPages;
    }

    onPageChange(value);
  };

  return (
    <div
      className="bg-neutral-900 border-x border-b border-neutral-800 w-full px-0 py-2"
      style={{ boxShadow: "0 -2px 8px 0 rgba(0,0,0,0.12)" }}
    >
      <div className="flex justify-between items-center px-4 max-w-full">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="h-7 w-7 flex items-center justify-center rounded-none border border-neutral-700 bg-neutral-800 text-neutral-400 disabled:opacity-40"
            onClick={() => onPageChange(Math.max(1, safePage - 1))}
            disabled={safePage <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={18} />
          </button>

          <span className="text-xs text-neutral-400">Page</span>
          <input
            type="number"
            min={1}
            max={safeTotalPages}
            value={safePage}
            onChange={handlePageInput}
            className="w-10 h-7 text-center rounded-none border border-neutral-700 bg-neutral-900 text-neutral-200 text-xs focus:outline-none"
            style={{ appearance: "textfield" }}
            aria-label="Current page"
          />
          <span className="text-xs text-neutral-400">of {safeTotalPages}</span>

          <button
            type="button"
            className="h-7 w-7 flex items-center justify-center rounded-none border border-neutral-700 bg-neutral-800 text-neutral-400 disabled:opacity-40"
            onClick={() => onPageChange(Math.min(safeTotalPages, safePage + 1))}
            disabled={safePage >= safeTotalPages}
            aria-label="Next page"
          >
            <ChevronRight size={18} />
          </button>

          <div className="relative ml-4" ref={rowsDropdownRef}>
            <button
              type="button"
              className="px-2 h-7 rounded-none border border-neutral-700 bg-neutral-900 text-neutral-200 text-xs flex items-center gap-1 focus:outline-none"
              onClick={() => setRowsDropdownOpen((open) => !open)}
              aria-haspopup="listbox"
              aria-expanded={rowsDropdownOpen}
            >
              {pageSize} rows <ChevronDown size={14} />
            </button>
            {rowsDropdownOpen && (
              <div className="absolute left-0 bottom-8 mb-1 w-full bg-neutral-900 border border-neutral-700 rounded-none z-50">
                {pageSizeOptions.map((option) => (
                  <button
                    key={option}
                    className={`w-full text-left px-3 py-2 text-xs hover:bg-neutral-800 ${pageSize === option ? "bg-neutral-800 text-neutral-300 font-semibold" : "text-neutral-200"}`}
                    onClick={() => {
                      onPageSizeChange(option);
                      setRowsDropdownOpen(false);
                    }}
                    type="button"
                  >
                    {option} rows
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <span className="text-xs text-neutral-400">
          {customDetails !== undefined ? customDetails : (
            <>{totalItems} record{totalItems === 1 ? "" : "s"}</>
          )}
        </span>
      </div>
    </div>
  );
}