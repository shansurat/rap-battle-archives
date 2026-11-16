"use client";

import * as React from "react";
import { Clock } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface TimestampFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: string;
  onValueChange: (value: string) => void;
  label?: string;
  error?: string;
  containerClassName?: string;
}

export function TimestampField({
  value,
  onValueChange,
  className,
  containerClassName,
  label,
  error,
  ...props
}: TimestampFieldProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value.replace(/\D/g, "");
    if (raw.length > 6) raw = raw.slice(0, 6);

    let formatted = raw;
    if (raw.length > 2) {
      formatted = raw.slice(0, 2) + ":" + raw.slice(2);
    }
    if (raw.length > 4) {
      formatted = formatted.slice(0, 5) + ":" + raw.slice(4);
    }

    onValueChange(formatted);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (props.onBlur) props.onBlur(e);
    
    // Auto-pad with trailing zeros if needed
    if (!value) return;
    const digits = value.replace(/\D/g, "");
    if (digits.length === 0) return;
    
    const padded = digits.padEnd(6, "0");
    const formatted = padded.slice(0, 2) + ":" + padded.slice(2, 4) + ":" + padded.slice(4, 6);
    onValueChange(formatted);
  };

  return (
    <div className={cn("space-y-1.5", containerClassName)}>
      {label && (
        <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">
          {label}
        </label>
      )}
      <div className="relative group/time">
        <Clock
          size={12}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-600 group-focus-within/time:text-neutral-300 transition-colors z-10"
        />
        <Input
          {...props}
          value={value}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="00:00:00"
          maxLength={8}
          className={cn(
            "h-9 pl-8 font-mono text-[11px] bg-black border-neutral-800 focus:border-purple-500/50 transition-all ",
            error && "border-purple-500/50 focus:border-purple-500",
            className
          )}
        />
      </div>
      {error && <p className="text-[10px] text-neutral-300 px-1">{error}</p>}
    </div>
  );
}
