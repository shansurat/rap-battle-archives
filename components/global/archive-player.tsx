import React, { forwardRef } from "react";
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
}, ref) => {
  if (!youtubeId) return null;

  return (
    <div className="group relative w-full h-full bg-black flex items-center justify-center">
      <MediaPlayer
        ref={ref}
        title={title}
        src={`youtube/${youtubeId}`}
        autoplay={autoplay}
        onTimeUpdate={(detail) => onTimeUpdate?.(detail.currentTime)}
        onCanPlay={(detail) => {
          if (initialTime > 0 && ref && 'current' in ref && ref.current) {
            ref.current.currentTime = initialTime;
          }
          onReady?.();
        }}
        className={className || "w-full aspect-video bg-black rounded-lg overflow-hidden border border-zinc-800 shadow-2xl ring-1 ring-white/5"}
      >
        <MediaProvider>
          <Poster
            className="absolute inset-0 block h-full w-full bg-black object-cover opacity-0 transition-opacity data-[visible]:opacity-100"
            src={`https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`}
            alt={title || "Video poster"}
          />
        </MediaProvider>
        {showDefaultLayout && (
          <DefaultVideoLayout 
            icons={defaultLayoutIcons}
          />
        )}
      </MediaPlayer>
      
      {/* Aesthetic Overlays */}
      {!className?.includes('rounded-none') && (
        <div className="absolute inset-0 pointer-events-none border border-white/5 rounded-lg" />
      )}
    </div>
  );
});

ArchivePlayer.displayName = "ArchivePlayer";
