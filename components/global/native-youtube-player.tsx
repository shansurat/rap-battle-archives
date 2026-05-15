"use client";

import React, { useEffect, useRef, useImperativeHandle, forwardRef, useState } from "react";

interface NativeYoutubePlayerProps {
  youtubeId: string;
  onTimeUpdate?: (time: number) => void;
  onStateChange?: (state: number) => void;
  onReady?: (duration: number) => void;
  className?: string;
}

export interface NativeYoutubePlayerHandle {
  currentTime: number;
  duration: number;
  paused: boolean;
  muted: boolean;
  playbackRate: number;
  play: () => void;
  pause: () => void;
}

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: () => void;
  }
}

export const NativeYoutubePlayer = forwardRef<NativeYoutubePlayerHandle, NativeYoutubePlayerProps>(({
  youtubeId,
  onTimeUpdate,
  onStateChange,
  onReady,
  className,
}, ref) => {
  const onTimeUpdateRef = useRef(onTimeUpdate);
  const onStateChangeRef = useRef(onStateChange);
  const onReadyRef = useRef(onReady);
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const [playerState, setPlayerState] = useState({
    currentTime: 0,
    duration: 0,
    paused: true,
    muted: false,
    playbackRate: 1,
  });

  useEffect(() => {
    onTimeUpdateRef.current = onTimeUpdate;
    onStateChangeRef.current = onStateChange;
    onReadyRef.current = onReady;
  });

  const startPolling = () => {
    if (intervalRef.current) return;
    intervalRef.current = setInterval(() => {
      if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
        const time = playerRef.current.getCurrentTime();
        setPlayerState(prev => ({ ...prev, currentTime: time }));
        if (onTimeUpdateRef.current) onTimeUpdateRef.current(time);
      }
    }, 100); // Poll more frequently for smoother sync
  };

  const stopPolling = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  useEffect(() => {
    // Load YouTube API if not already loaded
    if (!window.YT) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName("script")[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
    }

    const initPlayer = () => {
      if (!containerRef.current) return;

      playerRef.current = new window.YT.Player(containerRef.current, {
        videoId: youtubeId,
        playerVars: {
          autoplay: 0,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          iv_load_policy: 3,
        },
        events: {
          onReady: (event: any) => {
            const duration = event.target.getDuration();
            setPlayerState(prev => ({ ...prev, duration }));
            if (onReadyRef.current) onReadyRef.current(duration);
          },
          onStateChange: (event: any) => {
            const state = event.data;
            // 1 = playing, 2 = paused
            setPlayerState(prev => ({ ...prev, paused: state !== 1 }));
            if (onStateChangeRef.current) onStateChangeRef.current(state);

            if (state === 1) {
              startPolling();
            } else {
              stopPolling();
            }
          },
        },
      });
    };

    if (window.YT && window.YT.Player) {
      initPlayer();
    } else {
      const prevOnYouTubeIframeAPIReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (prevOnYouTubeIframeAPIReady) prevOnYouTubeIframeAPIReady();
        initPlayer();
      };
    }

    return () => {
      stopPolling();
      if (playerRef.current && typeof playerRef.current.destroy === 'function') {
        playerRef.current.destroy();
      }
    };
  }, [youtubeId]);

  useImperativeHandle(ref, () => ({
    get currentTime() {
      return (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') 
        ? playerRef.current.getCurrentTime() 
        : 0;
    },
    set currentTime(time: number) {
      if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
        playerRef.current.seekTo(time, true);
        setPlayerState(prev => ({ ...prev, currentTime: time }));
        if (onTimeUpdateRef.current) onTimeUpdateRef.current(time);
      }
    },
    get duration() {
      return (playerRef.current && typeof playerRef.current.getDuration === 'function') 
        ? playerRef.current.getDuration() 
        : 0;
    },
    get paused() {
      if (!playerRef.current || typeof playerRef.current.getPlayerState !== 'function') return true;
      return playerRef.current.getPlayerState() !== 1;
    },
    get muted() {
      return (playerRef.current && typeof playerRef.current.isMuted === 'function') 
        ? playerRef.current.isMuted() 
        : false;
    },
    set muted(mute: boolean) {
      if (playerRef.current) {
        if (mute && typeof playerRef.current.mute === 'function') playerRef.current.mute();
        else if (!mute && typeof playerRef.current.unMute === 'function') playerRef.current.unMute();
      }
    },
    get playbackRate() {
      return (playerRef.current && typeof playerRef.current.getPlaybackRate === 'function') 
        ? playerRef.current.getPlaybackRate() 
        : 1;
    },
    set playbackRate(rate: number) {
      if (playerRef.current && typeof playerRef.current.setPlaybackRate === 'function') {
        playerRef.current.setPlaybackRate(rate);
      }
    },
    play: () => {
      if (playerRef.current && typeof playerRef.current.playVideo === 'function') {
        playerRef.current.playVideo();
      }
    },
    pause: () => {
      if (playerRef.current && typeof playerRef.current.pauseVideo === 'function') {
        playerRef.current.pauseVideo();
      }
    },
  }));

  return (
    <div className={className}>
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
});

NativeYoutubePlayer.displayName = "NativeYoutubePlayer";
