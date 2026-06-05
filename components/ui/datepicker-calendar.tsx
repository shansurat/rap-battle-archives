"use client";

import * as React from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

export interface DatepickerCalendarProps {
  selected?: Date;
  onSelect?: (date: Date | undefined) => void;
  month?: Date;
  onMonthChange?: (date: Date) => void;
  minYear?: number;
  maxYear?: number;
  className?: string;
}

function getMonthOptions() {
  return Array.from({ length: 12 }, (_, i) =>
    new Date(2000, i, 1).toLocaleString("default", { month: "long" }),
  );
}

function getYearOptions(min: number, max: number) {
  const years = [];
  for (let y = min; y <= max; y++) years.push(y);
  return years;
}

export const DatepickerCalendar: React.FC<DatepickerCalendarProps> = ({
  selected,
  onSelect,
  month: controlledMonth,
  onMonthChange,
  minYear = 1970,
  maxYear = new Date().getFullYear() + 10,
  className,
}) => {
  const today = new Date();
  const [month, setMonth] = React.useState(
    controlledMonth || selected || today,
  );
  React.useEffect(() => {
    if (controlledMonth) setMonth(controlledMonth);
  }, [controlledMonth]);

  const monthOptions = getMonthOptions();
  const yearOptions = getYearOptions(minYear, maxYear);

  function handleMonthChange(newMonth: number) {
    const next = new Date(month);
    next.setMonth(newMonth);
    setMonth(next);
    onMonthChange?.(next);
  }
  function handleYearChange(newYear: number) {
    const next = new Date(month);
    next.setFullYear(newYear);
    setMonth(next);
    onMonthChange?.(next);
  }
  function handlePrevMonth() {
    const prevMonth = (month.getMonth() + 11) % 12;
    let prevYear = month.getFullYear();
    if (month.getMonth() === 0) prevYear--;
    handleYearChange(prevYear);
    handleMonthChange(prevMonth);
  }
  function handleNextMonth() {
    const nextMonth = (month.getMonth() + 1) % 12;
    let nextYear = month.getFullYear();
    if (month.getMonth() === 11) nextYear++;
    handleYearChange(nextYear);
    handleMonthChange(nextMonth);
  }

  function isSameDay(a?: Date, b?: Date) {
    return (
      a &&
      b &&
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }

  function getDaysInMonth(date: Date) {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  }

  function getFirstDayOfWeek(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  }

  function isSameMonth(a: Date, b: Date) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  }

  // Calendar grid
  const daysInMonth = getDaysInMonth(month);
  const firstDayOfWeek = getFirstDayOfWeek(month);
  const prevMonth = new Date(month.getFullYear(), month.getMonth() - 1, 1);
  const prevMonthDays = getDaysInMonth(prevMonth);
  const weeks: Date[][] = [];
  let week: Date[] = [];

  // Fill leading days from previous month.
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    week.push(new Date(prevMonth.getFullYear(), prevMonth.getMonth(), prevMonthDays - i));
  }

  for (let day = 1; day <= daysInMonth; day++) {
    week.push(new Date(month.getFullYear(), month.getMonth(), day));
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }

  // Fill trailing days from next month.
  if (week.length) {
    const nextMonth = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    let day = 1;
    while (week.length < 7) {
      week.push(new Date(nextMonth.getFullYear(), nextMonth.getMonth(), day));
      day += 1;
    }
    weeks.push(week);
  }

  return (
    <div className={cn("bg-background p-4 rounded-none  w-fit", className)}>
      <div className="flex items-center justify-between mb-2 gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8"
          onClick={handlePrevMonth}
          aria-label="Previous month"
        >
          <ChevronLeftIcon className="size-5" />
        </Button>
        <div className="flex gap-2 items-center">
          <Select
            value={String(month.getMonth())}
            onValueChange={(v: string) => handleMonthChange(Number(v))}
          >
            <SelectTrigger className="h-8 min-w-[90px] px-2 text-sm">
              <SelectValue>{monthOptions[month.getMonth()]}</SelectValue>
            </SelectTrigger>
            <SelectContent className="z-[200]">
              {monthOptions.map((label, idx) => (
                <SelectItem key={idx} value={String(idx)}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={String(month.getFullYear())}
            onValueChange={(v: string) => handleYearChange(Number(v))}
          >
            <SelectTrigger className="h-8 min-w-[70px] px-2 text-sm">
              <SelectValue>{month.getFullYear()}</SelectValue>
            </SelectTrigger>
            <SelectContent className="z-[200] max-h-60 overflow-y-auto">
              {yearOptions.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8"
          onClick={handleNextMonth}
          aria-label="Next month"
        >
          <ChevronRightIcon className="size-5" />
        </Button>
      </div>
      <table className="w-full text-center select-none">
        <thead>
          <tr className="text-xs text-muted-foreground">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <th key={d} className="font-normal py-1">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, i) => (
            <tr key={i}>
              {week.map((date, j) => (
                <td key={j} className="p-0">
                  <Button
                    type="button"
                    variant={isSameDay(date, selected) ? "default" : "ghost"}
                    size="icon"
                    className={cn(
                      "w-8 h-8 rounded-none mx-auto my-1",
                      !isSameMonth(date, month) && "text-muted-foreground/55",
                      isSameDay(date, selected) &&
                        "bg-primary text-primary-foreground",
                    )}
                    onClick={() => {
                      onSelect?.(date);
                      if (!isSameMonth(date, month)) {
                        setMonth(date);
                        onMonthChange?.(date);
                      }
                    }}
                    aria-label={date.toDateString()}
                  >
                    {date.getDate()}
                  </Button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
