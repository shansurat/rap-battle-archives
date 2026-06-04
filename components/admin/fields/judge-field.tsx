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
  onEmceeSelect?: (emcee: EmceeOption | null) => void;
};

export default function JudgeField({
  judgeType,
  emceeId,
  guestName,
  onJudgeTypeChange,
  onEmceeIdChange,
  onGuestNameChange,
  onEmceeSelect,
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
            "h-9 px-2.5 text-[10px] font-bold uppercase tracking-wider border border-r-0 rounded-none-l-md transition-colors",
            judgeType === "emcee"
              ? "bg-white text-black/10 text-neutral-400 border-purple-500/30"
              : "bg-black text-neutral-500 border-neutral-800 hover:text-neutral-300 hover:bg-neutral-900",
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
              : "bg-black text-neutral-500 border-neutral-800 hover:text-neutral-300 hover:bg-neutral-900",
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
            onSelectOption={onEmceeSelect}
            triggerClassName="h-9 rounded-none-l-none border-neutral-800 bg-black"
            placeholder="Select judge emcee..."
          />
        ) : (
          <Input
            placeholder="Guest judge name..."
            className="h-9 text-xs rounded-none-l-none bg-black border-neutral-800 focus:border-amber-500/50 transition-colors"
            value={guestName}
            onChange={(e) => onGuestNameChange(e.target.value)}
          />
        )}
      </div>
    </div>
  );
}
