"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { SquareUser, LogOut, Settings, LayoutDashboard } from "@/components/ui/icons";
import { cn, getAvatarColor } from "@/lib/utils";
import type { HeaderUserProfile } from "@/lib/auth/events";

interface HeaderMobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  navItems: { name: string; href: string; matchPrefixes?: string[] }[];
  pathname: string;
  authLoaded: boolean;
  userEmail: string | null;
  userProfile: HeaderUserProfile | null;
  onOpenAuthModal: (tab: "login" | "register") => void;
  onLogout: () => void;
}

export function HeaderMobileMenu({
  isOpen,
  onClose,
  navItems,
  pathname,
  authLoaded,
  userEmail,
  userProfile,
  onOpenAuthModal,
  onLogout,
}: HeaderMobileMenuProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.2, ease: "easeInOut" }}
          className="fixed inset-0 z-40 bg-background/95 backdrop-blur-3xl flex flex-col pt-20 px-6 pb-8 overflow-y-auto lg:hidden"
        >
          <div className="flex-1 flex flex-col gap-6">
            {/* Mobile Navigation Links */}
            <nav className="flex flex-col gap-2 mt-4">
              {navItems.map((item) => {
                const isActive =
                  pathname.startsWith(item.href) ||
                  Boolean(item.matchPrefixes?.some((prefix) => pathname.startsWith(prefix)));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={cn(
                      "px-4 py-4 text-2xl font-black uppercase tracking-[0.15em] transition-colors rounded-none flex items-center justify-between",
                      isActive
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-foreground active:bg-accent/50"
                    )}
                  >
                    {item.name}
                    {isActive && <div className="w-2 h-2 bg-foreground rounded-none" />}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Mobile Footer / Auth */}
          <div className="mt-8 border-t border-border pt-6">
            <div className="flex items-center justify-between px-4 py-2 mb-4">
              <span className="text-xs uppercase tracking-widest text-muted-foreground font-semibold">
                Theme
              </span>
              <ThemeSwitcher />
            </div>
            {authLoaded ? (
              userEmail ? (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-4 px-4 py-3 bg-muted/40 rounded-none border border-border">
                    <Avatar className="h-10 w-10 border border-border">
                      {userProfile?.avatar_url && (
                        <AvatarImage src={userProfile.avatar_url} alt={userProfile.username || ""} />
                      )}
                      <AvatarFallback
                        className={cn(
                          "text-white text-base font-bold",
                          getAvatarColor(userProfile?.username)
                        )}
                      >
                        {userProfile?.username ? userProfile.username.charAt(0).toUpperCase() : "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col flex-1 min-w-0 gap-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-bold text-foreground">
                          {userProfile?.username || "User"}
                        </span>
                        {(userProfile?.role === "admin" || userProfile?.role === "superadmin") && (
                          <span className="px-1.5 py-0.5 rounded-none bg-muted text-[9px] font-bold tracking-widest text-muted-foreground uppercase">
                            {userProfile.role}
                          </span>
                        )}
                        {userProfile && !userProfile.is_verified && (
                          <span className="text-[9px] text-muted-foreground uppercase tracking-widest">
                            Unverified
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground truncate">{userEmail}</span>
                    </div>
                  </div>

                  {(userProfile?.role === "admin" || userProfile?.role === "superadmin") && (
                    <a
                      href="/admin/emcees"
                      onClick={onClose}
                      className="flex items-center gap-3 px-4 py-4 rounded-none text-sm font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground active:bg-accent transition-colors"
                    >
                      <LayoutDashboard className="w-5 h-5" />
                      Admin Dashboard
                    </a>
                  )}

                  <Link
                    href="/settings"
                    onClick={onClose}
                    className="flex items-center gap-3 px-4 py-4 rounded-none text-sm font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground active:bg-accent transition-colors"
                  >
                    <Settings className="w-5 h-5" />
                    Settings
                  </Link>

                  <button
                    onClick={() => {
                      onClose();
                      onLogout();
                    }}
                    className="flex items-center gap-3 px-4 py-4 rounded-none text-sm font-bold uppercase tracking-widest text-muted-foreground hover:text-destructive active:bg-accent transition-colors w-full text-left"
                  >
                    <LogOut className="w-5 h-5" />
                    Log out
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => {
                      onClose();
                      onOpenAuthModal("login");
                    }}
                    className="flex items-center justify-center gap-3 w-full py-3.5 rounded-none bg-primary text-primary-foreground text-xs font-bold uppercase tracking-widest active:opacity-90 transition-opacity"
                  >
                    <SquareUser className="w-4 h-4" />
                    Log In
                  </button>
                  <button
                    onClick={() => {
                      onClose();
                      onOpenAuthModal("register");
                    }}
                    className="flex items-center justify-center gap-3 w-full py-3.5 rounded-none bg-secondary text-secondary-foreground border border-border text-xs font-bold uppercase tracking-widest active:bg-muted transition-colors"
                  >
                    Register
                  </button>
                </div>
              )
            ) : (
              <div className="h-14 rounded-none bg-muted/50 animate-pulse border border-border" />
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
