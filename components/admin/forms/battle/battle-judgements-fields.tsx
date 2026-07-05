import { useState } from "react";
import { useFormContext, useFieldArray } from "react-hook-form";
import { Plus, X, ListChecks, GripVertical } from "@/components/ui/icons";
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

import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface SortableJudgeRowProps {
  id: string;
  index: number;
  sideNames: { value: string; label: string }[];
  setEmceeNames: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  removeJudgment: (index: number) => void;
}

function SortableJudgeRow({
  id,
  index,
  sideNames,
  setEmceeNames,
  removeJudgment,
}: SortableJudgeRowProps) {
  const { watch, setValue } = useFormContext<BattleFormInitialValues>();
  const judgeType = watch(`battle_judgments.${index}.judge_type`) || "emcee";

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
    opacity: isDragging ? 0.8 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 bg-neutral-950 p-2 rounded-md border ${
        isDragging ? "border-purple-500/50" : "border-transparent"
      }`}
    >
      {/* Drag Handle */}
      <div
        className="shrink-0 text-neutral-600 hover:text-neutral-400 cursor-grab active:cursor-grabbing p-1"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={16} />
      </div>

      {/* Judge */}
      <div className="flex-1 min-w-0">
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

      <div className="shrink-0 text-[10px] font-normal text-neutral-500 uppercase tracking-widest px-1">
        voted for
      </div>

      {/* Voted For Side Selection */}
      <div className="flex-1 min-w-0">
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
      <div className="shrink-0">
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
}

interface BattleJudgementsFieldsProps {
  sideNames: { value: string; label: string }[];
  setEmceeNames: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}

export function BattleJudgementsFields({ sideNames, setEmceeNames }: BattleJudgementsFieldsProps) {
  const { control } = useFormContext<BattleFormInitialValues>();

  const {
    fields: judgmentFields,
    append: appendJudgment,
    remove: removeJudgment,
    move: moveJudgment,
    replace: replaceJudgments,
  } = useFieldArray({
    control,
    name: "battle_judgments",
  });

  const [quickScores, setQuickScores] = useState<Record<string, number>>({});

  const handleQuickGenerate = () => {
    const newJudgments: any[] = [];
    let orderIndex = 0;
    
    sideNames.forEach(side => {
      const score = quickScores[side.value] || 0;
      for (let i = 0; i < score; i++) {
        newJudgments.push({
          judge_type: "unknown",
          emcee_id: "",
          guest_name: "Unknown",
          voted_for_team: side.value,
          sort_order: orderIndex++,
        });
      }
    });

    replaceJudgments(newJudgments);
  };

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = judgmentFields.findIndex((f) => f.id === active.id);
      const newIndex = judgmentFields.findIndex((f) => f.id === over.id);
      moveJudgment(oldIndex, newIndex);
    }
  };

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

        {judgmentFields.length > 0 && (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={judgmentFields.map((f) => f.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                {judgmentFields.map((field, index) => (
                  <SortableJudgeRow
                    key={field.id}
                    id={field.id}
                    index={index}
                    sideNames={sideNames}
                    setEmceeNames={setEmceeNames}
                    removeJudgment={removeJudgment}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}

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
                sort_order: judgmentFields.length,
              });
            }}
          >
            <Plus size={16} className="mr-2 text-neutral-600 group-hover/add:text-neutral-400" />
            Add Judgement Vote
          </Button>
        </div>

        <div className="pt-4 border-t border-neutral-800">
          <div className="flex flex-col gap-3 p-4 bg-neutral-900/50 rounded-md border border-neutral-800">
            <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-widest">Quick Generate Score</h3>
            <div className="flex items-end gap-4">
              {sideNames.map(side => (
                <div key={side.value} className="flex flex-col gap-1.5">
                  <Label className="text-xs text-neutral-300">{side.label}</Label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    className="w-16 h-9 bg-black border border-neutral-700 text-sm text-neutral-200 px-2 rounded-none outline-none focus:ring-1 focus:ring-purple-500"
                    value={quickScores[side.value] === undefined ? "" : quickScores[side.value]}
                    onChange={(e) => {
                      const val = e.target.value === "" ? undefined : parseInt(e.target.value);
                      setQuickScores(prev => ({ ...prev, [side.value]: val || 0 }));
                    }}
                  />
                </div>
              ))}
              <Button
                type="button"
                variant="default"
                className="h-9 bg-neutral-800 hover:bg-neutral-700 text-white rounded-none ml-2"
                onClick={handleQuickGenerate}
              >
                Generate
              </Button>
            </div>
            <p className="text-[10px] text-neutral-500">Note: Generating a score will replace any existing judgments.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
