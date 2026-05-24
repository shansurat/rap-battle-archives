"use client";

import { EmceeOption } from "@/components/admin/fields/emcee-dropdown";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type JudgeFieldProps = {
  judgeType: "emcee" | "guest";
  emceeId: string;
  guestName: string;
  onJudgeTypeChange: (type: "emcee" | "guest") => void;
  onEmceeIdChange: (id: string) => void;
  onGuestNameChange: (name: string) => void;
  emceeOptions?: EmceeOption[];
  emceeLoading?: boolean;
};

export default function JudgeField({
  judgeType,
  emceeId,
  guestName,
  onJudgeTypeChange,
  onEmceeIdChange,
  onGuestNameChange,
  emceeOptions,
  emceeLoading,
}: JudgeFieldProps) {
  return (
    <div className="flex items-stretch">
      {/* Type selector — left side */}
      <div className="flex shrink-0">
        <button
          type="button"
          onClick={() => {
            if (judgeType !== "emcee") {
              onJudgeTypeChange("emcee");
              onGuestNameChange("");
            }
          }}
          className={cn(
            "h-9 px-2.5 text-[10px] font-bold uppercase tracking-wider border border-r-0 rounded-l-md transition-colors",
            judgeType === "emcee"
              ? "bg-red-500/10 text-red-400 border-red-500/30"
              : "bg-zinc-950 text-zinc-500 border-zinc-800 hover:text-zinc-300 hover:bg-zinc-900",
          )}
        >
          Emcee
        </button>
        <button
          type="button"
          onClick={() => {
            if (judgeType !== "guest") {
              onJudgeTypeChange("guest");
              onEmceeIdChange("");
            }
          }}
          className={cn(
            "h-9 px-2.5 text-[10px] font-bold uppercase tracking-wider border transition-colors",
            judgeType === "guest"
              ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
              : "bg-zinc-950 text-zinc-500 border-zinc-800 hover:text-zinc-300 hover:bg-zinc-900",
          )}
        >
          Guest
        </button>
      </div>

      {/* Value field — right side */}
      <div className="flex-1 min-w-0">
        {judgeType === "emcee" ? (
          <EmceeDropdown
            value={emceeId}
            onValueChange={onEmceeIdChange}
            options={emceeOptions}
            loading={emceeLoading}
            triggerClassName="h-9 rounded-l-none border-zinc-800 bg-zinc-950"
            placeholder="Select judge emcee..."
          />
        ) : (
          <Input
            placeholder="Guest judge name..."
            className="h-9 text-xs rounded-l-none bg-zinc-950 border-zinc-800 focus:border-amber-500/50 transition-colors"
            value={guestName}
            onChange={(e) => onGuestNameChange(e.target.value)}
          />
        )}
      </div>
    </div>
  );
}
