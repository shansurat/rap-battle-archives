"use client";

import { useState } from "react";
import { User } from "lucide-react";
import { AppStarIcon, AppLiveIcon, AppOnlineIcon, AppHeartIcon, AppWatchlistIcon, MoreHorizontal } from "@/components/ui/icons";

export function RatingWidget() {
  const [hoveredRating, setHoveredRating] = useState(0);

  return (
    <div className="flex flex-col items-center justify-center gap-2 p-4 border-b border-white/10 transition-colors">
      <span className="font-medium text-sm text-muted-foreground/50 transition-colors">Rate</span>
      <div
        className="flex gap-1 relative"
        onMouseLeave={() => setHoveredRating(0)}
      >
        {/* Visual Stars */}
        <div className="flex gap-1 pointer-events-none">
          {[1, 2, 3, 4, 5].map((star) => {
            const isFull = hoveredRating >= star;
            const isHalf = hoveredRating === star - 0.5;

            return (
              <div key={star} className="relative w-8 h-8">
                <AppStarIcon variant="filled" className={`w-8 h-8 absolute inset-0 transition-all ${isFull ? 'text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]' : 'text-white/30'}`} />
                {isHalf && (
                  <AppStarIcon variant="filled" className="w-8 h-8 absolute inset-0 text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)] transition-all" style={{ clipPath: 'inset(0 50% 0 0)' }} />
                )}
              </div>
            );
          })}
        </div>

        {/* 10 Interaction Hitboxes */}
        <div className="absolute inset-0 flex">
          {[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((val) => (
            <div
              key={val}
              className="flex-1 h-full cursor-pointer z-10"
              onMouseEnter={() => setHoveredRating(val)}
              title={`Rate ${val} stars`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function RatingSidebarCard({ variant = "desktop", serverUser }: { variant?: "desktop" | "mobile", serverUser?: any }) {
  const [hoveredAction, setHoveredAction] = useState<"live" | "online" | "like" | "watchlist" | null>(null);
  const [isWatchedLive, setIsWatchedLive] = useState(false);
  const [isWatchedOnline, setIsWatchedOnline] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [isWatchlisted, setIsWatchlisted] = useState(false);

  const session = serverUser ? { user: serverUser } : null;

  if (!session) {
    if (variant === "mobile") return null;
    // We will show the same UI, but wrapped in a disabled state or just as-is
  }

  if (variant === "mobile") {
    const avatarUrl = session?.user?.user_metadata?.avatar_url;
    return (
      <button className="w-full bg-card hover:bg-accent transition-colors rounded-md py-2 px-3 flex items-center justify-between shadow-xl shadow-black/40 border border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-5 h-5 rounded-full bg-black/20 overflow-hidden shadow-inner flex items-center justify-center shrink-0 border border-white/10">
            {avatarUrl ? (
              <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              <User className="w-3.5 h-3.5 text-muted-foreground" />
            )}
          </div>
          <span className="text-[11px] font-medium text-card-foreground tracking-wide">Rate, log, review, add to list + more</span>
        </div>
        <div className="flex items-center justify-center text-muted-foreground shrink-0">
          <MoreHorizontal className="w-4 h-4" />
        </div>
      </button>
    );
  }

  return (
    <div className="bg-card rounded-md flex flex-col text-card-foreground text-xs shadow-xl shadow-black/40 overflow-hidden border border-white/10">
      {/* Top Icons */}
      <div className="grid grid-cols-2 border-b border-white/10">
        <button
          onMouseEnter={() => setHoveredAction("live")}
          onMouseLeave={() => setHoveredAction(null)}
          onClick={() => setIsWatchedLive(!isWatchedLive)}
          className="flex flex-col justify-center items-center gap-2 py-4 transition-colors group border-b border-r border-white/10"
        >
          <AppLiveIcon variant={isWatchedLive || hoveredAction === "live" ? "filled" : "lineal"} className={`w-6 h-6 transition-colors ${isWatchedLive || hoveredAction === "live" ? "text-amber-500" : "text-muted-foreground/50"}`} />
          <span className={`text-sm font-medium transition-colors ${isWatchedLive || hoveredAction === "live" ? "text-amber-500" : "text-muted-foreground/50"}`}>Live</span>
        </button>
        <button
          onMouseEnter={() => setHoveredAction("online")}
          onMouseLeave={() => setHoveredAction(null)}
          onClick={() => setIsWatchedOnline(!isWatchedOnline)}
          className="flex flex-col justify-center items-center gap-2 py-4 border-b border-white/10 transition-colors group"
        >
          <AppOnlineIcon variant={isWatchedOnline || hoveredAction === "online" ? "filled" : "lineal"} className={`w-6 h-6 transition-colors ${isWatchedOnline || hoveredAction === "online" ? "text-cyan-500" : "text-muted-foreground/50"}`} />
          <span className={`text-sm font-medium transition-colors ${isWatchedOnline || hoveredAction === "online" ? "text-cyan-500" : "text-muted-foreground/50"}`}>Online</span>
        </button>
        <button
          onMouseEnter={() => setHoveredAction("like")}
          onMouseLeave={() => setHoveredAction(null)}
          onClick={() => setIsLiked(!isLiked)}
          className="flex flex-col justify-center items-center gap-2 py-4 border-r border-white/10 transition-colors group"
        >
          <AppHeartIcon variant={isLiked || hoveredAction === "like" ? "filled" : "lineal"} className={`w-6 h-6 transition-colors ${isLiked || hoveredAction === "like" ? "" : "text-muted-foreground/50"}`} />
          <span className={`text-sm font-medium transition-colors ${isLiked || hoveredAction === "like" ? "text-red-500" : "text-muted-foreground/50"}`}>Love</span>
        </button>
        <button
          onMouseEnter={() => setHoveredAction("watchlist")}
          onMouseLeave={() => setHoveredAction(null)}
          onClick={() => setIsWatchlisted(!isWatchlisted)}
          className="flex flex-col justify-center items-center gap-2 py-4 transition-colors group"
        >
          <AppWatchlistIcon variant={isWatchlisted || hoveredAction === "watchlist" ? "filled" : "lineal"} className={`w-6 h-6 transition-colors ${isWatchlisted || hoveredAction === "watchlist" ? "text-emerald-500" : "text-muted-foreground/50"}`} />
          <span className={`text-sm font-medium transition-colors ${isWatchlisted || hoveredAction === "watchlist" ? "text-emerald-500" : "text-muted-foreground/50"}`}>Watchlist</span>
        </button>
      </div>

      {/* Rate Row */}
      <RatingWidget />

      {/* Review / Log */}
      <button className="w-full text-center p-4 hover:text-foreground transition-colors text-muted-foreground/50 font-medium border-b border-white/10 text-sm relative group">
        Review or log...
        <span className="absolute inset-0 flex items-center justify-center bg-black/80 text-white text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity">Coming Soon</span>
      </button>

      {/* Add to list */}
      <button className="w-full text-center p-4 hover:text-foreground transition-colors text-muted-foreground/50 font-medium border-b border-white/10 text-sm relative group">
        Add to list...
        <span className="absolute inset-0 flex items-center justify-center bg-black/80 text-white text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity">Coming Soon</span>
      </button>

      {/* Share */}
      <button className="w-full text-center p-4 hover:text-foreground transition-colors text-muted-foreground/50 font-medium text-sm relative group">
        Share...
        <span className="absolute inset-0 flex items-center justify-center bg-black/80 text-white text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity">Coming Soon</span>
      </button>
    </div>
  );
}