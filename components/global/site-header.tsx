"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Swords, Search, SquareUser, LogOut, Settings, LayoutDashboard } from "@/components/ui/icons";
import { User, BadgeCheck, ChevronDown } from "lucide-react";
import { cn, getAvatarColor } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { createClient } from "@/lib/supabase/client";
import { AnimatePresence, motion } from "framer-motion";
import { AuthModal } from "@/components/auth-modal";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LoginForm } from "@/components/login-form";
import { toast } from "sonner";
function AuthQueryListener({
  closedAuthParamRef,
  onAuthQuery,
}: {
  closedAuthParamRef: React.RefObject<string | null>;
  onAuthQuery: (tab: "login" | "register") => void;
}) {
  const searchParams = useSearchParams();
  const auth = searchParams.get("auth");

  useEffect(() => {
    if (!auth) {
      closedAuthParamRef.current = null;
      return;
    }

    if ((auth === "login" || auth === "register") && closedAuthParamRef.current !== auth) {
      onAuthQuery(auth);
    }
  }, [auth, onAuthQuery, closedAuthParamRef]);

  return null;
}

export function SiteHeader({
  initialUserEmail = null,
  initialProfile = null,
  initialAuthLoaded = true
}: {
  initialUserEmail?: string | null;
  initialProfile?: { username: string | null; avatar_url: string | null; is_verified: boolean; role: string | null } | null;
  initialAuthLoaded?: boolean;
} = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | null>(initialUserEmail);
  const [userProfile, setUserProfile] = useState(initialProfile);
  const [authLoaded, setAuthLoaded] = useState(initialAuthLoaded);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<"login" | "register">("login");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const closedAuthParamRef = useRef<string | null>(null);

  const openAuthModal = (tab: "login" | "register") => {
    closedAuthParamRef.current = null;
    setAuthModalTab(tab);
    setIsAuthModalOpen(true);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      params.set("auth", tab);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }
  };

  const handleModalClose = (open: boolean) => {
    setIsAuthModalOpen(open);
    if (!open && typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const currentAuth = params.get("auth");
      if (currentAuth) {
        closedAuthParamRef.current = currentAuth;
        params.delete("auth");
        const newQuery = params.toString();
        const newUrl = newQuery ? `${pathname}?${newQuery}` : pathname;
        router.replace(newUrl, { scroll: false });
      }
    }
  };

  const handleModalTabChange = (tab: "login" | "register") => {
    closedAuthParamRef.current = null;
    setAuthModalTab(tab);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      params.set("auth", tab);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }
  };
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setIsDropdownOpen(true);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setIsDropdownOpen(false);
    }, 100);
  };

  const isTransparentRoute = pathname.startsWith('/battle/') || pathname.startsWith('/events/');

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const supabase = createClient();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      // Only fetch if it's a sign in/out event, avoid fetching on INITIAL_SESSION since server already provided it
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        setUserEmail(session?.user?.email ?? null);
        if (session?.user) {
          const { data } = await supabase
            .from('profiles')
            .select('username, avatar_url, is_verified, role')
            .eq('id', session.user.id)
            .single();
          setUserProfile(data);
        } else {
          setUserProfile(null);
        }
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    // Clear local state instantly to avoid being "stuck"
    setUserEmail(null);
    setUserProfile(null);

    const shouldRedirect = pathname.startsWith("/settings") || pathname.startsWith("/admin");

    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      await fetch("/api/auth/logout", { method: "POST" });

      toast.success("Signed out successfully");

      // Hard refresh to completely wipe in-memory SWR caches and stale Supabase singleton state
      if (shouldRedirect) {
        window.location.href = "/";
      } else {
        window.location.reload();
      }
    } catch (err) {
      toast.error("Failed to sign out completely");
      window.location.reload();
    }
  };

  const navItems = [
    { name: "Roster", href: "/emcees" },
    { name: "Crews", href: "/crews" },
    { name: "Leagues", href: "/leagues" },
    { name: "Battles", href: "/battles" },
    { name: "Tournaments", href: "/tournaments" },
    { name: "Events", href: "/events" },
  ];

  return (
    <>
      <header
        className={cn(
          "sticky top-0 left-0 right-0 z-50 w-full transition-all duration-300",
          isMobileMenuOpen
            ? "border-transparent bg-transparent"
            : isTransparentRoute && !isScrolled
              ? "border-b border-neutral-950 bg-black/70 backdrop-blur-xl supports-[backdrop-filter]:bg-black/40 md:border-transparent md:bg-transparent md:backdrop-blur-none supports-[backdrop-filter]:md:bg-transparent"
              : "border-b border-neutral-950 bg-black/70 backdrop-blur-xl supports-[backdrop-filter]:bg-black/40"
        )}
      >
        <div className="relative z-50 container mx-auto max-w-7xl px-4 sm:px-8 h-12 sm:h-20 flex items-center justify-between">
          <div className="flex items-center gap-8 lg:gap-12">
            <Link href="/" className="flex items-center group transition-transform">
              <Image
                src="/bersus.svg"
                alt="Bersus"
                width={110}
                height={40}
                className="w-[80px] lg:w-[110px] h-auto group-hover:opacity-80 transition-opacity"
                priority
              />
            </Link>

            <nav className="hidden lg:flex items-center gap-1">
              {navItems.map((item) => {
                const isActive = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "relative px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] transition-all duration-300 rounded-none group",
                      isActive
                        ? "text-white"
                        : isTransparentRoute && !isScrolled
                          ? "text-neutral-200 hover:text-white drop-shadow-md"
                          : "text-neutral-500 hover:text-neutral-200"
                    )}
                  >
                    {isActive && (
                      <div className="absolute inset-0 bg-neutral-900/50 rounded-none -z-10 animate-in fade-in zoom-in-95 duration-300" />
                    )}
                    <span className="relative">
                      {item.name}
                      {isActive && (
                        <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 bg-white text-black rounded-none -[0_0_8px_rgba(220,38,38,0.8)]" />
                      )}
                    </span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-4">
            {authLoaded ? (
              userEmail ? (
                <div className="relative group/user-menu h-10 min-w-[12rem]">
                  <button className={cn(
                    "hidden md:flex items-center justify-between w-full h-full px-4 outline-none group-hover/user-menu:bg-neutral-900 group-hover/user-menu:text-neutral-200",
                    isTransparentRoute && !isScrolled ? "text-neutral-200 hover:text-white drop-shadow-md group-hover/user-menu:text-white" : "text-neutral-500 hover:text-neutral-200"
                  )}>
                    <div className="flex items-center gap-2">
                      <Avatar className="h-7 w-7 border border-neutral-800">
                        {userProfile?.avatar_url && <AvatarImage src={userProfile.avatar_url} alt={userProfile.username || ""} />}
                        <AvatarFallback className={cn("text-white text-xs font-bold", getAvatarColor(userProfile?.username))}>
                          {userProfile?.username ? userProfile.username.charAt(0).toUpperCase() : "U"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="hidden lg:flex flex-col items-start leading-none justify-center">
                        <span className="text-[11px] font-bold uppercase tracking-[0.2em]">
                          {userProfile?.username || "USER"}
                        </span>
                        {userProfile && !userProfile.is_verified && (
                          <span className="text-[9px] text-neutral-500 uppercase tracking-widest mt-0.5">
                            Unverified
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-neutral-500 group-hover/user-menu:text-neutral-300 ml-2" />
                  </button>
                  <div className="absolute top-full right-0 w-full bg-neutral-900 hidden group-hover/user-menu:flex flex-col py-1 border-t border-neutral-800 rounded-none shadow-2xl z-50">
                    <Link href="/" className="cursor-pointer text-neutral-300 hover:text-white hover:bg-neutral-800 rounded-none px-4 py-2 text-sm font-medium transition-colors">
                      Home
                    </Link>
                    <Link href={`/@${userProfile?.username || ""}`} className="cursor-pointer text-neutral-300 hover:text-white hover:bg-neutral-800 rounded-none px-4 py-2 text-sm font-medium transition-colors">
                      Profile
                    </Link>
                    {/* <Link href="/reviews" className="cursor-pointer text-neutral-300 hover:text-white hover:bg-neutral-800 rounded-none px-4 py-2 text-sm font-medium transition-colors">
                      Reviews
                    </Link>
                    <Link href="/watchlist" className="cursor-pointer text-neutral-300 hover:text-white hover:bg-neutral-800 rounded-none px-4 py-2 text-sm font-medium transition-colors">
                      Watchlist
                    </Link>
                    <Link href="/lists" className="cursor-pointer text-neutral-300 hover:text-white hover:bg-neutral-800 rounded-none px-4 py-2 text-sm font-medium transition-colors">
                      Lists
                    </Link>
                    <Link href="/likes" className="cursor-pointer text-neutral-300 hover:text-white hover:bg-neutral-800 rounded-none px-4 py-2 text-sm font-medium transition-colors">
                      Likes
                    </Link> */}
                    <div className="bg-neutral-800 h-[1px] my-1 mx-0" />
                    {userProfile?.role === 'admin' || userProfile?.role === 'superadmin' ? (
                      <a href="/admin/emcees" className="cursor-pointer text-neutral-300 hover:text-white hover:bg-neutral-800 rounded-none px-4 py-2 text-sm font-medium transition-colors">
                        Admin Dashboard
                      </a>
                    ) : null}
                    <Link href="/settings" className="cursor-pointer text-neutral-300 hover:text-white hover:bg-neutral-800 rounded-none px-4 py-2 text-sm font-medium transition-colors">
                      Settings
                    </Link>
                    <button onClick={handleLogout} className="cursor-pointer text-left text-neutral-400 hover:text-red-400 hover:bg-neutral-800 rounded-none px-4 py-2 text-sm font-medium transition-colors">
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="hidden md:flex items-center gap-0 pl-2">
                  <button
                    onClick={() => openAuthModal("login")}
                    className={cn(
                      "px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] transition-colors outline-none",
                      isTransparentRoute && !isScrolled
                        ? "text-neutral-200 hover:text-white drop-shadow-md"
                        : "text-neutral-500 hover:text-neutral-200"
                    )}
                  >
                    Log In
                  </button>

                  <button
                    onClick={() => openAuthModal("register")}
                    className={cn(
                      "px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] transition-colors outline-none",
                      isTransparentRoute && !isScrolled
                        ? "text-neutral-200 hover:text-white drop-shadow-md"
                        : "text-neutral-500 hover:text-neutral-200"
                    )}
                  >
                    Register
                  </button>
                </div>
              )
            ) : (
              <div className="hidden md:block h-8 w-8 rounded-none bg-neutral-900/50 animate-pulse border border-neutral-800" />
            )}

            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden z-50 p-2 flex justify-center items-center w-10 h-10 group outline-none ml-2 relative"
              aria-label="Toggle mobile menu"
            >
              <span
                className={cn(
                  "w-5 h-[2px] bg-white transition-all duration-300 absolute",
                  isMobileMenuOpen ? "rotate-45" : "-translate-y-1.5"
                )}
              />
              <span
                className={cn(
                  "w-5 h-[2px] bg-white transition-all duration-300 absolute",
                  isMobileMenuOpen ? "opacity-0" : "opacity-100"
                )}
              />
              <span
                className={cn(
                  "w-5 h-[2px] bg-white transition-all duration-300 absolute",
                  isMobileMenuOpen ? "-rotate-45" : "translate-y-1.5"
                )}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Full-Screen Mobile Menu Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="fixed inset-0 z-40 bg-black/95 backdrop-blur-3xl flex flex-col pt-20 px-6 pb-8 overflow-y-auto lg:hidden"
          >
            <div className="flex-1 flex flex-col gap-6">

              {/* Mobile Navigation Links */}
              <nav className="flex flex-col gap-2 mt-4">
                {navItems.map((item) => {
                  const isActive = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "px-4 py-4 text-2xl font-black uppercase tracking-[0.15em] transition-colors rounded-none flex items-center justify-between",
                        isActive
                          ? "bg-neutral-900/80 text-white"
                          : "text-neutral-400 active:bg-neutral-900/50"
                      )}
                    >
                      {item.name}
                      {isActive && (
                        <div className="w-2 h-2 bg-white text-black rounded-none -[0_0_8px_rgba(220,38,38,0.8)]" />
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Mobile Footer / Auth */}
            <div className="mt-8 border-t border-neutral-800 pt-6">
              {authLoaded ? (
                userEmail ? (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-4 px-4 py-3 bg-neutral-900/30 rounded-none">
                      <Avatar className="h-10 w-10 border border-neutral-800">
                        {userProfile?.avatar_url && <AvatarImage src={userProfile.avatar_url} alt={userProfile.username || ""} />}
                        <AvatarFallback className={cn("text-white text-base font-bold", getAvatarColor(userProfile?.username))}>
                          {userProfile?.username ? userProfile.username.charAt(0).toUpperCase() : "U"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col flex-1 min-w-0 gap-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-neutral-200">{userProfile?.username || "User"}</span>
                          {(userProfile?.role === 'admin' || userProfile?.role === 'superadmin') && (
                            <span className="px-1.5 py-0.5 rounded-sm bg-neutral-800 text-[9px] font-bold tracking-widest text-neutral-300 uppercase">
                              {userProfile.role}
                            </span>
                          )}
                          {userProfile && !userProfile.is_verified && (
                            <span className="text-[9px] text-neutral-500 uppercase tracking-widest">
                              Unverified
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-neutral-500 truncate">{userEmail}</span>
                      </div>
                    </div>

                    {(userProfile?.role === 'admin' || userProfile?.role === 'superadmin') && (
                      <a
                        href="/admin/emcees"
                        className="flex items-center gap-3 px-4 py-4 rounded-none text-sm font-bold uppercase tracking-widest text-neutral-300 active:bg-neutral-900/50 transition-colors"
                      >
                        <LayoutDashboard className="w-5 h-5" />
                        Admin Dashboard
                      </a>
                    )}

                    <Link
                      href="/settings"
                      className="flex items-center gap-3 px-4 py-4 rounded-none text-sm font-bold uppercase tracking-widest text-neutral-300 active:bg-neutral-900/50 transition-colors"
                    >
                      <Settings className="w-5 h-5" />
                      Settings
                    </Link>

                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-3 px-4 py-4 rounded-none text-sm font-bold uppercase tracking-widest text-neutral-300 active:bg-neutral-900 transition-colors w-full text-left"
                    >
                      <LogOut className="w-5 h-5" />
                      Log out
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => { setIsMobileMenuOpen(false); openAuthModal("login"); }}
                      className="flex items-center justify-center gap-3 w-full py-3.5 rounded-none bg-white text-black text-xs font-bold uppercase tracking-widest active:bg-neutral-200 transition-colors"
                    >
                      <SquareUser className="w-4 h-4" />
                      Log In
                    </button>
                    <button
                      onClick={() => { setIsMobileMenuOpen(false); openAuthModal("register"); }}
                      className="flex items-center justify-center gap-3 w-full py-3.5 rounded-none bg-neutral-900 border border-neutral-800 text-xs font-bold uppercase tracking-widest text-neutral-300 active:bg-neutral-800 transition-colors"
                    >
                      Register
                    </button>
                  </div>
                )
              ) : (
                <div className="h-14 rounded-none bg-neutral-900/50 animate-pulse border border-neutral-800" />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <Suspense fallback={null}>
        <AuthQueryListener
          closedAuthParamRef={closedAuthParamRef}
          onAuthQuery={(tab) => {
            setAuthModalTab(tab);
            setIsAuthModalOpen(true);
          }}
        />
      </Suspense>
      <AuthModal
        isOpen={isAuthModalOpen}
        onOpenChange={handleModalClose}
        defaultTab={authModalTab}
        onTabChange={handleModalTabChange}
      />
    </>
  );
}
