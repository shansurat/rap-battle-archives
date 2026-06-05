"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import { CalendarIcon, X } from "@/components/ui/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DatepickerCalendar } from "@/components/ui/datepicker-calendar";
import { InputGroup, InputGroupInput, InputGroupAddon, InputGroupButton } from "@/components/ui/input-group";

export interface DatepickerFieldProps {
  id?: string;
  value: string | undefined;
  onChange: (date: string) => void;
  placeholder?: string;
  className?: string;
  containerClassName?: string;
  ariaInvalid?: boolean;
}

function formatDateInput(date: Date | undefined) {
  if (!date || isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function isValidDate(date: Date | undefined) {
  if (!date) return false;
  return !isNaN(date.getTime());
}

export default function DatepickerField({
  id,
  value,
  onChange,
  placeholder = "March 17, 2026",
  className = "text-white",
  containerClassName = "h-11 border-neutral-800 bg-neutral-900 text-neutral-100",
  ariaInvalid,
}: DatepickerFieldProps) {
  const [open, setOpen] = useState(false);
  const [localDate, setLocalDate] = useState<Date | undefined>(
    value ? new Date(value) : undefined
  );
  const [localMonth, setLocalMonth] = useState<Date | undefined>(
    value ? new Date(value) : undefined
  );
  const [inputValue, setInputValue] = useState(
    value && isValidDate(new Date(value)) ? formatDateInput(new Date(value)) : ""
  );

  useEffect(() => {
    if (!value) {
      setLocalDate(undefined);
      setLocalMonth(undefined);
      setInputValue("");
    } else {
      const d = new Date(value);
      if (isValidDate(d)) {
        if (!localDate || d.getTime() !== localDate.getTime()) {
           setLocalDate(d);
           setLocalMonth(d);
           setInputValue(formatDateInput(d));
        }
      }
    }
    // We intentionally only run this when the outer value changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <InputGroup className={containerClassName}>
      <InputGroupInput
        id={id}
        value={inputValue}
        placeholder={placeholder}
        className={className}
        aria-invalid={ariaInvalid}
        onChange={(e) => {
          const nextValue = e.target.value;
          const nextDate = new Date(nextValue);
          setInputValue(nextValue);
          if (isValidDate(nextDate)) {
            setLocalDate(nextDate);
            setLocalMonth(nextDate);
            onChange(format(nextDate, "yyyy-MM-dd"));
          } else if (!nextValue) {
            setLocalDate(undefined);
            onChange("");
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
      />
      <InputGroupAddon align="inline-end">
        <div className="flex items-center gap-1">
          {localDate && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear date"
              className="inline-flex h-6 w-6 items-center justify-center rounded-none text-neutral-500 opacity-70 transition-colors hover:text-neutral-400"
              onClick={() => {
                setLocalDate(undefined);
                setLocalMonth(undefined);
                setInputValue("");
                onChange("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setLocalDate(undefined);
                  setLocalMonth(undefined);
                  setInputValue("");
                  onChange("");
                }
              }}
              title="Clear date"
            >
              <X className="h-4 w-4" />
            </span>
          )}
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <span
                id={id ? `${id}-picker` : undefined}
                role="button"
                tabIndex={0}
                aria-label="Select date"
                className="inline-flex h-6 w-6 items-center justify-center rounded-none text-neutral-500 opacity-70 transition-colors hover:text-neutral-400"
                onClick={() => setOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setOpen(true);
                  }
                }}
              >
                <CalendarIcon className="h-4 w-4" />
                <span className="sr-only">Select date</span>
              </span>
            </PopoverTrigger>
          <PopoverContent
            className="z-[130] w-[var(--radix-popover-trigger-width)] min-w-[340px] overflow-hidden p-0"
            align="end"
            alignOffset={-8}
            sideOffset={10}
          >
            <DatepickerCalendar
              selected={localDate}
              month={localMonth}
              onMonthChange={setLocalMonth}
              className="w-full"
              onSelect={(date: Date | undefined) => {
                setLocalDate(date);
                setLocalMonth(date);
                setInputValue(formatDateInput(date));
                onChange(date ? format(date, "yyyy-MM-dd") : "");
                setOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
        </div>
      </InputGroupAddon>
    </InputGroup>
  );
}
