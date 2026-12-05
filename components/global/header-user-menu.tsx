"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, getAvatarColor } from "@/lib/utils";
import type { HeaderUserProfile } from "@/lib/auth/events";

interface HeaderUserMenuProps {
  authLoaded: boolean;
  userEmail: string | null;
  userProfile: HeaderUserProfile | null;
  isTransparentRoute: boolean;
  isScrolled: boolean;
  onOpenAuthModal: (tab: "login" | "register") => void;
  onLogout: () => void;
}

export function HeaderUserMenu({
  authLoaded,
  userEmail,
  userProfile,
  isTransparentRoute,
  isScrolled,
  onOpenAuthModal,
  onLogout,
}: HeaderUserMenuProps) {
  if (!authLoaded) {
    return (
      <div className="hidden md:block h-8 w-8 rounded-none bg-muted/50 animate-pulse border border-border" />
    );
  }

  if (!userEmail) {
    return (
      <div className="hidden md:flex items-center gap-0 pl-2">
        <button
          onClick={() => onOpenAuthModal("login")}
          className={cn(
            "px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] transition-colors outline-none",
            isTransparentRoute && !isScrolled
              ? "text-neutral-200 hover:text-white drop-shadow-md"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Log In
        </button>

        <button
          onClick={() => onOpenAuthModal("register")}
          className={cn(
            "px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] transition-colors outline-none",
            isTransparentRoute && !isScrolled
              ? "text-neutral-200 hover:text-white drop-shadow-md"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Register
        </button>
      </div>
    );
  }

  return (
    <div className="relative group/user-menu h-10 min-w-[12rem]">
      <button
        className={cn(
          "hidden md:flex items-center justify-between w-full h-full px-4 outline-none group-hover/user-menu:bg-accent group-hover/user-menu:text-accent-foreground",
          isTransparentRoute && !isScrolled
            ? "text-neutral-200 hover:text-white drop-shadow-md group-hover/user-menu:text-white"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <div className="flex items-center gap-2">
          <Avatar className="h-7 w-7 border border-border">
            {userProfile?.avatar_url && (
              <AvatarImage src={userProfile.avatar_url} alt={userProfile.username || ""} />
            )}
            <AvatarFallback
              className={cn(
                "text-white text-xs font-bold",
                getAvatarColor(userProfile?.username)
              )}
            >
              {userProfile?.username ? userProfile.username.charAt(0).toUpperCase() : "U"}
            </AvatarFallback>
          </Avatar>
          <div className="hidden lg:flex flex-col items-start leading-none justify-center">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-foreground">
              {userProfile?.username || "USER"}
            </span>
            {userProfile && !userProfile.is_verified && (
              <span className="text-[9px] text-muted-foreground uppercase tracking-widest mt-0.5">
                Unverified
              </span>
            )}
          </div>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-muted-foreground group-hover/user-menu:text-foreground ml-2" />
      </button>

      <div className="absolute top-full right-0 w-full bg-popover text-popover-foreground hidden group-hover/user-menu:flex flex-col py-1 border border-border rounded-none shadow-2xl z-50">
        <Link
          href="/"
          className="cursor-pointer text-muted-foreground hover:text-foreground hover:bg-accent rounded-none px-4 py-2 text-sm font-medium transition-colors"
        >
          Home
        </Link>
        <Link
          href={userProfile?.username ? `/@${userProfile.username}` : "/settings/profile"}
          className="cursor-pointer text-muted-foreground hover:text-foreground hover:bg-accent rounded-none px-4 py-2 text-sm font-medium transition-colors"
        >
          Profile
        </Link>
        <div className="bg-border h-[1px] my-1 mx-0" />
        {userProfile?.role === "admin" || userProfile?.role === "superadmin" ? (
          <a
            href="/admin/emcees"
            className="cursor-pointer text-muted-foreground hover:text-foreground hover:bg-accent rounded-none px-4 py-2 text-sm font-medium transition-colors"
          >
            Admin Dashboard
          </a>
        ) : null}
        <Link
          href="/settings"
          className="cursor-pointer text-muted-foreground hover:text-foreground hover:bg-accent rounded-none px-4 py-2 text-sm font-medium transition-colors"
        >
          Settings
        </Link>
        <button
          onClick={onLogout}
          className="cursor-pointer text-left text-muted-foreground hover:text-destructive hover:bg-accent rounded-none px-4 py-2 text-sm font-medium transition-colors"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
