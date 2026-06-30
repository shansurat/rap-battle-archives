"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft } from "lucide-react";

export function MobileNav() {
  const pathname = usePathname();

  // If we are on the root settings page menu, don't show the back button.
  if (pathname === "/settings") return null;

  return (
    <div className="md:hidden flex items-center bg-black py-4">
      <Link 
        href="/settings" 
        className="flex items-center gap-1 text-neutral-400 hover:text-white transition-colors group"
      >
        <ChevronLeft className="w-5 h-5 group-active:-translate-x-1 transition-transform" />
        <span className="text-sm font-bold uppercase tracking-widest text-neutral-300">Settings</span>
      </Link>
    </div>
  );
}
