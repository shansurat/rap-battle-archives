import { useFormContext, useFieldArray } from "react-hook-form";
import { Plus, SquarePlay } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { 
  DndContext, 
  closestCenter, 
  KeyboardSensor, 
  PointerSensor, 
  useSensor, 
  useSensors,
  DragEndEvent
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { SortableVideoItem } from "./sortable-video-item";
import { BattleFormInitialValues } from "@/types/admin/battle-form";

export function BattleVideosFields() {
  const { control, register, watch, setValue } = useFormContext<BattleFormInitialValues>();

  const {
    fields: videoFields,
    append: appendVideo,
    remove: removeVideo,
    move: moveVideo,
  } = useFieldArray({
    control,
    name: "youtube_parts",
  });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const moveAndSync = (from: number, to: number) => {
    if (to < 0 || to >= videoFields.length) return;
    moveVideo(from, to);
    // Sync indices
    setTimeout(() => {
      const parts = watch("youtube_parts");
      parts?.forEach((_, idx) => {
        setValue(`youtube_parts.${idx}.part_index`, idx + 1, { shouldDirty: true });
      });
    }, 0);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      const oldIndex = videoFields.findIndex((f) => f.id === active.id);
      const newIndex = videoFields.findIndex((f) => f.id === over?.id);
      
      moveAndSync(oldIndex, newIndex);
    }
  };

  return (
    <section id="battle-form-videos-section" className="space-y-6">
      <div className="space-y-4">
        {videoFields.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 px-4 rounded-none border border-dashed border-neutral-800 bg-neutral-900/10">
            <SquarePlay size={32} className="text-neutral-700 mb-3" />
            <p className="text-neutral-500 text-sm">No videos linked to this battle yet.</p>
            <p className="text-neutral-600 text-[10px] mt-1 uppercase tracking-widest">Add your first video part below</p>
          </div>
        )}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={videoFields.map(f => f.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-4">
              {videoFields.map((field, index) => (
                <SortableVideoItem
                  key={field.id}
                  id={field.id}
                  index={index}
                  register={register}
                  watch={watch}
                  setValue={setValue}
                  removeVideo={removeVideo}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>

        <div className="pt-2">
          <Button
            type="button"
            variant="outline"
            className="w-full h-12 border-dashed border-neutral-800 bg-neutral-900/10 text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900/30 hover:border-neutral-700 transition-all group/add"
            onClick={() => {
              const nextIndex = videoFields.length + 1;
              appendVideo({
                youtube_video_id: "",
                part_index: nextIndex,
                part_label: "",
                timestamp_start: "00:00:00",
                timestamp_end: "00:00:00"
              });
            }}
          >
            <Plus size={16} className="mr-2 text-neutral-600 group-hover/add:text-neutral-400" />
            Add Video Part
          </Button>
        </div>
      </div>
    </section>
  );
}
