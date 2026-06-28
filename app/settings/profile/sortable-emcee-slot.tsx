import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { FavoriteEmceeSlot } from "./favorite-emcee-slot";

type Props = {
  id: number;
  value: string;
  onValueChange: (val: string) => void;
};

export function SortableEmceeSlot({ id, value, onValueChange }: Props) {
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
    zIndex: isDragging ? 50 : 1,
    position: "relative" as const,
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      {...attributes} 
      {...listeners} 
      className={`touch-none cursor-grab active:cursor-grabbing ${isDragging ? 'opacity-60 scale-105 shadow-xl' : ''}`}
    >
      <div className={isDragging ? 'pointer-events-none' : ''}>
        <FavoriteEmceeSlot value={value} onValueChange={onValueChange} />
      </div>
    </div>
  );
}
