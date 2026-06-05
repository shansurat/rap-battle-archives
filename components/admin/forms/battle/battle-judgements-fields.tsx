import { useFormContext, useFieldArray } from "react-hook-form";
import { Plus, X, ListChecks } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import JudgeField from "@/components/admin/fields/judge-field";
import { BattleFormInitialValues } from "@/types/admin/battle-form";

interface BattleJudgementsFieldsProps {
  sideNames: { value: string; label: string }[];
  setEmceeNames: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}

export function BattleJudgementsFields({ sideNames, setEmceeNames }: BattleJudgementsFieldsProps) {
  const { control, watch, setValue } = useFormContext<BattleFormInitialValues>();

  const {
    fields: judgmentFields,
    append: appendJudgment,
    remove: removeJudgment,
  } = useFieldArray({
    control,
    name: "battle_judgments",
  });

  return (
    <section id="battle-form-judgments-section" className="space-y-6">
      <div className="border-b border-neutral-800 pb-2 flex items-center justify-between">
        <h2 className="text-base font-semibold text-neutral-100 flex items-center gap-2">
          <ListChecks size={18} className="text-neutral-500" />
          Battle Judgements / Results
        </h2>
      </div>

      <div className="space-y-4">
        {judgmentFields.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 px-4 rounded-none border border-dashed border-neutral-800 bg-neutral-900/10">
            <ListChecks size={32} className="text-neutral-700 mb-3" />
            <p className="text-neutral-500 text-sm">No judgements or results linked to this battle yet.</p>
            <p className="text-neutral-600 text-[10px] mt-1 uppercase tracking-widest">Add your first judgement vote below</p>
          </div>
        )}

        <div className="space-y-4">
          {judgmentFields.map((field, index) => {
            const judgeType = watch(`battle_judgments.${index}.judge_type`) || "emcee";
            return (
              <div
                key={field.id}
                className="grid grid-cols-1 md:grid-cols-[5fr,4fr,auto] gap-4 items-end bg-neutral-900/40 p-4 rounded-none border border-neutral-800/50 hover:bg-neutral-800/30 transition-all duration-300"
              >
                {/* Judge */}
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">Judge</Label>
                  <JudgeField
                    judgeType={judgeType}
                    emceeId={watch(`battle_judgments.${index}.emcee_id`) || ""}
                    guestName={watch(`battle_judgments.${index}.guest_name`) || ""}
                    onJudgeTypeChange={(type) => {
                      setValue(`battle_judgments.${index}.judge_type`, type, { shouldDirty: true });
                    }}
                    onEmceeIdChange={(val) => {
                      setValue(`battle_judgments.${index}.emcee_id`, val, { shouldDirty: true });
                    }}
                    onGuestNameChange={(val) => {
                      setValue(`battle_judgments.${index}.guest_name`, val, { shouldDirty: true });
                    }}
                    onEmceeSelect={(emcee) => {
                      if (emcee) {
                        setEmceeNames((prev) => ({ ...prev, [emcee.id]: emcee.stage_name || "" }));
                      }
                    }}
                  />
                </div>

                {/* Voted For Side Selection */}
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">Voted For</Label>
                  <Select
                    value={watch(`battle_judgments.${index}.voted_for_team`) || "a"}
                    onValueChange={(val) => {
                      setValue(`battle_judgments.${index}.voted_for_team`, val, { shouldDirty: true });
                    }}
                  >
                    <SelectTrigger className="h-9 bg-black border-neutral-800 text-xs text-white">
                      <SelectValue placeholder="Vote Selection" />
                    </SelectTrigger>
                    <SelectContent className="z-[130]">
                      {sideNames.map((sideOpt) => (
                        <SelectItem key={sideOpt.value} value={sideOpt.value}>
                          {sideOpt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Remove Button */}
                <div className="flex items-center justify-end self-center pb-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-neutral-600 hover:text-neutral-400 hover:bg-purple-400/10 rounded-none transition-all"
                    onClick={() => removeJudgment(index)}
                  >
                    <X size={16} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-2">
          <Button
            type="button"
            variant="outline"
            className="w-full h-12 border-dashed border-neutral-800 bg-neutral-900/10 text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900/30 hover:border-neutral-700 transition-all group/add"
            onClick={() => {
              appendJudgment({
                judge_type: "emcee",
                emcee_id: "",
                guest_name: "",
                voted_for_team: sideNames[0]?.value || "a",
              });
            }}
          >
            <Plus size={16} className="mr-2 text-neutral-600 group-hover/add:text-neutral-400" />
            Add Judgement Vote
          </Button>
        </div>
      </div>
    </section>
  );
}
