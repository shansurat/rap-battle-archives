import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";
import "@vidstack/react/player/styles/default/theme.css";
import "@vidstack/react/player/styles/default/layouts/video.css";
import { MediaPlayer, MediaProvider, Poster, type MediaPlayerInstance } from "@vidstack/react";
import {
  DefaultVideoLayout,
  defaultLayoutIcons,
} from "@vidstack/react/player/layouts/default";

interface ArchivePlayerProps {
  youtubeId: string;
  title?: string;
  autoplay?: boolean;
  onTimeUpdate?: (time: number) => void;
  className?: string;
  showDefaultLayout?: boolean;
  initialTime?: number;
  onReady?: () => void;
  children?: React.ReactNode;
}

export const ArchivePlayer = forwardRef<MediaPlayerInstance, ArchivePlayerProps>(({
  youtubeId,
  title,
  autoplay = false,
  onTimeUpdate,
  className,
  showDefaultLayout = true,
  initialTime = 0,
  onReady,
  children,
}, ref) => {
  if (!youtubeId) return null;

  return (
    <MediaPlayer
      ref={ref}
      title={title}
      src={`youtube/${youtubeId}?controls=0&rel=0&modestbranding=1&iv_load_policy=3&showinfo=0`}
      autoplay={autoplay}
      onTimeUpdate={(detail) => onTimeUpdate?.(detail.currentTime)}
      onCanPlay={(detail) => {
        if (initialTime > 0 && ref && 'current' in ref && ref.current) {
          ref.current.currentTime = initialTime;
        }
        onReady?.();
      }}
      className={cn("w-full h-auto flex flex-col gap-4", className)}
    >
      <div className="relative aspect-video bg-black rounded-xl overflow-hidden border border-zinc-800 shadow-2xl ring-1 ring-white/5">
        <style dangerouslySetInnerHTML={{ __html: `
          /* Aggressively hide all center overlays, gestures, and toggle icons */
          [data-media-player] .vds-play-button, 
          [data-media-player] .vds-toggle-button, 
          [data-media-player] .vds-big-play-button,
          [data-media-player] .vds-gesture,
          [data-media-player] [data-media-gesture],
          [data-media-player] .vds-buffering-indicator,
          [data-media-player] .vds-loading-indicator { 
            display: none !important; 
            visibility: hidden !important;
            opacity: 0 !important;
            pointer-events: none !important;
          }
        `}} />
        <MediaProvider />
        <Poster
          className="absolute inset-0 block h-full w-full bg-black object-cover opacity-0 transition-opacity data-[visible]:opacity-100"
          src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
          alt={title || "Video poster"}
        />
        {showDefaultLayout && (
          <DefaultVideoLayout 
            icons={defaultLayoutIcons}
          />
        )}
      </div>
      
      {/* External Controls Slot (Children) */}
      {children}
    </MediaPlayer>
  );
});

ArchivePlayer.displayName = "ArchivePlayer";
