"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Swords, Search, SquareUser, LogOut, Settings, LayoutDashboard } from "@/components/ui/icons";
import { User } from "lucide-react";
import { cn } from "@/lib/utils";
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

export function SiteHeader() {
  const pathname = usePathname();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSignUpModalOpen, setIsSignUpModalOpen] = useState(false);
  const [isSignInPopoverOpen, setIsSignInPopoverOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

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
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUserEmail(session.user.email ?? null);
      }
      setAuthLoaded(true);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
      setAuthLoaded(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.reload();
  };

  const navItems = [
    { name: "Roster", href: "/emcees" },
    // { name: "Crews", href: "/crews" },
    // { name: "Leagues", href: "/leagues" },
    { name: "Battles", href: "/battles" },
    // { name: "Tournaments", href: "/tournaments" },
    // { name: "Events", href: "/events" },
  ];

  return (
    <>
      <header 
        className={cn(
          "sticky top-0 left-0 right-0 z-50 w-full transition-all duration-300",
          isMobileMenuOpen 
            ? "border-transparent bg-transparent"
            : isTransparentRoute && !isScrolled
              ? "border-b border-neutral-900 bg-black/70 backdrop-blur-xl supports-[backdrop-filter]:bg-black/40 md:border-transparent md:bg-transparent md:backdrop-blur-none supports-[backdrop-filter]:md:bg-transparent"
              : "border-b border-neutral-900 bg-black/70 backdrop-blur-xl supports-[backdrop-filter]:bg-black/40"
        )}
      >
        <div className="relative z-50 container mx-auto max-w-7xl px-4 sm:px-8 h-12 sm:h-20 flex items-center justify-between">
        <div className="flex items-center gap-8 lg:gap-12">
          <Link href="/" className="flex items-center space-x-3 group transition-transform">
            <span className="inline-block font-black uppercase tracking-tighter text-xl text-white group-hover:text-neutral-300 transition-colors">
              <span className="lg:hidden">RBA</span>
              <span className="hidden lg:inline-block">RAP BATTLE ARCHIVES</span>
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative px-4 py-2 text-[11px] font-black uppercase tracking-[0.2em] transition-all duration-300 rounded-none group",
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
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className={cn(
                    "hidden md:flex items-center justify-center w-10 h-10 outline-none transition-colors",
                    isTransparentRoute && !isScrolled ? "text-white hover:text-neutral-300" : "text-foreground hover:text-neutral-400"
                  )}>
                    <User className="w-5 h-5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56 bg-black/95 border-neutral-800 backdrop-blur-xl" align="end" sideOffset={8}>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none text-neutral-100">Admin</p>
                      <p className="text-xs leading-none text-neutral-500">
                        {userEmail}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-neutral-800" />
                  <DropdownMenuItem asChild className="cursor-pointer text-neutral-300 focus:text-neutral-100 focus:bg-neutral-900">
                    <Link href="/admin/emcees">
                      <LayoutDashboard className="mr-2 h-4 w-4" />
                      <span>Admin Dashboard</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="cursor-pointer text-neutral-300 focus:text-neutral-100 focus:bg-neutral-900">
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Settings</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-neutral-800" />
                  <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-neutral-400 focus:text-purple-300 focus:bg-neutral-800">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="hidden md:flex items-center gap-0 pl-2">
                <Popover open={isSignInPopoverOpen} onOpenChange={setIsSignInPopoverOpen}>
                  <PopoverTrigger asChild>
                    <button className={cn(
                      "px-4 py-2 text-[11px] font-black uppercase tracking-[0.2em] transition-colors outline-none",
                      isTransparentRoute && !isScrolled 
                        ? "text-neutral-200 hover:text-white drop-shadow-md" 
                        : "text-neutral-500 hover:text-neutral-200"
                    )}>
                      Log In
                    </button>
                  </PopoverTrigger>
                  <PopoverContent 
                    align="end"
                    sideOffset={18}
                    className="w-[90vw] sm:w-[480px] p-3.5 bg-neutral-950 border border-neutral-800 text-white rounded-none shadow-2xl"
                  >
                    <LoginForm />
                  </PopoverContent>
                </Popover>

                <button 
                  onClick={() => setIsSignUpModalOpen(true)}
                  className={cn(
                    "px-4 py-2 text-[11px] font-black uppercase tracking-[0.2em] transition-colors outline-none",
                    isTransparentRoute && !isScrolled 
                      ? "text-neutral-200 hover:text-white drop-shadow-md" 
                      : "text-neutral-500 hover:text-neutral-200"
                  )}
                >
                  Join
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
              {/* Mobile Search */}
              <div className="flex items-center gap-3 px-4 py-3 bg-neutral-900/50 border border-neutral-800 rounded-none focus-within:border-neutral-600 transition-all">
                <Search className="w-5 h-5 text-neutral-500" />
                <input
                  type="text"
                  placeholder="Search archives..."
                  className="bg-transparent border-none text-sm font-bold uppercase tracking-widest text-neutral-300 placeholder:text-neutral-600 w-full outline-none"
                />
              </div>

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
                        <AvatarFallback className="bg-neutral-900 text-neutral-400">
                          <SquareUser className="h-5 w-5" />
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col flex-1 min-w-0">
                        <span className="text-sm font-bold text-neutral-200">Admin</span>
                        <span className="text-xs text-neutral-500 truncate">{userEmail}</span>
                      </div>
                    </div>
                    
                    <Link
                      href="/admin/emcees"
                      className="flex items-center gap-3 px-4 py-4 rounded-none text-sm font-bold uppercase tracking-widest text-neutral-300 active:bg-neutral-900/50 transition-colors"
                    >
                      <LayoutDashboard className="w-5 h-5" />
                      Admin Dashboard
                    </Link>
                    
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
                  <button
                    onClick={() => { setIsMobileMenuOpen(false); setIsSignUpModalOpen(true); }}
                    className="flex items-center justify-center gap-3 w-full py-4 rounded-none bg-neutral-900 text-sm font-bold uppercase tracking-widest text-white active:bg-neutral-800 transition-colors"
                  >
                    <SquareUser className="w-5 h-5" />
                    Sign Up
                  </button>
                )
              ) : (
                <div className="h-14 rounded-none bg-neutral-900/50 animate-pulse border border-neutral-800" />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AuthModal 
        isOpen={isSignUpModalOpen} 
        onOpenChange={setIsSignUpModalOpen} 
      />
    </>
  );
}
