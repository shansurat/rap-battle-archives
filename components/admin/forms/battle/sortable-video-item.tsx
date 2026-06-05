import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, X } from "@/components/ui/icons";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import YoutubeVideoDropdown from "@/components/admin/fields/youtube-video-dropdown";
import { TimestampField } from "@/components/admin/fields/timestamp-field";
import { cn } from "@/lib/utils";

const timeToSeconds = (time: string | null | undefined): number => {
  if (!time) return 0;
  const parts = time.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
};

const formatDuration = (seconds: number) => {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};

export interface SortableVideoItemProps {
  id: string;
  index: number;
  register: any;
  watch: any;
  setValue: any;
  removeVideo: (index: number) => void;
}

export function SortableVideoItem({ 
  id, 
  index, 
  register, 
  watch, 
  setValue, 
  removeVideo,
}: SortableVideoItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "grid grid-cols-1 lg:grid-cols-[auto,5fr,3fr,2fr,2fr,auto] gap-3 items-end bg-neutral-900/40 p-3 rounded-none border border-neutral-800/50 group/video relative transition-all duration-300 hover:bg-neutral-800/30",
        isDragging ? "opacity-50 scale-[1.01] border-purple-500/50 bg-neutral-800/80 z-50" : "hover:border-neutral-700/30"
      )}
    >
      <div 
        {...attributes} 
        {...listeners}
        className="flex shrink-0 items-center justify-center w-6 h-9 cursor-grab active:cursor-grabbing text-neutral-700 hover:text-neutral-400 transition-colors self-center"
      >
        <GripVertical size={18} />
      </div>

      <div className="space-y-1.5 min-w-0 max-w-[320px]">
        <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1 text-nowrap">YouTube Video</Label>
        <YoutubeVideoDropdown 
          value={watch(`youtube_parts.${index}.youtube_video_id`) || ""}
          onValueChange={(val) => {
            setValue(`youtube_parts.${index}.youtube_video_id`, val, { shouldDirty: true });
            if (!val) setValue(`youtube_parts.${index}.youtube_video`, null, { shouldDirty: true });
          }}
          onSelect={(video) => {
            setValue(`youtube_parts.${index}.youtube_video_id`, video.id, { shouldDirty: true });
            setValue(`youtube_parts.${index}.youtube_video`, {
              id: video.id,
              youtube_id: video.youtube_id,
              youtube_title: video.youtube_title,
              duration_seconds: video.duration_seconds
            }, { shouldDirty: true });
          }}
          triggerClassName="h-9 bg-black border-neutral-800"
        />
        <input type="hidden" {...register(`youtube_parts.${index}.part_index`, { valueAsNumber: true })} />
      </div>

      <div className="space-y-1.5">
        <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">Label (Optional)</Label>
        <Input 
          placeholder="Segment name..."
          className="h-9 text-xs bg-black border-neutral-800 focus:border-purple-500/50 transition-colors"
          {...register(`youtube_parts.${index}.part_label`)}
        />
      </div>

      {(() => {
        const startTime = watch(`youtube_parts.${index}.timestamp_start`);
        const endTime = watch(`youtube_parts.${index}.timestamp_end`);
        const duration = watch(`youtube_parts.${index}.youtube_video.duration_seconds`);
        
        const startSec = timeToSeconds(startTime);
        const endSec = timeToSeconds(endTime);
        
        const isEndBeforeStart = endSec > 0 && startSec > 0 && endSec < startSec;
        const exceedsDuration = duration && endSec > duration;
        
        return (
          <>
            <TimestampField 
              label="Start"
              containerClassName="min-w-[100px]"
              value={startTime || ""}
              onValueChange={(val) => setValue(`youtube_parts.${index}.timestamp_start`, val, { shouldDirty: true })}
            />
            <TimestampField 
              label="End"
              containerClassName="min-w-[100px]"
              value={endTime || ""}
              error={isEndBeforeStart ? "Cannot be before start" : exceedsDuration ? `Exceeds duration (${formatDuration(duration)})` : undefined}
              onValueChange={(val) => setValue(`youtube_parts.${index}.timestamp_end`, val, { shouldDirty: true })}
            />
          </>
        );
      })()}

      <div className="flex items-center justify-end self-center">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-neutral-600 hover:text-neutral-400 hover:bg-purple-400/10 rounded-none transition-all"
          onClick={() => removeVideo(index)}
        >
          <X size={16} />
        </Button>
      </div>
    </div>
  );
}
