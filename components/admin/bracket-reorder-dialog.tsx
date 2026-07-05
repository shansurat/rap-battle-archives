"use client";

import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { createClient } from "@/lib/supabase/client";
import { useSWRConfig } from "swr";

interface BracketReorderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tournamentBattles: any[];
  tournamentId: string;
}

interface SortableItemProps {
  id: string;
  battle: any;
  index: number;
}

function SortableItem({ id, battle, index }: SortableItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const title = battle.title || "Untitled Battle";

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 py-1.5 px-2 border-b border-neutral-800 hover:bg-neutral-900/50"
    >
      <button
        className="cursor-grab active:cursor-grabbing p-1 text-neutral-500 hover:text-white transition-colors"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={14} />
      </button>

      <span className="text-xs font-mono text-neutral-600 min-w-[1.5rem]">
        {index + 1}
      </span>

      <span className="text-sm font-medium text-white flex-1 truncate">
        {title}
      </span>

      {battle.stage && (
        <span className="text-[10px] font-mono text-neutral-500 max-w-[100px] truncate">
          {battle.stage}
        </span>
      )}
    </div>
  );
}

export function BracketReorderDialog({ open, onOpenChange, tournamentBattles, tournamentId }: BracketReorderDialogProps) {
  const [items, setItems] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const { mutate } = useSWRConfig();

  // When dialog opens, compute the "leaf" matches
  useEffect(() => {
    if (open && tournamentBattles) {
      // Find all tb_ids that are referenced as next_match_id by someone else
      const referencedAsNext = new Set(tournamentBattles.map(b => b.next_match_id).filter(Boolean));

      // Leaves are matches that NO OTHER match points to (and are not empty placeholder slots)
      const leaves = tournamentBattles.filter(b => b.tb_id && !b.isEmpty && !referencedAsNext.has(b.tb_id));

      // Sort them initially by their existing match_number or randomly
      leaves.sort((a, b) => {
        if (a.match_number !== null && b.match_number !== null) return a.match_number - b.match_number;
        if (a.match_number !== null) return -1;
        if (b.match_number !== null) return 1;
        return a.tb_id.localeCompare(b.tb_id);
      });

      setItems(leaves);
    }
  }, [open, tournamentBattles]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const autoSave = async (newItems: any[]) => {
    setIsSaving(true);
    const supabase = createClient();
    const updatePromises = newItems.map((item, index) => {
      return supabase
        .from('tournament_battles')
        .update({ match_number: index + 1 })
        .eq('id', item.tb_id);
    });

    await Promise.all(updatePromises);
    mutate(["tournament_battles", tournamentId]);
    setIsSaving(false);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setItems((items) => {
        const oldIndex = items.findIndex(item => item.tb_id === active.id);
        const newIndex = items.findIndex(item => item.tb_id === over.id);
        const newItems = arrayMove(items, oldIndex, newIndex);

        // Trigger auto-save without blocking UI
        autoSave(newItems);

        return newItems;
      });
    }
  };
  const handleReset = async () => {
    if (!confirm("Are you sure you want to reset the layout? This will clear all custom match ordering for this tournament.")) return;

    setIsSaving(true);
    const supabase = createClient();

    // Clear match_number for ALL battles in this tournament, not just the leaves
    await supabase
      .from('tournament_battles')
      .update({ match_number: null })
      .eq('tournament_id', tournamentId);

    mutate(["tournament_battles", tournamentId]);
    setIsSaving(false);
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] bg-black border-neutral-800 z-[200]">
        <DialogHeader>
          <DialogTitle className="text-neutral-100">Reorder Initial Matches</DialogTitle>
        </DialogHeader>
        <div className="py-4 text-sm text-neutral-400">
          Drag and drop the matches below to arrange their top-to-bottom order.
          The rest of the bracket will automatically update to follow this layout.
        </div>

        <div className="max-h-[50vh] overflow-y-auto pr-2">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={items.map(i => i.tb_id)} strategy={verticalListSortingStrategy}>
              {items.map((battle, index) => (
                <SortableItem key={battle.tb_id} id={battle.tb_id} battle={battle} index={index} />
              ))}
            </SortableContext>
          </DndContext>
          {items.length === 0 && (
            <div className="text-center py-8 text-neutral-500 text-sm border border-dashed border-neutral-800">
              No matches found to reorder.
            </div>
          )}
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={handleReset}
            disabled={isSaving}
            className="text-xs text-neutral-500 hover:text-neutral-300 transition-colors underline underline-offset-2 decoration-neutral-700 hover:decoration-neutral-500"
          >
            Reset to default
          </button>
          <div className="h-4 flex items-center">
            {isSaving && <span className="text-xs font-mono text-neutral-500 animate-pulse">Saving...</span>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
