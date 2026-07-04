import React from "react";

export function IntelRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 py-2 sm:py-2.5 border-b border-border/30 last:border-0 min-w-0">
      <div className="w-full sm:w-[100px] md:w-[110px] shrink-0 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:mt-0.5">
        {label}
      </div>
      <div className="flex-1 text-[13px] text-foreground leading-relaxed min-w-0">
        {children}
      </div>
    </div>
  );
}
