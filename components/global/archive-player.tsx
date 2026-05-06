"use client";

import "@vidstack/react/player/styles/default/theme.css";
import "@vidstack/react/player/styles/default/layouts/video.css";
import { MediaPlayer, MediaProvider, Poster } from "@vidstack/react";
import {
  DefaultVideoLayout,
  defaultLayoutIcons,
} from "@vidstack/react/player/layouts/default";

interface ArchivePlayerProps {
  youtubeId: string;
  title?: string;
  autoplay?: boolean;
}

export function ArchivePlayer({
  youtubeId,
  title,
  autoplay = false,
}: ArchivePlayerProps) {
  if (!youtubeId) return null;

  return (
    <div className="group relative w-full h-full bg-black flex items-center justify-center">
      <MediaPlayer
        title={title}
        src={`youtube/${youtubeId}`}
        autoplay={autoplay}
        playsInline
        className="w-full aspect-video bg-black rounded-xl overflow-hidden border border-zinc-800 shadow-2xl ring-1 ring-white/5"
      >
        <MediaProvider>
          <Poster
            className="absolute inset-0 block h-full w-full bg-black object-cover opacity-0 transition-opacity data-[visible]:opacity-100"
            src={`https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`}
            alt={title || "Video poster"}
          />
        </MediaProvider>
        <DefaultVideoLayout 
          icons={defaultLayoutIcons}
        />
      </MediaPlayer>
      
      {/* Aesthetic Overlays */}
      <div className="absolute inset-0 pointer-events-none border border-white/5 rounded-xl" />
    </div>
  );
}
