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

export function SiteHeader() {
  const pathname = usePathname();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);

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
    <header className="sticky top-0 z-50 w-full border-b border-zinc-900 bg-zinc-950/70 backdrop-blur-xl supports-[backdrop-filter]:bg-zinc-950/40 transition-all duration-300">
      <div className="container mx-auto max-w-7xl px-4 sm:px-8 h-20 flex items-center justify-between">
        <div className="flex items-center gap-12">
          <Link href="/" className="flex items-center space-x-3 group transition-transform active:scale-95">
            <span className="inline-block font-black uppercase tracking-tighter text-xl text-white group-hover:text-red-500 transition-colors">
              RAP BATTLE ARCHIVES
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
              <Link href="/auth/login" className="flex items-center justify-center rounded-full outline-none ring-offset-zinc-950 focus-visible:ring-2 focus-visible:ring-red-500 transition-all hover:ring-2 hover:ring-zinc-800">
                <Avatar className="h-8 w-8 border border-zinc-800">
                  <AvatarFallback className="bg-zinc-900 text-zinc-400">
                    <User className="h-4 w-4" />
                  </AvatarFallback>
                </Avatar>
              </Link>
            )
          ) : (
            <div className="h-8 w-8 rounded-full bg-zinc-900/50 animate-pulse border border-zinc-800" />
          )}
        </div>
      </div>
    </header>
  );
}
