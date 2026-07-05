"use client";

import { EmceeOption } from "@/components/admin/fields/emcee-dropdown";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type JudgeType = "emcee" | "guest" | "unknown" | "crowd";

type JudgeFieldProps = {
  judgeType: JudgeType;
  emceeId: string;
  guestName: string;
  onJudgeTypeChange: (type: JudgeType) => void;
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
  const isSpecialJudge = judgeType === "unknown" || judgeType === "crowd";

  return (
    <div className="flex items-stretch">
      {/* Type selector — left side */}
      <div className={cn("flex shrink-0", isSpecialJudge ? "w-full" : "")}>
        <Select 
          value={judgeType} 
          onValueChange={(val) => {
            onJudgeTypeChange(val as JudgeType);
            if (val !== "emcee") onEmceeIdChange("");
            if (val !== "guest") onGuestNameChange("");
          }}
        >
          <SelectTrigger className={cn(
            "h-9 bg-black border-neutral-800 text-xs focus:ring-0 focus:ring-offset-0 transition-colors",
            !isSpecialJudge ? "rounded-l-md border-r-0 rounded-r-none" : "rounded-md"
          )}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="z-[130]">
            <SelectItem value="emcee">Emcee</SelectItem>
            <SelectItem value="guest">Guest</SelectItem>
            <SelectItem value="unknown">Unknown</SelectItem>
            <SelectItem value="crowd">Crowd</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Value field — right side */}
      {!isSpecialJudge && (
        <div className="flex-1 min-w-0">
          {judgeType === "emcee" ? (
            <EmceeDropdown
              value={emceeId}
              onValueChange={onEmceeIdChange}
              onSelectOption={onEmceeSelect}
              triggerClassName="h-9 rounded-l-none border-neutral-800 bg-black"
              placeholder="Select judge emcee..."
            />
          ) : (
            <Input
              placeholder="Guest judge name..."
              className="h-9 text-xs rounded-l-none bg-black border-neutral-800 focus:border-amber-500/50 transition-colors"
              value={guestName}
              onChange={(e) => onGuestNameChange(e.target.value)}
            />
          )}
        </div>
      )}
    </div>
  );
}
