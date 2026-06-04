"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Swords, Search, User, LogOut, Settings, LayoutDashboard } from "lucide-react";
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

export function SiteHeader() {
  const pathname = usePathname();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<"login" | "sign-up">("login");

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
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.reload();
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
            : "border-b border-zinc-900 bg-zinc-950/70 backdrop-blur-xl supports-[backdrop-filter]:bg-zinc-950/40"
        )}
      >
        <div className="relative z-50 container mx-auto max-w-7xl px-4 sm:px-8 h-14 sm:h-20 flex items-center justify-between">
        <div className="flex items-center gap-12">
          <Link href="/" className="flex items-center space-x-3 group transition-transform active:scale-95">
            <span className="inline-block font-black uppercase tracking-tighter text-xl text-white group-hover:text-red-500 transition-colors">
              <span className="sm:hidden">RBA</span>
              <span className="hidden sm:inline-block">RAP BATTLE ARCHIVES</span>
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
                    "relative px-4 py-2 text-[11px] font-black uppercase tracking-[0.2em] transition-all duration-300 rounded-lg group",
                    isActive
                      ? "text-white"
                      : "text-zinc-500 hover:text-zinc-200"
                  )}
                >
                  {isActive && (
                    <div className="absolute inset-0 bg-zinc-900/50 rounded-lg -z-10 animate-in fade-in zoom-in-95 duration-300" />
                  )}
                  <span className="relative">
                    {item.name}
                    {isActive && (
                      <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 bg-red-600 rounded-full shadow-[0_0_8px_rgba(220,38,38,0.8)]" />
                    )}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-zinc-900/50 border border-zinc-800 rounded-full group focus-within:border-zinc-700 transition-all">
            <Search className="w-3.5 h-3.5 text-zinc-600 group-focus-within:text-red-500 transition-colors" />
            <input
              type="text"
              placeholder="Search..."
              className="bg-transparent border-none focus:ring-0 text-[11px] font-bold uppercase tracking-widest text-zinc-400 placeholder:text-zinc-700 w-32 focus:w-48 transition-all"
            />
          </div>

          <div className="h-4 w-[1px] bg-zinc-800 hidden md:block" />

          {authLoaded ? (
            userEmail ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center justify-center rounded-full outline-none ring-offset-zinc-950 focus-visible:ring-2 focus-visible:ring-red-500 transition-all hover:ring-2 hover:ring-zinc-800">
                    <Avatar className="h-8 w-8 border border-zinc-800">
                      <AvatarImage src="" alt="User avatar" />
                      <AvatarFallback className="bg-zinc-900 text-zinc-400">
                        <User className="h-4 w-4" />
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56 bg-zinc-950/95 border-zinc-800 backdrop-blur-xl" align="end" sideOffset={8}>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none text-zinc-100">Admin</p>
                      <p className="text-xs leading-none text-zinc-500">
                        {userEmail}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-zinc-800" />
                  <DropdownMenuItem asChild className="cursor-pointer text-zinc-300 focus:text-zinc-100 focus:bg-zinc-900">
                    <Link href="/admin/emcees">
                      <LayoutDashboard className="mr-2 h-4 w-4" />
                      <span>Admin Dashboard</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="cursor-pointer text-zinc-300 focus:text-zinc-100 focus:bg-zinc-900">
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Settings</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-zinc-800" />
                  <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-red-400 focus:text-red-300 focus:bg-red-950/50">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <button onClick={() => { setAuthModalTab("login"); setIsAuthModalOpen(true); }} className="flex items-center justify-center rounded-full outline-none ring-offset-zinc-950 focus-visible:ring-2 focus-visible:ring-red-500 transition-all hover:ring-2 hover:ring-zinc-800">
                <Avatar className="h-8 w-8 border border-zinc-800">
                  <AvatarFallback className="bg-zinc-900 text-zinc-400">
                    <User className="h-4 w-4" />
                  </AvatarFallback>
                </Avatar>
              </button>
            )
          ) : (
            <div className="h-8 w-8 rounded-full bg-zinc-900/50 animate-pulse border border-zinc-800" />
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
            className="fixed inset-0 z-40 bg-zinc-950/95 backdrop-blur-3xl flex flex-col pt-20 px-6 pb-8 overflow-y-auto lg:hidden"
          >
            <div className="flex-1 flex flex-col gap-6">
              {/* Mobile Search */}
              <div className="flex items-center gap-3 px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-xl focus-within:border-zinc-600 transition-all">
                <Search className="w-5 h-5 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search archives..."
                  className="bg-transparent border-none focus:ring-0 text-sm font-bold uppercase tracking-widest text-zinc-300 placeholder:text-zinc-600 w-full outline-none"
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
                        "px-4 py-4 text-2xl font-black uppercase tracking-[0.15em] transition-colors rounded-xl flex items-center justify-between",
                        isActive
                          ? "bg-zinc-900/80 text-white"
                          : "text-zinc-400 active:bg-zinc-900/50"
                      )}
                    >
                      {item.name}
                      {isActive && (
                        <div className="w-2 h-2 bg-red-600 rounded-full shadow-[0_0_8px_rgba(220,38,38,0.8)]" />
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Mobile Footer / Auth */}
            <div className="mt-8 border-t border-zinc-800 pt-6">
              {authLoaded ? (
                userEmail ? (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-4 px-4 py-3 bg-zinc-900/30 rounded-xl">
                      <Avatar className="h-10 w-10 border border-zinc-800">
                        <AvatarFallback className="bg-zinc-900 text-zinc-400">
                          <User className="h-5 w-5" />
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col flex-1 min-w-0">
                        <span className="text-sm font-bold text-zinc-200">Admin</span>
                        <span className="text-xs text-zinc-500 truncate">{userEmail}</span>
                      </div>
                    </div>
                    
                    <Link
                      href="/admin/emcees"
                      className="flex items-center gap-3 px-4 py-4 rounded-xl text-sm font-bold uppercase tracking-widest text-zinc-300 active:bg-zinc-900/50 transition-colors"
                    >
                      <LayoutDashboard className="w-5 h-5" />
                      Admin Dashboard
                    </Link>
                    
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-3 px-4 py-4 rounded-xl text-sm font-bold uppercase tracking-widest text-red-500 active:bg-red-950/30 transition-colors w-full text-left"
                    >
                      <LogOut className="w-5 h-5" />
                      Log out
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => { setIsMobileMenuOpen(false); setAuthModalTab("login"); setIsAuthModalOpen(true); }}
                    className="flex items-center justify-center gap-3 w-full py-4 rounded-xl bg-zinc-900 text-sm font-bold uppercase tracking-widest text-white active:bg-zinc-800 transition-colors"
                  >
                    <User className="w-5 h-5" />
                    Sign In
                  </button>
                )
              ) : (
                <div className="h-14 rounded-xl bg-zinc-900/50 animate-pulse border border-zinc-800" />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AuthModal 
        isOpen={isAuthModalOpen} 
        onOpenChange={setIsAuthModalOpen} 
        activeTab={authModalTab}
        onTabChange={setAuthModalTab}
      />
    </>
  );
}
