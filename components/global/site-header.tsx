"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mic2, Search, User } from "lucide-react";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const pathname = usePathname();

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
            <div className="relative">
              <div className="absolute -inset-2 bg-red-600/20 rounded-full blur-md opacity-0 group-hover:opacity-100 transition-opacity" />
              <Mic2 className="h-7 w-7 text-red-600 relative transition-transform group-hover:rotate-12" />
            </div>
            <span className="inline-block font-black uppercase tracking-tighter text-xl text-white group-hover:text-red-500 transition-colors">
              Archives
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

          <Link
            href="/admin/emcees"
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all",
              pathname.startsWith('/admin')
                ? "bg-red-600 text-white shadow-lg shadow-red-900/20"
                : "bg-zinc-900 text-zinc-500 hover:text-white hover:bg-zinc-800 border border-zinc-800"
            )}
          >
            <User className="w-3 h-3" />
            Admin
          </Link>
        </div>
      </div>
    </header>
  );
}
